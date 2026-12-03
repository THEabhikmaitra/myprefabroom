import { renderOgCard } from "@/lib/ogCardRenderer";
import { getRoomPresetByCode } from "@/lib/roomPresets";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function FloorplanOpenGraphImage({
  params,
}: {
  params: { code: string };
}) {
  const preset = getRoomPresetByCode(params.code);
  return renderOgCard({
    title: preset?.title || "Modular Prefab & Portacabin Blueprint",
    badge: preset?.sizeLabel || "160–640 sq.ft Prefab Spec",
    footerLeft: preset?.specs?.wallInsulation || "Steel Frame • Insulated Panel • Turnkey BOM",
    footerRight: preset?.approxPriceLabel || "Customize in 3D Studio",
    brandLabel: "MyPrefabRoom Blueprints",
    theme: "emerald",
  });
}
