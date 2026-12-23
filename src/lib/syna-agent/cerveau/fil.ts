/**
 * LE FIL DE SINA, tel que le modèle le relit (22 décembre 2026).
 *
 * Avant, chaque réflexion repartait de zéro : le fil était réécrit en texte, les résultats d'outils coupés à 300 signes, et
 * ce qu'elle avait pensé au pas précédent était perdu. Maintenant le fil est une vraie conversation : ses réponses y
 * reviennent telles que le modèle les a produites (sa réflexion comprise), chaque geste y a son résultat, et les images
 * qu'elle a regardées y restent.
 *
 * Deux règles le tiennent :
 *  1. AJOUT SEUL. Ce qui a été envoyé ne change plus jamais : le fournisseur garde le début en mémoire (repris au
 *     vingtième du prix) et refuse la réflexion d'un fil réécrit. Tout ce que SINA doit apprendre de neuf (sa fiche a
 *     changé, une étape s'ouvre, un travail est fini) s'ajoute à la fin, dans un message du Studio (`<studio>`).
 *  2. UN NOUVEAU FIL quand l'ancien ne vaut plus son prix : trop long, froid (le fournisseur l'a oublié), ou écrit avec une
 *     autre consigne ou d'autres outils. Il commence par l'état complet du projet, sa fiche entière et vos derniers
 *     échanges en clair. Rien n'est résumé par l'IA, donc rien n'est inventé ni payé.
 *
 * Tout vit dans `syna_messages` (le journal du fil) ; ce que le Studio écrit pour SINA y est une ligne « event » de genre
 * `fil` (début) ou `etat` (nouvelles), jamais montrée au client.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type Anthropic from "@anthropic-ai/sdk";
import { DATA_DIR, json, one, run, tx } from "../../db";
import { filDeConversation, type SynaMessage } from "../store";
import { enNatif, nomNatif } from "./outils";

type Bloc = Anthropic.Beta.BetaContentBlockParam;
type Message = Anthropic.Beta.BetaMessageParam;

/** À augmenter dès que l'écriture d'une ligne du fil change : les fils en cours repartent alors proprement. */
export const VERSION_DU_FIL = 1;
/** Longueur au-delà de laquelle un nouveau fil commence (signes ; une image compte pour 6 000). */
export const FIL_LONG = 170_000;
/** Un fil que le fournisseur a oublié n'est repris tel quel que s'il est court. */
export const FIL_COURT = 45_000;
/** Le fournisseur garde le fil une heure ; au-delà de ce délai sans appel, il est considéré comme oublié. */
export const FIL_CHAUD_MS = 55 * 60_000;
const IMAGE_EN_SIGNES = 6_000;

/** Une image vue par SINA : rangée une fois pour toutes, pour être renvoyée à l'octet près. */
export type ImageVue = { empreinte: string; label: string };

/** Ce que le Studio retient du fil en cours, dans `agent_conversations.state_json.cerveau`. */
export type EtatDuFil = {
  /** La ligne `fil` qui ouvre ce fil. */
  ligne: number;
  signature: string;
  /** Les outils donnés d'office au début de ce fil, et ceux venus depuis. */
  dOffice: string[]; venus: string[];
  /** Les cahiers déjà donnés dans ce fil, et la dernière étape annoncée (dite une seule fois). */
  cahiers: string[]; annoncee?: string;
  /** Le cahier qu'elle a ouvert elle-même, et l'étape d'alors : un fil allégé en plein travail le reprend, avec ses outils. */
  enCours?: { cahier: string; etape: string | null } | null;
  /** Le dernier état donné, par rubrique : seul ce qui change est redonné. */
  sections: Record<string, string>;
  /** Les images déjà montrées à SINA, tous fils confondus : jamais renvoyées d'elles-mêmes. */
  vues: string[];
  dernierAppel: number;
};

export function etatDuFil(cid: string): EtatDuFil | null {
  const e = json<{ cerveau?: EtatDuFil }>(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)?.state_json ?? "{}", {}).cerveau;
  return e && typeof e.ligne === "number" ? e : null;
}
export function noterLEtatDuFil(cid: string, change: Partial<EtatDuFil>): void {
  tx(() => {
    const st = json<Record<string, unknown>>(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)?.state_json ?? "{}", {});
    run("UPDATE agent_conversations SET state_json=? WHERE id=?", JSON.stringify({ ...st, cerveau: { ...(st.cerveau as object ?? {}), ...change } }), cid);
  });
}

