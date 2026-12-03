"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { GlobalLocationSelect, type SelectedGlobalLocation } from "@/components/geo/GlobalLocationSelect";
import { BrandLogoInput } from "@/components/vendor/BrandLogoInput";
import { POPULAR_CURRENCIES, resolveCurrencyForCountry } from "@/lib/currency/fxEngine";

const SPECIALTY_CHIPS = [
  "Insulated backyard offices",
  "Container guest homes",
  "Portable cafes & shops",
  "Security & site cabins",
  "Rooftop extra rooms",
];

const DELIVERY_PRESETS = [
  { days: 7, title: "Express", sub: "~7 days" },
  { days: 14, title: "Standard", sub: "~14 days" },
  { days: 21, title: "Custom Build", sub: "~21 days" },
];

const WARRANTY_PRESETS = [
  { years: 2, title: "2 Years", sub: "Basic frame" },
  { years: 5, title: "5 Years", sub: "Most popular" },
  { years: 10, title: "10 Years", sub: "Heavy duty" },
];

export interface VendorOnboardingWizardProps {
  companyName: string;
  setCompanyName: (v: string) => void;
  logoUrl: string;
  setLogoUrl: (v: string) => void;
  tagline: string;
  setTagline: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  locMeta: Partial<SelectedGlobalLocation>;
  setLocMeta: (v: Partial<SelectedGlobalLocation>) => void;
  streetAddress: string;
  setStreetAddress: (v: string) => void;
  postalCode: string;
  setPostalCode: (v: string) => void;
  currency: string;
  setCurrency: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  contactEmail: string;
  setContactEmail: (v: string) => void;
  leadDays: number;
  setLeadDays: (v: number) => void;
  warrantyYears: number;
  setWarrantyYears: (v: number) => void;
  isRegistering: boolean;
  regError: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onSignOut: () => void;
}

