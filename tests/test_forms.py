from unittest import TestCase
from urllib.parse import urlparse
from ohqs_schema import (
    get_city_overlay,
    get_five_module_pack,
    get_form,
    get_schema,
    list_city_overlays,
    list_five_module_packs,
    list_forms,
    visible_questions,
)


class Forms(TestCase):
    def test_snapshot(self):
        records = list_forms()
        self.assertEqual(len(records), 250)
        self.assertEqual(len({r["pack_id"] for r in records}), 250)
        count = 0
        for row in records:
            self.assertIn(row["complexity_tier"], {"light", "standard", "heavy"})
            self.assertIn(row["permit_relevance"], {"none", "conditional", "typical"})
            form = get_form(row["pack_id"])
            self.assertEqual(form["job_mode"], form["pack_id"].split(".")[1])
            self.assertEqual(form["complexity_tier"], row["complexity_tier"])
            self.assertEqual(form["permit_relevance"], row["permit_relevance"])
            order, seen = 0, set()
            for q in form["questions"]:
                self.assertGreater(q["order"], order)
                self.assertNotIn(q["id"], seen)
                if "when" in q:
                    self.assertIn(q["when"]["question"], seen)
                for pair in [q["label"], q["ask"], *q["answer"].get("options", [])]:
                    self.assertTrue(pair["en"] and pair["es"])
                order = q["order"]
                seen.add(q["id"])
                count += 1
            form["questions"].clear()
            self.assertTrue(get_form(row["pack_id"])["questions"])
        self.assertEqual(count, 1036)
        self.assertFalse(get_schema()["additionalProperties"])
        with self.assertRaises(KeyError):
            get_form("unknown")
        with self.assertRaises(ValueError):
            get_schema("unknown")

    def test_bilingual_condition(self):
        def visible(value):
            questions = visible_questions("water_heater.repair", {"repair_symptom": value})
            return "leak_source_area" in {q["id"] for q in questions}

        for value in ("Leaking water", "Fuga de agua", "water on the floor!"):
            self.assertTrue(visible(value))
        for value in ("bleak", "No hot water or lukewarm", None, ""):
            self.assertFalse(visible(value))

    def test_city_overlays(self):
        overlays = list_city_overlays()
        self.assertEqual(len(overlays), 77)
        self.assertEqual(len({o["overlay_id"] for o in overlays}), 77)
        self.assertIn("fl-tampa__work-exempt-and-express-permits", {o["overlay_id"] for o in overlays})
        self.assertIn("az-phoenix__work-exempt-from-permit-building-and-electrical", {o["overlay_id"] for o in overlays})
        pack_ids = {f["pack_id"] for f in list_forms()}
        allowed_states = {
            "AK", "AL", "AR", "AZ", "CA", "CO", "DC", "DE", "FL", "GA",
            "HI", "IA", "IL", "IN", "KS", "KY", "LA", "MA", "MD", "ME",
            "MI", "MN", "MO", "MS", "MT", "NC", "ND", "NE", "NH", "NM",
            "NV", "NY", "OH", "OK", "OR", "PA", "SC", "SD", "TN", "TX",
            "VA", "VT", "WA", "WI", "WV", "WY",
        }
        self.assertEqual(len({o["state"] for o in overlays}), 46)
        lhp_count = sum(1 for o in overlays if o["city"] == "Lighthouse Point" and o["state"] == "FL")
        austin_count = sum(1 for o in overlays if o["city"] == "Austin" and o["state"] == "TX")
        seattle_count = sum(1 for o in overlays if o["city"] == "Seattle" and o["state"] == "WA")
        vegas_count = sum(1 for o in overlays if o["city"] == "Las Vegas" and o["state"] == "NV")
        rochester_count = sum(1 for o in overlays if o["city"] == "Rochester" and o["state"] == "NY")
        self.assertEqual(lhp_count, 8)
        self.assertEqual(austin_count, 3)
        self.assertEqual(seattle_count, 4)
        self.assertEqual(vegas_count, 2)
        self.assertEqual(rochester_count, 2)

        for row in overlays:
            self.assertIn(row["state"], allowed_states)
            overlay = get_city_overlay(row["overlay_id"])
            self.assertEqual(overlay["license"], "CC-BY-4.0")
            self.assertTrue(overlay["permit_required_summary"]["en"] and overlay["permit_required_summary"]["es"])
            self.assertTrue(all(q.get("source_id") and q.get("quote") for q in overlay["verbatim_quotes"]))
            self.assertGreaterEqual(len(overlay["source_urls"]), 1)
            for u in overlay["source_urls"]:
                host = urlparse(u).hostname or ""
                self.assertTrue(host.endswith(".gov") or host.endswith(".fl.us") or host in {"flrules.org", "www.davenportiowa.com", "www.houstonpermittingcenter.org", "dallascityhall.com", "www.denvergov.org"})
            for pid in overlay["pack_ids"]:
                self.assertIn(pid, pack_ids)
            self.assertIn("not legal advice", overlay["public_disclaimer"])
            self.assertIn(
                "InstaBids does not check, verify, or require contractor licenses or insurance.",
                overlay["public_disclaimer"],
            )
            overlay["submittal_checklist"].clear()
            self.assertTrue(get_city_overlay(row["overlay_id"])["submittal_checklist"])

        with self.assertRaises(KeyError):
            get_city_overlay("unknown")

    def test_five_module_packs(self):
        packs = list_five_module_packs()
        self.assertEqual(len(packs), 250)
        self.assertEqual(len({p["pack_id"] for p in packs}), 250)
        for row in packs:
            self.assertGreater(row["variants_count"], 0)
            pack = get_five_module_pack(row["pack_id"])
            self.assertEqual(pack["license"], "CC-BY-4.0")
            self.assertGreater(len(pack["material_system_variants"]), 0)
            self.assertGreater(len(pack["site_measurements"]), 0)
            self.assertGreater(len(pack["scope_items"]), 0)
            pack["scope_items"].clear()
            self.assertTrue(get_five_module_pack(row["pack_id"])["scope_items"])
        with self.assertRaises(KeyError):
            get_five_module_pack("unknown")

    def test_physical_safety_all_fields(self):
        import json, re
        unsafe = re.compile(
            r"(?<!never\s)(?<!not\s)(?<!don't\s)(?:open\s+(?:only\s+)?the\s+(?:hinged\s+)?(?:outer\s+)?(?:hinged\s+)?(?:panel|breaker|door)|open\s+the\s+panel|open\s+the\s+breaker|remove\s+the\s+panel\s+cover)"
            r"|inside\s+the\s+breaker"
            r"|(?<!nunca\s)(?<!no\s)(?<!sin\s)(?:abra\s+(?:solo\s+)?la\s+puerta|abrir\s+(?:la\s+puerta\s+del\s+|el\s+)?panel)"
            r"|dentro\s+del\s+panel"
            r"|walk\s+slowly\s+from\s+the\s+leak\s+origin\s+through\s+every\s+wet\s+room"
            r"|recorra\s+lentamente\s+desde\s+el\s+origen\s+de\s+la\s+fuga\s+por\s+cada\s+habitaci"
            r"|with\s+outer\s+door\s+open|con\s+la\s+puerta\s+abatible\s+abierta"
            r"|read\s+the\s+(?:rating|number)\s+(?:stamped|printed)\s+on\s+the\s+main\s+(?:breaker|shutoff)"
            r"|lea\s+el\s+(?:valor|número)\s+(?:grabado|impreso)\s+en\s+(?:la\s+palanca\s+del|el)\s+interruptor\s+principal"
            r"|count\s+breaker\s+handles\s+visible\s+inside\s+the\s+outer\s+door"
            r"|cuente\s+los\s+interruptores\s+visibles\s+dentro\s+de\s+la\s+puerta\s+exterior"
            r"|printed\s+on\s+top\s+switch|if\s+visible\s+on\s+handle|if\s+printed\s+on\s+main\s+breaker"
            r"|brand\s+on\s+the\s+panel\s+door\s+label",
            re.I,
        )
        for row in list_forms():
            form = get_form(row["pack_id"])
            ser = json.dumps(form, ensure_ascii=False)
            self.assertIsNone(unsafe.search(ser), f"Unsafe §3.5 prompt in form {row['pack_id']}")
        for row in list_five_module_packs():
            pack = get_five_module_pack(row["pack_id"])
            ser = json.dumps(pack, ensure_ascii=False)
            self.assertIsNone(unsafe.search(ser), f"Unsafe §3.5 prompt in 5-module pack {row['pack_id']}")
        wd = json.dumps(get_five_module_pack("water_damage_restoration.repair"), ensure_ascii=False)
        self.assertIn("never step into standing water near outlets or appliances", wd)
        ep = json.dumps(get_five_module_pack("electrical_panel.repair"), ensure_ascii=False)
        self.assertIn("never open the panel door", ep)

    def test_citation_cff(self):
        from pathlib import Path
        cff = (Path(__file__).resolve().parent.parent / "CITATION.cff").read_text(encoding="utf-8")
        self.assertIn("cff-version: 1.2.0", cff)
        self.assertIn('version: "1.22.0"', cff)
        self.assertIn("InstaBids Labs, Inc.", cff)
