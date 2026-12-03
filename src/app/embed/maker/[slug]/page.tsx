import React from "react";
import { notFound } from "next/navigation";
import { Box, ShieldCheck, Star } from "lucide-react";
import { getPublicMakerBySlug } from "@/lib/vendors/publicMakerReader";
import { convertCurrency, formatMoney } from "@/lib/currency/fxEngine";

export const dynamic = "force-dynamic";

export default async function EmbedMakerWidgetPage({
  params,
}: {
  params: { slug: string };
}) {
  const maker = await getPublicMakerBySlug(params.slug);
  if (!maker) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const startingText = maker.cabin20RateInr
    ? formatMoney(convertCurrency(maker.cabin20RateInr, maker.currency, maker.currency), maker.currency)
    : "Instant BOM";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 flex items-center justify-center font-sans">
      <div className="w-full max-w-md rounded-2xl border-2 border-emerald-400 bg-white p-5 space-y-4 shadow-md">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified 3D Cabin Maker
          </span>
          <span className="inline-flex items-center gap-1 text-amber-800 font-mono font-bold">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            {maker.rating.toFixed(1)}
          </span>
        </div>

        <div className="space-y-1">
          <h1 className="text-lg font-extrabold text-slate-900">{maker.companyName}</h1>
          <p className="text-xs text-slate-700">
            Customize our {maker.city} prefab cabins in interactive 3D — instant BOM &amp; crane check from{" "}
            <strong className="text-emerald-800">{startingText}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`${siteUrl}/?vendor=${encodeURIComponent(maker.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs text-center inline-flex items-center justify-center gap-1.5 transition"
          >
            <Box className="w-4 h-4" />
            <span>Configure in 3D</span>
          </a>
          <a
            href={`${siteUrl}/makers/${encodeURIComponent(maker.slug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-semibold text-xs text-center transition"
          >
            Rate Card
          </a>
        </div>

        <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
          <span>{maker.leadDays}d lead • {maker.warrantyYears}yr warranty</span>
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-800 hover:underline font-semibold"
          >
            Powered by MyPrefabRoom 3D
          </a>
        </div>
      </div>
    </div>
  );
}
