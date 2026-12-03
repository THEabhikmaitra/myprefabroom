import React, { useId } from "react";

/**
 * Lightweight zero-network architectural schematic rendered inline on /floorplans
 * cards (avoids 18 concurrent Edge ImageResponse renders during page load).
 */
export const PresetSchematicThumb: React.FC<{
  title: string;
  sizeLabel: string;
  sector?: string;
  cabinsCount?: number;
  stories?: 1 | 2;
  hasSolar?: boolean;
  hasWashroom?: boolean;
}> = ({
  title,
  sizeLabel,
  sector = "Modular",
  cabinsCount = 1,
  stories = 1,
  hasSolar = false,
  hasWashroom = false,
}) => {
  const patternId = useId();
  return (
    <div className="relative h-44 bg-gradient-to-br from-slate-100 via-white to-emerald-50 border-b border-slate-200 p-4 flex flex-col justify-between overflow-hidden select-none">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 z-10">
        <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-bold text-slate-800">
          {sizeLabel}
        </span>
        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold uppercase">
          {stories === 2 ? "G+1 Stacked" : cabinsCount > 1 ? "Twin-Bay" : sector}
        </span>
      </div>

      {/* Crisp Blueprint Floorplan Wireframe */}
      <svg
        viewBox="0 0 280 96"
        role="img"
        aria-label={`${title} schematic floorplan`}
        className="w-full h-24 text-slate-800"
      >
        <defs>
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#cbd5e1" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="4" y="4" width="272" height="88" rx="6" fill={`url(#${patternId})`} stroke="#94a3b8" strokeWidth="1" />
        {/* Primary Cabin Shell */}
        <rect
          x="28"
          y={stories === 2 ? "16" : "22"}
          width="224"
          height={stories === 2 ? "30" : "52"}
          rx="3"
          fill="#ecfdf5"
          stroke="#047857"
          strokeWidth="2.5"
        />
        {stories === 2 && (
          <rect x="28" y="52" width="224" height="30" rx="3" fill="#ecfeff" stroke="#0e7490" strokeWidth="2.5" />
        )}
        {/* Glazing / Door indicators */}
        <line x1="78" y1="22" x2="122" y2="22" stroke="#0284c7" strokeWidth="3.5" />
        <line x1="158" y1="74" x2="208" y2="74" stroke="#0284c7" strokeWidth="3.5" />
        {hasWashroom && (
          <rect x="198" y="25" width="48" height="46" fill="#e0f2fe" stroke="#0369a1" strokeDasharray="3 2" strokeWidth="1.2" />
        )}
        {hasSolar && (
          <g stroke="#d97706" strokeWidth="1.2" fill="#fef3c7">
            <rect x="42" y="8" width="22" height="10" rx="1" />
            <rect x="68" y="8" width="22" height="10" rx="1" />
            <rect x="94" y="8" width="22" height="10" rx="1" />
          </g>
        )}
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 z-10">
        <span>CAD Blueprint • Live BOM</span>
        {hasSolar && <span className="text-amber-800 font-bold">☀ Solar Ready</span>}
        {hasWashroom && !hasSolar && <span className="text-cyan-800 font-bold">🚿 Wet Pod</span>}
      </div>
    </div>
  );
};
