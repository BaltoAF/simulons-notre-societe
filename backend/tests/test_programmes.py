"""Programmes des candidats : chaque fiche est complète, citée, et ses mesures chiffrées se traduisent en règles valides."""
import re

from fastapi.testclient import TestClient

from app import programmes
from app.main import app
from app.model_store import get_store

DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def test_chaque_fiche_est_complete_et_valide():
    store = get_store()
    fiches = programmes.charger()
    assert fiches, "aucune fiche de programme"
    for d in fiches:
        c, p = d.get("candidat") or {}, d.get("programme") or {}
        ou = d["fichier"]
        assert c.get("nom") and c.get("parti") is not None and c.get("candidature") in ("declaree", "retiree"), ou
        assert (c.get("source_candidature") or {}).get("url", "").startswith("https://"), ou
        assert p.get("statut") in programmes.STATUTS, ou
        if p["statut"] != "aucun":
            assert p.get("url", "").startswith("https://") and p.get("titre"), ou
        assert DATE.match(str(p.get("consulte_le", ""))), ou
        for m in d.get("mesures") or []:
            assert (m.get("citation") or "").strip() and m.get("emplacement"), ou
        for m in d.get("non_chiffrees") or []:
            assert (m.get("citation") or "").strip() and m.get("raison"), ou
        x = programmes.detail(store, d)
        assert not x["erreurs"], (ou, x["erreurs"])
        # chaque valeur chiffrée reste dans les bornes de sa règle (sinon le simulateur la refuserait)
        for rid, v in x["overrides"].items():
            b = store.regles[rid].get("bornes")
            if b and isinstance(v, (int, float)):
                assert b[0] <= v <= b[1], (ou, rid, v, b)


def test_conversions_d_unites():
    store = get_store()
    smic = store.rule_value("travail.smic.horaire_brut")
    net = store.rule_value("travail.smic.mensuel_net_indicatif")
    ch, conv = programmes._valeur(store, {"regle": "travail.smic.horaire_brut", "valeur_programme": net, "unite_programme": "smic_net_mensuel"})
    assert abs(ch["travail.smic.horaire_brut"] - smic) < 0.02 and "net" in conv
    ch, _ = programmes._valeur(store, {"regle": "retraites.age_legal", "valeur_programme": 62, "unite_programme": "age_toutes_generations"})
    assert ch and all(v == 62 for v in ch.values()) and programmes.AGE_TERME in ch
    mission = next(k for k in store.regles if k.startswith("budget.etat.mission.defense"))
    ch, _ = programmes._valeur(store, {"regle": mission, "valeur_programme": 3, "unite_programme": "variation"})
    assert abs(ch[mission] - store.rule_value(mission) - 3) < 1e-9


def test_api_liste_alphabetique():
    with TestClient(app) as c:
        lst = c.get("/api/programmes").json()["programmes"]
        assert lst
        noms = [programmes._tri(x["candidat"].get("nom_tri") or x["candidat"]["nom"]) for x in lst]
        assert noms == sorted(noms)
        d = c.get(f"/api/programmes/{lst[0]['id']}").json()
        assert d["candidat"]["nom"] == lst[0]["candidat"]["nom"]
        assert c.get("/api/programmes/inconnu").status_code == 404


def test_chaque_declare_a_sa_fiche():
    """Neutralité : chaque personne de la liste des déclarés a sa fiche, et aucune fiche n'est hors de la liste."""
    attendus = set(programmes.meta().get("candidats") or [])
    presents = {d["id"] for d in programmes.charger()}
    assert attendus, "liste des déclarés vide"
    assert not attendus - presents, f"fiches manquantes : {sorted(attendus - presents)}"
    assert not presents - attendus, f"fiches hors de la liste : {sorted(presents - attendus)}"


def test_photos_libres_et_creditees():
    """Une photo n'est affichée qu'avec son auteur, sa licence et sa source ; le fichier existe, au même format pour tous."""
    from pathlib import Path
    public = Path(__file__).resolve().parents[2] / "frontend" / "public"
    for d in programmes.charger():
        ph = d.get("photo")
        if not ph:
            continue
        ou = d["fichier"]
        assert ph.get("fichier") == f"candidats/{d['id']}.jpg", ou
        assert (public / ph["fichier"]).is_file(), ou
        assert ph.get("auteur") and ph.get("licence"), ou
        assert ph.get("source", "").startswith("https://commons.wikimedia.org/"), ou
        assert DATE.match(str(ph.get("consulte_le", ""))), ou
