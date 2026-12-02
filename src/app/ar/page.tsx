import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { StandaloneArPageClient } from "@/components/ar/StandaloneArPageClient";

export const metadata: Metadata = {
  title: "Tabletop 3D & Augmented Reality Viewer",
  description:
    "View custom modular prefab rooms on any tabletop, floor, or plot in interactive 3D and Augmented Reality.",
  robots: { index: false, follow: true },
};

export default function ArStandalonePage() {
  return (
    <>
      <SiteHeader />
      <StandaloneArPageClient />
    </>
  );
}