// ------------------------------------------------------------------------------------------------ les images

const dossier = (cid: string) => path.join(DATA_DIR, "storage", "syna", cid, "vues");

/** Range une image telle que SINA la verra (réduite, en JPEG) ; la même image donne toujours la même empreinte. */
export async function garderUneVue(cid: string, data: Buffer, cote = 1200): Promise<string> {
  const empreinte = createHash("sha256").update(data).update(String(cote)).digest("hex").slice(0, 24);
  const fichier = path.join(dossier(cid), `${empreinte}.jpg`);
  if (!fs.existsSync(fichier)) {
    const jpeg = await sharp(data, { failOn: "none" }).rotate().flatten({ background: "#ffffff" }).resize(cote, cote, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
    fs.mkdirSync(dossier(cid), { recursive: true });
    fs.writeFileSync(`${fichier}.tmp`, jpeg);
    fs.renameSync(`${fichier}.tmp`, fichier);
  }
  return empreinte;
}

function blocsDesImages(cid: string, images: readonly ImageVue[] | undefined): Bloc[] {
  return (images ?? []).flatMap((im): Bloc[] => {
    let data: Buffer;
    try { data = fs.readFileSync(path.join(dossier(cid), `${im.empreinte.replace(/[^a-f0-9]/g, "")}.jpg`)); }
    catch { return [{ type: "text", text: `<studio>${im.label} : cette image n'est plus là.</studio>` }]; }
    return [{ type: "text", text: `<studio>${im.label} :</studio>` }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: data.toString("base64") } }];
  });
}

// ------------------------------------------------------------------------------------------------ l'écriture d'une ligne

/** Un texte venu du client ou d'un fichier ne peut pas se faire passer pour le Studio. */
export const sansBalises = (t: string): string => t.replace(/<(\/?)\s*studio\s*>/gi, "‹$1studio›");

export const DISCUSSION = "<studio>Il a coché « En discuter seulement » : réponds, conseille, sans rien modifier. Les outils qui écrivent ou qui créent sont fermés pour cette demande.</studio>";
export const MISSION = "<studio>Il te confie une mission : mène-la jusqu'au bout, en ne t'arrêtant que pour ses choix et ses accords, puis rends-lui compte de ce qui est fait et de ce qui reste.</studio>";

function texteDuClient(c: Record<string, any>): string {
  const jointes = Array.isArray(c.attachments) && c.attachments.length ? `\n<studio>Il joint : ${c.attachments.map((a: unknown) => `pièce ${a}`).join(", ")}.</studio>` : "";
  // Où il est quand il écrit : « celle-ci », « ça », « ici » parlent d'abord de ce qu'il a ouvert.
  const ecran = typeof c.ecran === "string" && c.ecran ? `\n<studio>À l'écran quand il t'écrit : ${sansBalises(c.ecran)}.${/ \(\S+\) (?:ouvert|qu'il)/.test(c.ecran) ? " « Celle-ci », « ça », « ici » parlent d'abord de cela." : ""}</studio>` : "";
  return `${sansBalises(String(c.text ?? ""))}${jointes}${ecran}${c.discussion ? `\n${DISCUSSION}` : ""}${c.mission || c.confiee ? `\n${MISSION}` : ""}`;
}

