"""Zero-dependency CRM import/export adapters and webhook payload builders for OHQS v1.

Maps Open Home Quote Standard (OHQS) scope_items and exclusions (included | excluded | optional)
into documented CSV/JSON line-item formats for U.S. contractor CRM and estimating tools with
zero invented prices and zero customer PII.
"""

from __future__ import annotations

import csv
import io
import re
from copy import deepcopy

from . import get_city_overlay, get_five_module_pack

__all__ = [
    "INTEROP_NOTICE",
    "list_crm_adapters",
    "get_crm_adapter",
    "build_normalized_scope_lines",
    "export_to_crm_json",
    "export_to_crm_csv",
    "build_webhook_payload",
    "import_from_crm_csv",
]

VALID_STATUSES = frozenset({"included", "excluded", "optional"})
VALID_LOCALES = frozenset({"en", "es"})

INTEROP_NOTICE = (
    "Third-party product names (Jobber, Housecall Pro, ServiceTitan, Buildertrend, Contractor Foreman, Roofr, QuickBooks, Zapier, Make, n8n) "
    "are trademarks of their respective owners and are referenced solely to document open CSV/JSON column mappings for U.S. "
    "residential project scope interoperability. InstaBids Labs, Inc. is not affiliated with, endorsed by, or sponsored by any listed vendor."
)

ADAPTER_SPECS = {
    "jobber": {
        "id": "jobber",
        "display_name": "Jobber",
        "format_kind": "products_services_and_quote_lines",
        "columns": [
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
        ],
        "column_map": {
            "name": "Name",
            "description": "Description",
            "category": "Category",
            "item_type": "Item Type",
            "unit_cost": "Unit Cost",
            "unit_price": "Unit Price",
            "taxable": "Taxable",
            "pack_id": "OHQS Pack ID",
            "item_id": "OHQS Item ID",
            "scope_status": "OHQS Scope Status",
        },
    },
    "housecall_pro": {
        "id": "housecall_pro",
        "display_name": "Housecall Pro",
        "format_kind": "pricebook_and_estimate_lines",
        "columns": [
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
        ],
        "column_map": {
            "name": "item_name",
            "description": "description",
            "category": "category",
            "item_type": "item_type",
            "unit": "unit_of_measure",
            "unit_cost": "unit_cost",
            "unit_price": "unit_price",
            "taxable": "taxable",
            "pack_id": "ohqs_pack_id",
            "item_id": "ohqs_item_id",
            "scope_status": "ohqs_scope_status",
        },
    },
    "servicetitan": {
        "id": "servicetitan",
        "display_name": "ServiceTitan",
        "format_kind": "pricebook_services_and_estimate_items",
        "columns": [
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
        ],
        "column_map": {
            "code": "Code",
            "name": "Name",
            "description": "Description",
            "category": "Category",
            "item_type": "Type",
            "unit_price": "Price",
            "member_price": "MemberPrice",
            "addon_price": "AddOnPrice",
            "taxable": "Taxable",
            "pack_id": "OHQS_PackId",
            "item_id": "OHQS_ItemId",
            "scope_status": "OHQS_ScopeStatus",
        },
    },
    "buildertrend": {
        "id": "buildertrend",
        "display_name": "Buildertrend",
        "format_kind": "cost_catalog_and_estimate_lines",
        "columns": [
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
        ],
        "column_map": {
            "code": "Cost Code",
            "name": "Title",
            "description": "Description",
            "unit": "Unit Type",
            "quantity": "Quantity",
            "unit_cost": "Unit Cost",
            "markup": "Markup",
            "unit_price": "Owner Price",
            "pack_id": "OHQS Pack ID",
            "item_id": "OHQS Item ID",
            "scope_status": "OHQS Scope Status",
        },
    },
    "contractor_foreman": {
        "id": "contractor_foreman",
        "display_name": "Contractor Foreman",
        "format_kind": "cost_items_and_estimate_lines",
        "columns": [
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
        ],
        "column_map": {
            "code": "Item Code",
            "name": "Item Name",
            "description": "Description",
            "category": "Category",
            "unit": "Unit",
            "quantity": "Quantity",
            "unit_cost": "Unit Cost",
            "unit_price": "Unit Price",
            "pack_id": "OHQS Pack ID",
            "item_id": "OHQS Item ID",
            "scope_status": "OHQS Scope Status",
        },
    },
    "roofr": {
        "id": "roofr",
        "display_name": "Roofr",
        "format_kind": "proposal_and_catalog_lines",
        "columns": [
            "Item Name",
            "Description",
            "Section",
            "Unit",
            "Quantity",
            "Unit Price",
            "Scope Status",
            "OHQS Pack ID",
            "OHQS Item ID",
        ],
        "column_map": {
            "name": "Item Name",
            "description": "Description",
            "category": "Section",
            "unit": "Unit",
            "quantity": "Quantity",
            "unit_price": "Unit Price",
            "scope_status": "Scope Status",
            "pack_id": "OHQS Pack ID",
            "item_id": "OHQS Item ID",
        },
    },
    "quickbooks": {
        "id": "quickbooks",
        "display_name": "QuickBooks",
        "format_kind": "products_services_and_estimate_lines",
        "columns": [
            "Product/Service Name",
            "Type",
            "Category",
            "Sales Description",
            "Sales Price/Rate",
            "Taxable",
            "SKU",
            "OHQS Pack ID",
            "OHQS Scope Status",
        ],
        "column_map": {
            "name": "Product/Service Name",
            "item_type": "Type",
            "category": "Category",
            "description": "Sales Description",
            "unit_price": "Sales Price/Rate",
            "taxable": "Taxable",
            "item_id": "SKU",
            "pack_id": "OHQS Pack ID",
            "scope_status": "OHQS Scope Status",
        },
    },
}


