import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EmbedFrameView } from "@/components/embed/EmbedFrameView";

export const dynamic = "force-dynamic";

export default async function EmbedDesignPage({
  params,
}: {
  params: { slug: string };
}) {
  const design = await prisma.design
    .findUnique({
      where: { slug: params.slug },
      include: {
        versions: {
          take: 1,
          orderBy: { versionNumber: "desc" },
          select: { sceneJson: true },
        },
      },
    })
    .catch(() => null);

  if (!design || !design.isPublic) {
    notFound();
  }

  let sceneData: Record<string, any> = { cabins: [], equipment: [] };
  try {
    if (design.versions[0]?.sceneJson) {
      sceneData = JSON.parse(design.versions[0].sceneJson);
    }
  } catch {}

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const cleanSlug = encodeURIComponent(design.slug);

  return (
    <EmbedFrameView
      title={design.title}
      subtitle="Interactive 3D Prefab Layout"
      studioHref={`${siteUrl}/?design=${cleanSlug}`}
      detailHref={`${siteUrl}/design/${cleanSlug}`}
      scene={sceneData}
    />
  );
}
