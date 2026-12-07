import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();
const mockCreate = vi.fn();
const mockUserUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    design: {
      findUnique: (...args: any[]) => mockFindUnique(...args),
      update: (...args: any[]) => mockUpdate(...args),
      create: (...args: any[]) => mockCreate(...args),
    },
    user: {
      update: (...args: any[]) => mockUserUpdate(...args),
    },
    $transaction: async (cb: (tx: any) => Promise<any>) =>
      cb({
        design: {
          update: (...args: any[]) => mockUpdate(...args),
          create: (...args: any[]) => mockCreate(...args),
        },
        user: {
          update: (...args: any[]) => mockUserUpdate(...args),
        },
      }),
  },
}));

vi.mock("@/lib/authGuard", () => ({
  requireRole: vi.fn().mockResolvedValue({
    actor: { id: "user-1", role: "BUYER", email: "user@example.com" },
    error: null,
  }),
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

import { PATCH as patchDesignBySlug } from "@/app/api/designs/[slug]/route";
import { POST as createDesign } from "@/app/api/designs/route";
import { POST as remixDesign } from "@/app/api/designs/[slug]/remix/route";

describe("Design View, Share & Remix Counters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("increments viewCount, shareCount, remixCount, and quoteCount cleanly via PATCH telemetry", async () => {
    for (const [action, field] of [
      ["increment_view", "viewCount"],
      ["increment_share", "shareCount"],
      ["increment_remix", "remixCount"],
      ["increment_quote", "quoteCount"],
    ] as const) {
      mockFindUnique.mockResolvedValueOnce({ id: "d-1" });
      mockUpdate.mockResolvedValueOnce({
        id: "d-1",
        slug: "sample-cabin",
        viewCount: field === "viewCount" ? 1 : 0,
        shareCount: field === "shareCount" ? 1 : 0,
        remixCount: field === "remixCount" ? 1 : 0,
        quoteCount: field === "quoteCount" ? 1 : 0,
      });

      const req = new NextRequest("http://localhost:3005/api/designs/sample-cabin", {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${field.length}` },
        body: JSON.stringify({ action }),
      });

      const res = await patchDesignBySlug(req, { params: { slug: "sample-cabin" } });
      expect(res.status).toBe(200);
      expect(mockUpdate).toHaveBeenLastCalledWith({
        where: { id: "d-1" },
        data: { [field]: { increment: 1 } },
        select: {
          id: true,
          slug: true,
          viewCount: true,
          shareCount: true,
          remixCount: true,
          quoteCount: true,
        },
      });
    }
  });

  it("returns 404 for unknown slug on PATCH telemetry", async () => {
    mockFindUnique.mockResolvedValueOnce(null);
    const req = new NextRequest("http://localhost:3005/api/designs/missing", {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.1.2" },
      body: JSON.stringify({ action: "increment_share" }),
    });
    const res = await patchDesignBySlug(req, { params: { slug: "missing" } });
    expect(res.status).toBe(404);
  });

  it("links parentDesignId and increments parent remixCount when saving a loaded community design", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "parent-99" });
    mockUpdate.mockResolvedValueOnce({ id: "parent-99", remixCount: 1 });
    mockCreate.mockResolvedValueOnce({
      id: "child-1",
      slug: "my-customized-cabin-abc12",
      parentDesignId: "parent-99",
      versions: [{ versionNumber: 1 }],
    });
    mockUserUpdate.mockResolvedValueOnce({ id: "user-1" });

    const req = new NextRequest("http://localhost:3005/api/designs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "My Customized Cabin",
        parentSlug: "original-cabin",
        sceneJson: JSON.stringify({ cabins: [], equipment: [] }),
        bomJson: JSON.stringify({ totalCost: 300000 }),
      }),
    });

    const res = await createDesign(req);
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "parent-99" },
      data: { remixCount: { increment: 1 } },
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parentDesignId: "parent-99",
        }),
      })
    );
  });

  it("increments parent remixCount on POST /api/designs/[slug]/remix", async () => {
    mockFindUnique.mockResolvedValueOnce({
      id: "parent-1",
      slug: "garden-studio-x1",
      title: "Garden Studio",
      previewImage: null,
      versions: [{ versionNumber: 1, sceneJson: "{}", bomJson: "{}", snapshotUrl: null }],
    });
    mockUpdate.mockResolvedValueOnce({ id: "parent-1", remixCount: 1 });
    mockCreate.mockResolvedValueOnce({
      id: "fork-1",
      slug: "remix-garden-studio-x1-12345",
      parentDesignId: "parent-1",
      versions: [{ versionNumber: 1 }],
    });
    mockUserUpdate.mockResolvedValueOnce({ id: "user-1" });

    const req = new NextRequest("http://localhost:3005/api/designs/garden-studio-x1/remix", {
      method: "POST",
    });
    const res = await remixDesign(req, { params: { slug: "garden-studio-x1" } });
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "parent-1" },
      data: { remixCount: { increment: 1 } },
    });
  });
});