def list_crm_adapters():
    return [
        {
            "id": spec["id"],
            "display_name": spec["display_name"],
            "format_kind": spec["format_kind"],
            "columns": list(spec["columns"]),
        }
        for spec in ADAPTER_SPECS.values()
    ]


def get_crm_adapter(target):
    if not isinstance(target, str) or target not in ADAPTER_SPECS:
        raise ValueError(f"Unknown CRM adapter target: {target!r}")
    spec = deepcopy(ADAPTER_SPECS[target])
    spec["interoperability_notice"] = INTEROP_NOTICE
    return spec


def _humanize_id(raw_id):
    parts = [p for p in re.split(r"[._-]+", str(raw_id)) if p]
    return " ".join(p[0].upper() + p[1:] for p in parts)


def _resolve_status(raw_importance, item_id, status_overrides):
    if status_overrides and item_id in status_overrides:
        override = status_overrides[item_id]
        if override not in VALID_STATUSES:
            raise ValueError(f"Invalid scope status override for {item_id}: {override!r}")
        return override
    return "included" if raw_importance == "core" else "optional"


def _format_description(text, scope_status, locale):
    if scope_status == "excluded":
        return f"[EXCLUIDO] {text}" if locale == "es" else f"[EXCLUDED] {text}"
    if scope_status == "optional":
        return f"[OPCIONAL] {text}" if locale == "es" else f"[OPTIONAL] {text}"
    return text


def _map_item_type(kind, target):
    is_material = kind in ("material", "equipment")
    if target == "quickbooks":
        return "Non-Inventory" if is_material else "Service"
    if target == "servicetitan":
        return "Material" if is_material else "Service"
    if target == "housecall_pro":
        return "material" if is_material else "service"
    return "Product" if is_material else "Service"


def _resolve_pack(pack_or_id):
    if isinstance(pack_or_id, str):
        return get_five_module_pack(pack_or_id)
    if isinstance(pack_or_id, dict) and isinstance(pack_or_id.get("pack_id"), str) and isinstance(pack_or_id.get("scope_items"), list):
        return deepcopy(pack_or_id)
    raise TypeError("Expected an OHQS five-module pack_id string or pack dict with scope_items")


