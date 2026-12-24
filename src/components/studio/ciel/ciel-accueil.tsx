"use client";
/**
 * L'accueil du Studio : la voie lactée. On y arrive de loin, juste après la connexion.
 *
 * Le nouveau client n'y voit qu'une chose : la constellation « Nouveau projet », encore éteinte, avec le nom de ses
 * neuf étoiles. Une visite guidée l'accueille (une fois, et à la demande) : la constellation s'allume étoile par étoile
 * pour montrer ce qui l'attend, puis s'éteint ; il clique dessus pour lancer son projet. Les phrases de la visite sont
 * écrites ici une fois pour toutes : aucun appel à l'IA.
 *
 * Le client qui a déjà des projets voit leurs constellations autour de « Nouveau projet » ; un clic entre dans un projet.
 *
 * Tout le monde voit toute la voie lactée : les projets des autres, rangés en amas par métier. Verrouillés (le cas par
 * défaut), ils n'ont ni nom, ni couleurs, ni avancement ; ouverts aux visites par leur propriétaire, on y entre pour
 * regarder. Une étape finie quelque part allume une étoile, sans nom ; un projet en pause dort en nébuleuse ; une
 * comète passe sur mon projet ouvert quand quelqu'un le regarde. Rien que de vrais évènements.
 *
 * Chaque semaine, une constellation ouverte est à la une ; un pont de lumière relie deux partenaires ; les exemples du Studio ont
 * leur amas et leur visite guidée. Chacun n'apparaît que s'il existe.
 */
import "./ciel.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Expand, Lock, Minus, Plus, RotateCcw, RotateCw, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useLang, useT } from "../../i18n";
import { useApi, useToast } from "../../ui";
import type { CielCommun, ExempleVu } from "@/lib/ciel/ciel-commun";
import { FAMILLES, type Famille } from "@/lib/ciel/familles";
import { deCeMois, poserLaGrande } from "@/lib/ciel/grande";
import { MOMENTS, type Moment } from "@/lib/ciel/moments";
import { useAmbiance } from "./ambiance";
import { chanter, endormir, musique, sonActif, useMusique } from "./son";
import { formeDe, type Forme } from "@/lib/ciel/forme";
import { placesAccueil, placesCommun, soleilDe, type EtatEtoile } from "@/lib/ciel/vue";
import { monterCiel, type Astre, type Ciel, type DonneesCiel } from "./moteur";
import { useHauteurCiel } from "./hauteur";
import { ETOILES, VISITE } from "@/lib/ciel/visite";

export type ProjetDuCiel = { id: string; nom: string; palette: string[]; forme: Forme; etats: EtatEtoile[]; famille?: Famille; ouvert?: boolean; endormi?: boolean; dernier?: number; /** Où en est la campagne de ses grands moments, dite pendant leur décor. */ campagnes?: { decor: Moment; texte: string }[] };

const CLE_VISITE = "ecs-ciel-visite";
const NOUVEAU = "nouveau";
/** L'amas des exemples du Studio, rangé avant ceux des métiers. */
const EXEMPLES = " exemples";
const AUCUN: ExempleVu[] = [];

