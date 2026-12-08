import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  calculateSiteLogistics,
  defaultsToVendorLogistics,
  DEFAULT_LOGISTICS_CONFIG,
} from "@/lib/logisticsEngine";
import {
  convertCurrency,
  getDefaultTaxPctForCountry,
  getLiveFxRates,
  normalizeCurrencyCode,
} from "@/lib/currency/fxEngine";
import { getDistanceUnitForCountry } from "@/lib/currency/fxEngine";
import { computeVendorDistanceKm, estimateTransitDays } from "@/lib/vendors/vendorRanking";
import { LogisticsConfig, VendorLogisticsSettings, ElementOptionsConfig } from "@/types";
import { encodeCbor } from "@/lib/binary/cborCodec";
import { encodeQuoteCompareProto } from "@/lib/binary/protoWireCodec";
import { encodeQuotesSbe } from "@/lib/binary/quoteSbeCodec";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`quotes-compare:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many quote calculations. Retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const {
      cabins = [],
      equipment = [],
      buyer = {} as {
        countryCode?: string;
        city?: string;
        latitude?: number;
        longitude?: number;
      },
      quantity = 1,
      logistics = {
        condition: "NEW",
        deliveryMode: "READY_BUILT",
        distanceKm: 40,
        roadWidth: "WIDE",
        placementLevel: "GROUND",
        insulationTier: "PUF_50MM",
      } as LogisticsConfig,
    } = body;

    const headerCountry =
      req.headers.get("cf-ipcountry") || req.headers.get("x-vercel-ip-country") || "";
    const buyerCountry =
      String(buyer?.countryCode || headerCountry || "")
        .trim()
        .toUpperCase() || null;
    const safeQty = Math.max(1, Math.min(20, Math.round(Number(quantity) || 1)));

    const [vendors, masterElements, masterAttributes, platformDefaults] = await Promise.all([
      prisma.vendorProfile.findMany({
        where: {
          approvalStatus: "APPROVED",
          user: { status: "ACTIVE" },
        },
        include: { rateCards: true, serviceAreas: true },
      }),
      prisma.masterElement.findMany({ where: { isActive: true } }),
      prisma.masterAttribute.findMany({ where: { isActive: true } }),
      prisma.logisticsDefaults.findUnique({ where: { id: "singleton" } }),
    ]);

    const defaultsCfg = platformDefaults || DEFAULT_LOGISTICS_CONFIG;
    const fx = await getLiveFxRates((defaultsCfg as any).fxOverridesJson);

    const hasDomesticMatch =
      Boolean(buyerCountry) &&
      vendors.some((v) => (v.countryCode || "IN").toUpperCase() === buyerCountry);

    const elementMap = new Map(masterElements.map((e) => [e.code, e]));
    const attrMap = new Map(masterAttributes.map((a) => [a.code, a]));

    const sponsoredIdsToTrack: string[] = [];

    const rawQuotes = vendors.map((vendor) => {
      const cardMap = new Map(vendor.rateCards.map((rc) => [rc.elementCode, rc]));
      const vendorCountry = (vendor.countryCode || "IN").toUpperCase();
      const vendorCur = normalizeCurrencyCode((vendor as any).currency, "INR");
      const fromInr = (val: number) =>
        vendorCur === "INR" ? val : Math.round(convertCurrency(val, "INR", vendorCur, fx.ratesPerInr));

      const localizedDefaultsCfg = {
        ...defaultsCfg,
        transportPerKm20ft: fromInr(defaultsCfg.transportPerKm20ft),
        transportPerKm40ft: fromInr(defaultsCfg.transportPerKm40ft),
        craneGroundFee: fromInr(defaultsCfg.craneGroundFee),
        craneTerraceFee: fromInr(defaultsCfg.craneTerraceFee),
        knockDownPerKm: fromInr(defaultsCfg.knockDownPerKm),
        knockDownAssemblyFee: fromInr(defaultsCfg.knockDownAssemblyFee),
        foundationGroundFee: fromInr(defaultsCfg.foundationGroundFee),
        foundationUpperFee: fromInr(defaultsCfg.foundationUpperFee),
        puf50mmCost: fromInr(defaultsCfg.puf50mmCost),
        flyRoofCanopyPrice: fromInr(defaultsCfg.flyRoofCanopyPrice),
      };

      let vendorCfg: VendorLogisticsSettings & {
        shipsInternationally?: boolean;
        supportsMilestones?: boolean;
      } = defaultsToVendorLogistics(localizedDefaultsCfg);
      const logCard = cardMap.get("__VENDOR_LOGISTICS__");
      if (logCard?.attributeModifiersJson) {
        try {
          vendorCfg = { ...vendorCfg, ...JSON.parse(logCard.attributeModifiersJson) };
        } catch {}
      }

      const isLocalCountry = !buyerCountry || vendorCountry === buyerCountry;
      const computedKm = computeVendorDistanceKm(
        {
          countryCode: buyerCountry,
          city: buyer?.city,
          latitude: buyer?.latitude,
          longitude: buyer?.longitude,
        },
        vendor
      );
      const effectiveDistanceKm =
        computedKm ?? (typeof logistics.distanceKm === "number" ? logistics.distanceKm : 40);

      const cityMatch =
        Boolean(buyer?.city) &&
        vendor.serviceAreas?.some(
          (sa) => sa.cityName.toLowerCase() === buyer!.city!.trim().toLowerCase()
        );
      const inServiceArea =
        Boolean(cityMatch) ||
        (isLocalCountry && effectiveDistanceKm <= (vendor.serviceRadiusKm || 150));

      const shipsInternationally = Boolean(
        vendorCfg.shipsInternationally ?? (vendor as any).shipsInternationally ?? vendorCfg.knockDownSupported
      );
      const fulfillmentType: "DOMESTIC" | "EXPORT" = isLocalCountry ? "DOMESTIC" : "EXPORT";
      const supportsMilestones = vendorCfg.supportsMilestones !== false;
      const kycVerified = Boolean(
        (vendor as any).kycVerified || (vendor.gstin && vendor.gstin.trim()) || vendor.kycDocUrl
      );

      // Compute site logistics per vendor using vendor-specific real road distance
      const vendorLogisticsInput: LogisticsConfig = {
        ...logistics,
        distanceKm: isLocalCountry ? Math.min(effectiveDistanceKm, 2500) : 120,
        deliveryMode:
          fulfillmentType === "EXPORT" && logistics.deliveryMode === "READY_BUILT"
            ? "KNOCK_DOWN"
            : logistics.deliveryMode,
      };
      const siteCalc = calculateSiteLogistics(
        cabins,
        vendorLogisticsInput,
        vendorCfg,
        localizedDefaultsCfg,
        buyerCountry || vendorCountry
      );
      if (fulfillmentType === "EXPORT" && logistics.deliveryMode !== "SELF_PICKUP") {
        // Sea flat-pack container + port handling estimate when exporting cross-border
        siteCalc.transportCost += fromInr(cabins.some((c: any) => c.type === "CABIN_40FT") ? 195000 : 115000);
      }
      const cabinMultiplier = 1 - siteCalc.conditionDiscountPct / 100;

      let subtotal = 0;

      const getElementPrice = (code: string, attrCodes: string[] = [], multiplier = 1) => {
        const card = cardMap.get(code);
        const masterEl = elementMap.get(code);
        const basePrice = card ? card.baseUnitPrice : fromInr(masterEl?.baseCost || 0);
        let unit = Math.round(basePrice * multiplier);

        let vendorMods: Record<string, number> = {};
        if (card?.attributeModifiersJson) {
          try {
            vendorMods = JSON.parse(card.attributeModifiersJson);
          } catch {}
        }

        for (const ac of attrCodes) {
          if (vendorMods[ac] !== undefined) {
            unit += Number(vendorMods[ac]);
          } else {
            const masterAttr = attrMap.get(ac);
            if (masterAttr) {
              unit += fromInr(Number(masterAttr.costModifier) || 0);
            }
          }
        }
        return unit;
      };

      for (const c of cabins) {
        const finishCodes = c.wallFinish ? [c.wallFinish] : [];
        subtotal += getElementPrice(c.type, finishCodes, cabinMultiplier);

        for (const d of c.doors || []) {
          const modCodes: string[] = [];
          if (d.glassType) modCodes.push(d.glassType);
          if (d.frameMaterial) modCodes.push(d.frameMaterial);
          subtotal += getElementPrice(d.type, modCodes);
        }

        for (const w of c.windows || []) {
          const modCodes: string[] = [];
          if (w.glassType) modCodes.push(w.glassType);
          if (w.frameMaterial) modCodes.push(w.frameMaterial);
          subtotal += getElementPrice(w.type, modCodes);
        }
      }

      for (const eq of equipment) {
        const masterEl = elementMap.get(eq.type);
        const card = cardMap.get(eq.type);
        let price = card ? card.baseUnitPrice : fromInr(masterEl?.baseCost || 0);

        let options: ElementOptionsConfig = {};
        if (masterEl?.optionsJson) {
          try {
            options = JSON.parse(masterEl.optionsJson);
          } catch {}
        }

        const brandMatch = options.brands?.find((b) => b.name === eq.brand);
        if (brandMatch) price += fromInr(brandMatch.modifier || 0);
        const capMatch = options.capacities?.find((c) => c.label === eq.capacity);
        if (capMatch) price += fromInr(capMatch.modifier || 0);
        const finMatch = options.finishes?.find((f) => f.label === eq.finish);
        if (finMatch) price += fromInr(finMatch.modifier || 0);

        subtotal += price;
      }

      const scaledProduct = subtotal * safeQty;
      const scaledFoundation = siteCalc.foundationOrCanopyCost * safeQty;
      const taxableSubtotal = scaledProduct + scaledFoundation;
      const effectiveTaxRatePct = getDefaultTaxPctForCountry(
        buyerCountry || vendorCountry,
        vendorCur
      );
      const tax = Math.round(taxableSubtotal * (effectiveTaxRatePct / 100));
      const scaledTransport = siteCalc.transportCost * safeQty;
      const scaledCrane = siteCalc.craneOrAssemblyCost * safeQty;
      const totalCost = taxableSubtotal + tax + scaledTransport + scaledCrane;
      const normalizedPriceInr = Math.round(
        convertCurrency(totalCost, vendorCur, "INR", fx.ratesPerInr)
      );

      const effectiveWarranty =
        logistics.condition === "NEW"
          ? vendor.warrantyYears
          : logistics.condition === "REFURB_READY"
          ? vendorCfg.refurbWarrantyYears
          : 0;

      const sampleNotes = vendor.rateCards.find((r) => r.elementCode !== "__VENDOR_LOGISTICS__")
        ?.warrantyNotes;

      const monthlyBudgetCap = (vendor.adDailyCap || 0) * 30;
      const isAdLive =
        vendor.isSponsored &&
        vendor.adStatus === "ACTIVE" &&
        (monthlyBudgetCap <= 0 || vendor.adSpentMonth < monthlyBudgetCap);

      if (isAdLive) {
        sponsoredIdsToTrack.push(vendor.id);
      }

      const transitDays = estimateTransitDays(effectiveDistanceKm, fulfillmentType);
      const baseLeadDays =
        logistics.condition === "NEW"
          ? vendor.leadDays
          : Math.max(4, Math.round(vendor.leadDays / 2));

      return {
        vendorId: vendor.id,
        companyName: vendor.companyName,
        logoUrl: vendor.logoUrl || null,
        city: vendor.city,
        countryCode: vendorCountry,
        currency: vendorCur,
        phone: vendor.phone,
        rating: vendor.rating,
        leadDays: baseLeadDays,
        transitDays,
        totalEtaDays: baseLeadDays + transitDays,
        warrantyYears: effectiveWarranty,
        isSponsored: isAdLive,
        isPartnerFeatured: Boolean(vendor.isPartnerFeatured),
        sponsoredBidAmt: isAdLive ? vendor.sponsoredBidAmt : 0,
        adHeadline: isAdLive ? vendor.adHeadline : null,
        subtotal: taxableSubtotal,
        tax,
        taxRatePct: effectiveTaxRatePct,
        transportCost: scaledTransport,
        craneOrAssemblyCost: scaledCrane,
        totalCost,
        normalizedPriceInr,
        distanceKm: computedKm,
        distanceUnit: getDistanceUnitForCountry(buyerCountry || vendorCountry, vendorCur),
        inServiceArea,
        isLocalCountry,
        fulfillmentType,
        incotermHint:
          fulfillmentType === "EXPORT"
            ? "FOB / CIF Flat-Pack Container (HS 9406)"
            : "Ex-Works / Site Delivered",
        kycVerified,
        supportsMilestones,
        shipsInternationally,
        knockDownSupported: vendorCfg.knockDownSupported,
        sellsRefurbished: vendorCfg.sellsRefurbished,
        refurbStockCount: vendorCfg.refurbStockCount,
        features: [
          effectiveWarranty > 0
            ? `${effectiveWarranty}-Yr Structural & Leak Warranty`
            : "Used WWT Shell (Dry Inspected)",
          fulfillmentType === "EXPORT"
            ? "Ships Flat-Pack Container Globally (HS 9406)"
            : logistics.condition !== "NEW"
            ? `${vendorCfg.refurbStockCount} Used Units Ready in Yard`
            : `Ready in ${baseLeadDays}d + ~${transitDays}d delivery`,
          logistics.deliveryMode === "KNOCK_DOWN" || fulfillmentType === "EXPORT"
            ? vendorCfg.knockDownSupported
              ? "Flat-Pack Narrow-Lane Delivery OK"
              : "Ready-Built Truck Only"
            : sampleNotes || "Pre-wired & leak-tested at factory",
        ],
      };
    });

    // Domestic-first when buyer country has makers; when 0 domestic makers exist, return export-capable makers.
    const quotes =
      hasDomesticMatch || !buyerCountry
        ? rawQuotes
        : rawQuotes.filter((q) => q.shipsInternationally || q.knockDownSupported);

    if (sponsoredIdsToTrack.length > 0) {
      prisma.vendorProfile
        .updateMany({
          where: { id: { in: sponsoredIdsToTrack } },
          data: { adImpressions: { increment: 1 } },
        })
        .catch(() => {});
    }

    const formatParam = new URL(req.url).searchParams.get("format")?.toLowerCase() || "";
    const acceptHeader = (req.headers.get("accept") || "").toLowerCase();
    const payload = { quotes, ratesPerInr: fx.ratesPerInr };

    if (formatParam === "sbe" || acceptHeader.includes("application/x-sbe")) {
      return new NextResponse(Buffer.from(encodeQuotesSbe(payload)), {
        headers: { "Content-Type": "application/x-sbe", "Cache-Control": "no-store" },
      });
    }
    if (formatParam === "proto" || formatParam === "protobuf" || acceptHeader.includes("application/x-protobuf")) {
      return new NextResponse(Buffer.from(encodeQuoteCompareProto(payload)), {
        headers: { "Content-Type": "application/x-protobuf", "Cache-Control": "no-store" },
      });
    }
    if (formatParam === "cbor" || acceptHeader.includes("application/cbor")) {
      return new NextResponse(Buffer.from(encodeCbor(payload)), {
        headers: { "Content-Type": "application/cbor", "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(payload);
  } catch (error: any) {
    console.error("POST /api/quotes/compare error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
