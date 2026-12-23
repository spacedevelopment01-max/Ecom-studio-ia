/** Polices embarquées (OFL) pour les compositions d'images, logos et vidéos. */
import { L } from "@/lib/i18n-server";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GlobalFonts } from "@napi-rs/canvas";

/**
 * Dossier des polices. Il ne dépend pas seulement du dossier de lancement : lancé ailleurs (script, service,
 * travailleur démarré depuis un autre dossier), le rendu retombait EN SILENCE sur une police système de graisse
 * normale — un logo « Montserrat 800 » sortait fin. On cherche donc FONT_DIR (variable d'environnement), puis
 * assets/fonts en remontant depuis le dossier courant et depuis ce fichier.
 */
export function findFontDir(): string {
  const probe = (dir: string) => fs.existsSync(path.join(dir, "Inter-400.ttf"));
  if (process.env.FONT_DIR && probe(process.env.FONT_DIR)) return process.env.FONT_DIR;
  const starts = [process.cwd()];
  try {
    starts.push(path.dirname(fileURLToPath(import.meta.url)));
  } catch {
    // Module sans URL de fichier (paquet) : le dossier courant suffit.
  }
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 8; i++) {
      const cand = path.join(dir, "assets", "fonts");
      if (probe(cand)) return cand;
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return path.join(process.cwd(), "assets", "fonts");
}

export const FONT_DIR = findFontDir();

