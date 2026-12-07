"use client";

import React, { useState } from "react";
import { MessageSquareQuote } from "lucide-react";
import { PreDesignQuoteModal, type QuoteModalTarget } from "./PreDesignQuoteModal";

export const MarketplaceQuoteButton: React.FC<{
  target: QuoteModalTarget;
  label?: string;
  fullWidth?: boolean;
}> = ({ target, label, fullWidth = true }) => {
  const [open, setOpen] = useState(false);

  const defaultLabel =
    target.mode === "DESIGN" || target.listingType === "PRE_DESIGN"
      ? "Ask Vendors for Quotes"
      : target.listingType === "USED" && !target.vendor
      ? "Send Offer / Message Seller"
      : "Request Vendor Quote";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${
          fullWidth ? "w-full" : ""
        } py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-md transition`}
      >
        <MessageSquareQuote className="w-4 h-4" />
        <span>{label || defaultLabel}</span>
      </button>
      <PreDesignQuoteModal target={open ? target : null} onClose={() => setOpen(false)} />
    </>
  );
};
