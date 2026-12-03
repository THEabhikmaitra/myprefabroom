export type PartnerTrackId =
  | "LAUNCH_TECH"
  | "GROWTH_MARKETING"
  | "NEW_MARKET_GTM"
  | "HIRING_OPS";

export interface PartnerTrackSpec {
  id: PartnerTrackId;
  badge: string;
  title: string;
  headline: string;
  whoFor: string;
  deliverables: string[];
  recommendedPlan: string;
  indicativeMonthlyInr: number;
}

export const PARTNER_TRACKS: PartnerTrackSpec[] = [
  {
    id: "LAUNCH_TECH",
    badge: "Track 1 • Tech & 3D Listing",
    title: "Partner to Launch Digital Sales",
    headline: "Launch a modern prefab website, 3D room configurator embed & instant BOM quoting.",
    whoFor:
      "Portacabin manufacturers & dealers still relying on static PDF brochures and slow manual phone quotes.",
    deliverables: [
      "Fast Next.js Prefab Website + SEO Factory Showcase (/makers/[slug])",
      "Embeddable 3D Configurator Badge & Frame-Free JS Widget on your domain",
      "Automated Itemized BOM + Freight/Crane Estimator wired to your rate cards",
      "Verified Quote Inbox, WhatsApp Lead Alerts & Buyer Blueprint Remix Sync",
    ],
    recommendedPlan: "Tech Launchpack Plan",
    indicativeMonthlyInr: 24000,
  },
  {
    id: "GROWTH_MARKETING",
    badge: "Track 2 • Scale Existing Factory",
    title: "Scale an Established Prefab Yard",
    headline: "Predictable inbound buyer & EPC commercial pipeline via SEO, Local SEO, Ads & Video.",
    whoFor:
      "Operational factories with welding/fabrication bays seeking steady residential, resort, and B2B orders.",
    deliverables: [
      "Hyper-Local Prefab SEO + Google Business Profile Map Pack Optimization",
      "High-Intent Google Search Ads ('portacabin manufacturer near me', 'site office price')",
      "Meta & LinkedIn Lead Campaigns targeting civil contractors, resorts & facility heads",
      "YouTube Shorts, Reels & 3D Assembly Walkthrough content distribution",
    ],
    recommendedPlan: "Factory Growth Retainer",
    indicativeMonthlyInr: 45000,
  },
  {
    id: "NEW_MARKET_GTM",
    badge: "Track 3 • De Novo Showroom Launch",
    title: "Build a De Novo Yard / New City Branch",
    headline: "Open a new city showroom or franchise sales depot with pre-built local organic demand.",
    whoFor:
      "Factories expanding into a neighboring metro/state or launching a brand-new retail cabin yard.",
    deliverables: [
      "Dedicated Metro SEO Authority Cluster (Cost, Permit & Local Buyer Guides)",
      "New Branch Service-Area Mapping + Multi-Currency / Regional Tax Config",
      "30-Day Geo-Fenced Paid Demand Sprint ahead of yard opening",
      "Local QR Display Posters linking physical demo cabins to 3D customizations",
    ],
    recommendedPlan: "New Market GTM Sprint",
    indicativeMonthlyInr: 65000,
  },
  {
    id: "HIRING_OPS",
    badge: "Track 4 • Hiring & Co-Selling Ops",
    title: "Prefab Hiring, Estimators & Tender Co-Selling",
    headline: "Remove execution bottlenecks with trained prefab estimators, site crews & co-bidding support.",
    whoFor:
      "Growing modular manufacturers losing deals due to slow quoting, estimator turnover, or installation crew gaps.",
    deliverables: [
      "Technical Screening for Prefab CAD/3D Estimators, Fabrication Leads & Riggers",
      "B2B Industrial Sales Closer Onboarding & Standardized BOQ Templates",
      "Priority Co-Selling Eligibility on Large Multi-Unit Site & Township RFQs",
      "Dedicated Growth Ops Review + Conversion Analytics (Zero Equity Dilution)",
    ],
    recommendedPlan: "Full-Stack Partner Plan",
    indicativeMonthlyInr: 85000,
  },
];

export const PARTNER_SERVICE_MODULES = [
  { id: "SEO", category: "Marketing", label: "National & Technical Prefab SEO" },
  { id: "LOCAL_SEO", category: "Marketing", label: "Google Maps / Local City Hub SEO" },
  { id: "PAID_ADS", category: "Marketing", label: "Google Search, Meta & LinkedIn Lead Ads" },
  { id: "SOCIAL_VIDEO", category: "Marketing", label: "YouTube, Reels & 3D Walkthrough Videos" },
  { id: "WEBSITE_TECH", category: "Tech", label: "Maker Website + Verified Directory Listing" },
  { id: "EMBED_3D", category: "Tech", label: "3D Studio Widget + Instant BOM Quoting" },
  { id: "HIRING", category: "Hiring", label: "Prefab Estimators, Fabrication & Sales Hiring" },
  { id: "CO_SELLING", category: "Growth", label: "Commercial Fleet & Enterprise RFQ Routing" },
] as const;

export const PARTNER_FAQS = [
  {
    q: "Does MyPrefabRoom buy equity or acquire part of my cabin factory?",
    a: "No. Prefab & Porta Partners is strictly a B2B growth-service and SaaS plan program. You retain 100% ownership of your factory, brand, machinery, and customer relationships while subscribing to the marketing, tech, or hiring plan that fits your stage.",
  },
  {
    q: "Can we start with Tech & 3D Listing before turning on Paid Ads or Hiring?",
    a: "Yes. Many manufacturers start on Track 1 (website, verified /makers showcase, and 3D configurator badge on their domain) to convert existing traffic better, then layer on Track 2 SEO/Ads or Track 4 hiring support.",
  },
  {
    q: "Why specialize exclusively in prefab & portacabins instead of a generic agency?",
    a: "Generic agencies do not understand 50mm vs 75mm PUF insulation, crane boom tonnage vs knock-down flat-pack logistics, steel gauge specs, or terrace FSI permits. Our platform already captures buyers designing cabins in 3D before they request a factory quote.",
  },
];
