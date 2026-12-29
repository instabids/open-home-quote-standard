import type { FiveModulePack } from "../index.d.ts";

export type CrmAdapterId =
  | "jobber"
  | "housecall_pro"
  | "servicetitan"
  | "buildertrend"
  | "contractor_foreman"
  | "roofr"
  | "quickbooks";

export type ScopeStatus = "included" | "excluded" | "optional";
export type Locale = "en" | "es";

export interface CrmAdapterSummary {
  id: CrmAdapterId;
  display_name: string;
  format_kind: string;
  columns: string[];
}

export interface CrmAdapterSpec extends CrmAdapterSummary {
  column_map: Record<string, string>;
  interoperability_notice: string;
}

export interface AdapterOptions {
  locale?: Locale;
  includeExclusions?: boolean;
  statusOverrides?: Record<string, ScopeStatus>;
}

export interface WebhookOptions extends AdapterOptions {
  variantId?: string;
  overlayId?: string;
  projectRef?: string;
}

export interface NormalizedScopeLine {
  pack_id: string;
  item_id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  kind: string;
  scope_status: ScopeStatus;
  unit: string;
  quantity: number | null;
  unit_cost: number | null;
  unit_price: number | null;
  taxable: boolean | null;
}

export interface CrmExportJson {
  schema_version: "1.0";
  standard: "OHQS";
  adapter: CrmAdapterId;
  display_name: string;
  pack_id: string;
  pack_version: number;
  locale: Locale;
  pricing_policy: "contractor_supplied_only_zero_invented_prices";
  license: "MIT AND CC-BY-4.0";
  interoperability_notice: string;
  columns: string[];
  rows: Array<Record<string, string | number | boolean | null>>;
}

export interface ImportedCrmLine {
  pack_id: string | null;
  item_id: string | null;
  code: string | null;
  name: string;
  description: string;
  category: string | null;
  unit: string;
  quantity: number | null;
  unit_cost: number | null;
  unit_price: number | null;
  scope_status: ScopeStatus;
}

export interface ImportedCrmScope {
  schema_version: "1.0";
  standard: "OHQS";
  source_adapter: CrmAdapterId;
  display_name: string;
  pii_included: false;
  line_items: ImportedCrmLine[];
}

export const INTEROP_NOTICE: string;
export function listCrmAdapters(): CrmAdapterSummary[];
export function getCrmAdapter(target: CrmAdapterId): CrmAdapterSpec;
export function buildNormalizedScopeLines(packOrId: string | FiveModulePack, options?: AdapterOptions): NormalizedScopeLine[];
export function exportToCrmJson(packOrId: string | FiveModulePack, target: CrmAdapterId, options?: AdapterOptions): CrmExportJson;
export function exportToCrmCsv(packOrId: string | FiveModulePack, target: CrmAdapterId, options?: AdapterOptions): string;
export function buildWebhookPayload(packOrId: string | FiveModulePack, options?: WebhookOptions): Record<string, unknown>;
export function importFromCrmCsv(target: CrmAdapterId, csvText: string): ImportedCrmScope;
