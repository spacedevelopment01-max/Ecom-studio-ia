/**
 * Les trois angles de SINA (lot 3, 16 novembre 2026) : la forme d'un angle, ce que le client voit, et son choix.
 *
 * Les angles sont créés par la chaîne de `angles-chain.ts` (trois stratèges séparées, un juge à part, un lecteur qui ne
 * sait rien). Ici : ce qui est gardé dans le parcours, et l'enregistrement de l'angle que le client choisit comme
 * angle actif du projet (le fil conducteur que lisent le site, les publications et les publicités).
 */
import { notesDuProjet, notesPubliques } from "./fiche";
import { all, json as parseJson } from "../db";
import { seLit, sujetEnClair } from "../brain/memory-norm";
import { getJob } from "../jobs";
import { loadProject } from "../projects";
import { activateSinaAngle, type MarketingAngle } from "../marketing-strategy";
import type { Study } from "./brand-chain";
import { clientFacts } from "./brand-routes";
import type { Journey } from "./journey";
import { shownAngles, type AngleRole } from "./angle-roles";
import type { ClientType } from "../ads-v2/types";
import type { AngleId } from "../marketing-strategy/types";
import { lireDossier, type StrategieV2 } from "./angles-v2/dossier";
import { accrocheSansOrdre, affirmationsConfirmees, CONFIRMEES_MAX, LIMITES_DE_LA_METHODE, signatureSansOrdre } from "./angles-v2/communication";
import { fontFace } from "./identities";
import { policesDeLaMarqueEnregistree } from "./planche-en-vrai-code";

export type SinaAngle = {
  id: string; title: string; audience: string; motivation: string; message: string; emotion: string;
  proofsToConfirm: string[]; arguments: string[]; sources: { title: string; url: string }[];
  goal: string; why: string; story: string; show: string; organicExample: string; cta: string;
  /** Doute de SINA sur cet angle (sa relecture ne l'a pas noté 8 sur 10, même après une reprise) : dit franchement au client. */
  doubt?: string;
  /** L'entrée de la stratège qui l'a écrit. */
  role?: AngleRole;
  /** La scène : qui, quand, avant, après. */
  person?: string; moment?: string; before?: string; after?: string;
  promise?: string; tone?: string;
  /** Le haut du site en mots, et une publication d'exemple. */
  site?: { title: string; text: string; button: string };
  post?: { title: string; text: string };
  objections?: { objection: string; answer: string }[];
  /** Paroles réelles d'acheteurs sur lesquelles l'angle s'appuie (mot pour mot, avec leur page). */
  quotes?: { text: string; url: string }[];
  /** Le type de client visé (règle du propriétaire : un angle = un type de client), et ce qu'on met en avant pour lui. */
  client?: { name: string; who: string; wants: string; needs: string }; showcase?: string;
  /** Le produit ou la prestation vedette pour cette clientèle, et l'argument principal de l'angle. */
  featured?: string; argument?: string;
  /** Note du juge, sur 10. */
  note?: number;
  /** Méthode retenue le 28 novembre 2026 : la stratégie globale telle que le créatif l'a écrite, avec ses conditions. */
  strategie?: StrategieV2;
};
export type SinaAngles = {
  list: SinaAngle[]; recommendedId: string | null; recommendation: string; sourceCount: number; at: number;
  /** juges : relus par le juge des angles ; non_juges : il n'a pas pu les relire (dit au client). */
  judged?: "juges" | "non_juges";
  redone?: string[];
  /** Les TROIS angles montrés au client, avec leur rôle : sûr, émotion, audacieux (aucun rôle dans la méthode retenue). */
  shown?: { id: string; role?: AngleRole }[];
  /** « v2 » : la méthode retenue le 28 novembre 2026 (recherche, vérification, création libre, vérification après coup). */
  methode?: "v2";
  /** Angles écrits et gardés par le juge, en réserve pour les publications et les publicités, jamais montrés comme choix. */
  reserve?: string[];
  /** Ce que le contrôle n'a pas pu valider (dit honnêtement au client). */
  issues?: string[];
  /** Numéro de la proposition, tâche qui l'a faite, paroles d'acheteurs lues, et la demande du client pour une nouvelle proposition. */
  round?: number; chainJobId?: string; quoteCount?: number; guidance?: string;
  /** Pourquoi ces trois clientèles ont été choisies, et les autres types de clients repérés (non visés cette fois). */
  clients?: { why: string; others: string[] };
};
export { ANGLE_ROLE_LABEL, roleOf, shownAngles, type AngleRole } from "./angle-roles";

