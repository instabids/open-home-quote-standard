"use strict";

// Keep a private copy independent of consumer mutations of exported JSON.
const forms = structuredClone(require("./ohqs_schema/forms.json"));
const formSchema = structuredClone(require("./ohqs_schema/form.v1.schema.json"));
const packSchema = structuredClone(require("./ohqs_schema/pack.v1.schema.json"));
const crmWebhookSchema = structuredClone(require("./ohqs_schema/crm-webhook.v1.schema.json"));
const cityOverlaysDoc = structuredClone(require("./ohqs_schema/city-overlays.v1.json"));
const fiveModulePacksDoc = structuredClone(require("./ohqs_schema/five-module-packs.v1.json"));
const catalog = new Map(forms.map(form => [form.pack_id, form]));
const overlayCatalog = new Map(cityOverlaysDoc.overlays.map(item => [item.overlay_id, item]));
const fiveModuleCatalog = new Map(fiveModulePacksDoc.packs.map(item => [item.pack_id, item]));

function getSchema(kind = "form") {
  if (kind === "form") return structuredClone(formSchema);
  if (kind === "pack") return structuredClone(packSchema);
  if (kind === "crm_webhook") return structuredClone(crmWebhookSchema);
  throw new RangeError("Expected form, pack, or crm_webhook");
}

function listForms() {
  return forms.map(({pack_id, pack_version, job_mode, complexity_tier, permit_relevance, reviewed_on, trade}) =>
    ({pack_id, pack_version, job_mode, complexity_tier, permit_relevance, reviewed_on, trade: {...trade}}));
}

function getForm(packId) {
  const form = catalog.get(packId);
  if (!form) throw new RangeError("Unknown pack_id");
  return structuredClone(form);
}

function listCityOverlays() {
  return cityOverlaysDoc.overlays.map(
    ({overlay_id, city, state, county, trade_slug, pack_ids, local_building_department, checked_on}) =>
      ({overlay_id, city, state, county, trade_slug, pack_ids: [...pack_ids], local_building_department, checked_on})
  );
}

function getCityOverlay(overlayId) {
  const overlay = overlayCatalog.get(overlayId);
  if (!overlay) throw new RangeError("Unknown overlay_id");
  return structuredClone(overlay);
}

function listFiveModulePacks() {
  return fiveModulePacksDoc.packs.map(
    ({pack_id, pack_version, blueprint_version, job_mode, complexity_tier, permit_relevance, trade, reviewed_on, material_system_variants, photos, site_measurements, scope_items, questions, exclusions}) => ({
      pack_id,
      pack_version,
      blueprint_version,
      job_mode,
      complexity_tier,
      permit_relevance,
      trade: {...trade},
      reviewed_on,
      variants_count: material_system_variants.length,
      photos_count: photos.length,
      site_measurements_count: site_measurements.length,
      scope_items_count: scope_items.length,
      questions_count: questions.length,
      exclusions_count: exclusions.length,
    })
  );
}

function getFiveModulePack(packId) {
  const pack = fiveModuleCatalog.get(packId);
  if (!pack) throw new RangeError("Unknown five-module pack_id");
  return structuredClone(pack);
}

function tokens(value) {
  return " " + value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
}

function visibleQuestions(packId, answers = {}) {
  if (answers === null || typeof answers !== "object" || Array.isArray(answers)) {
    throw new TypeError("Expected answers keyed by question id");
  }
  const {questions} = getForm(packId);
  const seen = new Map();
  return questions.filter(question => {
    const rule = question.when;
    if (rule) {
      const parent = seen.get(rule.question);
      const answer = Object.hasOwn(answers, rule.question) ? answers[rule.question] : null;
      if (!parent || typeof answer !== "string" || !answer.trim()) return false;
      const option = parent.answer.options?.find(o => o.en === answer || o.es === answer);
      const text = tokens(option?.en ?? answer);
      if (!rule.any_of.some(phrase => text.includes(tokens(phrase)))) return false;
    }
    seen.set(question.id, question);
    return true;
  });
}

module.exports = {
  getForm,
  listForms,
  getSchema,
  visibleQuestions,
  listCityOverlays,
  getCityOverlay,
  listFiveModulePacks,
  getFiveModulePack,
};
