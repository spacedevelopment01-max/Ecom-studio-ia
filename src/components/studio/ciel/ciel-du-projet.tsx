"use client";
/**
 * La constellation du projet, avec la finition du ciel de l'accueil (le même moteur) : de vraies étoiles (cœur blanc,
 * halo de leur couleur, reflets en croix), le soleil aux couleurs de la marque avec ses rayons, de petites étoiles
 * autour des grandes étapes, des lumières qui courent le long des branches, la lumière de SINA qui file vers l'étoile
 * où elle travaille, la voie lactée, les nébuleuses et les galaxies.
 *
 * Les branchements sont ceux du tableau de bord : l'état de chaque étape (constellation-state.ts), les vraies tâches de
 * SINA (où elle travaille), l'étape choisie qui ouvre son détail en dessous. Rien n'est inventé.
 */
import "./ciel.css";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { LocateFixed, Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import { useT } from "../../i18n";
import type { Forme } from "@/lib/ciel/forme";
import type { Couleurs, EtatEtoile } from "@/lib/ciel/vue";
import { branchLabel, type Branch, type Work } from "../constellation-state";
import { monterCiel, type Ciel, type DonneesCiel, type VieDuCiel } from "./moteur";
import type { LuneDuCiel } from "./lune";
import type { Ambiance } from "./decors";
import { chanter, sonActif } from "./son";

/** L'état dessiné d'une étoile, d'après l'état de l'étape lu par le tableau de bord. */
export function etatDeBranche(b: Branch): EtatEtoile {
  if (b.step.status === "done" && b.state !== "review" && b.state !== "conflict") return "fait";
  // Elle attend le client (à valider, à vérifier, ancien tarif) : elle clignote comme un phare.
  if (b.state === "review" || b.state === "conflict" || b.step.status === "review") return "avis";
  // Du travail existe : elle brille, même s'il avait passé l'étape (« Commencé » ne se dessine jamais éteint).
  if (b.step.status === "doing" || b.state === "active" || b.state === "idea") return "cours";
  return b.step.status === "skipped" ? "sans" : "avenir";
}

export type Satellite = { id: string; etoile: number; teinte: "produit" | "demandes"; nom: string; href: string; badge?: number };

type Props = {
  id: string;
  nom: string;
  forme: Forme;
  couleurs: Couleurs | null;
  nodes: Branch[];
  selected: number;
  work: Work[];
  select: (phase: number) => void;
  reset: () => void;
  ambiance: Ambiance;
  satellites: Satellite[];
  vie: Omit<VieDuCiel, "choisie" | "satellites" | "lune">;
  /** La lune de l'objectif du mois : son avancement, et ce qu'elle dit (« 6 demandes sur 10 »). Un appui ouvre l'objectif. */
  lune?: (LuneDuCiel & { dit: string }) | null;
  ouvrirLune?: () => void;
  /** Pendant le film de la naissance : les étoiles déjà allumées (les autres attendent). */
  allumees: boolean[] | null;
  interieur: Record<number, ReactNode>;
  /** Les animations sont suspendues ; `null` : pas encore lu, le réglage de l'appareil décide. */
  paused?: boolean | null;
};

export function CielDuProjet(p: Props) {
  const t = useT();
  const racine = useRef<HTMLDivElement>(null), moteur = useRef<Ciel | null>(null);
  const [leger, setLeger] = useState(false);
  const sina = p.work[0] && !p.allumees ? p.work[0].phase - 1 : null;
  const etats = useMemo(() => p.nodes.map((b, i) => (p.allumees ? (p.allumees[i] ? "fait" : "avenir") : etatDeBranche(b))), [p.nodes, p.allumees]);
  const donnees: DonneesCiel = useMemo(
    () => ({
      astres: [{ id: p.id, type: "moi", x: 0, y: 0, couleurs: p.couleurs, forme: p.forme, etats }],
      sina,
      vie: { ...p.vie, choisie: p.selected - 1, satellites: p.allumees ? [] : p.satellites.map((s) => ({ id: s.id, etoile: s.etoile, teinte: s.teinte })), lune: p.lune && !p.allumees ? { part: p.lune.part, atteinte: p.lune.atteinte } : null },
    }),
    [p.id, p.couleurs, p.forme, etats, sina, p.vie, p.selected, p.satellites, p.allumees, p.lune],
  );
  const premier = useRef(donnees);
  premier.current = donnees;
  const amb = useRef(p.ambiance);
  amb.current = p.ambiance;
  const calme = useRef(p.paused);
  calme.current = p.paused;
  // Monté une seule fois : suspendre les animations, ou agrandir la constellation, remettait son zoom et sa place au départ.
  useEffect(() => {
    if (!racine.current) return;
    const c = monterCiel(racine.current, premier.current, { surLeger: setLeger, ambiance: amb.current, calme: calme.current ?? undefined });
    moteur.current = c;
    return () => { c.detruire(); moteur.current = null; };
  }, []);
  useEffect(() => { moteur.current?.calmer(p.paused ?? undefined); }, [p.paused]);
  useEffect(() => { moteur.current?.maj(donnees); }, [donnees]);
  useEffect(() => { moteur.current?.ambiance(p.ambiance); }, [p.ambiance]);
  // Pendant le film, chaque étoile qui s'allume brille et chante (si le son est allumé).
  const avant = useRef<boolean[] | null>(null);
  useEffect(() => {
    const a = p.allumees;
    if (a && avant.current) a.forEach((on, i) => { if (on && !avant.current![i]) { moteur.current?.eclat(p.id); if (sonActif()) chanter(p.id, i + 1); } });
    avant.current = a;
  }, [p.allumees, p.id]);

  // Sur téléphone deux zones tactiles peuvent se recouvrir. Un appui sur le point lumineux
  // revient à l’étoile la plus proche, même si le navigateur a ciblé le bord d’un autre bouton.
  function viserEtoile(e: MouseEvent<HTMLDivElement>) {
    if (!e.detail || e.button !== 0 || !(e.target instanceof Element) ||
        e.target.closest(".ciel-vue, [data-interieur]")) return;
    let choix: HTMLElement | null = null;
    let distance = 12;
    for (const el of e.currentTarget.querySelectorAll<HTMLElement>("[data-node]:not([hidden])")) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
      if (d < distance) { choix = el; distance = d; }
    }
    if (!choix || choix.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    const n = Number(choix.dataset.node);
    if (e.type === "dblclick") moteur.current?.rapprocher(n - 1);
    else p.select(n);
  }

  return (
    <div ref={racine} className="ciel ciel-projet" onClickCapture={viserEtoile} onDoubleClickCapture={viserEtoile} data-mise="projet" data-ciel data-leger={leger ? "" : undefined} role="group" aria-label={t("Les neuf étapes de ton projet", "Your nine project steps")} tabIndex={0}>
      <canvas aria-hidden="true" />
      <ol className="ciel-etoiles">
        {p.nodes.map((b, i) => {
          const e = etats[i], live = !p.allumees && p.work.some((w) => w.phase === b.step.n), ici = sina === i;
          return (
            <li key={b.step.n}>
              <button type="button" className="ciel-etoile" data-etoile={b.step.n} data-node={b.step.n} data-etat={e} data-memory-state={b.state} data-ici={ici ? "" : undefined} aria-pressed={b.step.n === p.selected}
                aria-label={`${t(b.step.fr, b.step.en)} · ${branchLabel(b, t)}${live ? t(" · SINA y travaille", " · SINA is working here") : ""}`}
                onClick={() => p.select(b.step.n)}
                onDoubleClick={() => moteur.current?.rapprocher(i)}>
                <span><b>{t(b.step.fr, b.step.en)}</b><small>{live ? t("SINA y travaille", "SINA is working here") : branchLabel(b, t)}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="ciel-astres">
        <button type="button" className="ciel-coeur" data-coeur={p.id} onClick={p.reset} aria-label={sina !== null ? t("Suivre SINA", "Follow SINA") : t("Recentrer sur la priorité de ", "Return to the priority for ") + p.nom} />
        <span className="ciel-astre" data-astre={p.id} data-type="nom"><span>{p.nom}</span></span>
        {p.satellites.map((s) => (
          <a key={s.id} className="ciel-sat" data-satellite={s.id} data-teinte={s.teinte} href={s.href} aria-label={s.teinte === "demandes" ? t(`Les demandes : ${s.badge ?? 0} à lire`, `Requests: ${s.badge ?? 0} to read`) : t("Ouvrir la fiche : ", "Open the product: ") + s.nom}>
            {!!s.badge && <i aria-hidden>{s.badge}</i>}
            <span>{s.nom}</span>
          </a>
        ))}
        {p.lune && !p.allumees && (
          <button type="button" className="ciel-lune" data-lune data-atteinte={p.lune.atteinte ? "" : undefined} onClick={p.ouvrirLune} aria-label={t("Ton objectif du mois : ", "Your goal this month: ") + p.lune.dit + (p.lune.atteinte ? t(", atteint. L'ouvrir", ", reached. Open it") : t(". L'ouvrir", ". Open it"))}>
            <span aria-hidden><b>{p.lune.atteinte ? t("Objectif atteint", "Goal reached") : t("Objectif du mois", "Monthly goal")}</b><small>{p.lune.dit}</small></span>
          </button>
        )}
        {p.interieur[p.selected] && (
          <button type="button" className="ciel-interieur" data-interieur onClick={() => p.select(p.selected)} aria-label={t("Voir le détail", "See the details")}>
            <span>{p.interieur[p.selected]}</span>
          </button>
        )}
      </div>
      <div className="ciel-vue ciel-vue-projet" role="group" aria-label={t("Orienter la constellation", "Constellation view controls")}>
        <button type="button" onClick={() => moteur.current?.zoom(1 / 1.35)} aria-label={t("Dézoomer", "Zoom out")} title={t("Dézoomer", "Zoom out")}><Minus aria-hidden /></button>
        <button type="button" onClick={() => moteur.current?.cadrer("moi")} aria-label={t("Recentrer la vue", "Reset the view")} title={t("Recentrer la vue", "Reset the view")}><LocateFixed aria-hidden /></button>
        <button type="button" onClick={() => moteur.current?.zoom(1.35)} aria-label={t("Zoomer", "Zoom in")} title={t("Zoomer", "Zoom in")}><Plus aria-hidden /></button>
        <button type="button" data-pivot onClick={() => moteur.current?.tourner(-Math.PI / 8)} aria-label={t("Tourner à gauche", "Rotate left")} title={t("Tourner à gauche", "Rotate left")}><RotateCcw aria-hidden /></button>
        <button type="button" data-pivot onClick={() => moteur.current?.tourner(Math.PI / 8)} aria-label={t("Tourner à droite", "Rotate right")} title={t("Tourner à droite", "Rotate right")}><RotateCw aria-hidden /></button>
      </div>
    </div>
  );
}
