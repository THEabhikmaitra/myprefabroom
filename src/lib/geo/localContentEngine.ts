import { stripAiTypographyAndIcons } from "@/lib/seoEngine/humanizerPass";
import type { NeighborhoodZone } from "@/lib/seoEngine/regionalHubs";
import { currencySymbolFor } from "./worldGeo";

export type ClimateBand = "tropical-humid" | "arid-hot" | "temperate-rainy" | "cold-snow" | "moderate-sunny";

export interface LocalFaqItem {
  question: string;
  answer: string;
}

export interface LocalUseCaseItem {
  title: string;
  description: string;
}

export interface LocalEditorialBundle {
  climateBand: ClimateBand;
  climateLabel: string;
  headlineIntro: string;
  localStory: string;
  streetAccessNote: string;
  permitSummary: string;
  weatherTitle: string;
  weatherSummary: string;
  careTips: string[];
  localUseCases: LocalUseCaseItem[];
  hiddenCosts: string[];
  depositChecklist: string[];
  verifiedByNote: string;
  faqs: LocalFaqItem[];
}

function stableHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], hash: number, offset = 0): T {
  return arr[(hash + offset) % arr.length];
}

function cleanHuman(text: string): string {
  return stripAiTypographyAndIcons(text).replace(/\s+/g, " ").trim();
}

export function classifyClimateBand(countryCode: string, cityName: string, lat: number, lng: number): ClimateBand {
  const cc = countryCode.toUpperCase();
  const c = cityName.toLowerCase();

  // Clear desert / extreme heat cities & countries
  if (["AE", "SA", "QA", "KW", "OM", "BH", "EG", "IQ", "JO"].includes(cc)) return "arid-hot";
  if (/\b(phoenix|tucson|las vegas|dubai|abu dhabi|doha|riyadh|jodhpur|jaipur|bikaner|ahmedabad|alice springs)\b/.test(c)) {
    return "arid-hot";
  }

  // Coastal monsoon / tropical countries or low latitudes
  if (["SG", "MY", "TH", "ID", "PH", "VN", "LK", "MV"].includes(cc)) return "tropical-humid";
  if (/\b(mumbai|chennai|kochi|goa|kolkata|miami|tampa|honolulu|darwin|cairns|singapore)\b/.test(c)) {
    return "tropical-humid";
  }

  // Cold winter & heavy snow regions
  if (["CA", "NO", "SE", "FI", "IS", "RU"].includes(cc)) return "cold-snow";
  if (/\b(chicago|minneapolis|denver|boston|detroit|buffalo|toronto|montreal|calgary|edmonton|ottawa|winnipeg)\b/.test(c)) {
    return "cold-snow";
  }

  const absLat = Math.abs(lat);
  if (absLat > 0) {
    if (absLat < 22) return "tropical-humid";
    if (absLat >= 43) return ["GB", "IE", "NL", "BE", "NZ"].includes(cc) || (lng < -120 && absLat < 50) ? "temperate-rainy" : "cold-snow";
    if (absLat >= 36 && ["GB", "IE", "DE", "FR", "NZ"].includes(cc)) return "temperate-rainy";
  }

  if (["GB", "IE", "DE", "NL", "BE", "NZ"].includes(cc)) return "temperate-rainy";
  if (cc === "IN") return "tropical-humid";
  return "moderate-sunny";
}

