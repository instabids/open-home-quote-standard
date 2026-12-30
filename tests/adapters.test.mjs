import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getSchema, listFiveModulePacks } from "../index.mjs";
import {
  INTEROP_NOTICE,
  listCrmAdapters,
  getCrmAdapter,
  buildNormalizedScopeLines,
  exportToCrmJson,
  exportToCrmCsv,
  buildWebhookPayload,
  importFromCrmCsv,
} from "../adapters/index.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CLI_PATH = join(REPO_ROOT, "bin", "ohqs-crm.mjs");

const ALL_TARGETS = [
  "jobber",
  "housecall_pro",
  "servicetitan",
  "buildertrend",
  "contractor_foreman",
  "roofr",
  "quickbooks",
];

test("adapter registry covers all 7 documented CRM targets with neutral interop notice", () => {
  const list = listCrmAdapters();
  assert.equal(list.length, 7);
  assert.deepEqual(list.map(a => a.id), ALL_TARGETS);
  assert.ok(INTEROP_NOTICE.includes("not affiliated with, endorsed by, or sponsored by"));
  for (const id of ALL_TARGETS) {
    const spec = getCrmAdapter(id);
    assert.equal(spec.id, id);
    assert.ok(spec.columns.length >= 9);
    assert.equal(spec.interoperability_notice, INTEROP_NOTICE);
    spec.columns.length = 0;
    assert.ok(getCrmAdapter(id).columns.length >= 9);
  }
  assert.throws(() => getCrmAdapter("unknown_crm"), RangeError);
});

test("normalized scope lines map core -> included, exclusions -> excluded, overrides -> optional, and zero invented prices", () => {
  const lines = buildNormalizedScopeLines("roof.replacement", {
    locale: "en",
    statusOverrides: { decking_inspection_and_repair_unit: "optional" },
  });
  assert.ok(lines.length > 5);
  assert.ok(lines.some(l => l.scope_status === "included"));
  assert.ok(lines.some(l => l.scope_status === "excluded" && l.description.startsWith("[EXCLUDED] ")));
  const opt = lines.find(l => l.item_id === "decking_inspection_and_repair_unit");
  assert.equal(opt.scope_status, "optional");
  assert.ok(opt.description.startsWith("[OPTIONAL] "));
  for (const line of lines) {
    assert.equal(line.unit_cost, null);
    assert.equal(line.unit_price, null);
    assert.equal(line.quantity, null);
    assert.equal(line.taxable, null);
    assert.ok(!/\$\d/.test(line.description), `Invented price found in ${line.item_id}`);
  }
  const esLines = buildNormalizedScopeLines("roof.replacement", { locale: "es" });
  assert.ok(esLines.some(l => l.scope_status === "excluded" && l.description.startsWith("[EXCLUIDO] ")));
  assert.throws(() => buildNormalizedScopeLines("roof.replacement", { locale: "fr" }), RangeError);
  assert.throws(
    () => buildNormalizedScopeLines("roof.replacement", { statusOverrides: { tear_off_and_disposal: "invalid" } }),
    RangeError
  );
});

test("all 7 CRM targets export clean JSON and RFC 4180 CSV and round-trip via importFromCrmCsv", () => {
  const priceKeys = new Set(["Unit Cost", "Unit Price", "Price", "MemberPrice", "AddOnPrice", "Owner Price", "Markup", "Sales Price/Rate", "unit_cost", "unit_price", "Taxable", "taxable", "Quantity"]);
  for (const target of ALL_TARGETS) {
    const expJson = exportToCrmJson("roof.replacement", target, { locale: "en" });
    assert.equal(expJson.adapter, target);
    assert.equal(expJson.pricing_policy, "contractor_supplied_only_zero_invented_prices");
    assert.ok(expJson.rows.length > 5);
    for (const row of expJson.rows) {
      for (const [k, v] of Object.entries(row)) {
        if (priceKeys.has(k)) assert.equal(v, null, `${target}.${k} must be null`);
      }
    }
    const csvText = exportToCrmCsv("roof.replacement", target, { locale: "en" });
    assert.ok(!/\$\d/.test(csvText), `Dollar figure leaked in ${target} CSV`);
    const imported = importFromCrmCsv(target, csvText);
    assert.equal(imported.source_adapter, target);
    assert.equal(imported.pii_included, false);
    assert.equal(imported.line_items.length, expJson.rows.length);
    assert.ok(imported.line_items.some(l => l.scope_status === "included"));
    assert.ok(imported.line_items.some(l => l.scope_status === "excluded"));
    for (const item of imported.line_items) {
      assert.equal(item.pack_id, "roof.replacement");
      assert.equal(item.unit_price, null);
      assert.equal(item.unit_cost, null);
    }
  }
});

