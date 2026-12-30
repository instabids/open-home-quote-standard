"use strict";

const { getFiveModulePack, getCityOverlay } = require("../index.cjs");

const VALID_STATUSES = new Set(["included", "excluded", "optional"]);
const VALID_LOCALES = new Set(["en", "es"]);

const INTEROP_NOTICE =
  "Third-party product names (Jobber, Housecall Pro, ServiceTitan, Buildertrend, Contractor Foreman, Roofr, QuickBooks, Zapier, Make, n8n) " +
  "are trademarks of their respective owners and are referenced solely to document open CSV/JSON column mappings for U.S. " +
  "residential project scope interoperability. InstaBids Labs, Inc. is not affiliated with, endorsed by, or sponsored by any listed vendor.";

const ADAPTER_SPECS = Object.freeze({
  jobber: Object.freeze({
    id: "jobber",
    display_name: "Jobber",
    format_kind: "products_services_and_quote_lines",
    columns: Object.freeze([
      "Name",
      "Description",
      "Category",
      "Item Type",
      "Unit Cost",
      "Unit Price",
      "Taxable",
      "OHQS Pack ID",
      "OHQS Item ID",
      "OHQS Scope Status",
    ]),
    column_map: Object.freeze({
      name: "Name",
      description: "Description",
      category: "Category",
      item_type: "Item Type",
      unit_cost: "Unit Cost",
      unit_price: "Unit Price",
      taxable: "Taxable",
      pack_id: "OHQS Pack ID",
      item_id: "OHQS Item ID",
      scope_status: "OHQS Scope Status",
    }),
  }),
  housecall_pro: Object.freeze({
    id: "housecall_pro",
    display_name: "Housecall Pro",
    format_kind: "pricebook_and_estimate_lines",
    columns: Object.freeze([
      "item_name",
      "description",
      "category",
      "item_type",
      "unit_of_measure",
      "unit_cost",
      "unit_price",
      "taxable",
      "ohqs_pack_id",
      "ohqs_item_id",
      "ohqs_scope_status",
    ]),
    column_map: Object.freeze({
      name: "item_name",
      description: "description",
      category: "category",
      item_type: "item_type",
      unit: "unit_of_measure",
      unit_cost: "unit_cost",
      unit_price: "unit_price",
      taxable: "taxable",
      pack_id: "ohqs_pack_id",
      item_id: "ohqs_item_id",
      scope_status: "ohqs_scope_status",
    }),
  }),
  servicetitan: Object.freeze({
    id: "servicetitan",
    display_name: "ServiceTitan",
    format_kind: "pricebook_services_and_estimate_items",
    columns: Object.freeze([
      "Code",
      "Name",
      "Description",
      "Category",
      "Type",
      "Price",
      "MemberPrice",
      "AddOnPrice",
      "Taxable",
      "OHQS_PackId",
      "OHQS_ItemId",
      "OHQS_ScopeStatus",
    ]),
    column_map: Object.freeze({
      code: "Code",
      name: "Name",
      description: "Description",
      category: "Category",
      item_type: "Type",
      unit_price: "Price",
      member_price: "MemberPrice",
      addon_price: "AddOnPrice",
      taxable: "Taxable",
      pack_id: "OHQS_PackId",
      item_id: "OHQS_ItemId",
      scope_status: "OHQS_ScopeStatus",
    }),
  }),
  buildertrend: Object.freeze({
    id: "buildertrend",
    display_name: "Buildertrend",
    format_kind: "cost_catalog_and_estimate_lines",
    columns: Object.freeze([
      "Cost Code",
      "Title",
      "Description",
      "Unit Type",
      "Quantity",
      "Unit Cost",
      "Markup",
      "Owner Price",
      "OHQS Pack ID",
      "OHQS Item ID",
      "OHQS Scope Status",
    ]),
    column_map: Object.freeze({
      code: "Cost Code",
      name: "Title",
      description: "Description",
      unit: "Unit Type",
      quantity: "Quantity",
      unit_cost: "Unit Cost",
      markup: "Markup",
      unit_price: "Owner Price",
      pack_id: "OHQS Pack ID",
      item_id: "OHQS Item ID",
      scope_status: "OHQS Scope Status",
    }),
  }),
  contractor_foreman: Object.freeze({
    id: "contractor_foreman",
    display_name: "Contractor Foreman",
    format_kind: "cost_items_and_estimate_lines",
    columns: Object.freeze([
      "Item Code",
      "Item Name",
      "Description",
      "Category",
      "Unit",
      "Quantity",
      "Unit Cost",
      "Unit Price",
      "OHQS Pack ID",
      "OHQS Item ID",
      "OHQS Scope Status",
    ]),
    column_map: Object.freeze({
      code: "Item Code",
      name: "Item Name",
      description: "Description",
      category: "Category",
      unit: "Unit",
      quantity: "Quantity",
      unit_cost: "Unit Cost",
      unit_price: "Unit Price",
      pack_id: "OHQS Pack ID",
      item_id: "OHQS Item ID",
      scope_status: "OHQS Scope Status",
    }),
  }),
  roofr: Object.freeze({
    id: "roofr",
    display_name: "Roofr",
    format_kind: "proposal_and_catalog_lines",
    columns: Object.freeze([
      "Item Name",
      "Description",
      "Section",
      "Unit",
      "Quantity",
      "Unit Price",
      "Scope Status",
      "OHQS Pack ID",
      "OHQS Item ID",
    ]),
    column_map: Object.freeze({
      name: "Item Name",
      description: "Description",
      category: "Section",
      unit: "Unit",
      quantity: "Quantity",
      unit_price: "Unit Price",
      scope_status: "Scope Status",
      pack_id: "OHQS Pack ID",
      item_id: "OHQS Item ID",
    }),
  }),
  quickbooks: Object.freeze({
    id: "quickbooks",
    display_name: "QuickBooks",
    format_kind: "products_services_and_estimate_lines",
    columns: Object.freeze([
      "Product/Service Name",
      "Type",
      "Category",
      "Sales Description",
      "Sales Price/Rate",
      "Taxable",
      "SKU",
      "OHQS Pack ID",
      "OHQS Scope Status",
    ]),
    column_map: Object.freeze({
      name: "Product/Service Name",
      item_type: "Type",
      category: "Category",
      description: "Sales Description",
      unit_price: "Sales Price/Rate",
      taxable: "Taxable",
      item_id: "SKU",
      pack_id: "OHQS Pack ID",
      scope_status: "OHQS Scope Status",
    }),
  }),
});