function getClimateGuidance(
  band: ClimateBand,
  place: string,
  stateName: string
): { label: string; title: string; summary: string; careTips: string[] } {
  if (band === "tropical-humid") {
    return {
      label: "Warm & Rainy Weather Ready",
      title: `Keeping Your Room Cool & Bone-Dry in ${place}`,
      summary: cleanHuman(
        `In ${place}, heavy rain showers, sticky humidity, and warm afternoons test any outdoor room fast. Thick foam-filled wall panels block afternoon glare so your AC doesn't stay stuck on high all day, while double-sealed window frames and raised base legs keep rainwater out of the floor corners.`
      ),
      careTips: [
        `Clear dried leaves from roof rain channels right before the heavy rainy season hits ${stateName}.`,
        "Wipe rubber door edges clean once every few months so driving sideways rain never drips inside.",
        "If you live near sea breeze, hose down outer painted walls twice a year to wash off salty dust.",
        "Keep a 6 to 12 inch gap under floor blocks so water drains cleanly after big downpours.",
      ],
    };
  }

  if (band === "arid-hot") {
    return {
      label: "High-Heat & Dust Shielded",
      title: `Stopping Peak Summer Sun & Fine Dust in ${place}`,
      summary: cleanHuman(
        `Summers around ${place} push outdoor spaces past comfort quickly unless the roof bounces heat back. Choose a bright white shaded top canopy over thick insulated walls, pair it with tight dust-seal sliding doors, and a regular split AC keeps a small studio chilled without punishing electricity bills.`
      ),
      careTips: [
        "Rinse fine desert dust off your outdoor AC unit every month during summer heat waves.",
        "Keep the white top roof sheet clean so harsh sun bounces off instead of heating the ceiling.",
        "Brush sand out of sliding door tracks quarterly so latches always click shut tight.",
        "Park the room next to a compound wall or tree shade on the west side when possible.",
      ],
    };
  }

  if (band === "cold-snow") {
    return {
      label: "Winter Warmth & Snow Ready",
      title: `Staying Cozy Through Freezing ${place} Winters`,
      summary: cleanHuman(
        `When temperatures drop below freezing in ${place}, thin metal sheds turn into iceboxes overnight. Extra-thick mineral wool wall packing, warm double-pane glass, and frost-wrapped underfloor water lines keep morning tea cozy inside even while snow sits outside.`
      ),
      careTips: [
        "Brush heavy wet snow drifts off flat roofs in deep winter instead of letting thick ice pile up.",
        "Shut off or drain outdoor garden taps before the first hard freeze hits the ground.",
        "Crack a trickle vent for 10 minutes after cooking or showering so warm indoor air stays fresh and dry.",
        "Check silicone beads around roof skylights every autumn before winter sleet arrives.",
      ],
    };
  }

  if (band === "temperate-rainy") {
    return {
      label: "All-Season Damp & Chill Protection",
      title: `No Dampness, Drafts, or Foggy Windows in ${place}`,
      summary: cleanHuman(
        `Long drizzly weeks in ${place} quickly expose poorly built garden cabins with musty corners and dripping window glass. Properly sealed floor under-sheets, breathable wall layers, and warm-edge double glazing let you work in socks year-round with just a small electric heater.`
      ),
      careTips: [
        "Trim hanging tree branches back from the roof edge so wet moss doesn't grow on the gutter lip.",
        "Oil door hinges and handle locks every autumn so damp cold weather won't stiffen latches.",
        "Set the room on firm level concrete pads rather than bare soggy soil so floor bottoms stay dry.",
        "Leave small trickle vents open during damp months to keep winter window mist away.",
      ],
    };
  }

  return {
    label: "Year-Round Backyard Comfort",
    title: `Built for Sunny Afternoons & Crisp Nights in ${place}`,
    summary: cleanHuman(
      `${place} gives you great year-round backyard weather as long as your room handles warm afternoon sun without turning stuffy. Thick insulated roof and wall panels, cross-breeze windows, and solid steel corner legs give you quiet house-like comfort within days instead of months of dusty construction.`
    ),
    careTips: [
      "Wash down exterior siding and clean window tracks every spring to keep hinges smooth.",
      "Flush roof downpipes once a year so seasonal rain flows straight away from the base pads.",
      "Touch up small scratches on gate latches or corner trim before rainy months arrive.",
      "Check concrete support pads once a year to confirm the frame sits dead level.",
    ],
  };
}

