import { fetchOgMeta, renderOgCard } from "@/lib/ogCardRenderer";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function GuideOpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const meta = await fetchOgMeta("guide", params.slug);
  return renderOgCard({
    title: meta.title || "Modular & Prefab Room Authority Buyer Guide",
    badge: meta.badge || "PE Verified Guide",
    footerLeft: meta.footerLeft || "Technical Review: Dr. Priya Nair, PE",
    footerRight: "myprefabroom.com",
    brandLabel: "MyPrefabRoom",
    theme: "emerald",
  });
}
