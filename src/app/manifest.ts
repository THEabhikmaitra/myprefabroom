import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyPrefabRoom — 3D Prefab Room Configurator",
    short_name: "MyPrefabRoom",
    description:
      "Design prefabricated rooms, backyard office pods, and rooftop studios in interactive 3D with turnkey manufacturer quotes.",
    start_url: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#10b981",
    orientation: "any",
    categories: ["architecture", "design", "productivity", "shopping"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
      {
        src: "/brand-logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