test("webhook payload is US-scoped, PII-free, carries mandatory overlay disclaimer, and preserves formula-injection safety", () => {
  const payload = buildWebhookPayload("roof.replacement", {
    locale: "en",
    variantId: "architectural_asphalt_shingles",
    overlayId: "fl-lighthouse-point__roof",
    projectRef: "EST-2026-0099",
  });
  assert.equal(payload.event, "ohqs.scope.exported");
  assert.equal(payload.market_scope, "US");
  assert.equal(payload.pii_included, false);
  assert.equal(payload.project_ref, "EST-2026-0099");
  assert.equal(payload.selected_variant.id, "architectural_asphalt_shingles");
  assert.equal(payload.city_overlay.overlay_id, "fl-lighthouse-point__roof");
  assert.ok(payload.city_overlay.public_disclaimer.includes("not legal advice"));
  assert.equal(
    payload.summary.total_line_items,
    payload.summary.included + payload.summary.excluded + payload.summary.optional
  );

  // Formula-injection safety on custom pack object (=, +, -, @ triggers)
  const syntheticPack = {
    pack_id: "custom.repair",
    pack_version: 1,
    job_mode: "repair",
    trade: { public_slug: "custom" },
    scope_items: [
      { id: "eq_test", importance: "core", kind: "work", public_text: { en: '=SUM(A1:A2), "quoted"', es: "+cmd" } },
      { id: "plus_test", importance: "core", kind: "work", public_text: { en: "+1+1", es: "+1+1" } },
      { id: "minus_test", importance: "core", kind: "work", public_text: { en: "-2+3", es: "-2+3" } },
      { id: "at_test", importance: "core", kind: "work", public_text: { en: "@SUM(B1:B2)", es: "@SUM(B1:B2)" } },
    ],
    exclusions: [],
  };
  const csv = exportToCrmCsv(syntheticPack, "jobber", { locale: "en" });
  assert.ok(csv.includes('"\'=SUM(A1:A2), ""quoted"""'));
  assert.ok(csv.includes("'+1+1"));
  assert.ok(csv.includes("'-2+3"));
  assert.ok(csv.includes("'@SUM(B1:B2)"));
  const parsed = importFromCrmCsv("jobber", csv);
  assert.equal(parsed.line_items[0].description, '=SUM(A1:A2), "quoted"');
  assert.equal(parsed.line_items[1].description, "+1+1");
  assert.equal(parsed.line_items[2].description, "-2+3");
  assert.equal(parsed.line_items[3].description, "@SUM(B1:B2)");
});

test("full-catalog matrix: all 173 five-module packs x 7 CRMs x 2 locales round-trip cleanly with zero prices and valid crm_webhook schema", () => {
  const whSchema = getSchema("crm_webhook");
  assert.equal(whSchema.additionalProperties, false);
  const packs = listFiveModulePacks();
  assert.equal(packs.length, 173);
  let matrixCount = 0;
  for (const { pack_id } of packs) {
    const wh = buildWebhookPayload(pack_id, { locale: "en", projectRef: "REF-MATRIX" });
    assert.equal(wh.event, "ohqs.scope.exported");
    assert.equal(wh.market_scope, "US");
    assert.equal(wh.pii_included, false);
    assert.equal(wh.pricing_policy, "contractor_supplied_only_zero_invented_prices");
    assert.ok(wh.line_items.length > 0);
    for (const target of ALL_TARGETS) {
      for (const locale of ["en", "es"]) {
        const csvText = exportToCrmCsv(pack_id, target, { locale });
        assert.ok(!/\$\d/.test(csvText), `Dollar leaked in ${pack_id}/${target}/${locale}`);
        const imp = importFromCrmCsv(target, csvText);
        assert.equal(imp.line_items.length, wh.line_items.length);
        assert.equal(imp.line_items[0].pack_id, pack_id);
        assert.equal(imp.line_items[0].unit_price, null);
        matrixCount += 1;
      }
    }
  }
  assert.equal(matrixCount, 173 * 7 * 2);
});

test("ohqs-crm Node CLI list-adapters, export, webhook, and import end-to-end", () => {
  const listJson = JSON.parse(execFileSync(process.execPath, [CLI_PATH, "list-adapters"], { encoding: "utf8" }));
  assert.equal(listJson.length, 7);
  const csvOut = execFileSync(process.execPath, [CLI_PATH, "export", "--pack", "roof.replacement", "--target", "jobber", "--locale", "en"], { encoding: "utf8" });
  const impOut = JSON.parse(execFileSync(process.execPath, [CLI_PATH, "import", "--target", "jobber"], { input: csvOut, encoding: "utf8" }));
  assert.equal(impOut.source_adapter, "jobber");
  assert.ok(impOut.line_items.length > 5);
  const whOut = JSON.parse(execFileSync(process.execPath, [CLI_PATH, "webhook", "--pack", "roof.replacement", "--project-ref", "CLI-1"], { encoding: "utf8" }));
  assert.equal(whOut.project_ref, "CLI-1");
  assert.equal(whOut.market_scope, "US");
});
