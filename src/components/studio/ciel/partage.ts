/**
 * Emporter sa constellation : une image ou une courte vidéo avec le nom de sa marque (pour ses réseaux), un fond d'écran
 * de téléphone, et l'affiche du premier anniversaire à imprimer soi-même. Tout est dessiné par le navigateur, sur une
 * toile : aucun appel à l'IA, aucun envoi, rien ne part du Studio. Le fichier est simplement donné au client.
 */
import { graine, silhouette, type Forme } from "@/lib/ciel/forme";
import type { Couleurs } from "@/lib/ciel/vue";

export type Dessin = {
  nom: string;
  forme: Forme;
  couleurs: Couleurs | null;
  /** Les étapes finies (1 à 9) : leurs étoiles brillent, les autres restent discrètes. */
  faites: number[];
  signature: string;
};
const BLEU: Couleurs = ["#FFFFFF", "#7C9CFF", "#2F5BEA"];

function ciel(x: CanvasRenderingContext2D, W: number, H: number, graineTexte: string) {
  const g = x.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, Math.max(W, H) * 0.8);
  g.addColorStop(0, "#0E1838"); g.addColorStop(0.55, "#060B1E"); g.addColorStop(1, "#020308");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = graine(graineTexte), echelle = Math.sqrt(W * H) / 1000;
  // La voie lactée, en diagonale.
  x.save(); x.translate(W / 2, H / 2); x.rotate(-0.5);
  const v = x.createLinearGradient(0, -H * 0.18, 0, H * 0.18);
  v.addColorStop(0, "rgba(120,140,230,0)"); v.addColorStop(0.5, "rgba(150,160,240,.16)"); v.addColorStop(1, "rgba(120,140,230,0)");
  x.fillStyle = v; x.fillRect(-W * 1.5, -H * 0.18, W * 3, H * 0.36); x.restore();
  for (let i = 0; i < 900; i++) {
    const s = r() < 0.92 ? 1 : 2;
    x.fillStyle = `rgba(${r() < 0.7 ? "220,228,255" : "255,236,214"},${0.2 + r() * 0.7})`;
    x.fillRect(r() * W, r() * H, s * echelle, s * echelle);
  }
}

