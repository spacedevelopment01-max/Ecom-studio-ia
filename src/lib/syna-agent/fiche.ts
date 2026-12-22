/**
 * LA FICHE DU CLIENT (le socle, accepté par le propriétaire le 21 novembre 2026) : tout ce que le client a dit, avec ses
 * mots exacts et la date — ce qu'il fait, ce qu'il aime, ce qu'il refuse, ce qu'il a choisi — et la portée de chaque
 * élément (pour tout, ou seulement pour le logo, les images, le site, les publications, les publicités).
 *
 * Une seule façon de faire : ses réponses de départ (`journey.start`), ses notes (ici), ses mots corrigés
 * (`client-wording`), ce qu'il garde en refonte et ses choix (identité, angle, site : lus dans le parcours). La fiche est
 * relue EN ENTIER par SINA à chaque pas, et donnée en entier avant chaque création (recherche : une information donnée
 * par morceaux fait perdre 39 % de qualité, la redonner en un bloc rétablit le niveau ; cause réelle du 21 novembre :
 * le refus de la goutte d'eau n'arrivait ni au dessinateur du logo ni au relecteur). Le client la lit et la corrige
 * (« Ce que SINA sait de toi »).
 *
 * Les notes vivent dans `agent_conversations.state_json.fiche`, à côté du parcours : elles existent aussi pour un fil
 * ouvert sur un projet d'avant SINA (qui n'a pas de parcours).
 */
import { all, json, now, one, run, tx } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { loadWordingRules } from "../client-wording";
import { memory } from "../projects";
import { relevantNotes, type Domain } from "./memory-domains";
import { estPrive } from "./prive";
import { excludePrevious, mentionsOneOf } from "./recalled-messages";
import { FIELD_LABEL, START_FIELDS, journeyOf, updateJourney, type Journey } from "./journey";
import { ETAT_LABEL, faitsDeLaFiche, faitsDuProjet, enregistrerLesFaits, libelleDuSujet, nomsDonnes, type EtatDuFait, type FaitAMontrer } from "./faits-a-montrer";

/** « prive » : ce qu'il confie à SINA seule (`prive.ts`), jamais donné à ceux qui écrivent ou dessinent. */
export const GENRES = ["fait", "aime", "refuse", "prive"] as const;
export type Genre = (typeof GENRES)[number];
/** À quoi s'applique ce que le client a dit. « tout » vaut partout. */
export const PORTEES = ["tout", "marque", "logo", "images", "site", "publications", "publicites"] as const;
export type Portee = (typeof PORTEES)[number];
export const PORTEE_LABEL: Record<Portee, { fr: string; en: string }> = {
  tout: { fr: "pour tout", en: "for everything" }, marque: { fr: "pour la marque", en: "for the brand" }, logo: { fr: "pour le logo", en: "for the logo" },
  images: { fr: "pour les images", en: "for the images" }, site: { fr: "pour le site", en: "for the site" },
  publications: { fr: "pour les publications", en: "for the posts" }, publicites: { fr: "pour les publicités", en: "for the ads" },
};
export const GENRE_LABEL: Record<Genre, { fr: string; en: string }> = { fait: { fr: "Ce qu'il nous a dit", en: "What they told us" }, aime: { fr: "Ce qu'il aime", en: "What they like" }, refuse: { fr: "Ce qu'il refuse", en: "What they refuse" }, prive: { fr: "Entre vous deux (tu t'en sers pour le conseiller, jamais dans ses textes)", en: "Between you two (for your advice only, never in their copy)" } };

/**
 * Ce qu'une portée couvre : un refus « pour la marque » vaut pour son logo et ses images ; « pour les images » vaut pour
 * toutes les images (logo compris, publications et publicités comprises).
 */