export function CielAccueil({ projets, onNouveau }: { projets: ProjetDuCiel[]; /** Lance la création d'un projet (le chemin habituel : forfait si besoin, puis SINA). */ onNouveau: () => void }) {
  const t = useT(), { lang } = useLang(), toast = useToast();
  const seul = projets.length === 0;
  const ambiance = useAmbiance();
  // Le ciel partagé, relu toutes les trente secondes : c'est ce qui le fait s'allumer en direct.
  const [depuis] = useState(() => Date.now());
  const { data: commun } = useApi<CielCommun>(`/api/ciel?depuis=${depuis}`, { poll: 30000 });
  const autres = useMemo(() => commun?.autres ?? [], [commun]);
  const exemples = commun?.exemples ?? AUCUN, une = commun?.une ?? null;
  const rangement = useMemo(() => placesCommun([...exemples.map((e) => ({ cle: e.cle, metier: EXEMPLES })), ...autres.map((a) => ({ cle: a.cle, metier: a.famille }))]), [autres, exemples]);
  // La grande constellation du mois : le serveur ne donne qu'un nombre, ses étoiles se posent ici. Personne encore : rien.
  const g = commun?.grande ?? null, grande = useMemo(() => {
    if (!g) return null;
    const mois = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(`${g.month}-15T12:00:00Z`));
    return {
      ...poserLaGrande({ month: g.month, n: g.n, miens: Object.values(placesAccueil(projets.map((p) => p.id))), autres: Object.values(rangement.places) }), moi: g.moi,
      nom: t(`La constellation ${deCeMois(mois)}`, `The ${mois} constellation`),
      dit: t(`${g.n} client(s) (a|ont) atteint (son|leur) objectif ce mois-ci`, `${g.n} customer(s) reached their goal this month`) + (g.moi ? (g.n > 1 ? t(", dont toi", ", including you") : t(" : toi", ": you")) : ""),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g?.month, g?.n, g?.moi, projets, rangement, lang]);
  // Assez loin pour qu'elle tienne en entier entre le titre et les boutons, son nom compris ; de près quand elle est petite.
  const vueDeLaGrande = () => {
    const m = moteur.current?.mesures(), r = grande!.rayon, k = m ? Math.min(0.62, (m.W - 70) / (2 * r + 120), (m.H - (m.etroit ? 380 : 260)) / (2 * r + 160)) : 0.5;
    return { x: grande!.x, y: grande!.y + (m?.etroit ? 46 : 34) / k, k };
  };
  const voirLaGrande = () => { const v = vueDeLaGrande(); moteur.current?.aller(v.x, v.y, v.k); };
  const nomAmas = (m: string) => { if (m === EXEMPLES) return t("Les exemples du Studio", "The Studio's examples"); const f = FAMILLES[m as Famille] ?? FAMILLES.autres; return t(f.fr, f.en); };
  const son = useMusique();
  const [planetarium, setPlanetarium] = useState(false);
  const [legende, setLegende] = useState<string | null>(null);
  const racine = useRef<HTMLElement>(null), moteur = useRef<Ciel | null>(null);
  const [leger, setLeger] = useState(false);
  // La visite : l'arrêt en cours (null : pas de visite) et le nombre d'étoiles allumées, une à une, pour la démonstration.
  const [arret, setArret] = useState<number | null>(null);
  const [allumees, setAllumees] = useState(0);
  // La visite des exemples du Studio : l'exemple où l'on est, ou null.
  const [exemple, setExemple] = useState<number | null>(null);
  const ici = exemple === null ? null : exemples[exemple] ?? null;
  useHauteurCiel(racine);

  // La visite accueille le nouveau client une seule fois ; il peut la revoir quand il veut.
  useEffect(() => {
    if (!seul) return;
    let vue: string | null = null;
    try { vue = localStorage.getItem(CLE_VISITE); } catch {}
    if (vue) return;
    const h = setTimeout(() => setArret(0), 2400);
    return () => clearTimeout(h);
  }, [seul]);
  const cible = arret === null ? 0 : VISITE[arret].allumees;
  useEffect(() => {
    if (allumees === cible) return;
    if (cible < allumees) { setAllumees(cible); return; }
    const h = setTimeout(() => setAllumees((n) => Math.min(cible, n + 1)), 520);
    return () => clearTimeout(h);
  }, [allumees, cible]);
  const finir = () => { setArret(null); try { localStorage.setItem(CLE_VISITE, "1"); } catch {} };
  const suivant = () => (arret !== null && arret < VISITE.length - 1 ? setArret(arret + 1) : finir());

  const donnees: DonneesCiel = useMemo(() => {
    const places = placesAccueil(projets.map((p) => p.id));
    const etats: EtatEtoile[] = ETOILES.map((_, i) => (i < allumees ? "fait" : "avenir"));
    const astres: Astre[] = [
      { id: NOUVEAU, type: "nouveau", x: 0, y: 0, couleurs: null, forme: formeDe("nouveau projet"), etats: seul ? etats : [], grand: seul },
      ...projets.map((p): Astre => ({ id: p.id, type: "mien", ...places[p.id], couleurs: soleilDe(p.palette), forme: p.forme, etats: p.etats, endormi: p.endormi })),
      ...autres.map((a): Astre => ({ id: a.cle, type: a.ouvert ? "ouvert" : "verrou", ...rangement.places[a.cle], couleurs: a.couleurs ?? null, forme: a.forme, etats: a.etats ?? [], endormi: a.endormi })),
      ...exemples.map((e): Astre => ({ id: e.cle, type: "ouvert", ...rangement.places[e.cle], couleurs: e.couleurs, forme: e.forme, etats: e.etats })),
    ];
    // Pendant la démonstration, la lumière de SINA va sur l'étoile qu'elle vient d'allumer.
    return { astres, sina: seul && allumees > 0 ? allumees - 1 : null, grande, liens: { ponts: commun?.ponts ?? [], une: commun?.une ? commun.une.aMoi ?? commun.une.cle : null } };
  }, [projets, seul, allumees, autres, exemples, rangement, commun, grande]);

  const premier = useRef(donnees);
  // Le ciel est remonté quand le nombre de projets change (un premier projet créé, un projet supprimé).
  useEffect(() => {
    if (!racine.current) return;
    const c = monterCiel(racine.current, premier.current, { surLeger: setLeger, arrivee: true, ambiance: premiereAmb.current, surEclat: (id) => { if (sonActif()) chanter(id); } });
    moteur.current = c;
    return () => { c.detruire(); moteur.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seul]);
  premier.current = donnees;
  const premiereAmb = useRef(ambiance);
  premiereAmb.current = ambiance;
  useEffect(() => { moteur.current?.maj(donnees); }, [donnees]);
  useEffect(() => { moteur.current?.ambiance(ambiance); }, [ambiance]);

  // En direct : une étape finie quelque part (chez moi ou chez un autre) allume une étoile dans sa constellation. Pour
  // les projets des autres, le serveur ne dit que « ici » (aucune date, aucune étape) ; pour les miens, la date suffit.
  const derniers = useRef<Map<string, number> | null>(null);
  const eclatsVus = useRef(new Set<string>());
  useEffect(() => {
    if (!commun) return;
    for (const cle of commun.eclats ?? []) if (!eclatsVus.current.has(cle)) { eclatsVus.current.add(cle); moteur.current?.eclat(cle); }
    const vus = derniers.current, suite = new Map<string, number>();
    for (const p of projets) {
      const d = p.dernier ?? 0;
      suite.set(p.id, d);
      if (d && (vus ? d > (vus.get(p.id) ?? d) : Date.now() - d < 120_000)) moteur.current?.eclat(p.id);
    }
    derniers.current = suite;
  }, [commun, projets]);
  // Quelqu'un regarde un de mes projets ouverts : une comète passe.
  const regardsVus = useRef(new Set<string>());
  useEffect(() => {
    for (const r of commun?.regards ?? []) { const cle = `${r.projectId}:${r.at}`; if (!regardsVus.current.has(cle)) { regardsVus.current.add(cle); moteur.current?.comete(r.projectId); } }
  }, [commun]);
  /** On vole jusqu'à une constellation, la mienne ou celle d'un autre. */
  const volerVers = (id: string, k = 1) => { const p = rangement.places[id] ?? placesAccueil(projets.map((x) => x.id))[id]; if (p) moteur.current?.aller(p.x, p.y, k); };
  const visiterExemple = (i: number | null) => { setExemple(i); if (i === null) moteur.current?.cadrer("tout"); else volerVers(exemples[i].cle); };
  const monAmas = rangement.amas.find((a) => projets.some((p) => (p.famille ?? "") === a.metier)) ?? null;

  // Le mode planétarium : le ciel en plein écran, et une visite en boucle d'une constellation à l'autre (pour un salon
  // ou une vitrine). Il s'arrête en quittant le plein écran. Le ciel se relit souvent pendant ce temps : la visite prend les
  // étapes du moment sans repartir du début (elle ne quittait jamais « Nouveau projet »).
  const etapes = useMemo(() => {
    const places = placesAccueil(projets.map((p) => p.id));
    return [
      { x: 0, y: 0, k: 0.75, mot: t("Nouveau projet", "New project") },
      ...(grande ? [{ ...vueDeLaGrande(), mot: `${grande.nom} : ${grande.dit}` }] : []),
      ...projets.map((p) => ({ ...places[p.id], k: 0.9, mot: p.nom })),
      ...exemples.map((e) => ({ ...rangement.places[e.cle], k: 0.9, mot: `${e.nom} · ${e.phrase}` })),
      ...autres.filter((a) => a.ouvert).map((a) => ({ ...rangement.places[a.cle], k: 0.9, mot: a.nom ?? t("Projet ouvert", "Open project") })),
      ...rangement.amas.map((a) => ({ x: a.x, y: a.y, k: 0.35, mot: nomAmas(a.metier) })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projets, autres, exemples, rangement, grande]);
  const etapesDuMoment = useRef(etapes);
  etapesDuMoment.current = etapes;
  useEffect(() => {
    if (!planetarium) { setLegende(null); return; }
    let i = 0;
    const aller = () => { const l = etapesDuMoment.current, e = l[i++ % l.length]; moteur.current?.aller(e.x, e.y, e.k); setLegende(e.mot); };
    aller();
    const h = setInterval(aller, 9000);
    const sortir = () => { if (!document.fullscreenElement) setPlanetarium(false); };
    document.addEventListener("fullscreenchange", sortir);
    return () => { clearInterval(h); document.removeEventListener("fullscreenchange", sortir); };
  }, [planetarium]);
  const lancerPlanetarium = async () => {
    try { await racine.current?.requestFullscreen?.(); } catch {}
    setPlanetarium(true);
  };
  const quitterPlanetarium = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {}
    setPlanetarium(false);
  };
  const basculerSon = async () => { if (son) await endormir(); else if (!(await musique(true))) toast("bad", t("Ce navigateur ne sait pas jouer le son du ciel.", "This browser can't play the sky's sound.")); };

  const etat = (i: number) => (i < allumees ? t("Exemple", "Example") : t("À allumer", "To light up"));
  const resume = (p: ProjetDuCiel) => { const n = p.etats.filter((e) => e === "fait").length; return n >= p.etats.length && n > 0 ? t("Toutes ses étoiles sont allumées", "All its stars are lit") : t(`${n} étoile${n > 1 ? "s" : ""} allumée${n > 1 ? "s" : ""} sur 9`, `${n} of 9 stars lit`); };

  return (
    <section ref={racine} className="ciel ciel-accueil" data-ciel data-accueil={seul ? "nouveau" : "projets"} data-avec-grande={grande && !seul ? "" : undefined} data-leger={leger ? "" : undefined} data-visite={arret !== null || ici ? "" : undefined} data-une={une ? "" : undefined} aria-label={t("Ton ciel", "Your sky")}>
      <canvas aria-hidden="true" />

      <header className="ciel-titre">
        <p>{t("Ton ciel", "Your sky")}</p>
        <h2>{seul ? t("Ta constellation t'attend", "Your constellation awaits") : t("Tes constellations", "Your constellations")}</h2>
        <p className="ciel-compte"><span>{seul ? t("Elle s'allume dès que tu lances ton projet", "It lights up as soon as you start your project") : t(`${projets.length} projet${projets.length > 1 ? "s" : ""}`, `${projets.length} project${projets.length > 1 ? "s" : ""}`)}{commun && commun.total > 0 && <span className={seul ? "ciel-long" : undefined}>{t(` · ${commun.total} autre${commun.total > 1 ? "s" : ""} dans la voie lactée`, ` · ${commun.total} other${commun.total > 1 ? "s" : ""} in the Milky Way`)}</span>}</span></p>
        {grande && !seul && <button type="button" className="ciel-titre-lien" onClick={voirLaGrande}>✦ {grande.dit}</button>}
      </header>

      {/* Le nouveau client lit déjà le nom des neuf étoiles de son futur projet ; chacune lance la création. */}
      {seul && (
        <ol className="ciel-etoiles" aria-label={t("Les neuf étoiles de ton futur projet", "The nine stars of your future project")}>
          {ETOILES.map(([fr, en], i) => (
            <li key={fr}>
              <button type="button" className="ciel-etoile" data-etoile={i + 1} data-etat={i < allumees ? "fait" : "avenir"} data-exemple={i < allumees ? "" : undefined} onClick={onNouveau} tabIndex={-1}>
                <span><b>{t(fr, en)}</b><small>{etat(i)}</small></span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="ciel-astres">
        <button type="button" className="ciel-coeur" data-coeur={NOUVEAU} onClick={onNouveau} aria-label={t("Nouveau projet : clique pour l'allumer", "New project: click to light it up")} />
        <button type="button" className="ciel-astre" data-astre={NOUVEAU} data-type="nouveau" data-appel={seul ? "" : undefined} onClick={onNouveau}><span>{t("Nouveau projet", "New project")}<small>{t("Clique pour l'allumer", "Click to light it up")}</small></span></button>
        {projets.map((p) => (
          <span key={p.id}>
            <Link className="ciel-coeur" data-coeur={p.id} href={`/studio/${p.id}/pilote`} aria-hidden="true" tabIndex={-1} />
            <Link className="ciel-astre" data-astre={p.id} data-type="mien" href={`/studio/${p.id}/pilote`}><span>{p.nom}<small>{p.endormi ? t("En pause : il dort", "Paused: asleep") : resume(p)}{une?.aMoi === p.id ? t(" · à la une cette semaine", " · featured this week") : p.ouvert ? t(" · ouvert aux visites", " · open to visits") : ""}</small></span></Link>
          </span>
        ))}
        {/* Les projets des autres : ouverts aux visites (on entre regarder) ou verrouillés (ni nom, ni couleurs). */}
        {autres.map((a) => a.ouvert ? (
          <Link key={a.cle} className="ciel-astre" data-astre={a.cle} data-type="ouvert" href={`/studio/ciel/${a.cle}`}><span>{a.nom ?? t("Projet ouvert", "Open project")}<small>{une?.cle === a.cle ? t("À la une cette semaine", "Featured this week") : a.partenaire ? t("Ton partenaire · ouvert aux visites", "Your partner · open to visits") : t("Ouvert aux visites", "Open to visits")}</small></span></Link>
        ) : a.partenaire ? (
          <button key={a.cle} type="button" className="ciel-astre" data-astre={a.cle} data-type="verrou" data-partenaire onClick={() => volerVers(a.cle)}><span>{a.nom}<small>{t("Ton partenaire", "Your partner")}</small></span></button>
        ) : (
          <button key={a.cle} type="button" className="ciel-astre" data-astre={a.cle} data-type="verrou" onClick={() => { const p = rangement.places[a.cle]; moteur.current?.aller(p.x, p.y, 1); }}><span>{t("Projet privé", "Private project")}<small><Lock aria-hidden />{t("Accès verrouillé par le propriétaire", "Access locked by the owner")}</small></span></button>
        ))}
        {exemples.map((e) => <Link key={e.cle} className="ciel-astre" data-astre={e.cle} data-type="ouvert" data-exemple-studio href={`/studio/ciel/${e.cle}`}><span>{e.nom}<small>{t("Exemple du Studio", "Studio example")}</small></span></Link>)}
        {grande && <button type="button" className="ciel-amas ciel-grande" data-monde data-grande data-x={grande.x} data-y={grande.y + grande.rayon + 80} onClick={voirLaGrande}>{grande.nom}<small>{grande.dit}</small></button>}
        {rangement.amas.map((a) => <span key={a.metier} className="ciel-amas" data-monde data-x={a.x} data-y={a.y - 380 * Math.sqrt(a.n) - 150}>{nomAmas(a.metier)}<small>{t(`${a.n} projet${a.n > 1 ? "s" : ""}`, `${a.n} project${a.n > 1 ? "s" : ""}`)}</small></span>)}
      </div>

      {une && !planetarium && arret === null && !ici && (
        <aside className="ciel-une" data-a-la-une={une.aMoi ? "moi" : "autre"}>
          <p><Sparkles aria-hidden /><span className="ciel-long">{t("À la une cette semaine", "Featured this week")}</span><span className="ciel-court">{t("À la une", "Featured")}</span></p>
          <button type="button" className="ciel-une-nom" onClick={() => volerVers(une.aMoi ?? une.cle)} title={t("La voir dans le ciel", "See it in the sky")}>{une.nom}</button>
          {une.aMoi ? <span><span className="ciel-long">{t("C'est ta constellation : les autres clients peuvent la visiter.", "It's your constellation: other customers can visit it.")}</span><span className="ciel-court">{t("C'est la tienne", "It's yours")}</span></span> : <Link href={`/studio/ciel/${une.cle}`}>{t("Visiter", "Visit")}</Link>}
        </aside>
      )}

      {ici && exemple !== null ? (
        <div className="ciel-visite" role="dialog" aria-label={t("Les exemples du Studio", "The Studio's examples")} aria-live="polite" data-visite-exemples={exemple + 1}>
          <p><em>{ici.nom}</em><span key={ici.cle}>{ici.phrase}</span></p>
          <div>
            <span className="ciel-visite-pas" aria-label={t(`Exemple ${exemple + 1} sur ${exemples.length}`, `Example ${exemple + 1} of ${exemples.length}`)}>{exemples.map((e, i) => <i key={e.cle} data-ici={i === exemple ? "" : undefined} />)}</span>
            <Link className="ciel-visite-passer" href={`/studio/ciel/${ici.cle}`}>{t("Le visiter", "Visit it")}</Link>
            {exemple < exemples.length - 1 && <button type="button" className="ciel-visite-passer" onClick={() => visiterExemple(null)}>{t("Arrêter", "Stop")}</button>}
            {exemple < exemples.length - 1
              ? <button type="button" className="ciel-bouton" onClick={() => visiterExemple(exemple + 1)} autoFocus>{t("Suivant", "Next")}</button>
              : <button type="button" className="ciel-bouton" onClick={() => visiterExemple(null)} autoFocus>{t("Revenir à mon ciel", "Back to my sky")}</button>}
          </div>
        </div>
      ) : arret !== null ? (
        <div className="ciel-visite" role="dialog" aria-label={t("Visite guidée", "Guided tour")} aria-live="polite">
          <p><em>Sina</em><span key={arret}>{t(VISITE[arret].fr, VISITE[arret].en)}</span></p>
          <div>
            <span className="ciel-visite-pas" aria-label={t(`Arrêt ${arret + 1} sur ${VISITE.length}`, `Stop ${arret + 1} of ${VISITE.length}`)}>{VISITE.map((_, i) => <i key={i} data-ici={i === arret ? "" : undefined} />)}</span>
            {arret < VISITE.length - 1 && <button type="button" className="ciel-visite-passer" onClick={finir}>{t("Passer la visite", "Skip the tour")}</button>}
            {arret < VISITE.length - 1
              ? <button type="button" className="ciel-bouton" onClick={suivant} autoFocus>{t("Suivant", "Next")}</button>
              : <button type="button" className="ciel-bouton" onClick={() => { finir(); onNouveau(); }} autoFocus>{t("Allumer ma constellation", "Light up my constellation")}</button>}
          </div>
        </div>
      ) : seul ? (
        <p className="ciel-dit"><em>Sina</em><span>{t("Clique sur « Nouveau projet » pour allumer ta constellation.", "Click “New project” to light up your constellation.")}</span></p>
      ) : null}

      {planetarium && legende && <p className="ciel-dit ciel-planetarium" aria-live="polite"><em>Sina</em><span key={legende}>{legende}</span></p>}
      {!planetarium && ambiance.moments.length > 0 && arret === null && !ici && (
        <p className="ciel-moment" data-moment={ambiance.moments.join(" ")}>✦ {ambiance.moments.map((m) => t(MOMENTS[m].fr, MOMENTS[m].en)).join(" · ")}
          {projets.flatMap((p) => { const c = p.campagnes?.find((x) => ambiance.moments.includes(x.decor)); return c ? [<Link key={p.id} href={`/studio/${p.id}/pilote#campagne-de-saison`} data-campagne={p.id}>{projets.length > 1 ? `${p.nom}, ` : ""}{c.texte}</Link>] : []; }).slice(0, 3)}</p>
      )}
      <div className="ciel-vue" role="group" aria-label={t("Vue du ciel", "Sky view")}>
        <button type="button" onClick={() => moteur.current?.zoom(1.4)} aria-label={t("Zoomer", "Zoom in")} title={t("Zoomer", "Zoom in")}><Plus aria-hidden /></button>
        <button type="button" onClick={() => moteur.current?.zoom(1 / 1.4)} aria-label={t("Dézoomer", "Zoom out")} title={t("Dézoomer", "Zoom out")}><Minus aria-hidden /></button>
        <button type="button" data-pivot onClick={() => moteur.current?.tourner(-Math.PI / 8)} aria-label={t("Pivoter vers la gauche", "Rotate left")} title={t("Pivoter vers la gauche", "Rotate left")}><RotateCcw aria-hidden /></button>
        <button type="button" data-pivot onClick={() => moteur.current?.tourner(Math.PI / 8)} aria-label={t("Pivoter vers la droite", "Rotate right")} title={t("Pivoter vers la droite", "Rotate right")}><RotateCw aria-hidden /></button>
        <button type="button" className="ciel-vue-t" onClick={() => moteur.current?.cadrer("tout")}>{seul ? t("Recentrer", "Recentre") : t("Tout mon ciel", "My whole sky")}</button>
        {rangement.amas.length > 0 && (
          <select className="ciel-cherche" aria-label={t("Aller à un amas de métier", "Go to a trade cluster")} value="" onChange={(e) => { const a = rangement.amas.find((x) => x.metier === e.target.value.slice(1)); if (a) moteur.current?.aller(a.x, a.y, 0.42); }}>
            <option value="">{t("Chercher un métier…", "Find a trade…")}</option>
            {monAmas && <option value={`=${monAmas.metier}`}>{t("Les projets proches du mien", "Projects close to mine")}</option>}
            {rangement.amas.map((a) => <option key={a.metier} value={`=${a.metier}`}>{nomAmas(a.metier)} ({a.n})</option>)}
          </select>
        )}
        {exemples.length > 0 && arret === null && !ici && <button type="button" className="ciel-vue-t" onClick={() => visiterExemple(0)} data-voir-les-exemples><span className="ciel-long">{t("Visiter les exemples du Studio", "Tour the Studio's examples")}</span><span className="ciel-court">{t("Les exemples", "The examples")}</span></button>}
        {seul && arret === null && <button type="button" className="ciel-vue-t" onClick={() => { moteur.current?.cadrer("tout"); setArret(0); }}>{t("Revoir la visite", "Replay the tour")}</button>}
        <button type="button" onClick={() => void basculerSon()} aria-pressed={son} aria-label={son ? t("Couper la musique du ciel", "Mute the sky music") : t("Musique du ciel", "Sky music")} title={son ? t("Couper la musique du ciel", "Mute the sky music") : t("Musique du ciel", "Sky music")}>{son ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}</button>
        <button type="button" className="ciel-vue-t" onClick={() => (planetarium ? void quitterPlanetarium() : void lancerPlanetarium())} aria-pressed={planetarium}><Expand aria-hidden className="mr-1 inline size-3.5" />{planetarium ? t("Quitter le planétarium", "Leave planetarium") : t("Mode planétarium", "Planetarium mode")}</button>
      </div>
    </section>
  );
}
