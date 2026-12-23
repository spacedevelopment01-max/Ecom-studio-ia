/**
 * LA VIDÉO GRATUITE D'UNE PUBLICATION (23 décembre 2026, en jouant le client). L'ancien montage ne connaissait que les images d'avant SINA
 * (« lifestyle », « scene ») : sur un projet fait avec elle, il sortait un fond uni et le nom de la marque, sans une seule photo. Les
 * publications passent maintenant par le seul montage gratuit du Studio (video-v2/montage-photos.ts), avec les images du projet : ses vraies
 * photos et celles de son site, une phrase courte sur chacune, sa musique et sa marque à la fin. Aucun appel à l'IA.
 */
import crypto from "node:crypto";
import { resolveSubject, sujetDesArticles, type CreativeSubject } from "../creative-subject";
import { all, json } from "../db";
import { deCote } from "../atelier/verification-photos";
import type { Asset } from "../library";
import { isBankImage } from "../media/bank";
import type { Project } from "../projects";
import { isAutoUsable } from "../quality/usable";
import { lignesDites, MOTS_PAR_SECONDE, type VideoEditorial } from "../video-v2/editorial";
import { remplitLeCadre, type DemandeMontage } from "../video-v2/montage-photos";
import type { SceneAspect } from "../video-v2/three-scenes";

const TAILLES: Record<SceneAspect, [number, number]> = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080], "16:9": [1920, 1080] };
const plie = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const nMots = (x: string) => x.trim().split(/\s+/).filter(Boolean).length;

