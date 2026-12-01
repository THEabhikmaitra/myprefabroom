import type { BomSummary, CabinConfig, EquipmentConfig } from "@/types";

function escapeXml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCabinFootprint(cabin: CabinConfig): { lenM: number; widM: number } {
  const is40 = cabin.type === "CABIN_40FT";
  return { lenM: is40 ? 12.19 : 6.06, widM: 2.44 };
}

/**
 * Generates a scaled top-down 2D SVG architectural floorplan from the current 3D studio scene.
 */
export function buildBlueprintSvg(
  cabins: CabinConfig[],
  equipment: EquipmentConfig[],
  bom: BomSummary
): string {
  const width = 1200;
  const height = 780;
  const pad = 90;

  let minX = -4;
  let maxX = 4;
  let minZ = -3;
  let maxZ = 3;

  for (const c of cabins) {
    const { lenM, widM } = getCabinFootprint(c);
    const swap = Math.abs(Math.sin(c.rotation?.[1] || 0)) > 0.7;
    const hw = (swap ? widM : lenM) / 2 + 0.8;
    const hd = (swap ? lenM : widM) / 2 + 0.8;
    minX = Math.min(minX, c.position[0] - hw);
    maxX = Math.max(maxX, c.position[0] + hw);
    minZ = Math.min(minZ, c.position[2] - hd);
    maxZ = Math.max(maxZ, c.position[2] + hd);
  }

  const spanX = Math.max(4, maxX - minX);
  const spanZ = Math.max(4, maxZ - minZ);
  const drawW = width - pad * 2;
  const drawH = height - pad * 2 - 90;
  const scale = Math.min(drawW / spanX, drawH / spanZ);

  const offsetX = pad + (drawW - spanX * scale) / 2;
  const offsetY = pad + (drawH - spanZ * scale) / 2;
  const toSvgX = (x: number) => offsetX + (x - minX) * scale;
  const toSvgY = (z: number) => offsetY + (z - minZ) * scale;

  const cabinNodes = cabins
    .map((c, idx) => {
      const { lenM, widM } = getCabinFootprint(c);
      const swap = Math.abs(Math.sin(c.rotation?.[1] || 0)) > 0.7;
      const wM = swap ? widM : lenM;
      const dM = swap ? lenM : widM;
      const wPx = wM * scale;
      const dPx = dM * scale;
      const cx = toSvgX(c.position[0]);
      const cy = toSvgY(c.position[2]);
      const x0 = cx - wPx / 2;
      const y0 = cy - dPx / 2;
      const ftL = Math.round(wM * 3.28084);
      const ftW = Math.round(dM * 3.28084);

      const openings = [...(c.doors || []), ...(c.windows || [])]
        .map((op) => {
          const isDoor = "door" in op || op.type.includes("DOOR");
          return `<circle cx="${(cx + (op.position?.[0] || 0) * scale).toFixed(1)}" cy="${(
            cy + (op.position?.[2] || 0) * scale
          ).toFixed(1)}" r="${isDoor ? 7 : 5}" fill="${isDoor ? "#f59e0b" : "#38bdf8"}" />`;
        })
        .join("");

      return `
        <g>
          <rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${wPx.toFixed(1)}" height="${dPx.toFixed(1)}" rx="6" fill="#0f172a" stroke="#34d399" stroke-width="3" />
          <line x1="${x0.toFixed(1)}" y1="${(y0 - 14).toFixed(1)}" x2="${(x0 + wPx).toFixed(1)}" y2="${(y0 - 14).toFixed(1)}" stroke="#94a3b8" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="${(y0 - 20).toFixed(1)}" text-anchor="middle" fill="#6ee7b7" font-size="13" font-family="monospace">${wM.toFixed(2)}m (${ftL}ft) x ${dM.toFixed(2)}m (${ftW}ft)</text>
          <text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-size="14" font-weight="bold" font-family="sans-serif">Module ${idx + 1}: ${escapeXml(c.type.replace(/_/g, " "))}</text>
          ${openings}
        </g>`;
    })
    .join("\n");

  const eqNodes = equipment
    .map((eq) => {
      const ex = toSvgX(eq.position[0]);
      const ey = toSvgY(eq.position[2]);
      const label = escapeXml(eq.type.replace(/_/g, " ").slice(0, 20));
      return `
        <g>
          <rect x="${(ex - 9).toFixed(1)}" y="${(ey - 9).toFixed(1)}" width="18" height="18" rx="4" fill="#1e293b" stroke="#22d3ee" stroke-width="2" />
          <text x="${(ex + 13).toFixed(1)}" y="${(ey + 4).toFixed(1)}" fill="#cbd5e1" font-size="11" font-family="monospace">${label}</text>
        </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#020617" />
  <g stroke="#1e293b" stroke-width="1">
    ${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 50}" y1="0" x2="${i * 50}" y2="${height}" />`).join("")}
    ${Array.from({ length: 16 }, (_, i) => `<line x1="0" y1="${i * 50}" x2="${width}" y2="${i * 50}" />`).join("")}
  </g>
  <text x="48" y="44" fill="#f8fafc" font-size="22" font-weight="bold" font-family="sans-serif">MyPrefabRoom — Scaled 2D Top-Down Blueprint</text>
  <text x="48" y="66" fill="#94a3b8" font-size="13" font-family="monospace">${cabins.length} Module(s) | ${equipment.length} Utility/Fixture(s) | Landed Est. INR ${Math.round(bom.totalCost || 0).toLocaleString("en-IN")}</text>
  ${cabinNodes}
  ${eqNodes}
  <rect x="48" y="${height - 86}" width="${width - 96}" height="56" rx="10" fill="#0f172a" stroke="#334155" />
  <text x="68" y="${height - 54}" fill="#e2e8f0" font-size="13" font-family="monospace">Legend: Green = Cabin Envelope | Amber Dot = Door | Blue Dot = Window | Cyan Box = Equipment</text>
  <text x="${width - 68}" y="${height - 54}" text-anchor="end" fill="#34d399" font-size="13" font-weight="bold" font-family="monospace">myprefabroom.com</text>
</svg>`;
}
