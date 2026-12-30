"""Read-only Open Home Quote Standard form definitions and city overlays, without network requests."""

import json
import re
from copy import deepcopy
from importlib.resources import files

__all__ = [
    "get_form",
    "list_forms",
    "get_schema",
    "visible_questions",
    "list_city_overlays",
    "get_city_overlay",
    "list_five_module_packs",
    "get_five_module_pack",
]
__version__ = "1.22.0"


def _read(name):
    return json.loads(files(__package__).joinpath(name).read_text(encoding="utf-8"))


_CATALOG = {record["pack_id"]: record for record in _read("forms.json")}
_OVERLAYS = {record["overlay_id"]: record for record in _read("city-overlays.v1.json")["overlays"]}
_FIVE_MODULE_PACKS = {record["pack_id"]: record for record in _read("five-module-packs.v1.json")["packs"]}


def get_schema(kind="form"):
    """Return a fresh JSON Schema for a public form, compatible source pack, or CRM webhook payload."""
    if kind == "crm_webhook":
        return _read("crm-webhook.v1.schema.json")
    if kind not in ("pack", "form"):
        raise ValueError("Expected form, pack, or crm_webhook")
    return _read(kind + ".v1.schema.json")


def list_forms():
    """Return metadata, ordered by pack id."""
    names = ("pack_id", "pack_version", "job_mode", "complexity_tier", "permit_relevance", "reviewed_on", "trade")
    return [{k: deepcopy(row[k]) for k in names if k in row} for row in _CATALOG.values()]


def get_form(pack_id):
    """Return a copy. Unknown pack identifiers raise KeyError."""
    if not isinstance(pack_id, str) or pack_id not in _CATALOG:
        raise KeyError("Unknown pack_id")
    return deepcopy(_CATALOG[pack_id])


def list_city_overlays():
    """Return metadata for published flagship municipal permit overlays."""
    names = (
        "overlay_id",
        "city",
        "state",
        "county",
        "trade_slug",
        "pack_ids",
        "local_building_department",
        "checked_on",
    )
    return [{k: deepcopy(row[k]) for k in names} for row in _OVERLAYS.values()]


def get_city_overlay(overlay_id):
    """Return a copy of one published municipal permit overlay."""
    if not isinstance(overlay_id, str) or overlay_id not in _OVERLAYS:
        raise KeyError("Unknown overlay_id")
    return deepcopy(_OVERLAYS[overlay_id])


def list_five_module_packs():
    """Return summary metadata for published 5-module trade packs."""
    return [
        {
            "pack_id": row["pack_id"],
            "pack_version": row["pack_version"],
            "blueprint_version": row["blueprint_version"],
            "job_mode": row["job_mode"],
            "complexity_tier": row.get("complexity_tier"),
            "permit_relevance": row.get("permit_relevance"),
            "trade": deepcopy(row["trade"]),
            "reviewed_on": row["reviewed_on"],
            "variants_count": len(row["material_system_variants"]),
            "photos_count": len(row["photos"]),
            "site_measurements_count": len(row["site_measurements"]),
            "scope_items_count": len(row["scope_items"]),
            "questions_count": len(row["questions"]),
            "exclusions_count": len(row["exclusions"]),
        }
        for row in _FIVE_MODULE_PACKS.values()
    ]


def get_five_module_pack(pack_id):
    """Return a copy of one published 5-module trade pack."""
    if not isinstance(pack_id, str) or pack_id not in _FIVE_MODULE_PACKS:
        raise KeyError("Unknown five-module pack_id")
    return deepcopy(_FIVE_MODULE_PACKS[pack_id])


def _tokens(value):
    return " " + re.sub(r"[\W_]+", " ", value.lower()).strip() + " "


def visible_questions(pack_id, answers=None):
    """Resolve conditional fields against earlier visible answers in memory."""
    if answers is None:
        answers = {}
    if not isinstance(answers, dict):
        raise TypeError("Expected answers keyed by question id")
    seen = {}
    for question in get_form(pack_id)["questions"]:
        rule = question.get("when")
        if rule:
            parent = seen.get(rule["question"])
            answer = answers.get(rule["question"])
            if not parent or not isinstance(answer, str) or not answer.strip():
                continue
            options = parent["answer"].get("options", [])
            text = _tokens(next((o["en"] for o in options if answer in (o["en"], o["es"])), answer))
            if not any(_tokens(phrase) in text for phrase in rule["any_of"]):
                continue
        seen[question["id"]] = question
    return list(seen.values())
