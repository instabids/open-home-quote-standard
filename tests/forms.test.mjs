import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getSchema,
  getForm,
  listForms,
  visibleQuestions,
  listCityOverlays,
  getCityOverlay,
  listFiveModulePacks,
  getFiveModulePack,
} from "../index.mjs";

test("catalog integrity, unique order, parent links, translations and copies", () => {
  const forms = listForms();
  assert.equal(forms.length, 59);
  assert.equal(new Set(forms.map(f => f.pack_id)).size, 59);
  let count = 0;
  for (const {pack_id} of forms) {
    const form = getForm(pack_id);
    assert.equal(form.job_mode, pack_id.split(".")[1]);
    const seen = new Set();
    let order = 0;
    for (const q of form.questions) {
      assert.ok(q.order > order && !seen.has(q.id));
      if (q.when) assert.ok(seen.has(q.when.question));
      assert.equal(q.answer.type === "choice", Array.isArray(q.answer.options));
      for (const pair of [q.label, q.ask, ...(q.answer.options ?? [])]) assert.ok(pair.en && pair.es);
      seen.add(q.id);
      order = q.order;
      count++;
    }
    form.questions.length = 0;
    assert.ok(getForm(pack_id).questions.length);
  }
  assert.equal(count, 239);
  assert.equal(getSchema().additionalProperties, false);
  assert.throws(() => getForm("no.pack"), RangeError);
  assert.throws(() => getSchema("other"), RangeError);
});

test("a changed answer hides the conditional field again", () => {
  const visible = a => visibleQuestions("water_heater.repair", {repair_symptom:a}).some(q => q.id === "leak_source_area");
  for (const answer of ["Fuga de agua","Leaking water","WATER ON THE FLOOR!"]) assert.ok(visible(answer));
  for (const answer of ["bleak","No hot water or lukewarm",null,undefined,""]) assert.ok(!visible(answer));
});

test("flagship city overlays integrity, disclaimers, primary sources, and defensive copies", () => {
  const overlays = listCityOverlays();
  assert.equal(overlays.length, 75);
  assert.equal(new Set(overlays.map(o => o.overlay_id)).size, 75);
  const packIds = new Set(listForms().map(f => f.pack_id));
  const allowedStates = new Set([
    "AK", "AL", "AR", "AZ", "CA", "CO", "DC", "DE", "FL", "GA",
    "HI", "IA", "IL", "IN", "KS", "KY", "LA", "MA", "MD", "ME",
    "MI", "MN", "MO", "MS", "MT", "NC", "ND", "NE", "NH", "NM",
    "NV", "NY", "OH", "OK", "OR", "PA", "SC", "SD", "TN", "TX",
    "VA", "VT", "WA", "WI", "WV", "WY",
  ]);
  assert.equal(new Set(overlays.map(o => o.state)).size, 46);
  const lhpCount = overlays.filter(o => o.city === "Lighthouse Point" && o.state === "FL").length;
  const austinCount = overlays.filter(o => o.city === "Austin" && o.state === "TX").length;
  const seattleCount = overlays.filter(o => o.city === "Seattle" && o.state === "WA").length;
  const vegasCount = overlays.filter(o => o.city === "Las Vegas" && o.state === "NV").length;
  const rochesterCount = overlays.filter(o => o.city === "Rochester" && o.state === "NY").length;
  assert.equal(lhpCount, 8);
  assert.equal(austinCount, 3);
  assert.equal(seattleCount, 4);
  assert.equal(vegasCount, 2);
  assert.equal(rochesterCount, 2);

  for (const summary of overlays) {
    assert.ok(allowedStates.has(summary.state), `Unexpected state ${summary.state}`);
    const overlay = getCityOverlay(summary.overlay_id);
    assert.equal(overlay.license, "CC-BY-4.0");
    assert.ok(overlay.permit_required_summary.en && overlay.permit_required_summary.es);
    assert.ok(overlay.verbatim_quotes.every(q => q.source_id && q.quote));
    assert.ok(overlay.source_urls.length >= 1);
    for (const u of overlay.source_urls) {
      const host = new URL(u).hostname;
      assert.ok(host.endsWith(".gov") || host.endsWith(".fl.us") || ["flrules.org", "www.davenportiowa.com", "www.houstonpermittingcenter.org", "dallascityhall.com", "www.denvergov.org"].includes(host), `Unexpected host ${host}`);
    }
    for (const pid of overlay.pack_ids) assert.ok(packIds.has(pid), `Unknown pack_id ${pid}`);
    assert.ok(overlay.public_disclaimer.includes("not legal advice"));
    assert.ok(overlay.public_disclaimer.includes("InstaBids does not check, verify, or require contractor licenses or insurance."));
    overlay.submittal_checklist.length = 0;
    assert.ok(getCityOverlay(summary.overlay_id).submittal_checklist.length > 0);
  }
  assert.throws(() => getCityOverlay("no.overlay"), RangeError);
});

test("published 5-module trade packs integrity and defensive copies", () => {
  const packs = listFiveModulePacks();
  assert.equal(packs.length, 57);
  assert.equal(new Set(packs.map(p => p.pack_id)).size, 57);
  for (const summary of packs) {
    assert.ok(summary.variants_count > 0);
    const pack = getFiveModulePack(summary.pack_id);
    assert.equal(pack.license, "CC-BY-4.0");
    assert.ok(pack.material_system_variants.length > 0);
    assert.ok(pack.site_measurements.length > 0);
    assert.ok(pack.scope_items.length > 0);
    pack.scope_items.length = 0;
    assert.ok(getFiveModulePack(summary.pack_id).scope_items.length > 0);
  }
  assert.throws(() => getFiveModulePack("no.pack"), RangeError);
});
