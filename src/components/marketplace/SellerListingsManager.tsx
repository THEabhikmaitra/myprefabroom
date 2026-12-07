"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CABIN_FORMAT_LABELS,
  CONDITION_LABELS,
  LISTING_TYPE_META,
  type MarketplaceCabinFormat,
  type MarketplaceCondition,
  type MarketplaceListingType,
  parsePhotosJson,
} from "@/lib/marketplace";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import {
  Box,
  CheckCircle2,
  ExternalLink,
  Eye,
  Lock,
  MessageSquareQuote,
  Plus,
  Store,
  Trash2,
  Upload,
} from "lucide-react";

interface UserDesignOption {
  id: string;
  slug: string;
  title: string;
  versions?: Array<{ bomJson?: string }>;
}

interface SellerListingsManagerProps {
  role: "VENDOR" | "BUYER" | "ADMIN";
  vendorId?: string | null;
  vendorApprovalStatus?: string | null;
  defaultCity?: string;
  defaultCountry?: string;
  defaultCurrency?: string;
  preselectedDesignId?: string | null;
  onNotify?: (msg: string) => void;
  onCreated?: () => void;
}

export const SellerListingsManager: React.FC<SellerListingsManagerProps> = ({
  role,
  vendorId,
  vendorApprovalStatus,
  defaultCity = "",
  defaultCountry = "IN",
  defaultCurrency = "INR",
  preselectedDesignId = null,
  onNotify,
  onCreated,
}) => {
  const canCreateReadymade = role === "ADMIN" || (role === "VENDOR" && Boolean(vendorId));

  const [listings, setListings] = useState<any[]>([]);
  const [myDesigns, setMyDesigns] = useState<UserDesignOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(Boolean(preselectedDesignId));

  // Form fields
  const [listingType, setListingType] = useState<MarketplaceListingType>(
    preselectedDesignId ? "PRE_DESIGN" : canCreateReadymade ? "READYMADE" : "USED"
  );
  const [condition, setCondition] = useState<MarketplaceCondition>(
    preselectedDesignId ? "NEW" : canCreateReadymade ? "NEW" : "REFURB_READY"
  );
  const [cabinFormat, setCabinFormat] = useState<MarketplaceCabinFormat>("PORTA_CABIN");
  const [dimensionsFt, setDimensionsFt] = useState("20x8 ft");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(normalizeCurrencyCode(defaultCurrency, "INR"));
  const [city, setCity] = useState(defaultCity);
  const [countryCode, setCountryCode] = useState(defaultCountry || "IN");
  const [wallInsulation, setWallInsulation] = useState("50mm PUF Insulated");
  const [frameMaterial, setFrameMaterial] = useState("2mm MS Tube + ISO Corner");
  const [ageYears, setAgeYears] = useState("1");
  const [designId, setDesignId] = useState(preselectedDesignId || "");
  const [presetCode, setPresetCode] = useState(ROOM_PRESETS[0]?.id || "preset-studio-1");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedDesignId) {
      setShowForm(true);
      setListingType("PRE_DESIGN");
      setDesignId(preselectedDesignId);
    }
  }, [preselectedDesignId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = vendorId && role === "ADMIN" ? `?mine=1&vendorId=${vendorId}` : "?mine=1";
      const [lRes, dRes] = await Promise.all([
        fetch(`/api/marketplace${qs}`, { cache: "no-store" }),
        fetch("/api/designs", { cache: "no-store" }),
      ]);
      if (lRes.ok) {
        const lData = await lRes.json();
        setListings(lData.listings || []);
      }
      if (dRes.ok) {
        const dData = await dRes.json();
        const dList: UserDesignOption[] = dData.designs || [];
        setMyDesigns(dList);
        if (preselectedDesignId) {
          const matched = dList.find((d) => d.id === preselectedDesignId);
          if (matched && !title) {
            setTitle(matched.title);
            try {
              const b = JSON.parse(matched.versions?.[0]?.bomJson || "{}");
              if (b?.totalCost) setPrice(String(Math.round(Number(b.totalCost))));
            } catch {}
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [vendorId, role, preselectedDesignId, title]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectType = (next: MarketplaceListingType) => {
    if (next === "READYMADE" && !canCreateReadymade) return;
    setListingType(next);
    if (next === "USED") {
      setCondition("REFURB_READY");
    } else {
      setCondition("NEW");
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/marketplace/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setPhotos((prev) => [...prev, data.url].slice(0, 6));
    } catch (err: any) {
      setFormMsg(err.message || "Could not upload photo");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingType,
          condition,
          cabinFormat,
          dimensionsFt,
          title,
          description,
          price: Number(price) || 0,
          currency,
          city,
          countryCode,
          photos,
          ...(listingType === "PRE_DESIGN"
            ? { designId: designId || undefined, presetCode: designId ? undefined : presetCode }
            : {}),
          specs: {
            wallInsulation,
            frameMaterial,
            ...(listingType === "USED" ? { ageYears: Number(ageYears) || 1 } : {}),
            electricalReady: true,
            craneHooks: true,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish listing");

      const msg = data.notice || `Published "${data.listing?.title}" to Marketplace`;
      setFormMsg(msg);
      onNotify?.(msg);
      setTitle("");
      setDescription("");
      setPrice("");
      setPhotos([]);
      setShowForm(false);
      await loadData();
      onCreated?.();
    } catch (err: any) {
      setFormMsg(err.message || "Error creating listing");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (slug: string, status: string) => {
    const res = await fetch(`/api/marketplace/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadData();
      onNotify?.(`Updated listing status to ${status}`);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!confirm("Delete this marketplace listing?")) return;
    const res = await fetch(`/api/marketplace/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setListings((prev) => prev.filter((item) => item.slug !== slug));
      onNotify?.("Listing deleted");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Store className="w-4 h-4 text-emerald-700" />
            <span>My Porta Cabin &amp; Prefab Marketplace Listings ({listings.length})</span>
          </h3>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {canCreateReadymade
              ? "Verified Vendor permissions: post Readymade New, Used / 2nd Hand, and Pre-Design 3D listings."
              : "User permissions: post Used / 2nd Hand cabins or Pre-Design 3D blueprints. Ready-Made New units require Verified Vendor status."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-white font-bold inline-flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? "Hide Form" : "Add Marketplace Product"}</span>
        </button>
      </div>

      {formMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-medium flex items-center justify-between">
          <span>{formMsg}</span>
          <button type="button" onClick={() => setFormMsg(null)} className="px-2 font-bold">
            ×
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4"
        >
          {role === "VENDOR" && vendorApprovalStatus !== "APPROVED" && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
              Vendor approval is <strong>{vendorApprovalStatus || "PENDING"}</strong>. Readymade New listings save as <strong>PAUSED</strong> until Admin approves your factory.
            </div>
          )}

          {/* 1. Listing Category Picker (Enforces Vendor = all 3, Buyer = Used + Pre-Design) */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-800">
              1. Product Type (Porta Cabin / Prefab Container Only)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(["READYMADE", "USED", "PRE_DESIGN"] as MarketplaceListingType[]).map((lt) => {
                const locked = lt === "READYMADE" && !canCreateReadymade;
                const active = listingType === lt;
                const meta = LISTING_TYPE_META[lt];
                return (
                  <button
                    key={lt}
                    type="button"
                    disabled={locked}
                    onClick={() => handleSelectType(lt)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      locked
                        ? "bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed"
                        : active
                        ? "bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300"
                        : "bg-slate-50 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-bold text-slate-900">
                      <span>{meta.label}</span>
                      {locked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      ) : active ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      ) : null}
                    </div>
                    <p className="text-[10px] text-slate-600 mt-1">
                      {locked ? "Vendors only — Register on /vendor" : meta.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Listing Title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 20x8ft PUF Insulated Site Office Porta Cabin"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit Format</label>
              <select
                aria-label="Unit format"
                value={cabinFormat}
                onChange={(e) => setCabinFormat(e.target.value as MarketplaceCabinFormat)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              >
                {Object.entries(CABIN_FORMAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dimensions (ft)</label>
              <input
                type="text"
                value={dimensionsFt}
                onChange={(e) => setDimensionsFt(e.target.value)}
                placeholder="20x8 ft"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {listingType === "PRE_DESIGN" ? "Est. Price" : "Asking Price *"}
              </label>
              <input
                type="number"
                required={listingType !== "PRE_DESIGN"}
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="245000"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Currency</label>
              <select
                aria-label="Listing currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
              >
                {["INR", "USD", "GBP", "EUR", "AUD", "AED", "CAD"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Condition</label>
              <select
                aria-label="Cabin condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as MarketplaceCondition)}
                disabled={listingType === "READYMADE"}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 disabled:opacity-70"
              >
                {listingType !== "USED" && <option value="NEW">Brand New</option>}
                {listingType === "USED" && (
                  <>
                    <option value="REFURB_READY">2nd Hand Refurbished</option>
                    <option value="USED_WWT">Used Shell (WWT)</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City / Yard</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune / Austin / Dubai"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
          </div>

          {/* Pre-Design 3D Link Selector */}
          {listingType === "PRE_DESIGN" && (
            <div className="p-3.5 rounded-2xl bg-cyan-50/60 border border-cyan-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-cyan-950 mb-1">
                  Link Your Saved 3D Design
                </label>
                <select
                  aria-label="Saved 3D design"
                  value={designId}
                  onChange={(e) => setDesignId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-cyan-300 text-slate-900"
                >
                  <option value="">-- Create fresh 3D blueprint from starter preset --</option>
                  {myDesigns.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.slug})
                    </option>
                  ))}
                </select>
              </div>
              {!designId && (
                <div>
                  <label className="block font-bold text-cyan-950 mb-1">
                    Starter 3D Cabin Preset
                  </label>
                  <select
                    aria-label="Starter 3D preset"
                    value={presetCode}
                    onChange={(e) => setPresetCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-cyan-300 text-slate-900"
                  >
                    {ROOM_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.sizeLabel})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Specs + Photos */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Country Code</label>
              <input
                type="text"
                maxLength={3}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                placeholder="IN / US / GB / AE"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Wall / Roof Insulation</label>
              <input
                type="text"
                value={wallInsulation}
                onChange={(e) => setWallInsulation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {listingType === "USED" ? "Approx. Age (Years)" : "Chassis / Frame"}
              </label>
              {listingType === "USED" ? (
                <input
                  type="number"
                  min={0}
                  value={ageYears}
                  onChange={(e) => setAgeYears(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              ) : (
                <input
                  type="text"
                  value={frameMaterial}
                  onChange={(e) => setFrameMaterial(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail interior wiring, AC cut-out, flooring, crane hooks, and delivery/pickup terms..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
            />
          </div>

          {/* Photo Uploader */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Photos (PNG/JPG/WEBP up to 2 MB)</span>
              <label className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingPhoto ? "Uploading..." : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoUpload}
                />
              </label>
            </div>
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {photos.map((url, idx) => (
                  <div key={url} className="relative w-20 h-16 rounded-xl overflow-hidden border border-slate-200">
                    <img src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((p) => p !== url))}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
            >
              {submitting ? "Publishing..." : `Publish ${LISTING_TYPE_META[listingType].shortLabel}`}
            </button>
          </div>
        </form>
      )}

      {/* Existing Seller Listings */}
      {loading ? (
        <div className="p-6 text-center text-slate-500">Loading your marketplace listings...</div>
      ) : listings.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-2 text-slate-600">
          <Box className="w-8 h-8 text-slate-400 mx-auto" />
          <p>No Porta Cabin or Prefab Marketplace listings yet. Click &quot;Add Marketplace Product&quot; above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {listings.map((item) => {
            const thumbs = parsePhotosJson(item.photosJson);
            const cover = thumbs[0] || item.design?.previewImage || null;
            const meta =
              LISTING_TYPE_META[item.listingType as MarketplaceListingType] ||
              LISTING_TYPE_META.USED;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-32 bg-slate-100 border-b border-slate-200 flex items-center justify-center">
                    {cover ? (
                      <img src={cover} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <Box className="w-8 h-8 text-slate-400" />
                    )}
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                    >
                      {meta.shortLabel}
                    </span>
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/95 border border-slate-300 text-slate-800">
                      {item.status}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-slate-900 line-clamp-1">{item.title}</div>
                      <span className="font-mono font-bold text-emerald-800 shrink-0">
                        {formatMoney(item.price, item.currency)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {item.dimensionsFt} •{" "}
                      {CONDITION_LABELS[item.condition as MarketplaceCondition] || item.condition}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3 h-3 text-cyan-700" />
                        {item.viewCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquareQuote className="w-3 h-3 text-violet-700" />
                        {item.quoteCount} quoted
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Change listing status"
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.slug, e.target.value)}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="PAUSED">Paused</option>
                      <option value="SOLD">Sold</option>
                    </select>
                    <Link
                      href={`/marketplace/${encodeURIComponent(item.slug)}`}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.slug)}
                    title="Delete listing"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
