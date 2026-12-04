import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRoomPresetByCode } from "@/lib/roomPresets";
import { EmbedFrameView } from "@/components/embed/EmbedFrameView";

export const dynamic = "force-dynamic";

export default async function EmbedFloorplanPage({
  params,
}: {
  params: { code: string };
}) {
  const presetRow = await prisma.roomPreset
    .findUnique({ where: { code: params.code } })
    .catch(() => null);
  const staticPreset = getRoomPresetByCode(params.code);

  if (!presetRow && !staticPreset) {
    notFound();
  }

  const title = presetRow?.title || staticPreset!.title;
  const sizeLabel = presetRow?.sizeLabel || staticPreset!.sizeLabel;

  let sceneData: Record<string, any> = staticPreset
    ? { environment: staticPreset.environment, cabins: staticPreset.cabins, equipment: staticPreset.equipment }
    : { cabins: [], equipment: [] };
  if (presetRow?.sceneJson) {
    try {
      const parsed = JSON.parse(presetRow.sceneJson);
      if (Array.isArray(parsed.cabins)) {
        sceneData = { environment: presetRow.environment, ...parsed };
      }
    } catch {}
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const cleanCode = encodeURIComponent(params.code);

  return (
    <EmbedFrameView
      title={title}
      subtitle={`${sizeLabel} • Modular Blueprint`}
      studioHref={`${siteUrl}/?preset=${cleanCode}`}
      detailHref={`${siteUrl}/floorplans/${cleanCode}`}
      scene={sceneData}
    />
  );
}
