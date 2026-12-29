# OHQS CRM & Estimating Interop Adapters (MIT)

Zero-dependency JavaScript (`@ohqs/schema/adapters`) and Python (`ohqs_schema.adapters`) mappers that convert Open Home Quote Standard (OHQS) `scope_items` and `exclusions` (`included | excluded | optional`) to and from standard line-item CSV/JSON formats used by U.S. contractor CRMs, estimating software, and webhook automation tools (Zapier, Make, n8n).

## Design Rules

- **Zero invented prices:** Every exported `Unit Cost`, `Unit Price`, `Price`, `Owner Price`, `Markup`, `Sales Price/Rate`, and `Taxable` field is left strictly blank (`""` in CSV, `null` in JSON). Contractors enter their own pricing inside their CRM or estimating software.
- **Explicit scope status (`included | excluded | optional`):** Core OHQS `scope_items` default to `included`, non-core items default to `optional` (`[OPTIONAL]` / `[OPCIONAL]`), and `exclusions` default to `excluded` (`[EXCLUDED]` / `[EXCLUIDO]`) so exclusions stay visible when imported into a contractor estimate.
- **Zero customer PII & pre-pick anonymity:** Exported payloads contain zero homeowner names, emails, phones, addresses, or contractor identities.
- **Spreadsheet formula safety:** CSV export conforms to RFC 4180 and neutralizes leading `=`, `+`, `-`, `@` characters to protect downstream spreadsheet and CRM imports.
- **U.S. residential scope:** Built for U.S. residential home-project trades with bilingual (`en` / `es`) descriptions.

## Supported Targets

| Adapter ID | Tool | Format Mapped |
| --- | --- | --- |
| `jobber` | Jobber | Products & Services / Quote line-item CSV & JSON |
| `housecall_pro` | Housecall Pro | Price Book / Estimate line-item CSV & JSON |
| `servicetitan` | ServiceTitan | Pricebook Services / Estimate item CSV & JSON |
| `buildertrend` | Buildertrend | Cost Catalog / Estimate line-item CSV & JSON |
| `contractor_foreman` | Contractor Foreman | Cost Items / Estimate line-item CSV & JSON |
| `roofr` | Roofr | Proposal / Catalog line-item CSV & JSON |
| `quickbooks` | QuickBooks | Products & Services / Estimate line CSV & JSON |

## Quick Examples

### JavaScript / TypeScript

```js
import {
  listCrmAdapters,
  exportToCrmCsv,
  exportToCrmJson,
  buildWebhookPayload,
  importFromCrmCsv,
} from "@ohqs/schema/adapters";

const csv = exportToCrmCsv("roof.replacement", "jobber", { locale: "en" });
const jsonExport = exportToCrmJson("roof.replacement", "quickbooks", { locale: "es" });
const webhook = buildWebhookPayload("roof.replacement", {
  locale: "en",
  variantId: "architectural_asphalt_shingles",
  projectRef: "JOB-2026-0042",
});
const roundTrip = importFromCrmCsv("jobber", csv);
```

### Python

```python
from ohqs_schema.adapters import (
    export_to_crm_csv,
    export_to_crm_json,
    build_webhook_payload,
    import_from_crm_csv,
)

csv_text = export_to_crm_csv("roof.replacement", "servicetitan", locale="en")
json_export = export_to_crm_json("roof.replacement", "buildertrend", locale="es")
webhook = build_webhook_payload("roof.replacement", locale="en", project_ref="JOB-2026-0042")
round_trip = import_from_crm_csv("servicetitan", csv_text)
```

## Interoperability Notice

Third-party product names (Jobber, Housecall Pro, ServiceTitan, Buildertrend, Contractor Foreman, Roofr, QuickBooks) are trademarks of their respective owners and are referenced solely to document open CSV/JSON column mappings for U.S. residential project scope interoperability. InstaBids Labs, Inc. is not affiliated with, endorsed by, or sponsored by any listed vendor.
