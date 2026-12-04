import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockRequireRole = vi.fn();
const mockFindFeasibility = vi.fn();
const mockOrderFindUnique = vi.fn();
const mockMilestoneFindFirst = vi.fn();
const mockMilestoneUpdate = vi.fn();
const mockDisputeFindFirst = vi.fn();
const mockDisputeUpdate = vi.fn();
const mockOrderUpdate = vi.fn();
const mockLenderCreate = vi.fn();
const mockAuditCreate = vi.fn();

vi.mock("@/lib/authGuard", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
}));

vi.mock("@/lib/rateLimit", () => ({
  checkRateLimit: () => ({ allowed: true }),
  getClientIp: () => "203.0.113.10",
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    siteFeasibilityLead: {
      findMany: (...args: any[]) => mockFindFeasibility(...args),
    },
    order: {
      findUnique: (...args: any[]) => mockOrderFindUnique(...args),
      update: (...args: any[]) => mockOrderUpdate(...args),
    },
    orderMilestone: {
      findFirst: (...args: any[]) => mockMilestoneFindFirst(...args),
      update: (...args: any[]) => mockMilestoneUpdate(...args),
    },
    orderDispute: {
      findFirst: (...args: any[]) => mockDisputeFindFirst(...args),
      update: (...args: any[]) => mockDisputeUpdate(...args),
    },
    lenderPartner: {
      create: (...args: any[]) => mockLenderCreate(...args),
    },
    adminAuditLog: {
      create: (...args: any[]) => mockAuditCreate(...args),
    },
  },
}));

import {
  isPrivateOrLocalIp,
  normalizeSafeHttpUrl,
  resolveSafePublicWebhookUrl,
} from "@/lib/notifications/orderEvents";
import { GET as getFeasibility } from "@/app/api/feasibility/route";
import { PATCH as patchOrders } from "@/app/api/orders/route";
import { POST as postLenders } from "@/app/api/lenders/route";

