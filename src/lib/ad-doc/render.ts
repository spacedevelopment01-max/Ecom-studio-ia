/**
 * Rendu d'un document publicitaire (isomorphe) : la MÊME fonction dessine l'aperçu de l'éditeur (canvas du
 * navigateur) et l'export du serveur (@napi-rs/canvas). Aucune dépendance Node ici : l'environnement fournit la
 * correspondance des polices et les images déjà chargées. Ce qui est vu dans l'éditeur est ce qui est exporté.
 */
import { processedImage, reflectionOf } from "./image-fx";
import type { AdDocument, ButtonLayer, Fill, ImageLayer, Layer, Shadow, ShapeLayer, TextLayer } from "./types";

/** Sous-ensemble de CanvasRenderingContext2D commun au navigateur et à @napi-rs/canvas. */
export type Ctx2D = any;

export type RenderEnv = {
  /** Chaîne « font » canvas pour une famille / graisse / taille (alias de polices du serveur, @font-face du navigateur). */
  font: (family: string, weight: number, size: number, italic: boolean) => string;
  /** Images chargées par identifiant d'asset. */
  images: Map<string, { width: number; height: number } & object>;
};

/**
 * Mots insécables : la ponctuation haute française (« : », « ? », « ! », « ; », guillemets) reste collée au mot
 * qui la précède ou la suit, jamais seule en début de ligne.
 */
const glue = (t: string) => t.replace(/[ \u00A0\u202F]+([:;?!»])/g, "\u00A0$1").replace(/«[ \u00A0\u202F]+/g, "«\u00A0");

export function wrap(ctx: Ctx2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of glue(text).split(/\n/)) {
    let line = "";
    for (const w of para.split(/[ \t\r\f\v]+/).filter(Boolean)) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = w;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

/** Taille effective d'un texte (ajustement automatique au cadre) et ses lignes. */
export function layoutText(ctx: Ctx2D, l: Pick<TextLayer, "text" | "font" | "w" | "h" | "lineHeight" | "uppercase" | "autoFit" | "letterSpacing" | "balance">, env: Pick<RenderEnv, "font">): { size: number; lines: string[] } {
  const text = l.uppercase ? l.text.toUpperCase() : l.text;
  const min = l.autoFit ? Math.max(6, l.autoFit.minSize) : l.font.size;
  ctx.letterSpacing = `${l.letterSpacing ?? 0}px`;
  const done = (size: number, lines: string[]) => {
    ctx.letterSpacing = "0px";
    return { size, lines: l.balance ? balanced(ctx, text, l.w, lines) : lines };
  };
  for (let size = l.font.size; size >= min; size -= 2) {
    ctx.font = env.font(l.font.family, l.font.weight, size, l.font.italic);
    const lines = wrap(ctx, text, l.w);
    if (!l.autoFit || (lines.length * size * l.lineHeight <= l.h + 0.5 && lines.every((x) => ctx.measureText(x).width <= l.w + 0.5))) return done(size, lines);
  }
  ctx.font = env.font(l.font.family, l.font.weight, min, l.font.italic);
  return done(min, wrap(ctx, text, l.w));
}

/** Part de la largeur d'un bouton que son libellé peut prendre. */
const LIBELLE = 0.86;

/** Taille à laquelle un texte est vraiment dessiné : réduite pour tenir dans son cadre, ou dans son bouton (jusqu'à 60 %, plutôt que de déborder). */
export function tailleDessinee(ctx: Ctx2D, l: TextLayer | ButtonLayer, env: Pick<RenderEnv, "font">): number {
  if (l.kind === "text") return layoutText(ctx, l, env).size;
  let size = l.font.size;
  ctx.font = env.font(l.font.family, l.font.weight, size, l.font.italic);
  while (size > l.font.size * 0.6 && ctx.measureText(l.text).width > l.w * LIBELLE) {
    size -= 1;
    ctx.font = env.font(l.font.family, l.font.weight, size, l.font.italic);
  }
  return size;
}

/**
 * Taille choisie à la main : c'est celle qui se voit. Un texte n'est plus réduit à son ancien cadre, le cadre suit ses lignes ; un bouton s'élargit des
 * deux côtés quand son libellé n'y tient plus. Avant, passé la taille du cadre, le réglage ne changeait plus rien.
 */
export function tailleChoisie(ctx: Ctx2D, l: TextLayer | ButtonLayer, size: number, env: Pick<RenderEnv, "font">): Partial<TextLayer> | Partial<ButtonLayer> {
  const font = { ...l.font, size };
  if (l.kind === "text") return { font, autoFit: null, h: Math.max(4, layoutText(ctx, { ...l, font, autoFit: null }, env).lines.length * size * l.lineHeight) };
  ctx.font = env.font(font.family, font.weight, size, font.italic);
  const w = Math.ceil(ctx.measureText(l.text).width / LIBELLE);
  return w > l.w ? { font, w, x: l.x - (w - l.w) / 2 } : { font };
}

/** Même nombre de lignes, coupées dans une largeur plus étroite : pas de mot seul sur la dernière ligne. */
function balanced(ctx: Ctx2D, text: string, w: number, lines: string[]): string[] {
  if (lines.length < 2 || /\n/.test(text)) return lines;
  let lo = w * 0.45;
  let hi = w;
  let best = lines;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    const t = wrap(ctx, text, mid);
    if (t.length <= lines.length && t.every((x) => ctx.measureText(x).width <= w + 0.5)) {
      best = t;
      hi = mid;
    } else lo = mid;
  }
  return best;
}

