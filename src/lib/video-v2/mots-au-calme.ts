/**
 * LES MOTS D'UNE VIDÉO SUR CE QUI EST CALME, ET JAMAIS L'UN SUR L'AUTRE (23 décembre 2026, vu sur deux vidéos de l'atelier : les sous-titres
 * passaient sur le bouton, la date d'une offre sur le produit, et un sous-titre sur le nom écrit sur le produit). Le Studio regarde chaque plan
 * tel qu'il sera, sans ses mots : la marque, sa phrase et le bouton de la fin vont sur sa partie la plus calme ; puis les sous-titres, près de
 * leur place habituelle, toujours sous le titre. Sans image à regarder, seule la règle « jamais l'un sur l'autre » reste. Aucun appel à l'IA.
 */
import fs from "node:fs";
import sharp from "sharp";
import type { Layer } from "../ad-doc/types";
import { tmpDir } from "../storage";
import type { Clip, VideoDocument } from "./types";

type Bande = { y: number; h: number };
const groupe = (c: Clip, f: (l: Layer) => boolean) => { const l = c.overlays.filter(f); if (!l.length) return null; const y = Math.min(...l.map((x) => x.y)); return { l, y, h: Math.max(...l.map((x) => x.y + x.h)) - y }; };

/** Ce qui remue dans l'image de chaque plan, de haut en bas (100 lignes) ; vide quand une image manque. */
async function regarder(projectId: string, doc: VideoDocument): Promise<number[][]> {
  const dir = tmpDir("mots-au-calme"), l = 60, h = 100;
  try {
    const { loadVideoSources } = await import("./store"), { renderStill } = await import("./render");
    const nu: VideoDocument = { ...doc, clips: doc.clips.map((c) => ({ ...c, overlays: [], transitionIn: { kind: "cut", durationS: 0 } })), subtitles: { ...doc.subtitles, cues: [] } }, src = await loadVideoSources(projectId, nu, dir), plans: number[][] = [];
    let debut = 0;
    for (const c of nu.clips) {
      const somme = new Array<number>(h).fill(0);
      for (const t of [0.4, 0.9]) {
        const g = await sharp(await renderStill(nu, src, debut + c.durationS * t, 0.2)).greyscale().resize(l, h, { fit: "fill" }).raw().toBuffer();
        for (let y = 1; y < h; y++) for (let x = 5; x < l - 5; x++) { const i = y * l + x; somme[y] += (Math.abs(g[i] - g[i - 1]) + Math.abs(g[i] - g[i - l])) / (2 * (l - 10)); }
      }
      plans.push(somme); debut += c.durationS;
    }
    return plans;
  } catch { return doc.clips.map(() => []); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export async function motsAuCalme(projectId: string, doc: VideoDocument): Promise<void> {
  const { width: W, height: H, safe } = doc, st = doc.subtitles.style, plans = await regarder(projectId, doc), ecart = Math.round(H * 0.012);
  /** La meilleure hauteur pour ces mots : calme, proche de celle qu'on voulait, et jamais sur les mots déjà placés. */
  const meilleure = (h: number, voulu: number, lesPlans: number[][], pris: Bande[], poids: number): number | null => {
    const cout = (y: number) => { let n = 0; for (const p of lesPlans) for (let k = Math.floor((y / H) * p.length); k < Math.ceil(((y + h) / H) * p.length) && k < p.length; k++) n += p[k] / Math.max(1, (h / H) * p.length); return (n / Math.max(1, lesPlans.length) + 1.5) * (1 + (poids * Math.abs(y - voulu)) / H); };
    let choix: { y: number; cout: number } | null = null;
    for (let y = safe.top; y <= H - safe.bottom - h; y += H * 0.01) {
      if (pris.some((b) => y < b.y + b.h + ecart && y + h > b.y - ecart)) continue;
      const c = cout(y); if (!choix || c < choix.cout) choix = { y, cout: c };
    }
    return choix ? Math.round(choix.y) : null;
  };
  const titres = doc.clips.map((c) => groupe(c, (l) => l.id === "ov-text")), dernier = doc.clips[doc.clips.length - 1], fin = dernier ? groupe(dernier, (l) => l.id.startsWith("closing-")) : null;
  // Une photo posée entière garde sa marque au-dessus d'elle : sa place est déjà choisie.
  const produit = dernier?.source.kind === "doc" ? dernier.source.doc.layers.find((l) => l.id === "product") : null, posee = !!fin && !!produit && fin.y + fin.h <= produit.y + 1;
  let marque: Bande | null = fin;
  if (fin && !posee) {
    const titre = titres[titres.length - 1], y = meilleure(fin.h, H - safe.bottom - fin.h, plans.slice(-1), titre ? [titre] : [], 0.5);
    if (y != null) { for (const l of fin.l) l.y = Math.round(l.y + y - fin.y); marque = { y, h: fin.h }; }
  }
  if (!st.enabled || !doc.subtitles.cues.length) return;
  // Un titre en haut garde tout ce qui est au-dessus de lui : on lit le titre, puis les sous-titres.
  const pris: Bande[] = [...titres.flatMap((t) => (!t ? [] : t.y < H / 2 ? [{ y: 0, h: t.y + t.h }] : [t])), ...(marque ? [marque] : [])];
  const h = st.size * 2.5, voulu = W < H ? H * 0.6 - h / 2 : H - safe.bottom - h - H * 0.02, y = meilleure(h, voulu, plans, pris, 1) ?? voulu;
  doc.subtitles.style = { ...st, position: "top", offsetY: Math.round(y - safe.top - H * 0.04) };
}
