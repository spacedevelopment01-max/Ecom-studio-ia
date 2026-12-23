/**
 * LES PUBLICITÉS CRÉÉES ENSEMBLE FORMENT UNE CAMPAGNE (22 décembre 2026). Le client payait des images et leurs textes ; les images allaient
 * dans la galerie, les textes à coller à la régie ne se lisaient nulle part, et le dossier à déposer demandait de tout remettre à la main.
 * Le Studio les réunit lui-même : une annonce par idée, ses formats, son texte, son plan d'essai. Gratuit, sans IA, rien n'est lancé.
 */
import { formatInTimeZone } from "date-fns-tz";
import type { AdRunResult } from "../ads-v2/engine";
import type { Platform } from "../ads-v2/types";
import { HttpError, type User } from "../auth";
import { all, json, now, one, run, tx } from "../db";
import { contentLang, L } from "../i18n-server";
import { addUsage, assetUrl, DERNIERE_VERSION, getAsset, type Asset } from "../library";
import type { Project } from "../projects";
import { saveManualCampaign, type ManualCampaignInput } from "./manual";

/** Le format demandé au Studio, et les réseaux de la campagne où il se dépose. */
const RESEAUX: Record<Platform, string[]> = { meta_feed: ["instagram", "facebook"], meta_story: ["instagram", "facebook"], tiktok: ["tiktok"], google_display: ["google"], pinterest: ["pinterest"], linkedin: ["linkedin"] };

type Annonce = { angle: string; hook: string; primary: string; headline: string; description?: string; cta: string; lever?: string; media: { id: string; name: string; url: string; thumbUrl: string | null; kind: string; meta: { format: string } }[] };
type Ligne = { id: string; name: string; objective: string; networks: string; brief: string; plan: string; status: "draft" | "ready" };
export type CampagneReunie = { id: string; nom: string; annonces: number; nouvelle: boolean };

const MOIS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
function nomDuJour(p: Project): string {
  const [m, d] = formatInTimeZone(Date.now(), p.settings.timezone || "Europe/Paris", "M-d").split("-").map(Number);
  return L(`Publicités du ${d === 1 ? "1er" : d} ${MOIS_FR[m - 1]}`, `Ads of ${MOIS_EN[m - 1]} ${d}`);
}
const objectifDe = (p: Project) => (p.business !== "services" ? "Trafic vers la boutique" : p.services?.contactMode === "quote" ? "Demandes de devis" : p.services?.contactMode === "call" ? "Appels" : "Prises de rendez-vous");
const chiffresDe = (p: Project) => (p.business === "services"
  ? L("Taux de clic, coût par contact, demandes reçues (rendez-vous, devis, appels)", "Click-through rate, cost per lead, requests received (bookings, quotes, calls)")
  : L("Taux de clic, coût par clic, ajouts au panier", "Click-through rate, cost per click, add-to-carts"));

const ouvertes = (pid: string) => all<Ligne>("SELECT id,name,objective,networks,brief,plan,status FROM campaigns WHERE project_id=? AND status!='archived' ORDER BY created_at DESC, rowid DESC", pid);
const annoncesDe = (plan: string) => json<{ ads?: Partial<Annonce>[] }>(plan, {}).ads ?? [];
/** Chaque visuel déjà réuni dans une campagne ouverte, et laquelle (la plus récente). */
export const campagneDesVisuels = (pid: string): Map<string, { id: string; name: string }> =>
  new Map(ouvertes(pid).reverse().flatMap((c) => annoncesDe(c.plan).flatMap((a) => (a.media ?? []).map((m) => [m.id, { id: c.id, name: c.name }] as const))));

/** Une publicité créée par le Studio qui n'est dans aucune campagne ouverte : ses textes ne vivent qu'avec ses images. */
export type AnnonceLibre = { cle: string; images: { id: string; format: string }[]; regie: string; pour: string | null; accroche: string; textes: { primary: string; headline: string; description: string }; bouton: string };
export function annoncesLibres(pid: string): AnnonceLibre[] {
  const prises = campagneDesVisuels(pid), out = new Map<string, AnnonceLibre>();
  for (const a of all<{ id: string; meta: string }>(`SELECT id,meta FROM assets WHERE project_id=? AND role='ad' AND deleted_at IS NULL AND status<>'rejected' AND json_extract(meta,'$.adV2.copy') IS NOT NULL AND ${DERNIERE_VERSION} ORDER BY created_at,rowid LIMIT 200`, pid)) {
    if (prises.has(a.id)) continue;
    const m = json<{ adV2: { conceptId?: string; platform?: string; aspect?: string; angle?: { client?: string }; copy: Record<string, string | null> } }>(a.meta, { adV2: { copy: {} } }).adV2, c = m.copy;
    // Une même idée, un même texte : ses formats vont ensemble.
    const k = JSON.stringify([m.conceptId, c.hook, c.primary, c.headline, c.description]);
    const x = out.get(k) ?? { cle: a.id, images: [], regie: m.platform ?? "", pour: m.angle?.client ?? null, accroche: c.hook ?? "", textes: { primary: c.primary ?? "", headline: c.headline ?? "", description: c.description ?? "" }, bouton: c.cta ?? "" };
    x.images.push({ id: a.id, format: m.aspect ?? "" });
    out.set(k, x);
  }
  return [...out.values()];
}

