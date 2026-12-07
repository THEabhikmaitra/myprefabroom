import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockRequireRole = vi.fn();
const mockListingFindMany = vi.fn();
const mockListingFindFirst = vi.fn();
const mockListingCreate = vi.fn();
const mockListingUpdate = vi.fn();
const mockDesignFindUnique = vi.fn();
const mockDesignCreate = vi.fn();
const mockDesignUpdate = vi.fn();
const mockVendorFindUnique = vi.fn();
const mockVendorFindMany = vi.fn();
const mockQuoteCreate = vi.fn();
const mockInquiryCreate = vi.fn();

vi.mock("@/lib/authGuard", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    marketplaceListing: {
      findMany: (...args: any[]) => mockListingFindMany(...args),
      findFirst: (...args: any[]) => mockListingFindFirst(...args),
      create: (...args: any[]) => mockListingCreate(...args),
      update: (...args: any[]) => mockListingUpdate(...args),
    },
    design: {
      findUnique: (...args: any[]) => mockDesignFindUnique(...args),
      create: (...args: any[]) => mockDesignCreate(...args),
      update: (...args: any[]) => mockDesignUpdate(...args),
    },
    vendorProfile: {
      findUnique: (...args: any[]) => mockVendorFindUnique(...args),
      findMany: (...args: any[]) => mockVendorFindMany(...args),
    },
    quoteRequest: {
      create: (...args: any[]) => mockQuoteCreate(...args),
    },
    marketplaceInquiry: {
      create: (...args: any[]) => mockInquiryCreate(...args),
    },
    $transaction: async (cb: (tx: any) => Promise<any>) =>
      cb({
        marketplaceListing: {
          update: (...args: any[]) => mockListingUpdate(...args),
        },
        design: {
          create: (...args: any[]) => mockDesignCreate(...args),
          update: (...args: any[]) => mockDesignUpdate(...args),
        },
        quoteRequest: {
          create: (...args: any[]) => mockQuoteCreate(...args),
        },
        marketplaceInquiry: {
          create: (...args: any[]) => mockInquiryCreate(...args),
        },
      }),
  },
}));

import {
  canRoleCreateListingType,
  normalizeCondition,
  sanitizePhotoList,
  slugifyMarketplaceTitle,
} from "@/lib/marketplace";
import { POST as createListing } from "@/app/api/marketplace/route";
import { PATCH as patchListing } from "@/app/api/marketplace/[slug]/route";
import { POST as requestListingQuote } from "@/app/api/marketplace/[slug]/quote/route";

