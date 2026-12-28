from unittest import TestCase
from ohqs_schema import get_form, get_schema, list_forms, visible_questions


class Forms(TestCase):
    def test_snapshot(self):
        records = list_forms()
        self.assertEqual(len(records), 47)
        self.assertEqual(len({r["pack_id"] for r in records}), 47)
        count = 0
        for row in records:
            form = get_form(row["pack_id"])
            self.assertEqual(form["job_mode"], form["pack_id"].split(".")[1])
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
        self.assertEqual(count, 152)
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
