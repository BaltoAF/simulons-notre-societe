# Programmes des candidats à l'élection présidentielle de 2027

Une fiche par personne déclarée candidate (`<identifiant>.yaml`). Le site ne choisit aucun camp (charte, principe 3) :
toutes les fiches suivent exactement les mêmes règles, et les candidats sont présentés dans l'ordre alphabétique de leur
nom de famille.

## Règles de rédaction (identiques pour tous)

1. **Seul le programme officiel compte** : le document publié par le candidat ou son parti (site de campagne, livret PDF,
   livre-programme). Jamais un article de presse, un entretien, un sondage ou une analyse tierce.
2. **Citation mot pour mot** : chaque mesure reprend la phrase exacte du programme, avec son emplacement (page, chapitre,
   numéro de mesure). Une phrase reformulée n'est pas une citation.
3. **Une mesure n'est chiffrée par le site que si elle se traduit sans interprétation** en une valeur d'une règle que le
   site sait simuler (liste : `/api/regles?simulable=true`). Exemples : « TVA à 5,5 % sur l'énergie » n'est pas le taux
   réduit tout entier (non chiffrée) ; « porter le SMIC à 1 600 € net » se traduit en SMIC (chiffrée, conversion
   expliquée) ; « augmenter le budget des armées » sans montant n'est pas chiffrée.
4. **Exhaustivité** : toutes les mesures du programme qui touchent une règle simulable sont reprises, celles qui
   coûtent comme celles qui rapportent (une mesure de financement oubliée fausserait le résultat).
5. **Le reste n'est pas résumé** : la fiche dit combien de mesures le programme compte, s'il est connu, et renvoie au
   document. Aucune sélection de mesures « importantes ».
6. **Dates** : date de déclaration de candidature, date de publication du programme, date de consultation.

## Format

```yaml
candidat:
  nom: Prénom Nom
  nom_tri: Nom            # pour l'ordre alphabétique
  parti: Nom du parti ou du mouvement
  candidature: declaree    # declaree | retiree
  declaree_le: "AAAA-MM-JJ"
  source_candidature:      # où la déclaration est rapportée (presse ou site du candidat)
    url: https://…
    editeur: …
programme:
  statut: complet          # complet | premieres_propositions | aucun
  titre: Titre officiel du document
  url: https://…           # adresse officielle (site du candidat ou de son parti)
  publie_le: "AAAA-MM-JJ"  # si connue
  consulte_le: "AAAA-MM-JJ"
  nombre_mesures: 258      # si le document le dit ; sinon absent
mesures:                   # celles que le site sait chiffrer
  - citation: "Phrase exacte du programme."
    emplacement: "Partie 2, chapitre 4, proposition 31"
    regle: travail.smic.horaire_brut
    valeur: 13.5           # dans l'unité de la règle…
    # … ou bien, quand le programme parle dans une autre unité (le serveur convertit) :
    # valeur_programme: 1600
    # unite_programme: smic_net_mensuel     # SMIC net mensuel (35 h) → SMIC horaire brut
    # unite_programme: variation            # « +3 milliards par an » : ajouté à la valeur actuelle
    # unite_programme: age_toutes_generations  # âge légal pour toutes les générations (règle : retraites.age_legal)
    note: "Précision utile, sans jugement (ex. : échéance annoncée, montant en fin de mandat)."
non_chiffrees_note: "Phrase neutre facultative : par exemple, le programme finance ses dépenses par des mesures que le site ne sait pas encore chiffrer (citées ci-dessous)."
non_chiffrees:             # seulement les mesures de financement ou d'économie qui touchent les mêmes postes, citées
  - citation: "…"
    emplacement: "…"
    raison: "Pas de règle correspondante sur le site" | "Montant non précisé" | …
```

Le serveur (`backend/app/programmes.py`) lit ces fiches, vérifie chaque règle et chaque valeur, et calcule les
changements à simuler. Les tests (`backend/tests/test_programmes.py`) refusent une fiche incomplète.

## Photos

Même règle pour tous : la photo est celle que retient l'article Wikipédia (français) de la personne, à condition qu'elle
soit sous licence libre sur Wikimedia Commons. Elle est recadrée en carré (tête et épaules), 256 × 256 px, enregistrée dans
`frontend/public/candidats/<id>.jpg`, et le bloc `photo` de la fiche donne l'auteur, la licence, son lien et la page
Commons ; le site affiche ce crédit sous le portrait. Sans photo libre (pas d'article, ou image non libre), pas de bloc
`photo` : le site affiche les initiales, au même format. Jamais de photo de site de campagne ou de presse (droits réservés).
