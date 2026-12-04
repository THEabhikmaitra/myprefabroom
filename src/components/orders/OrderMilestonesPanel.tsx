"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  PackageCheck,
  Repeat,
  Upload,
} from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { formatMoney } from "@/lib/currency/fxEngine";

export const OrderMilestonesPanel: React.FC<{
  mode: "BUYER" | "VENDOR";
  onStatusMsg?: (msg: string) => void;
}> = ({ mode, onStatusMsg }) => {
  const { formatFromCurrency, currency } = useCurrency();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payRefMap, setPayRefMap] = useState<Record<string, string>>({});
  const [docTypeMap, setDocTypeMap] = useState<Record<string, string>>({});

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.orders)) setOrders(data.orders);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const updateMilestone = async (
    orderId: string,
    milestoneId: string,
    status: string,
    orderStatus?: string
  ) => {
    setBusyId(milestoneId);
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          action: "UPDATE_MILESTONE",
          milestoneId,
          status,
          paymentRef: payRefMap[milestoneId] || undefined,
          orderStatus,
        }),
      });
      if (res.ok) {
        onStatusMsg?.("Milestone updated.");
        await loadOrders();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadDoc = async (orderId: string, file: File) => {
    const docType =
      docTypeMap[orderId] || (mode === "VENDOR" ? "TAX_INVOICE" : "BUYER_PERMIT_NOC");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("orderId", orderId);
    fd.append("docType", docType);
    fd.append("title", `${docType.replace(/_/g, " ")} (${new Date().toLocaleDateString()})`);

    setBusyId(`doc-${orderId}`);
    try {
      const res = await fetch("/api/docs", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onStatusMsg?.(data.error || "Upload failed");
      } else {
        onStatusMsg?.("Document uploaded securely.");
        await loadOrders();
      }
    } finally {
      setBusyId(null);
    }
  };

  const raiseDispute = async (orderId: string) => {
    const summary = window.prompt("Briefly describe the spec, timeline, or handover issue:");
    if (!summary?.trim()) return;
    setBusyId(`disp-${orderId}`);
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          action: "RAISE_DISPUTE",
          category: "SPEC_OR_TIMELINE",
          summary: summary.trim(),
        }),
      });
      if (res.ok) {
        onStatusMsg?.("Dispute opened for MyPrefabRoom mediation.");
        await loadOrders();
      }
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-3xl bg-white border border-slate-200 flex items-center justify-center gap-2 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading tracked orders...</span>
      </div>
    );
  }

  if (orders.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <PackageCheck className="w-5 h-5 text-emerald-700" />
        <h2 className="text-lg font-extrabold text-slate-900">
          Tracked Orders &amp; Milestones ({orders.length})
        </h2>
      </div>

      <div className="space-y-4">
        {orders.map((order) => {
          const cur = order.currency || "USD";
          const feeAmt = Math.round((Number(order.agreedTotal || 0) * Number(order.platformFeePct || 3.5)) / 100);
          return (
            <div
              key={order.id}
              className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-slate-900 text-sm">
                      {order.orderNumber}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[10px]">
                      {order.status}
                    </span>
                    <span className="text-[11px] text-slate-600">{order.incoterm}</span>
                  </div>
                  <div className="text-slate-600 mt-1">
                    {mode === "BUYER"
                      ? `Maker: ${order.vendor?.companyName || "Maker"} (${order.vendor?.city || order.countryCode})`
                      : `Buyer: ${order.buyer?.name || order.buyer?.email || "Customer"}`}
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono font-extrabold text-base text-emerald-800">
                    {formatMoney(Number(order.agreedTotal || 0), cur)}
                  </div>
                  {cur !== currency && (
                    <div className="text-[10px] font-mono text-slate-500">
                      ≈ {formatFromCurrency(Number(order.agreedTotal || 0), cur)}
                    </div>
                  )}
                  {mode === "VENDOR" && (
                    <div className="text-[10px] text-slate-600">
                      Platform fee ({order.platformFeePct}%): {formatMoney(feeAmt, cur)}
                    </div>
                  )}
                </div>
              </div>

              {/* Milestone Progress Steps */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {order.milestones?.map((ms: any) => {
                  const done = ms.status === "VERIFIED" || ms.status === "VENDOR_DONE";
                  return (
                    <div
                      key={ms.id}
                      className={`p-3 rounded-2xl border space-y-2 ${
                        done
                          ? "bg-emerald-50/70 border-emerald-300"
                          : ms.status === "BUYER_PAID"
                          ? "bg-cyan-50/70 border-cyan-300"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-slate-900 leading-tight">{ms.title}</div>
                        <span className="font-mono font-bold text-emerald-800 shrink-0">
                          {formatMoney(Number(ms.amount || 0), cur)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-700 flex items-center gap-1">
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                        <span>Status: <strong>{ms.status}</strong></span>
                      </div>
                      {ms.paymentRef && (
                        <div className="text-[10px] font-mono text-slate-600 truncate">
                          Ref: {ms.paymentRef}
                        </div>
                      )}

                      {mode === "BUYER" && ms.status === "PENDING" && (
                        <div className="space-y-1.5 pt-1">
                          <input
                            type="text"
                            placeholder="Bank / Transfer Ref #"
                            value={payRefMap[ms.id] || ""}
                            onChange={(e) =>
                              setPayRefMap((p) => ({ ...p, [ms.id]: e.target.value }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={busyId === ms.id}
                            onClick={() => updateMilestone(order.id, ms.id, "BUYER_PAID")}
                            className="w-full py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px]"
                          >
                            Confirm Direct Payment
                          </button>
                        </div>
                      )}

                      {mode === "BUYER" && ms.status === "VENDOR_DONE" && (
                        <button
                          type="button"
                          disabled={busyId === ms.id}
                          onClick={() =>
                            updateMilestone(
                              order.id,
                              ms.id,
                              "VERIFIED",
                              ms.stepOrder === 3 ? "HANDED_OVER" : undefined
                            )
                          }
                          className="w-full py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-[11px]"
                        >
                          Confirm &amp; Sign Milestone ✓
                        </button>
                      )}

                      {mode === "VENDOR" && ms.status !== "VERIFIED" && ms.status !== "VENDOR_DONE" && (
                        <button
                          type="button"
                          disabled={busyId === ms.id}
                          onClick={() =>
                            updateMilestone(
                              order.id,
                              ms.id,
                              "VENDOR_DONE",
                              ms.stepOrder === 2
                                ? "FABRICATING"
                                : ms.stepOrder === 3
                                ? "DISPATCHED"
                                : undefined
                            )
                          }
                          className="w-full py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-[11px]"
                        >
                          Mark Stage Complete ✓
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Private Order Docs Vault */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-cyan-800" />
                    <span>Private Order Docs ({order.documents?.length || 0})</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Select document type"
                      value={
                        docTypeMap[order.id] ||
                        (mode === "VENDOR" ? "TAX_INVOICE" : "BUYER_PERMIT_NOC")
                      }
                      onChange={(e) =>
                        setDocTypeMap((p) => ({ ...p, [order.id]: e.target.value }))
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px]"
                    >
                      <option value="SCOPE_BOM_PO">Signed BOM / PO</option>
                      <option value="TAX_INVOICE">Tax Invoice (HS 9406)</option>
                      <option value="WAYBILL_EWAY">Waybill / E-Way Bill</option>
                      <option value="BUYER_PERMIT_NOC">Permit / Owner NOC</option>
                      <option value="FAB_QC_REPORT">Factory QC Photos</option>
                      <option value="HANDOVER_WARRANTY">Handover &amp; Warranty</option>
                    </select>
                    <label className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-emerald-500 font-bold cursor-pointer inline-flex items-center gap-1">
                      <Upload className="w-3 h-3" />
                      <span>Upload PDF/JPG</span>
                      <input
                        type="file"
                        accept=".pdf,image/png,image/jpeg"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadDoc(order.id, f);
                        }}
                      />
                    </label>
                  </div>
                </div>

                {order.documents?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {order.documents.map((d: any) => (
                      <a
                        key={d.id}
                        href={`/api/docs/${encodeURIComponent(d.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-cyan-500 text-cyan-800 font-semibold text-[11px]"
                      >
                        {d.title} ↗
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => raiseDispute(order.id)}
                  disabled={busyId === `disp-${order.id}`}
                  className="text-amber-800 hover:underline font-semibold inline-flex items-center gap-1"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Report Issue / Mediated Support</span>
                </button>
                {mode === "BUYER" && order.designId && (
                  <Link
                    href={`/?design=${encodeURIComponent(order.designId)}`}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-900 inline-flex items-center gap-1"
                  >
                    <Repeat className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Order Another Unit</span>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
