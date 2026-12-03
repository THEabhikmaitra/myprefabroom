"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";

interface PartnerInquiryRow {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  countryCode: string;
  city: string;
  websiteUrl: string | null;
  track: string;
  selectedServicesJson: string;
  monthlyCapacityUnits: string | null;
  planInterest: string;
  notes: string | null;
  status: string;
  adminNotes: string | null;
  createdAt: string;
  vendor?: { id: string; companyName: string; slug: string | null } | null;
}

const TRACK_LABELS: Record<string, string> = {
  LAUNCH_TECH: "Track 1: Tech & 3D Listing",
  GROWTH_MARKETING: "Track 2: Growth Marketing",
  NEW_MARKET_GTM: "Track 3: De Novo GTM Launch",
  HIRING_OPS: "Track 4: Hiring & Tender Co-Sell",
};

export const AdminPartnersPanel: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [inquiries, setInquiries] = useState<PartnerInquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/partners/inquire", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStage(id: string, status: string) {
    setSavingId(id);
    try {
      const res = await fetch("/api/partners/inquire", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        onNotify(`Updated partner inquiry ${id.slice(-6)} to ${status}.`);
        await load();
      } else {
        onNotify("Failed to update partner inquiry stage.");
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5 text-xs">
      <div className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-700" />
            <span>Prefab &amp; Porta Partners B2B Pipeline ({inquiries.length})</span>
          </h2>
          <p className="text-slate-600 mt-0.5">
            Track inbound cabin manufacturer &amp; yard applications across Marketing, Hiring &amp; 3D Tech plans.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/partners"
            target="_blank"
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center gap-1"
          >
            <span>Open /partners</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={() => load()}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {inquiries.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center text-slate-600">
          {loading ? "Loading partner applications..." : "No Prefab & Porta Partner applications yet."}
        </div>
      ) : (
        <div className="space-y-3">
          {inquiries.map((inq) => {
            let services: string[] = [];
            try {
              services = JSON.parse(inq.selectedServicesJson || "[]");
            } catch {}
            return (
              <div
                key={inq.id}
                className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">{inq.companyName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-semibold text-[11px]">
                      {TRACK_LABELS[inq.track] || inq.track}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono text-[11px]">
                      {inq.city}, {inq.countryCode}
                    </span>
                    {inq.vendor && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold text-[11px] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified Maker
                      </span>
                    )}
                  </div>
                  <div className="text-slate-700">
                    <strong>{inq.contactName}</strong> • {inq.email}
                    {inq.phone ? ` • ${inq.phone}` : ""}
                    {inq.monthlyCapacityUnits ? ` • Cap: ${inq.monthlyCapacityUnits}` : ""}
                  </div>
                  {services.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {services.map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                  {inq.notes && (
                    <p className="text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5 mt-1">
                      {inq.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={`Pipeline stage for ${inq.companyName}`}
                    disabled={savingId === inq.id}
                    value={inq.status}
                    onChange={(e) => updateStage(inq.id, e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900"
                  >
                    <option value="NEW">NEW</option>
                    <option value="QUALIFIED">QUALIFIED</option>
                    <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                    <option value="ACTIVE_PARTNER">ACTIVE_PARTNER</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
