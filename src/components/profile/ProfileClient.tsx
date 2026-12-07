"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Box,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GitFork,
  Globe,
  Loader2,
  Lock,
  MessageSquareQuote,
  Save,
  Share2,
  Store,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { copyTextToClipboard, trackDesignTelemetry } from "@/lib/browserShare";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import { OrderMilestonesPanel } from "@/components/orders/OrderMilestonesPanel";
import { SellerListingsManager } from "@/components/marketplace/SellerListingsManager";
import { MarketplaceInquiriesPanel } from "@/components/marketplace/MarketplaceInquiriesPanel";

interface DesignItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  isPublic: boolean;
  previewImage: string | null;
  viewCount: number;
  shareCount: number;
  remixCount: number;
  quoteCount?: number;
  updatedAt: string;
  versions: Array<{
    versionNumber: number;
    bomJson: string;
    sceneJson: string;
  }>;
}

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  role: string;
  xp: number;
  createdAt: string;
  designs: DesignItem[];
  _count?: { quotesSent: number };
}

function parseBom(bomJson?: string) {
  try {
    return bomJson ? JSON.parse(bomJson) : null;
  } catch {
    return null;
  }
}

function downloadDesignPdf(
  design: DesignItem,
  ownerName: string,
  fmtInr: (amount: number) => string,
  taxLabel: string
) {
  const bom = parseBom(design.versions?.[0]?.bomJson);
  const items: any[] = bom?.items || [];
  const rowsHtml = items
    .map(
      (it) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${it.code || ""}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.name || ""}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.count || 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${fmtInr(Number(it.unitPrice || 0))}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${fmtInr(Number(it.total || 0))}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${design.title} - MyPrefabRoom Spec</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 32px; max-width: 820px; margin: 0 auto; }
    h1 { margin: 0 0 6px; font-size: 22px; }
    .meta { color: #475569; font-size: 12px; margin-bottom: 20px; }
    img { max-width: 100%; max-height: 280px; border-radius: 12px; border: 1px solid #cbd5e1; margin-bottom: 20px; object-fit: cover; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
    th { text-align: left; background: #f1f5f9; padding: 8px; border-bottom: 2px solid #cbd5e1; }
    .totals { margin-top: 18px; margin-left: auto; width: 280px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .grand { border-top: 2px solid #0f172a; font-weight: 800; font-size: 15px; padding-top: 8px !important; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>${design.title}</h1>
  <div class="meta">Creator: ${ownerName} | Updated: ${new Date(design.updatedAt).toLocaleDateString()} | Views: ${design.viewCount} | Shares: ${design.shareCount} | Remixes: ${design.remixCount}</div>
  ${design.description ? `<p style="font-size:13px;color:#334155;">${design.description}</p>` : ""}
  ${design.previewImage ? `<img src="${design.previewImage}" alt="${design.title}" title="${design.title}" loading="eager" />` : ""}
  <h2 style="font-size:15px;margin:16px 0 6px;">Bill of Materials &amp; Cost Estimate</h2>
  <table>
    <thead>
      <tr>
        <th>Code</th><th>Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Unit Rate</th><th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="5" style="padding:10px;color:#64748b;">No BOM line items saved.</td></tr>'}</tbody>
  </table>
  ${
    bom
      ? `<div class="totals">
          <div><span>Subtotal</span><span>${fmtInr(Number(bom.subtotal || 0))}</span></div>
          <div><span>${taxLabel} (Est. 18%)</span><span>${fmtInr(Number(bom.tax || 0))}</span></div>
          <div class="grand"><span>Estimated Total</span><span>${fmtInr(Number(bom.totalCost || 0))}</span></div>
        </div>`
      : ""
  }
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export const ProfileClient: React.FC<{
  initialProfile?: UserProfile | null;
}> = ({ initialProfile = null }) => {
  const { data: session } = useSession();
  const sessionUser =
    (session?.user as {
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role?: string | null;
    } | undefined) || null;

  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [loading, setLoading] = useState(!initialProfile);
  const [unauth, setUnauth] = useState(false);

  const [editName, setEditName] = useState(initialProfile?.name || "");
  const [editPhone, setEditPhone] = useState(initialProfile?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [listingDesignId, setListingDesignId] = useState<string | null>(null);
  const [quotesSent, setQuotesSent] = useState<any[]>([]);
  const [lockingQuoteId, setLockingQuoteId] = useState<string | null>(null);
  const { currency, countryCode, taxLabel, formatFromInr, formatFromCurrency } = useCurrency();

  const handleLockQuoteAsOrder = async (quoteId: string) => {
    setLockingQuoteId(quoteId);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteRequestId: quoteId, countryCode }),
      });
      if (res.ok) {
        setProfileMsg("Order locked with 3-stage milestones!");
        window.location.reload();
      }
    } finally {
      setLockingQuoteId(null);
    }
  };

  const loadProfile = async () => {
    if (!profile) setLoading(true);
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const data = await res.json();
      if (data.user) {
        setProfile(data.user);
        setEditName(data.user.name || "");
        setEditPhone(data.user.phone || "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialProfile) {
      loadProfile();
    }
    fetch("/api/quotes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { quotes: [] }))
      .then((d) => {
        if (Array.isArray(d?.quotes)) setQuotesSent(d.quotes);
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, phone: editPhone }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setProfile((prev) => (prev ? { ...prev, ...data.user } : prev));
        setProfileMsg("Profile updated");
      } else {
        setProfileMsg(data.error || "Update failed");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleVisibility = async (design: DesignItem) => {
    const nextPublic = !design.isPublic;
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            designs: prev.designs.map((d) =>
              d.id === design.id ? { ...d, isPublic: nextPublic } : d
            ),
          }
        : prev
    );
    await fetch(`/api/designs/${design.slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: nextPublic }),
    });
  };

  const handleShare = async (design: DesignItem) => {
    const shareUrl = `${window.location.origin}/design/${design.slug}`;
    await copyTextToClipboard(shareUrl);
    setCopiedSlug(design.slug);
    setTimeout(() => setCopiedSlug(null), 2000);

    const updated = await trackDesignTelemetry(design.slug, "increment_share");
    if (updated) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              designs: prev.designs.map((d) =>
                d.slug === design.slug ? { ...d, shareCount: updated.shareCount } : d
              ),
            }
          : prev
      );
    }
  };

  const handleDelete = async (design: DesignItem) => {
    if (!confirm(`Delete "${design.title}"?`)) return;
    const res = await fetch(`/api/designs/${design.slug}`, { method: "DELETE" });
    if (res.ok) {
      setProfile((prev) =>
        prev ? { ...prev, designs: prev.designs.filter((d) => d.id !== design.id) } : prev
      );
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-800" />
      </div>
    );
  }

  if (unauth || !profile) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-4">
        <UserIcon className="w-10 h-10 text-emerald-800 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Sign in to view your profile</h1>
        <p className="text-xs text-slate-600">
          Access saved 3D designs, download PDF spec sheets, and manage public visibility.
        </p>
        <Link title="Sign In to Save & Manage Designs"
          href="/auth/signin?callbackUrl=/profile"
          rel="nofollow"
          prefetch={false}
          className="inline-flex items-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Profile Header & Basic Edit */}
      <section className="p-6 rounded-3xl bg-white border border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="space-y-3">
          <div className="flex items-center space-x-3">
            {sessionUser?.image ? (
              <img title={profile.name || sessionUser.name || "Profile"} loading="eager"
                src={sessionUser.image}
                alt={profile.name || sessionUser.name || "Profile"}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-2xl object-cover border-2 border-emerald-400 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-center text-emerald-800 font-black text-lg shrink-0">
                {(profile.name || profile.email)[0].toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">{profile.name || "My Profile"}</h1>
              <div className="text-xs text-slate-600">{profile.email}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-emerald-800">
              {profile.designs.length} Designs
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-cyan-800">
              {profile.xp} XP
            </span>
            {profile.role === "BUYER" && (
              <Link title="Create Maker / Vendor Account"
                href="/vendor"
                className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-500/25 font-semibold transition"
              >
                Create Vendor Account
              </Link>
            )}
            {profile.role === "VENDOR" && (
              <Link title="Open Vendor Portal" href="/vendor" className="px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-800 hover:underline">
                Vendor Portal
              </Link>
            )}
            {profile.role === "ADMIN" && (
              <Link title="Open Admin Console" href="/admin" className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 hover:underline">
                Admin Console
              </Link>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSaveProfile}
          toolname="update_user_profile"
          tooldescription="Update the signed-in user's display name and phone number."
          className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Display Name</label>
            <input
              type="text"
              name="name"
              toolparamdescription="Updated display name for the account."
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Phone</label>
            <input
              type="text"
              name="phone"
              toolparamdescription="Updated phone number for quote updates."
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
            />
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
            </button>
            {profileMsg && <span className="text-xs text-emerald-800">{profileMsg}</span>}
          </div>
        </form>
      </section>

      {/* Saved Designs List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">Saved Designs ({profile.designs.length})</h2>
          <Link title="Create New 3D Prefab Design"
            href="/"
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs inline-flex items-center space-x-1.5"
          >
            <Box className="w-3.5 h-3.5" />
            <span>New 3D Design</span>
          </Link>
        </div>

        {profile.designs.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
            <p className="text-sm text-slate-700">No saved designs yet.</p>
            <Link title="Create Your First 3D Prefab Room"
              href="/"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              Create Your First Room
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profile.designs.map((design) => {
              const bom = parseBom(design.versions?.[0]?.bomJson);
              return (
                <div
                  key={design.id}
                  className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-40 bg-slate-50 border-b border-slate-200 flex items-center justify-center">
                      {design.previewImage ? (
                        <img title={design.title} loading="lazy"
                          src={design.previewImage}
                          alt={design.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Box className="w-10 h-10 text-slate-700" />
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(design)}
                        title="Toggle Public / Private"
                        className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center space-x-1 border backdrop-blur-md transition ${
                          design.isPublic
                            ? "bg-emerald-50 border-emerald-400/50 text-emerald-800"
                            : "bg-white border-slate-300 text-slate-700"
                        }`}
                      >
                        {design.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{design.isPublic ? "Public" : "Private"}</span>
                      </button>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-slate-900 text-sm line-clamp-1">{design.title}</h3>
                        {bom?.totalCost && (
                          <span className="text-xs font-mono font-bold text-emerald-800 shrink-0">
                            {formatFromInr(Number(bom.totalCost))}
                          </span>
                        )}
                      </div>
                      {design.description && (
                        <p className="text-xs text-slate-600 line-clamp-2">{design.description}</p>
                      )}

                      <div className="flex items-center gap-4 pt-1 text-[11px] font-mono text-slate-600">
                        <span className="inline-flex items-center space-x-1" title="Views">
                          <Eye className="w-3.5 h-3.5 text-cyan-800" />
                          <span>{design.viewCount}</span>
                        </span>
                        <span className="inline-flex items-center space-x-1" title="Shares">
                          <Share2 className="w-3.5 h-3.5 text-emerald-800" />
                          <span>{design.shareCount}</span>
                        </span>
                        <span className="inline-flex items-center space-x-1" title="Remixes">
                          <GitFork className="w-3.5 h-3.5 text-amber-800" />
                          <span>{design.remixCount}</span>
                        </span>
                        <span className="inline-flex items-center space-x-1" title="Quotes Requested">
                          <MessageSquareQuote className="w-3.5 h-3.5 text-violet-700" />
                          <span>{design.quoteCount || 0}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center space-x-1.5">
                      <Link title={`Open ${design.title} in 3D Configurator`}
                        href={`/?design=${encodeURIComponent(design.slug)}`}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-500/30 text-emerald-800 font-bold"
                      >
                        Open 3D
                      </Link>
                      <Link
                        href={`/design/${encodeURIComponent(design.slug)}`}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center space-x-1"
                        title="Open shareable design page"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>View</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => downloadDesignPdf(design, profile.name || profile.email, formatFromInr, taxLabel)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center space-x-1"
                        title="Download PDF Spec"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShare(design)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center space-x-1"
                        title="Copy Share Link"
                      >
                        {copiedSlug === design.slug ? <Check className="w-3 h-3 text-emerald-800" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSlug === design.slug ? "Copied" : "Share"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setListingDesignId(design.id);
                          document
                            .getElementById("profile-marketplace-section")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 font-bold inline-flex items-center space-x-1"
                        title="List this 3D blueprint in Marketplace as a Pre-Design for vendor quotes"
                      >
                        <Store className="w-3 h-3" />
                        <span>List Pre-Design</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(design)}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10"
                      title="Delete design"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Sent Maker Quote Requests */}
      {quotesSent.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Your Maker Quote Requests ({quotesSent.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {quotesSent.map((q) => {
              const qCur = normalizeCurrencyCode(q.currency || q.vendor?.currency, "INR");
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-bold text-sm text-slate-900 truncate">
                      {q.design?.title || "Room Quote"} → {q.vendor?.companyName || "Maker"}
                    </div>
                    <div className="text-xs text-slate-600">
                      Status: <strong className="text-slate-900">{q.status}</strong> • Updated{" "}
                      {new Date(q.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div className="font-mono font-bold text-sm text-emerald-800">
                      {formatMoney(Number(q.negotiatedTotal || 0), qCur)}
                    </div>
                    {qCur !== currency && (
                      <div className="font-mono text-[10px] text-slate-600">
                        ≈ {formatFromCurrency(Number(q.negotiatedTotal || 0), qCur)}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={lockingQuoteId === q.id}
                      onClick={() => handleLockQuoteAsOrder(q.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] transition disabled:opacity-50"
                    >
                      {lockingQuoteId === q.id ? "Locking..." : "Lock Order & Milestones"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div id="profile-marketplace-section" className="pt-2">
        <SellerListingsManager
          role={profile.role === "ADMIN" ? "ADMIN" : profile.role === "VENDOR" ? "VENDOR" : "BUYER"}
          defaultCurrency={currency}
          defaultCountry={countryCode}
          preselectedDesignId={listingDesignId}
          onNotify={(m) => setProfileMsg(m)}
        />
      </div>

      <MarketplaceInquiriesPanel
        currentUserId={profile.id}
        onStatusMsg={(m) => setProfileMsg(m)}
      />

      <OrderMilestonesPanel mode="BUYER" onStatusMsg={(m) => setProfileMsg(m)} />
    </div>
  );
};