/** Une phrase trop longue pour l'écran se coupe à ses virgules ; si elle n'en a pas assez, elle reste sous la vidéo. */
const MAX = 60;
function pourLEcran(phrase: string): string[] {
  if (phrase.length <= MAX) return [phrase];
  const out: string[] = [];
  for (const bout of phrase.split(/(?<=[,;:])\s+/)) { const d = out[out.length - 1]; if (d && `${d} ${bout}`.length <= MAX) out[out.length - 1] = `${d} ${bout}`; else out.push(bout); }
  return out.every((x) => x.length <= MAX && nMots(x) >= 2) ? out : [];
}
/** Les phrases qui passent à l'écran, dans l'ordre : l'accroche, puis le texte. Jamais un mot-clé, un lien ni une information à compléter. */
export function phrasesALEcran(e: VideoEditorial, max = 6): string[] {
  const vues = new Set<string>(), out: string[] = [];
  for (const l of lignesDites(e)) for (const p of l.match(/[^.!?…\n]+[.!?…]*/g) ?? []) {
    const net = p.replace(/\s+/g, " ").trim();
    if (nMots(net) < 1 || /#|https?:|www\.|\[|@/.test(net) || !/\p{L}/u.test(net)) continue;
    const morceaux = pourLEcran(net);
    for (const m of morceaux) { const k = plie(m); if (!k || vues.has(k)) continue; vues.add(k); out.push(m); }
  }
  // Trop de phrases : l'accroche et la dernière restent, avec les premières.
  return out.length <= max ? out : [...out.slice(0, max - 1), out[out.length - 1]];
}

/** Les images de ses montages précédents : une publication n'a pas les mêmes que la veille. */
function dejaMontrees(projectId: string): Map<string, number> {
  const n = new Map<string, number>();
  for (const r of all<{ i: string }>("SELECT json_extract(meta,'$.montage.images') i FROM assets WHERE project_id=? AND role='video' AND json_extract(meta,'$.montage.images') IS NOT NULL ORDER BY created_at DESC LIMIT 20", projectId)) for (const x of json<string[]>(r.i, [])) n.set(x, (n.get(x) ?? 0) + 1);
  return n;
}
/** Les photos que son site montre aujourd'hui : il les a vues et gardées. */
async function duSite(projectId: string): Promise<Set<string>> {
  try { const { loadCustomTheme } = await import("../syna-agent/custom-theme/theme"); return new Set([...JSON.stringify(loadCustomTheme(projectId) ?? {}).matchAll(/\/api\/files\/([\w-]+)/g)].map((m) => m[1])); } catch { return new Set(); }
}

/** Ses meilleures images pour cette vidéo, la plus forte d'abord : belles, entières, sur le bon produit, et peu vues. */
export async function imagesPourLaVideo(p: Project, sujet: CreativeSubject | null, aspect: SceneAspect, graine: string, max = 6): Promise<Asset[]> {
  const [w, h] = TAILLES[aspect], site = await duSite(p.id), vues = dejaMontrees(p.id), produits = p.business !== "services";
  const choisi = (() => { try { return produits && sujet ? resolveSubject(p, sujet) : null; } catch { return null; } })();
  const autres = produits && choisi ? p.catalog.filter((c) => c.key !== choisi.key && plie(c.name) !== plie(choisi.name)) : [];
  const imagesDe = (c: { images?: unknown; assetIds?: unknown }) => new Set([...(Array.isArray(c.images) ? c.images : []), ...(Array.isArray(c.assetIds) ? c.assetIds : [])].map((x) => (typeof x === "string" ? x : (x as { assetId?: string })?.assetId)).filter((x): x is string => !!x));
  const photosDesAutres = new Set(autres.flatMap((c) => [...imagesDe(c as never)])), nomsDesAutres = autres.map((c) => plie(c.name)).filter((n) => n.length > 3);
  const note = (a: Asset): number => {
    const m = json<{ synaPhoto?: { description?: string } }>(a.meta, {}), dit = plie(`${a.name} ${m.synaPhoto?.description ?? ""}`), cote = Math.min(a.width ?? 0, a.height ?? 0);
    if (photosDesAutres.has(a.id) || nomsDesAutres.some((n) => dit.includes(n))) return -99;
    return (site.has(a.id) ? 3 : 0) + (a.origin === "upload" ? (produits ? 2 : 5) : 0) + (["site", "scene", "lifestyle"].includes(a.role ?? "") ? 2 : 0)
      + (remplitLeCadre(a, w, h) ? 4 : (a.width ?? 1) <= (a.height ?? 1) === h >= w ? 1 : 0) - (cote && cote < 600 ? 6 : cote < 900 ? 2 : 0)
      + (choisi?.referenceAssetId === a.id ? 3 : 0) + (choisi && dit.includes(plie(choisi.name)) ? 2 : 0) - 3 * (vues.get(a.id) ?? 0);
  };
  const hasard = (a: Asset) => crypto.createHash("sha256").update(`${graine}:${a.id}`).digest("hex");
  const pool = all<Asset>("SELECT * FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL AND status!='rejected' ORDER BY created_at DESC LIMIT 200", p.id)
    .filter((a) => isBankImage({ ...a, meta: json(a.meta, {}) }) && !["cutout", "packshot", "packshot-v2", "ambiance"].includes(a.role ?? "") && isAutoUsable(a) && !deCote(json(a.meta, {})) && !json<{ stock?: unknown }>(a.meta, {}).stock)
    .map((a) => ({ a, n: note(a) })).filter((x) => x.n > -50).sort((x, y) => y.n - x.n || hasard(x.a).localeCompare(hasard(y.a))).map((x) => x.a);
  // L'ouverture remplit l'écran ; la vraie photo du client vient aussitôt après ; puis les plus belles scènes.
  const ouverture = pool.find((a) => remplitLeCadre(a, w, h)) ?? pool[0], sienne = pool.find((a) => a !== ouverture && a.origin === "upload");
  const suite = pool.filter((a) => a !== ouverture && a !== sienne), siennes = suite.filter((a) => a.origin === "upload"), scenes = suite.filter((a) => a.origin !== "upload");
  const ordre = produits ? [...scenes.slice(0, Math.max(1, max - 3)), ...siennes, ...scenes.slice(Math.max(1, max - 3))] : [...siennes, ...scenes];
  return [ouverture, sienne, ...ordre].filter((a): a is Asset => !!a).slice(0, max);
}

/** La demande de montage : combien d'images, quelle phrase sur chacune, combien de temps. `null` : moins de deux images à montrer. */
export function demandeDuMontage(images: Asset[], phrases: string[], aspect: SceneAspect, musique: DemandeMontage["musique"]): DemandeMontage | null {
  if (images.length < 2) return null;
  const n = Math.min(images.length, 6, Math.max(3, phrases.length)), dites = phrases.length > n ? [...phrases.slice(0, n - 1), phrases[phrases.length - 1]] : phrases;
  // Chaque phrase a le temps d'être lue, une fois l'image installée.
  const plan = Math.max(2.4, ...dites.map((x) => 1 + nMots(x) / MOTS_PAR_SECONDE));
  return { images: images.slice(0, n).map((a, k) => ({ assetId: a.id, ...(dites[k] ? { titre: dites[k] } : {}) })), aspect, secondes: Math.min(30, Math.max(8, Math.ceil(plan * n))), musique };
}

/** Combien d'images le montage gratuit peut prendre : moins de deux, il se dit avant de lancer. */
export const imagesPourMonter = async (p: Project, items?: unknown): Promise<number> => (await imagesPourLaVideo(p, sujetDesArticles(p, items), "9:16", "compte", 6)).length;