/**
 * Ce que le client voit de ses angles, dans le fil de SINA et sur l'écran « Angles » : les trois montrés (jamais la
 * réserve), celui que SINA recommande, et celui qu'il a choisi.
 */
/** La marque du client pour les cartes des angles : sa palette et ses deux polices, lues comme l'onglet Marque (la marque du projet). */
export type MarqueDesCartes = {
  couleurs: Partial<Record<"light" | "dark" | "primary" | "secondary" | "accent", string>>;
  titres: { family: string; file: string; weight: number } | null; textes: { family: string; file: string; weight: number } | null;
};
const HEX = /^#[0-9a-f]{6}$/i;
/**
 * `enVrai` : la planche en vrai du parcours. Une marque enregistrée avant le 29 novembre 2026 avec ses polices dans l'ordre
 * du spécimen est relue sur l'inventaire gardé (`policesDeLaMarqueEnregistree`) : titres et textes dans leur rôle de la
 * marque, celui des grandes phrases de la planche, sans aucun appel ni nouvelle planche.
 */
export function marqueDesCartes(projectId: string, enVrai?: Journey["plancheEnVrai"] | null): MarqueDesCartes | null {
  try {
    const b = loadProject(projectId).brand;
    if (!b) return null;
    const couleurs = Object.fromEntries((["light", "dark", "primary", "secondary", "accent"] as const).filter((r) => HEX.test(String(b.palette?.[r] ?? ""))).map((r) => [r, b.palette[r]]));
    const face = (k?: string) => { try { return k ? fontFace(k) ?? null : null; } catch { return null; } };
    const fonts = policesDeLaMarqueEnregistree(b.fonts, enVrai);
    const titres = face(fonts?.heading), textes = face(fonts?.body);
    if (!Object.keys(couleurs).length && !titres && !textes) return null;
    return { couleurs, titres, textes };
  } catch { return null; }
}

export function anglesViewOf(j: Journey, projectId?: string | null) {
  const a = j.angles;
  if (!a?.shown?.length) return null;
  return {
    list: shownAngles(a), roles: Object.fromEntries(a.shown.filter((x) => x.role).map((x) => [x.id, x.role])) as Record<string, AngleRole>,
    recommendedId: a.recommendedId, recommendation: a.recommendation ?? "", clients: a.clients ?? null, quoteCount: a.quoteCount ?? 0, sourceCount: a.sourceCount, chosen: j.angleChoice?.id ?? null,
    ...(a.methode === "v2" ? { methode: "v2" as const, marque: projectId ? marqueDesCartes(projectId, j.plancheEnVrai) : null } : {}),
  };
}
export type AnglesView = NonNullable<ReturnType<typeof anglesViewOf>>;

/** Pourcentage lisible (« 8 % », « 4,5 % »). */
export const pct = (x: number | null | undefined) => (x == null ? "?" : `${String(Math.round(x * 10) / 10).replace(".", ",")} %`);

/**
 * Tout ce que le client a dit de son produit ou de sa prestation : sa fiche de départ, ce qu'il a ajouté en parlant
 * avec SINA, et les faits confirmés du projet. Seule source de vérité des angles.
 */