function fillStyle(ctx: Ctx2D, f: Fill, x: number, y: number, w: number, h: number) {
  if (typeof f === "string") return f;
  if (f.type === "radial") {
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.hypot(w, h) / 2);
    for (const s of f.stops) g.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color);
    return g;
  }
  const a = (f.angle * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  for (const s of f.stops) g.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color);
  return g;
}

function shadowOn(ctx: Ctx2D, s: Shadow | null) {
  ctx.shadowColor = s ? s.color : "rgba(0,0,0,0)";
  ctx.shadowBlur = s?.blur ?? 0;
  ctx.shadowOffsetX = s?.x ?? 0;
  ctx.shadowOffsetY = s?.y ?? 0;
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Cadre réellement occupé par une image en « contain » (le produit n'est jamais coupé). */
export function containBox(l: Pick<ImageLayer, "x" | "y" | "w" | "h">, iw: number, ih: number) {
  const s = Math.min(l.w / iw, l.h / ih);
  const w = iw * s;
  const h = ih * s;
  return { x: l.x + (l.w - w) / 2, y: l.y + (l.h - h), w, h };
}

function drawImage(ctx: Ctx2D, l: ImageLayer, env: RenderEnv) {
  const img = l.assetId ? env.images.get(l.assetId) : undefined;
  if (!img) return;
  const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = c.x * img.width;
  const sy = c.y * img.height;
  const sw = Math.max(1, c.w * img.width);
  const sh = Math.max(1, c.h * img.height);
  ctx.save();
  if (l.fit === "cover") {
    roundRect(ctx, l.x, l.y, l.w, l.h, l.radius);
    ctx.clip();
    const s = Math.max(l.w / sw, l.h / sh);
    shadowOn(ctx, null);
    if ((l.filter && l.filter !== "none") || l.duotone) {
      // Photo traitée (étalonnage, bichromie, flou) calculée pixel par pixel : identique dans l'éditeur et à l'export.
      const vw = l.w / s;
      const vh = l.h / s;
      const fx = processedImage(img, { sx: sx + (sw - vw) / 2, sy: sy + (sh - vh) / 2, sw: vw, sh: vh }, l.w, l.h, l.filter, l.duotone);
      if (fx) {
        ctx.drawImage(fx, l.x, l.y, l.w, l.h);
        ctx.restore();
        return;
      }
    }
    const w = sw * s;
    const h = sh * s;
    ctx.drawImage(img, sx, sy, sw, sh, l.x + (l.w - w) / 2, l.y + (l.h - h) / 2, w, h);
  } else {
    const b = containBox(l, sw, sh);
    if (l.contactShadow) {
      const rx = b.w * 0.5;
      const ry = Math.max(3, Math.min(rx * 0.13, b.h * 0.06));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, "rgba(20,14,10,0.38)");
      g.addColorStop(0.45, "rgba(20,14,10,0.14)");
      g.addColorStop(1, "rgba(20,14,10,0)");
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
      ctx.restore();
    }
    const fx = l.filter && l.filter !== "none" ? processedImage(img, { sx, sy, sw, sh }, b.w, b.h, l.filter, null) : null;
    if (l.reflection && l.reflection > 0) {
      // Reflet sur sol brillant : le bas du produit renversé sous lui, de plus en plus transparent.
      const rh = Math.max(1, Math.round(b.h * 0.42));
      const r = reflectionOf(fx ?? img, fx ? { sx: 0, sy: 0, sw: b.w, sh: b.h } : { sx, sy, sw, sh }, Math.round(b.w), Math.round(b.h), rh);
      if (r) {
        ctx.save();
        ctx.globalAlpha *= Math.min(1, l.reflection);
        ctx.drawImage(r, b.x, b.y + b.h, b.w, rh);
        ctx.restore();
      }
    }
    shadowOn(ctx, l.shadow);
    if (fx) ctx.drawImage(fx, b.x, b.y, b.w, b.h);
    else ctx.drawImage(img, sx, sy, sw, sh, b.x, b.y, b.w, b.h);
  }
  ctx.restore();
}

/**
 * Faisceau d'ondes lumineuses (affiche « son », « énergie ») : une vingtaine de sinusoïdes fines et décalées qui
 * s'ouvrent et se resserrent, tracées au contour du calque, avec une lueur (ombre colorée) si le calque en a une.
 */
function drawWaves(ctx: Ctx2D, l: ShapeLayer) {
  const n = 18;
  const color = l.stroke?.color ?? (typeof l.fill === "string" ? l.fill : "#FFFFFF");
  ctx.strokeStyle = color;
  ctx.lineWidth = l.stroke?.width ?? 2;
  const steps = Math.max(24, Math.round(l.w / 12));
  const base = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const phase = t * 1.6;
    ctx.globalAlpha = Math.max(0.15, 1 - Math.abs(t - 0.5) * 1.4) * base;
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const env = Math.sin(Math.PI * u) ** 0.8;
      const y = l.y + l.h / 2 + Math.sin(u * Math.PI * 3.2 + phase) * (l.h / 2) * env * (0.35 + 0.65 * Math.sin(Math.PI * (0.2 + t * 0.6)));
      if (k === 0) ctx.moveTo(l.x, y);
      else ctx.lineTo(l.x + u * l.w, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = base;
}

/** Pictogramme au trait : tracé SVG (grille 24 × 24) mis à l'échelle de la boîte, trait d'épaisseur constante. */
function drawIcon(ctx: Ctx2D, l: Extract<Layer, { kind: "shape" }>) {
  const P = (globalThis as { Path2D?: new (d: string) => unknown }).Path2D;
  if (!l.path || !P) return;
  const s = Math.min(l.w, l.h) / 24;
  ctx.save();
  ctx.translate(l.x + (l.w - 24 * s) / 2, l.y + (l.h - 24 * s) / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = l.stroke?.color ?? (typeof l.fill === "string" ? l.fill : "#000");
  ctx.lineWidth = (l.stroke?.width ?? 1.6 * s) / s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  (ctx as unknown as { stroke: (p: unknown) => void }).stroke(new P(l.path));
  ctx.restore();
}

function drawLayer(ctx: Ctx2D, l: Layer, env: RenderEnv) {
  if (!l.visible || l.opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, l.opacity));
  if (l.rotation) {
    ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
    ctx.rotate((l.rotation * Math.PI) / 180);
    ctx.translate(-(l.x + l.w / 2), -(l.y + l.h / 2));
  }
  if (l.kind === "image") drawImage(ctx, l, env);
  else if (l.kind === "shape") {
    shadowOn(ctx, l.shadow);
    if (l.shape === "waves") drawWaves(ctx, l);
    else if (l.shape === "icon") drawIcon(ctx, l);
    else if (l.shape === "line") {
      ctx.strokeStyle = l.stroke?.color ?? (typeof l.fill === "string" ? l.fill : "#000");
      ctx.lineWidth = l.stroke?.width ?? 2;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y + l.h / 2);
      ctx.lineTo(l.x + l.w, l.y + l.h / 2);
      ctx.stroke();
    } else {
      if (l.shape === "ellipse") {
        ctx.beginPath();
        ctx.ellipse(l.x + l.w / 2, l.y + l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
      } else roundRect(ctx, l.x, l.y, l.w, l.h, l.radius);
      if (l.fill) {
        ctx.fillStyle = fillStyle(ctx, l.fill, l.x, l.y, l.w, l.h);
        ctx.fill();
      }
      if (l.stroke) {
        shadowOn(ctx, null);
        ctx.strokeStyle = l.stroke.color;
        ctx.lineWidth = l.stroke.width;
        ctx.stroke();
      }
    }
  } else if (l.kind === "text") {
    const { size, lines } = layoutText(ctx, l, env);
    ctx.font = env.font(l.font.family, l.font.weight, size, l.font.italic);
    ctx.fillStyle = l.color;
    ctx.textAlign = l.align;
    ctx.textBaseline = "alphabetic";
    ctx.letterSpacing = `${l.letterSpacing}px`;
    shadowOn(ctx, l.shadow);
    const ax = l.align === "center" ? l.x + l.w / 2 : l.align === "right" ? l.x + l.w : l.x;
    lines.forEach((line, i) => ctx.fillText(line, ax, l.y + size * 0.86 + i * size * l.lineHeight));
    ctx.letterSpacing = "0px";
  } else if (l.kind === "button") {
    shadowOn(ctx, l.shadow);
    roundRect(ctx, l.x, l.y, l.w, l.h, l.radius);
    ctx.fillStyle = fillStyle(ctx, l.fill, l.x, l.y, l.w, l.h);
    ctx.fill();
    shadowOn(ctx, null);
    if (l.stroke) {
      ctx.strokeStyle = l.stroke.color;
      ctx.lineWidth = l.stroke.width;
      ctx.stroke();
    }
    // Libellé trop long pour le bouton (texte modifié) : réduit jusqu'à 60 % plutôt que de déborder.
    const size = tailleDessinee(ctx, l, env);
    ctx.fillStyle = l.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(l.text, l.x + l.w / 2, l.y + l.h / 2 + size * 0.05);
  }
  ctx.restore();
}

/** Dessine le document entier, ou seulement les calques choisis (`only`). */
export function renderDoc(ctx: Ctx2D, doc: AdDocument, env: RenderEnv, only?: (l: Layer) => boolean) {
  if (!only) {
    ctx.fillStyle = doc.background;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }
  for (const l of doc.layers) if (!only || only(l)) drawLayer(ctx, l, env);
}