function lueur(x: CanvasRenderingContext2D, px: number, py: number, r: number, couleur: string, alpha = 1) {
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`); g.addColorStop(0.18, couleur); g.addColorStop(1, "rgba(0,0,0,0)");
  x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.globalCompositeOperation = "source-over";
}
const rvba = (hex: string, a: number) => { const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };

const BRIN: Record<number, number[]> = { 1: [50], 2: [-50, 48], 3: [-62, 40, 100] };

/** La constellation dans un cadre (cx, cy, taille) ; `k` de 0 à 1 la fait naître branche par branche. */
export function dessinerConstellation(x: CanvasRenderingContext2D, d: Dessin, cx: number, cy: number, taille: number, k = 1) {
  const c = d.couleurs ?? BLEU, pts = silhouette(d.forme);
  const ext = Math.max(0.5, ...pts.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const e = (taille * 0.42) / ext, unite = taille / 1000;
  const P = pts.map((p) => ({ x: cx + p.x * e, y: cy + p.y * e })), coeur = { x: cx, y: cy };
  d.forme.forEach((b, i) => {
    const part = Math.max(0, Math.min(1, k * d.forme.length - i));
    if (part <= 0) return;
    const fait = d.faites.includes(i + 1), de = coeur, at = P[i], bout = { x: de.x + (at.x - de.x) * part, y: de.y + (at.y - de.y) * part };
    x.strokeStyle = fait ? "rgba(200,214,255,.6)" : "rgba(157,180,255,.22)"; x.lineWidth = Math.max(1, 2.2 * unite);
    x.setLineDash(fait ? [] : [12 * unite, 18 * unite]); x.beginPath(); x.moveTo(de.x, de.y); x.lineTo(bout.x, bout.y); x.stroke(); x.setLineDash([]);
    if (part < 1) return;
    // Les petites étoiles autour des grandes étapes.
    if (fait) for (const [j, da] of (BRIN[b.tw] ?? []).entries()) {
      const ang = Math.atan2(at.y - de.y, at.x - de.x) + (da * Math.PI) / 180, L = taille * (0.035 + 0.015 * ((i + j) % 3)), q = { x: at.x + Math.cos(ang) * L, y: at.y + Math.sin(ang) * L };
      x.strokeStyle = "rgba(200,214,255,.35)"; x.lineWidth = Math.max(1, unite * 1.6); x.beginPath(); x.moveTo(at.x, at.y); x.lineTo(q.x, q.y); x.stroke();
      lueur(x, q.x, q.y, 20 * unite, "rgba(202,215,255,.5)", 0.8);
    }
    lueur(x, at.x, at.y, (fait ? 58 : 26) * unite * b.s, fait ? "rgba(236,240,255,.55)" : "rgba(157,180,255,.3)", fait ? 1 : 0.5);
  });
  lueur(x, coeur.x, coeur.y, 140 * unite, rvba(c[1], 0.7));
  lueur(x, coeur.x, coeur.y, 60 * unite, rvba(c[0], 0.9));
}

function texte(x: CanvasRenderingContext2D, t: string, px: number, py: number, taille: number, poids = 400, couleur = "#E9EDFF", police = "Georgia, serif", italique = true) {
  x.font = `${italique ? "italic " : ""}${poids} ${taille}px ${police}`; x.fillStyle = couleur; x.textAlign = "center"; x.textBaseline = "alphabetic";
  // Un nom trop long pour la largeur est réduit, jamais coupé.
  const max = x.canvas.width * 0.86; let tt = taille;
  while (x.measureText(t).width > max && tt > 10) { tt -= 2; x.font = `${italique ? "italic " : ""}${poids} ${tt}px ${police}`; }
  x.fillText(t, px, py);
}

const toile = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/** L'image à partager : un carré 1080 × 1350, la constellation et le nom de la marque. */
export function imageAPartager(d: Dessin): HTMLCanvasElement {
  const W = 1080, H = 1350, c = toile(W, H), x = c.getContext("2d")!;
  ciel(x, W, H, d.nom);
  dessinerConstellation(x, d, W / 2, H * 0.44, 940);
  texte(x, d.nom, W / 2, H * 0.86, 64);
  texte(x, d.signature, W / 2, H * 0.92, 24, 500, "#9AA5CF", "system-ui, sans-serif", false);
  return c;
}

/** Le fond d'écran de téléphone : 1170 × 2532, la constellation dans le bas, au-dessus de la barre du téléphone. */
export function fondDEcran(d: Dessin): HTMLCanvasElement {
  const W = 1170, H = 2532, c = toile(W, H), x = c.getContext("2d")!;
  ciel(x, W, H, d.nom + "#ecran");
  dessinerConstellation(x, d, W / 2, H * 0.62, 1080);
  texte(x, d.nom, W / 2, H * 0.86, 58);
  return c;
}

/** Le haut du bilan de l'année : la constellation à droite, avec un anneau de lumière par année ; la place du titre à gauche. */
export function bandeauAnniversaire(d: Dessin, annees: number): HTMLCanvasElement {
  const W = 1800, H = 720, c = toile(W, H), x = c.getContext("2d")!, cx = W * 0.71, cy = H * 0.5;
  ciel(x, W, H, d.nom + "#bilan");
  // L'anneau de l'anniversaire : un fin collier de poussière d'étoiles, comme dans le ciel du projet.
  for (let i = 0; i < Math.min(annees, 4); i++) {
    const r = graine(`anneau ${i}`), rx = 330 + i * 46, ry = 300 + i * 26;
    x.strokeStyle = `rgba(255,232,190,${0.34 - i * 0.05})`; x.lineWidth = 1.6; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.stroke();
    for (let k = 0; k < 170; k++) { const a = r() * Math.PI * 2, e = 1 + (r() - 0.5) * 0.045; x.fillStyle = `rgba(255,240,212,${0.25 + r() * 0.7})`; x.beginPath(); x.arc(cx + Math.cos(a) * rx * e, cy + Math.sin(a) * ry * e, 0.8 + r() * 2.1, 0, 7); x.fill(); }
  }
  dessinerConstellation(x, d, cx, cy, 600);
  return c;
}

/** L'affiche du premier anniversaire (et des suivants), au format A3 à 150 points par pouce, à imprimer soi-même. */
export function afficheAnniversaire(d: Dessin, annees: number, depuis: string, lang: "fr" | "en"): HTMLCanvasElement {
  const W = 1754, H = 2480, c = toile(W, H), x = c.getContext("2d")!;
  ciel(x, W, H, d.nom + "#affiche");
  // L'anneau de lumière de chaque année.
  for (let i = 0; i < annees; i++) { x.strokeStyle = `rgba(255,236,200,${0.5 - i * 0.08})`; x.lineWidth = 3; x.beginPath(); x.ellipse(W / 2, H * 0.44, 560 + i * 60, 520 + i * 56, 0, 0, 7); x.stroke(); }
  dessinerConstellation(x, d, W / 2, H * 0.44, 1300);
  const titre = lang === "en" ? (annees > 1 ? `${annees} years together` : "One year together") : annees > 1 ? `${annees} ans ensemble` : "Un an ensemble";
  texte(x, titre, W / 2, H * 0.8, 96);
  texte(x, d.nom, W / 2, H * 0.86, 64, 400, "#C9D3FF");
  texte(x, (lang === "en" ? "Since " : "Depuis le ") + depuis, W / 2, H * 0.9, 34, 500, "#9AA5CF", "system-ui, sans-serif", false);
  texte(x, d.signature, W / 2, H * 0.95, 28, 500, "#7C87B3", "system-ui, sans-serif", false);
  return c;
}

/** Donne un fichier au client (aucun envoi). */
export function telecharger(blob: Blob, nom: string) {
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = nom; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export const enImage = (c: HTMLCanvasElement) => new Promise<Blob>((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error("image"))), "image/png"));
export const nomDeFichier = (nom: string, quoi: string, ext: string) => `${(nom.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "constellation")}-${quoi}.${ext}`;

/** La vidéo sait-elle se faire dans ce navigateur ? */
export const videoPossible = () => typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;

/** Une courte vidéo (six secondes) : la constellation naît branche par branche, puis le nom apparaît. */
export async function videoAPartager(d: Dessin): Promise<{ blob: Blob; ext: string }> {
  const W = 1080, H = 1350, c = toile(W, H), x = c.getContext("2d")!, fondC = toile(W, H);
  ciel(fondC.getContext("2d")!, W, H, d.nom);
  const types = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"];
  const type = types.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? "video/webm";
  const flux = (c as HTMLCanvasElement & { captureStream(fps: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const morceaux: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
  const fini = new Promise<void>((ok) => (rec.onstop = () => ok()));
  const duree = 6000;
  rec.start(200);
  const debut = performance.now();
  await new Promise<void>((ok) => {
    const image = (ms: number) => {
      const k = Math.min(1, (ms - debut) / duree);
      x.drawImage(fondC, 0, 0);
      dessinerConstellation(x, d, W / 2, H * 0.44, 940, Math.min(1, k / 0.7));
      if (k > 0.7) { x.globalAlpha = Math.min(1, (k - 0.7) / 0.15); texte(x, d.nom, W / 2, H * 0.86, 64); texte(x, d.signature, W / 2, H * 0.92, 24, 500, "#9AA5CF", "system-ui, sans-serif", false); x.globalAlpha = 1; }
      if (k < 1) requestAnimationFrame(image); else ok();
    };
    requestAnimationFrame(image);
  });
  rec.stop();
  await fini;
  return { blob: new Blob(morceaux, { type: type.split(";")[0] }), ext: type.startsWith("video/mp4") ? "mp4" : "webm" };
}
