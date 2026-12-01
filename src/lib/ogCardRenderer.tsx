import { ImageResponse } from "next/og";
import { headers } from "next/headers";

export interface OgCardData {
  title: string;
  badge: string;
  footerLeft: string;
  footerRight?: string;
  brandLabel?: string;
  theme?: "emerald" | "cyan";
}

export async function fetchOgMeta(
  kind: "guide" | "design" | "location",
  slug: string
): Promise<Partial<OgCardData>> {
  try {
    const h = headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https");
    const origin = host ? `${proto}://${host}` : process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com";
    const res = await fetch(
      `${origin}/api/og-meta?kind=${encodeURIComponent(kind)}&slug=${encodeURIComponent(slug)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return {};
    return (await res.json()) as Partial<OgCardData>;
  } catch {
    return {};
  }
}

export function renderOgCard(data: OgCardData): ImageResponse {
  const isCyan = data.theme === "cyan";
  const bg = isCyan
    ? "linear-gradient(135deg, #020617 0%, #0f172a 60%, #164e63 100%)"
    : "linear-gradient(135deg, #020617 0%, #0f172a 55%, #064e3b 100%)";
  const badgeBorder = isCyan ? "rgba(34, 211, 238, 0.45)" : "rgba(52, 211, 153, 0.45)";
  const badgeBg = isCyan ? "rgba(34, 211, 238, 0.16)" : "rgba(16, 185, 129, 0.16)";
  const badgeColor = isCyan ? "#67e8f9" : "#6ee7b7";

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
          background: bg,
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
            <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>
              {data.brandLabel || "MyPrefabRoom"}
            </span>
          </div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: 999,
              border: `1px solid ${badgeBorder}`,
              background: badgeBg,
              color: badgeColor,
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            {data.badge}
          </div>
        </div>

        <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1 }}>
          {data.title.slice(0, 110)}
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
          <span>{data.footerLeft}</span>
          <span style={{ color: "#34d399", fontWeight: 700 }}>
            {data.footerRight || "myprefabroom.com"}
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