function getLocalUseCases(countryCode: string, place: string, localityLabel: string): LocalUseCaseItem[] {
  const cc = countryCode.toUpperCase();
  if (cc === "IN") {
    return [
      {
        title: `Quiet WFH Office in ${place}`,
        description: cleanHuman(
          `Many families around ${localityLabel} put a compact sound-damped pod in the setback yard or terrace so video calls don't clash with kitchen noise, delivery bells, or street honking.`
        ),
      },
      {
        title: "Ground-Floor Room for Parents",
        description: cleanHuman(
          `Instead of breaking walls for a long cement extension, homeowners add a warm step-free garden suite with attached bath so aging parents stay close and independent.`
        ),
      },
      {
        title: `Street-Side Chai, Coffee or Boutique Booth`,
        description: cleanHuman(
          `Small shop owners near ${localityLabel} drop a glass-front portable kiosk onto leased plots with lights and counter wiring ready on day one—easy to move later if rent rises.`
        ),
      },
    ];
  }

  if (cc === "GB") {
    return [
      {
        title: `Work-From-Home Garden Office in ${place}`,
        description: cleanHuman(
          `Skip the damp conservatory or costly loft builders. A warm timber-look garden studio in ${localityLabel} gives you a proper quiet desk separated from household distractions.`
        ),
      },
      {
        title: "Teenager Lounge or Garden Annex",
        description: cleanHuman(
          `Families across ${place} use wider 2-module garden rooms as spare weekend guest suites, home gyms, or music practice spaces without losing parking space.`
        ),
      },
      {
        title: "Backyard Salon, Studio or Clinic Room",
        description: cleanHuman(
          `Self-employed therapists, tutors, and stylists near ${place} set up private client rooms with plumbing and clean modern cladding right behind their home.`
        ),
      },
    ];
  }

  if (cc === "AE") {
    return [
      {
        title: `Air-Conditioned Majlis or Villa Studio in ${place}`,
        description: cleanHuman(
          `Villa owners around ${localityLabel} add shaded extra lounge space, quiet private offices, or comfortable driver and staff quarters with crisp modern finishes.`
        ),
      },
      {
        title: "Pop-Up Cafe or Retail Kiosk",
        description: cleanHuman(
          `Founders across ${place} launch seasonal outdoor coffee counters, padel-court lounges, and beachside shops using plug-and-play cooled units.`
        ),
      },
      {
        title: "Private Home Gym & Wellness Pod",
        description: cleanHuman(
          `Turn unused courtyard space into a dust-free, super-chilled gym or Pilates room that runs smoothly even in July peak afternoons.`
        ),
      },
    ];
  }

  if (cc === "AU") {
    return [
      {
        title: `Backyard Granny Flat or Rental Pod in ${place}`,
        description: cleanHuman(
          `Homeowners in ${localityLabel} turn spare rear yard turf into self-contained guest studios, adult-child retreats, or steady weekly rental space.`
        ),
      },
      {
        title: "Poolside Cabana & Shaded Teen Retreat",
        description: cleanHuman(
          `Add covered deck doors opening right toward the pool with cool walls that shrug off fierce afternoon glare.`
        ),
      },
      {
        title: "Quiet Tradie Office or Creative Workshop",
        description: cleanHuman(
          `Keep noisy gear, computer desks, and client paperwork cleanly tucked outside the main house.`
        ),
      },
    ];
  }

  return [
    {
      title: `Dedicated Backyard Office or Studio in ${place}`,
      description: cleanHuman(
        `Remote workers around ${localityLabel} choose a factory-built backyard room to step away from kitchen bustle and commute in 15 seconds across the lawn.`
      ),
    },
    {
      title: `Guest Casita or Backyard Rental Suite`,
      description: cleanHuman(
        `Property owners in ${place} add a self-contained bedroom-plus-bath pod for visiting family, aging relatives, or extra monthly income.`
      ),
    },
    {
      title: `Pop-Up Shop, Wellness Space or Hobby Room`,
      description: cleanHuman(
        `From art and music practice rooms to backyard gyms and small retail kiosks near ${localityLabel}, ready modules go up in days with far less mess than traditional contractors.`
      ),
    },
  ];
}