const COUVRE: Record<Portee, Portee[]> = {
  tout: [...PORTEES], marque: ["marque", "logo", "images"], logo: ["logo"], images: ["images", "logo", "publications", "publicites"],
  site: ["site"], publications: ["publications"], publicites: ["publicites"],
};
export const couvre = (portee: Portee, usage: Portee) => COUVRE[portee].includes(usage);

export type FicheNote = {
  sujet: string; value: string; at: number;
  /** Fait, goût ou refus ; une ancienne note sans genre est un fait. */
  genre?: Genre;
  /** Portée ; une ancienne note sans portée vaut pour tout. */
  portee?: Portee;
  /** Corrigée par le client lui-même, sur sa fiche. */
  corrigeLe?: number;
  domaine?: Domain;
  decision?: boolean;
};
/** `faits` : les faits à montrer (27 novembre 2026, `faits-a-montrer.ts`) ; un ancien fil n'en a pas. */
export type Fiche = { version: 1; notes: FicheNote[]; faits?: FaitAMontrer[] };
// Limite de lecture dans une réponse. La fiche modifiable conserve chaque sujet.
export const NOTES_MAX = 80;

const stateOf = (cid: string) => one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid);

/** La fiche d'un fil, y compris les anciennes notes du parcours. */
export function ficheOf(cid: string): Fiche {
  const row = stateOf(cid);
  if (!row) throw new HttpError(404, L("Conversation introuvable.", "Conversation not found."));
  return readFiche(row.state_json);
}

function readFiche(state: string | null): Fiche {
  const st = json<any>(state ?? "{}", {});
  const notes = Array.isArray(st.fiche?.notes) ? st.fiche.notes : Array.isArray(st.parcours?.notes) ? st.parcours.notes : [];
  const faits = Array.isArray(st.fiche?.faits) ? st.fiche.faits : undefined;
  return { version: 1, notes: notes.filter((n: any) => n && typeof n.sujet === "string" && typeof n.value === "string"), ...(faits ? { faits } : {}) };
}

/** Mise à jour atomique de la fiche. */
export function updateFiche(cid: string, change: (f: Fiche) => void): Fiche {
  return tx(() => {
    const row = stateOf(cid);
    if (!row) throw new HttpError(404, L("Conversation introuvable.", "Conversation not found."));
    const st = json<any>(row.state_json ?? "{}", {});
    const f = readFiche(row.state_json);
    change(f);
    run("UPDATE agent_conversations SET state_json=?, updated_at=? WHERE id=?", JSON.stringify({ ...st, fiche: f }), now(), cid);
    return f;
  });
}