def build_normalized_scope_lines(pack_or_id, *, locale="en", include_exclusions=True, status_overrides=None):
    if locale not in VALID_LOCALES:
        raise ValueError(f"Unsupported locale: {locale!r}")
    overrides = status_overrides or {}
    pack = _resolve_pack(pack_or_id)
    trade_slug = (pack.get("trade") or {}).get("public_slug") or pack["pack_id"].split(".")[0]
    trade_category = _humanize_id(trade_slug)
    lines = []

    for item in pack.get("scope_items") or []:
        scope_status = _resolve_status(item.get("importance"), item["id"], overrides)
        pt = item.get("public_text") or {}
        raw_text = pt.get(locale) or pt.get("en") or ""
        lines.append(
            {
                "pack_id": pack["pack_id"],
                "item_id": item["id"],
                "code": f"{pack['pack_id']}:{item['id']}",
                "name": _humanize_id(item["id"]),
                "description": _format_description(raw_text, scope_status, locale),
                "category": trade_category,
                "kind": item.get("kind") or "work",
                "scope_status": scope_status,
                "unit": "",
                "quantity": None,
                "unit_cost": None,
                "unit_price": None,
                "taxable": None,
            }
        )

    if include_exclusions:
        for excl in pack.get("exclusions") or []:
            scope_status = _resolve_status("exclusion", excl["id"], overrides) if excl["id"] in overrides else "excluded"
            pt = excl.get("public_text") or {}
            raw_text = pt.get(locale) or pt.get("en") or ""
            lines.append(
                {
                    "pack_id": pack["pack_id"],
                    "item_id": excl["id"],
                    "code": f"{pack['pack_id']}:{excl['id']}",
                    "name": _humanize_id(excl["id"]),
                    "description": _format_description(raw_text, scope_status, locale),
                    "category": trade_category,
                    "kind": "exclusion",
                    "scope_status": scope_status,
                    "unit": "",
                    "quantity": None,
                    "unit_cost": None,
                    "unit_price": None,
                    "taxable": None,
                }
            )

    return lines


def _map_line_to_row(line, target, csv_mode):
    blank = "" if csv_mode else None
    item_type = _map_item_type(line["kind"], target)
    if target == "jobber":
        return {
            "Name": line["name"],
            "Description": line["description"],
            "Category": line["category"],
            "Item Type": item_type,
            "Unit Cost": blank,
            "Unit Price": blank,
            "Taxable": blank,
            "OHQS Pack ID": line["pack_id"],
            "OHQS Item ID": line["item_id"],
            "OHQS Scope Status": line["scope_status"],
        }
    if target == "housecall_pro":
        return {
            "item_name": line["name"],
            "description": line["description"],
            "category": line["category"],
            "item_type": item_type,
            "unit_of_measure": line["unit"] or "",
            "unit_cost": blank,
            "unit_price": blank,
            "taxable": blank,
            "ohqs_pack_id": line["pack_id"],
            "ohqs_item_id": line["item_id"],
            "ohqs_scope_status": line["scope_status"],
        }
    if target == "servicetitan":
        return {
            "Code": line["code"],
            "Name": line["name"],
            "Description": line["description"],
            "Category": line["category"],
            "Type": item_type,
            "Price": blank,
            "MemberPrice": blank,
            "AddOnPrice": blank,
            "Taxable": blank,
            "OHQS_PackId": line["pack_id"],
            "OHQS_ItemId": line["item_id"],
            "OHQS_ScopeStatus": line["scope_status"],
        }
    if target == "buildertrend":
        return {
            "Cost Code": line["code"],
            "Title": line["name"],
            "Description": line["description"],
            "Unit Type": line["unit"] or "",
            "Quantity": blank,
            "Unit Cost": blank,
            "Markup": blank,
            "Owner Price": blank,
            "OHQS Pack ID": line["pack_id"],
            "OHQS Item ID": line["item_id"],
            "OHQS Scope Status": line["scope_status"],
        }
    if target == "contractor_foreman":
        return {
            "Item Code": line["code"],
            "Item Name": line["name"],
            "Description": line["description"],
            "Category": line["category"],
            "Unit": line["unit"] or "",
            "Quantity": blank,
            "Unit Cost": blank,
            "Unit Price": blank,
            "OHQS Pack ID": line["pack_id"],
            "OHQS Item ID": line["item_id"],
            "OHQS Scope Status": line["scope_status"],
        }
    if target == "roofr":
        return {
            "Item Name": line["name"],
            "Description": line["description"],
            "Section": line["category"],
            "Unit": line["unit"] or "",
            "Quantity": blank,
            "Unit Price": blank,
            "Scope Status": line["scope_status"],
            "OHQS Pack ID": line["pack_id"],
            "OHQS Item ID": line["item_id"],
        }
    if target == "quickbooks":
        return {
            "Product/Service Name": line["name"],
            "Type": item_type,
            "Category": line["category"],
            "Sales Description": line["description"],
            "Sales Price/Rate": blank,
            "Taxable": blank,
            "SKU": line["item_id"],
            "OHQS Pack ID": line["pack_id"],
            "OHQS Scope Status": line["scope_status"],
        }
    raise ValueError(f"Unknown CRM adapter target: {target!r}")


