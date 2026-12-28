"use strict";

// Keep a private copy independent of consumer mutations of exported JSON.
const forms = structuredClone(require("./ohqs_schema/forms.json"));
const formSchema = structuredClone(require("./ohqs_schema/form.v1.schema.json"));
const packSchema = structuredClone(require("./ohqs_schema/pack.v1.schema.json"));
const catalog = new Map(forms.map(form => [form.pack_id, form]));

function getSchema(kind = "form") {
  if (kind !== "form" && kind !== "pack") throw new RangeError("Expected form or pack");
  return structuredClone(kind === "form" ? formSchema : packSchema);
}

function listForms() {
  return forms.map(({pack_id, pack_version, job_mode, reviewed_on, trade}) =>
    ({pack_id, pack_version, job_mode, reviewed_on, trade: {...trade}}));
}

function getForm(packId) {
  const form = catalog.get(packId);
  if (!form) throw new RangeError("Unknown pack_id");
  return structuredClone(form);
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
module.exports = {getForm, listForms, getSchema, visibleQuestions};
