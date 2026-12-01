import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLiveFxRates, resolveCurrencyForCountry } from "@/lib/currency/fxEngine";
import { getAllCountries } from "@/lib/geo/worldGeo";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    // 1. Cloudflare / Vercel edge geo country header; defaults to US/USD when unknown or localhost
    const cfCountry =
      req.headers.get("cf-ipcountry") ||
      req.headers.get("x-vercel-ip-country") ||
      "";
    const cleanCountry = cfCountry.trim().toUpperCase();
    const detectedCountry =
      cleanCountry && cleanCountry.length === 2 && cleanCountry !== "XX" && cleanCountry !== "T1"
        ? cleanCountry
        : "US";
    const detectedCurrency = resolveCurrencyForCountry(detectedCountry, "USD");

    let fxOverridesJson: string | null = null;
    try {
      const ld = await prisma.logisticsDefaults.findUnique({
        where: { id: "singleton" },
        select: { fxOverridesJson: true },
      });
      fxOverridesJson = ld?.fxOverridesJson || null;
    } catch {
      fxOverridesJson = null;
    }

    const fx = await getLiveFxRates(fxOverridesJson);
    const compact = req.nextUrl.searchParams.get("compact") === "1";

    return NextResponse.json(
      {
        detectedCountry,
        detectedCurrency,
        ratesPerInr: fx.ratesPerInr,
        source: fx.source,
        updatedAt: fx.updatedAt,
        ...(compact
          ? {}
          : {
              countryCurrencies: getAllCountries().map((c) => ({
                code: c.code,
                name: c.name,
                flag: c.flag,
                currency: (c.currency || "USD").toUpperCase(),
              })),
            }),
      },
      {
        headers: {
          "Cache-Control": "private, max-age=300",
        },
      }
    );
  } catch (error: any) {
    console.error("GET /api/geo/fx error:", error);
    return NextResponse.json(
      {
        detectedCountry: "US",
        detectedCurrency: "USD",
        ratesPerInr: { INR: 1, USD: 0.0118, GBP: 0.0093, EUR: 0.0112, AUD: 0.0182 },
        source: "fallback",
        updatedAt: new Date().toISOString(),
        countryCurrencies: [],
      },
      { status: 200 }
    );
  }
}
