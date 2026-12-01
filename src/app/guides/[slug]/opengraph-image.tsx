import { ImageResponse } from "next/og";
import { getPublishedGuideBySlug } from "@/lib/seoEngine/guideReader";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function GuideOpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const guide = await getPublishedGuideBySlug(params.slug);
  const title = guide?.title || "Modular & Prefab Room Authority Buyer Guide";
  const geo = guide?.targetGeo || "GLOBAL";
  const words = guide?.wordCount ? `${guide.wordCount.toLocaleString("en-US")} Words` : "PE Verified Guide";
  const reviewer = guide?.reviewerName || "Dr. Priya Nair, PE";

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
          background: "linear-gradient(135deg, #020617 0%, #0f172a 55%, #064e3b 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "linear-gradient(135deg, #34d399, #22d3ee)",
                color: "#020617",
                fontWeight: 900,
                fontSize: 24,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              M
            </div>
            <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>MyPrefabRoom</span>
          </div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: 999,
              border: "1px solid rgba(52, 211, 153, 0.45)",
              background: "rgba(16, 185, 129, 0.16)",
              color: "#6ee7b7",
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            {geo} • {words}
          </div>
        </div>

        <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1 }}>
          {title.slice(0, 110)}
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
          <span>Technical Review: {reviewer}</span>
          <span style={{ color: "#34d399", fontWeight: 700 }}>myprefabroom.com</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
