/**
 * CE QUE LE CLIENT VOIT DU TRAVAIL DE SINA (22 décembre 2026). Elle lit maintenant beaucoup avant de répondre : son cahier,
 * la fiche, les fichiers, les images de près, un prix. Rien de tout cela ne s'affiche : ce sont ses coulisses, et chaque
 * ligne éloignerait le client de sa réponse. Deux exceptions : ce qu'elle va chercher dehors se dit en une ligne discrète,
 * avec les pages lues (il peut vérifier) ; et une lecture qui affiche une carte à lui (son activité, son site, son
 * calendrier) reste affichée. Ce qu'elle écrit, crée ou rate se voit toujours.
 */
import { L } from "../../i18n-server";
import { getTool } from "../registry";

type Ligne = Record<string, any>;
/** Les lectures qui montrent quelque chose au client : leur carte, un aperçu, des images, un téléchargement. */
const AVEC_UNE_CARTE = new Set(["activity.plan", "calendar.read", "custom.show", "site.dessin.voir", "studio.preview", "jobs.wait", "atelier.video"]);
const DEHORS = new Set(["web.chercher", "web.lire", "droit.informer"]);

/** Les pages citées par un résultat, avec leur titre : « 1. Titre — https://… », ou l'adresse seule en tête. */
export function pagesLues(data: unknown): { titre: string; url: string }[] {
  if (typeof data !== "string") return [];
  const vues = [...data.matchAll(/^\d+\.\s+(.{1,200}?)\s+—\s+(https?:\/\/\S+)$/gmu)].map((m) => ({ titre: m[1], url: m[2] }));
  const seule = /^(https?:\/\/\S+)\n/.exec(data)?.[1];
  const liste = vues.length ? vues : seule ? [{ titre: "", url: seule }] : [];
  return liste.flatMap((p) => { try { return [{ url: p.url, titre: p.titre || new URL(p.url).hostname.replace(/^www\./, "") }]; } catch { return []; } }).slice(0, 4);
}

/** Un résultat d'outil tel que l'écran le reçoit : tel quel, en une ligne discrète, ou caché (`internal`). */
export function resultatALEcran(c: Ligne): Ligne {
  // Les lignes de l'ancien cerveau (sans geste rattaché) s'affichent comme avant.
  if (!c.toolUseId || c.internal) return c;
  if (DEHORS.has(c.tool)) {
    if (!c.ok) return { ...c, internal: true };
    const pages = pagesLues(c.data), q = String(c.args?.question ?? "").trim();
    return { ok: true, tool: c.tool, key: c.key, summary: c.tool === "web.chercher" && q ? L(`J'ai cherché : « ${q} »`, `I searched: “${q}”`) : c.summary, discret: true, ...(pages.length ? { pages } : {}) };
  }
  if (getTool(c.tool)?.kind === "read" && !AVEC_UNE_CARTE.has(c.tool) && !c.data?.href && !c.data?.images) return { ...c, internal: true };
  return c;
}

/** Ce qu'elle fait en ce moment, en quelques mots, pendant qu'il attend sa réponse (d'après ses derniers gestes). */
const EN_TRAIN: [RegExp, string, string][] = [
  [/^(web\.|droit\.)/, "SINA cherche sur Internet…", "SINA is searching the web…"],
  [/^(images\.regarder|site\.dessin\.voir|custom\.show)$/, "SINA regarde de près…", "SINA is taking a close look…"],
  [/^(posts\.corriger|posts\.edit|ads\.edit)$/, "SINA retravaille le texte…", "SINA is reworking the copy…"],
  [/^custom\./, "SINA retouche ton site…", "SINA is editing your site…"],
  [/^(catalogue|activity|services)\./, "SINA met à jour ton activité…", "SINA is updating your business…"],
  [/^(start\.|client\.)/, "SINA note ce que tu viens de dire…", "SINA is taking notes…"],
  [/^(prix\.(calculer|garder)|studio\.performance)$/, "SINA fait ses calculs…", "SINA is doing the maths…"],
  [/^gestion\.preparer$/, "SINA prépare ton document…", "SINA is preparing your document…"],
  [/^gestion\./, "SINA regarde tes comptes…", "SINA is checking your accounts…"],
  [/^demandes\./, "SINA lit tes demandes…", "SINA is reading your requests…"],
  [/^objectif\./, "SINA fait le point sur ton objectif…", "SINA is checking your goal…"],
  [/^message\./, "SINA écrit ton message…", "SINA is writing your message…"],
  [/^(contenus|memory|files|attachment|brand\.read|posts\.list|calendar\.read|studio\.|project\.)/, "SINA relit ton projet…", "SINA is going over your project…"],
];
export function ceQuElleFait(derniers: readonly { role: string; runId: string | null; content: Ligne }[], runId: string): string {
  const actions = [...derniers].reverse().find((m) => m.role === "assistant" && m.runId === runId && m.content?.natif && m.content.actions?.length)?.content.actions as { tool: string }[] | undefined;
  const vu = (actions ?? []).flatMap((a) => EN_TRAIN.filter(([re]) => re.test(a.tool)))[0];
  return vu ? L(vu[1], vu[2]) : L("SINA réfléchit…", "SINA is thinking…");
}