def export_to_crm_json(pack_or_id, target, *, locale="en", include_exclusions=True, status_overrides=None):
    adapter = get_crm_adapter(target)
    pack = _resolve_pack(pack_or_id)
    lines = build_normalized_scope_lines(
        pack,
        locale=locale,
        include_exclusions=include_exclusions,
        status_overrides=status_overrides,
    )
    return {
        "schema_version": "1.0",
        "standard": "OHQS",
        "adapter": adapter["id"],
        "display_name": adapter["display_name"],
        "pack_id": pack["pack_id"],
        "pack_version": pack.get("pack_version", 1),
        "locale": locale,
        "pricing_policy": "contractor_supplied_only_zero_invented_prices",
        "license": "MIT AND CC-BY-4.0",
        "interoperability_notice": INTEROP_NOTICE,
        "columns": adapter["columns"],
        "rows": [_map_line_to_row(line, target, False) for line in lines],
    }


def _sanitize_csv_cell(value):
    s = "" if value is None else str(value)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        s = "'" + s
    if any(c in s for c in (",", '"', "\r", "\n")):
        return '"' + s.replace('"', '""') + '"'
    return s


def export_to_crm_csv(pack_or_id, target, *, locale="en", include_exclusions=True, status_overrides=None):
    adapter = get_crm_adapter(target)
    lines = build_normalized_scope_lines(
        pack_or_id,
        locale=locale,
        include_exclusions=include_exclusions,
        status_overrides=status_overrides,
    )
    cols = adapter["columns"]
    out = [",".join(_sanitize_csv_cell(c) for c in cols)]
    for line in lines:
        row = _map_line_to_row(line, target, True)
        out.append(",".join(_sanitize_csv_cell(row[c]) for c in cols))
    return "\n".join(out) + "\n"


