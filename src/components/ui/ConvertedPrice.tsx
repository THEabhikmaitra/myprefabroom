"use client";

import React from "react";
import { useCurrency } from "@/components/providers/CurrencyProvider";

interface ConvertedPriceProps {
  amount: number;
  fromCurrency?: string | null;
  compact?: boolean;
  decimals?: number;
  className?: string;
}

export const ConvertedPrice: React.FC<ConvertedPriceProps> = ({
  amount,
  fromCurrency = "INR",
  compact,
  decimals,
  className,
}) => {
  const { formatFromCurrency } = useCurrency();
  return (
    <span className={className}>
      {formatFromCurrency(amount, fromCurrency, { compact, decimals })}
    </span>
  );
};