/** Une image corrigée prend la place de l'ancienne dans ses campagnes, avec la même correction dans le texte de son annonce. */
export function remplacerDansLesCampagnes(pid: string, ancien: string, neuf: Asset, corrige: <T>(x: T) => T): string[] {
  const touchees: string[] = [];
  for (const c of ouvertes(pid)) {
    const plan = json<{ ads?: Partial<Annonce>[] }>(c.plan, {});
    if (!plan.ads?.some((a) => a.media?.some((m) => m.id === ancien))) continue;
    plan.ads = plan.ads.map((a) => (a.media?.some((m) => m.id === ancien) ? { ...corrige({ ...a, media: undefined }), media: a.media.map((m) => (m.id === ancien ? { ...visuel(neuf), meta: m.meta } : m)) } : a));
    run("UPDATE campaigns SET plan=?,updated_at=? WHERE id=? AND project_id=?", JSON.stringify(plan), now(), c.id, pid);
    addUsage(neuf.id, "campaign", c.id, L("Publicité", "Ad"));
    touchees.push(c.id);
  }
  return touchees;
}
/** Les accroches à essayer sont celles de ses publicités, telles qu'elles sont écrites sur ses images : jamais un modèle à côté. */
const accroches = (ads: Annonce[]) => ads.map((a) => ({ text: a.hook || a.headline, visual: "", lever: a.angle })).filter((h) => h.text);
const visuel = (a: Asset) => ({ id: a.id, name: a.name, url: assetUrl(a), thumbUrl: a.thumb_key ? assetUrl(a, { thumb: true }) : assetUrl(a), kind: a.kind });

/**
 * Une campagne par création. Quand celles de son mois sont déjà prises, les nouvelles publicités rejoignent la dernière campagne ouverte
 * (ce que son forfait lui dit de faire) ; sans campagne ouverte, elles restent dans la galerie avec leurs textes.
 */
export function reunirEnCampagne(p: Project, r: Pick<AdRunResult, "concepts" | "outcomes" | "strategy" | "insight">, cle: string): CampagneReunie | null {
  const deja = one<Ligne>("SELECT id,name,objective,networks,brief,plan,status FROM campaigns WHERE id=? AND project_id=?", cle, p.id);
  if (deja) return { id: deja.id, nom: deja.name, annonces: annoncesDe(deja.plan).length, nouvelle: false };
  const prises = campagneDesVisuels(p.id), reseaux = new Set<string>(), ads: Annonce[] = [];
  for (const c of r.concepts) {
    const media: Annonce["media"] = [];
    for (const o of r.outcomes) {
      const a = o.conceptId === c.id && o.assetId ? getAsset(o.assetId) : null;
      if (!a || a.deleted_at || prises.has(a.id)) continue;
      for (const n of RESEAUX[o.platform] ?? []) reseaux.add(n);
      if (!media.some((m) => m.id === a.id)) media.push({ ...visuel(a), meta: { format: o.aspect } });
    }
    if (media.length) ads.push({ angle: c.angle.client?.name ?? c.angle.lever, hook: c.copy.hook, primary: c.copy.primary, headline: c.copy.headline, ...(c.copy.description ? { description: c.copy.description } : {}), cta: c.copy.cta, lever: c.angle.lever, media });
  }
  if (!ads.length) return null;
  const compte = { id: p.userId } as User;
  const public_ = [...new Map(r.concepts.flatMap((c) => (c.angle.client ? [[c.angle.client.name, c.angle.client.who] as const] : []))).entries()].map(([nom, qui]) => (qui ? `${nom} : ${qui}` : nom)).join("\n");
  const neuve: ManualCampaignInput = {
    name: nomDuJour(p), objective: objectifDe(p), networks: [...reseaux].slice(0, 6), status: "draft",
    brief: { audience: (public_ || r.insight.audience.declared || p.brand?.audience || "").slice(0, 600), budgetNote: "", kpis: chiffresDe(p), language: contentLang() },
    plan: { ads, strategy: { ...r.strategy, hooks: accroches(ads), by: r.concepts.some((c) => c.copyBy === "ai") ? "ai" : "local" } },
  };
  const usages = (id: string) => ads.forEach((a) => a.media.forEach((m) => addUsage(m.id, "campaign", id, L("Publicité", "Ad"))));
  return tx(() => {
    try {
      saveManualCampaign(p, compte, neuve, { createId: cle });
      usages(cle);
      return { id: cle, nom: neuve.name, annonces: ads.length, nouvelle: true };
    } catch (e) {
      if (!(e instanceof HttpError) || e.status !== 402) throw e;
      const c = ouvertes(p.id)[0];
      if (!c) return null;
      const plan = json<Record<string, unknown>>(c.plan, {});
      saveManualCampaign(p, compte, { id: c.id, name: c.name, objective: c.objective, status: c.status, brief: json(c.brief, {}), networks: [...new Set([...json<string[]>(c.networks, []), ...reseaux])].slice(0, 6), plan: { ...plan, ads: [...annoncesDe(c.plan), ...ads] } });
      usages(c.id);
      return { id: c.id, nom: c.name, annonces: ads.length, nouvelle: false };
    }
  });
}