/** Familles disponibles pour la composition (nom canvas → fichiers par graisse). */
export const CANVAS_FONTS: Record<string, { file: Record<number, string>; italic?: string; kind: "serif" | "sans" | "display" | "script" }> = {
  "Cormorant": { file: { 400: "Cormorant-400.ttf", 500: "Cormorant-500.ttf", 600: "Cormorant-600.ttf" }, italic: "Cormorant-500italic.ttf", kind: "serif" },
  "Jost": { file: { 400: "Jost-400.ttf", 500: "Jost-500.ttf", 600: "Jost-600.ttf" }, kind: "sans" },
  "DM Sans": { file: { 400: "DMSans-400.ttf", 500: "DMSans-500.ttf", 700: "DMSans-700.ttf" }, kind: "sans" },
  "Archivo": { file: { 400: "Archivo-400.ttf", 600: "Archivo-600.ttf", 800: "Archivo-800.ttf" }, kind: "display" },
  "Chivo": { file: { 400: "Chivo-400.ttf", 600: "Chivo-600.ttf", 800: "Chivo-800.ttf" }, kind: "sans" },
  "Lora": { file: { 400: "Lora-400.ttf", 600: "Lora-600.ttf" }, kind: "serif" },
  "Work Sans": { file: { 400: "WorkSans-400.ttf", 500: "WorkSans-500.ttf", 600: "WorkSans-600.ttf" }, kind: "sans" },
  "Space Grotesk": { file: { 400: "SpaceGrotesk-400.ttf", 500: "SpaceGrotesk-500.ttf", 700: "SpaceGrotesk-700.ttf" }, kind: "display" },
  "Montserrat": { file: { 400: "Montserrat-400.ttf", 600: "Montserrat-600.ttf", 800: "Montserrat-800.ttf" }, kind: "display" },
  "Karla": { file: { 400: "Karla-400.ttf", 600: "Karla-600.ttf" }, kind: "sans" },
  "Libre Baskerville": { file: { 400: "LibreBaskerville-400.ttf", 700: "LibreBaskerville-700.ttf" }, kind: "serif" },
  "Playfair Display": { file: { 400: "PlayfairDisplay-400.ttf", 600: "PlayfairDisplay-600.ttf", 700: "PlayfairDisplay-700.ttf" }, kind: "serif" },
  "Bricolage Grotesque": { file: { 400: "BricolageGrotesque-400.ttf", 600: "BricolageGrotesque-600.ttf", 800: "BricolageGrotesque-800.ttf" }, kind: "display" },
  "Instrument Serif": { file: { 400: "InstrumentSerif-400.ttf" }, italic: "InstrumentSerif-400italic.ttf", kind: "serif" },
  "Inter": { file: { 400: "Inter-400.ttf", 500: "Inter-500.ttf", 600: "Inter-600.ttf", 700: "Inter-700.ttf" }, kind: "sans" },
  // Capitales condensées d'affiche (titres « Réveillez le goût. ») : marques franches, alimentaire, sport.
  "Anton": { file: { 400: "Anton-400.ttf" }, kind: "display" },
  "Bebas Neue": { file: { 400: "BebasNeue-400.ttf" }, kind: "display" },
  "Oswald": { file: { 500: "Oswald-500.ttf", 700: "Oswald-700.ttf" }, kind: "display" },
  // Publicités « éditoriales » (polices libres OFL, licences dans assets/fonts/licenses) : sérif d'affiche, capitales
  // fines, et une écriture manuscrite réservée aux accents (« Voir plus loin »), jamais aux titres longs ni aux logos.
  "Gloock": { file: { 400: "Gloock-400.ttf" }, kind: "serif" },
  "Italiana": { file: { 400: "Italiana-400.ttf" }, kind: "display" },
  "Nothing You Could Do": { file: { 400: "NothingYouCouldDo-400.ttf" }, kind: "script" },
  // Les autres polices que SINA peut donner à une marque (les mêmes fichiers que son site, `FONT_FILES` du thème) : sans elles, une image
  // composée par le Studio sortait dans une autre police que celle de la marque (23 décembre 2026).
  "Newsreader": { file: { 400: "Newsreader-400.ttf" }, kind: "serif" },
  "Cormorant Garamond": { file: { 400: "CormorantGaramond-400.ttf", 500: "CormorantGaramond-500.ttf", 600: "CormorantGaramond-600.ttf" }, kind: "serif" },
  "Bodoni Moda": { file: { 400: "BodoniModa-400.ttf", 600: "BodoniModa-600.ttf", 800: "BodoniModa-800.ttf" }, kind: "serif" },
  "DM Serif Display": { file: { 400: "DMSerifDisplay-400.ttf" }, kind: "serif" },
  "Prata": { file: { 400: "Prata-400.ttf" }, kind: "serif" },
  "Merriweather": { file: { 400: "Merriweather-400.ttf", 700: "Merriweather-700.ttf" }, kind: "serif" },
  "Fraunces": { file: { 400: "Fraunces-400.ttf", 600: "Fraunces-600.ttf", 800: "Fraunces-800.ttf" }, kind: "serif" },
  "Abril Fatface": { file: { 400: "AbrilFatface-400.ttf" }, kind: "serif" },
  "Yeseva One": { file: { 400: "YesevaOne-400.ttf" }, kind: "serif" },
  "Alfa Slab One": { file: { 400: "AlfaSlabOne-400.ttf" }, kind: "display" },
  "Archivo Black": { file: { 400: "ArchivoBlack-400.ttf" }, kind: "display" },
  "Unbounded": { file: { 400: "Unbounded-400.ttf", 600: "Unbounded-600.ttf", 800: "Unbounded-800.ttf" }, kind: "display" },
  "Syne": { file: { 400: "Syne-400.ttf", 600: "Syne-600.ttf", 800: "Syne-800.ttf" }, kind: "display" },
  "Righteous": { file: { 400: "Righteous-400.ttf" }, kind: "display" },
  "Nunito": { file: { 400: "Nunito-400.ttf", 700: "Nunito-700.ttf", 800: "Nunito-800.ttf", 900: "Nunito-900.ttf" }, kind: "sans" },
  "Lato": { file: { 300: "Lato-300.ttf", 400: "Lato-400.ttf", 700: "Lato-700.ttf", 900: "Lato-900.ttf" }, kind: "sans" },
  "Poppins": { file: { 400: "Poppins-400.ttf", 500: "Poppins-500.ttf", 600: "Poppins-600.ttf", 700: "Poppins-700.ttf", 800: "Poppins-800.ttf" }, kind: "sans" },
  "Manrope": { file: { 400: "Manrope-400.ttf", 600: "Manrope-600.ttf", 800: "Manrope-800.ttf" }, kind: "sans" },
  "Plus Jakarta Sans": { file: { 400: "PlusJakartaSans-400.ttf", 600: "PlusJakartaSans-600.ttf", 800: "PlusJakartaSans-800.ttf" }, kind: "sans" },
  "Outfit": { file: { 400: "Outfit-400.ttf", 600: "Outfit-600.ttf", 800: "Outfit-800.ttf" }, kind: "sans" },
  "Sora": { file: { 400: "Sora-400.ttf", 600: "Sora-600.ttf", 800: "Sora-800.ttf" }, kind: "sans" },
  "Urbanist": { file: { 400: "Urbanist-400.ttf", 600: "Urbanist-600.ttf", 800: "Urbanist-800.ttf" }, kind: "sans" },
  "Figtree": { file: { 400: "Figtree-400.ttf", 600: "Figtree-600.ttf", 800: "Figtree-800.ttf" }, kind: "sans" },
  "Geist": { file: { 400: "Geist-400.ttf", 600: "Geist-600.ttf", 800: "Geist-800.ttf" }, kind: "sans" },
  "Raleway": { file: { 400: "Raleway-400.ttf", 600: "Raleway-600.ttf", 800: "Raleway-800.ttf" }, kind: "sans" },
  "Nunito Sans": { file: { 400: "NunitoSans-400.ttf", 600: "NunitoSans-600.ttf", 800: "NunitoSans-800.ttf" }, kind: "sans" },
  "Open Sans": { file: { 400: "OpenSans-400.ttf", 600: "OpenSans-600.ttf", 700: "OpenSans-700.ttf" }, kind: "sans" },
  "Source Sans 3": { file: { 400: "SourceSans3-400.ttf", 600: "SourceSans3-600.ttf", 700: "SourceSans3-700.ttf" }, kind: "sans" },
  "Rubik": { file: { 400: "Rubik-400.ttf", 500: "Rubik-500.ttf", 700: "Rubik-700.ttf" }, kind: "sans" },
  "Barlow": { file: { 400: "Barlow-400.ttf", 600: "Barlow-600.ttf", 800: "Barlow-800.ttf" }, kind: "sans" },
  "Space Mono": { file: { 400: "SpaceMono-400.ttf", 700: "SpaceMono-700.ttf" }, kind: "sans" },
  "IBM Plex Mono": { file: { 400: "IBMPlexMono-400.ttf", 700: "IBMPlexMono-700.ttf" }, kind: "sans" },
  "JetBrains Mono": { file: { 400: "JetBrainsMono-400.ttf", 700: "JetBrainsMono-700.ttf" }, kind: "sans" },
  "Roboto Mono": { file: { 400: "RobotoMono-400.ttf", 700: "RobotoMono-700.ttf" }, kind: "sans" },
  "Caveat": { file: { 400: "Caveat-400.ttf", 700: "Caveat-700.ttf" }, kind: "script" },
  "Dancing Script": { file: { 400: "DancingScript-400.ttf", 700: "DancingScript-700.ttf" }, kind: "script" },
  "Pacifico": { file: { 400: "Pacifico-400.ttf" }, kind: "script" },
  "Sacramento": { file: { 400: "Sacramento-400.ttf" }, kind: "script" },
  "Satisfy": { file: { 400: "Satisfy-400.ttf" }, kind: "script" },
  "Allura": { file: { 400: "Allura-400.ttf" }, kind: "script" },
};

