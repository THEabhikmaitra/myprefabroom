"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Landmark, Loader2, PackageCheck, Plus, Truck } from "lucide-react";

export const AdminMarketplaceOpsPanel: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [lenders, setLenders] = useState<any[]>([]);
  const [loanLeads, setLoanLeads] = useState<any[]>([]);
  const [siteLeads, setSiteLeads] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  const [newLender, setNewLender] = useState({
    name: "",
    countryCode: "IN",
    regulatorName: "RBI Regulated NBFC",
    productTypesCsv: "Personal, Home Improvement, MSME Asset",
    indicativeAprMin: 10.5,
    indicativeAprMax: 15.5,
    applyUrl: "",
  });

  const loadAll = useCallback(async () => {
    try {
      const [lRes, fRes, oRes] = await Promise.all([
        fetch("/api/lenders?includeLeads=1", { cache: "no-store" }),
        fetch("/api/feasibility", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
      ]);
      if (lRes.ok) {
        const lData = await lRes.json();
        setLenders(lData.lenders || []);
        setLoanLeads(lData.leads || []);
      }
      if (fRes.ok) {
        const fData = await fRes.json();
        setSiteLeads(fData.leads || []);
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOrders(oData.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateLender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLender.name.trim()) return;
    const res = await fetch("/api/lenders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "CREATE_LENDER", ...newLender }),
    });
    if (res.ok) {
      onNotify(`Added lender ${newLender.name} (${newLender.countryCode})`);
      setNewLender({ ...newLender, name: "", applyUrl: "" });
      loadAll();
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-xs text-slate-600 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading feasibility leads, orders &amp; lender directory...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <div className="text-slate-600">20s Site Check Leads</div>
          <div className="text-2xl font-black font-mono text-cyan-800 mt-1">{siteLeads.length}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <div className="text-slate-600">Financing Leads</div>
          <div className="text-2xl font-black font-mono text-emerald-800 mt-1">{loanLeads.length}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <div className="text-slate-600">Active Lenders</div>
          <div className="text-2xl font-black font-mono text-slate-900 mt-1">{lenders.length}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <div className="text-slate-600">Tracked Orders</div>
          <div className="text-2xl font-black font-mono text-amber-800 mt-1">{orders.length}</div>
        </div>
      </div>

      {/* Curated Country Lenders + Loan Leads */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-700" />
            <span>Loan Leads ({loanLeads.length}) &amp; Site Checks ({siteLeads.length})</span>
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {loanLeads.map((ll) => (
              <div key={ll.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {ll.buyerName} · {ll.countryCode} ({ll.buyerSegment})
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {ll.buyerPhone} · Req: {ll.requestedAmount} {ll.currency} ({ll.tenureMonths}m)
                  </div>
                </div>
                <select
                  aria-label="Update loan lead status"
                  value={ll.status}
                  onChange={async (e) => {
                    await fetch("/api/lenders", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: ll.id, status: e.target.value }),
                    });
                    loadAll();
                  }}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 font-bold text-[11px]"
                >
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="ROUTED_TO_LENDER">ROUTED_TO_LENDER</option>
                  <option value="UNDERWRITING">UNDERWRITING</option>
                  <option value="SANCTIONED">SANCTIONED</option>
                  <option value="DISBURSED">DISBURSED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
            ))}
            {siteLeads.map((sl) => (
              <div key={sl.id} className="p-3 rounded-xl bg-cyan-50/50 border border-cyan-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-cyan-800" />
                    <span>{sl.buyerName} · {sl.city}, {sl.countryCode}</span>
                  </div>
                  <div className="text-[11px] text-slate-700">
                    {sl.buyerPhone} · {sl.roadWidth} / {sl.placementLevel} · {sl.paymentIntent}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-cyan-300 font-bold text-[10px]">
                  {sl.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateLender} className="lg:col-span-5 p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-emerald-700" />
            <span>Add Regulated Country Lender ({lenders.length})</span>
          </h3>
          <input
            type="text"
            required
            placeholder="Partner Lender / NBFC / Bank Name"
            value={newLender.name}
            onChange={(e) => setNewLender({ ...newLender, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Country Code (IN, US, GB, GLOBAL)"
              value={newLender.countryCode}
              onChange={(e) => setNewLender({ ...newLender, countryCode: e.target.value.toUpperCase() })}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-mono"
            />
            <input
              type="text"
              placeholder="Regulator (RBI, CFPB, FCA)"
              value={newLender.regulatorName}
              onChange={(e) => setNewLender({ ...newLender, regulatorName: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
            />
          </div>
          <input
            type="url"
            placeholder="Direct Partner Apply / Portal URL (optional)"
            value={newLender.applyUrl}
            onChange={(e) => setNewLender({ ...newLender, applyUrl: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
          />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold">
            Save Regulated Lender Partner
          </button>
        </form>
      </div>

      {/* Tracked Orders & Dispute Resolution */}
      {orders.length > 0 && (
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-emerald-700" />
            <span>Tracked Orders &amp; Mediation ({orders.length})</span>
          </h3>
          <div className="space-y-2">
            {orders.map((o) => (
              <div key={o.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {o.orderNumber} · {o.vendor?.companyName} ↔ {o.buyer?.name || o.buyer?.email}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {o.status} · {o.agreedTotal} {o.currency} · {o.milestones?.filter((m: any) => m.status === "VERIFIED").length || 0}/3 milestones signed
                  </div>
                </div>
                {o.disputes?.some((d: any) => d.status !== "RESOLVED") && (
                  <button
                    type="button"
                    onClick={async () => {
                      const openDisp = o.disputes.find((d: any) => d.status !== "RESOLVED");
                      if (!openDisp) return;
                      await fetch("/api/orders", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          orderId: o.id,
                          action: "RESOLVE_DISPUTE",
                          disputeId: openDisp.id,
                          resolutionNote: "Resolved with buyer & maker",
                        }),
                      });
                      onNotify(`Resolved dispute on ${o.orderNumber}`);
                      loadAll();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Resolve Dispute</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