describe("Security Hardening: SSRF, IDOR & URL Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks private/loopback/IMDS/CGNAT IPs and malformed/javascript URLs", async () => {
    expect(normalizeSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeSafeHttpUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(normalizeSafeHttpUrl("https://user:pass@lender.example.com/apply")).toBeNull();
    expect(normalizeSafeHttpUrl("http://lender.example.com/apply", { requireHttps: true })).toBeNull();
    expect(normalizeSafeHttpUrl("https://lender.example.com/apply")).toBe(
      "https://lender.example.com/apply"
    );

    const blockedIps = [
      "127.0.0.1",
      "169.254.169.254",
      "10.0.0.5",
      "172.16.0.1",
      "192.168.1.1",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "fe80::1",
      "fc00::1",
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "::ffff:a9fe:a9fe",
    ];
    for (const ip of blockedIps) {
      expect(isPrivateOrLocalIp(ip)).toBe(true);
    }
    expect(isPrivateOrLocalIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrLocalIp("2606:4700:4700::1111")).toBe(false);

    expect(await resolveSafePublicWebhookUrl("http://hooks.example.com/e")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://localhost/e")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://metadata.google.internal/e")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://169.254.169.254/latest/meta-data")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://[::ffff:127.0.0.1]/e")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://1.1.1.1:8443/e")).toBeNull();
    expect(await resolveSafePublicWebhookUrl("https://1.1.1.1/webhook")).toBe(
      "https://1.1.1.1/webhook"
    );
  });

  it("scopes GET /api/feasibility strictly by routedVendorId for VENDOR actors", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-v1", email: "v1@example.com", name: "V1", role: "VENDOR", status: "ACTIVE" },
    });
    const noProfileRes = await getFeasibility();
    expect(noProfileRes.status).toBe(200);
    expect(await noProfileRes.json()).toEqual({ leads: [] });
    expect(mockFindFeasibility).not.toHaveBeenCalled();

    mockRequireRole.mockResolvedValueOnce({
      actor: {
        id: "u-v1",
        email: "v1@example.com",
        name: "V1",
        role: "VENDOR",
        status: "ACTIVE",
        vendorId: "vendor-abc",
      },
    });
    mockFindFeasibility.mockResolvedValueOnce([]);
    const vendorRes = await getFeasibility();
    expect(vendorRes.status).toBe(200);
    expect(mockFindFeasibility).toHaveBeenCalledWith({
      where: { routedVendorId: "vendor-abc" },
      orderBy: { createdAt: "desc" },
      take: 80,
    });

    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-admin", email: "a@example.com", name: "Admin", role: "ADMIN", status: "ACTIVE" },
    });
    mockFindFeasibility.mockResolvedValueOnce([]);
    const adminRes = await getFeasibility();
    expect(adminRes.status).toBe(200);
    expect(mockFindFeasibility).toHaveBeenLastCalledWith({
      where: {},
      orderBy: { createdAt: "desc" },
      take: 80,
    });
  });

  it("blocks cross-order milestone & dispute IDOR and invalid status injection in PATCH /api/orders", async () => {
    mockRequireRole.mockResolvedValue({
      actor: { id: "buyer-1", email: "b@example.com", name: "B", role: "BUYER", status: "ACTIVE" },
    });
    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      orderNumber: "MPR-1",
      buyerId: "buyer-1",
      vendorId: "vendor-1",
      countryCode: "US",
    });
    mockMilestoneFindFirst.mockResolvedValueOnce(null);

    const crossOrderRes = await patchOrders(
      new NextRequest("http://localhost/api/orders", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: "ord-1",
          action: "UPDATE_MILESTONE",
          milestoneId: "ms-belongs-to-ord-2",
          status: "VERIFIED",
        }),
      })
    );
    expect(crossOrderRes.status).toBe(404);
    expect(mockMilestoneFindFirst).toHaveBeenCalledWith({
      where: { id: "ms-belongs-to-ord-2", orderId: "ord-1" },
    });
    expect(mockMilestoneUpdate).not.toHaveBeenCalled();

    const invalidStatusRes = await patchOrders(
      new NextRequest("http://localhost/api/orders", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: "ord-1",
          action: "UPDATE_MILESTONE",
          milestoneId: "ms-1",
          status: "ARBITRARY_STATUS",
        }),
      })
    );
    expect(invalidStatusRes.status).toBe(400);

    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "admin-1", email: "a@example.com", name: "A", role: "ADMIN", status: "ACTIVE" },
    });
    mockDisputeFindFirst.mockResolvedValueOnce(null);
    const crossDisputeRes = await patchOrders(
      new NextRequest("http://localhost/api/orders", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: "ord-1",
          action: "RESOLVE_DISPUTE",
          disputeId: "disp-other",
        }),
      })
    );
    expect(crossDisputeRes.status).toBe(404);
    expect(mockDisputeUpdate).not.toHaveBeenCalled();
  });

  it("rejects unsafe lender applyUrl and non-HTTPS webhookUrl on CREATE_LENDER", async () => {
    mockRequireRole.mockResolvedValue({
      actor: { id: "admin-1", email: "a@example.com", name: "A", role: "ADMIN", status: "ACTIVE" },
    });

    const badApplyRes = await postLenders(
      new NextRequest("http://localhost/api/lenders", {
        method: "POST",
        body: JSON.stringify({
          mode: "CREATE_LENDER",
          name: "Bad Lender",
          applyUrl: "javascript:alert(1)",
        }),
      })
    );
    expect(badApplyRes.status).toBe(400);

    const badWebhookRes = await postLenders(
      new NextRequest("http://localhost/api/lenders", {
        method: "POST",
        body: JSON.stringify({
          mode: "CREATE_LENDER",
          name: "Bad Hook Lender",
          applyUrl: "https://lender.example.com",
          webhookUrl: "http://169.254.169.254/hook",
        }),
      })
    );
    expect(badWebhookRes.status).toBe(400);
    expect(mockLenderCreate).not.toHaveBeenCalled();
  });
});