/** Layman-friendly 3-step maker onboarding wizard with GPS/autocomplete location picker and mobile ergonomics. */
export const VendorOnboardingWizard: React.FC<VendorOnboardingWizardProps> = ({
  companyName,
  setCompanyName,
  logoUrl,
  setLogoUrl,
  tagline,
  setTagline,
  city,
  setCity,
  locMeta,
  setLocMeta,
  streetAddress,
  setStreetAddress,
  postalCode,
  setPostalCode,
  currency,
  setCurrency,
  phone,
  setPhone,
  contactEmail,
  setContactEmail,
  leadDays,
  setLeadDays,
  warrantyYears,
  setWarrantyYears,
  isRegistering,
  regError,
  onSubmit,
  onSignOut,
}) => {
  const uid = useId();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [showManualCity, setShowManualCity] = useState(false);
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const [customDaysMode, setCustomDaysMode] = useState(
    !DELIVERY_PRESETS.some((p) => p.days === leadDays)
  );
  const [customWarrantyMode, setCustomWarrantyMode] = useState(
    !WARRANTY_PRESETS.some((p) => p.years === warrantyYears)
  );

  const headingRef = useRef<HTMLHeadingElement>(null);
  const companyRef = useRef<HTMLInputElement>(null);
  const manualCityRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const activeCurrencyMeta =
    POPULAR_CURRENCIES.find((c) => c.code === currency) || POPULAR_CURRENCIES[0];

  const handleToggleSpecialty = (chip: string) => {
    const clean = tagline.trim();
    const lower = clean.toLowerCase();
    if (lower.includes(chip.toLowerCase())) {
      const next = clean
        .split("•")
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== chip.toLowerCase())
        .join(" • ");
      setTagline(next);
    } else {
      setTagline(clean ? `${clean} • ${chip}` : chip);
    }
  };

  const goNextStep = () => {
    setStepError(null);
    if (step === 1) {
      if (companyName.trim().length < 2) {
        setStepError("Please enter your workshop or brand name (at least 2 letters) to continue.");
        companyRef.current?.focus();
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (city.trim().length < 2) {
        setStepError("Please pick your city/town above (or tap GPS / type manually) so nearby buyers find you.");
        if (!showManualCity) setShowManualCity(true);
        setTimeout(() => manualCityRef.current?.focus(), 0);
        return;
      }
      setStep(3);
    }
  };

  const handleStepClick = (targetStep: 1 | 2 | 3) => {
    if (targetStep === step) return;
    if (targetStep < step) {
      setStepError(null);
      setStep(targetStep);
      return;
    }
    if (targetStep === 2 && companyName.trim().length >= 2) {
      setStepError(null);
      setStep(2);
    } else if (targetStep === 3 && companyName.trim().length >= 2 && city.trim().length >= 2) {
      setStepError(null);
      setStep(3);
    }
  };

  const handleWizardSubmit = (e: React.FormEvent) => {
    if (step < 3) {
      e.preventDefault();
      goNextStep();
      return;
    }
    if (!contactEmail.trim() || !contactEmail.includes("@")) {
      e.preventDefault();
      setStepError("Please enter a valid contact email where quote notifications should arrive.");
      emailRef.current?.focus();
      return;
    }
    setStepError(null);
    onSubmit(e);
  };

  const stepsMeta: Array<{ id: 1 | 2 | 3; label: string; short: string }> = [
    { id: 1, label: "Your Brand", short: "Brand" },
    { id: 2, label: "Workshop Spot", short: "Location" },
    { id: 3, label: "Promise & Contact", short: "Finish" },
  ];

  const displayedError = stepError || regError;

  return (
    <form
      onSubmit={handleWizardSubmit}
      noValidate
      aria-labelledby={`${uid}-wizard-title`}
      className="space-y-5"
    >
      {/* Top Intro + Progress */}
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 id={`${uid}-wizard-title`} className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
              Join MyPrefabRoom in 3 Quick Steps
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Takes about 60 seconds. Set up your maker profile now and start receiving local buyer quotes.
            </p>
          </div>
        </div>

        <nav aria-label="Registration steps" className="space-y-2">
          <ol className="grid grid-cols-3 gap-1.5">
            {stepsMeta.map((item) => {
              const isDone = step > item.id;
              const isActive = step === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleStepClick(item.id)}
                    aria-current={isActive ? "step" : undefined}
                    className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition flex items-center gap-2 ${
                      isActive
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm"
                        : isDone
                        ? "bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50/50"
                        : "bg-slate-50 border-slate-200 text-slate-500"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-emerald-600 text-white"
                          : isDone
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3" /> : item.id}
                    </span>
                    <span className="text-[11px] font-bold truncate">
                      <span className="sm:hidden">{item.short}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 transition-all duration-300"
              style={{ width: `${Math.round((step / 3) * 100)}%` }}
            />
          </div>
        </nav>
      </div>

      {displayedError && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-medium text-red-900"
        >
          {displayedError}
        </div>
      )}

      {/* STEP 1: Brand Identity */}
      {step === 1 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-sm font-extrabold text-slate-900 focus:outline-none"
            >
              Step 1: What should buyers call your workshop?
            </h2>
            <span className="text-[11px] font-mono font-bold text-slate-500">1 / 3</span>
          </div>

          {/* Live Buyer Card Preview */}
          <div className="p-3 rounded-2xl bg-gradient-to-br from-slate-50 to-emerald-50/40 border border-slate-200 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Preview logo"
                  className="w-full h-full object-contain"
                />
              ) : (
                <Building2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>Live Buyer Card Preview</span>
              </div>
              <div className="text-sm font-extrabold text-slate-900 truncate">
                {companyName.trim() || "Your Workshop Name"}
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                {tagline.trim() || "Insulated prefab rooms & garden studios"}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={`${uid}-company`} className="block text-xs font-bold text-slate-800 mb-1">
              Factory or Company Name <span aria-hidden="true" className="text-red-600">*</span>
            </label>
            <input
              ref={companyRef}
              id={`${uid}-company`}
              name="companyName"
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="organization"
              enterKeyHint="next"
              aria-invalid={Boolean(stepError && companyName.trim().length < 2)}
              aria-describedby={`${uid}-company-help`}
              placeholder="e.g. Bharat Modular Cabins"
              value={companyName}
              onChange={(e) => {
                setStepError(null);
                setCompanyName(e.target.value);
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            />
            <p id={`${uid}-company-help`} className="text-[11px] text-slate-600 mt-1">
              Use the everyday business name buyers look for on invoices and maps.
            </p>
          </div>

          <div>
            <label htmlFor={`${uid}-tagline`} className="block text-xs font-bold text-slate-800 mb-1">
              What do you build? <span className="font-normal text-slate-500">(Tap quick chips or type)</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SPECIALTY_CHIPS.map((chip) => {
                const selected = tagline.toLowerCase().includes(chip.toLowerCase());
                return (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToggleSpecialty(chip)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-full border text-[11px] font-semibold transition ${
                      selected
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-slate-50 border-slate-300 text-slate-700 hover:border-emerald-500"
                    }`}
                  >
                    {selected ? `✓ ${chip}` : `+ ${chip}`}
                  </button>
                );
              })}
            </div>
            <input
              id={`${uid}-tagline`}
              name="tagline"
              type="text"
              maxLength={180}
              enterKeyHint="next"
              placeholder="e.g. Insulated backyard offices & rooftop rooms with crane delivery"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            />
          </div>

          <BrandLogoInput
            idPrefix="reg-wizard"
            label="Shop / Brand Logo (Optional — adds buyer trust)"
            value={logoUrl}
            onChange={setLogoUrl}
          />
        </section>
      )}

      {/* STEP 2: Location Picker + Currency */}
      {step === 2 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-sm font-extrabold text-slate-900 focus:outline-none"
            >
              Step 2: Where is your factory or showroom?
            </h2>
            <span className="text-[11px] font-mono font-bold text-slate-500">2 / 3</span>
          </div>

          {city.trim() && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-emerald-800">Selected Hub Location</div>
                  <div className="font-bold text-slate-900 truncate">{city}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowManualCity((v) => !v)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                {showManualCity ? "Hide text edit" : "Edit wording"}
              </button>
            </div>
          )}

          <GlobalLocationSelect
            enableGps
            label="Tap GPS, search your city, or pick Country / State / City"
            onSelect={(loc) => {
              setStepError(null);
              setCity(loc.formattedCity);
              setLocMeta(loc);
              if (loc.streetAddress && !streetAddress.trim()) {
                setStreetAddress(loc.streetAddress);
              }
              if (loc.postalCode && !postalCode.trim()) {
                setPostalCode(loc.postalCode);
              }
              if (loc.countryCode) {
                setCurrency(resolveCurrencyForCountry(loc.countryCode, "USD"));
              }
            }}
          />

          {(showManualCity || !city.trim()) && (
            <div>
              <label htmlFor={`${uid}-city-manual`} className="block text-xs font-bold text-slate-800 mb-1">
                City &amp; State Label <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                ref={manualCityRef}
                id={`${uid}-city-manual`}
                name="city"
                type="text"
                required
                minLength={2}
                autoComplete="address-level2"
                enterKeyHint="next"
                aria-invalid={Boolean(stepError && city.trim().length < 2)}
                placeholder="e.g. Pune, Maharashtra, IN or Austin, TX, US"
                value={city}
                onChange={(e) => {
                  setStepError(null);
                  setCity(e.target.value);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor={`${uid}-street`} className="block text-xs font-bold text-slate-800 mb-1">
                Street / Plot / Industrial Area <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <textarea
                id={`${uid}-street`}
                name="streetAddress"
                rows={2}
                autoComplete="street-address"
                placeholder="Plot number, industrial road, or showroom landmark"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-postal`} className="block text-xs font-bold text-slate-800 mb-1">
                PIN / ZIP Code <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                id={`${uid}-postal`}
                name="postalCode"
                type="text"
                autoComplete="postal-code"
                enterKeyHint="next"
                maxLength={20}
                placeholder="e.g. 411019"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400"
              />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Quoting currency:{" "}
                  <strong className="font-mono text-slate-900">
                    {activeCurrencyMeta.flag} {currency} ({activeCurrencyMeta.symbol.trim()})
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCurrencyMenu((v) => !v)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                {showCurrencyMenu ? "Done" : "Change Currency"}
              </button>
            </div>
            {showCurrencyMenu && (
              <div>
                <label htmlFor={`${uid}-currency`} className="block text-[11px] text-slate-600 mb-1">
                  Pick Quoting &amp; Billing Currency
                </label>
                <select
                  id={`${uid}-currency`}
                  name="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full min-h-[48px] sm:min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-xs font-mono font-bold text-slate-900"
                >
                  {POPULAR_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code} — {c.label} ({c.symbol.trim()})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </section>
      )}

      {/* STEP 3: Timeline, Warranty & Contact */}
      {step === 3 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-sm font-extrabold text-slate-900 focus:outline-none"
            >
              Step 3: Delivery speed, guarantee &amp; buyer contact
            </h2>
            <span className="text-[11px] font-mono font-bold text-slate-500">3 / 3</span>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-700" />
              <span>How fast can you finish and deliver a standard room?</span>
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DELIVERY_PRESETS.map((preset) => {
                const checked = !customDaysMode && leadDays === preset.days;
                return (
                  <label
                    key={preset.days}
                    className={`min-h-[52px] p-2.5 rounded-xl border cursor-pointer flex flex-col justify-center text-center transition ${
                      checked
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm"
                        : "bg-white border-slate-300 text-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliverySpeedPreset"
                      value={preset.days}
                      checked={checked}
                      onChange={() => {
                        setCustomDaysMode(false);
                        setLeadDays(preset.days);
                      }}
                      className="sr-only"
                    />
                    <span className="text-xs font-extrabold">{preset.title}</span>
                    <span className="text-[11px] text-slate-600">{preset.sub}</span>
                  </label>
                );
              })}
              <label
                className={`min-h-[52px] p-2.5 rounded-xl border cursor-pointer flex flex-col justify-center text-center transition ${
                  customDaysMode
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm"
                    : "bg-white border-slate-300 text-slate-700 hover:border-emerald-400"
                }`}
              >
                <input
                  type="radio"
                  name="deliverySpeedPreset"
                  value="custom"
                  checked={customDaysMode}
                  onChange={() => setCustomDaysMode(true)}
                  className="sr-only"
                />
                <span className="text-xs font-extrabold">Other</span>
                <span className="text-[11px] text-slate-600">Pick days</span>
              </label>
            </div>
            {customDaysMode && (
              <div className="pt-1">
                <label htmlFor={`${uid}-leadDays`} className="block text-[11px] text-slate-600 mb-1">
                  Exact build &amp; dispatch days (1–180)
                </label>
                <input
                  id={`${uid}-leadDays`}
                  name="leadDays"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={leadDays}
                  onChange={(e) => {
                    const digits = Number(e.target.value.replace(/[^\d]/g, ""));
                    setLeadDays(Math.min(180, Math.max(1, digits || 10)));
                  }}
                  className="w-full sm:w-44 min-h-[48px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-sm font-mono font-bold text-slate-900"
                />
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Roof leak &amp; structure guarantee?</span>
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WARRANTY_PRESETS.map((preset) => {
                const checked = !customWarrantyMode && warrantyYears === preset.years;
                return (
                  <label
                    key={preset.years}
                    className={`min-h-[52px] p-2.5 rounded-xl border cursor-pointer flex flex-col justify-center text-center transition ${
                      checked
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm"
                        : "bg-white border-slate-300 text-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="warrantyPreset"
                      value={preset.years}
                      checked={checked}
                      onChange={() => {
                        setCustomWarrantyMode(false);
                        setWarrantyYears(preset.years);
                      }}
                      className="sr-only"
                    />
                    <span className="text-xs font-extrabold">{preset.title}</span>
                    <span className="text-[11px] text-slate-600">{preset.sub}</span>
                  </label>
                );
              })}
              <label
                className={`min-h-[52px] p-2.5 rounded-xl border cursor-pointer flex flex-col justify-center text-center transition ${
                  customWarrantyMode
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm"
                    : "bg-white border-slate-300 text-slate-700 hover:border-emerald-400"
                }`}
              >
                <input
                  type="radio"
                  name="warrantyPreset"
                  value="custom"
                  checked={customWarrantyMode}
                  onChange={() => setCustomWarrantyMode(true)}
                  className="sr-only"
                />
                <span className="text-xs font-extrabold">Other</span>
                <span className="text-[11px] text-slate-600">Pick years</span>
              </label>
            </div>
            {customWarrantyMode && (
              <div className="pt-1">
                <label htmlFor={`${uid}-warrantyYears`} className="block text-[11px] text-slate-600 mb-1">
                  Warranty duration in years (1–25)
                </label>
                <input
                  id={`${uid}-warrantyYears`}
                  name="warrantyYears"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={warrantyYears}
                  onChange={(e) => {
                    const digits = Number(e.target.value.replace(/[^\d]/g, ""));
                    setWarrantyYears(Math.min(25, Math.max(1, digits || 5)));
                  }}
                  className="w-full sm:w-44 min-h-[48px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-base sm:text-sm font-mono font-bold text-slate-900"
                />
              </div>
            )}
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${uid}-phone`} className="block text-xs font-bold text-slate-800 mb-1">
                Phone or WhatsApp <span className="font-normal text-slate-500">(Recommended)</span>
              </label>
              <input
                id={`${uid}-phone`}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                placeholder="e.g. +91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400"
              />
            </div>

            <div>
              <label htmlFor={`${uid}-email`} className="block text-xs font-bold text-slate-800 mb-1">
                Email for Buyer Quotes <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                ref={emailRef}
                id={`${uid}-email`}
                name="contactEmail"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                aria-invalid={Boolean(stepError && (!contactEmail.trim() || !contactEmail.includes("@")))}
                placeholder="quotes@yourfactory.com"
                value={contactEmail}
                onChange={(e) => {
                  setStepError(null);
                  setContactEmail(e.target.value);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base sm:text-sm text-slate-900 placeholder-slate-400"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed space-y-1">
            <div>
              Ready to launch <strong className="text-slate-900">{companyName || "your workshop"}</strong> in{" "}
              <strong className="text-slate-900">{city || locMeta.cityName || "your area"}</strong> ({currency},{" "}
              {leadDays}-day delivery, {warrantyYears}-yr warranty).
            </div>
            <div className="text-slate-600">
              New profiles start in <span className="font-bold text-amber-800">PENDING</span> review: you can set your room pricing right away, and buyers see your live listing once verified.
            </div>
          </div>
        </section>
      )}

      {/* Wizard Navigation Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
        {step > 1 ? (
          <button
            type="button"
            enterKeyHint="previous"
            onClick={() => {
              setStepError(null);
              setStep((s) => (s === 3 ? 2 : 1));
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            enterKeyHint="next"
            onClick={goNextStep}
            className="flex-1 sm:flex-none min-w-[200px] min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
          >
            <span>{step === 1 ? "Next: Workshop Spot" : "Next: Speed & Contact"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={isRegistering}
            enterKeyHint="done"
            className="flex-1 sm:flex-none min-w-[220px] min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60"
          >
            {isRegistering && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isRegistering ? "Setting Up Your Portal..." : "Launch My Maker Profile →"}</span>
          </button>
        )}
      </div>
    </form>
  );
};
