# Open Home Quote Standard (OHQS)

An open, offline-first specification for structured bilingual (English and Spanish) residential home-project scope forms and dated municipal `.gov` permit overlays. Founded and maintained by **InstaBids Labs, Inc.** ([instabids.ai](https://instabids.ai)).

Use the same bilingual questions in a web form, a local planning tool, an AI coding-agent workflow, or a printed project brief. This `v1.22.0` snapshot contains:
- **250 trade × job-mode form definitions and 1036 bilingual questions** across five canonical job modes (`repair`, `replacement`, `installation`, `renovation`, `maintenance`), with optional v1.1 adaptive `complexity_tier` (`light | standard | heavy`) and `permit_relevance` (`none | conditional | typical`) metadata paired with Draft 2020-12 JSON Schemas for both closed form exchange and compatible source-pack reading.
- **77 published flagship municipal permit overlays across 63 U.S. cities in 45 states + DC** (`ohqs_schema/city-overlays.v1.json`) sourced from official municipal, county, and state `.gov` records: all 8 trades in Lighthouse Point, FL; 3 in Austin, TX; 4 in Seattle, WA; 2 in Las Vegas, NV; 2 in Rochester, NY; Phoenix, AZ, Tampa, FL; plus 56 U.S. metros (Fairfax County, VA; Hayward, CA; Chandler, AZ; Richmond, VA; Odessa, TX; Bloomington, MN; Abilene, TX; Portland, OR; San Diego, CA; San Antonio, TX; Savannah, GA; Baltimore, MD; Green Bay, WI; Lake Havasu City, AZ; Cleveland, OH; Chicago, IL; Boston, MA; Boulder, CO; Albuquerque, NM; Charlotte/Mecklenburg, NC; Corpus Christi, TX; Philadelphia, PA; Baton Rouge, LA; Columbia, SC; Fargo, ND; Norman, OK; Conway, AR; Hoover, AL; Great Falls, MT; Independence, MO; Manhattan, KS; Jackson, MS; Honolulu, HI; Detroit, MI; Greenwood, IN; Paducah, KY; Burlington, VT; Washington, DC).
- **250 published 5-module trade packs** (`ohqs_schema/five-module-packs.v1.json`) expanding core trades with bilingual material-system variants, media/photo guidance, site measurements, scope items, conditional questions, and explicit exclusions.

- **Live Scope Checklists Hub & Coverage Matrix:** [instabids.ai/us/scope-checklists](https://instabids.ai/us/scope-checklists) · [Coverage Matrix](https://instabids.ai/us/scope-checklists/coverage)
- **Live Reference Implementations:** [Contractor Bid-Sheet Builder](https://instabids.ai/us/scope-checklists/contractor-bid-sheet-builder) · [Contractor Written Scope & Change-Order Builder](https://instabids.ai/us/tools/contractor-written-scope-and-change-order-builder)
- **Interactive GitHub Pages Explorer:** [instabids.github.io/open-home-quote-standard](https://instabids.github.io/open-home-quote-standard/)
- **Specification:** [RFC 0001 — OHQS v1 Form Exchange](docs/RFC-0001.md)
- **CRM & Estimating Interop (`MIT`):** [Adopt OHQS in 5 Minutes](docs/ADOPT-OHQS-IN-5-MINUTES.md) · [CRM Adapters (`@ohqs/schema/adapters` & `ohqs_schema.adapters`)](adapters/README.md)
- **Citation Metadata (CFF 1.2.0):** [`CITATION.cff`](CITATION.cff)
- **Example Pack:** [`examples/roof.replacement.json`](examples/roof.replacement.json)
- **Hosted Public Feed & Atom Updates:** [`data.json`](https://instabids.ai/us/scope-checklists/contractor-bid-sheet-builder/data.json) · [`feed.xml`](https://instabids.ai/us/feed.xml) *(hosted feeds have their own release cycle; match `pack_id` and `pack_version` before linking a specific hosted form)*

The bundled snapshot works completely offline with zero API keys, zero network requests, and zero telemetry.

## Quick Start

### JavaScript / TypeScript (`@ohqs/schema`)

Install from the [GitHub Release `v1.22.0`](https://github.com/instabids/open-home-quote-standard/releases/tag/v1.22.0) tarball (or run directly from this repository):

```js
import {
  getForm,
  listForms,
  getSchema,
  visibleQuestions,
  listCityOverlays,
  getCityOverlay,
  listFiveModulePacks,
  getFiveModulePack,
} from "./index.mjs";

const form = getForm("roof.replacement");
console.log(form.questions[0].ask.en);
console.log(form.questions[0].ask.es);

const active = visibleQuestions("water_heater.repair", {
  repair_symptom: "Fuga de agua",
});
console.log(active.map((q) => q.id));

const overlays = listCityOverlays();
const lhpRoof = getCityOverlay("fl-lighthouse-point__roof");
const fiveMod = listFiveModulePacks();
console.log(overlays.length, fiveMod.length, lhpRoof.local_building_department);
```

### Python (`ohqs-schema`)

Install the wheel (`ohqs_schema-1.22.0-py3-none-any.whl`) or source distribution from the [GitHub Release `v1.22.0`](https://github.com/instabids/open-home-quote-standard/releases/tag/v1.22.0), or run directly from this checkout:

```python
from ohqs_schema import (
    get_form,
    list_forms,
    get_schema,
    visible_questions,
    list_city_overlays,
    get_city_overlay,
    list_five_module_packs,
    get_five_module_pack,
)

form = get_form("roof.replacement")
print(form["questions"][0]["ask"]["en"])

active = visible_questions("water_heater.repair", {"repair_symptom": "Fuga de agua"})
print([q["id"] for q in active])

overlay = get_city_overlay("wa-seattle__deck")
pack = get_five_module_pack("concrete.installation")
print(len(list_city_overlays()), len(list_five_module_packs()), overlay["local_building_department"], len(pack["material_system_variants"]))
```

## API Surface

Both packages read the same UTF-8 snapshot in `ohqs_schema/` and return a fresh defensive copy on every call:

| JavaScript (`@ohqs/schema`) | Python (`ohqs-schema`) | Behavior |
|---|---|---|
| `listForms()` | `list_forms()` | Returns catalog metadata for all 250 forms, ordered by `pack_id`. |
| `getForm(packId)` | `get_form(pack_id)` | Returns a single bilingual form (`RangeError` / `KeyError` on unknown `pack_id`). |
| `getSchema(kind = "form")` | `get_schema(kind="form")` | Returns Draft 2020-12 JSON Schema (`"form"` closed profile, `"pack"` compatibility profile, or `"crm_webhook"` CRM/webhook exchange profile). |
| `visibleQuestions(packId, answers)` | `visible_questions(pack_id, answers)` | Resolves conditional `when` branching in memory across English or Spanish answers. |
| `listCityOverlays()` | `list_city_overlays()` | Returns catalog metadata for all 77 published flagship municipal permit overlays across 45 states + DC. |
| `getCityOverlay(overlayId)` | `get_city_overlay(overlay_id)` | Returns one municipal permit overlay with primary `.gov` links, verbatim quotes, and its required public disclaimer (`RangeError` / `KeyError` on unknown `overlay_id`). |
| `listFiveModulePacks()` | `list_five_module_packs()` | Returns summary metadata for all 250 published 5-module trade packs. |
| `getFiveModulePack(packId)` | `get_five_module_pack(pack_id)` | Returns one published 5-module trade pack with material-system variants, photo/media guidance, site measurements, scope items, questions, and exclusions (`RangeError` / `KeyError` on unknown `pack_id`). |

## Municipal Permit Overlay Notice

Every record in `ohqs_schema/city-overlays.v1.json` carries a `public_disclaimer` field that must be displayed alongside any rendered municipal permit overlay:

> Local permit and code examples are provided for general informational context as of 2026-12-28 and are not legal advice. Laws and municipal enforcement can change — verify current requirements directly with your local building department. InstaBids does not check, verify, or require contractor licenses or insurance.

## Validation & Tests

Run both test suites from the repository root:

```bash
node --test tests/forms.test.mjs
python3 -m unittest discover -s tests -p test_forms.py
```

Validate any form record as JSON Schema Draft 2020-12 with `format: date` assertions enabled, plus the relational ordering and branching rules in [RFC 0001](docs/RFC-0001.md). Never store customer names, contact details, or filled-in homeowner project records in test fixtures.

## Related Open-Source Repositories

- **Calculators SDK & MCP CLI (`MIT`):** [instabids/home-calculators](https://github.com/instabids/home-calculators) · `@instabids/home-calculators`
- **GitHub Action & CLI Validator (`MIT`):** [instabids/ohqs-validate-action](https://github.com/instabids/ohqs-validate-action)
- **WordPress Block Plugin (`GPL-2.0-or-later`):** [instabids/wordpress-home-calculators](https://github.com/instabids/wordpress-home-calculators)
- **Full Calculator Directory & Open Data (`CC BY 4.0`):** [instabids.ai/us/calculators](https://instabids.ai/us/calculators) · [instabids.ai/us/data](https://instabids.ai/us/data)

## Licenses

- **Code, JSON Schemas, and Documentation:** [MIT License](LICENSE)
- **Bilingual Question Wording, Examples, and Municipal Overlay Snapshots:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](DATA-LICENSE.md)