/** Correspondance entre les polices Shopify des directions et les familles locales. */
export const SHOPIFY_TO_CANVAS: Record<string, string> = {
  cormorant: "Cormorant",
  jost: "Jost",
  dm_sans: "DM Sans",
  archivo: "Archivo",
  chivo: "Chivo",
  lora: "Lora",
  work_sans: "Work Sans",
  space_grotesk: "Space Grotesk",
  montserrat: "Montserrat",
  karla: "Karla",
  libre_baskerville: "Libre Baskerville",
  playfair_display: "Playfair Display",
};

/** Nom d'une famille en identifiant de police (« Plus Jakarta Sans » → « plus_jakarta_sans »). */
const enIdentifiant = (famille: string) => famille.toLowerCase().replace(/ /g, "_");
const PAR_IDENTIFIANT: Record<string, string> = Object.fromEntries(Object.keys(CANVAS_FONTS).map((f) => [enIdentifiant(f), f]));

/** La famille à mettre dans une image pour une police de la marque : toutes celles que SINA peut choisir, jamais une voisine. */
export function canvasFamily(shopifyHandle: string | undefined, fallback = "Inter"): string {
  if (!shopifyHandle) return fallback;
  const key = shopifyHandle.replace(/_[ni]\d$/, "");
  return SHOPIFY_TO_CANVAS[key] ?? PAR_IDENTIFIANT[key] ?? fallback;
}

