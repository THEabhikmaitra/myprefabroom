import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function DesignOpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const design = await prisma.design
    .findUnique({
      where: { slug: params.slug },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { bomJson: true } },
        user: { select: { name: true } },
      },
    })
    .catch(() => null);

  let costLabel = "Live 3D Configurator Spec";
  try {
    const cost = Number(JSON.parse(design?.versions?.[0]?.bomJson || "{}")?.totalCost || 0);
    if (cost > 0) costLabel = `Est. ₹${Math.round(cost).toLocaleString("en-IN")} Turnkey`;
  } catch {}

  const title = design?.title || "Custom 3D Modular Prefab Room";
  const author = design?.user?.name || "MyPrefabRoom Studio";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #020617 0%, #0f172a 60%, #164e63 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 26, fontWeight: 800 }}>MyPrefabRoom 3D Spec</div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: 999,
              border: "1px solid rgba(34, 211, 238, 0.45)",
              background: "rgba(34, 211, 238, 0.16)",
              color: "#67e8f9",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {costLabel}
          </div>
        </div>

        <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1 }}>
          {title.slice(0, 95)}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: 22,
            fontSize: 20,
            color: "#cbd5e1",
          }}
        >
          <span>Architect: {author}</span>
          <span style={{ color: "#34d399", fontWeight: 700 }}>Open Interactive 3D + BOM</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