export function angleFacts(j: Journey, projectId: string): string {
  const lines = [clientFacts(j), ...notesPubliques(notesDuProjet(projectId)).map((n) => `${n.sujet} : ${n.value}`)];
  try {
    const p = loadProject(projectId);
    for (const f of p.product?.facts ?? []) if (f.status === "confirmed") lines.push(`${f.label} : ${f.value}`);
    if (p.business === "services") for (const x of p.services?.services ?? []) lines.push([x.name, x.description, x.price, x.duration].filter(Boolean).join(" · "));
  } catch { /* projet illisible : la fiche suffit */ }
  // Ce que SINA a noté dans la mémoire du projet comme confirmé par le client (essai réel du 16 novembre 2026 : sa façon
  // d'être payé, déjà dite, lui était redemandée dans « à confirmer »).
  try { for (const m of all<{ key: string; value: string }>("SELECT key, value FROM memory WHERE project_id=? AND key LIKE 'syna.%' AND origin='user' AND state='active' ORDER BY rowid", projectId)) if (seLit(m)) lines.push(`${sujetEnClair(m.key)} : ${m.value}`); } catch { /* mémoire absente */ }
  return [...new Set(lines.map((l) => l.trim()).filter(Boolean))].join("\n");
}

/** L'étude du marché faite pour la marque (paroles d'acheteurs, concurrents) : reprise telle quelle, jamais repayée. */
export function brandStudyOf(j: Journey): Study | null {
  const id = j.identities?.chainJobId;
  if (id) {
    try {
      const st = parseJson<Record<string, any>>(getJob(id)?.checkpoint ?? "{}", {})["brand:study"];
      if (st && Array.isArray(st.quotes)) return st as Study;
    } catch { /* tâche introuvable : on prend le résumé gardé dans le parcours */ }
  }
  const s = j.identities?.study;
  if (!s) return null;
  return { quotes: s.quotes, competitors: s.competitors.map((name) => ({ name, url: "", codes: "" })), mould: s.mould, substitutes: s.substitutes, facts: [], notFound: s.notFound, sources: s.sources, dropped: 0 };
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url.slice(0, 60); } };

/**
 * La stratégie de la méthode retenue telle que la lisent le site, les publications, les publicités et les e-mails (l'angle
 * actif du projet) : la clientèle, sa motivation, l'émotion, le positionnement, la signature, l'accroche et la campagne,
 * mot pour mot ; les conditions de la vérification en limites (rien n'est écrit avant d'être prouvé).
 */
export function marketingStrategieOf(a: SinaAngle, s: StrategieV2, confirmees: { texte: string; url: string; portee: string }[] = []): MarketingAngle {
  // Une accroche que le contrôle a vue donner un ordre au lecteur n'est jamais reprise telle quelle (règle du propriétaire).
  const accroche = accrocheSansOrdre(s), signature = signatureSansOrdre(s);
  return {
    id: s.id as AngleId, title: s.titre, audience: s.clientele, situation: "", notPriority: "",
    tension: "", motivation: s.psychologie, benefit: s.emotion, promise: s.positionnement, rationale: s.pourquoi,
    // Ses faits se lisent dans le projet, à jour : une copie prise le jour du choix gardait l'ancien prix.
    proofs: [], objections: [],
    // Les conditions de la vérification, puis les règles de la méthode : des limites que lit toute la communication.
    limits: [...new Set([...s.conditions, ...LIMITES_DE_LA_METHODE])],
    tone: s.emotion, messages: [accroche, signature].filter(Boolean), exclusions: [], visualDirection: s.campagne,
    examples: { hero: accroche || signature, subtext: s.positionnement, cta: "", advertisement: s.campagne },
    source: "creative_hypothesis",
    // Les seules affirmations de l'étude qui peuvent servir de preuve : celles au verdict « confirmé ».
    // Bornées comme la consigne (CONFIRMEES_MAX, 200 signes chacune) : l'angle actif part avec chaque écriture du projet.
    sources: confirmees.slice(0, CONFIRMEES_MAX).map((c) => ({ kind: "dated_source" as const, label: host(c.url), value: c.texte.length > 200 ? `${c.texte.slice(0, 199)}…` : c.texte, ref: c.url, ...(c.portee ? { date: c.portee.slice(0, 60) } : {}) })),
  };
}