const CHANGEMENTS_MAX = 12;
/** Ce qu'un geste a donné, en clair : le résumé, la consigne du Studio, ce qui a changé (relu), les données. */
export function texteDuResultat(c: Record<string, any>): string {
  const changes = Array.isArray(c.changes) ? c.changes as { module: string; object: string; summary: string; verified?: boolean }[] : [];
  return [
    c.carte ? `Il a cliqué « ${c.carte.accord ? "Confirmer" : "Refuser"} » sur la carte qui disait : « ${sansBalises(String(c.carte.disait)).replace(/\s*\n\s*/g, " ")} »${c.carte.accord ? "" : ". Il n'a pas dit pourquoi : ne devine pas, propose autre chose ou demande-lui en une phrase"}.` : "",
    `${c.ok ? "Fait" : "Pas fait"} : ${enNatif(String(c.summary ?? ""))}`,
    c.hint ? `À savoir : ${enNatif(String(c.hint))}` : "",
    changes.length ? `Relu dans le projet : ${changes.slice(0, CHANGEMENTS_MAX).map((x) => `${x.object} : ${x.summary}${x.verified ? "" : " (non vérifié)"}`).join(" ; ")}${changes.length > CHANGEMENTS_MAX ? ` ; et ${changes.length - CHANGEMENTS_MAX} autre(s)` : ""}` : "",
    c.ambiguous ? `Plusieurs réponses possibles, à lui de dire : ${c.ambiguous.question} (${(c.ambiguous.choices ?? []).join(" / ")})` : "",
    c.data != null ? (typeof c.data === "string" ? sansBalises(c.data) : `Données : ${sansBalises(JSON.stringify(c.data))}`) : "",
  ].filter(Boolean).join("\n");
}

const PAS_LANCE = "Pas lancé : il n'a pas répondu à la carte, ou la demande s'est arrêtée avant. Lis ce qui suit ; relance seulement si c'est toujours ce qu'il veut.";
export const nomDuGeste = (c: Record<string, any>): string => nomNatif(String(c.tool ?? ""));

/** Ce que devient, dans le fil, une ligne qui n'est ni une réponse du modèle ni le résultat d'un de ses gestes. */
function blocsDeLaLigne(cid: string, m: SynaMessage): Bloc[] {
  const c = m.content ?? {};
  if (m.role === "user") return [{ type: "text", text: texteDuClient(c) }];
  // Un message affiché en son nom mais écrit par le Studio (une carte de reprise, une panne) : elle doit le savoir.
  if (m.role === "assistant") {
    const dit = [c.message, c.question?.text].filter(Boolean).join(" ");
    return dit ? [{ type: "text", text: `<studio>Le Studio lui a affiché ce message en ton nom : « ${sansBalises(dit)} »</studio>` }] : [];
  }
  if (m.role === "tool") return [{ type: "text", text: `<studio>${c.tool === "jobs.wait" ? "" : `${nomDuGeste(c)} — `}${texteDuResultat(c)}</studio>` }, ...blocsDesImages(cid, c.images)];
  if (c.kind === "fil" || c.kind === "etat") return [{ type: "text", text: `<studio>\n${c.texte}\n</studio>` }, ...blocsDesImages(cid, c.images)];
  if (c.kind === "stopped") return [{ type: "text", text: "<studio>Il a cliqué sur « Arrêter » pendant que tu travaillais.</studio>" }];
  if (c.kind === "error") return [{ type: "text", text: `<studio>Ta réponse précédente s'est arrêtée en route : ${sansBalises(String(c.message ?? ""))}</studio>` }];
  if (c.kind === "suite") return [{ type: "text", text: "<studio>Ta réponse a été coupée faute de place. Reprends là où tu t'es arrêtée, sans répéter ce qui est déjà écrit.</studio>" }];
  return [];
}

// ------------------------------------------------------------------------------------------------ le fil entier

/** Les blocs que le modèle a produits, tels quels ; une réponse du Studio (ou d'avant le nouveau cerveau) n'en a pas. */
const brutDe = (m: SynaMessage): Bloc[] | null => (m.role === "assistant" && Array.isArray(m.content?.brut) && m.content.brut.length ? m.content.brut as Bloc[] : null);
const gestesDe = (brut: Bloc[]): string[] => brut.filter((b): b is Extract<Bloc, { type: "tool_use" }> => b.type === "tool_use").map((b) => b.id);

/**
 * Les lignes dans l'ordre où le modèle les a vues : une ligne écrite pendant qu'il réfléchissait (après le dernier message
 * qu'il avait lu, `vuJusqua`) vient après sa réponse, jamais avant.
 */
function dansLOrdreVu(lignes: SynaMessage[]): SynaMessage[] {
  const reponses = lignes.filter((m) => brutDe(m));
  const place = (m: SynaMessage): number => {
    if (brutDe(m)) return m.seq;
    const a = reponses.find((r) => r.seq > m.seq);
    return a && typeof a.content.vuJusqua === "number" && m.seq > a.content.vuJusqua ? a.seq + 0.5 : m.seq;
  };
  return lignes.map((m) => ({ m, p: place(m) })).sort((a, b) => a.p - b.p || a.m.seq - b.m.seq).map((x) => x.m);
}

