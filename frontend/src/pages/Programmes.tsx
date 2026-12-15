// Présidentielle 2027 : les programmes officiels des personnes candidates, et leurs effets chiffrés par le site.
// Neutralité (charte, principe 3) : mêmes règles pour tous (model/programmes/LISEZMOI.md), ordre alphabétique du nom,
// citations mot pour mot du programme officiel, et ce que le site ne sait pas chiffrer est dit.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, ExternalLink, FileText, Landmark, Quote } from 'lucide-react'
import { api, type IndicateursCles, type Rapport, type Valeur } from '../lib/api'
import { date, valeur } from '../lib/format'
import { useApp, useFetch } from '../lib/state'
import { ErrorBox, Loading } from '../components/ui'
import { LegendeTableau, TableauDeBord } from '../components/TableauDeBord'

type Candidat = { nom: string; nom_tri?: string; parti: string; candidature: string; declaree_le?: string; source_candidature?: { url: string; editeur?: string } }
type Programme = { statut: 'complet' | 'premieres_propositions' | 'aucun'; statut_libelle: string; titre?: string; url?: string; publie_le?: string; consulte_le?: string; nombre_mesures?: number }
type Resume = { id: string; candidat: Candidat; programme: Programme; photo?: Photo | null; nb_mesures_chiffrees: number; nb_non_chiffrees: number }
type Mesure = { citation: string; emplacement: string; regle: string; titre_regle: string; unite: string; avant: Valeur | null; changements: Record<string, Valeur>; conversion?: string | null; note?: string }
type Detail = { id: string; candidat: Candidat; programme: Programme; photo?: Photo | null; mesures: Mesure[]; non_chiffrees: { citation: string; emplacement: string; raison: string }[]; non_chiffrees_note?: string; overrides: Record<string, Valeur> }
type Photo = { fichier: string; auteur: string; licence: string; licence_url?: string; source: string }
type Liste = { date?: string; sources?: { titre: string; editeur: string; url: string }[]; premier_tour?: string; date_limite_parrainages?: string }

// Portrait identique pour tous : photo libre recadrée de la même façon, ou initiales quand aucune photo libre n'existe.
function initiales(nom: string) {
  const m = nom.split(/\s+/).filter(Boolean)
  return (m[0][0] + (m.length > 1 ? m[m.length - 1][0] : '')).toUpperCase()
}
function Portrait({ nom, photo, taille }: { nom: string; photo?: Photo | null; taille: number }) {
  const [echec, setEchec] = useState(false)
  const style = { width: taille, height: taille, fontSize: taille * 0.36 }
  if (photo && !echec) return <img className="portrait" src={`/${photo.fichier}`} alt={`Portrait de ${nom}`} width={taille} height={taille} loading="lazy" style={style} onError={() => setEchec(true)} />
  return <span className="portrait portrait-vide" role="img" aria-label={`${nom} (pas de photo sous licence libre)`} style={style}>{initiales(nom)}</span>
}
function CreditPhoto({ photo }: { photo: Photo }) {
  return <span>Photo : {photo.auteur}, {photo.licence_url ? <a href={photo.licence_url} target="_blank" rel="noreferrer">{photo.licence}</a> : photo.licence}, recadrée
    (<a href={photo.source} target="_blank" rel="noreferrer">Wikimedia Commons</a>)</span>
}

const BADGE: Record<Programme['statut'], string> = { complet: 'gain', premieres_propositions: 'warn', aucun: '' }

export default function Programmes() {
  const { id } = useParams()
  return id ? <ProgrammeDetail id={id} /> : <ListeProgrammes />
}

