"use client";
/**
 * Planches de marque de SINA (décision du propriétaire du 12 novembre 2026) : chaque identité se montre en situation,
 * dans SES couleurs et SES polices : la scène, le nom dessiné, l'idée, le nom, les signes, l'objet, le site sur
 * téléphone, des publications, le colis, la voix, ce qui reste à prouver.
 *
 * Mise en page reprise des planches faites à la main que le propriétaire a préférées (« les cartes ne sont pas toutes
 * droites […] beaucoup plus d'icônes, d'images […] les dégradés sont mieux faits ») : objets penchés, publications
 * décalées, tuiles translucides, fonds à lueurs, un dessin dans chaque partie.
 *
 * Tout est dessiné par les composants du Studio à partir de textes courts et de dessins déjà filtrés
 * (`brand-art.ts`) : aucun HTML ni script venu du modèle. React échappe chaque texte ; un dessin n'est redessiné
 * qu'avec les balises et les attributs de la liste ci-dessous ; la feuille de style est fixe (les couleurs y entrent
 * par des variables posées par React, jamais par du texte collé dans la feuille).
 */
import { createElement, useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { Button, cx, Portail } from "../ui";
import { useT } from "../i18n";
import { sontLesPublicationsDeLaMethode } from "@/lib/media/bande-publications";
import { insecables } from "@/lib/typographie";

type Face = { family: string; file: string; weight: number } | null;
type Shape = { d: string; tone: "main" | "accent"; paint: "fill" | "stroke"; width?: number; rule?: "nonzero" | "evenodd"; transform?: string; part?: "note" };
type Picto = { viewBox: [number, number, number]; shapes: Shape[] };
type ArtNode = { t: string; a: Record<string, string>; c?: ArtNode[] };
type Art = { box: [number, number, number, number]; nodes: ArtNode[] };
type Role = "dark" | "primary" | "secondary" | "accent" | "light";
type Drawn = {
  width: number; height: number; shapes: Shape[]; text: string;
  symbol?: { x: number; y: number; size: number; viewBox: [number, number, number]; shapes: Shape[] };
  cut?: { y: number; wave: string };
  arts?: { x: number; y: number; size: number; art: Art; transform?: string }[];
  core?: { width: number; height: number };
};
type Look = { backgrounds: string[]; text: string; surface: string; surfaceText: string; button: string; buttonText: string };
/** Image créée pour la planche : son adresse est fabriquée par le Studio à partir d'un identifiant (jamais une adresse libre). */
type Shot = { url: string; w: number; h: number };
type Shots = { logo?: Shot; hero?: Shot; object?: Shot; site?: Shot; posts?: (Shot | null)[]; mark?: Shot; markDark?: Shot; signs?: Shot };
type Board = {
  idea: { belief: string; confession: string; confessionSupport: number; enemy: string; proof: string; cost: string };
  nameCheck: "rien_trouve" | "non_verifie";
  domains?: { taken: string[]; free: string[]; unknown: string[]; at: number };
  descriptor?: string; hero?: Art;
  lines: string[];
  voice: { sliders: { left: string; right: string; value: number }[]; thisNotThat: { yes: string; no: string }[]; houseWords: string[]; bannedWords: string[]; is?: string[]; micro?: { where: string; text: string }[] };
  signs: { kind: string; kindLabel: string; title: string; text: string; symbol?: Picto; art?: Art; ground?: Role; sample?: string; hand?: boolean }[];
  object: { kind: string; label: string; front: string[]; back: string[]; art?: Art; note?: string };
  parcel?: { tape: string };
  site: { headline: string; text: string; button: string; menu: string[]; art?: Art; layout?: { opening?: string; title?: "bas" | "centre" | "haut"; menu?: "burger" | "onglets" | "centre"; button?: "pilule" | "rectangle" | "souligne"; corners?: "ronds" | "droits"; next?: "produits" | "phrase" | "points" | "bandeau" } };
  posts: { text: string; look: "fond" | "couleur" | "motif" | "citation"; art?: Art; ground?: Role; note?: string }[];
  toProve: string[];
  images?: Shots;
  /** La planche de marque par OpenAI (nouveaux projets) : l'image entière, montrée seule, et la case du domaine. */
  planche?: PlancheVue;
};
type PlancheVue = { url: string; download: string; w: number; h: number; domaine: string | null; statut: "disponible" | "a_verifier" | "adresse_a_choisir"; caseDuDomaine: string };
export type BoardCard = {
  key: "A" | "B" | "C" | "D"; name: string; nameWhy?: string; nameAnchor?: string; nameExpression?: string; slogan: string; promise: string; territory: string;
  ground: "blanc" | "degrade" | "sombre" | "uni"; gradient?: { from: string; to: string };
  palette: { dark: string; primary: string; secondary: string; accent: string; light: string }; paletteFamily: string; fontStyle: string;
  tone: { adjectives: string[]; avoid: string[] }; why: string; faces: { heading: Face; body: Face };
  board: Board; drawn: Drawn | null; look: Look;
};
export type StudyCard = { quotes: { text: string; url: string }[]; quoteCount: number; sources: number; competitors: string[]; mould: string; substitutes: string[]; notFound: string[] };
export type BoardSet = { round: number; issues: string[]; chosen: { key: string; mix: Record<string, string> } | null; list: BoardCard[]; final?: (BoardCard & { mixLabel?: string; finished?: boolean; finishIssues?: string[] }) | null; study?: StudyCard | null };

// ---------------------------------------------------------------- couleurs (calculs simples, côté écran)

const HEX = /^#[0-9a-fA-F]{6}$/;
const safeHex = (v: string, fallback = "#777777") => (HEX.test(v) ? v : fallback);
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(safeHex(hex).slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Le texte le plus lisible sur un fond, parmi les couleurs de la marque (ou un noir et un blanc presque purs). */
const inkOn = (bg: string, p: BoardCard["palette"]) => [p.dark, p.light, "#141414", "#FFFFFF"].reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a));
/** La couleur vive de la marque qui se voit sur ces fonds (pour un mot en couleur, une signature) ; sinon le texte. */
const popOn = (bgs: string[], p: BoardCard["palette"], ink: string, min = 1.9) => [p.accent, p.primary, p.secondary].find((c) => Math.min(...bgs.map((b) => contrast(c, b))) >= min) ?? ink;

// ---------------------------------------------------------------- dessins

const ART_TAGS = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polygon", "polyline", "defs", "linearGradient", "radialGradient", "stop", "clipPath", "filter", "feGaussianBlur"]);
const ART_ATTRS = new Set(["id", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "width", "height", "points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity", "fill-rule", "clip-rule", "transform", "clip-path", "filter", "gradientUnits", "gradientTransform", "spreadMethod", "fx", "fy", "offset", "stop-color", "stop-opacity", "stdDeviation"]);
const REF = /url\(#([A-Za-z][\w-]*)\)/g;
/** Redessine un dessin filtré : seulement les balises et attributs connus ; les identifiants prennent un préfixe propre à l'endroit. */
function artNodes(nodes: ArtNode[], prefix: string, path = ""): ReactNode[] {
  return nodes.filter((n) => ART_TAGS.has(n.t)).map((n, i) => {
    const props: Record<string, string> = { key: `${path}${i}` };
    for (const [k, v] of Object.entries(n.a ?? {})) {
      if (!ART_ATTRS.has(k) || typeof v !== "string") continue;
      props[k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())] = k === "id" ? prefix + v : v.replace(REF, (_m, id: string) => `url(#${prefix}${id})`);
    }
    return createElement(n.t, props, n.c?.length ? artNodes(n.c, prefix, `${path}${i}-`) : undefined);
  });
}
const cleanId = (id: string) => id.replace(/[^a-zA-Z0-9]/g, "");
function ArtView({ art, cover, className, style, label }: { art: Art; cover?: boolean; className?: string; style?: CSSProperties; label?: string }) {
  const id = cleanId(useId());
  return <svg viewBox={art.box.join(" ")} preserveAspectRatio={cover ? "xMidYMid slice" : "xMidYMid meet"} className={className} style={style} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-art>{artNodes(art.nodes, `a${id}-`)}</svg>;
}

/**
 * Vignette (dessin avec son fond) dans un cadre de proportions fixes : elle le remplit si ses proportions sont celles
 * du cadre, sinon elle y tient ENTIÈRE (règle du propriétaire : rien de coupé).
 */
function Vignette({ art, ratio, label }: { art: Art; ratio: number; label?: string }) {
  return <ArtView art={art} cover={Math.abs(art.box[2] / art.box[3] - ratio) / ratio < 0.06} label={label} />;
}