function resultat(cid: string, id: string, ligne: SynaMessage | undefined): { bloc: Bloc; apres: Bloc[] } {
  if (!ligne) return { bloc: { type: "tool_result", tool_use_id: id, content: PAS_LANCE }, apres: [] };
  const c = ligne.content ?? {}, texte = texteDuResultat(c);
  // Un geste qui fait venir des outils rend leurs références, et rien d'autre : son texte suit, à part.
  if (Array.isArray(c.venus) && c.venus.length) return {
    bloc: { type: "tool_result", tool_use_id: id, content: c.venus.map((n: string) => ({ type: "tool_reference", tool_name: nomNatif(n) })) },
    apres: [{ type: "text", text: `<studio>${nomDuGeste(c)} — ${texte}</studio>` }, ...blocsDesImages(cid, c.images)],
  };
  const images = blocsDesImages(cid, c.images);
  return { bloc: { type: "tool_result", tool_use_id: id, content: images.length ? [{ type: "text", text: texte }, ...images] as never : texte, ...(c.ok ? {} : { is_error: true }) }, apres: [] };
}

/** Le fil prêt à envoyer, à partir des lignes du journal. `vuJusqua` : la dernière ligne qu'il contient. */
export function construire(cid: string, lignes: SynaMessage[]): { messages: Message[]; vuJusqua: number } {
  const parGeste = new Map<string, SynaMessage>();
  // Un résultat dont l'appel est resté dans le fil d'avant se lit en clair, comme une nouvelle du Studio.
  const appels = new Set(lignes.flatMap((m) => gestesDe(brutDe(m) ?? [])));
  const rattache = (m: SynaMessage) => m.role === "tool" && typeof m.content?.toolUseId === "string" && appels.has(m.content.toolUseId);
  for (const m of lignes) if (rattache(m)) parGeste.set(m.content.toolUseId, m);
  const messages: Message[] = [];
  let attendus: string[] = [], tour: Bloc[] = [];
  const fermer = () => {
    const rendus = attendus.map((id) => resultat(cid, id, parGeste.get(id)));
    const content = [...rendus.map((r) => r.bloc), ...rendus.flatMap((r) => r.apres), ...tour];
    if (content.length) messages.push({ role: "user", content });
    attendus = []; tour = [];
  };
  for (const m of dansLOrdreVu(lignes)) {
    const brut = brutDe(m);
    if (brut) {
      fermer();
      if (messages.at(-1)?.role === "assistant") messages.push({ role: "user", content: [{ type: "text", text: "<studio>(suite)</studio>" }] });
      messages.push({ role: "assistant", content: brut });
      attendus = gestesDe(brut);
      continue;
    }
    if (rattache(m)) continue;
    tour.push(...blocsDeLaLigne(cid, m));
  }
  fermer();
  return { messages, vuJusqua: lignes.reduce((a, m) => Math.max(a, m.seq), 0) };
}

/** Les lignes d'un fil : celle qui l'ouvre, puis tout ce qui la suit et ce qu'elle a laissé à la suite (`aPartirDe`). */
export function lignesDuFil(cid: string, ligne: number): SynaMessage[] {
  const ouverture = filDeConversation(cid, ligne)[0];
  if (!ouverture || ouverture.seq !== ligne || ouverture.content?.kind !== "fil") return [];
  const de = Math.min(typeof ouverture.content.aPartirDe === "number" ? ouverture.content.aPartirDe : ligne, ligne);
  const suite = filDeConversation(cid, de).filter((m) => m.seq !== ligne && !(m.role === "event" && m.content?.kind === "fil"));
  // L'ouverture se lit en premier, même si la demande du client a été écrite juste avant elle.
  return [{ ...ouverture, seq: de - 0.5 }, ...suite.map((m) => m)];
}

/**
 * Les points de mémoire du fil : la fin de ce qui part, et la fin du tour d'avant (celle déjà gardée par le fournisseur).
 * Jamais sur la réflexion du modèle, qui se renvoie telle quelle.
 */