describe("Porta Cabin Marketplace Permissions, Creation & Quote Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces vendor vs normal-user creation rules in canRoleCreateListingType", () => {
    // Vendor (approved) can add all 3
    for (const lt of ["READYMADE", "USED", "PRE_DESIGN"]) {
      expect(
        canRoleCreateListingType({
          role: "VENDOR",
          listingType: lt,
          vendorId: "v-1",
          vendorApprovalStatus: "APPROVED",
        })
      ).toEqual({ allowed: true });
    }

    // Pending vendor saves READYMADE as PAUSED
    expect(
      canRoleCreateListingType({
        role: "VENDOR",
        listingType: "READYMADE",
        vendorId: "v-1",
        vendorApprovalStatus: "PENDING",
      }).forcedStatus
    ).toBe("PAUSED");

    // Normal BUYER user can add USED & PRE_DESIGN, blocked from READYMADE
    expect(canRoleCreateListingType({ role: "BUYER", listingType: "USED" }).allowed).toBe(true);
    expect(canRoleCreateListingType({ role: "BUYER", listingType: "PRE_DESIGN" }).allowed).toBe(true);
    expect(canRoleCreateListingType({ role: "BUYER", listingType: "READYMADE" }).allowed).toBe(false);

    // Admin allowed for all 3
    expect(canRoleCreateListingType({ role: "ADMIN", listingType: "READYMADE" }).allowed).toBe(true);
  });

  it("rejects BUYER attempting to create a READYMADE listing via POST /api/marketplace with 403", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-buyer", role: "BUYER", email: "buyer@example.com" },
      error: null,
    });

    const req = new NextRequest("http://localhost:3005/api/marketplace", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.1" },
      body: JSON.stringify({
        listingType: "READYMADE",
        title: "20ft New Porta Cabin",
        price: 250000,
      }),
    });

    const res = await createListing(req);
    expect(res.status).toBe(403);
    expect(mockListingCreate).not.toHaveBeenCalled();
  });

  it("allows BUYER to create USED listing and VENDOR to create READYMADE listing", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-buyer", role: "BUYER", email: "buyer@example.com" },
      error: null,
    });
    mockListingCreate.mockResolvedValueOnce({
      id: "lst-1",
      slug: "used-20ft-porta-cabin-abc12",
      listingType: "USED",
      title: "Used 20ft Porta Cabin",
    });

    const buyerReq = new NextRequest("http://localhost:3005/api/marketplace", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.2" },
      body: JSON.stringify({
        listingType: "USED",
        condition: "REFURB_READY",
        title: "Used 20ft Porta Cabin",
        price: 145000,
        city: "Pune",
      }),
    });
    const buyerRes = await createListing(buyerReq);
    expect(buyerRes.status).toBe(201);

    mockRequireRole.mockResolvedValueOnce({
      actor: {
        id: "u-vendor",
        role: "VENDOR",
        vendorId: "v-1",
        vendorApprovalStatus: "APPROVED",
        email: "vendor@example.com",
      },
      error: null,
    });
    mockVendorFindUnique.mockResolvedValueOnce({
      id: "v-1",
      city: "Pune",
      countryCode: "IN",
      currency: "INR",
    });
    mockListingCreate.mockResolvedValueOnce({
      id: "lst-2",
      slug: "readymade-puf-office-cabin-xyz",
      listingType: "READYMADE",
      title: "Readymade PUF Office Cabin",
    });

    const vendorReq = new NextRequest("http://localhost:3005/api/marketplace", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.3" },
      body: JSON.stringify({
        listingType: "READYMADE",
        title: "Readymade PUF Office Cabin",
        price: 295000,
      }),
    });
    const vendorRes = await createListing(vendorReq);
    expect(vendorRes.status).toBe(201);
  });

  it("blocks BUYER from escalating USED listing to READYMADE on PATCH /api/marketplace/[slug]", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-buyer", role: "BUYER", email: "buyer@example.com" },
      error: null,
    });
    mockListingFindFirst.mockResolvedValueOnce({
      id: "lst-1",
      slug: "used-cabin",
      sellerUserId: "u-buyer",
      listingType: "USED",
      status: "ACTIVE",
    });

    const req = new NextRequest("http://localhost:3005/api/marketplace/used-cabin", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ listingType: "READYMADE" }),
    });

    const res = await patchListing(req, { params: { slug: "used-cabin" } });
    expect(res.status).toBe(403);
    expect(mockListingUpdate).not.toHaveBeenCalled();
  });

  it("creates multi-vendor RFQ batch on PRE_DESIGN quote and increments listing + design quoteCount", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-visitor", role: "BUYER", email: "visitor@example.com" },
      error: null,
    });
    mockListingFindFirst.mockResolvedValueOnce({
      id: "lst-pre-1",
      slug: "predesign-studio",
      listingType: "PRE_DESIGN",
      status: "ACTIVE",
      sellerUserId: "u-creator",
      vendorId: null,
      designId: "design-1",
      title: "Pre-Design Duplex Cabin",
      dimensionsFt: "20x16 ft",
      price: 450000,
      currency: "INR",
    });
    mockVendorFindMany.mockResolvedValueOnce([
      { id: "v-1", currency: "INR", companyName: "Maker A" },
      { id: "v-2", currency: "INR", companyName: "Maker B" },
    ]);
    mockQuoteCreate
      .mockResolvedValueOnce({ id: "q-1", vendorId: "v-1" })
      .mockResolvedValueOnce({ id: "q-2", vendorId: "v-2" });
    mockListingUpdate.mockResolvedValueOnce({ id: "lst-pre-1", slug: "predesign-studio", quoteCount: 4 });
    mockDesignUpdate.mockResolvedValueOnce({
      id: "design-1",
      slug: "duplex-blueprint",
      viewCount: 12,
      shareCount: 3,
      remixCount: 2,
      quoteCount: 4,
    });

    const req = new NextRequest("http://localhost:3005/api/marketplace/predesign-studio/quote", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.2.0.1" },
      body: JSON.stringify({
        vendorIds: ["v-1", "v-2"],
        vendorTotals: { "v-1": 440000, "v-2": 465000 },
        messageText: "Quote with PUF roof and crane delivery",
      }),
    });

    const res = await requestListingQuote(req, { params: { slug: "predesign-studio" } });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.mode).toBe("VENDOR_RFQ");
    expect(data.quotes).toHaveLength(2);
    expect(data.designCounters.quoteCount).toBe(4);
    expect(mockDesignUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "design-1" },
        data: { quoteCount: { increment: 1 } },
      })
    );
  });

  it("creates C2C inquiry for buyer-listed USED cabin and increments listing quoteCount", async () => {
    mockRequireRole.mockResolvedValueOnce({
      actor: { id: "u-visitor", role: "BUYER", email: "visitor@example.com" },
      error: null,
    });
    mockListingFindFirst.mockResolvedValueOnce({
      id: "lst-used-1",
      slug: "used-site-cabin",
      listingType: "USED",
      status: "ACTIVE",
      sellerUserId: "u-owner",
      vendorId: null,
      designId: null,
      title: "Used Site Cabin 20ft",
      dimensionsFt: "20x8 ft",
      price: 120000,
      currency: "INR",
    });
    mockInquiryCreate.mockResolvedValueOnce({ id: "inq-1", status: "NEGOTIATING" });
    mockListingUpdate.mockResolvedValueOnce({ id: "lst-used-1", slug: "used-site-cabin", quoteCount: 1 });

    const req = new NextRequest("http://localhost:3005/api/marketplace/used-site-cabin/quote", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.2.0.2" },
      body: JSON.stringify({
        offerAmount: 110000,
        buyerPhone: "+919876543210",
        messageText: "Can pick up this weekend",
      }),
    });

    const res = await requestListingQuote(req, { params: { slug: "used-site-cabin" } });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.mode).toBe("C2C_INQUIRY");
    expect(data.listingQuoteCount).toBe(1);
  });

  it("sanitizes photo URLs and normalizes conditions cleanly", () => {
    expect(sanitizePhotoList(["/uploads/marketplace/a.jpg", "javascript:alert(1)", "https://cdn.example.com/b.png"]))
      .toEqual(["/uploads/marketplace/a.jpg", "https://cdn.example.com/b.png"]);
    expect(normalizeCondition("NEW", "USED")).toBe("REFURB_READY");
    expect(normalizeCondition("USED_WWT", "READYMADE")).toBe("NEW");
    expect(slugifyMarketplaceTitle("20ft PUF Cabin!!")).toMatch(/^20ft-puf-cabin-[a-z0-9]+$/);
  });
});