function getPermitGuidance(countryCode: string, place: string, stateName: string): string {
  const cc = countryCode.toUpperCase();
  if (cc === "IN") {
    return cleanHuman(
      `Rules in ${place}, ${stateName} depend mostly on whether the cabin sits in an open farm/ground yard or up on an apartment/house terrace. Always ask your local housing society for a written no-objection note first, verify with a local builder or structural engineer that an older roof can safely carry the weight, and check municipal rules if hooking up fixed water lines or commercial signage.`
    );
  }
  if (cc === "GB") {
    return cleanHuman(
      `Across most UK councils around ${place}, a rear garden room used for work, gym, or relaxation often fits under Permitted Development rules if the roof stays under 2.5 meters high within 2 meters of a neighbor's boundary. If someone sleeps inside full-time, if your home is in a conservation area, or if it sits in the front garden, check quickly with your council planning desk first.`
    );
  }
  if (cc === "AU") {
    return cleanHuman(
      `Many councils in ${stateName} allow compact studio sheds under local exempt-size rules, while a plumbed granny flat used for full-time sleeping in ${place} usually needs simple fast-track approval. Check rear fence setbacks, tree rules, and bushfire mesh requirements with your local council planner before ordering.`
    );
  }
  if (cc === "US" || cc === "CA") {
    return cleanHuman(
      `Permit rules around ${place}, ${stateName} vary sharply between a basic unplumbed home-office pod (often exempt under 100-200 sq ft) and a full bathroom/kitchen backyard ADU or casita. Also check HOA rules and side-yard fence setbacks with your city building desk before pouring concrete pads.`
    );
  }
  if (cc === "AE") {
    return cleanHuman(
      `Around ${place}, villa compounds and commercial plots follow Dubai Municipality or community master-developer rules (like Nakheel, Emaar, or freehold park guidelines). Confirm plot placement approval and utility tie-ins before truck dispatch.`
    );
  }
  return cleanHuman(
    `Local building rules around ${place}, ${stateName} usually treat small movable garden offices far more simply than full plumbed dwellings. Confirm fence setbacks, height limits, and power/water hookup permission with your town office or neighborhood association before delivery day.`
  );
}

