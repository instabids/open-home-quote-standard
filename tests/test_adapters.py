import re
from unittest import TestCase

from ohqs_schema.adapters import (
    INTEROP_NOTICE,
    build_normalized_scope_lines,
    build_webhook_payload,
    export_to_crm_csv,
    export_to_crm_json,
    get_crm_adapter,
    import_from_crm_csv,
    list_crm_adapters,
)

ALL_TARGETS = [
    "jobber",
    "housecall_pro",
    "servicetitan",
    "buildertrend",
    "contractor_foreman",
    "roofr",
    "quickbooks",
]


class CrmAdaptersTest(TestCase):
    def test_adapter_registry(self):
        adapters = list_crm_adapters()
        self.assertEqual([a["id"] for a in adapters], ALL_TARGETS)
        self.assertIn("not affiliated with, endorsed by, or sponsored by", INTEROP_NOTICE)
        for target in ALL_TARGETS:
            spec = get_crm_adapter(target)
            self.assertEqual(spec["id"], target)
            self.assertGreaterEqual(len(spec["columns"]), 9)
            spec["columns"].clear()
            self.assertGreaterEqual(len(get_crm_adapter(target)["columns"]), 9)
        with self.assertRaises(ValueError):
            get_crm_adapter("unknown_crm")

    def test_normalized_scope_lines_and_blank_pricing(self):
        lines = build_normalized_scope_lines(
            "roof.replacement",
            locale="en",
            status_overrides={"decking_inspection_and_repair_unit": "optional"},
        )
        self.assertGreater(len(lines), 5)
        self.assertTrue(any(l["scope_status"] == "included" for l in lines))
        self.assertTrue(any(l["scope_status"] == "excluded" and l["description"].startswith("[EXCLUDED] ") for l in lines))
        opt = next(l for l in lines if l["item_id"] == "decking_inspection_and_repair_unit")
        self.assertEqual(opt["scope_status"], "optional")
        self.assertTrue(opt["description"].startswith("[OPTIONAL] "))
        for line in lines:
            self.assertIsNone(line["unit_cost"])
            self.assertIsNone(line["unit_price"])
            self.assertIsNone(line["quantity"])
            self.assertIsNone(line["taxable"])
            self.assertIsNone(re.search(r"\$\d", line["description"]))
        es_lines = build_normalized_scope_lines("roof.replacement", locale="es")
        self.assertTrue(any(l["scope_status"] == "excluded" and l["description"].startswith("[EXCLUIDO] ") for l in es_lines))
        with self.assertRaises(ValueError):
            build_normalized_scope_lines("roof.replacement", locale="fr")

    def test_all_targets_export_and_round_trip(self):
        price_keys = {
            "Unit Cost", "Unit Price", "Price", "MemberPrice", "AddOnPrice",
            "Owner Price", "Markup", "Sales Price/Rate", "unit_cost", "unit_price",
            "Taxable", "taxable", "Quantity",
        }
        for target in ALL_TARGETS:
            exp_json = export_to_crm_json("roof.replacement", target, locale="en")
            self.assertEqual(exp_json["adapter"], target)
            self.assertEqual(exp_json["pricing_policy"], "contractor_supplied_only_zero_invented_prices")
            self.assertGreater(len(exp_json["rows"]), 5)
            for row in exp_json["rows"]:
                for k, v in row.items():
                    if k in price_keys:
                        self.assertIsNone(v, f"{target}.{k} must be None")
            csv_text = export_to_crm_csv("roof.replacement", target, locale="en")
            self.assertIsNone(re.search(r"\$\d", csv_text))
            imported = import_from_crm_csv(target, csv_text)
            self.assertEqual(imported["source_adapter"], target)
            self.assertFalse(imported["pii_included"])
            self.assertEqual(len(imported["line_items"]), len(exp_json["rows"]))
            self.assertTrue(any(l["scope_status"] == "included" for l in imported["line_items"]))
            self.assertTrue(any(l["scope_status"] == "excluded" for l in imported["line_items"]))
            for item in imported["line_items"]:
                self.assertEqual(item["pack_id"], "roof.replacement")
                self.assertIsNone(item["unit_price"])
                self.assertIsNone(item["unit_cost"])

    def test_webhook_and_csv_formula_neutralization(self):
        payload = build_webhook_payload(
            "roof.replacement",
            locale="en",
            variant_id="architectural_asphalt_shingles",
            overlay_id="fl-lighthouse-point__roof",
            project_ref="EST-2026-0099",
        )
        self.assertEqual(payload["event"], "ohqs.scope.exported")
        self.assertEqual(payload["market_scope"], "US")
        self.assertFalse(payload["pii_included"])
        self.assertEqual(payload["project_ref"], "EST-2026-0099")
        self.assertEqual(payload["selected_variant"]["id"], "architectural_asphalt_shingles")
        self.assertEqual(payload["city_overlay"]["overlay_id"], "fl-lighthouse-point__roof")
        self.assertIn("not legal advice", payload["city_overlay"]["public_disclaimer"])
        self.assertEqual(
            payload["summary"]["total_line_items"],
            payload["summary"]["included"] + payload["summary"]["excluded"] + payload["summary"]["optional"],
        )

        synthetic = {
            "pack_id": "custom.repair",
            "pack_version": 1,
            "job_mode": "repair",
            "trade": {"public_slug": "custom"},
            "scope_items": [
                {"id": "eq_test", "importance": "core", "kind": "work", "public_text": {"en": '=SUM(A1:A2), "quoted"', "es": "+cmd"}},
                {"id": "plus_test", "importance": "core", "kind": "work", "public_text": {"en": "+1+1", "es": "+1+1"}},
                {"id": "minus_test", "importance": "core", "kind": "work", "public_text": {"en": "-2+3", "es": "-2+3"}},
                {"id": "at_test", "importance": "core", "kind": "work", "public_text": {"en": "@SUM(B1:B2)", "es": "@SUM(B1:B2)"}},
            ],
            "exclusions": [],
        }
        csv_text = export_to_crm_csv(synthetic, "jobber", locale="en")
        self.assertIn('"\'=SUM(A1:A2), ""quoted"""', csv_text)
        self.assertIn("'+1+1", csv_text)
        self.assertIn("'-2+3", csv_text)
        self.assertIn("'@SUM(B1:B2)", csv_text)
        parsed = import_from_crm_csv("jobber", csv_text)
        self.assertEqual(parsed["line_items"][0]["description"], '=SUM(A1:A2), "quoted"')
        self.assertEqual(parsed["line_items"][1]["description"], "+1+1")
        self.assertEqual(parsed["line_items"][2]["description"], "-2+3")
        self.assertEqual(parsed["line_items"][3]["description"], "@SUM(B1:B2)")

    def test_full_catalog_matrix_and_cli(self):
        import json
        import subprocess
        import sys
        from ohqs_schema import get_schema, list_five_module_packs

        schema = get_schema("crm_webhook")
        self.assertFalse(schema["additionalProperties"])
        packs = list_five_module_packs()
        self.assertEqual(len(packs), 250)
        matrix_count = 0
        for row in packs:
            pid = row["pack_id"]
            wh = build_webhook_payload(pid, locale="en", project_ref="REF-MATRIX")
            self.assertEqual(wh["market_scope"], "US")
            self.assertFalse(wh["pii_included"])
            for target in ALL_TARGETS:
                for locale in ("en", "es"):
                    csv_text = export_to_crm_csv(pid, target, locale=locale)
                    self.assertIsNone(re.search(r"\$\d", csv_text))
                    imp = import_from_crm_csv(target, csv_text)
                    self.assertEqual(len(imp["line_items"]), len(wh["line_items"]))
                    self.assertEqual(imp["line_items"][0]["pack_id"], pid)
                    self.assertIsNone(imp["line_items"][0]["unit_price"])
                    matrix_count += 1
        self.assertEqual(matrix_count, 250 * 7 * 2)

        list_out = json.loads(
            subprocess.check_output([sys.executable, "-m", "ohqs_schema.adapters", "list-adapters"], text=True)
        )
        self.assertEqual(len(list_out), 7)
        csv_cli = subprocess.check_output(
            [sys.executable, "-m", "ohqs_schema.adapters", "export", "--pack", "roof.replacement", "--target", "jobber"],
            text=True,
        )
        imp_cli = json.loads(
            subprocess.check_output(
                [sys.executable, "-m", "ohqs_schema.adapters", "import", "--target", "jobber"],
                input=csv_cli,
                text=True,
            )
        )
        self.assertEqual(imp_cli["source_adapter"], "jobber")
        self.assertGreater(len(imp_cli["line_items"]), 5)
        wh_cli = json.loads(
            subprocess.check_output(
                [sys.executable, "-m", "ohqs_schema.adapters", "webhook", "--pack", "roof.replacement", "--project-ref", "CLI-1"],
                text=True,
            )
        )
        self.assertEqual(wh_cli["project_ref"], "CLI-1")
        self.assertEqual(wh_cli["market_scope"], "US")
