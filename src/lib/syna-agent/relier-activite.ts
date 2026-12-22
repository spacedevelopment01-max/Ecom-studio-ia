/**
 * CE QU'IL A DIT À SINA REMPLIT SON PROJET (22 décembre 2026). Un client racontait son métier en première phrase, SINA créait sa
 * marque, et l'onglet « Activité » restait vide : il devait tout récrire, et les autres outils du Studio (publications, publicités,
 * images) travaillaient sans savoir ce qu'il fait. Ses mots, tels quels, remplissent les cases encore vides. SINA garde la trace de ce
 * qu'elle a posé (`Journey.activite`) : il se corrige en lui parlant, son onglet suit ; ce qu'il a écrit lui-même ne bouge jamais, et
 * plus rien ne change une fois son angle choisi (sa fiche nourrit alors déjà ses créations). Aucune IA.
 */
import { guessSector } from "../engine/local";
import { activeStrategy } from "../marketing-strategy";
import type { SectorId } from "../project-types";
import { loadProject, saveProduct } from "../projects";
import { journeyOf, updateJourney, type StartField } from "./journey";
import { chosenRoute } from "./logos";

/** Ce que SINA a posé dans l'onglet « Activité », mot pour mot : le seul qu'elle a le droit de changer. */
export interface ActivitePosee { summary?: string; sector?: SectorId; name?: string; category?: string; difference?: string }

const CE_QUI_CHANGE = { summary: "présentation", sector: "secteur", name: "activité", category: "métier", difference: "différence" } as const;
const CLE = "difference";

/** « Réparation de vélos, à Nantes » : le descriptif de sa marque ; écrit tout en capitales, il ne se devine pas. */
const enPhrase = (t: string | null | undefined) => {
  const s = (t ?? "").replace(/\s+/g, " ").trim().replace(/[.·]+$/, "");
  return /\p{Ll}/u.test(s) ? s.replace(/^./u, (c) => c.toUpperCase()) : "";
};
/** Sa première phrase, si elle nomme ce qu'il fait (« Coach sportif à Lyon ») ; une phrase en « je » n'est pas un intitulé. */
const intitule = (offre: string) => {
  const t = offre.split(/[.;:!?\n(]/)[0].replace(/\s+/g, " ").trim();
  return t.length >= 3 && t.length <= 90 && !/^(je|j'|j’|nous|on|c'est|c’est|mon|ma|mes|un|une|i|i'm|we|my|our|a|an)(?=[\s'’]|$)/i.test(t) ? t.replace(/^./u, (c) => c.toUpperCase()) : "";
};

/** Reporte ses réponses dans l'onglet « Activité ». Rend ce qui a changé, en mots du client. */
export function relierLActivite(projectId: string, conversationId: string): string[] {
  try { if (activeStrategy(projectId)) return []; } catch { /* base sans angle : rien à protéger */ }
  const j = journeyOf(conversationId), p = loadProject(projectId), next = structuredClone(p.product), avant = j.activite ?? {}, pose: ActivitePosee = {}, changes: string[] = [];
  const dit = (f: StartField) => (j.start[f]?.status === "answered" ? j.start[f]!.value.replace(/\s+\n/g, "\n").trim() : ""), offre = dit("offer");
  const descripteur = enPhrase((() => { try { return chosenRoute(j)?.board.descriptor; } catch { return null; } })());
  /** La case est-elle à elle : vide au départ, ou encore telle qu'elle l'avait posée ? Une case vidée par le client reste vide. */
  const aElle = (k: keyof ActivitePosee, present: string) => (present ? present === avant[k] : avant[k] === undefined);
  const poser = <K extends keyof ActivitePosee>(k: K, present: string, valeur: ActivitePosee[K] | "" | null, ecrire: (v: NonNullable<ActivitePosee[K]>) => void) => {
    if (!valeur || !aElle(k, present)) return;
    pose[k] = valeur as ActivitePosee[K];
    if (present !== valeur) { ecrire(valeur as NonNullable<ActivitePosee[K]>); changes.push(CE_QUI_CHANGE[k]); }
  };
  poser("summary", next.summary.trim(), offre.slice(0, 2000).trim(), (v) => { next.summary = v; next.summaryStatus = "provided"; });
  poser("sector", next.sector ?? "", offre ? guessSector(offre, p.business) : null, (v) => { next.sector = v; });
  // L'intitulé ne vaut que pour une activité : le nom d'un produit vient du catalogue, jamais d'une phrase.
  // Ses mots passent avant le descriptif de sa marque, qui n'est qu'une proposition.
  const sien = intitule(offre), nom = (sien || descripteur).slice(0, 160).trim();
  if (p.business === "services") poser("name", next.name.trim(), nom, (v) => { next.name = v; next.nameStatus = sien ? "provided" : "proposed"; });
  poser("category", next.category.trim(), nom.split(/,| · | – | — /)[0].trim().slice(0, 120), (v) => { next.category = v; });
  const deja = next.facts.find((f) => f.key === CLE);
  poser("difference", deja?.value.trim() ?? "", dit("difference").slice(0, 600).trim(), (v) => {
    if (deja) deja.value = v;
    else next.facts = [...next.facts, { key: CLE, label: "Ce qui le rend différent", value: v, status: "confirmed", source: "user", topic: "activity" }];
  });
  if (changes.length) saveProduct(projectId, next);
  if (changes.length || Object.keys(pose).some((k) => pose[k as keyof ActivitePosee] !== avant[k as keyof ActivitePosee])) updateJourney(conversationId, (x) => { x.activite = { ...avant, ...pose }; });
  return changes;
}

/** Un projet commencé avant : au début d'une demande, son onglet encore vide se remplit de ce qu'il avait déjà dit (une seule fois). */
export function rattraperLActivite(projectId: string | null | undefined, conversationId: string): void {
  if (!projectId) return;
  try {
    const j = journeyOf(conversationId);
    if (j.steps[0]?.status === "done" && !j.activite && !loadProject(projectId).product.summary.trim()) relierLActivite(projectId, conversationId);
  } catch { /* un rattrapage manqué n'arrête jamais une réponse */ }
}