let registered = false;
/** Alias effectivement enregistrés (un fichier absent ne doit jamais passer inaperçu). */
const available = new Set<string>();
/** Enregistre chaque graisse sous un alias unique : « Famille@600 », « Famille@italic ». */
export function ensureFonts() {
  if (registered) return;
  for (const [family, def] of Object.entries(CANVAS_FONTS)) {
    for (const [w, file] of Object.entries(def.file)) {
      const p = path.join(FONT_DIR, file);
      if (fs.existsSync(p) && GlobalFonts.registerFromPath(p, `${family}@${w}`)) available.add(`${family}@${w}`);
    }
    if (def.italic) {
      const p = path.join(FONT_DIR, def.italic);
      if (fs.existsSync(p) && GlobalFonts.registerFromPath(p, `${family}@italic`)) available.add(`${family}@italic`);
    }
  }
  if (!available.size) console.error(`[polices] aucune police trouvée dans ${FONT_DIR} : les logos et visuels ne peuvent pas être rendus fidèlement.`);
  registered = true;
}

/** Graisses réellement disponibles d'une famille (pour les contrôles et les tests). */
export function availableWeights(family: string): number[] {
  ensureFonts();
  return Object.keys(CANVAS_FONTS[family]?.file ?? {}).map(Number).filter((w) => available.has(`${family}@${w}`));
}

/** Chaîne CSS « font » utilisable par canvas, avec la graisse la plus proche disponible. */
export function font(family: string, weight: number, sizePx: number, italic = false): string {
  ensureFonts();
  const def = CANVAS_FONTS[family] ?? CANVAS_FONTS.Inter;
  const name = CANVAS_FONTS[family] ? family : "Inter";
  if (italic && def.italic && available.has(`${name}@italic`)) return `${sizePx}px "${name}@italic"`;
  // Graisse la plus proche parmi les fichiers réellement chargés.
  const weights = Object.keys(def.file).map(Number).filter((w) => available.has(`${name}@${w}`)).sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight));
  // Aucune graisse chargée : jamais de police système en silence (un logo ou un visuel faux est pire qu'un échec).
  if (!weights.length) throw new Error(L(`La police « ${name} » est introuvable dans le Studio : rien n'est créé avec une autre.`, `The "${name}" font can't be found in the Studio: nothing is created with another one.`));
  return `${sizePx}px "${name}@${weights[0]}"`;
}

export function fontFile(family: string, weight = 400, italic = false): string {
  const def = CANVAS_FONTS[family] ?? CANVAS_FONTS.Inter;
  if (italic && def.italic) return path.join(FONT_DIR, def.italic);
  const weights = Object.keys(def.file).map(Number).sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight));
  return path.join(FONT_DIR, def.file[weights[0]]);
}

/**
 * Catalogue des polices réellement disponibles (éditeur visuel des publicités) : graisses chargées et fichiers.
 * Le navigateur charge les MÊMES fichiers sous les MÊMES alias (« Famille@600 ») que le rendu du serveur : l'aperçu
 * de l'éditeur et l'export utilisent exactement les mêmes polices.
 */
export function fontCatalog(): Record<string, { kind: string; weights: { weight: number; alias: string; file: string }[]; italic: { alias: string; file: string } | null }> {
  ensureFonts();
  return Object.fromEntries(
    Object.entries(CANVAS_FONTS).map(([family, def]) => [
      family,
      {
        kind: def.kind,
        weights: Object.entries(def.file)
          .map(([w, file]) => ({ weight: Number(w), alias: `${family}@${w}`, file }))
          .filter((x) => available.has(x.alias)),
        italic: def.italic && available.has(`${family}@italic`) ? { alias: `${family}@italic`, file: def.italic } : null,
      },
    ]),
  );
}

/** Fichier de police servi au navigateur (liste blanche : seulement les fichiers du catalogue). */
export function fontFileByName(name: string): string | null {
  const ok = Object.values(CANVAS_FONTS).some((d) => Object.values(d.file).includes(name) || d.italic === name);
  if (!ok || !/^[A-Za-z0-9-]+\.ttf$/.test(name)) return null;
  const p = path.join(FONT_DIR, name);
  return fs.existsSync(p) ? p : null;
}