/** Image créée pour la planche : seulement une adresse interne du Studio. */
const shotOk = (i?: Shot | null): i is Shot => !!i && typeof i.url === "string" && i.url.startsWith("/api/");
function Photo({ shot, alt, className, style }: { shot: Shot; alt: string; className?: string; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={shot.url} alt={alt} width={shot.w} height={shot.h} loading="lazy" decoding="async" className={cx("bb-photo", className)} style={style} data-shot />;
}

const paint = (s: Shape, main: string, accent: string) => {
  const c = s.tone === "accent" ? accent : main;
  return s.paint === "stroke" ? { fill: "none", stroke: c, strokeWidth: s.width ?? 4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const } : { fill: c, fillRule: s.rule };
};

/** Le nom dessiné : les tracés composés par le Studio (gestes de lettrage compris) ; à défaut, le nom dans la police de titres. */
function Wordmark({ x, main, accent, className, style, start, compact }: { x: BoardCard; main: string; accent: string; className?: string; style?: CSSProperties; /** Calé à gauche de sa place (sinon centré). */ start?: boolean; /** En petit : sans les mots écrits à la main. */ compact?: boolean }) {
  const uid = cleanId(useId());
  const full = x.drawn;
  const w = full && compact && full.core ? { ...full, ...full.core, shapes: full.shapes.filter((s) => s.part !== "note") } : full;
  if (!w) return <span className={className} style={{ ...style, color: main, fontFamily: "var(--bb-head)", fontWeight: x.faces.heading?.weight ?? 700 }}>{x.name}</span>;
  const fills = w.shapes.filter((s) => s.paint === "fill"), strokes = w.shapes.filter((s) => s.paint === "stroke");
  const draw = (list: Shape[], m: string, a: string, k: string) => list.map((s, i) => <path key={k + i} d={s.d} transform={s.transform} {...paint(s, m, a)} />);
  return (
    <svg viewBox={`0 0 ${w.width} ${w.height}`} preserveAspectRatio={start ? "xMinYMid meet" : "xMidYMid meet"} className={className} style={style} role="img" aria-label={x.name} data-wordmark={x.key}>
      {w.symbol && <svg x={w.symbol.x} y={w.symbol.y} width={w.symbol.size} height={w.symbol.size} viewBox={`${w.symbol.viewBox[0]} ${w.symbol.viewBox[1]} ${w.symbol.viewBox[2]} ${w.symbol.viewBox[2]}`}>{w.symbol.shapes.map((s, i) => <path key={i} d={s.d} {...paint(s, main, accent)} />)}</svg>}
      {w.cut ? (
        <>
          <defs>
            <clipPath id={`${uid}h`}><rect x={0} y={0} width={w.width} height={w.cut.y} /></clipPath>
            <clipPath id={`${uid}b`}><rect x={0} y={w.cut.y} width={w.width} height={Math.max(0, w.height - w.cut.y)} /></clipPath>
          </defs>
          <g clipPath={`url(#${uid}h)`}>{draw(fills, main, accent, "h")}</g>
          <g clipPath={`url(#${uid}b)`}>{draw(fills, accent, accent, "b")}</g>
          <path d={w.cut.wave} fill="none" stroke={main} strokeWidth={3} strokeLinecap="round" />
        </>
      ) : draw(fills, main, accent, "f")}
      {(w.arts ?? []).map((a, i) => <g key={i} transform={a.transform}><svg x={a.x} y={a.y} width={a.size} height={a.size} viewBox={a.art.box.join(" ")} color={main}>{artNodes(a.art.nodes, `w${uid}${i}-`)}</svg></g>)}
      {draw(strokes, main, accent, "s")}
    </svg>
  );
}

function PictoView({ p, main, accent, className, style }: { p: Picto; main: string; accent: string; className?: string; style?: CSSProperties }) {
  return <svg viewBox={`${p.viewBox[0]} ${p.viewBox[1]} ${p.viewBox[2]} ${p.viewBox[2]}`} className={className} style={style} aria-hidden>{p.shapes.map((s, i) => <path key={i} d={s.d} {...paint(s, main, accent)} />)}</svg>;
}

/** Scène de secours (identité sans dessin : anciennes planches, dessin refusé) : un astre, des vagues, le signe de la marque. */
function FallbackScene({ x, picto, className }: { x: BoardCard; picto?: Picto; className?: string }) {
  const id = cleanId(useId()), p = x.palette, dark = x.ground === "sombre";
  const sky = dark ? p.dark : p.secondary, ink = inkOn(sky, p);
  return (
    <svg viewBox="0 0 320 250" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden data-art="secours">
      <defs>
        <radialGradient id={`${id}g`} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor={p.accent} stopOpacity=".7" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky} /><stop offset="1" stopColor={p.primary} /></linearGradient>
      </defs>
      <rect width="320" height="250" fill={`url(#${id}s)`} />
      <circle cx="244" cy="62" r="78" fill={`url(#${id}g)`} />
      <circle cx="244" cy="62" r="30" fill={p.accent} />
      <path d="M0 168 Q40 150 80 168 T160 168 T240 168 T320 168 V250 H0Z" fill={p.primary} fillOpacity=".75" />
      <path d="M0 196 Q40 180 80 196 T160 196 T240 196 T320 196 V250 H0Z" fill={dark ? p.secondary : p.dark} fillOpacity=".55" />
      {picto && [[58, 96, 74, -12], [150, 138, 52, 10]].map(([cx, cy, s, r], i) => (
        <svg key={i} x={cx - s / 2} y={cy - s / 2} width={s} height={s} viewBox={`${picto.viewBox[0]} ${picto.viewBox[1]} ${picto.viewBox[2]} ${picto.viewBox[2]}`}><g transform={`rotate(${r} ${picto.viewBox[0] + picto.viewBox[2] / 2} ${picto.viewBox[1] + picto.viewBox[2] / 2})`}>{picto.shapes.map((sh, j) => <path key={j} d={sh.d} {...paint(sh, ink, p.accent)} />)}</g></svg>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- feuille de style fixe de la planche

const BOARD_CSS = `
.bb{position:relative;overflow:hidden;isolation:isolate;color:var(--bb-ink);font-family:var(--bb-body);padding:1.15rem 1rem 1.5rem;background:var(--bb-bg1)}
@container (min-width:42rem){.bb{padding:1.7rem 1.7rem 2rem}}
.bb-g-sombre{background:radial-gradient(95% 34rem at 100% 0%,color-mix(in srgb,var(--bb-secondary) 78%,transparent),transparent 64%),radial-gradient(85% 30rem at 0% 100%,color-mix(in srgb,var(--bb-accent) 22%,transparent),transparent 60%),radial-gradient(60% 26rem at 0% 36%,color-mix(in srgb,var(--bb-primary) 9%,transparent),transparent 66%),linear-gradient(180deg,var(--bb-bg1),color-mix(in srgb,var(--bb-bg1) 76%,#000))}
.bb-g-degrade{background:radial-gradient(75% 26rem at 96% 0%,color-mix(in srgb,#fff 46%,transparent),transparent 62%),radial-gradient(60% 22rem at 0% 52%,color-mix(in srgb,#fff 16%,transparent),transparent 66%),linear-gradient(165deg,var(--bb-bg1) 0%,color-mix(in oklab,var(--bb-bg1) 50%,var(--bb-bg2)) 46%,var(--bb-bg2) 100%)}
.bb-g-blanc{background:radial-gradient(85% 26rem at 100% 0%,color-mix(in srgb,var(--bb-primary) 17%,transparent),transparent 62%),radial-gradient(75% 24rem at 0% 100%,color-mix(in srgb,var(--bb-accent) 15%,transparent),transparent 64%),radial-gradient(55% 20rem at 0% 30%,color-mix(in srgb,var(--bb-secondary) 12%,transparent),transparent 66%),var(--bb-bg1)}
.bb-g-uni{background:radial-gradient(85% 26rem at 100% 0%,color-mix(in srgb,var(--bb-primary) 24%,transparent),transparent 62%),radial-gradient(75% 24rem at 0% 100%,color-mix(in srgb,var(--bb-accent) 22%,transparent),transparent 64%),var(--bb-bg1)}
.bb[data-ink="clair"]{--bb-tile:rgba(255,255,255,.085);--bb-edge:rgba(255,255,255,.12);--bb-soft:rgba(255,255,255,.2)}
.bb[data-ink="fonce"]{--bb-tile:rgba(255,255,255,.64);--bb-edge:rgba(255,255,255,.55);--bb-soft:rgba(0,0,0,.14)}
.bb-g-blanc[data-ink="fonce"]{--bb-tile:color-mix(in srgb,var(--bb-primary) 7%,#fff);--bb-edge:color-mix(in srgb,var(--bb-primary) 18%,transparent)}
.bb-route{font-size:.7rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.8}
.bb-h{font-size:.7rem;font-weight:700;letter-spacing:.13em;text-transform:uppercase;opacity:.78;margin:1.9rem 0 .7rem}
.bb-head{display:grid;gap:1.1rem;align-items:center;margin-top:.9rem}
@container (min-width:42rem){.bb-head{grid-template-columns:1.1fr .9fr}}
.bb-name{display:block;width:100%;max-width:30rem;max-height:13rem}
.bb-photo.bb-mark{display:block;width:auto;max-width:min(100%,24rem);max-height:9.5rem;height:auto;object-fit:contain;object-position:left center}
.bb-signs-shot{margin:0 0 .8rem;border-radius:1.1rem;overflow:hidden;aspect-ratio:1/1;max-width:34rem;box-shadow:0 18px 40px -22px rgba(0,0,0,.45)}
.bb-photo.bb-seen-mark{width:auto;height:auto;max-width:82%;max-height:70%;object-fit:contain}
.bb-genre{margin-top:.8rem;font-size:.72rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;opacity:.82}
.bb-sign{margin-top:.7rem;font-family:var(--bb-head);font-size:clamp(1.35rem,1.05rem + 2.2cqi,2.1rem);line-height:1.1;text-wrap:balance;color:var(--bb-pop)}
.bb-promise{margin-top:.5rem;font-size:.88rem;line-height:1.45;opacity:.92;max-width:34rem}
.bb-scene{border-radius:20px;overflow:hidden;aspect-ratio:32/25;box-shadow:0 30px 50px -30px rgba(0,0,0,.75);transform:rotate(1.2deg)}
.bb-scene>svg{display:block;width:100%;height:100%}
.bb-photo{display:block;width:100%;height:100%;object-fit:cover}
.bb-scene[data-scene="image"]{aspect-ratio:3/2}
.bb-shot{width:min(100%,19rem);aspect-ratio:1;border-radius:18px;overflow:hidden;box-shadow:0 24px 36px -22px rgba(0,0,0,.65);transform:rotate(-2deg)}
.bb-logo{width:min(82%,9.6rem);aspect-ratio:1;border-radius:20px;overflow:hidden;box-shadow:0 16px 24px -16px rgba(0,0,0,.6);transform:rotate(4deg);background:#fff}
.bb-logo .bb-photo{object-fit:contain}
.bb-phone[data-screen="image"]{aspect-ratio:2/3;border-radius:26px 26px 0 0;border-bottom:0}
.bb-phone[data-screen="image"] .bb-photo{object-position:top}
.bb-post[data-post="image"]{padding:0;aspect-ratio:2/3}
.bb-posts[data-shots]{display:flex;overflow-x:auto;gap:.8rem;padding:.6rem .3rem 1rem;scroll-snap-type:x mandatory;max-width:none;-webkit-overflow-scrolling:touch}
.bb-posts[data-shots]>.bb-post{flex:0 0 58%;scroll-snap-align:center}
@container (min-width:42rem){.bb-posts[data-shots]{display:grid;overflow:visible;max-width:46rem}.bb-posts[data-shots]>.bb-post{flex:none}}
.bb-posts[data-methode]{display:flex;align-items:flex-start;gap:.6rem;max-width:46rem;padding:.6rem .2rem 1rem}
.bb-posts[data-methode]>.bb-post{flex:var(--bb-r) 1 0;min-width:0;padding:0;transform:none;border-radius:6px}
.bb-3{display:grid;gap:.6rem}
@container (min-width:42rem){.bb-3{grid-template-columns:repeat(3,1fr)}.bb-2{grid-template-columns:1fr 1fr}}
.bb-2{display:grid;gap:.6rem}
.bb-tile{border-radius:16px;padding:.85rem .95rem;min-width:0;background:var(--bb-tile);box-shadow:inset 0 0 0 1px var(--bb-edge)}
.bb-tile small{display:block;font-size:.66rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.72;margin-bottom:.3rem}
.bb-tile p{font-size:.95rem;line-height:1.4}
.bb-tile .bb-note{display:block;margin-top:.4rem;font-size:.76rem;opacity:.8;line-height:1.35}
.bb-signs{display:grid;gap:.6rem;grid-template-columns:repeat(2,1fr)}
@container (min-width:42rem){.bb-signs{grid-template-columns:repeat(4,1fr)}}
.bb-signcard{border-radius:16px;padding:.7rem;min-width:0;display:grid;gap:.55rem;align-content:start;background:var(--bb-tile);box-shadow:inset 0 0 0 1px var(--bb-edge)}
.bb-signs>.bb-signcard:last-child:nth-child(odd){grid-column:1/-1;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:center}
@container (min-width:42rem){.bb-signs>.bb-signcard:last-child:nth-child(odd){grid-column:auto;grid-template-columns:none;align-items:normal}.bb-signs:has(>.bb-signcard:nth-child(5):last-child){grid-template-columns:repeat(5,1fr)}}
.bb-signcard:nth-child(odd) .bb-seen{transform:rotate(-1.4deg)}
.bb-signs>.bb-signcard.bb-signcard-words{grid-column:1/-1!important;grid-template-columns:none!important;align-items:normal!important}
.bb-signs>.bb-signcard.bb-signcard-wide{grid-column:1/-1;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:center}
@container (min-width:42rem){.bb-signs>.bb-signcard.bb-signcard-wide{grid-column:auto;grid-template-columns:none;align-items:normal}}
.bb-signcard:nth-child(even) .bb-seen{transform:rotate(1.2deg)}
.bb-seen{height:7rem;border-radius:12px;display:grid;place-items:center;overflow:hidden;position:relative;box-shadow:0 12px 18px -14px rgba(0,0,0,.55)}
.bb-seen>svg{width:100%;height:100%;display:block}
.bb-signcard p{font-size:.8rem;line-height:1.35}
.bb-live{display:grid;gap:1.5rem .9rem;grid-template-columns:1fr 1fr;align-items:end}
@container (min-width:42rem){.bb-live{grid-template-columns:repeat(4,1fr);align-items:center}}
.bb-live figure{margin:0;display:grid;gap:.6rem;justify-items:center;min-width:0}
.bb-live figcaption{font-size:.72rem;opacity:.8;text-align:center;line-height:1.3}
.bb-wide{grid-column:1/-1}
.bb-obj{position:relative;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 30px -18px rgba(0,0,0,.6);transform:rotate(-3deg)}
.bb-obj.bb-back{transform:rotate(2.5deg)}
.bb-obj .bb-field{flex:1;min-height:0;position:relative;display:grid;align-content:center;gap:.3rem;padding:.55rem .6rem;overflow:hidden}
.bb-obj .bb-field>svg[data-art]{position:absolute;inset:0;width:100%;height:100%}
.bb-obj.bb-back .bb-field{align-content:start;padding-top:.75rem}
.bb-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.bb-clamp:first-child{-webkit-line-clamp:5}
.bb-obj .bb-band{padding:.35rem .55rem .45rem;display:grid;gap:.2rem;font-size:.6rem;line-height:1.2;min-height:0}
.bb-phone{width:min(100%,13.2rem);aspect-ratio:9/18.5;border-radius:26px;border:6px solid #0B0D18;overflow:hidden;position:relative;box-shadow:0 22px 34px -20px rgba(0,0,0,.62);display:flex;flex-direction:column;transform:rotate(1.5deg);background:var(--bb-bg1)}
.bb-phone.bb-alt{transform:rotate(-1.8deg)}
.bb-live figure[data-phone]{grid-column:1/-1}
.bb-live .bb-stack{grid-column:1/-1;grid-template-columns:1fr 1fr;align-items:end}
@container (min-width:42rem){.bb-live figure[data-phone]{grid-column:span 2;grid-row:span 2}.bb-live .bb-stack{grid-column:span 2}}
.bb-mock{width:min(100%,24rem);border-radius:18px;overflow:hidden;box-shadow:0 22px 40px -24px rgba(0,0,0,.55)}
.bb-mock .bb-photo{display:block;width:100%;height:auto;object-fit:contain}
.bb-phone .bb-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.7rem .7rem 0}
.bb-phone .bb-big{font-family:var(--bb-head);font-size:1.3rem;line-height:1.02;text-wrap:balance}
.bb-phone .bb-txt{font-size:.66rem;line-height:1.35;opacity:.92}
.bb-phone .bb-pic+.bb-btn{margin-top:auto;padding-top:.5rem}
.bb-phone .bb-pic{margin-bottom:.55rem}
.bb-phone .bb-pic{margin:.5rem .6rem 0;border-radius:12px;overflow:hidden;flex:0 1 auto;aspect-ratio:20/13;min-height:2.6rem}
.bb-phone .bb-pic>svg{display:block;width:100%;height:100%}
.bb-btn{flex:none;margin:auto .7rem .75rem;font-weight:600;font-size:.68rem;line-height:1.2;padding:.5rem .7rem;border-radius:999px;text-align:center;background:var(--bb-btn);color:var(--bb-btn-ink)}
.bb-posts{display:grid;grid-template-columns:repeat(3,1fr);gap:.55rem;width:100%;max-width:38rem;padding:.4rem .2rem}
.bb-post{aspect-ratio:4/5;border-radius:10px;position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:.3rem;padding:.6rem;box-shadow:0 16px 26px -18px rgba(0,0,0,.62);min-width:0}
.bb-post:nth-child(1){transform:rotate(-2.4deg) translateY(.3rem)}
.bb-post:nth-child(2){transform:rotate(1.6deg) translateY(-.35rem)}
.bb-post:nth-child(3){transform:rotate(-1deg) translateY(.2rem)}
.bb-post>svg[data-art]{flex:1 1 0;min-height:0;width:100%;margin:-.2rem 0 0}
.bb-post p{position:relative;flex:none;font-family:var(--bb-head);line-height:1.04;overflow-wrap:break-word;text-wrap:balance}
.bb-post .bb-hand{flex:none;align-self:flex-start}
.bb-stack{display:grid;gap:1.4rem;justify-items:center;align-content:center;align-self:center;min-width:0;width:100%}
.bb-stack figure{width:100%}
.bb-sticker{width:min(78%,8.4rem);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;padding:17%;transform:rotate(8deg);box-shadow:0 14px 22px -14px rgba(0,0,0,.6);outline:1.5px dashed currentColor;outline-offset:-7px}
.bb-parcel{width:min(100%,15rem);aspect-ratio:4/3;position:relative;border-radius:6px;background:linear-gradient(160deg,#E2C49C,#CDA878);box-shadow:0 22px 30px -20px rgba(0,0,0,.6);overflow:hidden;transform:rotate(-2deg)}
.bb-parcel::before{content:"";position:absolute;inset:0 auto 0 50%;width:1px;background:rgba(0,0,0,.18)}
.bb-tape{position:absolute;left:-6%;right:-6%;top:36%;height:25%;display:flex;align-items:center;white-space:nowrap;overflow:hidden;font-family:var(--bb-head);font-size:.74rem;transform:rotate(-4deg);box-shadow:0 2px 5px rgba(0,0,0,.22)}
.bb-label{position:absolute;right:7%;bottom:8%;background:#fff;color:#111;font-size:.5rem;line-height:1.25;padding:.3rem .4rem;border-radius:3px;width:40%}
.bb-is{font-family:var(--bb-head);font-size:1.15rem;line-height:1.25}
.bb-micro{list-style:none;margin:0;padding:0;display:grid;gap:.55rem}
.bb-micro li{font-size:.9rem;line-height:1.35}
.bb-lines{display:flex;flex-wrap:wrap;gap:.5rem .6rem;margin-top:.7rem}
.bb-line{font-family:var(--bb-head);font-size:1rem;line-height:1.15;padding:.5rem .8rem;border-radius:12px;background:var(--bb-tile);box-shadow:inset 0 0 0 1px var(--bb-edge)}
.bb-line:nth-child(odd){transform:rotate(-1.2deg)}
.bb-line:nth-child(even){transform:rotate(1deg)}
.bb-slider{display:grid;grid-template-columns:1fr 4.6rem 1fr;gap:.5rem;align-items:center;font-size:.74rem}
.bb-slider>span:last-child{text-align:right}
.bb-slider i{display:block;height:6px;border-radius:3px;position:relative;background:var(--bb-soft)}
.bb-slider i::after{content:"";position:absolute;top:50%;left:var(--p);width:14px;height:14px;border-radius:50%;transform:translate(-50%,-50%);background:var(--bb-pop)}
.bb-hand{font-family:"SINA Caveat",cursive;font-weight:700;line-height:1;display:inline-block;transform:rotate(-3deg)}
.bb-sample{padding:.5rem .6rem;font-family:var(--bb-head);font-size:1.05rem;line-height:1.02;text-wrap:balance;width:100%}
.bb-sample.bb-hand{font-family:"SINA Caveat",cursive;font-size:1.55rem;text-align:center}
.bb-post .bb-hand{position:relative;font-size:clamp(.85rem,3.6cqi,1.35rem);margin-top:.25rem}
.bb-obj .bb-field .bb-hand{position:absolute;left:.5rem;bottom:.3rem;font-size:1.05rem}
.bb-prove{margin-top:1.6rem;font-size:.84rem;line-height:1.45}
.bb-prove ul{margin:.4rem 0 0;padding-left:1.1em;list-style:disc}
.bb-prove li+li{margin-top:.3em}
.ic-grid{display:grid;gap:1.1rem;grid-template-columns:1fr;align-items:start}
@container (min-width:60rem){.ic-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container (min-width:40rem) and (max-width:59.99rem){.ic-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ic{position:relative;min-width:0;border-radius:28px;padding:12px 12px 16px;color:var(--bb-ink);font-family:var(--bb-body);background:var(--bb-bg1);box-shadow:0 1px 0 rgba(0,0,0,.04),0 24px 60px -30px rgba(20,24,22,.45)}
.ic.bb-g-degrade{background:linear-gradient(165deg,var(--bb-bg1),var(--bb-bg2))}
.ic.bb-g-sombre{background:linear-gradient(180deg,var(--bb-bg1),color-mix(in srgb,var(--bb-bg1) 80%,#000))}
.ic-top{display:flex;align-items:center;gap:8px;padding:4px 4px 10px}
.ic-k{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--bb-tile);box-shadow:inset 0 0 0 1px var(--bb-edge)}
.ic-hero{position:relative;margin:0;border-radius:20px;overflow:hidden;aspect-ratio:3/2;background:var(--bb-tile)}
.ic-hero .bb-photo{display:block;width:100%;height:100%;object-fit:cover}
.ic-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 38%,rgba(8,10,9,.74) 100%);pointer-events:none}
.ic-hero figcaption{position:absolute;left:18px;right:18px;bottom:14px;z-index:1;color:#fff}
.ic-name{font-family:var(--bb-head);font-size:clamp(2rem,1.4rem + 3cqi,2.9rem);line-height:.95;letter-spacing:-.01em;text-wrap:balance}
.ic-slogan{margin-top:6px;font-size:.92rem;line-height:1.3;opacity:.94;text-wrap:balance}
.ic-plain{padding:10px 4px 2px}
.ic-plain .ic-slogan{opacity:.85}
.ic-bento{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto minmax(5.6rem,auto);gap:8px;margin-top:8px}
.ic-bento-short{grid-template-rows:auto}
.ic-bento-short .ic-pal{aspect-ratio:4/3}
.ic-tile{border-radius:16px;overflow:hidden;min-width:0;background:var(--bb-tile);box-shadow:inset 0 0 0 1px var(--bb-edge)}
.ic-logo{position:relative;background:#fff;aspect-ratio:4/3}
.ic-logo .bb-photo{position:absolute;inset:8%;width:84%;height:84%;object-fit:contain}
.ic-logo svg{position:absolute;inset:12%;width:76%;height:76%}
.ic-phone{position:relative;grid-row:span 2;background:color-mix(in srgb,var(--bb-ink) 6%,#fff)}
.ic-phone .bb-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top}
.ic-pal{display:flex;flex-direction:column;justify-content:space-between;padding:10px}
.ic-sw{display:flex;gap:5px}.ic-sw i{flex:1;height:30px;border-radius:9px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}
.ic-cap{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;font-weight:600;opacity:.7}
.ic-idea{margin:18px 6px 4px;font-family:var(--bb-head);font-size:1.32rem;line-height:1.22;text-wrap:pretty}
.ic-dl{display:grid;gap:0;margin:10px 6px 0}
.ic-dl>div{display:flex;gap:12px;align-items:baseline;padding:9px 0;border-top:1px solid var(--bb-edge)}
.ic-dl dt{flex:none;width:6.6rem;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;font-weight:600;opacity:.65}
.ic-dl dd{margin:0;min-width:0;font-size:.88rem;line-height:1.4;overflow-wrap:anywhere}
.ic-later{margin:12px 6px 0;font-size:.8rem;line-height:1.4;opacity:.75}
.ic-foot{display:flex;flex-wrap:wrap;gap:8px;margin:14px 4px 0}
.ic-go{flex:1 1 9rem;min-height:44px;border:0;border-radius:999px;padding:0 18px;font-weight:600;font-size:.92rem;cursor:pointer;background:var(--bb-btn);color:var(--bb-btn-ink);box-shadow:0 8px 18px -12px rgba(0,0,0,.6)}
.ic-go:disabled{opacity:.55;cursor:default}
.ic-more{flex:0 0 auto;min-width:0}
.ic-more[open]{flex:1 1 100%}
.ic-more>summary{list-style:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;font-weight:600;font-size:.92rem;cursor:pointer;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bb-ink) 28%,transparent)}
.ic-more>summary::-webkit-details-marker{display:none}
.ic-more[open]>summary{margin-bottom:12px}
.ic-more>article{color:initial}
@media (prefers-reduced-motion:no-preference){.bb-obj,.bb-phone,.bb-post,.bb-parcel,.bb-sticker,.bb-shot,.bb-logo{transition:transform .25s ease}.bb-obj:hover,.bb-phone:hover,.bb-post:hover,.bb-parcel:hover,.bb-sticker:hover,.bb-shot:hover,.bb-logo:hover{transform:rotate(0) translateY(-2px)}}
`;

// ---------------------------------------------------------------- objets

/** Silhouettes des objets : formes simples du Studio, une par famille d'objet. */
const OBJECT_SHAPE: Record<string, { ratio: string; radius: string; width: string; top?: "zip" | "lid" | "cap" | "hole" | "posts"; wheels?: boolean }> = {
  sachet: { ratio: "5 / 7", radius: "12px 12px 18px 18px", width: "10.2rem", top: "zip" },
  pot: { ratio: "4 / 5", radius: "14px", width: "9.6rem", top: "lid" }, boite: { ratio: "1 / 1", radius: "8px", width: "9.6rem", top: "lid" },
  flacon: { ratio: "3 / 6", radius: "16px", width: "6.6rem", top: "cap" }, bouteille: { ratio: "3 / 7", radius: "18px", width: "6rem", top: "cap" }, tube: { ratio: "2 / 6", radius: "10px 10px 22px 22px", width: "4.8rem", top: "cap" },
  etiquette: { ratio: "3 / 4", radius: "8px", width: "8.6rem", top: "hole" }, sac: { ratio: "4 / 5", radius: "6px", width: "9.6rem", top: "posts" },
  carte: { ratio: "85 / 55", radius: "8px", width: "11.5rem" }, enseigne: { ratio: "16 / 7", radius: "6px", width: "12.5rem", top: "posts" },
  vehicule: { ratio: "16 / 9", radius: "14px 26px 8px 8px", width: "12.5rem", wheels: true }, tablier: { ratio: "4 / 5", radius: "10px 10px 26px 26px", width: "9rem", top: "posts" },
};

const sameText = (a: string, b: string) => a.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === b.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

/** Une face de l'objet. Devant : le dessin, le nom dessiné, ce qui est écrit ; dos : le mode d'emploi, la phrase. */
function ObjectFace({ x, back, pop }: { x: BoardCard; back?: boolean; pop: string }) {
  const b = x.board, p = x.palette, s = OBJECT_SHAPE[b.object.kind] ?? OBJECT_SHAPE.sachet;
  const dark = x.ground === "sombre";
  // Devant, le nom est déjà dessiné : une ligne qui le répète n'est pas écrite une seconde fois.
  const lines = back ? b.object.back : b.object.front.filter((l) => !sameText(l, x.name));
  const body = back ? (dark ? p.dark : p.light) : dark ? p.dark : p.light, ink = inkOn(body, p);
  // La bande du bas : la nuit sur un fond sombre, la première couleur du dégradé, sinon la couleur de marque.
  const band = back || dark ? body : x.ground === "degrade" ? safeHex(x.look.backgrounds[0], p.primary) : p.primary, bandInk = inkOn(band, p);
  const edge = dark ? "0 0 0 1.5px rgba(255,255,255,.24)" : `0 0 0 2px ${p.dark}`;
  const art = !back ? b.object.art : undefined;
  return (
    <div className="relative shrink-0" style={{ width: `min(100%, ${s.width})` }} data-object-face={back ? "dos" : "devant"}>
      {s.top === "cap" && <span className="mx-auto block h-3 w-2/5 rounded-t" style={{ background: p.dark }} aria-hidden />}
      {s.top === "posts" && <span className="mx-auto flex w-3/5 justify-between" aria-hidden><i className="block h-3 w-1 rounded-t" style={{ background: x.look.text, opacity: 0.5 }} /><i className="block h-3 w-1 rounded-t" style={{ background: x.look.text, opacity: 0.5 }} /></span>}
      <div className={cx("bb-obj", back && "bb-back")} style={{ aspectRatio: s.ratio, borderRadius: s.radius, background: body, color: ink, boxShadow: `${edge}, 0 20px 30px -18px rgba(0,0,0,.6)` }}>
        {s.top === "zip" && <span className="block shrink-0" style={{ height: "8%", background: `repeating-linear-gradient(90deg, ${ink}33 0 3px, transparent 3px 7px)` }} aria-hidden />}
        {s.top === "lid" && <span className="block h-3 shrink-0" style={{ background: p.dark, opacity: 0.85 }} aria-hidden />}
        {s.top === "hole" && <span className="mx-auto mt-1.5 block h-2 w-2 shrink-0 rounded-full" style={{ background: x.look.backgrounds[0] }} aria-hidden />}
        <div className="bb-field" style={art ? { flex: "none", aspectRatio: "19 / 13" } : undefined}>
          {art && <Vignette art={art} ratio={19 / 13} />}
          {!back && b.object.note && <span className="bb-hand" style={{ color: [p.primary, p.accent].find((c) => contrast(c, body) >= 2.6) ?? ink }}>{b.object.note}</span>}
          {/* Le dos : une phrase de la marque, puis trois lignes au plus ; un texte long rétrécit, il ne déborde jamais. */}
          {back ? lines.slice(0, 4).map((l, i) => <p key={i} className={cx("bb-clamp", i === 0 ? "leading-[1.06]" : "text-[8.5px] leading-snug")} style={i === 0 ? { fontFamily: "var(--bb-head)", fontWeight: x.faces.heading?.weight ?? 700, fontSize: l.length <= 28 ? "15px" : l.length <= 52 ? "12.5px" : "10.5px" } : { opacity: 0.9 }}>{l}</p>)
            : !art && lines.slice(0, 2).map((l, i) => <p key={i} className={i === 0 ? "text-[17px] leading-[1.02]" : "text-[10px] leading-snug"} style={i === 0 ? { fontFamily: "var(--bb-head)", fontWeight: x.faces.heading?.weight ?? 700 } : undefined}>{l}</p>)}
        </div>
        {!back && (
          <div className="bb-band" style={{ flex: art ? 1 : "none", alignContent: "center", background: band, color: bandInk, boxShadow: dark ? "inset 0 1px 0 rgba(255,255,255,.2)" : `inset 0 2px 0 ${p.dark}` }}>
            <Wordmark x={x} main={bandInk} accent={[pop, p.accent, p.primary].find((c) => contrast(c, band) >= 1.9) ?? bandInk} start compact className="block w-full" style={{ fontSize: ".9rem", lineHeight: 1, maxHeight: "2.5rem" }} />
            {(art ? lines : lines.slice(2)).slice(0, 2).map((l, i) => <span key={i}>{l}</span>)}
          </div>
        )}
      </div>
      {s.wheels && <span className="-mt-2 flex justify-around px-4" aria-hidden><i className="block h-4 w-4 rounded-full" style={{ background: p.dark }} /><i className="block h-4 w-4 rounded-full" style={{ background: p.dark }} /></span>}
    </div>
  );
}

/**
 * Fond d'un signe ou d'une publication : la couleur demandée dans la palette, sinon une couleur par rang. Pour les
 * publications (`unique`), jamais deux fois le même fond : trois publications, trois couleurs.
 */
function grounds(count: number, asked: (Role | undefined)[], p: BoardCard["palette"], order: Role[], unique = false): string[] {
  const used = new Set<string>();
  return Array.from({ length: count }, (_u, i) => {
    const free = (r: Role) => !used.has(p[r]);
    const role = asked[i] && (!unique || free(asked[i]!)) ? asked[i]! : order.find(free) ?? order[i % order.length];
    used.add(p[role]);
    return safeHex(p[role]);
  });
}

function Planche({ x, label, chosen, faded, canChoose, busy, onChoose }: { x: BoardCard; label?: string; chosen?: boolean; faded?: boolean; canChoose: boolean; busy: boolean; onChoose: (key: string) => void }) {
  const t = useT();
  const b = x.board, k = x.look, p = x.palette;
  const head = x.faces.heading ? `"SINA ${x.faces.heading.family}", serif` : "serif", body = x.faces.body ? `"SINA ${x.faces.body.family}", sans-serif` : "sans-serif";
  const bgs = k.backgrounds.map((c) => safeHex(c, "#FFFFFF")), ink = safeHex(k.text, "#141414"), light = lum(ink) > 0.5;
  // Couleur vive des gestes du nom (grand, décoratif) ; une phrase entière en couleur demande un contraste plus fort.
  const pop = popOn(bgs, p, ink), popText = popOn(bgs, p, ink, 3);
  const vars = {
    "--bb-bg1": bgs[0], "--bb-bg2": bgs[1] ?? bgs[0], "--bb-ink": ink, "--bb-pop": popText, "--bb-primary": safeHex(p.primary), "--bb-secondary": safeHex(p.secondary), "--bb-accent": safeHex(p.accent),
    "--bb-btn": safeHex(k.button), "--bb-btn-ink": safeHex(k.buttonText, "#FFFFFF"), "--bb-head": head, "--bb-body": body,
  } as CSSProperties;
  const headWeight = x.faces.heading?.weight ?? 700;
  const groundLabel = { blanc: t("fond blanc", "white background"), degrade: t("fond en dégradé", "gradient background"), sombre: t("fond sombre", "dark background"), uni: t("fond clair coloré", "tinted light background") }[x.ground];
  const firstPicto = b.signs.find((s) => s.symbol)?.symbol;
  const signBg = grounds(b.signs.length, b.signs.map((s) => s.ground), p, x.ground === "sombre" ? ["primary", "accent", "secondary", "light", "dark"] : ["dark", "accent", "secondary", "primary", "light"]);
  const postBg = grounds(3, b.posts.map((q) => q.ground), p, ["dark", "accent", "primary", "secondary", "light"], true);
  const stickerBg = safeHex(p.accent), stickerInk = inkOn(stickerBg, p);
  const tape = b.parcel?.tape ?? x.slogan, tapeBg = safeHex(p.primary), tapeInk = inkOn(tapeBg, p);
  const support = b.idea.confessionSupport;
  const shots: Shots = b.images ?? {};
  const hasPosts = !!shots.posts?.some((q) => shotOk(q));
  // Les trois publications faites par la méthode des publications (formats exacts 1:1, 4:5, 9:16, dans l'ordre).
  const methode = b.posts.length === 3 && !!shots.posts?.every((q) => shotOk(q)) && sontLesPublicationsDeLaMethode(shots.posts ?? []);
  // La marque finie (identité choisie) a son objet, ses signes en photo ou ses publications ; une planche proposée, pas encore.
  const finished = !!chosen && (hasPosts || shotOk(shots.object) || shotOk(shots.signs));
  return (
    <article className={cx("overflow-hidden rounded-2xl border", chosen ? "border-ink ring-2 ring-ink" : "border-line", faded && "opacity-60")} data-brand-board={x.key}>
      <div className={cx("bb", `bb-g-${x.ground}`)} data-ink={light ? "clair" : "fonce"} style={vars}>
        <p className="bb-route">{label ?? `${t("Identité", "Identity")} ${x.key}`} · {x.territory}</p>
        <div className="bb-head">
          <div>
            {/* Le logo créé par OpenAI et gardé est LA marque de la planche ; le nom dessiné par le Studio n'est qu'un secours. */}
            {shotOk(light ? shots.markDark : shots.mark) ? <Photo shot={(light ? shots.markDark : shots.mark)!} alt={x.name} className="bb-mark" /> : <Wordmark x={x} main={ink} accent={pop} start className="bb-name text-5xl" style={{ lineHeight: 1 }} />}
            {b.descriptor && <p className="bb-genre" data-descriptor>{b.descriptor}</p>}
            <p className="bb-sign" style={{ fontWeight: headWeight }} data-signature>{x.slogan}</p>
            <p className="bb-promise">{x.promise}</p>
          </div>
          {/* La grande scène est une vraie image créée et relue ; refusée, elle n'est pas remplacée par un dessin. */}
          {shotOk(shots.hero) && <div className="bb-scene" data-scene="image"><Photo shot={shots.hero} alt={t("La scène de la marque", "The brand's scene")} /></div>}
        </div>

        <h4 className="bb-h">{t("L'idée", "The idea")}</h4>
        <div className="bb-3">
          <div className="bb-tile" data-confession={support > 0 ? "appuye" : "hypothese"}>
            <small>{t("Ce que ton client pense sans le dire", "What your customer thinks quietly")}</small>
            <p>«&nbsp;{b.idea.confession}&nbsp;»</p>
            <span className="bb-note">{support > 0 ? t(`Appuyé par ${support} parole${support > 1 ? "s" : ""} réelle${support > 1 ? "s" : ""} de clients.`, `Backed by ${support} real customer quote(s).`) : t("Hypothèse : pas encore de parole réelle pour l'appuyer.", "Hypothesis: no real quote backs it yet.")}</span>
          </div>
          <div className="bb-tile"><small>{t("Ce que croit la marque", "What the brand believes")}</small><p>{b.idea.belief}</p></div>
          <div className="bb-tile"><small>{t("Elle se bat contre", "It fights")}</small><p>{b.idea.enemy}</p></div>
        </div>
        <div className="bb-2 mt-[.6rem]">
          <div className="bb-tile"><small>{t("La preuve, dans l'objet", "The proof, in the object")}</small><p>{b.idea.proof}</p></div>
          <div className="bb-tile"><small>{t("Ce que ça coûte", "What it costs")}</small><p>{b.idea.cost}</p></div>
        </div>

        {(x.nameWhy || x.nameAnchor || x.nameExpression) && (
          <>
            <h4 className="bb-h">{t("Le nom", "The name")}</h4>
            <div className="bb-3" data-name-story>
              {x.nameAnchor && <div className="bb-tile"><small>{t("Le détail réel", "The real detail")}</small><p>{x.nameAnchor}</p></div>}
              {x.nameExpression && <div className="bb-tile"><small>{t("La deuxième lecture", "The second reading")}</small><p>{x.nameExpression}</p></div>}
              {x.nameWhy && <div className="bb-tile"><small>{t("Pourquoi lui", "Why this one")}</small><p>{x.nameWhy}</p><span className="bb-note">{b.nameCheck === "rien_trouve" ? t("Aucune marque trouvée à ce nom sur le web. Reste à vérifier à l'INPI.", "No brand found under this name on the web. Still to check with the trademark office.") : t("Nom pas encore vérifié sur le web ni à l'INPI.", "Name not checked yet.")}</span></div>}
              {/* Son adresse sur Internet : ce que le registre dit à l'instant du contrôle. Le nom reste entier ; « libre » n'est garanti que par la réservation. */}
              {b.domains && (b.domains.free.length > 0 || b.domains.taken.length > 0) && <div className="bb-tile" data-brand-domains>
                <small>{t("Son adresse sur Internet", "Its web address")}</small>
                {b.domains.free.length > 0
                  ? <p>{t("Libre aujourd'hui : ", "Free today: ")}<strong>{b.domains.free[0]}</strong>{b.domains.free.slice(1).map((d) => <span key={d}>, {d}</span>)}</p>
                  : <p>{b.domains.unknown.length ? t("Je n'ai pas pu vérifier d'adresse libre pour ce nom.", "I could not check a free address for this name.") : t("Je n'ai pas trouvé d'adresse libre simple avec ce nom.", "I found no simple free address with this name.")}</p>}
                {b.domains.taken.length > 0 && <span className="bb-note">{t("Déjà pris : ", "Already taken: ")}{b.domains.taken.join(", ")}.{b.domains.free.length > 0 ? t(" À réserver vite : seule la réservation garantit une adresse.", " Book it quickly: only booking guarantees an address.") : ""}</span>}
                {b.domains.taken.length === 0 && b.domains.free.length > 0 && <span className="bb-note">{t("À réserver vite : seule la réservation garantit une adresse.", "Book it quickly: only booking guarantees an address.")}</span>}
              </div>}
            </div>
          </>
        )}

        <h4 className="bb-h">{t("Ce qu'on reconnaît sans lire le nom", "What you recognise without reading the name")}</h4>
        {/* Les signes en vraie photo d'OpenAI ; plus aucun pictogramme dessiné en code (retour du propriétaire du
            14 novembre 2026 : « tu me ressors encore des vieux pictogrammes dégueulasses »). Seuls restent en case
            ce qui n'est pas un dessin : le logo, les couleurs, les mots. */}
        {shotOk(shots.signs) && <figure className="bb-signs-shot" data-signs="image"><Photo shot={shots.signs} alt={t("Les signes de la marque", "The brand's signs")} /></figure>}
        <div className="bb-signs">
          {(() => {
            // Les signes qui ont une case (logo, couleurs, mots) d'abord, deux par ligne ; les signes seulement écrits
            // ensuite, en pleine largeur : aucun trou dans la grille.
            const hasTile = (s: (typeof b.signs)[number]) => s.kind === "lettrage" || s.kind === "couleur" || !!s.sample || s.kind === "phrase";
            const order = b.signs.map((s, i) => ({ s, i })).sort((a, c) => Number(!hasTile(a.s)) - Number(!hasTile(c.s)));
            const tiles = order.filter((o) => hasTile(o.s)).length;
            return order.map(({ s, i }, k) => {
            const bg = signBg[i], on = inkOn(bg, p), acc = [p.accent, p.primary, p.secondary, on].find((c) => contrast(c, bg) >= 2.2) ?? on;
            // Le logo dessiné se pose sur du blanc, tel qu'il a été créé (sur une case sombre, sa version claire se lisait mal).
            const mark = shots.mark;
            const seen = s.kind === "lettrage" ? (shotOk(mark) ? <Photo shot={mark} alt={x.name} className="bb-seen-mark" /> : <Wordmark x={x} main={on} accent={acc} compact className="max-h-[70%] max-w-[86%] text-xl" />)
              : s.kind === "couleur" ? <span className="flex h-full w-full" aria-hidden>{(["dark", "primary", "secondary", "accent", "light"] as const).map((r) => <i key={r} className="block flex-1" style={{ background: safeHex(p[r]) }} />)}</span>
                : s.sample ? <span className={cx("bb-sample", s.hand && "bb-hand")} style={s.hand ? { color: acc } : { fontWeight: headWeight }} data-sample>{s.sample}</span>
                  : s.kind === "phrase" ? <span className="px-2 text-center text-[15px] leading-[1.05]" style={{ fontFamily: "var(--bb-head)", fontWeight: headWeight }}>{x.slogan}</span>
                    : null;
            return (
              <div key={i} className={cx("bb-signcard", !seen && "bb-signcard-words", seen && tiles % 2 === 1 && k === tiles - 1 && "bb-signcard-wide")} data-sign={s.kind}>
                {seen && <div className="bb-seen" style={{ background: s.kind === "lettrage" && shotOk(mark) ? "#FFFFFF" : bg, color: on }} data-seen={s.kind === "lettrage" ? "logo" : s.kind === "couleur" ? "couleurs" : "mots"}>{seen}</div>}
                {/* Le logo dessiné remplace le nom composé : le texte qui décrivait ce nom composé n'est plus vrai. */}
                {s.kind === "lettrage" && shotOk(mark) ? <p><b>{t("Le logo", "The logo")}</b></p> : <p><b>{s.title}</b> {s.text}</p>}
              </div>
            );
            });
          })()}
        </div>

        <h4 className="bb-h">{t("En situation", "In real life")}</h4>
        <div className="bb-live">
          {shotOk(shots.object) ? (
            <figure className="bb-wide" data-object={b.object.kind} data-object-shot>
              <div className="bb-shot"><Photo shot={shots.object} alt={b.object.label} /></div>
              <figcaption>{b.object.label}{b.object.back.length > 0 ? <> · {t("au dos\u00a0:", "on the back:")} {b.object.back[0]}</> : null}</figcaption>
            </figure>
          ) : null /* jamais un dessin de secours à la place d'une photo : l'objet est créé pour l'identité choisie */}
          {/* La maquette du haut de l'accueil, créée par OpenAI pour cette identité, dans le cadre du téléphone. Refusée à
              la relecture, elle n'est pas remplacée par une page dessinée par le Studio. */}
          {shotOk(shots.site) && <figure data-phone>
            <div className="bb-mock" data-screen="maquette"><Photo shot={shots.site} alt={b.site.headline} /></div>
            <figcaption>{t("Le haut de ton site, sur téléphone", "The top of your site, on a phone")}</figcaption>
          </figure>}
          <div className="bb-stack">
            {shotOk(shots.logo) ? <figure data-logo><div className="bb-logo"><Photo shot={shots.logo} alt={`${t("Logo", "Logo")} ${x.name}`} /></div><figcaption>{t("Le logo", "The logo")}</figcaption></figure> : <figure data-sticker>
              <div className="bb-sticker" style={{ background: stickerBg, color: stickerInk }}><Wordmark x={x} main={stickerInk} accent={[p.primary, p.dark, p.light].find((c) => contrast(c, stickerBg) >= 2.2) ?? stickerInk} compact className="block h-full w-full" /></div>
              <figcaption>{t("L'autocollant", "The sticker")}</figcaption>
            </figure>}
            {/* Planche à images : plus de colis dessiné en code (sans objet pour un métier de services, et un dessin
                là où le reste est en vraies photos). */}

          </div>
          {hasPosts && <figure className="bb-wide" data-posts>
            {/* Avec des images créées : des publications assez grandes pour être lues sur téléphone (on les fait défiler). */}
            {/* Les publications de la méthode (1:1, 4:5, 9:16) : chacune à son vrai rapport, toutes à même hauteur. */}
            {methode ? <div className="bb-posts" data-methode>
              {b.posts.map((q, i) => { const shot = shots.posts![i]!; return <div key={i} className="bb-post" data-post="image" data-methode style={{ "--bb-r": shot.w / shot.h, aspectRatio: `${shot.w} / ${shot.h}` } as CSSProperties}><Photo shot={shot} alt={q.text} /></div>; })}
            </div> : <div className="bb-posts" data-shots={shots.posts?.some((q) => shotOk(q)) ? "" : undefined}>
              {b.posts.map((q, i) => {
                const shot = shots.posts?.[i];
                // Une publication est une vraie image créée et relue : refusée, elle n'est pas remplacée par un aplat de couleur.
                return shotOk(shot) ? <div key={i} className="bb-post" data-post="image"><Photo shot={shot} alt={q.text} /></div> : null;
              })}
            </div>}
            <figcaption>{methode ? t("Trois publications (1:1, 4:5, 9:16)", "Three posts (1:1, 4:5, 9:16)") : t("Trois publications", "Three posts")}</figcaption>
          </figure>}
        </div>
        {!finished && <p className="bb-note mt-[.7rem]" data-board-later>{t("L'objet qui porte ton logo, tes signes en photo et tes trois premières publications sont créés pour l'identité que tu choisis, dès ton choix.", "The object carrying your logo, your signs as a photo and your first three posts are created for the identity you choose, as soon as you choose.")}</p>}

        <h4 className="bb-h">{t("Sa voix", "Its voice")}</h4>
        <div className="bb-2">
          <div className="bb-tile" data-voice-is>
            <small>{t("Elle est", "It is")}</small>
            <p className="bb-is" style={{ fontWeight: headWeight }}>{b.voice.is?.length ? b.voice.is.join(" ") : x.tone.adjectives.map((a, i) => (i === 0 ? a.charAt(0).toUpperCase() + a.slice(1) : a)).join(", ") + "."}</p>
            <span className="bb-note"><b>{t("Ses mots\u00a0:", "Its words:")}</b> {b.voice.houseWords.join(", ")}. <b>{t("Jamais\u00a0:", "Never:")}</b> {b.voice.bannedWords.join(", ")}.</span>
          </div>
          <div className="bb-tile" data-voice-micro>
            <ul className="bb-micro">
              {b.voice.micro?.length ? b.voice.micro.map((m, i) => <li key={i}><small>{m.where}</small>{insecables(m.text)}</li>)
                : b.voice.thisNotThat.map((q, i) => <li key={i}><small>{t("Elle dit", "It says")}</small>{q.yes}<span className="bb-note">{t("Jamais\u00a0:", "Never:")} {q.no}</span></li>)}
            </ul>
          </div>
        </div>
        <div className="bb-2 mt-[.6rem]">
          <div className="bb-tile grid gap-2">
            {b.voice.sliders.map((s, i) => <div key={i} className="bb-slider" data-slider={Math.round(s.value)}><span>{s.left}</span><i style={{ "--p": `${Math.min(100, Math.max(0, s.value))}%` } as CSSProperties} /><span>{s.right}</span></div>)}
          </div>
          {!!b.voice.micro?.length && <div className="bb-tile"><ul className="bb-micro">{b.voice.thisNotThat.map((q, i) => <li key={i}><small>{t("Elle dit", "It says")}</small>{q.yes}<span className="bb-note">{t("Jamais\u00a0:", "Never:")} {q.no}</span></li>)}</ul></div>}
        </div>
        <div className="bb-lines">{b.lines.map((l, i) => <span key={i} className="bb-line" style={{ fontWeight: headWeight }} data-line>{insecables(l)}</span>)}</div>

        <div className="bb-tile bb-prove" data-to-prove>
          <b>{t("Ce qui reste à prouver", "What is still to prove")}</b>
          <ul>{b.toProve.map((l, i) => <li key={i}>{insecables(l)}</li>)}</ul>
        </div>
      </div>
      <div className="flex h-5 border-y border-black/10" aria-label={t("Palette", "Palette")}>
        {(["light", "dark", "primary", "secondary", "accent"] as const).map((r) => <span key={r} className="flex-1" style={{ background: p[r] }} />)}
      </div>
      <div className="space-y-1 bg-card px-4 py-3 text-xs">
        <p><b>{t("Couleurs\u00a0:", "Colours:")}</b> {x.paletteFamily ? `${x.paletteFamily}, ` : ""}{groundLabel}. <b>{t("Polices\u00a0:", "Fonts:")}</b> {x.faces.heading?.family ?? "?"} / {x.faces.body?.family ?? "?"}. <b>{t("Ton\u00a0:", "Tone:")}</b> {x.tone.adjectives.join(", ")}.</p>
        {!!x.why && <p><b>{t("Pourquoi pour toi\u00a0:", "Why it fits you:")}</b> {x.why}</p>}
        <div className="pt-1">
          {chosen ? <p className="font-semibold">✓ {t("Ton identité, enregistrée comme marque du projet", "Your identity, saved as the project's brand")}</p>
            : canChoose && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(x.key)}>{t(`Je choisis ${x.key}`, `I choose ${x.key}`)}</Button>}
        </div>
      </div>
    </article>
  );
}

/**
 * LA PLANCHE DE MARQUE (accord écrit du propriétaire du 24 novembre 2026) : l'image entière faite par OpenAI, montrée seule,
 * sans rien posé dessus, avec l'agrandissement et le téléchargement ; dessous, la case du domaine et le bouton de choix.
 */
function PlancheDeMarque({ x, pl, canChoose, busy, onChoose }: { x: BoardCard; pl: PlancheVue; canChoose: boolean; busy: boolean; onChoose: (key: string) => void }) {
  const t = useT();
  const [grand, setGrand] = useState(false);
  // Échap ferme l'image, comme les autres fenêtres du Studio (et elle seule, pas la conversation derrière).
  useEffect(() => {
    if (!grand) return;
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setGrand(false); } };
    document.addEventListener("keydown", touche, true);
    return () => document.removeEventListener("keydown", touche, true);
  }, [grand]);
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-card" data-planche-de-marque={x.key}>
      <button type="button" className="block w-full cursor-zoom-in" onClick={() => setGrand(true)} aria-label={t(`Agrandir la planche ${x.name}`, `Enlarge the ${x.name} board`)}>
        <img src={pl.url} width={pl.w} height={pl.h} alt={t(`Planche de marque ${x.name}`, `${x.name} brand board`)} className="block h-auto w-full" loading="lazy" data-planche-image />
      </button>
      <div className="space-y-2 px-4 py-3 text-xs">
        <p className="rounded-lg border border-line bg-paper px-3 py-2" data-planche-domaine={pl.statut}>{pl.caseDuDomaine}</p>
        <div className="flex flex-wrap items-center gap-2">
          {canChoose && <Button size="sm" disabled={busy} onClick={() => onChoose(x.key)} data-card-choose={x.key}>{t(`Choisir ${x.name}`, `Choose ${x.name}`)}</Button>}
          <a href={pl.url} target="_blank" rel="noreferrer" className="underline">{t("Ouvrir en grand", "Open full size")}</a>
          <a href={pl.download} className="underline" data-planche-download>{t("Télécharger", "Download")}</a>
        </div>
      </div>
      {grand && (
        <Portail><div className="fixed inset-0 z-50 overflow-auto bg-black/85 p-3" role="dialog" aria-modal="true" onClick={() => setGrand(false)} data-planche-agrandie>
          <button type="button" className="sticky top-0 ml-auto block rounded-full bg-white px-3 py-1 text-xs text-black" onClick={() => setGrand(false)}>{t("Fermer", "Close")}</button>
          <img src={pl.url} alt={t(`Planche de marque ${x.name}`, `${x.name} brand board`)} className="mx-auto mt-2 block h-auto w-full max-w-[1536px]" />
        </div></Portail>
      )}
    </section>
  );
}

/**
 * La carte d'une identité proposée (demande du propriétaire du 21 novembre 2026 : « quelque chose de notre temps 2026
 * […] beaucoup plus classe à regarder », « moins de texte […] pas trop barbant pour les clients ») : la grande scène et
 * le nom, le logo, le haut du site, les couleurs, une phrase pour l'idée, le nom et son adresse, puis le choix. Toute la
 * planche reste derrière « Voir le détail ».
 */
function IdentityCard({ x, canChoose, busy, onChoose }: { x: BoardCard; canChoose: boolean; busy: boolean; onChoose: (key: string) => void }) {
  const t = useT();
  if (x.board.planche) return <PlancheDeMarque x={x} pl={x.board.planche} canChoose={canChoose} busy={busy} onChoose={onChoose} />;
  const b = x.board, k = x.look, p = x.palette, shots: Shots = b.images ?? {};
  const head = x.faces.heading ? `"SINA ${x.faces.heading.family}", serif` : "serif", body = x.faces.body ? `"SINA ${x.faces.body.family}", sans-serif` : "sans-serif";
  const bgs = k.backgrounds.map((c) => safeHex(c, "#FFFFFF")), ink = safeHex(k.text, "#141414"), light = lum(ink) > 0.5;
  const vars = { "--bb-bg1": bgs[0], "--bb-bg2": bgs[1] ?? bgs[0], "--bb-ink": ink, "--bb-btn": safeHex(k.button), "--bb-btn-ink": safeHex(k.buttonText, "#FFFFFF"), "--bb-head": head, "--bb-body": body } as CSSProperties;
  const headWeight = x.faces.heading?.weight ?? 700;
  const logo = shotOk(shots.logo) ? shots.logo : shotOk(shots.mark) ? shots.mark : null;
  const nameLine = x.nameExpression || x.nameAnchor || x.nameWhy;
  const free = b.domains?.free[0];
  const title = <><p className="ic-name" style={{ fontWeight: headWeight }}>{x.name}</p><p className="ic-slogan">{x.slogan}</p></>;
  return (
    <section className={cx("ic", `bb-g-${x.ground}`)} data-ink={light ? "clair" : "fonce"} style={vars} data-identity-card={x.key}>
      <div className="bb" data-ink={light ? "clair" : "fonce"} style={{ display: "contents" }}>
        <div className="ic-top"><span className="ic-k">{x.key}</span></div>
        {shotOk(shots.hero)
          ? <figure className="ic-hero"><Photo shot={shots.hero} alt={t("La scène de la marque", "The brand's scene")} /><figcaption>{title}</figcaption></figure>
          : <div className="ic-plain">{title}</div>}
        {/* Sans maquette du site gardée, pas de case vide : le logo et les couleurs prennent la ligne. */}
        <div className={cx("ic-bento", !shotOk(shots.site) && "ic-bento-short")}>
          <div className="ic-tile ic-logo" data-card-logo>{logo ? <Photo shot={logo} alt={`${t("Logo", "Logo")} ${x.name}`} /> : <Wordmark x={x} main={safeHex(p.dark, "#141414")} accent={safeHex(p.accent)} compact />}</div>
          {shotOk(shots.site) && <div className="ic-tile ic-phone" data-card-site><Photo shot={shots.site} alt={b.site.headline} /></div>}
          <div className="ic-tile ic-pal"><div className="ic-sw" aria-hidden>{(["dark", "primary", "accent", "secondary", "light"] as const).map((r) => <i key={r} style={{ background: safeHex(p[r]) }} />)}</div><span className="ic-cap">{t("Couleurs", "Colours")}</span></div>
        </div>
        <p className="ic-idea" style={{ fontWeight: headWeight }}>«&nbsp;{b.idea.belief}&nbsp;»</p>
        <dl className="ic-dl">
          {nameLine && <div><dt>{t("Le nom", "The name")}</dt><dd>{nameLine}</dd></div>}
          {free && <div><dt>{t("Adresse libre", "Free address")}</dt><dd>{free}</dd></div>}
        </dl>
        {canChoose && <p className="ic-later" data-card-later>{t("Dès ton choix : l'objet qui porte ton logo, tes signes en photo et tes trois premières publications.", "As soon as you choose: the object carrying your logo, your signs as a photo and your first three posts.")}</p>}
        <div className="ic-foot">
          {canChoose && <button type="button" className="ic-go" disabled={busy} onClick={() => onChoose(x.key)} data-card-choose={x.key}>{t(`Choisir ${x.name}`, `Choose ${x.name}`)}</button>}
          <details className="ic-more">
            <summary>{t("Voir le détail", "See the details")}</summary>
            <Planche x={x} canChoose={canChoose} busy={busy} onChoose={onChoose} />
          </details>
        </div>
      </div>
    </section>
  );
}

/** « Voici ce que j'ai compris de ton marché » : les paroles réelles lues sur le web, avec leur page. */
function Study({ s }: { s: StudyCard }) {
  const t = useT();
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-card p-4 text-sm" data-brand-study>
      <h3 className="text-sm font-semibold">{t("Ce que j'ai compris de ton marché", "What I understood about your market")}</h3>
      <p className="mt-1 text-xs text-muted">{s.sources > 0 ? t(`J'ai lu ${s.sources} page${s.sources > 1 ? "s" : ""} et gardé ${s.quoteCount} parole${s.quoteCount > 1 ? "s" : ""} de clients, mot pour mot.`, `I read ${s.sources} page(s) and kept ${s.quoteCount} customer quote(s), word for word.`) : t("Ma recherche sur le web n'a rien donné : je n'ai lu aucune parole réelle de clients.", "My web research returned nothing: I read no real customer quotes.")}</p>
      {s.quotes.length > 0 && <ul className="mt-2 grid grid-cols-1 gap-2 @2xl:grid-cols-2">{s.quotes.map((q, i) => <li key={i} className="min-w-0 overflow-hidden rounded-lg border-l-4 border-ink bg-paper px-3 py-2 text-xs"><span className="block break-words">«&nbsp;{q.text}&nbsp;»</span>{/^https?:\/\//i.test(q.url) && <a className="mt-0.5 block truncate text-[11px] text-muted underline" href={q.url} target="_blank" rel="noreferrer noopener">{q.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>}</li>)}</ul>}
      {!!s.mould && <p className="mt-2 text-xs"><b>{t("Ce que font tous tes concurrents\u00a0:", "What all your competitors do:")}</b> {s.mould}</p>}
      {s.competitors.length > 0 && <p className="mt-1 text-xs"><b>{t("Concurrents regardés\u00a0:", "Competitors looked at:")}</b> {s.competitors.join(", ")}</p>}
      {s.substitutes.length > 0 && <p className="mt-1 text-xs"><b>{t("Ce que font les gens à la place\u00a0:", "What people do instead:")}</b> {s.substitutes.join(" ; ")}</p>}
      {s.notFound.length > 0 && <p className="mt-1 text-xs text-muted"><b>{t("Cherché, pas trouvé\u00a0:", "Searched, not found:")}</b> {s.notFound.join(" ; ")}</p>}
    </section>
  );
}

/** L'écriture à la main des notes (aveux, signatures) : police du catalogue, servie comme les autres. */
const NOTE_FONT: NonNullable<Face> = { family: "Caveat", file: "Caveat-700.ttf", weight: 700 };

/** Étape 1 : les identités en planches de marque (2, 3 ou 4 selon le forfait), puis le choix du client. */
export function BrandBoards({ ids, busy, onChoose }: { ids: BoardSet; busy: boolean; onChoose: (key: string) => void }) {
  const t = useT();
  const faces = [...ids.list, ...(ids.final ? [ids.final] : [])].flatMap((x) => [x.faces.heading, x.faces.body]).filter((f): f is NonNullable<Face> => !!f);
  const css = [...new Map([...faces, NOTE_FONT].map((f) => [f.file, f])).values()].filter((f) => /^[\w .-]+$/.test(f.family) && /^[\w.-]+$/.test(f.file)).map((f) => `@font-face{font-family:"SINA ${f.family}";src:url(/api/syna/fonts/${f.file}) format("truetype");font-weight:${Number(f.weight) || 400};font-display:swap}`).join("");
  return (
    <div className="@container mt-2 space-y-3" data-syna-brand-boards={ids.round}>
      <style>{css + BOARD_CSS}</style>
      {ids.study && !ids.final && <Study s={ids.study} />}
      {ids.final ? (
        <>
          <p className="text-xs font-semibold">{ids.final.finished ? t("Ta marque", "Your brand") : t("Ton identité", "Your identity")}{ids.final.mixLabel ? ` · ${ids.final.mixLabel}` : ""}</p>
          <Planche x={ids.final} label={ids.final.finished ? t("Ta marque", "Your brand") : t("Ton identité", "Your identity")} chosen canChoose={false} busy={busy} onChoose={onChoose} />
          {!!ids.final.finishIssues?.length && <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-ink dark:bg-amber-950/30" data-brand-finish-issues><p className="font-semibold">{t("Ce que je n'ai pas pu réussir", "What I could not get right")}</p><ul className="mt-1 list-disc pl-4">{ids.final.finishIssues.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
          {/* Une seule marque : aucune autre à citer, donc aucune phrase vide. */}
          {ids.list.some((x) => x.key !== ids.chosen?.key) && <p className="text-xs text-muted">{t("Les autres propositions\u00a0:", "The other proposals:")} {ids.list.filter((x) => x.key !== ids.chosen?.key).map((x) => `${x.key} « ${x.name} »`).join(", ")}.</p>}
        </>
      ) : <>
        {/* Planches de marque : une présentation ; la marque finie et le site gardent les vraies données. Moins de deux montrées : le choix attend. */}
        {ids.list.some((x) => x.board.planche) && <p className="text-xs text-muted" data-planche-presentation>{t("Chaque planche est une présentation de ton identité : ta marque finie et ton site garderont tes vraies informations.", "Each board is a presentation of your identity: your finished brand and your site will keep your real information.")}</p>}
        <div className="ic-grid" data-identity-cards>{ids.list.map((x) => <IdentityCard key={x.key} x={x} canChoose={!ids.chosen && (!ids.list.some((y) => y.board.planche) || ids.list.filter((y) => y.board.planche).length >= 2)} busy={busy} onChoose={onChoose} />)}</div>
      </>}
      {!ids.chosen && <p className="text-xs text-muted">{t("Tu peux aussi mélanger (par exemple le nom de A avec les couleurs de B), retoucher un nom ou une phrase, ou demander une nouvelle proposition : écris-le simplement.", "You can also mix (e.g. A's name with B's colours), tweak a name or a line, or ask for a new proposal.")}</p>}
      {!!ids.issues.length && !ids.final?.finished && <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-ink dark:bg-amber-950/30" data-syna-identity-issues><p className="font-semibold">{t("Ce que je n'ai pas pu régler", "What I could not settle")}</p><ul className="mt-1 list-disc pl-4">{ids.issues.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
    </div>
  );
}
