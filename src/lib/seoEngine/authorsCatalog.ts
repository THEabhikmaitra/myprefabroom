export interface AuthorProfileEntry {
  slug: string;
  name: string;
  role: string;
  credentials: string;
  avatarUrl: string;
  bio: string;
  specialties: string[];
  verificationScope: string;
}

export const AUTHOR_PROFILES: AuthorProfileEntry[] = [
  {
    slug: "arjun-mehta",
    name: "Arjun Mehta",
    role: "Modular Construction Specialist & 3D Design Lead",
    credentials: "B.Arch • 8+ years modular enclosure & crane-logistics modeling",
    avatarUrl: "/authors/arjun-mehta.svg",
    bio: "Leads MyPrefabRoom 3D configurator geometry, BOM bill-of-materials parameterization, and modular shipping/crane access modeling across residential backyard ADUs, rooftop studios, and commercial portacabins.",
    specialties: [
      "Modular floorplan geometry & GLB/USDZ twin modeling",
      "Site freight, flatbed crane reach & knock-down access engineering",
      "Multi-currency BOM rate-card benchmarking",
    ],
    verificationScope:
      "Authors structural layout comparisons and cost breakdowns grounded against active manufacturer rate cards. AI drafting tools are used strictly to structure checklists and tables under human review.",
  },
  {
    slug: "priya-nair",
    name: "Dr. Priya Nair",
    role: "Structural & Modular Engineering Advisor (PE)",
    credentials: "Ph.D. Structural Engineering • PE Review Practice (IS 800, Eurocode 3, AISC)",
    avatarUrl: "/authors/priya-nair.svg",
    bio: "Consults on cold-formed steel frame gauge calculations, live-load terrace limits, seismic/wind hold-downs, and PUF/Rockwool thermal envelope methodology used across MyPrefabRoom buyer standards.",
    specialties: [
      "Cold-formed steel & HSS modular chassis load paths",
      "Rooftop dead-load & wind uplift anchoring",
      "Building code cross-mapping (IS 800, IRC Appendix AQ, Class E, ABCB NCC)",
    ],
    verificationScope:
      "Reviews core engineering methodology, calculation formulas, and individually audited articles signed off in the editorial workflow. Generic buyer guides without an explicit per-article human PE audit note remain informational benchmarks requiring local PE stamping.",
  },
  {
    slug: "myprefabroom-editorial",
    name: "MyPrefabRoom Editorial & Engineering Team",
    role: "AI-Assisted Technical Content & Rate-Card Verification Desk",
    credentials: "Automated Catalog Grounding + Human Editorial Review Workflow",
    avatarUrl: "/authors/arjun-mehta.svg",
    bio: "Compiles structured buyer guides by grounding large language model drafting directly against MyPrefabRoom's live PostgreSQL manufacturer rate-card tables, logistics formulas, and public government building code links.",
    specialties: [
      "Structured pricing & freight breakdowns",
      "Cross-country permit & tax lookup tables",
      "Interactive 3D preset schematic integration",
    ],
    verificationScope:
      "Transparency notice: Guides authored with AI drafting assistance undergo deterministic catalog grounding, deduplicated code citation checks, and human editorial review before final publishing.",
  },
];

export function resolveAuthorProfile(name?: string | null): AuthorProfileEntry {
  const n = String(name || "").trim().toLowerCase();
  if (n.includes("priya") || n.includes("nair")) {
    return AUTHOR_PROFILES[1];
  }
  if (n.includes("editorial") || n.includes("team")) {
    return AUTHOR_PROFILES[2];
  }
  return AUTHOR_PROFILES[0];
}

export function getAuthorProfileBySlug(slug: string): AuthorProfileEntry | null {
  const clean = String(slug || "").trim().toLowerCase();
  return AUTHOR_PROFILES.find((a) => a.slug === clean) || null;
}

export function getAuthorUrl(name?: string | null, siteUrl?: string): string {
  const prof = resolveAuthorProfile(name);
  const path = `/authors/${prof.slug}`;
  return siteUrl ? `${siteUrl.replace(/\/$/, "")}${path}` : path;
}