export function avecLaMemoire(messages: Message[]): Message[] {
  const tours = messages.map((m, i) => (m.role === "user" ? i : -1)).filter((i) => i >= 0).slice(-2);
  return messages.map((m, i) => {
    if (!tours.includes(i) || !Array.isArray(m.content) || !m.content.length) return m;
    const fin = m.content.length - 1;
    return { ...m, content: m.content.map((b, k) => (k === fin ? { ...b, cache_control: { type: "ephemeral", ttl: "1h" } } as Bloc : b)) };
  });
}

/** Longueur d'un fil, en signes ; une image compte pour ce qu'elle coûte à lire. */
export function longueur(messages: Message[]): number {
  let n = 0;
  JSON.stringify(messages, (k, v) => { if (k === "data" && typeof v === "string" && v.length > 256) { n += IMAGE_EN_SIGNES; return ""; } if (typeof v === "string") n += v.length; return v; });
  return n;
}

// ------------------------------------------------------------------------------------------------ vos échanges, en clair

const court = (t: unknown, max: number) => { const s = String(t ?? "").replace(/\s+/g, " ").trim(); return s.length > max ? `${s.slice(0, max)}…` : s; };
const dateCourte = (t: number) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/**
 * Vos échanges avant ce fil, en clair et sans IA : les derniers presque en entier (la fin de la demande en cours avec ses
 * résultats complets), et avant eux ce que le client a écrit, avec ses mots.
 */
export function vosEchanges(avant: SynaMessage[], o: { derniers?: number } = {}): string {
  const parle = avant.filter((m) => (m.role === "user" && m.content?.text) || (m.role === "assistant" && (m.content?.message || m.content?.question)) || m.role === "tool");
  if (!parle.length) return "";
  const derniereDemande = parle.reduce((a, m, i) => (m.role === "user" ? i : a), -1);
  const debut = Math.max(0, Math.min(derniereDemande < 0 ? parle.length : derniereDemande, parle.length - (o.derniers ?? 24)));
  const anciens = parle.slice(0, debut).filter((m) => m.role === "user");
  const ligne = (m: SynaMessage, i: number): string => {
    const c = m.content;
    if (m.role === "user") return `Lui (${dateCourte(m.createdAt)}) : ${court(sansBalises(c.text), 1500)}`;
    if (m.role === "assistant") return `Toi : ${court(sansBalises([c.message, c.question?.text, c.question?.choices?.length ? `[boutons : ${c.question.choices.join(" | ")}]` : ""].filter(Boolean).join(" ")), 1500)}`;
    // La demande en cours garde ses résultats en entier ; les plus anciens, leur résumé.
    return i + debut > derniereDemande ? `Résultat de ${nomDuGeste(c)} : ${texteDuResultat(c).slice(0, 6000)}` : `Résultat de ${nomDuGeste(c)} : ${court(enNatif(String(c.summary ?? "")), 260)}`;
  };
  return [
    ...(anciens.length ? [`# Ce qu'il t'a écrit avant (ses mots, en bref)`, ...anciens.slice(-50).map((m) => `- ${dateCourte(m.createdAt)} : ${court(sansBalises(m.content.text), 180)}`)] : []),
    "# Vos derniers échanges", ...parle.slice(debut).map(ligne),
  ].join("\n");
}

/** Rien n'a changé : `null`. Peu de lignes ont changé : seulement elles. Presque tout a changé : le texte entier. */
export function ceQuiAChange(avant: string | undefined, apres: string): string | null {
  if (avant === undefined) return apres;
  if (avant === apres) return null;
  const l = (t: string) => t.split("\n").map((x) => x.trimEnd()).filter((x) => x.trim() && !x.startsWith("#"));
  const a = new Set(l(avant)), b = l(apres), neuf = b.filter((x) => !a.has(x)), parti = [...a].filter((x) => !b.includes(x));
  if (!neuf.length && !parti.length) return null;
  const poids = (xs: string[]) => xs.reduce((n, x) => n + x.length, 0);
  if (poids(neuf) + poids(parti) > 0.6 * apres.length) return apres;
  return [neuf.length ? `Nouveau ou changé :\n${neuf.join("\n")}` : "", parti.length ? `N'est plus vrai :\n${parti.map((x) => court(x, 400)).join("\n")}` : ""].filter(Boolean).join("\n");
}
