/**
 * Retouches ciblées du thème. L'IA (ou le moteur local) ne réécrit jamais la
 * boutique entière : elle propose des opérations précises, validées contre
 * les schémas des sections, puis appliquées sur une copie. Les éléments
 * verrouillés (validés par le client) ne sont modifiés que s'ils sont
 * explicitement visés.
 */
import { z } from "zod";
import { sectionIncompatibility } from "./section-compat";
import type { StoreKind } from "./store-kind";
import { storeProducts } from "./store-products";
import { Liquid } from "liquidjs";
import {
  cloneSpec,
  coerceSetting,
  containerOf,
  ELEMENT_PATH,
  globalSettingDefaults,
  parseSchemaBlock,
  sectionSchema,
  settingsSchema,
  withDefaults,
  type SectionInstance,
  type ThemeSpec,
} from "./spec";
import { L, uiLang } from "../i18n-server";
import { unsafeContentReason } from "./content-security";

const Position = z.object({ after: z.string().optional(), before: z.string().optional(), index: z.number().int().optional() }).optional();
const Value = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const Settings = z.record(z.string(), Value);

const SCHEME_KEYS = ["background", "surface", "text", "muted", "accent", "accent_text", "border"];

export const OpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_setting"), template: z.string(), section: z.string(), block: z.string().optional(), key: z.string(), value: Value }),
  z.object({ op: z.literal("set_global"), key: z.string(), value: Value }),
  z.object({ op: z.literal("set_scheme_color"), scheme: z.string().regex(/^[\w-]{1,40}$/), key: z.string().regex(/^[a-z0-9_]{1,40}$/), value: z.string() }),
  /** Couleurs propres à UNE section (fond, texte…) : schéma dédié copié de celui de la section, les autres sections ne changent pas. */
  /** Couleurs d'UN élément désigné dans l'aperçu (chemin fourni par la sélection) : texte et/ou fond, rien d'autre ne change. */
  z.object({ op: z.literal("element_style"), template: z.string(), section: z.string(), path: z.string().max(600), role: z.enum(["heading", "text", "button", "other"]).optional(), text: z.string().max(200).optional(), color: z.string().optional(), background: z.string().optional(), scale: z.number().min(0.8).max(1.6).optional() }),
  z.object({ op: z.literal("section_colors"), template: z.string(), section: z.string(), colors: z.record(z.string().regex(/^[a-z0-9_]{1,40}$/), z.string()) }),
  z.object({ op: z.literal("add_section"), template: z.string(), type: z.string(), settings: Settings.optional(), blocks: z.array(z.object({ type: z.string(), settings: Settings.optional() })).optional(), position: Position }),
  z.object({ op: z.literal("remove_section"), template: z.string(), section: z.string() }),
  z.object({ op: z.literal("move_section"), template: z.string(), section: z.string(), position: z.object({ after: z.string().optional(), before: z.string().optional(), index: z.number().int().optional() }) }),
  z.object({ op: z.literal("toggle_section"), template: z.string(), section: z.string(), disabled: z.boolean() }),
  /** Copie d'une section (réglages et blocs), placée juste après l'originale sauf position précisée. */
  z.object({ op: z.literal("duplicate_section"), template: z.string(), section: z.string(), position: Position }),
  z.object({ op: z.literal("replace_section"), template: z.string(), section: z.string(), type: z.string(), settings: Settings.optional(), blocks: z.array(z.object({ type: z.string(), settings: Settings.optional() })).optional() }),
  z.object({ op: z.literal("add_block"), template: z.string(), section: z.string(), type: z.string(), settings: Settings.optional(), position: Position }),
  z.object({ op: z.literal("remove_block"), template: z.string(), section: z.string(), block: z.string() }),
  z.object({ op: z.literal("move_block"), template: z.string(), section: z.string(), block: z.string(), position: z.object({ after: z.string().optional(), before: z.string().optional(), index: z.number().int().optional() }) }),
  z.object({ op: z.literal("use_media"), template: z.string(), section: z.string(), block: z.string().optional(), key: z.string(), assetId: z.string() }),
  z.object({ op: z.literal("custom_section"), type: z.string().regex(/^es-custom-[a-z0-9-]{2,40}$/), name: z.string().max(25), liquid: z.string().max(60000) }),
  z.object({ op: z.literal("lock"), template: z.string(), section: z.string(), locked: z.boolean() }),
]);
export type ThemeOp = z.infer<typeof OpSchema>;