const sameSubject = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Une note ajoutée remplace celle du même sujet (le client a changé d'avis : la plus récente compte). */
export type NoteInput = Omit<FicheNote, "at" | "corrigeLe">;
export function addNotes(cid: string, notes: NoteInput[]): Fiche {
  return updateFiche(cid, (f) => {
    const at = Date.now();
    const pid = one<{project_id:string|null}>("SELECT project_id FROM agent_conversations WHERE id=?",cid)?.project_id;
    const previousNotes = pid ? notesDuProjet(pid) : f.notes;
    const old = previousNotes.filter((x) => notes.some((n) => sameSubject(x.sujet, n.sujet) && x.value !== n.value.trim()));
    if (old.length) {
      const current = one<{seq: number}>("SELECT max(seq) seq FROM syna_messages WHERE conversation_id=? AND role='user'", cid);
      for (const other of pid ? threadsOf(pid) : [cid]) excludePrevious(other, old.map((x) => x.value), other === cid ? current?.seq ?? undefined : undefined);
    }
    for (const n of notes) {
      const previous = previousNotes.find((x) => sameSubject(x.sujet, n.sujet));
      const domaine = n.domaine ?? previous?.domaine;
      // Répéter une information ne vaut ni révocation d'un refus ni changement de portée.
      const same = previous?.value === n.value.trim() ? previous : undefined;
      const genre = same && (!n.genre || n.genre === "fait") ? same.genre : n.genre;
      const portee = same && (!n.portee || n.portee === "tout") ? same.portee : n.portee;
      f.notes = [...f.notes.filter((x) => !sameSubject(x.sujet, n.sujet)), {
        sujet: n.sujet.trim(), value: n.value.trim(), at, genre: genre ?? "fait", portee: portee ?? "tout",
        ...(domaine && { domaine }), ...((n.decision || same?.decision) && { decision: true }),
        ...(same?.corrigeLe && { corrigeLe: same.corrigeLe }),
      }];
    }
  });
}

/** Les fils d'un projet, du plus récent au plus ancien. */
const threadsOf = (projectId: string) => all<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=? ORDER BY updated_at DESC", projectId).map((r) => r.id);

/** Toutes les notes d'un projet (tous ses fils), sans doublon de sujet : la plus récente compte. */
export function notesDuProjet(projectId: string): FicheNote[] {
  const subjects = new Map<string, FicheNote>();
  const rows = all<{state_json: string | null}>(
    "SELECT state_json FROM agent_conversations WHERE project_id=? ORDER BY updated_at DESC", projectId,
  );
  for (const row of rows) for (const n of readFiche(row.state_json).notes) {
    const k = n.sujet.trim().toLowerCase(), old = subjects.get(k);
    if (!old || (n.corrigeLe ?? n.at) > (old.corrigeLe ?? old.at)) subjects.set(k, n);
  }
  const out = [...subjects.values()];
  // Notes d'avant la fiche, écrites dans la mémoire du projet (clés « syna.* » de source client) : lues, jamais réécrites.
  try {
    for (const m of memory(projectId)) {
      if (!m.key.startsWith("syna.") || !["fact", "decision"].includes(m.kind) || m.source !== "user" || m.status !== "confirmed") continue;
      const sujet = m.key.slice(5).trim(), value = m.value.replace(/\s+/g, " ").trim();
      if (!sujet || !value || /^[[{]/.test(value) || ANCIENNES_CLES_DU_STUDIO.test(sujet) || out.some((x) => sameSubject(x.sujet, sujet))) continue;
      out.push({ sujet, value, at: m.updated_at, genre: "fait", portee: "tout", ...(m.kind === "decision" && { decision: true }) });
    }
  } catch { /* mémoire absente */ }
  return out.sort((a, b) => a.at - b.at);
}
/** Clés « syna.* » que le Studio écrivait lui-même dans la mémoire (ce ne sont pas des paroles du client). */
const ANCIENNES_CLES_DU_STUDIO = /^(identite|nom|langues|slogan|depart|garder|custom_|mockup|css|step|product_|remises|agent|site|brand|angles|posts|studio|dessin)/i;

/** Le fil du parcours de création d'un projet (le plus récent qui en a un), pour lire ses choix. */
export function journeyDuProjet(projectId: string): { cid: string; j: Journey } | null {
  for (const cid of threadsOf(projectId)) { try { const j = journeyOf(cid); if (!j.outside) return { cid, j }; } catch { /* fil illisible */ } }
  return null;
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const dateFr = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };
export const genreOf = (n: FicheNote): Genre => n.genre ?? "fait";
/** Ce que lisent ceux qui écrivent, dessinent ou cherchent un angle : tout, sauf ses confidences. Un refus se lit toujours : il dit quoi éviter. */
export const notesPubliques = (notes: FicheNote[]): FicheNote[] => notes.filter((n) => genreOf(n) !== "prive" && (genreOf(n) === "refuse" || !estPrive(n.sujet, n.value)));
/**
 * Un refus qui parle de personnes (mains, visage, silhouette, corps, enfant…) vaut pour les IMAGES, jamais « pour tout »
 * (essai réel de Nadia, 23 novembre 2026 : « Mes mains je veux bien de temps en temps mais pas mon visage », noté
 * « pour tout », arrivait au dessinateur de ses trois logos). Lu ainsi même sur une note écrite avant cette règle.
 */
export const PARLE_DE_PERSONNES = /(?<![\p{L}])(mains?|visages?|silhouettes?|corps|personnes?|enfants?|bébés?|gens|humains?|femmes?|hommes?|mannequins?|figurants?|portraits?|têtes?|doigts?|bras|peau|yeux|sourires?|selfies?|moi-même|ma tête|ma photo|ma figure)(?![\p{L}])/iu;
/** « fait main », « à la main » parlent du métier, pas d'une personne montrée. */
export const parleDePersonnes = (t: string): boolean => PARLE_DE_PERSONNES.test(t.replace(/(?<![\p{L}])(faite?s?|à la|a la) main(?![\p{L}])/giu, " "));
export const porteeOf = (n: FicheNote): Portee => {
  const p = n.portee ?? "tout";
  return genreOf(n) === "refuse" && (p === "tout" || p === "marque") && parleDePersonnes(n.value) ? "images" : p;
};

/** Les refus du client qui valent pour cet usage, mot pour mot. */
const vautPour = (n: FicheNote, usages: Portee | Portee[]) => (Array.isArray(usages) ? usages : [usages]).some((u) => couvre(porteeOf(n), u));
export function refusPour(notes: FicheNote[], usage: Portee | Portee[]): string[] {
  return notes.filter((n) => genreOf(n) === "refuse" && vautPour(n, usage)).map((n) => n.value);
}
/**
 * Les refus qui touchent un logo, mot pour mot : ceux notés pour le logo, et ceux pour la marque ou pour tout (« pas de
 * rose »), jamais ceux des images (personnes, mains, visage). Pour le RELECTEUR seulement : depuis le 23 novembre 2026, le
 * dessinateur du logo ne reçoit que le métier et le nom, et on ne demande plus au client ce qu'il veut dans son logo.
 */
export function refusPourLeLogo(notes: FicheNote[]): string[] {
  return notes.filter((n) => genreOf(n) === "refuse" && ["logo", "marque", "tout"].includes(porteeOf(n))).map((n) => n.value);
}
/** Ce que le client a dit de l'image qu'il veut (ses goûts et ses refus qui valent pour ces usages), mot pour mot. */
export function goutsPour(notes: FicheNote[], usage: Portee | Portee[]): string[] {
  return notes.filter((n) => (genreOf(n) === "refuse" || genreOf(n) === "aime") && vautPour(n, usage)).map((n) => `${genreOf(n) === "refuse" ? "Il ne veut pas : " : "Il aime : "}${n.value}`);
}

/** Ses choix, lus dans le parcours (jamais écrits par SINA). */
export function choixDuClient(j: Journey): string[] {
  const out: string[] = [];
  const route = j.identityChoice ? j.identities?.list.find((x) => x.key === j.identityChoice!.key) : undefined;
  if (j.identityChoice) out.push(`Identité choisie : ${j.identityChoice.key}${route ? ` « ${j.identityChoice.edits?.name ?? route.name} »` : ""}${Object.keys(j.identityChoice.mix ?? {}).length ? ` (avec ${Object.entries(j.identityChoice.mix).map(([p, k]) => `${p} de ${k}`).join(", ")})` : ""}, le ${dateFr(j.identityChoice.at)}.`);
  if (j.steps[3]?.status === "done" && j.steps[3].at) out.push(`Marque complète validée le ${dateFr(j.steps[3].at)}.`);
  const angle = j.angleChoice ? j.angles?.list.find((x) => x.id === (j.angleChoice!.ids?.[0] ?? j.angleChoice!.id)) : undefined;
  if (j.angleChoice) out.push(`Angle choisi : « ${angle?.title ?? j.angleChoice.id} », le ${dateFr(j.angleChoice.at)}.`);
  if (j.steps[5]?.status === "done" && j.steps[5].at) out.push(`Activité validée le ${dateFr(j.steps[5].at)}.`);
  if (j.customChosenAt) out.push(`Site validé le ${dateFr(j.customChosenAt)}.`);
  else if (j.steps[8]?.status === "done" && j.steps[8].at) out.push(`Site validé le ${dateFr(j.steps[8].at)}.`);
  return out;
}

/**
 * La fiche entière, telle qu'elle est relue avant chaque création et à chaque pas de SINA. Rien n'y est résumé ni
 * reformulé : ses mots sont entre guillemets.
 */
export function ficheTexte(o: { j: Journey; notes: FicheNote[]; projectId?: string | null; /** Ses faits à montrer (`faits-a-montrer.ts`). */ faits?: readonly FaitAMontrer[] }): string {
  const { j } = o;
  const priority = (n: FicheNote) => n.genre === "refuse" ? 2 : n.corrigeLe || n.decision ? 1 : 0;
  let left = 16000;
  const kept = new Set<FicheNote>();
  for (const n of [...o.notes].reverse().sort((a, b) => priority(b) - priority(a) || (b.corrigeLe ?? b.at) - (a.corrigeLe ?? a.at))) {
    const cost = n.sujet.length + n.value.length + 80;
    if (kept.size >= NOTES_MAX || left < cost) continue;
    kept.add(n);
    left -= cost;
  }
  const notes = o.notes.filter((n) => kept.has(n));
  const lines: string[] = ["# La fiche du client (avec ses mots)"];
  if (notes.length < o.notes.length) lines.push(`Encore ${o.notes.length - notes.length} notes dans sa fiche. Recherche les sujets utiles avec memory.search avant de lui poser une question ou de créer.`);
  const start = START_FIELDS.filter((f) => j.start[f]).map((f) => {
    const a = j.start[f]!;
    const v = a.status === "answered" ? (f === "business" ? (a.value === "services" ? "des services" : "des produits") : `« ${a.value} »`) : a.status === "later" ? "il répondra plus tard" : "rien à dire";
    return `- ${FIELD_LABEL[f].fr} : ${v} (${dateFr(a.at)}${a.source !== "client" ? `, source : ${a.source === "site" ? "son site" : a.source === "photo" ? "ses photos" : "formulaire"}` : ""})`;
  });
  if (start.length) lines.push("## Ses réponses", ...start);
  // Les faits à montrer (27 novembre 2026) : seuls ceux qu'il a donnés, mot pour mot ; ce qu'il ne veut pas montrer est dit
  // par son sujet, jamais par sa valeur ; « je ne sais pas » n'y est pas (le parcours le dit à SINA).
  if (o.faits?.length) {
    const noms = nomsDonnes(o.faits);
    const vivant = (x: FaitAMontrer) => !x.produit || noms.some((n) => n.trim().toLowerCase() === x.produit!.trim().toLowerCase());
    const donnes = o.faits.filter((x) => x.etat === "donne" && vivant(x)).map((x) => `- ${libelleDuSujet(x.sujet)}${x.produit ? ` de « ${x.produit} »` : ""} : ${x.sujet === "noms" ? (x.noms ?? []).map((n) => `« ${n} »`).join(", ") : `« ${x.valeur ?? ""} »`}`);
    const caches = o.faits.filter((x) => x.etat === "ne_montre_pas" && vivant(x)).map((x) => `- ${libelleDuSujet(x.sujet)}${x.produit ? ` de « ${x.produit} »` : ""}`);
    if (donnes.length) lines.push("## Ce qui peut s'écrire sur ses images et son site (mentions vraies, mot pour mot ; rien d'autre)", ...donnes);
    if (caches.length) lines.push("## Ce qu'il ne veut pas montrer (jamais écrit ni montré)", ...caches);
  }
  for (const g of GENRES) {
    const list = notes.filter((n) => genreOf(n) === g);
    if (list.length) lines.push(`## ${GENRE_LABEL[g].fr}`, ...list.map((n) => `- ${n.sujet} : « ${n.value} » (${PORTEE_LABEL[porteeOf(n)].fr}, ${dateFr(n.corrigeLe ?? n.at)}${n.corrigeLe ? ", corrigé par lui" : ""}${n.decision ? ", décision confirmée" : ""})`));
  }
  const choix = choixDuClient(j);
  if (choix.length) lines.push("## Ses choix (validés par lui : on n'y touche que s'il le demande)", ...choix.map((c) => `- ${c}`));
  if (j.keep.length) lines.push("## Ce qu'il garde tel quel", `- ${j.keep.join(", ")}${j.keptValues?.name ? ` ; nom « ${j.keptValues.name} »` : ""}${j.keptValues?.slogan ? ` ; slogan « ${j.keptValues.slogan} »` : ""}`);
  if (o.projectId) {
    const w = (() => { try { return loadWordingRules(o.projectId!); } catch { return []; } })();
    if (w.length) lines.push("## Ses mots (corrigés une fois, valables pour toujours)", ...w.map((r) => `- « ${r.use} », jamais « ${r.avoid} »`));
  }
  if (lines.length === 1) lines.push("Rien encore.");
  return lines.join("\n");
}

/** Le support nommé dans la demande prime sur l'étape affichée. Une demande peut en viser plusieurs. */
function supportsDuMessage(text: string, phase: number): Portee[] {
  const clean = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const matches: Portee[] = [];
  if (/\b(pubs?|publicites?|publicitaires?|annonces?|ads?|advertisements?)\b/.test(clean)) matches.push("publicites");
  if (/\b(posts?|publications?|reseaux|stories|reels?|social media)\b/.test(clean)) matches.push("publications");
  if (/\b(site|sites|page|pages|boutique|shopify|website|homepage|accueil)\b/.test(clean)) matches.push("site");
  if (/\blogos?\b/.test(clean)) matches.push("logo");
  if (/\b(visuels?|images?|photos?)\b/.test(clean)) matches.push("images");
  if (matches.length) return matches;
  const byPhase: Partial<Record<number, Portee>> = { 2: "logo", 5: "site", 6: "site", 7: "publications", 8: "publicites" };
  return [byPhase[phase] ?? "tout"];
}
export function notesVisibles(notes: FicheNote[], faits: readonly FaitAMontrer[]) {
  const hidden = mentionsOneOf(faits.filter(f => f.etat === "ne_montre_pas").flatMap(f => [f.valeur ?? "", ...(f.noms ?? [])]));
  return notes.filter(n => !hidden(n.sujet + " " + n.value));
}

export const indispensable = (n: FicheNote) => !!(n.decision || n.corrigeLe || n.genre === "refuse");

/** Même source à la rédaction et à la relecture. Aucune copie persistante ou issue d'un autre projet. */
export function notesPourCreation(pid: string, usage: "site" | "publications" | "publicites"): FicheNote[] {
  const notes = notesPubliques(notesVisibles(notesDuProjet(pid), faitsDuProjet(pid)));
  const rank = (n: FicheNote) => (n.genre === "refuse" ? 8 : n.corrigeLe ? 6 : n.decision ? 4 : 0) + (porteeOf(n) === "tout" ? 1 : 0);
  return notes.filter(n => vautPour(n, usage === "site" ? ["site", "images", "logo"] : usage))
    .sort((a,b) => rank(b) - rank(a) || (b.corrigeLe ?? b.at) - (a.corrigeLe ?? a.at));
}

/** La fiche du fil, avec les décisions et refus du support en tête de la sélection. */
export function ficheDuFil(cid: string, projectId?: string | null, focus?: { text: string; phase: number }): string {
  const j = journeyOf(cid);
  const faits = projectId ? faitsDuProjet(projectId) : faitsDeLaFiche(ficheOf(cid));
  const allNotes = notesVisibles(projectId ? notesDuProjet(projectId) : ficheOf(cid).notes, faits);
  const supports = focus ? supportsDuMessage(focus.text, focus.phase) : [];
  const notes = focus ? relevantNotes(allNotes, focus.text, focus.phase, n =>
    vautPour(n, supports) && indispensable(n) ? 48 : 0) : allNotes;
  const page = ficheTexte({ j, notes, projectId, faits });
  return page + (notes.length < allNotes.length ? "\nSélection de la fiche. Pour les autres notes et refus, utilise memory.search avant de créer ou de redemander." : "");
}
/** La fiche entière d'un projet (fil du parcours, notes de tous ses fils). */
export function ficheDuProjet(projectId: string): string {
  const jp = journeyDuProjet(projectId);
  return ficheTexte({ j: jp?.j ?? journeyOf(threadsOf(projectId)[0] ?? ""), notes: notesDuProjet(projectId), projectId, faits: faitsDuProjet(projectId) });
}

/** Ce que le client voit sur sa fiche (« Ce que SINA sait de toi »). */
export type FicheVue = {
  reponses: { champ: string; label: string; value: string; status: string; at: number }[];
  notes: (FicheNote & { genre: Genre; portee: Portee; genreLabel: string; porteeLabel: string })[];
  choix: string[]; mots: { avoid: string; use: string }[]; garde: string[];
  /** Les faits à montrer, qu'il corrige lui-même (sa valeur, ou « à ne pas montrer »). */
  faits: { sujet: string; label: string; produit?: string; value: string; etat: EtatDuFait; etatLabel: string; at: number; corrigeLe?: number }[];
};
export function ficheVue(cid: string, projectId: string | null, lang: "fr" | "en" = "fr"): FicheVue {
  const j = journeyOf(cid);
  const notes = projectId ? notesDuProjet(projectId) : ficheOf(cid).notes;
  return {
    reponses: START_FIELDS.filter((f) => j.start[f] && f !== "business").map((f) => ({ champ: f, label: FIELD_LABEL[f][lang], value: j.start[f]!.value, status: j.start[f]!.status, at: j.start[f]!.at })),
    notes: notes.map((n) => ({ ...n, genre: genreOf(n), portee: porteeOf(n), genreLabel: GENRE_LABEL[genreOf(n)][lang], porteeLabel: PORTEE_LABEL[porteeOf(n)][lang] })),
    choix: choixDuClient(j),
    mots: projectId ? (() => { try { return loadWordingRules(projectId).map((r) => ({ avoid: r.avoid, use: r.use })); } catch { return []; } })() : [],
    garde: j.keep,
    faits: (projectId ? faitsDuProjet(projectId) : faitsDeLaFiche(ficheOf(cid))).map((x) => ({
      sujet: x.sujet, label: libelleDuSujet(x.sujet, lang), ...(x.produit ? { produit: x.produit } : {}),
      value: x.etat !== "donne" ? "" : x.sujet === "noms" ? (x.noms ?? []).join(" ; ") : x.valeur ?? "", etat: x.etat, etatLabel: ETAT_LABEL[x.etat][lang], at: x.at, ...(x.corrigeLe ? { corrigeLe: x.corrigeLe } : {}),
    })),
  };
}

/** Ce que le client corrige lui-même sur sa fiche : une note (changée ou effacée) ou une de ses réponses de départ. */
export type Correction =
  | { type: "note"; sujet: string; value: string | null; genre?: Genre; portee?: Portee; domaine?: Domain }
  | { type: "reponse"; champ: (typeof START_FIELDS)[number]; value: string }
  /** Un fait à montrer : sa valeur corrigée (donné), ou « à ne pas montrer » (value null). */
  | { type: "fait"; sujet: string; produit?: string; value: string | null };

/**
 * Le client corrige sa fiche (« Ce que SINA sait de toi ») : sa correction remplace ce qui était noté, datée et marquée
 * « corrigé par lui » ; une note effacée ne revient pas (une ancienne note de la mémoire du projet est écartée aussi).
 */
export function corrigerFiche(projectId: string, c: Correction): void {
  tx(() => correct(projectId, c));
}
function correct(projectId: string, c: Correction): void {
  const jp = journeyDuProjet(projectId), cids = threadsOf(projectId), home = jp?.cid ?? cids[0];
  if (!home) throw new HttpError(404, L("Aucune conversation avec SINA pour ce projet.", "No conversation with SINA for this project."));
  const remove = (old: (string | undefined)[]) => {
    const values = old.filter((x): x is string => !!x && x.trim() !== c.value?.trim());
    if (values.length) for (const cid of cids) excludePrevious(cid, values);
  };
  if (c.type === "fait") {
    const etat: EtatDuFait = c.value == null ? "ne_montre_pas" : "donne";
    if (etat === "donne" && !c.value!.trim()) throw new HttpError(400, L("Réponse vide.", "Empty answer."));
    const avant = faitsDuProjet(projectId).find((x) => x.sujet === c.sujet && (x.produit ?? "") === (c.produit ?? ""));
    remove([avant?.valeur, ...(avant?.noms ?? [])]);
    const noms = c.sujet === "noms" && etat === "donne" ? c.value!.split(/\s*[;\n]\s*/u).map((x) => x.trim()).filter(Boolean) : undefined;
    enregistrerLesFaits(home, [{ sujet: c.sujet, ...(c.produit ? { produit: c.produit } : {}), etat, ...(noms ? { noms } : etat === "ne_montre_pas" && avant?.noms ? { noms: avant.noms } : {}), ...(etat === "donne" && !noms ? { valeur: c.value!.trim() } : avant?.valeur ? { valeur: avant.valeur } : {}), corrigeLe: Date.now() }]);
    return;
  }
  if (c.type === "reponse") {
    if (c.champ === "business" || c.champ === "keep") throw new HttpError(400, L("Cette réponse ne se corrige pas ici : demande-le à SINA.", "Ask SINA to change this."));
    if (!c.value.trim()) throw new HttpError(400, L("Réponse vide.", "Empty answer."));
    remove([journeyOf(home).start[c.champ]?.value]);
    updateJourney(home, (j) => { j.start[c.champ] = { value: c.value.trim(), status: "answered", source: "client", at: Date.now() }; });
    return;
  }
  const sujet = c.sujet.trim();
  remove([...cids.flatMap((cid) => ficheOf(cid).notes.filter((n) => sameSubject(n.sujet, sujet)).map((n) => n.value)),
    ...memory(projectId).filter((m) => sameSubject(m.key, `syna.${sujet}`)).map((m) => m.value)]);
  tx(() => {
    const old = notesDuProjet(projectId).find((n) => sameSubject(n.sujet, sujet));
    // Le sujet est effacé de tous les fils du projet ; la correction s'écrit dans le fil du parcours.
    for (const cid of cids) {
      const f = ficheOf(cid), before = f.notes.find((n) => sameSubject(n.sujet, sujet));
      if (!before && cid !== home) continue;
      updateFiche(cid, (x) => {
        x.notes = x.notes.filter((n) => !sameSubject(n.sujet, sujet));
        if (cid === home && c.value != null && c.value.trim()) x.notes.push({ ...((c.domaine ?? old?.domaine) && { domaine: c.domaine ?? old?.domaine }), ...(old?.decision && (c.genre ?? old.genre) === "fait" && { decision: true }), sujet, value: c.value.trim(), at: old?.at ?? Date.now(), corrigeLe: Date.now(), genre: c.genre ?? old?.genre ?? "fait", portee: c.portee ?? old?.portee ?? "tout" });
      });
    }
    for (const m of memory(projectId)) if (sameSubject(m.key, `syna.${sujet}`)) {
      run("UPDATE memory SET status='rejected', updated_at=? WHERE project_id=? AND key=? AND kind IN ('fact','decision')", now(), projectId, m.key);
    }
  });
}