def build_webhook_payload(
    pack_or_id,
    *,
    locale="en",
    include_exclusions=True,
    status_overrides=None,
    variant_id=None,
    overlay_id=None,
    project_ref=None,
):
    if locale not in VALID_LOCALES:
        raise ValueError(f"Unsupported locale: {locale!r}")
    pack = _resolve_pack(pack_or_id)
    lines = build_normalized_scope_lines(
        pack,
        locale=locale,
        include_exclusions=include_exclusions,
        status_overrides=status_overrides,
    )
    selected_variant = None
    if variant_id is not None:
        found = next((v for v in (pack.get("material_system_variants") or []) if v.get("id") == variant_id), None)
        if found is None:
            raise ValueError(f"Unknown variant_id for {pack['pack_id']}: {variant_id!r}")
        lbl = found.get("label") or {}
        selected_variant = {
            "id": found["id"],
            "label": lbl.get(locale) or lbl.get("en") or _humanize_id(found["id"]),
        }
    city_overlay = None
    if overlay_id is not None:
        ov = get_city_overlay(overlay_id)
        city_overlay = {
            "overlay_id": ov["overlay_id"],
            "city": ov["city"],
            "state": ov["state"],
            "local_building_department": ov["local_building_department"],
            "checked_on": ov["checked_on"],
            "permit_required_summary": ov["permit_required_summary"].get(locale) or ov["permit_required_summary"]["en"],
            "source_urls": list(ov["source_urls"]),
            "public_disclaimer": ov["public_disclaimer"],
        }
    counts = {"included": 0, "excluded": 0, "optional": 0}
    for line in lines:
        counts[line["scope_status"]] += 1

    trade_slug = (pack.get("trade") or {}).get("public_slug") or pack["pack_id"].split(".")[0]
    return {
        "event": "ohqs.scope.exported",
        "schema_version": "1.0",
        "standard": "OHQS",
        "market_scope": "US",
        "project_ref": project_ref if isinstance(project_ref, str) else None,
        "pack_id": pack["pack_id"],
        "pack_version": pack.get("pack_version", 1),
        "trade_slug": trade_slug,
        "job_mode": pack.get("job_mode"),
        "complexity_tier": pack.get("complexity_tier"),
        "permit_relevance": pack.get("permit_relevance"),
        "locale": locale,
        "selected_variant": selected_variant,
        "city_overlay": city_overlay,
        "pricing_policy": "contractor_supplied_only_zero_invented_prices",
        "pii_included": False,
        "summary": {
            "total_line_items": len(lines),
            **counts,
        },
        "line_items": lines,
        "attribution": {
            "license": "CC-BY-4.0",
            "code_license": "MIT",
            "standard_url": "https://github.com/instabids/open-home-quote-standard",
        },
    }


def _unneutralize(val):
    if isinstance(val, str) and val.startswith("'") and len(val) > 1 and val[1] in ("=", "+", "-", "@", "\t", "\r"):
        return val[1:]
    return val


def _parse_optional_number(raw):
    s = ("" if raw is None else str(raw)).strip().replace(",", "")
    if not s or not re.match(r"^-?\d+(?:\.\d+)?$", s):
        return None
    val = float(s)
    return int(val) if val.is_integer() and "." not in s else val


def _infer_status(description, raw_status):
    norm = ("" if raw_status is None else str(raw_status)).strip().lower()
    if norm in VALID_STATUSES:
        return norm
    desc = ("" if description is None else str(description)).strip()
    if re.match(r"^\[(excluded|excluido)\]", desc, re.I):
        return "excluded"
    if re.match(r"^\[(optional|opcional)\]", desc, re.I):
        return "optional"
    return "included"


def import_from_crm_csv(target, csv_text):
    if not isinstance(csv_text, str):
        raise TypeError("Expected CSV string")
    adapter = get_crm_adapter(target)
    rows = [r for r in csv.reader(io.StringIO(csv_text)) if any(cell.strip() for cell in r)]
    if not rows:
        raise ValueError("CSV input is empty")
    headers = [h.strip() for h in rows[0]]
    cm = adapter["column_map"]

    def col_idx(key):
        col = cm.get(key)
        return headers.index(col) if col and col in headers else -1

    if col_idx("name") == -1 and col_idx("description") == -1:
        raise ValueError(f"CSV headers do not match {adapter['display_name']} adapter columns")

    line_items = []
    for cells in rows[1:]:
        def read(key):
            idx = col_idx(key)
            return _unneutralize(cells[idx]) if 0 <= idx < len(cells) else ""

        name = read("name").strip()
        description = read("description").strip()
        if not name and not description:
            continue
        scope_status = _infer_status(description, read("scope_status"))
        pack_id = read("pack_id").strip() or None
        item_id = read("item_id").strip() or None
        code = read("code").strip() or (f"{pack_id}:{item_id}" if pack_id and item_id else None)
        line_items.append(
            {
                "pack_id": pack_id,
                "item_id": item_id,
                "code": code,
                "name": name,
                "description": description,
                "category": read("category").strip() or None,
                "unit": read("unit").strip() or "",
                "quantity": _parse_optional_number(read("quantity")),
                "unit_cost": _parse_optional_number(read("unit_cost")),
                "unit_price": _parse_optional_number(read("unit_price")),
                "scope_status": scope_status,
            }
        )

    return {
        "schema_version": "1.0",
        "standard": "OHQS",
        "source_adapter": adapter["id"],
        "display_name": adapter["display_name"],
        "pii_included": False,
        "line_items": line_items,
    }