export type ApplyContext = {
  /** Sections explicitement visées par le client (sélection dans l'aperçu ou mention). */
  targeted?: Set<string>;
  /** Résout un média de la bibliothèque pour l'ajouter aux assets du thème. */
  mediaFile?: (assetId: string) => { filename: string } | null;
  /** Le client a demandé une refonte globale : les verrous sont levés. */
  overrideLocks?: boolean;
  /**
   * Catégorie du projet (prestations de services, e-commerce, boutique spécialisée) : une section incompatible avec
   * le thème installé ou cette catégorie est refusée à l'ajout, par tous les chemins (écran, discussion, IA, serveur).
   * Absente : seules les règles liées au thème installé s'appliquent.
   */
  storeKind?: StoreKind | null;
};

export type ApplyResult = { spec: ThemeSpec; applied: string[]; rejected: { op: ThemeOp; reason: string }[] };

const lockKey = (template: string, section: string) => `${template}:${section}`;

function newId(container: { sections: Record<string, unknown> }, type: string) {
  const base = type.replace(/[^a-z0-9]/gi, "_");
  let i = 1;
  while (container.sections[`${base}_${i}`]) i++;
  return `${base}_${i}`;
}

function newBlockId(section: SectionInstance, type: string) {
  const base = type.replace(/[^a-z0-9]/gi, "_");
  let i = 1;
  while (section.blocks?.[`${base}_${i}`]) i++;
  return `${base}_${i}`;
}

function insertAt(order: string[], id: string, pos?: { after?: string; before?: string; index?: number }) {
  const without = order.filter((x) => x !== id);
  let idx = without.length;
  if (pos?.after && without.includes(pos.after)) idx = without.indexOf(pos.after) + 1;
  else if (pos?.before && without.includes(pos.before)) idx = without.indexOf(pos.before);
  else if (pos?.index !== undefined) idx = Math.max(0, Math.min(without.length, pos.index));
  without.splice(idx, 0, id);
  return without;
}

const settingDef = (spec: ThemeSpec, type: string, blockType: string | null, key: string) => { const s = sectionSchema(spec, type); return (blockType ? s?.blocks.find((b) => b.type === blockType)?.settings : s?.settings)?.find((d) => d.id === key); };
function validateSettings(spec: ThemeSpec, type: string, blockType: string | null, values: Record<string, unknown> | undefined): { settings: Record<string, unknown>; errors: string[] } {
  const schema = sectionSchema(spec, type);
  const defs = blockType ? schema?.blocks.find((b) => b.type === blockType)?.settings ?? [] : schema?.settings ?? [];
  const out: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const [k, v] of Object.entries(values ?? {})) {
    const def = defs.find((d) => d.id === k);
    if (!def) {
      errors.push(L(`réglage inconnu « ${k} » pour ${blockType ? `le bloc ${blockType}` : `la section ${type}`}`, `unknown setting "${k}" for ${blockType ? `block ${blockType}` : `section ${type}`}`));
      continue;
    }
    const c = coerceSetting(def, v);
    if (c.ok) out[k] = c.value;
    else errors.push(c.reason);
  }
  if (["purchase-offers", "featured-purchase"].includes(type) && blockType === null && values && Object.hasOwn(values, "product")) {
    const product = storeProducts(spec).find((p) => p.handle === values.product);
    if (values.product && !product?.contentTarget) errors.push(L("Produit absent du catalogue identifié.", "Product not found in the identified catalog."));
    else out.product_target = product?.contentTarget ?? "";
  }
  if (blockType === "threshold_gift" && values && Object.hasOwn(values, "gift_product")) {
    const product = storeProducts(spec).find((p) => p.handle === values.gift_product);
    if (values.gift_product && !product?.contentTarget) errors.push(L("Cadeau absent du catalogue identifié.", "Gift not found in the identified catalog."));
    else out.gift_target = product?.contentTarget ?? "";
  }
  return { settings: out, errors };
}

const liquidCheck = new Liquid({ strictFilters: false, parseLimit: 1_000_000 });
/** Taille maximale d'une plage littérale `(a..b)` dans une section écrite à la main. */
export const MAX_LITERAL_RANGE = 1000;

/**
 * Script chargé depuis l'extérieur du thème : `<script src>` qui n'est pas un fichier du thème (`{{ 'x.js' | asset_url }}`),
 * adresse sans protocole (`//…`), `data:`/`blob:`, `script_tag` d'une adresse, import dynamique, script créé par le code.
 */
