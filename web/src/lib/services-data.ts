import type { FaqItem, PartnerShop, QuickService, ScanPreset } from "./types";

export const PARTNER_SHOPS: PartnerShop[] = [
  {
    id: "f9-auto",
    name: "F-9 Auto Hub",
    distance: "0.8 km",
    address: "F-9 Markaz, Islamabad",
    mapsQuery: "F-9 Auto Hub, F-9 Markaz, Islamabad",
    rating: "4.9",
    specialty: "Bodywork, Denting & Quick Service",
    estimateNote: "PKR 3,000 – 18,000",
    coordinates: { lat: 33.7006, lng: 73.0168 },
  },
  {
    id: "blue-area",
    name: "Blue Area Garage",
    distance: "1.4 km",
    address: "Jinnah Avenue, Blue Area, Islamabad",
    mapsQuery: "Blue Area Garage, Jinnah Avenue, Islamabad",
    rating: "4.8",
    specialty: "Brakes, Tires & Suspension",
    estimateNote: "PKR 4,000 – 25,000",
    coordinates: { lat: 33.7195, lng: 73.0696 },
  },
  {
    id: "g8-service",
    name: "G-8 Service Center",
    distance: "1.9 km",
    address: "G-8 Markaz, Islamabad",
    mapsQuery: "G-8 Service Center, G-8 Markaz, Islamabad",
    rating: "4.7",
    specialty: "Electrical, Battery & Glass",
    estimateNote: "PKR 2,500 – 20,000",
    coordinates: { lat: 33.6891, lng: 73.0545 },
  },
  {
    id: "i9-motor",
    name: "I-9 Motor Works",
    distance: "2.5 km",
    address: "Industrial Area I-9/3, Islamabad",
    mapsQuery: "I-9 Motor Works, Industrial Area I-9/3, Islamabad",
    rating: "4.8",
    specialty: "Full Paint, AC & Collision",
    estimateNote: "PKR 6,000 – 50,000",
    coordinates: { lat: 33.6432, lng: 73.0626 },
  },
];

export const QUICK_SERVICES: QuickService[] = [
  {
    id: "engine-oil",
    title: "Engine & Oil",
    subtitle: "Full synthetic oil, filter & fluid top-off",
    shopLabel: "F-9 Auto Hub • 0.8 km",
    mapsQuery: "F-9 Auto Hub, F-9 Markaz, Islamabad",
    accent: "red",
  },
  {
    id: "brakes-tires",
    title: "Brakes & Tires",
    subtitle: "Pad replacement, rotor check & balancing",
    shopLabel: "Blue Area Garage • 1.4 km",
    mapsQuery: "Blue Area Garage, Jinnah Avenue, Islamabad",
    accent: "neutral",
  },
  {
    id: "battery-electrical",
    title: "Battery & Electrical",
    subtitle: "Battery test, alternator & starter check",
    shopLabel: "G-8 Service Center • 1.9 km",
    mapsQuery: "G-8 Service Center, G-8 Markaz, Islamabad",
    accent: "neutral",
  },
  {
    id: "ac-diagnostics",
    title: "AC & Diagnostics",
    subtitle: "OBD-II fault scan & refrigerant recharge",
    shopLabel: "I-9 Motor Works • 2.5 km",
    mapsQuery: "I-9 Motor Works, Industrial Area I-9/3, Islamabad",
    accent: "red",
  },
];

export const SOS_ISSUES = [
  "Flat Tire",
  "Dead Battery / Jumpstart",
  "Engine Overheat / Breakdown",
  "Tow Truck Needed",
] as const;

export const SCAN_PRESETS: ScanPreset[] = [
  {
    part: "Front Bumper Dent",
    severity: "Moderate Severity",
    desc: "Photograph the bumper corner at eye level in even light so dents are easy to see.",
    cost: "PKR 8,000 – 20,000",
    time: "~90 mins",
    shop: "F-9 Auto Hub • 0.8 km",
  },
  {
    part: "Side Door Scratch",
    severity: "Minor Severity",
    desc: "Hold the phone 1–1.5 meters from the door panel to capture clear-coat scuffs and panel alignment.",
    cost: "PKR 2,000 – 6,000",
    time: "~60 mins",
    shop: "Blue Area Garage • 1.4 km",
  },
  {
    part: "Headlight / Glass Crack",
    severity: "High Priority",
    desc: "Avoid harsh reflections by angling slightly to the side so cracks and broken trim are sharp.",
    cost: "PKR 10,000 – 25,000",
    time: "~75 mins",
    shop: "G-8 Service Center • 1.9 km",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    question: "What does the damage scan show?",
    answer:
      "Take or choose clear photos of the vehicle. The report lists likely damage and an estimated repair range in PKR. Ask a mechanic to confirm the damage and final cost.",
  },
  {
    id: "faq-2",
    question: "How do I share an inspection report with a customer?",
    answer:
      "Open the report and tap Share to copy its link. Anyone with the link can view the report without signing in.",
  },
  {
    id: "faq-3",
    question: "What happens when I use Emergency SOS?",
    answer:
      "Choose the problem and open the service area in Maps. Contact a workshop to confirm availability and arrival time.",
  },
  {
    id: "faq-4",
    question: "Are repair estimates final mechanic quotes?",
    answer:
      "No. The PKR range is an estimate. Ask a workshop to inspect the vehicle and confirm the final price.",
  },
];

export function formatPkrRange(min?: number | null, max?: number | null): string {
  const safeMin = typeof min === "number" ? min : 0;
  const safeMax = typeof max === "number" ? max : 0;
  return `PKR ${safeMin.toLocaleString("en-PK")} – ${safeMax.toLocaleString("en-PK")}`;
}

export function openGoogleMapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
