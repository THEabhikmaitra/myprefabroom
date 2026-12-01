import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Sign In — Buyer, Maker & Admin Access",
  description:
    "Sign in once with Google to save custom 3D prefab designs, compare local maker quotes, or manage your workshop rate cards.",
  alternates: { canonical: "/auth/signin" },
  robots: { index: false, follow: true },
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
