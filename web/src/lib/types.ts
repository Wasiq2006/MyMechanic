export type DamageType =
  | "dent"
  | "scratch"
  | "crack"
  | "broken_part"
  | "other";

export type Severity = "minor" | "moderate" | "severe";

export type InspectionStatus = "draft" | "analyzing" | "complete" | "failed";

export type PhotoKind = "pickup" | "return";

export interface DamageItem {
  type: DamageType;
  location: string;
  severity: Severity;
  cost_min: number;
  cost_max: number;
  bbox: number[] | null;
  confidence: number;
  source_url?: string | null;
}

export interface AnalyzeResponse {
  damages: DamageItem[];
  total_cost_min: number;
  total_cost_max: number;
  summary: string;
}

export interface InspectionRecord {
  id: string;
  created_at: string;
  vehicle_label: string;
  status: InspectionStatus;
  report_token: string;
  summary: string | null;
  total_cost_min: number | null;
  total_cost_max: number | null;
}

export interface InspectionPhotoRecord {
  id: string;
  inspection_id: string;
  kind: PhotoKind;
  storage_path: string;
  public_url: string | null;
  created_at: string;
}

export interface DamageRecord extends DamageItem {
  id: string;
  inspection_id: string;
  photo_id: string | null;
  is_new: boolean | null;
  created_at: string;
}

export interface PartnerShop {
  id: string;
  name: string;
  distance: string;
  address: string;
  mapsQuery: string;
  rating: string;
  specialty: string;
  estimateNote: string;
  coordinates: { lat: number; lng: number };
}

export interface QuickService {
  id: string;
  title: string;
  subtitle: string;
  shopLabel: string;
  mapsQuery: string;
  accent: "red" | "neutral";
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ScanPreset {
  part: string;
  severity: string;
  desc: string;
  cost: string;
  time: string;
  shop: string;
}
