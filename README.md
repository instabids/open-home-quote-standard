# Open Home Quote Standard (OHQS)

An open, offline-first specification for structured bilingual (English and Spanish) residential home-project scope forms. Founded and maintained by **InstaBids Labs, Inc.** ([instabids.ai](https://instabids.ai)).

Use the same bilingual questions in a web form, a local planning tool, an AI coding-agent workflow, or a printed project brief. This `v1.0.0` snapshot contains **47 trade × job-mode form definitions and 152 bilingual questions** across five canonical job modes (`repair`, `replacement`, `installation`, `renovation`, `maintenance`), paired with Draft 2020-12 JSON Schemas for both closed form exchange and compatible source-pack reading.

- **Live Reference Implementation:** [InstaBids Contractor Bid-Sheet Builder](https://instabids.ai/us/scope-checklists/contractor-bid-sheet-builder)
- **Specification:** [RFC 0001 — OHQS v1 Form Exchange](docs/RFC-0001.md)
- **Example Pack:** [`examples/roof.replacement.json`](examples/roof.replacement.json)
- **Hosted Public Feed:** [`data.json`](https://instabids.ai/us/scope-checklists/contractor-bid-sheet-builder/data.json) *(has its own release cycle; match `pack_id` and `pack_version` before linking a specific hosted form)*

The bundled snapshot works completely offline with zero API keys, zero network requests, and zero telemetry.

## Quick Start

### JavaScript / TypeScript (`@ohqs/schema`)

Install from the [GitHub Release `v1.0.0`](https://github.com/instabids/open-home-quote-standard/releases/tag/v1.0.0) tarball (or run directly from this repository):

```js
import { getForm, listForms, getSchema, visibleQuestions } from "./index.mjs";

const form = getForm("roof.replacement");
console.log(form.questions[0].ask.en);
console.log(form.questions[0].ask.es);

const active = visibleQuestions("water_heater.repair", {
  repair_symptom: "Fuga de agua",
});
console.log(active.map((q) => q.id));
```

### Python (`ohqs-schema`)

Install the wheel (`ohqs_schema-1.0.0-py3-none-any.whl`) or source distribution from the [GitHub Release `v1.0.0`](https://github.com/instabids/open-home-quote-standard/releases/tag/v1.0.0), or run directly from this checkout:

```python
from ohqs_schema import get_form, list_forms, get_schema, visible_questions

form = get_form("roof.replacement")
print(form["questions"][0]["ask"]["en"])

active = visible_questions("water_heater.repair", {"repair_symptom": "Fuga de agua"})
print([q["id"] for q in active])
```

## API Surface

Both packages read the same UTF-8 snapshot in `ohqs_schema/` and return a fresh defensive copy on every call:

| JavaScript (`@ohqs/schema`) | Python (`ohqs-schema`) | Behavior |
|---|---|---|
| `listForms()` | `list_forms()` | Returns catalog metadata for all 47 forms, ordered by `pack_id`. |
| `getForm(packId)` | `get_form(pack_id)` | Returns a single bilingual form (`RangeError` / `KeyError` on unknown `pack_id`). |
| `getSchema(kind = "form")` | `get_schema(kind="form")` | Returns Draft 2020-12 JSON Schema (`"form"` closed profile or `"pack"` compatibility profile). |
| `visibleQuestions(packId, answers)` | `visible_questions(pack_id, answers)` | Resolves conditional `when` branching in memory across English or Spanish answers. |

## Validation & Tests

Run both test suites from the repository root:

```bash
node --test tests/forms.test.mjs
python3 -m unittest discover -s tests -p test_forms.py
```

Validate any form record as JSON Schema Draft 2020-12 with `format: date` assertions enabled, plus the relational ordering and branching rules in [RFC 0001](docs/RFC-0001.md). Never store customer names, contact details, or filled-in homeowner project records in test fixtures.

## Related Open-Source Repositories

- **Calculators SDK & MCP CLI (`MIT`):** [instabids/home-calculators](https://github.com/instabids/home-calculators) · `@instabids/home-calculators`
- **WordPress Block Plugin (`GPL-2.0-or-later`):** [instabids/wordpress-home-calculators](https://github.com/instabids/wordpress-home-calculators)
- **Full Calculator Directory & Open Data (`CC BY 4.0`):** [instabids.ai/us/calculators](https://instabids.ai/us/calculators) · [instabids.ai/us/data](https://instabids.ai/us/data)

## Licenses

- **Code, JSON Schemas, and Documentation:** [MIT License](LICENSE)
- **Bilingual Question Wording and Examples:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](DATA-LICENSE.md)
