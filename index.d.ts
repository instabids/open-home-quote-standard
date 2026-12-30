export type Bilingual = {en: string, es: string};
export type Answer =
  | {type: "choice", unsure_ok: true, options: Bilingual[]}
  | {type: "yes_no" | "text" | "measurement", unsure_ok: true};
export interface Question {
  id: string;
  order: number;
  priority: "changes_scope" | "helps_compare" | "nice_to_know";
  label: Bilingual;
  ask: Bilingual;
  answer: Answer;
  when?: {question: string, any_of: string[]};
}
export type ComplexityTier = "light" | "standard" | "heavy";
export type PermitRelevance = "none" | "conditional" | "typical";
export interface FormSummary {
  pack_id: string;
  pack_version: number;
  job_mode: "maintenance" | "repair" | "replacement" | "installation" | "renovation";
  complexity_tier?: ComplexityTier;
  permit_relevance?: PermitRelevance;
  trade: {public_slug: string};
  reviewed_on: string;
}
export interface Form extends FormSummary {
  license: "CC-BY-4.0";
  schema_version: "1.0";
  questions: Question[];
}
export interface CityOverlaySummary {
  overlay_id: string;
  city: string;
  state: string;
  county: string;
  trade_slug: string;
  pack_ids: string[];
  local_building_department: string;
  checked_on: string;
}
export interface CityOverlay extends CityOverlaySummary {
  ordinance_or_packet: string;
  permit_required_summary: Bilingual;
  submittal_checklist: string[];
  technical_rules: string[];
  prohibited_areas: string[];
  verbatim_quotes: Array<{source_id: string, quote: string}>;
  source_urls: string[];
  capture_sha256s: Record<string, string>;
  public_disclaimer: string;
  license: "CC-BY-4.0";
}
export interface FiveModulePackSummary {
  pack_id: string;
  pack_version: number;
  blueprint_version: string;
  job_mode: "maintenance" | "repair" | "replacement" | "installation" | "renovation";
  complexity_tier?: ComplexityTier;
  permit_relevance?: PermitRelevance;
  trade: {public_slug: string};
  reviewed_on: string;
  variants_count: number;
  photos_count: number;
  site_measurements_count: number;
  scope_items_count: number;
  questions_count: number;
  exclusions_count: number;
}
export interface FiveModulePack {
  schema_version: "1.0";
  pack_id: string;
  pack_version: number;
  blueprint_version: string;
  job_mode: "maintenance" | "repair" | "replacement" | "installation" | "renovation";
  complexity_tier?: ComplexityTier;
  permit_relevance?: PermitRelevance;
  trade: {public_slug: string};
  reviewed_on: string;
  license: "CC-BY-4.0";
  material_system_variants: Array<Record<string, unknown>>;
  media_guidance: Record<string, unknown>;
  photos: Array<Record<string, unknown>>;
  site_measurements: Array<Record<string, unknown>>;
  scope_items: Array<Record<string, unknown>>;
  questions: Question[];
  exclusions: Array<Record<string, unknown>>;
  sources: Array<{id: string, title: string, publisher: string, url: string, checked_on: string}>;
}
export function getForm(packId: string): Form;
export function listForms(): FormSummary[];
export function getSchema(kind?: "form" | "pack" | "crm_webhook"): Record<string, unknown>;
export function visibleQuestions(packId: string, answers?: Record<string, string | null>): Question[];
export function listCityOverlays(): CityOverlaySummary[];
export function getCityOverlay(overlayId: string): CityOverlay;
export function listFiveModulePacks(): FiveModulePackSummary[];
export function getFiveModulePack(packId: string): FiveModulePack;
