import { describe, expect, it } from "vitest";
import {
  STATIC_FX_PER_INR,
  convertCurrency,
  formatConvertedMoney,
  formatDistanceValue,
  formatMoney,
  getDistanceUnitForCountry,
  getTaxLabelForCountry,
  normalizeCurrencyCode,
  resolveCurrencyForCountry,
} from "@/lib/currency/fxEngine";

describe("Multi-Currency FX Engine", () => {
  it("normalizes currencies and resolves default currency by country", () => {
    expect(normalizeCurrencyCode("usd")).toBe("USD");
    expect(normalizeCurrencyCode("", "GBP")).toBe("GBP");
    expect(normalizeCurrencyCode("INVALID123", "EUR")).toBe("EUR");
    expect(resolveCurrencyForCountry("US")).toBe("USD");
    expect(resolveCurrencyForCountry("IN")).toBe("INR");
    expect(resolveCurrencyForCountry("GB")).toBe("GBP");
  });

  it("converts between INR, USD, and GBP accurately without double conversion", () => {
    const rates = { ...STATIC_FX_PER_INR, INR: 1, USD: 0.012, GBP: 0.009 };

    // Same currency stays identical
    expect(convertCurrency(100000, "INR", "INR", rates)).toBe(100000);
    expect(convertCurrency(4500, "USD", "USD", rates)).toBe(4500);

    // INR -> USD
    expect(convertCurrency(100000, "INR", "USD", rates)).toBeCloseTo(1200, 5);

    // USD -> INR -> USD round trip
    const inr = convertCurrency(1200, "USD", "INR", rates);
    expect(inr).toBeCloseTo(100000, 5);
    expect(convertCurrency(inr, "INR", "USD", rates)).toBeCloseTo(1200, 5);

    // Cross-currency USD -> GBP (1200 / 0.012 * 0.009 = 900)
    expect(convertCurrency(1200, "USD", "GBP", rates)).toBeCloseTo(900, 5);
  });

  it("formats compact and standard prices properly per currency", () => {
    expect(formatMoney(350000, "INR")).toBe("₹3,50,000");
    expect(formatMoney(350000, "INR", { compact: true })).toBe("₹3.5L");
    expect(formatMoney(4500, "USD")).toBe("$4,500");
    expect(formatMoney(4500, "USD", { compact: true })).toBe("$4.5k");

    const rates = { ...STATIC_FX_PER_INR, INR: 1, USD: 0.012 };
    expect(formatConvertedMoney(100000, "INR", "USD", rates)).toBe("$1,200");
    expect(formatConvertedMoney(4500, "USD", "USD", rates)).toBe("$4,500");
  });

  it("selects localized tax label and distance units cleanly", () => {
    expect(getTaxLabelForCountry("IN")).toBe("GST");
    expect(getTaxLabelForCountry("GB")).toBe("VAT");
    expect(getTaxLabelForCountry("US")).toBe("Est. Tax");

    expect(getDistanceUnitForCountry("US")).toBe("mi");
    expect(getDistanceUnitForCountry("GB")).toBe("mi");
    expect(getDistanceUnitForCountry("IN")).toBe("km");

    expect(formatDistanceValue(100, "IN")).toBe("100 km");
    expect(formatDistanceValue(100, "US")).toBe("62 mi");
  });
});
