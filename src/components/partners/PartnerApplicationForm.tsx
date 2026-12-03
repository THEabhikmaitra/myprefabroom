"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import {
  PARTNER_SERVICE_MODULES,
  PARTNER_TRACKS,
  type PartnerTrackId,
} from "@/lib/partners/partnerCatalog";
import { useCurrency } from "@/components/providers/CurrencyProvider";

export const PartnerApplicationForm: React.FC<{
  defaultTrack?: PartnerTrackId;
}> = ({ defaultTrack = "GROWTH_MARKETING" }) => {
  const { formatFromInr } = useCurrency();

  const [track, setTrack] = useState<PartnerTrackId>(defaultTrack);
  const [selectedServices, setSelectedServices] = useState<string[]>([
    "SEO",
    "LOCAL_SEO",
    "WEBSITE_TECH",
    "EMBED_3D",
  ]);
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [monthlyCapacityUnits, setMonthlyCapacityUnits] = useState("5-15 Cabins/mo");
  const [notes, setNotes] = useState("");
  const [websiteConfirm, setWebsiteConfirm] = useState(""); // honeypot

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const selectedTrackObj = PARTNER_TRACKS.find((t) => t.id === track) || PARTNER_TRACKS[0];

  const toggleService = (id: string) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const emailInvalid =
    Boolean(touched.email) && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()));
  const companyInvalid = Boolean(touched.companyName) && !companyName.trim();
  const contactInvalid = Boolean(touched.contactName) && !contactName.trim();
  const cityInvalid = Boolean(touched.city) && !city.trim();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched({ companyName: true, contactName: true, email: true, city: true });
    setErrorMsg(null);

    if (
      !companyName.trim() ||
      !contactName.trim() ||
      !city.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
    ) {
      setErrorMsg("Please fill out your factory name, contact name, city, and valid email.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/partners/inquire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          contactName,
          email,
          phone,
          countryCode,
          city,
          websiteUrl,
          track,
          selectedServices,
          monthlyCapacityUnits,
          planInterest: selectedTrackObj.recommendedPlan,
          notes,
          websiteConfirm,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Submission failed. Please verify your fields.");
        return;
      }
      setSubmittedId(data.inquiryId || "received");
    } catch {
      setErrorMsg("Network error submitting your request. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-8 rounded-3xl bg-emerald-50 text-slate-900 border-2 border-emerald-400 space-y-4 text-center"
      >
        <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
        <h3 className="text-2xl font-extrabold text-slate-900">Partner Plan Request Received</h3>
        <p className="text-sm text-slate-700 max-w-lg mx-auto leading-relaxed">
          Reference <span className="font-mono font-bold text-emerald-900">#{submittedId.slice(-8)}</span> logged for{" "}
          <strong className="text-slate-900">{companyName}</strong> ({selectedTrackObj.recommendedPlan}). Our prefab growth team will prepare your tailored SEO, ad, hiring, and 3D rollout proposal within 1 business day.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedId(null)}
          className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs"
        >
          Submit Another Inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="partner-form-heading"
      noValidate
      className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-lg space-y-6"
    >
      <div className="space-y-1 border-b border-slate-200 pb-4">
        <h2 id="partner-form-heading" className="text-xl sm:text-2xl font-extrabold text-slate-900">
          Request Your Prefab &amp; Porta Partner Plan
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Select your factory growth track and service mix. Indicative plan starting rate:{" "}
          <strong className="font-mono text-emerald-800">
            {formatFromInr(selectedTrackObj.indicativeMonthlyInr)}/mo
          </strong>{" "}
          (or custom enterprise scope — 100% service plan, zero equity taken).
        </p>
      </div>

      {/* Honeypot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="partner-honeypot">Leave blank</label>
        <input
          id="partner-honeypot"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteConfirm}
          onChange={(e) => setWebsiteConfirm(e.target.value)}
        />
      </div>

      {/* Track Selector */}
      <fieldset className="space-y-2.5">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-800">
          1. Select Your Partnership Track
        </legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PARTNER_TRACKS.map((t) => {
            const active = track === t.id;
            return (
              <label
                key={t.id}
                className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col justify-between gap-2 ${
                  active
                    ? "bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500"
                    : "bg-slate-50 border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="track"
                    value={t.id}
                    checked={active}
                    onChange={() => setTrack(t.id)}
                    className="mt-1 w-4 h-4 accent-emerald-600 shrink-0"
                  />
                  <div>
                    <div className="text-[11px] font-bold text-emerald-800">{t.badge}</div>
                    <div className="font-bold text-sm text-slate-900">{t.title}</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 pl-6">
                  From <strong className="font-mono text-slate-900">{formatFromInr(t.indicativeMonthlyInr)}/mo</strong> • {t.recommendedPlan}
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Service Scope Multi-Select */}
      <fieldset className="space-y-2.5">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-800">
          2. Services Included in Your Plan (Select All You Need)
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {PARTNER_SERVICE_MODULES.map((srv) => {
            const checked = selectedServices.includes(srv.id);
            return (
              <label
                key={srv.id}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                  checked
                    ? "bg-cyan-50 border-cyan-500 text-slate-900 font-semibold"
                    : "bg-slate-50 border-slate-200 text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  name="selectedServices"
                  value={srv.id}
                  checked={checked}
                  onChange={() => toggleService(srv.id)}
                  className="w-4 h-4 accent-cyan-700 shrink-0"
                />
                <span>
                  <strong className="text-cyan-900">{srv.category}:</strong> {srv.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Contact & Factory Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="p-company" className="block text-xs font-bold text-slate-800">
            Prefab / Portacabin Company Name <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="p-company"
            name="companyName"
            type="text"
            required
            autoComplete="organization"
            value={companyName}
            onBlur={() => setTouched((p) => ({ ...p, companyName: true }))}
            onChange={(e) => setCompanyName(e.target.value)}
            aria-invalid={companyInvalid}
            aria-describedby={companyInvalid ? "p-company-err" : undefined}
            placeholder="e.g. Apex Modular Cabins Pvt Ltd"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
          {companyInvalid && (
            <span id="p-company-err" className="block text-xs text-rose-700 font-medium">
              Enter your company or factory name.
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-contact" className="block text-xs font-bold text-slate-800">
            Full Name <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="p-contact"
            name="contactName"
            type="text"
            required
            autoComplete="name"
            value={contactName}
            onBlur={() => setTouched((p) => ({ ...p, contactName: true }))}
            onChange={(e) => setContactName(e.target.value)}
            aria-invalid={contactInvalid}
            aria-describedby={contactInvalid ? "p-contact-err" : undefined}
            placeholder="Founder / Sales Director name"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
          {contactInvalid && (
            <span id="p-contact-err" className="block text-xs text-rose-700 font-medium">
              Enter a primary contact name.
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-email" className="block text-xs font-bold text-slate-800">
            Work Email <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="p-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onBlur={() => setTouched((p) => ({ ...p, email: true }))}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={emailInvalid}
            aria-describedby={emailInvalid ? "p-email-err" : undefined}
            placeholder="sales@yourcabincompany.com"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
          {emailInvalid && (
            <span id="p-email-err" className="block text-xs text-rose-700 font-medium">
              Enter a valid email address.
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-phone" className="block text-xs font-bold text-slate-800">
            Phone / WhatsApp
          </label>
          <input
            id="p-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98... or +1 ..."
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-city" className="block text-xs font-bold text-slate-800">
            Factory / Showroom City <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="p-city"
            name="city"
            type="text"
            required
            autoComplete="address-level2"
            value={city}
            onBlur={() => setTouched((p) => ({ ...p, city: true }))}
            onChange={(e) => setCity(e.target.value)}
            aria-invalid={cityInvalid}
            aria-describedby={cityInvalid ? "p-city-err" : undefined}
            placeholder="e.g. Pune, Austin, Manchester, Sydney"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
          {cityInvalid && (
            <span id="p-city-err" className="block text-xs text-rose-700 font-medium">
              Enter your city or target launch market.
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-country" className="block text-xs font-bold text-slate-800">
            Primary Market
          </label>
          <select
            id="p-country"
            name="countryCode"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
          >
            <option value="IN">India</option>
            <option value="US">United States</option>
            <option value="GB">United Kingdom</option>
            <option value="AU">Australia</option>
            <option value="CA">Canada</option>
            <option value="AE">UAE / Middle East</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-web" className="block text-xs font-bold text-slate-800">
            Existing Website (if any)
          </label>
          <input
            id="p-web"
            name="websiteUrl"
            type="url"
            autoComplete="url"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://yourfactory.com (blank if De Novo)"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="p-cap" className="block text-xs font-bold text-slate-800">
            Current Monthly Cabin Production / Goal
          </label>
          <select
            id="p-cap"
            name="monthlyCapacityUnits"
            value={monthlyCapacityUnits}
            onChange={(e) => setMonthlyCapacityUnits(e.target.value)}
            className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
          >
            <option value="1-4 Cabins/mo">1–4 Cabins / month (Boutique / New Yard)</option>
            <option value="5-15 Cabins/mo">5–15 Cabins / month (Regional Manufacturer)</option>
            <option value="16-40 Cabins/mo">16–40 Cabins / month (Multi-Bay Factory)</option>
            <option value="40+ Cabins/mo">40+ Cabins / month (Enterprise / Fleet Scale)</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="p-notes" className="block text-xs font-bold text-slate-800">
          Target Cities, Hiring Gaps or Campaign Goals
        </label>
        <textarea
          id="p-notes"
          name="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Tell us what prefab units you fabricate (site offices, PUF cottages, security pods, container villas) and where you want more orders..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
        />
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 font-semibold">
          {errorMsg}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[48px] py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-700 hover:from-emerald-500 hover:to-cyan-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        <span>{submitting ? "Submitting Request..." : `Request ${selectedTrackObj.recommendedPlan}`}</span>
      </button>
    </form>
  );
};