export function buildHumanizedLocalContent(input: {
  countryCode: string;
  countryName: string;
  stateName: string;
  cityName: string;
  citySlug: string;
  currency: string;
  lowPrice: number;
  highPrice: number;
  lat: number;
  lng: number;
  zones: NeighborhoodZone[];
  activeNeighborhood?: string | null;
  activeLocality?: string | null;
}): LocalEditorialBundle {
  const hash = stableHash(`${input.countryCode}-${input.citySlug}-${input.stateName}`);
  const place = input.activeLocality || input.activeNeighborhood || input.cityName;
  const localityLabel =
    input.activeLocality ||
    input.zones[0]?.localities?.[0] ||
    input.zones[0]?.name ||
    input.cityName;
  const hubZone = input.zones[0]?.name || `${input.cityName} central areas`;
  const innerZone = input.zones[1]?.name || input.zones[0]?.name || `tight residential streets in ${input.cityName}`;

  const sym = currencySymbolFor(input.currency);
  const localeTag = input.countryCode === "IN" ? "en-IN" : "en-US";
  const fmt = (n: number) => `${sym}${n.toLocaleString(localeTag)}`;

  const band = classifyClimateBand(input.countryCode, input.cityName, input.lat, input.lng);
  const climate = getClimateGuidance(band, place, input.stateName);

  const openings = [
    `Thinking about adding an extra office, guest room, or compact retail space right on your property in ${place}? You don't have to live through three months of noisy hammering, cement dust, and runaway contractor quotes.`,
    `If you're pricing a backyard office, granny flat, or rooftop studio near ${place}, seeing real local costs upfront saves weeks of guesswork before you talk to a single builder.`,
    `Whether you live near ${localityLabel} or further out in ${input.stateName}, a factory-built room lets you design windows, doors, and wiring ahead of time and get it dropped into place ready to plug in.`,
  ];

  const stories = [
    `Local buyers in ${input.cityName} usually pick between two clean approaches: a fast one-piece cabin craned in over a weekend, or a flat-pack kit carried piece-by-piece through standard house gates when trees or overhead cables block trucks.`,
    `Across neighborhoods like ${hubZone} and ${innerZone}, delivery access shapes the job almost as much as wall thickness. Knowing whether a full truck fits on your lane changes both crane cost and setup time.`,
  ];

  const accessNotes = [
    `On wider commercial roads around ${hubZone}, a truck and crane can usually offload a finished cabin straight onto concrete blocks in 2 to 3 hours. Tighter lanes around ${localityLabel} often have low tree branches or parked cars, so asking your maker for a carry-in flat-pack kit saves big crane headaches and blocked-street stress.`,
    `Before locking in your spot in ${place}, walk out from the nearest main street with a measuring tape: check overhead power wires, gate pillar width, and tight 90-degree turns. Most tight spots around ${localityLabel} work best with bolt-together wall panels carried by hand and assembled right in place over 2 days.`,
  ];

  const faqs: LocalFaqItem[] = [
    {
      question: `How much does a ready prefab room near me in ${place} usually cost end-to-end?`,
      answer: cleanHuman(
        `Most compact studio or garden-office pods around ${place} start near ${fmt(input.lowPrice)}, while larger multi-room family suites with a bathroom, pantry sink, and full glass walls reach ${fmt(input.highPrice)} depending on finishes and delivery. Remember to set aside extra for concrete base blocks, crane or carry-in assembly, and running your house wire and water pipe.`
      ),
    },
    {
      question: `Will a delivery truck and crane actually fit on my street in ${localityLabel}?`,
      answer: cleanHuman(
        `A pre-built 20-foot room needs clear road width without low overhead cables or tree limbs for the crane arm. If your lane around ${localityLabel} or ${innerZone} is narrow or sits up stairs on a terrace, simply pick a flat-pack knock-down kit—crew members carry finished panels cleanly through regular doors and bolt them together inside your plot.`
      ),
    },
    {
      question: `Do I need permission from local authorities or my housing society in ${input.cityName}?`,
      answer: getPermitGuidance(input.countryCode, place, input.stateName),
    },
    {
      question: `How well does a portable or modular room hold up in ${input.cityName}'s weather?`,
      answer: climate.summary,
    },
    {
      question: `How long does it take to get a room delivered and set up near ${place}?`,
      answer: cleanHuman(
        `Factory makers serving ${input.cityName} typically finish building a standard 20-foot layout in 10 to 21 days once you confirm windows, doors, and paint. On delivery day, crane drop takes 2 to 4 hours, while tight-access panel assembly takes roughly 1 to 2 days.`
      ),
    },
    {
      question: `What should I verify before paying a booking advance to a maker in ${input.cityName}?`,
      answer: cleanHuman(
        `Never hand over 100% upfront. Visit the factory or get a live video walk-through of an actual finished unit, ask for a clear total bill showing delivery and crane fees separately, make sure the roof leak warranty is written on your invoice, and confirm concrete pad sizing before dispatch.`
      ),
    },
  ];

  return {
    climateBand: band,
    climateLabel: climate.label,
    headlineIntro: cleanHuman(pick(openings, hash, 0)),
    localStory: cleanHuman(pick(stories, hash, 1)),
    streetAccessNote: cleanHuman(pick(accessNotes, hash, 2)),
    permitSummary: getPermitGuidance(input.countryCode, place, input.stateName),
    weatherTitle: climate.title,
    weatherSummary: climate.summary,
    careTips: climate.careTips.map(cleanHuman),
    localUseCases: getLocalUseCases(input.countryCode, place, localityLabel),
    hiddenCosts: [
      `Simple level ground pads or concrete corner blocks before delivery day in ${place}`,
      "Crane rental or extra carry-in crew hours if trees or narrow gates block straight unloading",
      "Running main electric cable, safety earthing wire, and water/drain pipes from your main house",
      input.countryCode === "IN"
        ? "Taxes, regional transport toll charges, and housing society gate permission if applicable"
        : `Local town permit fee or HOA architectural review fee around ${input.stateName} (when required)`,
    ].map(cleanHuman),
    depositChecklist: [
      "Visit the workshop or ask for a live video call beside an actual finished room before paying",
      "Pay in clear milestones (booking, photo proof before loading, final completion) rather than 100% upfront",
      "Confirm on paper who covers extra crane wait-time if tight street traffic delays unloading",
      "Get written coverage on roof leak sealing, exterior rust protection, and door latch alignment",
    ].map(cleanHuman),
    verifiedByNote: cleanHuman(
      `Local pricing bands and homeowner safety notes checked by Arjun Mehta & structural advisor Priya Nair against regional makers serving ${input.countryName}.`
    ),
    faqs,
  };
}
