import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { searchWorldGeo } from "@/lib/geo/worldGeo";
import { autocompleteOsmPlaces } from "@/lib/geo/zoneLookup";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`loc-auto:${getClientIp(req)}`, 45, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many location queries" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [], osmResults: [] });
  }

  const offlineHits = searchWorldGeo(q, 10);
  const osmHits = offlineHits.length < 6 && q.length >= 3 ? await autocompleteOsmPlaces(q) : [];

  return NextResponse.json(
    { results: offlineHits, osmResults: osmHits },
    { headers: { "Cache-Control": "public, max-age=300" } }
  );
}