/** L'angle tel que le lisent le site, les publications et les publicités (l'angle actif du projet). */
export function marketingAngleOf(a: SinaAngle, role: AngleRole): MarketingAngle {
  if (a.strategie) return marketingStrategieOf(a, a.strategie);
  return {
    id: role, title: a.title, audience: a.client ? `${a.client.name} : ${a.person || a.audience}` : a.person || a.audience, situation: a.moment ?? "", notPriority: "",
    tension: a.before ?? "", motivation: a.after || a.motivation, benefit: a.after ?? "", promise: a.promise || a.message, rationale: a.why,
    proofs: [], objections: a.objections ?? [], limits: a.proofsToConfirm,
    tone: a.tone ?? "", messages: [a.message], exclusions: [], visualDirection: a.show,
    examples: { hero: a.site?.title || a.message, subtext: a.site?.text ?? "", cta: a.site?.button || a.cta, advertisement: a.post?.text || a.organicExample },
    source: "creative_hypothesis",
    sources: (a.quotes ?? []).map((q) => ({ kind: "dated_source" as const, label: host(q.url), value: q.text, ref: q.url })),
  };
}

/**
 * Le choix du client : UN angle principal, parmi les trois montrés. Il devient l'angle actif du projet. Les autres
 * angles gardés par le juge restent en réserve pour les publications et les publicités.
 */
export function chooseAngle(projectId: string, j: Journey, angleId: string, idempotencyKey: string): { ok: boolean; error?: string } {
  const a = j.angles?.list.find((x) => x.id === angleId), shown = j.angles?.shown?.find((x) => x.id === angleId), role = shown?.role;
  if (!a || !shown || (!role && !a.strategie)) return { ok: false, error: "angle inconnu" };
  try {
    // L'étude vérifiée est relue dans la mémoire du projet (angles.v2.dossier) : aucune recherche n'est refaite.
    const m = a.strategie ? marketingStrategieOf(a, a.strategie, affirmationsConfirmees(lireDossier(projectId))) : marketingAngleOf(a, role!);
    const active = activateSinaAngle(projectId, m, idempotencyKey);
    return { ok: active.angleId === m.id };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
}

/**
 * Les types de clients de ses angles, pour ses publicités (décision du 22 novembre 2026, règle du propriétaire « Trois
 * angles » : les angles non choisis « restent en réserve pour ses publications et ses publicités ») : l'angle choisi
 * d'abord, puis les deux autres montrés, puis ceux gardés en réserve par le juge ; jamais deux fois le même type de client.
 */
export function clientTypesOf(j: Journey): ClientType[] {
  const a = j.angles;
  if (!a?.list.length) return [];
  // Sans angle (son choix, méthode retenue du 28 novembre 2026), même après avoir vu des stratégies : ses publicités
  // parlent de sa marque et de son offre, jamais aux clientèles des stratégies qu'il n'a pas voulues.
  if (j.sansAngle && !j.angleChoice) return [];
  const chosen = j.angleChoice?.id ?? null;
  const shown = (a.shown ?? []).map((x) => x.id);
  const order = [...(chosen ? [chosen] : []), ...shown.filter((id) => id !== chosen), ...(a.reserve ?? []).filter((id) => id !== chosen && !shown.includes(id))];
  const seen = new Set<string>();
  const out: ClientType[] = [];
  for (const id of order) {
    const x = a.list.find((y) => y.id === id);
    if (!x) continue;
    const name = (x.client?.name || x.audience || "").trim(), key = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      angleId: x.id, name, who: (x.client?.who || x.person || x.audience || "").trim(),
      wants: [x.client?.wants, x.client?.needs].filter(Boolean).join(" ; ") || x.motivation || "",
      featured: x.featured?.trim() || null, argument: x.argument?.trim() || null,
      // Une accroche de la méthode retenue que le contrôle a vue donner un ordre au lecteur ne se reprend jamais telle quelle.
      message: x.strategie ? accrocheSansOrdre(x.strategie) : x.message ?? "", emotion: x.emotion ?? "", chosen: x.id === chosen,
    });
  }
  return out;
}
