/**
 * LES GESTES DE SINA, donnés au modèle comme de vrais outils (22 décembre 2026). Avant, leurs notices étaient recopiées dans
 * sa consigne et elle remplissait un formulaire à décoder ; maintenant le modèle reçoit chaque outil avec son nom, son rôle
 * et la forme exacte de ce qu'il attend, et l'appelle directement.
 *
 *  - Toujours sous la main : une poignée d'outils de tous les jours, et ceux de l'étape où la conversation a commencé.
 *  - Tous les autres existent (`defer_loading`) sans encombrer sa lecture : ils arrivent avec le cahier d'une étape
 *    (`cahier.ouvrir`) ou par une recherche en quelques mots (`outils.chercher`). Les deux rendent des `tool_reference`,
 *    la forme prévue par le fournisseur pour une recherche d'outils faite par l'application.
 *  - Les anciennes façons (maquettes, thèmes à choisir, concepts) ne lui sont plus données du tout, sauf aux projets
 *    commencés avec elles.
 *
 * La liste ne change pas pendant qu'un fil est en mémoire chez le fournisseur : elle est rangée par nom, et son empreinte
 * fait partie de la signature du fil (`fil.ts`).
 */
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { allTools, getTool, toolVisible, type ToolScope } from "../registry";
import type { AgentTool } from "../types";
import { cahier, type NomDeCahier } from "./cahiers";
import { MOTS, NOTICES } from "./notices";

export type OutilNatif = Anthropic.Beta.BetaTool;

/** Des noms parlants pour les gestes de tous les jours ; les autres gardent le leur (« posts.plan » → « posts_plan »). */
const ALIAS: Record<string, string> = {
  "start.note": "fiche_noter",
  "start.answer": "fiche_repondre",
  "start.state": "fiche_lire",
  "start.fait": "fiche_fait_a_montrer",
  "start.import": "site_existant_lire",
  "start.keep": "fiche_garder",
  "start.confirm": "resume_confirmer",
  "client.wording": "mot_a_retenir",
  "memory.search": "memoire_chercher",
  "memory.brief": "memoire_dossier",
  "memory.visual": "memoire_image",
  "attachment.read": "piece_jointe_lire",
  "jobs.status": "travail_etat",
  "files.list": "fichiers_lister",
};
const VERS_REGISTRE = new Map(Object.entries(ALIAS).map(([a, b]) => [b, a]));

/** Le nom d'un outil tel que SINA le voit (le fournisseur n'accepte ni point ni accent). */
export const nomNatif = (nom: string): string => ALIAS[nom] ?? nom.replace(/\./g, "_");
/** Le nom du registre d'un outil appelé par SINA ; `null` s'il n'existe pas. */
export function nomDuRegistre(natif: string): string | null {
  const alias = VERS_REGISTRE.get(natif);
  if (alias) return alias;
  return allTools().find((t) => nomNatif(t.name) === natif)?.name ?? null;
}

let motif: RegExp | null = null;
/** Un texte écrit avec les noms du registre (cahiers, notices, consignes d'outils), avec les noms que SINA voit. */
export function enNatif(texte: string): string {
  motif ??= new RegExp(`(?<![\\w./])(${allTools().map((t) => t.name).sort((a, b) => b.length - a.length).map((n) => n.replace(/\./g, "\\.")).join("|")})(?![\\w]|\\.\\w)`, "g");
  return texte.replace(motif, (n) => nomNatif(n));
}

// ------------------------------------------------------------------------------------------------ le choix des outils

/** Toujours sous la main. Peu nombreux : au-delà de quelques dizaines, le choix du bon outil se dégrade. */
export const TOUS_LES_JOURS = [
  "cahier.ouvrir", "outils.chercher", "rappel.noter", "start.note", "start.answer", "client.wording", "memory.search",
  "web.chercher", "web.lire", "images.regarder", "images.demander", "files.list", "attachment.read", "prix.demander", "etape.rouvrir", "jobs.status",
] as const;

/** Jamais donnés au nouveau cerveau : la notice d'un outil arrive avec lui, et ces chemins sont remplacés (une seule façon de faire chaque chose). */
const RETIRES = new Set(["tools.open", "start.state", "memory.brief", "memory.visual", "project.create", "images.edit", "images.generate", "custom.build", "custom.images",
  "site.mode", "theme.propose", "theme.choose", "theme.images", "theme.brand", "theme.validate", "theme.families", "theme.family", "theme.ambiance",
  "custom.concepts", "custom.concept", "custom.design", "custom.compose", "site.mockups", "site.mockup_images", "site.build"]);

