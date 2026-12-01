import type { Metadata } from "next";
import React from "react";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

export const metadata: Metadata = {
  title: "Maker & Manufacturer Partner Portal",
  description:
    "Publish localized prefab factory rate cards, dispatch & crane fees, lead times, and receive verified buyer quote requests worldwide.",
  alternates: { canonical: "/vendor", languages: buildHreflangLanguages("/vendor") },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Maker & Manufacturer Partner Portal | MyPrefabRoom",
    description:
      "Publish localized prefab factory rate cards, dispatch & crane fees, and receive verified buyer quote requests worldwide.",
    type: "website",
    url: "/vendor",
  },
};

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
