"""Programmes des candidats à l'élection présidentielle (model/programmes/*.yaml).

Chaque fiche cite le programme officiel mot pour mot ; seules les mesures qui se traduisent sans interprétation en une
règle simulable sont chiffrées. Ce module lit les fiches, vérifie chaque règle et chaque valeur, et calcule les
changements à simuler (dans l'unité des règles). Neutralité : toutes les fiches sont traitées de la même façon et
présentées dans l'ordre alphabétique du nom de famille.
"""
from __future__ import annotations

import unicodedata
from pathlib import Path
from typing import Any

import yaml

from .config import MODEL_DIR

DOSSIER = Path(MODEL_DIR) / "programmes"
STATUTS = {"complet": "Programme complet publié", "premieres_propositions": "Premières propositions publiées",
           "aucun": "Pas encore de programme publié"}
AGE_PREFIXE = "retraites.age_legal."
AGE_TERME = AGE_PREFIXE + "generation_1969_et_apres"


def _tri(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def charger() -> list[dict]:
    fiches = []
    for f in sorted(DOSSIER.glob("*.yaml")):
        if f.name.startswith("_"):
            continue
        d = yaml.safe_load(f.read_text(encoding="utf-8")) or {}
        d["id"] = f.stem
        d["fichier"] = f"model/programmes/{f.name}"
        fiches.append(d)
    fiches.sort(key=lambda d: _tri(str((d.get("candidat") or {}).get("nom_tri") or (d.get("candidat") or {}).get("nom") or d["id"])))
    return fiches


def _valeur(store, m: dict, deja: dict[str, Any] | None = None) -> tuple[dict[str, Any], str | None]:
    """Changements de règles d'une mesure (dans l'unité des règles), et l'explication d'une éventuelle conversion.
    `deja` : changements des mesures précédentes du même programme (deux hausses d'une même mission s'additionnent)."""
    rid, unite = m.get("regle"), m.get("unite_programme")
    if unite == "age_toutes_generations" or rid == "retraites.age_legal":
        age = float(m.get("valeur_programme", m.get("valeur")))
        out = {}
        for k, r in store.regles.items():
            if not k.startswith(AGE_PREFIXE) or not isinstance(r.get("valeur"), (int, float)):
                continue
            # une baisse vaut pour toutes les générations pas encore parties ; une hausse, pour l'âge « à terme »
            if age < r["valeur"] or (k == AGE_TERME and age != r["valeur"]):
                out[k] = age
        return out, f"Âge légal de {age:g} ans appliqué à toutes les générations concernées."
    actuelle = store.rule_value(rid)
    if unite in ("smic_net_mensuel", "smic_brut_mensuel"):
        ref = store.rule_value("travail.smic.mensuel_net_indicatif" if unite == "smic_net_mensuel" else "travail.smic.mensuel_brut_35h")
        if not ref or not actuelle:
            raise ValueError(f"conversion impossible ({unite})")
        cible = float(m["valeur_programme"])
        v = round(actuelle * cible / ref, 2)
        quoi = "net" if unite == "smic_net_mensuel" else "brut"
        return {rid: v}, (f"{cible:g} € {quoi}s par mois pour 35 h, soit environ {v:g} € bruts de l'heure "
                          f"(même rapport qu'aujourd'hui entre le SMIC horaire brut, {actuelle:g} €, et le SMIC mensuel {quoi}, {ref:g} €).")
    if unite == "variation":
        if not isinstance(actuelle, (int, float)):
            raise ValueError("variation sur une règle non numérique")
        d = float(m["valeur_programme"])
        base = (deja or {}).get(rid, actuelle)
        return {rid: round(base + d, 4)}, (f"{'+' if d >= 0 else '−'}{abs(d):g} ajouté à la valeur actuelle ({actuelle:g})"
                                           + (f", en plus d'une autre mesure du programme sur la même règle." if base != actuelle else "."))
    if unite:
        raise ValueError(f"unité de programme inconnue : {unite}")
    return {rid: m["valeur"]}, None


def detail(store, d: dict) -> dict:
    """Fiche prête à afficher : mesures avec leurs changements, erreurs éventuelles, et changements à simuler."""
    overrides: dict[str, Any] = {}
    mesures, erreurs = [], []
    for i, m in enumerate(d.get("mesures") or []):
        try:
            ch, conv = _valeur(store, m, overrides)
            for k in ch:
                if k not in store.regles:
                    raise ValueError(f"règle inconnue : {k}")
            overrides.update(ch)
            r = store.regles.get(m.get("regle")) or {}
            mesures.append({**m, "changements": ch, "conversion": conv, "titre_regle": r.get("titre") or "Âge légal de départ à la retraite",
                            "unite": r.get("unite", "ans"), "avant": r.get("valeur") if r else None})
        except (ValueError, KeyError, TypeError) as e:
            erreurs.append(f"mesure {i + 1} : {e}")
    c, p = d.get("candidat") or {}, d.get("programme") or {}
    return {"id": d["id"], "fichier": d["fichier"], "candidat": c, "programme": {**p, "statut_libelle": STATUTS.get(p.get("statut"), "")},
            "photo": d.get("photo"), "mesures": mesures, "non_chiffrees": d.get("non_chiffrees") or [], "non_chiffrees_note": d.get("non_chiffrees_note"),
            "overrides": overrides, "erreurs": erreurs}


def meta() -> dict:
    f = DOSSIER / "_liste.yaml"
    return yaml.safe_load(f.read_text(encoding="utf-8")) if f.exists() else {}


def liste(store) -> list[dict]:
    out = []
    for d in charger():
        x = detail(store, d)
        out.append({"id": x["id"], "candidat": x["candidat"], "programme": x["programme"], "photo": x["photo"],
                    "nb_mesures_chiffrees": len(x["mesures"]), "nb_non_chiffrees": len(x["non_chiffrees"])})
    return out