/** Les outils offerts à ce fil : ceux que le Studio permet là où en est le projet, sans les anciennes façons. */
export function outilsOfferts(scope: ToolScope): AgentTool[] {
  return allTools().filter((t) => !RETIRES.has(t.name) && toolVisible(t.name, { ...scope, natif: true, routed: false })).sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Les noms donnés d'office au début d'un fil : ceux de tous les jours, puis ceux du cahier du moment. */
export function outilsDOffice(moment: NomDeCahier | null, scope: ToolScope): string[] {
  const offerts = new Set(outilsOfferts(scope).map((t) => t.name));
  return [...new Set([...TOUS_LES_JOURS, ...(moment ? cahier(moment).outils : [])])].filter((n) => offerts.has(n));
}

// ------------------------------------------------------------------------------------------------ la forme native

/** Le mot que SINA adresse au client au-dessus d'une carte d'accord : un argument de plus, retiré avant l'exécution. */
export const MOT_AU_CLIENT = "mot_au_client";
const MOT = { type: "string", description: "Ce qu'il lit juste au-dessus de la carte. D'abord ta réponse, s'il t'a demandé autre chose dans le même message ; puis ce que tu vas faire et pourquoi c'est la bonne idée, en quelques phrases adressées à lui. Jamais un prix : la carte le donne." };

type Schema = Record<string, unknown> & { properties?: Record<string, unknown>; required?: string[] };

/**
 * Ce qui n'apprend rien au modèle est retiré du schéma : bornes d'un entier quelconque ou démesurées, longueur d'un
 * identifiant ou d'un long texte, clés « texte », motif d'une date déjà dite, nature d'une valeur déjà écrite, « rien d'autre ». Le Studio vérifie tout cela
 * lui-même à chaque appel ; SINA, elle, lit une notice deux fois plus courte.
 */
function alleger(x: unknown, nom = "", dansUneAlternative = false): unknown {
  if (Array.isArray(x)) return x.map((v) => alleger(v, "", dansUneAlternative));
  if (!x || typeof x !== "object") return x;
  const o = x as Record<string, unknown>;
  const formesDe = (o.anyOf ?? o.oneOf) as Schema[] | undefined;
  // Une alternative à l'intérieur d'une autre (les retouches d'un visuel, d'une vidéo), ou une liste de gestes aux formes nombreuses (la
  // composition du site) : un seul objet, avec ses formes dites en clair.
  if (dansUneAlternative && Array.isArray(formesDe) && formesDe.length > 3 && formesDe.every((v) => v.type === "object" && v.properties)) return { ...(alleger(fondre(formesDe)) as Schema), description: `Formes : ${enFormes(formesDe)}` };
  const net = Object.entries(o).filter(([k, v]) => !(
    (k === "maximum" && typeof v === "number" && v >= 1_000_000) || (k === "minimum" && typeof v === "number" && v <= -Number.MAX_SAFE_INTEGER) ||
    (k === "type" && typeof o.const === "string") || (k === "additionalProperties" && !!v && typeof v === "object" && !Object.keys(v).length) || (k === "exclusiveMinimum" && v === 0) || ((k === "minLength" || k === "minItems") && v === 1) || (k === "multipleOf" && v === 0.01) || (k === "additionalProperties" && v === false) ||
    (k === "maxLength" && typeof v === "number" && (v >= 300 || /(?:id|key|uid)s?$/i.test(nom))) ||
    (k === "propertyNames" && (v as { type?: string }).type === "string" && !(v as { enum?: unknown }).enum && !(v as { pattern?: unknown }).pattern) || (k === "pattern" && typeof o.format === "string")
  ));
  // Les champs d'un objet gardent leur nom avec eux : c'est lui qui dit s'il s'agit d'un identifiant.
  return Object.fromEntries(net.map(([k, v]) => [k, k === "properties" && v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([n, y]) => [n, alleger(y, n, dansUneAlternative)])) : k === "items" ? alleger(v, nom, dansUneAlternative || ((v as Schema)?.anyOf as unknown[] | undefined ?? []).length > 8) : alleger(v, "", dansUneAlternative || k === "anyOf" || k === "oneOf")]));
}

