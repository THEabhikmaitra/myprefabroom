import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MyPrefabRoom — 3D Prefab Room Configurator",
    short_name: "MyPrefabRoom",
    description:
      "Design prefabricated rooms, backyard office pods, and rooftop studios in interactive 3D with turnkey manufacturer quotes.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#020617",
    theme_color: "#10b981",
    orientation: "any",
    categories: ["architecture", "design", "productivity", "shopping"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-48.png",
        sizes: "48x48",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-96.png",
        sizes: "96x96",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "3D Room Configurator",
        short_name: "3D Studio",
        description: "Design custom prefab rooms and pods in interactive 3D",
        url: "/",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "3D Community Gallery",
        short_name: "Gallery",
        description: "Explore published 3D prefab room configurations",
        url: "/designs",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Global Prefab Locations",
        short_name: "Locations",
        description: "Compare regional prefab hubs, builders & pricing",
        url: "/prefab-rooms",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Prefab Cost & Permit Guides",
        short_name: "Guides",
        description: "Engineering, crane logistics & zoning buyer guides",
        url: "/guides",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    screenshots: [
      {
        src: "/og-prefab-studio.png",
        sizes: "1200x630",
        type: "image/png",
      },
    ],
  };
}
