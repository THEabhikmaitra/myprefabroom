"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import { MessageSquare, Send } from "lucide-react";

export const MarketplaceInquiriesPanel: React.FC<{
  currentUserId: string;
  onStatusMsg?: (msg: string) => void;
}> = ({ currentUserId, onStatusMsg }) => {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [replyById, setReplyById] = useState<Record<string, string>>({});
  const [offerById, setOfferById] = useState<Record<string, string>>({});

  const loadInquiries = useCallback(async () => {
    const res = await fetch("/api/marketplace/inquiries", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setInquiries(data.inquiries || []);
    }
  }, []);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  if (inquiries.length === 0) return null;

  const handleAction = async (inquiryId: string, status?: string) => {
    const messageText = (replyById[inquiryId] || "").trim();
    const offerAmount = offerById[inquiryId] ? Number(offerById[inquiryId]) : undefined;
    const res = await fetch("/api/marketplace/inquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inquiryId,
        ...(messageText ? { messageText } : {}),
        ...(offerAmount && offerAmount > 0 ? { offerAmount } : {}),
        ...(status ? { status } : {}),
      }),
    });
    if (res.ok) {
      setReplyById((p) => ({ ...p, [inquiryId]: "" }));
      setOfferById((p) => ({ ...p, [inquiryId]: "" }));
      await loadInquiries();
      onStatusMsg?.("Updated Marketplace inquiry.");
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-violet-700" />
        <span>Used Cabin Buyer &amp; Seller Inquiries ({inquiries.length})</span>
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {inquiries.map((inq) => {
          const isSeller = inq.sellerUserId === currentUserId;
          const cur = normalizeCurrencyCode(inq.currency || inq.listing?.currency, "INR");
          let msgs: any[] = [];
          try {
            msgs = JSON.parse(inq.messagesJson || "[]");
          } catch {}
          return (
            <div
              key={inq.id}
              className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <Link
                    href={`/marketplace/${encodeURIComponent(inq.listing?.slug || "")}`}
                    className="font-bold text-slate-900 hover:text-emerald-700"
                  >
                    {inq.listing?.title || "Used Cabin"}
                  </Link>
                  <div className="text-[11px] text-slate-600">
                    {isSeller
                      ? `Buyer: ${inq.buyer?.name || inq.buyer?.email}`
                      : `Seller: ${inq.seller?.name || inq.seller?.email}`}{" "}
                    {inq.buyerPhone ? `• ${inq.buyerPhone}` : ""}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-800 font-bold text-[10px]">
                    {inq.status}
                  </span>
                  {inq.offerAmount && (
                    <div className="font-mono font-bold text-emerald-800 mt-1">
                      Offer: {formatMoney(inq.offerAmount, cur)}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {msgs.map((m, idx) => (
                  <div key={m.id || idx} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-800">{m.sender}: </span>
                    <span className="text-slate-700">{m.text}</span>
                    {m.offerAmount && (
                      <span className="ml-2 font-mono font-bold text-emerald-800">
                        ({formatMoney(Number(m.offerAmount), cur)})
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  placeholder={`Offer (${cur})`}
                  value={offerById[inq.id] || ""}
                  onChange={(e) => setOfferById((p) => ({ ...p, [inq.id]: e.target.value }))}
                  className="w-28 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
                <input
                  type="text"
                  placeholder="Write reply..."
                  value={replyById[inq.id] || ""}
                  onChange={(e) => setReplyById((p) => ({ ...p, [inq.id]: e.target.value }))}
                  className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => handleAction(inq.id)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                  <span>Send</span>
                </button>
                {isSeller && inq.status !== "ACCEPTED" && (
                  <button
                    type="button"
                    onClick={() => handleAction(inq.id, "ACCEPTED")}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold"
                  >
                    Accept
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