/** Plusieurs formes d'objet (une par action) réunies en une seule : tous leurs champs, seuls les communs obligatoires. */
function fondre(variantes: Schema[]): Schema {
  const properties: Record<string, unknown> = {};
  for (const v of variantes) for (const [k, x] of Object.entries(v.properties ?? {})) {
    const deja = properties[k] as Schema | undefined;
    const constantes = (y: unknown) => ((y as { const?: unknown }).const !== undefined ? [(y as { const?: unknown }).const] : (y as { enum?: unknown[] }).enum ?? null);
    const a = deja && constantes(deja), b = constantes(x);
    properties[k] = a && b ? { type: typeof a[0] === "number" ? "number" : "string", enum: [...new Set([...a, ...b])] } : deja ?? x;
  }
  const communs = variantes.map((v) => new Set(v.required ?? [])).reduce((a, b) => new Set([...a].filter((x) => b.has(x))));
  return { type: "object", properties, required: [...communs] };
}
/** Les formes exactes, une par action : « {op: "text", id, text} ; {op: "color", id, color} ». */
const enFormes = (variantes: Schema[]): string => variantes.map((x) => `{${Object.entries(x.properties ?? {}).map(([k, y]) => `${k}${(x.required ?? []).includes(k) ? "" : "?"}${(y as { const?: unknown }).const !== undefined ? `: ${JSON.stringify((y as { const?: unknown }).const)}` : ""}`).join(", ")}}`).join(" ; ");

/** Les arguments d'un outil : un objet au premier niveau (le fournisseur refuse une alternative à cet endroit). */
export function schemaDe(t: AgentTool): Schema {
  let s: Schema;
  try { s = z.toJSONSchema(t.args, { unrepresentable: "any", io: "input" }) as Schema; } catch { s = { type: "object" }; }
  const { $schema: _s, ...net } = alleger(s) as Schema & { $schema?: unknown };
  const variantes = (net.anyOf ?? net.oneOf) as Schema[] | undefined;
  if (net.type === "object") return net;
  if (!Array.isArray(variantes)) return { type: "object", properties: {} };
  // Plusieurs formes possibles (une par action) : leurs champs réunis, avec les formes exactes écrites dans la notice.
  return fondre(variantes);
}

/** Les formes exactes d'un outil à plusieurs actions, en une ligne chacune. */
function formes(t: AgentTool): string {
  let s: { anyOf?: Schema[]; oneOf?: Schema[] };
  try { s = z.toJSONSchema(t.args, { unrepresentable: "any", io: "input" }) as typeof s; } catch { return ""; }
  const v = s.anyOf ?? s.oneOf;
  return Array.isArray(v) ? `\nFormes possibles : ${enFormes(v)}.` : "";
}

const demandeUnAccord = (t: AgentTool) => !!t.estimate || t.sensitive === true;

/** Ce que l'outil fait, dit à SINA : sa notice à elle, sinon celle du registre. */
export const noticeDe = (t: AgentTool): string => NOTICES[t.name] ?? t.description;

/** Un outil du registre, tel que le modèle le reçoit. */
export function outilNatif(t: AgentTool, differe: boolean): OutilNatif {
  const s = schemaDe(t);
  const accord = demandeUnAccord(t);
  const input_schema = (accord ? { ...s, properties: { ...(s.properties ?? {}), [MOT_AU_CLIENT]: MOT }, required: [...(s.required ?? []), ...(t.gratuitDOrdinaire ? [] : [MOT_AU_CLIENT])] } : s) as OutilNatif["input_schema"];
  const note = t.gratuitDOrdinaire ? "\nGratuit d'ordinaire ; s'il y a un prix, le Studio affiche une carte et rien ne part sans son clic." : t.estimate ? "\nPayant : le Studio affiche une carte avec le prix, rien ne part sans son clic." : t.sensitive === true ? "\nUne carte lui demande son accord avant que ce soit fait." : "";
  return { name: nomNatif(t.name), description: `${enNatif(noticeDe(t))}${enNatif(formes(t))}${note}`, input_schema, ...(differe ? { defer_loading: true } : {}) };
}

