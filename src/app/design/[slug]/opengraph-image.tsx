import { fetchOgMeta, renderOgCard } from "@/lib/ogCardRenderer";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function DesignOpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const meta = await fetchOgMeta("design", params.slug);
  return renderOgCard({
    title: meta.title || "Custom 3D Modular Prefab Room",
    badge: meta.badge || "Live 3D Configurator Spec",
    footerLeft: meta.footerLeft || "Architect: MyPrefabRoom Studio",
    footerRight: "Open Interactive 3D + BOM",
    brandLabel: "MyPrefabRoom 3D Spec",
    theme: "cyan",
  });
}
