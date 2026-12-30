# Adopt OHQS in 5 Minutes — Open Infrastructure for U.S. Home Project Quotes

The **Open Home Quote Standard (OHQS)** is neutral open infrastructure for U.S. residential home-project scopes — think **OpenAPI for home quotes**:

- **Zero invented prices:** OHQS standardizes *what work is included, excluded, or optional* (`scope_items` & `exclusions`), material systems, measurements, and bilingual (`en` / `es`) intake questions. Contractors always own and set their own pricing.
- **Primary public-record grounding:** Municipal permit overlays cite dated `.gov` / statutory records and carry an explicit informational disclaimer (never legal advice, never license gating).
- **Open licensing, zero vendor lock-in:** Schema code and CRM adapters are **MIT**; structured scope definitions and permit reference overlays are **CC BY 4.0**. Zero API keys, zero telemetry, zero paywalls.

Any contractor CRM, estimating app, AI takeoff tool, or homeowner intake workflow can read and write OHQS natively and advertise **"OHQS Compatible"** by following the 5-minute integration path below.

---

## Step 1 — Load a Trade Scope Pack Offline (1 minute)

Every OHQS pack works offline from a single bundled JSON snapshot with zero network calls.

### Node.js / TypeScript

```js
import { getForm, getFiveModulePack, visibleQuestions } from "@ohqs/schema";

const form = getForm("roof.replacement");
const activeQuestions = visibleQuestions("roof.replacement", {
  roof_material_type: "Architectural asphalt shingles",
});
const pack = getFiveModulePack("roof.replacement");
```

### Python

```python
from ohqs_schema import get_form, get_five_module_pack, visible_questions

form = get_form("roof.replacement")
active_questions = visible_questions("roof.replacement", {"roof_material_type": "Architectural asphalt shingles"})
pack = get_five_module_pack("roof.replacement")
```

---

## Step 2 — Export OHQS Scope Lines into Your CRM or Estimating Schema (2 minutes)

Use the MIT-licensed adapters in `@ohqs/schema/adapters` (Node) or `ohqs_schema.adapters` (Python) to map OHQS `scope_items` and `exclusions` (`included | excluded | optional`) into standard CSV or JSON line-item imports — leaving every price and cost cell blank for the contractor to fill in:

```js
import { exportToCrmCsv, exportToCrmJson, importFromCrmCsv } from "@ohqs/schema/adapters";

// Supported targets: jobber, housecall_pro, servicetitan, buildertrend,
// contractor_foreman, roofr, quickbooks
const csv = exportToCrmCsv("roof.replacement", "jobber", {
  locale: "en",
  statusOverrides: { decking_inspection_and_repair_unit: "optional" },
});

// Round-trip contractor-edited CSV back into normalized OHQS line items
const parsed = importFromCrmCsv("jobber", csv);
```

---

## Step 3 — Connect Zapier, Make, n8n, or Custom Webhooks (1 minute)

Generate a flat, PII-free JSON envelope ready for webhook ingestion:

```js
import { buildWebhookPayload } from "@ohqs/schema/adapters";

const payload = buildWebhookPayload("roof.replacement", {
  locale: "en",
  variantId: "architectural_asphalt_shingles",
  projectRef: "EST-1042",
});
```

Every webhook payload includes:
- `event: "ohqs.scope.exported"` and `schema_version: "1.0"`
- `line_items[]` with explicit `scope_status: "included" | "excluded" | "optional"` and `unit_price: null`
- `pii_included: false` (no homeowner contact details or contractor identity leaked into scope exchange)
- Mandatory `public_disclaimer` whenever a municipal `city_overlay` is attached

---

## Step 4 — Validate in CI (1 minute)

Validate OHQS JSON exports against Draft 2020-12 schemas (`form.v1.schema.json`, `pack.v1.schema.json`, and `crm-webhook.v1.schema.json`) locally, via `ohqs-crm` CLI, or in GitHub Actions with [`instabids/ohqs-validate-action@v1`](https://github.com/instabids/ohqs-validate-action):

```bash
# Export, round-trip import, or generate a schema-checked webhook payload in 1 command
node bin/ohqs-crm.mjs export --pack roof.replacement --target jobber --locale en > roof-jobber.csv
node bin/ohqs-crm.mjs webhook --pack roof.replacement --project-ref EST-1042 > webhook.json
python3 -m ohqs_schema.adapters import --target jobber --file roof-jobber.csv
```

```yaml
- uses: instabids/ohqs-validate-action@v1
  with:
    path: ./scopes/roof-replacement.json
```

---

## "OHQS Compatible" Self-Checklist (No Fee, No Gatekeeper)

Any U.S. contractor CRM, estimating tool, or AI assistant may self-declare **"OHQS Compatible"** when its implementation meets these six open rules:

1. **Schema Conformance:** Validates exported forms and packs against OHQS Draft 2020-12 schemas (`form.v1.schema.json` / `pack.v1.schema.json`) and RFC 0001 conditional branching rules.
2. **Scope Status Preservation:** Preserves `included`, `excluded`, and `optional` status on scope items and exclusions during import/export so exclusions are never silently dropped.
3. **Contractor-Owned Pricing:** Never invents or fabricates price estimates inside OHQS schema exports; blank price fields stay empty until supplied by the contractor or user.
4. **Pre-Pick Scope Neutrality:** Keeps scope definitions separate from contractor identity for apples-to-apples bid comparison.
5. **Honest Source Labeling & Mandatory Informational Disclaimer:** Label captured public-record citations honestly (for example, `Source Captured • SHA-256` with date and agency URL — never implying official verification or endorsement) and display the verbatim `public_disclaimer` text whenever rendering a municipal permit overlay, clarifying that local permit summaries are general informational context and not legal advice.
6. **Open Attribution:** Retains `CC BY 4.0` attribution for OHQS data definitions and `MIT` license notices for adapter code.

---

## Interoperability Notice

Third-party product names (Jobber, Housecall Pro, ServiceTitan, Buildertrend, Contractor Foreman, Roofr, QuickBooks, Zapier, Make, n8n) are trademarks of their respective owners and are referenced solely to document open CSV/JSON column mappings for U.S. residential project scope interoperability. InstaBids Labs, Inc. is not affiliated with, endorsed by, or sponsored by any listed vendor.
