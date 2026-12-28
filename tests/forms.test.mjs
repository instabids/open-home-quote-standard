import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchema, getForm, listForms, visibleQuestions } from "../index.mjs";

test("catalog integrity, unique order, parent links, translations and copies", () => {
  const forms = listForms();
  assert.equal(forms.length, 47);
  assert.equal(new Set(forms.map(f => f.pack_id)).size, 47);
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
  assert.equal(count, 152);
  assert.equal(getSchema().additionalProperties, false);
  assert.throws(() => getForm("no.pack"), RangeError);
  assert.throws(() => getSchema("other"), RangeError);
});

test("a changed answer hides the conditional field again", () => {
  const visible = a => visibleQuestions("water_heater.repair", {repair_symptom:a}).some(q => q.id === "leak_source_area");
  for (const answer of ["Fuga de agua","Leaking water","WATER ON THE FLOOR!"]) assert.ok(visible(answer));
  for (const answer of ["bleak","No hot water or lukewarm",null,undefined,""]) assert.ok(!visible(answer));
});