/**
 * La liste d'outils d'un fil : `dOffice` (choisis au début du fil) puis tous les autres, en réserve. Un outil en réserve ne
 * compte pas dans ce que lit SINA tant qu'elle ne l'a pas fait venir.
 */
export function listeNative(scope: ToolScope, dOffice: readonly string[]): OutilNatif[] {
  const base = new Set(dOffice), offerts = outilsOfferts(scope);
  return [...offerts.filter((t) => base.has(t.name)).map((t) => outilNatif(t, false)), ...offerts.filter((t) => !base.has(t.name)).map((t) => outilNatif(t, true))];
}

/** Les arguments d'un appel, sans le mot au client (rendu à part). */
export function lireLAppel(input: unknown): { args: Record<string, unknown>; mot: string } {
  const { [MOT_AU_CLIENT]: mot, ...args } = (input && typeof input === "object" && !Array.isArray(input) ? input : {}) as Record<string, unknown>;
  return { args, mot: typeof mot === "string" ? mot.trim().slice(0, 1200) : "" };
}

// ------------------------------------------------------------------------------------------------ la recherche

const mots = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
const VIDES = new Set(["les", "des", "une", "pour", "dans", "avec", "sur", "que", "qui", "son", "ses", "mes", "mon", "est", "par", "pas", "plus", "outil", "faire", "veut", "client", "sina"]);
/** Racine grossière d'un mot : « publications » et « publication », « retoucher » et « retouche » se retrouvent. */
const racine = (m: string) => m.replace(/(ations?|ements?|euses?|eurs?|ees?|ers?|es|s)$/, "").slice(0, 8);

/**
 * Les outils en réserve qui répondent le mieux à quelques mots (sans IA). Le nom exact l'emporte ; puis les mots de tous les
 * jours de l'outil (`MOTS`), son nom, sa notice. Un mot rare pèse plus qu'un mot que toutes les notices emploient.
 */
export function trouverDesOutils(question: string, scope: ToolScope, limite = 6): AgentTool[] {
  const offerts = outilsOfferts(scope).filter((t) => !(TOUS_LES_JOURS as readonly string[]).includes(t.name));
  const cites = offerts.filter((t) => question.includes(t.name) || new RegExp(`\\b${nomNatif(t.name)}\\b`).test(question));
  const q = [...new Set(mots(question).filter((m) => !VIDES.has(m)).map(racine))].filter((r) => r.length >= 3);
  const fiches = offerts.map((t) => ({ t, nom: new Set(mots(`${t.name.replace(/[._]/g, " ")} ${t.module}`).map(racine)), courants: new Set(mots(MOTS[t.name] ?? "").map(racine)), notice: new Set(mots(noticeDe(t)).map(racine)) }));
  const rarete = new Map(q.map((m) => { const n = fiches.filter((f) => f.nom.has(m) || f.courants.has(m) || f.notice.has(m)).length; return [m, n ? Math.log(1 + fiches.length / n) : 0]; }));
  const notes = fiches.map((f) => ({ t: f.t, n: q.reduce((a, m) => a + rarete.get(m)! * (f.courants.has(m) ? 3 : f.nom.has(m) ? 2.5 : f.notice.has(m) ? 0.8 : [...f.courants].some((x) => x.length >= 4 && m.length >= 4 && (x.startsWith(m) || m.startsWith(x))) ? 1.5 : 0), 0) }));
  const haut = Math.max(0, ...notes.map((x) => x.n));
  // Rien que des coïncidences de notices : mieux vaut dire qu'aucun outil ne répond.
  const suite = haut < 2.5 ? [] : notes.filter((x) => x.n >= haut * 0.45 && !cites.includes(x.t)).sort((a, b) => b.n - a.n).map((x) => x.t);
  return [...cites, ...suite].slice(0, Math.max(limite, cites.length));
}

/** Les outils que l'on peut faire venir : en réserve dans ce fil, donc jamais déjà donnés d'office. */
export const aFaireVenir = (noms: readonly string[], scope: ToolScope, dOffice: readonly string[]): string[] => {
  const base = new Set(dOffice), offerts = new Set(outilsOfferts(scope).map((t) => t.name));
  return [...new Set(noms)].filter((n) => offerts.has(n) && !base.has(n) && !!getTool(n));
};