function listCrmAdapters() {
  return Object.values(ADAPTER_SPECS).map(spec => ({
    id: spec.id,
    display_name: spec.display_name,
    format_kind: spec.format_kind,
    columns: [...spec.columns],
  }));
}

function getCrmAdapter(target) {
  if (typeof target !== "string" || !Object.hasOwn(ADAPTER_SPECS, target)) {
    throw new RangeError(`Unknown CRM adapter target: ${String(target)}`);
  }
  const spec = ADAPTER_SPECS[target];
  return {
    id: spec.id,
    display_name: spec.display_name,
    format_kind: spec.format_kind,
    columns: [...spec.columns],
    column_map: { ...spec.column_map },
    interoperability_notice: INTEROP_NOTICE,
  };
}

function humanizeId(id) {
  return String(id)
    .split(/[._-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function resolveStatus(rawImportance, itemId, statusOverrides) {
  if (statusOverrides && Object.hasOwn(statusOverrides, itemId)) {
    const override = statusOverrides[itemId];
    if (!VALID_STATUSES.has(override)) {
      throw new RangeError(`Invalid scope status override for ${itemId}: ${String(override)}`);
    }
    return override;
  }
  return rawImportance === "core" ? "included" : "optional";
}

function formatLineDescription(text, scopeStatus, locale) {
  if (scopeStatus === "excluded") {
    return locale === "es" ? `[EXCLUIDO] ${text}` : `[EXCLUDED] ${text}`;
  }
  if (scopeStatus === "optional") {
    return locale === "es" ? `[OPCIONAL] ${text}` : `[OPTIONAL] ${text}`;
  }
  return text;
}

function mapItemType(kind, target) {
  const isMaterial = kind === "material" || kind === "equipment";
  if (target === "quickbooks") return isMaterial ? "Non-Inventory" : "Service";
  if (target === "servicetitan") return isMaterial ? "Material" : "Service";
  if (target === "housecall_pro") return isMaterial ? "material" : "service";
  return isMaterial ? "Product" : "Service";
}

function resolvePackInput(packOrId) {
  if (typeof packOrId === "string") {
    return getFiveModulePack(packOrId);
  }
  if (packOrId && typeof packOrId === "object" && typeof packOrId.pack_id === "string" && Array.isArray(packOrId.scope_items)) {
    return structuredClone(packOrId);
  }
  throw new TypeError("Expected an OHQS five-module pack_id string or pack object with scope_items");
}

function buildNormalizedScopeLines(packOrId, options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    throw new TypeError("Expected options object");
  }
  const locale = options.locale ?? "en";
  if (!VALID_LOCALES.has(locale)) {
    throw new RangeError(`Unsupported locale: ${String(locale)}`);
  }
  const includeExclusions = options.includeExclusions ?? true;
  const statusOverrides = options.statusOverrides ?? {};
  const pack = resolvePackInput(packOrId);
  const tradeCategory = humanizeId(pack.trade?.public_slug || pack.pack_id.split(".")[0]);
  const lines = [];

  for (const item of pack.scope_items || []) {
    const scopeStatus = resolveStatus(item.importance, item.id, statusOverrides);
    const rawText = (item.public_text && item.public_text[locale]) || (item.public_text && item.public_text.en) || "";
    lines.push({
      pack_id: pack.pack_id,
      item_id: item.id,
      code: `${pack.pack_id}:${item.id}`,
      name: humanizeId(item.id),
      description: formatLineDescription(rawText, scopeStatus, locale),
      category: tradeCategory,
      kind: item.kind || "work",
      scope_status: scopeStatus,
      unit: "",
      quantity: null,
      unit_cost: null,
      unit_price: null,
      taxable: null,
    });
  }

  if (includeExclusions) {
    for (const excl of pack.exclusions || []) {
      const scopeStatus =
        statusOverrides && Object.hasOwn(statusOverrides, excl.id)
          ? resolveStatus("exclusion", excl.id, statusOverrides)
          : "excluded";
      const rawText = (excl.public_text && excl.public_text[locale]) || (excl.public_text && excl.public_text.en) || "";
      lines.push({
        pack_id: pack.pack_id,
        item_id: excl.id,
        code: `${pack.pack_id}:${excl.id}`,
        name: humanizeId(excl.id),
        description: formatLineDescription(rawText, scopeStatus, locale),
        category: tradeCategory,
        kind: "exclusion",
        scope_status: scopeStatus,
        unit: "",
        quantity: null,
        unit_cost: null,
        unit_price: null,
        taxable: null,
      });
    }
  }

  return lines;
}

function mapLineToTargetRow(line, target, csvMode) {
  const blank = csvMode ? "" : null;
  const itemType = mapItemType(line.kind, target);
  switch (target) {
    case "jobber":
      return {
        Name: line.name,
        Description: line.description,
        Category: line.category,
        "Item Type": itemType,
        "Unit Cost": blank,
        "Unit Price": blank,
        Taxable: blank,
        "OHQS Pack ID": line.pack_id,
        "OHQS Item ID": line.item_id,
        "OHQS Scope Status": line.scope_status,
      };
    case "housecall_pro":
      return {
        item_name: line.name,
        description: line.description,
        category: line.category,
        item_type: itemType,
        unit_of_measure: line.unit || "",
        unit_cost: blank,
        unit_price: blank,
        taxable: blank,
        ohqs_pack_id: line.pack_id,
        ohqs_item_id: line.item_id,
        ohqs_scope_status: line.scope_status,
      };
    case "servicetitan":
      return {
        Code: line.code,
        Name: line.name,
        Description: line.description,
        Category: line.category,
        Type: itemType,
        Price: blank,
        MemberPrice: blank,
        AddOnPrice: blank,
        Taxable: blank,
        OHQS_PackId: line.pack_id,
        OHQS_ItemId: line.item_id,
        OHQS_ScopeStatus: line.scope_status,
      };
    case "buildertrend":
      return {
        "Cost Code": line.code,
        Title: line.name,
        Description: line.description,
        "Unit Type": line.unit || "",
        Quantity: blank,
        "Unit Cost": blank,
        Markup: blank,
        "Owner Price": blank,
        "OHQS Pack ID": line.pack_id,
        "OHQS Item ID": line.item_id,
        "OHQS Scope Status": line.scope_status,
      };
    case "contractor_foreman":
      return {
        "Item Code": line.code,
        "Item Name": line.name,
        Description: line.description,
        Category: line.category,
        Unit: line.unit || "",
        Quantity: blank,
        "Unit Cost": blank,
        "Unit Price": blank,
        "OHQS Pack ID": line.pack_id,
        "OHQS Item ID": line.item_id,
        "OHQS Scope Status": line.scope_status,
      };
    case "roofr":
      return {
        "Item Name": line.name,
        Description: line.description,
        Section: line.category,
        Unit: line.unit || "",
        Quantity: blank,
        "Unit Price": blank,
        "Scope Status": line.scope_status,
        "OHQS Pack ID": line.pack_id,
        "OHQS Item ID": line.item_id,
      };
    case "quickbooks":
      return {
        "Product/Service Name": line.name,
        Type: itemType,
        Category: line.category,
        "Sales Description": line.description,
        "Sales Price/Rate": blank,
        Taxable: blank,
        SKU: line.item_id,
        "OHQS Pack ID": line.pack_id,
        "OHQS Scope Status": line.scope_status,
      };
    default:
      throw new RangeError(`Unknown CRM adapter target: ${String(target)}`);
  }
}

function exportToCrmJson(packOrId, target, options = {}) {
  const adapter = getCrmAdapter(target);
  const pack = resolvePackInput(packOrId);
  const locale = options.locale ?? "en";
  const lines = buildNormalizedScopeLines(pack, options);
  return {
    schema_version: "1.0",
    standard: "OHQS",
    adapter: adapter.id,
    display_name: adapter.display_name,
    pack_id: pack.pack_id,
    pack_version: pack.pack_version ?? 1,
    locale,
    pricing_policy: "contractor_supplied_only_zero_invented_prices",
    license: "MIT AND CC-BY-4.0",
    interoperability_notice: INTEROP_NOTICE,
    columns: adapter.columns,
    rows: lines.map(line => mapLineToTargetRow(line, target, false)),
  };
}

function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function exportToCrmCsv(packOrId, target, options = {}) {
  const adapter = getCrmAdapter(target);
  const lines = buildNormalizedScopeLines(packOrId, options);
  const header = adapter.columns.map(sanitizeCsvCell).join(",");
  const body = lines.map(line => {
    const row = mapLineToTargetRow(line, target, true);
    return adapter.columns.map(col => sanitizeCsvCell(row[col])).join(",");
  });
  return [header, ...body].join("\n") + "\n";
}

function buildWebhookPayload(packOrId, options = {}) {
  const pack = resolvePackInput(packOrId);
  const locale = options.locale ?? "en";
  if (!VALID_LOCALES.has(locale)) {
    throw new RangeError(`Unsupported locale: ${String(locale)}`);
  }
  const lines = buildNormalizedScopeLines(pack, options);
  let selectedVariant = null;
  if (options.variantId) {
    const found = (pack.material_system_variants || []).find(v => v.id === options.variantId);
    if (!found) throw new RangeError(`Unknown variantId for ${pack.pack_id}: ${options.variantId}`);
    selectedVariant = {
      id: found.id,
      label: (found.label && (found.label[locale] || found.label.en)) || humanizeId(found.id),
    };
  }
  let cityOverlay = null;
  if (options.overlayId) {
    const ov = getCityOverlay(options.overlayId);
    cityOverlay = {
      overlay_id: ov.overlay_id,
      city: ov.city,
      state: ov.state,
      local_building_department: ov.local_building_department,
      checked_on: ov.checked_on,
      permit_required_summary: ov.permit_required_summary[locale] || ov.permit_required_summary.en,
      source_urls: [...ov.source_urls],
      public_disclaimer: ov.public_disclaimer,
    };
  }
  const counts = { included: 0, excluded: 0, optional: 0 };
  for (const line of lines) counts[line.scope_status] += 1;

  return {
    event: "ohqs.scope.exported",
    schema_version: "1.0",
    standard: "OHQS",
    market_scope: "US",
    project_ref: typeof options.projectRef === "string" ? options.projectRef : null,
    pack_id: pack.pack_id,
    pack_version: pack.pack_version ?? 1,
    trade_slug: pack.trade?.public_slug || pack.pack_id.split(".")[0],
    job_mode: pack.job_mode,
    complexity_tier: pack.complexity_tier || null,
    permit_relevance: pack.permit_relevance || null,
    locale,
    selected_variant: selectedVariant,
    city_overlay: cityOverlay,
    pricing_policy: "contractor_supplied_only_zero_invented_prices",
    pii_included: false,
    summary: {
      total_line_items: lines.length,
      ...counts,
    },
    line_items: lines,
    attribution: {
      license: "CC-BY-4.0",
      code_license: "MIT",
      standard_url: "https://github.com/instabids/open-home-quote-standard",
    },
  };
}

function parseCsvRows(csvText) {
  if (typeof csvText !== "string") throw new TypeError("Expected CSV string");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      if (csvText[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(cell => cell.trim() !== ""));
}

function unneutralizeCell(value) {
  if (typeof value === "string" && value.startsWith("'") && /^[=+\-@\t\r]/.test(value.slice(1))) {
    return value.slice(1);
  }
  return value;
}

function parseOptionalNumber(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const cleaned = s.replace(/,/g, "");
  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function inferStatusFromDescription(description, rawStatus) {
  const norm = String(rawStatus ?? "").trim().toLowerCase();
  if (VALID_STATUSES.has(norm)) return norm;
  const desc = String(description ?? "").trim();
  if (/^\[(excluded|excluido)\]/i.test(desc)) return "excluded";
  if (/^\[(optional|opcional)\]/i.test(desc)) return "optional";
  return "included";
}

function importFromCrmCsv(target, csvText) {
  const adapter = getCrmAdapter(target);
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 1) {
    throw new RangeError("CSV input is empty");
  }
  const headers = matrix[0].map(h => h.trim());
  const cm = adapter.column_map;
  const colIndex = name => (name ? headers.indexOf(name) : -1);
  const nameIdx = colIndex(cm.name);
  const descIdx = colIndex(cm.description);
  if (nameIdx === -1 && descIdx === -1) {
    throw new RangeError(`CSV headers do not match ${adapter.display_name} adapter columns`);
  }

  const lineItems = [];
  for (let r = 1; r < matrix.length; r += 1) {
    const cells = matrix[r];
    const read = key => {
      const idx = colIndex(cm[key]);
      return idx >= 0 && idx < cells.length ? unneutralizeCell(cells[idx]) : "";
    };
    const name = read("name").trim();
    const description = read("description").trim();
    if (!name && !description) continue;
    const rawStatus = read("scope_status");
    const scopeStatus = inferStatusFromDescription(description, rawStatus);
    const packId = read("pack_id").trim() || null;
    const itemId = read("item_id").trim() || null;
    lineItems.push({
      pack_id: packId,
      item_id: itemId,
      code: read("code").trim() || (packId && itemId ? `${packId}:${itemId}` : null),
      name,
      description,
      category: read("category").trim() || null,
      unit: read("unit").trim() || "",
      quantity: parseOptionalNumber(read("quantity")),
      unit_cost: parseOptionalNumber(read("unit_cost")),
      unit_price: parseOptionalNumber(read("unit_price")),
      scope_status: scopeStatus,
    });
  }

  return {
    schema_version: "1.0",
    standard: "OHQS",
    source_adapter: adapter.id,
    display_name: adapter.display_name,
    pii_included: false,
    line_items: lineItems,
  };
}

module.exports = {
  INTEROP_NOTICE,
  listCrmAdapters,
  getCrmAdapter,
  buildNormalizedScopeLines,
  exportToCrmJson,
  exportToCrmCsv,
  buildWebhookPayload,
  importFromCrmCsv,
};