def main(argv=None):
    """CLI entrypoint for `ohqs-crm` / `python3 -m ohqs_schema.adapters`."""
    import argparse
    import json
    import sys

    parser = argparse.ArgumentParser(prog="ohqs-crm", description="OHQS v1 zero-dependency CRM import/export CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list-adapters", help="List supported U.S. contractor CRM/estimating adapters")

    p_exp = sub.add_parser("export", help="Export an OHQS 5-module pack to CRM CSV or JSON")
    p_exp.add_argument("--pack", required=True, help="OHQS pack_id (e.g. roof.replacement)")
    p_exp.add_argument("--target", required=True, help="CRM adapter id (e.g. jobber)")
    p_exp.add_argument("--format", choices=("csv", "json"), default="csv")
    p_exp.add_argument("--locale", choices=("en", "es"), default="en")
    p_exp.add_argument("--no-exclusions", action="store_true")
    p_exp.add_argument("--override", action="append", default=[], help="item_id=included|excluded|optional")

    p_wh = sub.add_parser("webhook", help="Build a PII-free Zapier/Make/n8n webhook JSON payload")
    p_wh.add_argument("--pack", required=True)
    p_wh.add_argument("--locale", choices=("en", "es"), default="en")
    p_wh.add_argument("--variant", dest="variant_id", default=None)
    p_wh.add_argument("--overlay", dest="overlay_id", default=None)
    p_wh.add_argument("--project-ref", dest="project_ref", default=None)
    p_wh.add_argument("--no-exclusions", action="store_true")
    p_wh.add_argument("--override", action="append", default=[])

    p_imp = sub.add_parser("import", help="Import a CRM CSV into normalized OHQS scope line items")
    p_imp.add_argument("--target", required=True)
    p_imp.add_argument("--file", default=None, help="CSV file path (reads stdin when omitted)")

    args = parser.parse_args(argv)

    def parse_overrides(raw_list):
        out = {}
        for pair in raw_list:
            if "=" not in pair or pair.startswith("="):
                raise ValueError(f"Expected --override item_id=status, got: {pair!r}")
            k, v = pair.split("=", 1)
            out[k] = v
        return out

    if args.command == "list-adapters":
        sys.stdout.write(json.dumps(list_crm_adapters(), indent=2, ensure_ascii=False) + "\n")
        return 0
    if args.command == "export":
        overrides = parse_overrides(args.override)
        if args.format == "csv":
            sys.stdout.write(
                export_to_crm_csv(
                    args.pack,
                    args.target,
                    locale=args.locale,
                    include_exclusions=not args.no_exclusions,
                    status_overrides=overrides,
                )
            )
        else:
            doc = export_to_crm_json(
                args.pack,
                args.target,
                locale=args.locale,
                include_exclusions=not args.no_exclusions,
                status_overrides=overrides,
            )
            sys.stdout.write(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
        return 0
    if args.command == "webhook":
        overrides = parse_overrides(args.override)
        doc = build_webhook_payload(
            args.pack,
            locale=args.locale,
            include_exclusions=not args.no_exclusions,
            status_overrides=overrides,
            variant_id=args.variant_id,
            overlay_id=args.overlay_id,
            project_ref=args.project_ref,
        )
        sys.stdout.write(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
        return 0
    if args.command == "import":
        if args.file:
            with open(args.file, encoding="utf-8") as fh:
                csv_text = fh.read()
        else:
            csv_text = sys.stdin.read()
        doc = import_from_crm_csv(args.target, csv_text)
        sys.stdout.write(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