function ListeProgrammes() {
  const { data, loading, error } = useFetch<{ programmes: Resume[]; liste: Liste }>('/api/programmes')
  if (loading) return <div className="container page"><Loading /></div>
  if (error || !data) return <div className="container page"><ErrorBox message={error ?? 'Erreur'} /></div>
  const l = data.liste
  return (
    <div className="container page">
      <h1>Présidentielle 2027 : les programmes</h1>
      <p className="lead ink2" style={{ maxWidth: 820 }}>Les personnes qui se sont déclarées candidates, l'état de leur programme officiel, et les effets
        des mesures que le site sait chiffrer. Chaque mesure est citée mot pour mot, avec le lien vers le document officiel.</p>
      <div className="notice small" style={{ marginBottom: 16 }}><Landmark size={16} style={{ flexShrink: 0 }} /><div>
        Liste au {l.date ? date(l.date) : '—'}, d'après {(l.sources ?? []).map((s, i, t) => <span key={s.url}>{i ? (i === t.length - 1 ? ' et ' : ', ') : ''}<a href={s.url} target="_blank" rel="noreferrer">{s.editeur}</a></span>)}.
        Elle n'est pas officielle : le Conseil constitutionnel publiera la liste des candidats après les parrainages
        {l.date_limite_parrainages ? ` (au plus tard le ${date(l.date_limite_parrainages)})` : ''}. Ordre alphabétique du nom de famille. Le site ne soutient aucun candidat.
      </div></div>
      <div className="grid cols-3">
        {data.programmes.map((p) => (
          <Link key={p.id} to={`/programmes/${p.id}`} className="card link">
            <div className="candidat-tete">
              <Portrait nom={p.candidat.nom} photo={p.photo} taille={56} />
              <div><strong>{p.candidat.nom}</strong>
                <span className="small muted" style={{ display: 'block' }}>{p.candidat.parti}{p.candidat.candidature === 'retiree' ? ' · candidature retirée' : ''}</span></div>
            </div>
            <div className="pill-list" style={{ marginTop: 8 }}>
              <span className={`badge ${BADGE[p.programme.statut]}`}>{p.programme.statut_libelle}</span>
              {p.nb_mesures_chiffrees > 0 && <span className="badge primary">{p.nb_mesures_chiffrees} mesure{p.nb_mesures_chiffrees > 1 ? 's' : ''} chiffrée{p.nb_mesures_chiffrees > 1 ? 's' : ''}</span>}
            </div>
          </Link>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>Comment les fiches sont faites : seul le programme officiel compte (ni presse, ni entretien) ; une mesure n'est chiffrée que si elle
        se traduit sans interprétation en une règle que le site sait simuler ; toutes ces mesures sont reprises, celles qui coûtent comme celles qui rapportent. Les photos sont celles, sous licence libre,
        que retient l'article Wikipédia de chaque personne, recadrées de la même façon ; sans photo libre, ses initiales sont affichées. <Link to="/methode">La méthode du site</Link></p>
    </div>
  )
}

function ProgrammeDetail({ id }: { id: string }) {
  const { data: d, loading, error } = useFetch<Detail>(`/api/programmes/${id}`)
  const { setDraft } = useApp()
  const nav = useNavigate()
  const [effets, setEffets] = useState<{ cles: IndicateursCles | null } | null>(null)
  const [calcul, setCalcul] = useState<string | null>(null)
  const nb = d ? Object.keys(d.overrides).length : 0
  useEffect(() => {
    if (!d || !nb) return
    setEffets(null); setCalcul(null)
    api<Rapport>('/api/simulation/reforme', { body: { overrides: d.overrides } })
      .then((r) => setEffets({ cles: r.indicateurs_cles ?? null }))
      .catch((e) => setCalcul(e.message))
  }, [d, nb])
  if (loading) return <div className="container page"><Loading /></div>
  if (error || !d) return <div className="container page"><ErrorBox message={error ?? 'Programme introuvable'} /></div>
  const c = d.candidat, p = d.programme
  const ouvrir = () => {
    setDraft({ overrides: d.overrides, justifications: {}, societe: null, branche: 'principale', nomSociete: `Programme de ${c.nom} (mesures chiffrées par le site)` })
    nav('/atelier?lancer=1')
  }
  return (
    <div className="container page" style={{ maxWidth: 1000 }}>
      <div className="breadcrumb"><Link to="/programmes">Présidentielle 2027</Link> › {c.nom}</div>
      <div className="candidat-tete entete-candidat" style={{ gap: 16, marginBottom: 12 }}>
      <Portrait nom={c.nom} photo={d.photo} taille={104} />
      <div>
      <h1 style={{ margin: '0 0 4px' }}>{c.nom}</h1>
      <p className="ink2" style={{ margin: 0 }}>{c.parti}{c.declaree_le ? <> · candidature {c.candidature === 'retiree' ? 'retirée' : 'déclarée'} le {date(c.declaree_le)}</> : null}
        {c.source_candidature?.url && <> (<a href={c.source_candidature.url} target="_blank" rel="noreferrer">{c.source_candidature.editeur ?? 'source'}</a>)</>}</p>
      {d.photo && <p className="small muted" style={{ margin: '4px 0 0' }}><CreditPhoto photo={d.photo} /></p>}
      </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="pill-list"><span className={`badge ${BADGE[p.statut]}`}>{p.statut_libelle}</span></div>
        {p.statut !== 'aucun' ? <>
          <h2 style={{ fontSize: '1.2rem', margin: '10px 0 4px' }}><FileText size={18} /> {p.titre}</h2>
          <p className="small muted" style={{ marginTop: 0 }}>{p.publie_le ? `Publié le ${date(p.publie_le)} · ` : ''}{p.nombre_mesures ? `${p.nombre_mesures} mesures · ` : ''}consulté le {p.consulte_le ? date(p.consulte_le) : '—'}</p>
          {p.url && <a className="btn" href={p.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Lire le programme officiel</a>}
        </> : <p style={{ margin: '10px 0 0' }}>Aucun programme officiel n'était publié à la date de consultation{p.consulte_le ? ` (${date(p.consulte_le)})` : ''}. La fiche sera complétée dès sa publication.</p>}
      </div>

      {nb > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.2rem', marginTop: 0 }}>Les effets des mesures chiffrées</h2>
          <div className="notice warn small" style={{ marginBottom: 12 }}><div>
            Ces chiffres ne portent que sur les {d.mesures.length} mesure{d.mesures.length > 1 ? 's' : ''} ci-dessous, celles que le site sait traduire en règles.
            {p.nombre_mesures ? ` Le programme en compte ${p.nombre_mesures}.` : ''} Les autres, dont certaines peuvent coûter ou rapporter, ne sont pas comptées :
            ce n'est donc pas le chiffrage du programme entier.
          </div></div>
          {!effets && !calcul && <Loading label="Calcul des effets (jusqu'à une minute)…" />}
          {calcul && <ErrorBox message={calcul} />}
          {effets?.cles && <div className="bord-atelier"><TableauDeBord ind={effets.cles} /><LegendeTableau /></div>}
          <button className="btn primary" style={{ marginTop: 12 }} onClick={ouvrir}>Voir le détail dans l'atelier <ArrowRight size={15} /></button>
        </div>
      )}

      {d.mesures.length > 0 && (
        <section style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.2rem' }}>Les mesures chiffrées, citées mot pour mot</h2>
          <div className="stack">
            {d.mesures.map((m, i) => (
              <div key={i} className="card">
                <p style={{ margin: 0 }}><Quote size={15} style={{ verticalAlign: -2, color: 'var(--primary)' }} /> « {m.citation} »</p>
                <div className="small muted" style={{ marginTop: 4 }}>{m.emplacement}</div>
                <ul className="list small" style={{ marginTop: 8 }}>
                  {Object.entries(m.changements).slice(0, 1).map(([rid, v]) => (
                    <li key={rid}><Link to={`/regles/r/${rid}`}>{m.titre_regle}</Link> : {m.avant != null ? <>{valeur(m.avant, m.unite)} → </> : null}<strong>{valeur(v, m.unite)}</strong>
                      {Object.keys(m.changements).length > 1 ? ` (et ${Object.keys(m.changements).length - 1} autres générations)` : ''}</li>
                  ))}
                </ul>
                {m.conversion && <div className="small ink2">{m.conversion}</div>}
                {m.note && <div className="small ink2" style={{ marginTop: 2 }}>{m.note}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {d.non_chiffrees.length > 0 && (
        <section style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.2rem' }}>Des mesures de dépense ou de financement que le site ne sait pas encore chiffrer</h2>
          {d.non_chiffrees_note && <p className="small ink2">{d.non_chiffrees_note}</p>}
          <div className="stack">
            {d.non_chiffrees.map((m, i) => (
              <div key={i} className="card">
                <p style={{ margin: 0 }}>« {m.citation} »</p>
                <div className="small muted" style={{ marginTop: 4 }}>{m.emplacement} · {m.raison}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <p className="small muted">Une erreur dans cette fiche ? Signalez-la avec le bouton d'avis en bas de l'écran. <Link to="/programmes">Tous les programmes</Link></p>
    </div>
  )
}