export function hasExternalScript(liquid: string): boolean {
  // Seul un fichier du thème est permis : src="{{ 'fichier.js' | asset_url }}".
  for (const m of liquid.matchAll(/<script\b[^>]*?\bsrc\s*=\s*/gi)) {
    const rest = liquid.slice(m.index! + m[0].length, m.index! + m[0].length + 200);
    if (!/^["']?\{\{-?\s*["'][\w.-]+["']\s*\|\s*asset_url\s*-?\}\}["']?[\s>]/.test(rest)) return true;
  }
  if (/['"](?:https?:)?\/\/[^'"]*['"]\s*\|\s*script_tag/i.test(liquid)) return true;
  if (/\bimport\s*\(|\bimportScripts\s*\(|createElement\s*\(\s*["'`]script["'`]\s*\)/i.test(liquid)) return true;
  return false;
}

export function validateCustomSection(liquid: string): string | null {
  const schema = (() => {
    try {
      return parseSchemaBlock(liquid);
    } catch (e) {
      return L(`les réglages de la section sont mal écrits : ${(e as Error).message}`, `the section's settings are badly written: ${(e as Error).message}`);
    }
  })();
  if (!schema) return L("il manque les réglages de la section", "the section's settings are missing");
  if (typeof schema === "string") return schema;
  if (!schema.name || schema.name.length > 25) return L("le nom de la section doit faire 25 caractères au plus", "the section's name must be 25 characters at most");
  if (hasExternalScript(liquid)) return L("les scripts externes ne sont pas autorisés dans les sections générées", "external scripts aren't allowed in generated sections");
  const active=unsafeContentReason(liquid,true);
  if(active)return active;
  // Plages littérales démesurées ((1..100000), boucles imbriquées) : refusées avant même l'aperçu.
  for (const m of liquid.matchAll(/\(\s*(-?\d+)\s*\.\.\s*(-?\d+)\s*\)/g)) {
    if (Math.abs(Number(m[2]) - Number(m[1])) > MAX_LITERAL_RANGE) return L(`plage de boucle trop grande (${m[0]}) : ${MAX_LITERAL_RANGE} éléments au plus`, `loop range too large (${m[0]}): ${MAX_LITERAL_RANGE} items at most`);
  }
  if (liquid.length > 200_000) return L("section trop longue (200 000 caractères au plus)", "section too long (200,000 characters at most)");
  if (/\beval\s*\(|new\s+Function\s*\(|document\.cookie/i.test(liquid)) return L("code JavaScript non autorisé (eval, Function, cookies)", "JavaScript code not allowed (eval, Function, cookies)");
  try {
    const stripped = liquid
      .replace(/\{%-?\s*schema\s*-?%\}[\s\S]*?\{%-?\s*endschema\s*-?%\}/, "")
      .replace(/\{%-?\s*(stylesheet|javascript)\s*-?%\}[\s\S]*?\{%-?\s*end\1\s*-?%\}/g, "")
      .replace(/\{%-?\s*style\s*-?%\}/g, "<style>")
      .replace(/\{%-?\s*endstyle\s*-?%\}/g, "</style>")
      .replace(/\{%-?\s*form\b[^%]*%\}/g, "")
      .replace(/\{%-?\s*endform\s*-?%\}/g, "")
      // Pagination de Shopify (page boutique, journal, recherche) : balise standard, que l'aperçu du Studio sait rendre.
      .replace(/\{%-?\s*paginate\b[^%]*%\}/g, "")
      .replace(/\{%-?\s*endpaginate\s*-?%\}/g, "")
      .replace(/\{%-?\s*render\s+block\s*-?%\}/g, "");
    liquidCheck.parse(stripped);
  } catch (e) {
    return L(`le code de la section contient une erreur : ${(e as Error).message.split("\n")[0]}`, `the section's code contains an error: ${(e as Error).message.split("\n")[0]}`);
  }
  return null;
}

/** Contraste WCAG entre deux couleurs #RRGGBB. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function applyOps(input: ThemeSpec, ops: ThemeOp[], ctx: ApplyContext = {}): ApplyResult {
  const spec = cloneSpec(input);
  const applied: string[] = [];
  const rejected: { op: ThemeOp; reason: string }[] = [];
  const locked = new Set(spec.locks);
  const isLocked = (template: string, section: string) => !ctx.overrideLocks && locked.has(lockKey(template, section)) && !ctx.targeted?.has(lockKey(template, section));

  for (const op of ops) {
    const reject = (reason: string) => rejected.push({ op, reason });
    try {
      switch (op.op) {
        case "set_global": {
          if (!ctx.overrideLocks && locked.has("settings") && !ctx.targeted?.has("settings")) {
            reject(L("les réglages généraux sont verrouillés", "the theme settings are locked"));
            break;
          }
          const def = settingsSchema(spec, uiLang()).flatMap((g) => g.settings ?? []).find((s) => s.id === op.key);
          if (!def || def.type === "color_scheme_group") {
            reject(L(`réglage général inconnu « ${op.key} »`, `unknown theme setting "${op.key}"`));
            break;
          }
          const c = coerceSetting(def, op.value);
          if (!c.ok) {
            reject(c.reason);
            break;
          }
          spec.settings[op.key] = c.value;
          applied.push(L(`Réglage général « ${def.label ?? op.key} » mis à jour`, `Theme setting "${def.label ?? op.key}" updated`));
          break;
        }
        case "set_scheme_color": {
          if (!/^#[0-9a-fA-F]{6}$/.test(op.value)) {
            reject(L("couleur attendue au format #RRGGBB", "color expected in #RRGGBB format"));
            break;
          }
          const schemes = (spec.settings.color_schemes ?? {}) as Record<string, { settings: Record<string, string> }>;
          if (!schemes[op.scheme]) {
            reject(L(`le jeu de couleurs « ${op.scheme} » n'existe pas`, `the color set "${op.scheme}" doesn't exist`));
            break;
          }
          // Nos thèmes : clés connues. Thème importé : seulement les couleurs que ses schémas définissent déjà.
          const known = spec.imported ? typeof schemes[op.scheme].settings[op.key] === "string" : SCHEME_KEYS.includes(op.key);
          if (!known) {
            reject(L(`couleur « ${op.key} » inconnue dans ce thème`, `color “${op.key}” is unknown in this theme`));
            break;
          }
          schemes[op.scheme].settings[op.key] = op.value.toUpperCase();
          applied.push(L(`Couleur ${op.key} du ${op.scheme} → ${op.value.toUpperCase()}`, `${op.scheme} ${op.key} color → ${op.value.toUpperCase()}`));
          break;
        }
        case "element_style": {
          const c = containerOf(spec, op.template);
          if (!c?.sections[op.section]) {
            reject(L(`section ${op.section} introuvable dans ${op.template}`, `section ${op.section} not found in ${op.template}`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          if (!ELEMENT_PATH.test(op.path)) {
            reject(L("l'élément désigné est introuvable sur la page", "the selected element can't be found on the page"));
            break;
          }
          const hex = (v?: string) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : undefined);
          if ((op.color && !hex(op.color)) || (op.background && !hex(op.background)) || (!op.color && !op.background && !op.scale)) {
            reject(L("couleur attendue au format #RRGGBB (ou une taille « scale » entre 0,8 et 1,6)", "color expected in #RRGGBB format (or a « scale » between 0.8 and 1.6)"));
            break;
          }
          const list = (spec.elementStyles ??= []);
          const i = list.findIndex((e) => e.template === op.template && e.section === op.section && e.path === op.path);
          const prev = i >= 0 ? list[i] : undefined;
          const next = { template: op.template, section: op.section, path: op.path, role: op.role ?? prev?.role ?? "other", text: op.text ?? prev?.text, color: hex(op.color) ?? prev?.color, background: hex(op.background) ?? prev?.background, scale: op.scale ?? prev?.scale };
          // Bouton recoloré sans couleur de texte : texte lisible garanti.
          if (next.role === "button" && next.background && !hex(op.color) && (!next.color || contrast(next.color, next.background) < 4.5)) next.color = contrast("#111111", next.background) >= contrast("#FFFFFF", next.background) ? "#111111" : "#FFFFFF";
          if (i >= 0) list[i] = next;
          else list.push(next);
          applied.push(L(`Élément « ${(next.text ?? op.path).slice(0, 40)} » (lui seul) : ${[next.color && `texte ${next.color}`, next.background && `fond ${next.background}`, next.scale && `taille ×${next.scale}`].filter(Boolean).join(", ")}`, `Element "${(next.text ?? op.path).slice(0, 40)}" (only): ${[next.color && `text ${next.color}`, next.background && `background ${next.background}`, next.scale && `size ×${next.scale}`].filter(Boolean).join(", ")}`));
          break;
        }
        case "section_colors": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!c || !s) {
            reject(L(`section ${op.section} introuvable dans ${op.template}`, `section ${op.section} not found in ${op.template}`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          const schemes = (spec.settings.color_schemes ?? {}) as Record<string, { settings: Record<string, string> }>;
          const current = typeof s.settings.color_scheme === "string" && schemes[s.settings.color_scheme] ? s.settings.color_scheme : schemes["scheme-1"] ? "scheme-1" : Object.keys(schemes)[0];
          if (!current) {
            reject(L("ce thème n'a pas de jeux de couleurs", "this theme has no color sets"));
            break;
          }
          const bad = Object.entries(op.colors).find(([k, v]) => !/^#[0-9a-fA-F]{6}$/.test(v) || (spec.imported ? typeof schemes[current].settings[k] !== "string" : !SCHEME_KEYS.includes(k)));
          if (bad || !Object.keys(op.colors).length) {
            reject(L(`cette couleur n'est pas correcte pour la section (${bad?.[0] ?? "aucune"})`, `this color isn't correct for the section (${bad?.[0] ?? "none"})`));
            break;
          }
          const own = `es-${op.section}`.replace(/[^\w-]/g, "-").slice(0, 40);
          if (!schemes[own]) schemes[own] = { settings: { ...schemes[current].settings } };
          const target = schemes[own].settings;
          for (const [k, v] of Object.entries(op.colors)) target[k] = v.toUpperCase();
          // Fond changé sans couleur de texte : texte lisible garanti (noir ou blanc selon le contraste).
          if (op.colors.background && !op.colors.text && typeof target.text === "string" && contrast(target.text, target.background) < 4.5) {
            target.text = contrast("#111111", target.background) >= contrast("#FFFFFF", target.background) ? "#111111" : "#FFFFFF";
          }
          // Native schemes reuse accents in headings/outline buttons and surface in cards.
          // A new background must not silently make these inherited colours unreadable.
          // Keep explicitly requested values exact; imported schemes have unknown roles.
          if (op.colors.background && !spec.imported) {
            const hex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
            const readable = (fg: string, bg: string) => contrast(fg, bg) >= 4.5;
            const ink = (bg: string) => contrast('#111111', bg) >= contrast('#FFFFFF', bg) ? '#111111' : '#FFFFFF';
            for (const role of ['text', 'muted', 'accent']) {
              if (!op.colors[role] && hex(target[role]) && !readable(target[role], target.background)) target[role] = ink(target.background);
            }
            if (!op.colors.surface && hex(target.surface) && ['text', 'muted', 'accent'].some(role => hex(target[role]) && !readable(target[role], target.surface))) target.surface = target.background;
            if (!op.colors.accent_text && hex(target.accent_text) && hex(target.accent) && !readable(target.accent_text, target.accent)) target.accent_text = ink(target.accent);
          }
          spec.settings.color_schemes = schemes as any;
          s.settings.color_scheme = own;
          applied.push(L(`Couleurs de la section ${op.section} (elle seule) : ${Object.entries(op.colors).map(([k, v]) => `${k} ${v.toUpperCase()}`).join(", ")}`, `Colors of section ${op.section} (only): ${Object.entries(op.colors).map(([k, v]) => `${k} ${v.toUpperCase()}`).join(", ")}`));
          break;
        }
        case "set_setting":
        case "use_media": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!c || !s) {
            reject(L(`section ${op.section} introuvable dans ${op.template}`, `section ${op.section} not found in ${op.template}`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          let key = op.key;
          let value: unknown = op.op === "set_setting" ? op.value : null;
          if (op.op === "use_media" && spec.imported) {
            reject(L("thème importé : ses images sont hébergées par Shopify. Importez l'image dans Shopify (Contenu › Fichiers) puis choisissez-la dans l'éditeur de thème Shopify", "imported theme: its images are hosted by Shopify. Upload the image in Shopify (Content › Files), then pick it in the Shopify theme editor"));
            break;
          }
          if (op.op === "use_media") {
            const file = ctx.mediaFile?.(op.assetId);
            if (!file) {
              reject(L("média introuvable dans la bibliothèque du projet", "media not found in the project library"));
              break;
            }
            spec.files[file.filename] = op.assetId;
            if (!key.endsWith("_asset")) key = `${key}_asset`;
            value = file.filename;
          }
          const target = op.block ? s.blocks?.[op.block] : s;
          if (!target) {
            reject(L(`bloc ${op.block} introuvable`, `block ${op.block} not found`));
            break;
          }
          // Vidé, un nombre ou une couleur reprend sa valeur d'origine : « rien » n'est ni zéro ni noir.
          if (op.op === "set_setting" && (value === null || value === "") && /^(number|range|color)$/.test(settingDef(spec, s.type, op.block ? target.type : null, key)?.type ?? "")) {
            if (!Object.hasOwn(target.settings, key)) break;
            const { [key]: _vide, ...reste } = target.settings;
            target.settings = reste;
            applied.push(L(`${op.block ? `Bloc ${op.block}` : `Section ${op.section}`} : « ${key} » comme à l'origine`, `${op.block ? `Block ${op.block}` : `Section ${op.section}`}: "${key}" back to the original`));
            break;
          }
          const v = validateSettings(spec, s.type, op.block ? target.type : null, { [key]: value });
          if (v.errors.length) {
            reject(v.errors.join(" ; "));
            break;
          }
          if (Object.entries(v.settings).every(([k, value]) => JSON.stringify(target.settings[k]) === JSON.stringify(value))) break;
          target.settings = { ...target.settings, ...v.settings };
          applied.push(L(`${op.block ? `Bloc ${op.block}` : `Section ${op.section}`} : « ${key} » mis à jour`, `${op.block ? `Block ${op.block}` : `Section ${op.section}`}: "${key}" updated`));
          break;
        }
        case "add_section": {
          const c = containerOf(spec, op.template);
          if (!c) {
            reject(L(`la page « ${op.template} » n'existe pas`, `the "${op.template}" page doesn't exist`));
            break;
          }
          const schema = sectionSchema(spec, op.type);
          if (!schema) {
            reject(L(`type de section inconnu « ${op.type} »`, `unknown section type "${op.type}"`));
            break;
          }
          {
            const why = sectionIncompatibility(spec, op.type, ctx.storeKind ?? null, uiLang());
            if (why) {
              reject(L(`section « ${op.type} » incompatible : ${why}`, `section "${op.type}" incompatible: ${why}`));
              break;
            }
          }
          const group = op.template.startsWith("group:") ? op.template.slice(6) : null;
          if (group && !schema.enabled_on?.groups?.includes(group) && !op.type.startsWith("es-custom-")) {
            reject(L(`la section ${op.type} n'est pas prévue pour le groupe ${group}`, `section ${op.type} isn't meant for the ${group} group`));
            break;
          }
          if (!group && schema.enabled_on?.groups?.length) {
            reject(L(`la section ${op.type} est réservée à l'en-tête ou au pied de page`, `section ${op.type} is only for the header or footer`));
            break;
          }
          const v = validateSettings(spec, op.type, null, op.settings);
          const sid = newId(c, op.type);
          // Thème importé : valeurs par défaut écrites (traduites), comme le fait l'éditeur Shopify à l'ajout.
          const inst: SectionInstance = { type: op.type, settings: spec.imported ? withDefaults(schema.settings, v.settings) : v.settings };
          const errors = [...v.errors];
          // Sans blocs précisés : ceux du préréglage de la section (comme l'éditeur Shopify).
          const presetBlocks = ((schema.presets?.[0] as { blocks?: { type: string; settings?: Record<string, unknown> }[] } | undefined)?.blocks ?? []).filter((b) => !b.type.startsWith("@"));
          const wanted = op.blocks ?? presetBlocks;
          if (wanted.length) {
            inst.blocks = {};
            inst.block_order = [];
            for (const b of wanted) {
              if (!schema.blocks.some((x) => x.type === b.type)) {
                errors.push(L(`bloc « ${b.type} » inconnu`, `unknown block "${b.type}"`));
                continue;
              }
              const bv = validateSettings(spec, op.type, b.type, b.settings);
              errors.push(...bv.errors);
              const bid = newBlockId(inst, b.type);
              inst.blocks[bid] = { type: b.type, settings: spec.imported ? withDefaults(schema.blocks.find((x) => x.type === b.type)?.settings, bv.settings) : bv.settings };
              inst.block_order.push(bid);
            }
          }
          c.sections[sid] = inst;
          c.order = insertAt(c.order, sid, op.position);
          const label = sectionSchema(spec, op.type, uiLang())?.name ?? schema.name;
          applied.push(L(`Section « ${label} » ajoutée (${sid})${errors.length ? ` — ignoré : ${errors.join(" ; ")}` : ""}`, `Section "${label}" added (${sid})${errors.length ? ` — ignored: ${errors.join("; ")}` : ""}`));
          break;
        }
        case "remove_section": {
          const c = containerOf(spec, op.template);
          if (!c?.sections[op.section]) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          if (/^main-/.test(c.sections[op.section].type)) {
            reject(L("la section principale d'une page ne peut pas être supprimée", "a page's main section can't be removed"));
            break;
          }
          delete c.sections[op.section];
          c.order = c.order.filter((x) => x !== op.section);
          applied.push(L(`Section ${op.section} supprimée`, `Section ${op.section} removed`));
          break;
        }
        case "move_section": {
          const c = containerOf(spec, op.template);
          if (!c?.sections[op.section]) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          c.order = insertAt(c.order, op.section, op.position);
          applied.push(L(`Section ${op.section} déplacée`, `Section ${op.section} moved`));
          break;
        }
        case "toggle_section": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!s) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          s.disabled = op.disabled || undefined;
          applied.push(L(`Section ${op.section} ${op.disabled ? "masquée" : "affichée"}`, `Section ${op.section} ${op.disabled ? "hidden" : "shown"}`));
          break;
        }
        case "duplicate_section": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!c || !s) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          if (op.template.startsWith("group:")) {
            reject(L("l'en-tête et le pied de page ne se dupliquent pas", "the header and footer can't be duplicated"));
            break;
          }
          if (s.type.startsWith("main-")) {
            reject(L(`la section principale ${s.type} est unique sur sa page`, `the main section ${s.type} is unique on its page`));
            break;
          }
          const sid = newId(c, s.type);
          const copy = JSON.parse(JSON.stringify(s)) as SectionInstance;
          delete (copy as { locked?: boolean }).locked;
          c.sections[sid] = copy;
          c.order = [...c.order, sid];
          c.order = insertAt(c.order, sid, op.position ?? { after: op.section });
          applied.push(L(`Section ${op.section} dupliquée (${sid})`, `Section ${op.section} duplicated (${sid})`));
          break;
        }
        case "replace_section": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!c || !s) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          const schema = sectionSchema(spec, op.type);
          if (!schema) {
            reject(L(`type de section inconnu « ${op.type} »`, `unknown section type "${op.type}"`));
            break;
          }
          {
            const why = sectionIncompatibility(spec, op.type, ctx.storeKind ?? null, uiLang());
            if (why) {
              reject(L(`section « ${op.type} » incompatible : ${why}`, `section "${op.type}" incompatible: ${why}`));
              break;
            }
          }
          // Conserve les réglages compatibles (titres, textes, images) pour ne rien perdre.
          const carry: Record<string, unknown> = {};
          for (const def of schema.settings) if (def.id && def.id in s.settings) carry[def.id] = s.settings[def.id];
          const v = validateSettings(spec, op.type, null, { ...carry, ...(op.settings ?? {}) });
          const inst: SectionInstance = { type: op.type, settings: v.settings };
          // Sans blocs précisés : ceux du préréglage de la section (comme l'éditeur Shopify).
          const presetBlocks = ((schema.presets?.[0] as { blocks?: { type: string; settings?: Record<string, unknown> }[] } | undefined)?.blocks ?? []).filter((b) => !b.type.startsWith("@"));
          const wanted = op.blocks ?? presetBlocks;
          if (wanted.length) {
            inst.blocks = {};
            inst.block_order = [];
            for (const b of wanted) {
              if (!schema.blocks.some((x) => x.type === b.type)) continue;
              const bv = validateSettings(spec, op.type, b.type, b.settings);
              const bid = newBlockId(inst, b.type);
              inst.blocks[bid] = { type: b.type, settings: bv.settings };
              inst.block_order.push(bid);
            }
          } else if (s.blocks && schema.blocks.length) {
            inst.blocks = {};
            inst.block_order = [];
            for (const bid of s.block_order ?? Object.keys(s.blocks)) {
              const b = s.blocks[bid];
              if (b && schema.blocks.some((x) => x.type === b.type)) {
                inst.blocks[bid] = b;
                inst.block_order.push(bid);
              }
            }
          }
          c.sections[op.section] = inst;
          applied.push(L(`Section ${op.section} refaite en « ${sectionSchema(spec, op.type, uiLang())?.name ?? schema.name} »`, `Section ${op.section} rebuilt as "${sectionSchema(spec, op.type, uiLang())?.name ?? schema.name}"`));
          break;
        }
        case "add_block": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!s) {
            reject(L(`section ${op.section} introuvable`, `section ${op.section} not found`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          const schema = sectionSchema(spec, s.type);
          const bs = schema?.blocks.find((b) => b.type === op.type);
          if (!bs) {
            reject(L(`bloc « ${op.type} » non disponible dans ${s.type}`, `block "${op.type}" isn't available in ${s.type}`));
            break;
          }
          const count = Object.keys(s.blocks ?? {}).length;
          if (schema?.max_blocks && count >= schema.max_blocks) {
            reject(L(`la section accepte au plus ${schema.max_blocks} blocs`, `the section accepts at most ${schema.max_blocks} blocks`));
            break;
          }
          const v = validateSettings(spec, s.type, op.type, op.settings);
          s.blocks ??= {};
          s.block_order ??= Object.keys(s.blocks);
          const bid = newBlockId(s, op.type);
          s.blocks[bid] = { type: op.type, settings: v.settings };
          s.block_order = insertAt(s.block_order, bid, op.position);
          const blockLabel = sectionSchema(spec, s.type, uiLang())?.blocks.find((b) => b.type === op.type)?.name ?? bs.name ?? op.type;
          applied.push(L(`Bloc « ${blockLabel} » ajouté à ${op.section}`, `Block "${blockLabel}" added to ${op.section}`));
          break;
        }
        case "remove_block": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!s?.blocks?.[op.block]) {
            reject(L(`bloc ${op.block} introuvable`, `block ${op.block} not found`));
            break;
          }
          if (isLocked(op.template, op.section)) {
            reject(L(`la section ${op.section} est validée et verrouillée`, `section ${op.section} is approved and locked`));
            break;
          }
          delete s.blocks[op.block];
          s.block_order = (s.block_order ?? []).filter((x) => x !== op.block);
          applied.push(L(`Bloc ${op.block} supprimé`, `Block ${op.block} removed`));
          break;
        }
        case "move_block": {
          const c = containerOf(spec, op.template);
          const s = c?.sections[op.section];
          if (!s?.blocks?.[op.block]) {
            reject(L(`bloc ${op.block} introuvable`, `block ${op.block} not found`));
            break;
          }
          s.block_order = insertAt(s.block_order ?? Object.keys(s.blocks), op.block, op.position);
          applied.push(L(`Bloc ${op.block} déplacé`, `Block ${op.block} moved`));
          break;
        }
        case "custom_section": {
          const err = validateCustomSection(op.liquid);
          if (err) {
            reject(err);
            break;
          }
          spec.customSections[op.type] = { name: op.name, liquid: op.liquid };
          applied.push(L(`Section sur mesure « ${op.name} » enregistrée`, `Custom section "${op.name}" saved`));
          break;
        }
        case "lock": {
          const key = lockKey(op.template, op.section);
          spec.locks = op.locked ? [...new Set([...spec.locks, key])] : spec.locks.filter((k) => k !== key);
          applied.push(L(`${op.section} ${op.locked ? "verrouillée" : "déverrouillée"}`, `${op.section} ${op.locked ? "locked" : "unlocked"}`));
          break;
        }
      }
    } catch (e) {
      reject((e as Error).message);
    }
  }
  return { spec, applied, rejected };
}

/** Contrôles structurels avant enregistrement d'une version. */
export function validateSpec(spec: ThemeSpec): string[] {
  const problems: string[] = [];
  // Thème importé : ses pages peuvent être des gabarits Liquid (conservés tels quels), seuls les JSON sont dans le spec.
  for (const key of spec.imported ? [] : ["index", "product", "collection", "cart", "search", "404", "page", "list-collections"]) {
    if (!spec.templates[key]) problems.push(L(`il manque une page indispensable : ${key}`, `an essential page is missing: ${key}`));
  }
  for (const [where, c] of [...Object.entries(spec.templates), ...Object.entries(spec.groups).map(([g, j]) => [`group:${g}`, j] as const)]) {
    for (const id of c.order) {
      const s = c.sections[id];
      if (!s) {
        problems.push(L(`${where} : l'ordre référence une section absente (${id})`, `${where}: the order references a missing section (${id})`));
        continue;
      }
      if (!sectionSchema(spec, s.type)) problems.push(L(`${where} : type de section inconnu ${s.type}`, `${where}: unknown section type ${s.type}`));
    }
  }
  // Thème importé : ses propres règles s'appliquent (sections et polices propres au thème du client).
  if (spec.imported) return problems;
  // Une fiche produit vend : elle garde la section Produit du Studio, ou (thème sur mesure à tenue) une section du
  // projet qui porte un vrai formulaire d'achat de Shopify.
  const sells = (t: ThemeSpec["templates"][string]) => t.order.some((id) => t.sections[id]?.type === "main-product" || /\{%-?\s*form 'product'/.test(spec.customSections?.[t.sections[id]?.type ?? ""]?.liquid ?? ""));
  if (!spec.templates.product || !sells(spec.templates.product)) problems.push(L("la fiche produit doit contenir la section Produit", "the product page must contain the Product section"));
  // Mises en page propres à un produit : elles gardent toujours la section Produit (prix, variantes, achat du catalogue).
  for (const [key, t] of Object.entries(spec.templates)) {
    if (key.startsWith("product.") && !sells(t)) problems.push(L(`la mise en page produit « ${key.slice(8)} » doit contenir la section Produit`, `product layout "${key.slice(8)}" must contain the Product section`));
  }
  const defaults = globalSettingDefaults();
  for (const k of ["type_heading_font", "type_body_font"]) if (!spec.settings[k] && !defaults[k]) problems.push(L(`police manquante : ${k}`, `missing font: ${k}`));
  return problems;
}

/** Résumé lisible de la structure (fourni à l'IA et affiché dans le studio). */
export function outline(spec: ThemeSpec, templates: string[] = ["group:header", "index", "product", "group:footer"]): string {
  const lines: string[] = [];
  for (const t of templates) {
    const c = containerOf(spec, t);
    if (!c) continue;
    lines.push(`## ${t}`);
    for (const id of c.order) {
      const s = c.sections[id];
      if (!s) continue;
      const schema = sectionSchema(spec, s.type);
      const lock = spec.locks.includes(lockKey(t, id)) ? " [VERROUILLÉE]" : "";
      const hidden = s.disabled ? " [MASQUÉE]" : "";
      const textual = Object.entries(s.settings)
        .filter(([, v]) => typeof v === "string" && v && String(v).length < 140)
        .slice(0, 6)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join(", ");
      lines.push(`- ${id} (${s.type} · ${schema?.name ?? "?"})${lock}${hidden} ${textual}`);
      for (const bid of s.block_order ?? []) {
        const b = s.blocks?.[bid];
        if (!b) continue;
        const bt = Object.entries(b.settings).filter(([, v]) => typeof v === "string" && v).slice(0, 3).map(([k, v]) => `${k}=${JSON.stringify(String(v).slice(0, 80))}`).join(", ");
        lines.push(`    · ${bid} (${b.type}) ${bt}`);
      }
    }
  }
  return lines.join("\n");
}
