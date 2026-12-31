export type Lang = "mr" | "hi" | "en";
export type UserRole = "farmer" | "fpo" | "buyer";

export type VerdictStatus =
  | "banned"
  | "restricted"
  | "registered"
  | "not_approved"
  | "unknown";

export type VerdictReason =
  | null
  | "not_in_registry"
  | "ban_unchecked"
  | "ban_list_incomplete"
  | "crop_not_covered"
  | "pest_unsure"
  | "pest_not_listed" | "no_row";

export type HarvestReason =
  | null
  | "unknown_wait"
  | "not_registered"
  | "since_banned"
  | "label_changed"
  | "recheck_unavailable";

export type LotBadge =
  | "flagged"
  | "cannot_verify"
  | "no_sprays"
  | "waiting"
  | "clear";

export interface ApiEnvelope<T> {
  ok: true;
  data: T;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code:
      | "VALIDATION"
      | "UNAUTHENTICATED"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "CONFLICT"
      | "RATE_LIMITED"
      | "TOO_LARGE"
      | "SPEECH_UNAVAILABLE"
      | "UPSTREAM_TIMEOUT"
      | "INTERNAL"
      | "OFFLINE"
      | "NETWORK";
    message: string;
  };
}

export interface Me {
  id: string;
  role: UserRole;
  lang: Lang;
  district: string | null;
  email: string | null;
  created_at: string;
}

export interface SeasonSummary {
  id: string;
  crop: string;
  started_on: string;
  closed_on?: string | null;
}

export interface FieldItem {
  id: string;
  name: string;
  area_acres: number;
  season: SeasonSummary | null;
  harvest?: HarvestResult | null;
  spray_count?: number;
}

export interface HarvestWindow {
  spray_id: string;
  ingredient: string | null;
  formulation?: string | null;
  sprayed_on: string;
  wait_days: number | null;
  ends_on: string | null;
}

export interface HarvestResult {
  status: "no_sprays" | "unknown" | "dated";
  ready_after: string | null;
  reason: HarvestReason;
  windows: HarvestWindow[];
}

export interface SprayLogEntry {
  id: string;
  sprayed_on: string;
  corrected_at: string | null;
  verdict_id: string;
  ingredient: string | null;
  formulation: string | null;
  pest?: string | null;
  status: VerdictStatus;
  wait_days: number | null;
}

export interface SprayLogResponse {
  entries: SprayLogEntry[];
  harvest: HarvestResult;
}

export interface VerdictDose {
  text?: string;
  ai_g_per_ha?: number | null;
  product_per_acre_approx?: number | null;
  unit?: string | null;
}

export interface VerdictBan {
  ref: string | null;
  effective_on: string | null;
  note: string;
  page?: number;
}

export interface RegistryOptions {
  ingredient: string | null;
  pests: string[];
  formulations: string[];
}

export interface VerdictSource {
  list: string;
  as_on: string;
  page: number | null;
  row: number | null;
}

export interface AlertItem {
  kind: string;
  source: string;
  district: string;
  crop: string | null;
  pest: string | null;
  body: string;
  url: string | null;
  issued_on: string;
  valid_to: string | null;
  is_sample: boolean;
  /** Date of a logged spray within three days of this rain warning. */
  after_spray?: string | null;
}

export interface NoticeItem {
  kind: string;
  spray_id: string;
  created_at: string;
  field_id?: string;
  field_name?: string;
  product?: string;
  sprayed_on?: string;
}

export interface HelpContact {
  name: string;
  phone: string;
  source_url: string;
}

export interface Verdict {
  id?: string | null;
  status: VerdictStatus;
  reason: VerdictReason;
  crop: string;
  pest: string | null;
  ingredient: string | null;
  formulation: string | null;
  dose: VerdictDose | null;
  wait_days: number | null;
  ban: VerdictBan | null;
  source: VerdictSource | null;
  alerts?: AlertItem[];
  is_sample?: boolean;
}

export interface AskChoice {
  id: string;
  label: string;
}

export interface AskQuestionResponse {
  type: "question";
  session_id: string | null;
  ask: "confirm" | "pest" | "formulation" | "product" | "packet_photo";
  crop?: string;
  notice?: string;
  prompt: string;
  choices: AskChoice[];
  speech?: { audio_key: string | null };
}

export interface AskVerdictResponse {
  type: "verdict";
  verdict: Verdict;
  spoken_text: string;
  speech?: { audio_key: string | null };
}

export interface AskNeedsHumanResponse {
  type: "needs_human";
  reason: VerdictReason;
  heard: string;
  verdict_id: string;
  contacts: HelpContact[];
  spoken_text: string;
  speech?: { audio_key: string | null };
}

export type AskResponse =
  | AskQuestionResponse
  | AskVerdictResponse
  | AskNeedsHumanResponse;

export interface LotDeclarationEntry {
  id: string;
  sprayed_on: string;
  ingredient: string | null;
  formulation: string | null;
  status: VerdictStatus;
  wait_days: number | null;
  source_as_on?: string | null;
  page?: number | null;
  row_no?: number | null;
}

export interface LotDeclaration {
  crop: string;
  season_started_on: string;
  generated_at: string;
  coverage_note: string;
  entries: LotDeclarationEntry[];
  harvest: HarvestResult;
  field_name?: string;
  code?: string;
}

export interface LotShare {
  org_id: string;
  org_name: string;
  granted_at: string;
  revoked_at: string | null;
}

export interface PacketCandidate {
  ingredient: string;
  formulation: string | null;
}

export interface PacketResult {
  candidates: PacketCandidate[];
  problem?: "unavailable" | "unreadable" | "blurry" | "no_match" | null;
}

export interface GuidanceItem {
  name: string;
  qty_total: number;
  unit: string;
  source_name: string;
  page: string;
  url: string;
}

export interface LotItem {
  id: string;
  code?: string;
  season_id: string;
  field_name?: string;
  quantity_kg: number;
  declaration: LotDeclaration;
  created_at: string;
  shares?: LotShare[];
}

export interface Membership {
  org_id: string;
  name: string;
  kind: string;
}

export interface OrgMe {
  id: string;
  name: string;
  kind: "fpo" | "buyer";
  plan: string;
  join_code: string;
}

export interface OrgSummary {
  lots: number;
  ready_this_week: number;
  flagged: number;
  cannot_verify: number;
}

export interface OrgLotItem {
  id: string;
  code?: string;
  farmer_label: string;
  district: string;
  crop: string;
  quantity_kg: number;
  badge: LotBadge;
  harvest: HarvestResult;
  changed_since_shared: boolean;
  granted_at: string;
}

export interface OrgLotDetail extends OrgLotItem {
  declaration: LotDeclaration;
  live: LotDeclaration;
}

export interface OrgMember {
  label: string;
  district: string | null;
  joined_at: string;
}

export interface LeafResult {
  state: "candidates" | "not_sure";
  items: { crop: string; condition: string; score: number }[];
}
