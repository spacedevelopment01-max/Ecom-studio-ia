/**
 * LE BADGE « Fait avec E-COM STUDIO IA » (23 décembre 2026 ; idée prise par le propriétaire, référence partie 15) : en bas du site
 * du client, une petite constellation, la vraie forme de SON projet, et la phrase. Éteint par défaut : c'est lui qui l'allume, à côté
 * de « Ouvrir aux visites ». Il mène à sa constellation s'il l'a ouverte, sinon à l'accueil du Studio : l'adresse, elle, ne change
 * jamais, c'est la page `/ciel/<clé>` qui décide au moment du clic. Un site déjà installé dans sa boutique reste donc juste.
 *
 * Posé au rendu, jamais dans le thème enregistré : l'aperçu, le site hébergé et le thème envoyé à Shopify, WooCommerce ou PrestaShop
 * disent toujours ce qu'il a choisi. Une pastille à son propre fond, donc lisible sur un pied de page clair comme sombre, et à sa
 * place dans la page : elle ne flotte pas, elle ne recouvre jamais un bouton. Un dessin fixe, sans script ni image à charger.
 */
import { json, one, run } from "../db";
import { cleDuProjet, formeDuProjet } from "../ciel/constellations";
import { silhouette, type Forme } from "../ciel/forme";
import { soleilDe } from "../ciel/vue";
import { appUrl } from "../settings";
import type { ThemeSpec } from "../theme/spec";

export const PHRASE_DU_BADGE = { fr: "Fait avec E-COM STUDIO IA", en: "Made with E-COM STUDIO IA" } as const;
const MARQUE = "data-badge-studio", TYPE = "es-custom-badge-studio", HEX = /^#[0-9a-f]{3,8}$/i;

type Ligne = { badge_studio: number; brand_json: string | null; settings_json: string | null };
const ligne = (projectId: string) => one<Ligne>("SELECT badge_studio, brand_json, settings_json FROM projects WHERE id=?", projectId);
export const badgeAllume = (projectId: string): boolean => !!ligne(projectId)?.badge_studio;
/** Le propriétaire l'allume ou l'éteint. Faux : ce projet n'est pas à lui. */
export const allumerLeBadge = (userId: string, projectId: string, oui: boolean): boolean => run("UPDATE projects SET badge_studio=? WHERE id=? AND user_id=? AND archived=0", oui ? 1 : 0, projectId, userId).changes === 1;

/** Sa constellation en tout petit : ses branches, ses neuf étoiles, et le cœur à la couleur de sa marque. Moins de deux mille signes. */
export function petiteConstellation(forme: Forme, coeur: string): string {
  const pts = silhouette(forme), tous = [{ x: 0, y: 0 }, ...pts], xs = tous.map((p) => p.x), ys = tous.map((p) => p.y);
  const l = Math.max(...xs) - Math.min(...xs) || 1, h = Math.max(...ys) - Math.min(...ys) || 1, k = Math.min(25 / l, 17 / h);
  const X = (x: number) => (15 + (x - (Math.max(...xs) + Math.min(...xs)) / 2) * k).toFixed(1), Y = (y: number) => (11 + (y - (Math.max(...ys) + Math.min(...ys)) / 2) * k).toFixed(1);
  const traits = forme.map((b, i) => { const o = b.parent < 0 ? { x: 0, y: 0 } : pts[b.parent]; return `M${X(o.x)} ${Y(o.y)}L${X(pts[i].x)} ${Y(pts[i].y)}`; }).join("");
  return `<svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true" focusable="false" style="flex:none;display:block"><path d="${traits}" fill="none" stroke="#9db4ff" stroke-opacity=".6" stroke-width=".7"/>${pts.map((p, i) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(0.75 + Math.min(1.5, forme[i].s) * 0.35).toFixed(1)}" fill="#eef1ff"/>`).join("")}<circle cx="${X(0)}" cy="${Y(0)}" r="3.6" fill="${coeur}" fill-opacity=".3"/><circle cx="${X(0)}" cy="${Y(0)}" r="1.9" fill="${coeur}"/></svg>`;
}

/**
 * Ce que le style écrit sur la pastille ne peut pas dire seul. Certains pieds de page ajoutent une flèche après chaque lien : pas après
 * celui-ci. Celui « à grands liens » range tout en colonnes sur ordinateur : le badge prend sa propre ligne en dessous, dans une place
 * qui lui est faite.
 */
const GRANDS_LIENS = '.tn-pied[data-tn-c="liens-en-grand"]:has(>[data-badge-studio])';
const FEUILLE = `<style>[data-badge-studio] a::before,[data-badge-studio] a::after{content:none!important}@media(min-width:760px){${GRANDS_LIENS}{position:relative;padding-bottom:92px!important}${GRANDS_LIENS}>[data-badge-studio]{position:absolute;left:0;right:0;bottom:12px}}</style>`;

/** Le badge de ce projet, ou rien s'il ne l'a pas allumé. */
export const leBadge = (projectId: string, langue?: "fr" | "en" | null): string => (badgeAllume(projectId) ? apercuDuBadge(projectId, langue) : "");
/** Le badge tel qu'il sera, même éteint : pour le montrer à son propriétaire avant qu'il décide. */
export function apercuDuBadge(projectId: string, langue?: "fr" | "en" | null): string {
  const p = ligne(projectId);
  if (!p) return "";
  const couleurs = Object.values(json<{ palette?: Record<string, unknown> }>(p.brand_json ?? "{}", {}).palette ?? {}).filter((c): c is string => typeof c === "string" && HEX.test(c));
  const lang = langue ?? (json<{ language?: string }>(p.settings_json ?? "{}", {}).language === "en" ? "en" : "fr"), adresse = `${appUrl()}/ciel/${cleDuProjet(projectId)}`;
  return `${FEUILLE}<p class="tn-badge-studio" ${MARQUE} style="grid-column:1/-1;flex:1 1 100%;box-sizing:border-box;width:100%;max-width:none;margin:0;padding:16px 16px 20px;text-align:center;line-height:1"><a href="${adresse}" target="_blank" rel="noopener nofollow" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;max-width:100%;min-height:0;margin:0;padding:6px 14px 6px 9px;border-radius:999px;background:#0b1636;border:1px solid rgba(157,180,255,.5);color:#eef1ff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:12px;font-weight:500;font-style:normal;line-height:1.3;letter-spacing:0;text-transform:none;text-decoration:none;white-space:nowrap;opacity:1">${petiteConstellation(formeDuProjet(projectId), soleilDe(couleurs)?.[0] ?? "#fff1d6")}<span style="color:inherit">${PHRASE_DU_BADGE[lang]}</span></a></p>`;
}

/** Un pied de page de SINA (`tenue-coque.ts` et ses voisins), jamais la signature d'un témoignage écrite avec la même balise. */
const PIED_SINA = /<footer\b[^>]*\bclass="tn tn-pied/;
/** Sur une page déjà écrite : à la fin de chaque pied de page de SINA, comme le lien de rétractation. */
export function avecLeBadge(html: string, projectId: string): string {
  const b = html.includes(MARQUE) ? "" : leBadge(projectId);
  if (!b) return html;
  return PIED_SINA.test(html) ? html.replace(/<\/footer>/g, () => `${b}</footer>`) : html.replace(/<\/body>/, () => `${b}</body>`);
}

/** Dans un thème : à la fin du pied de page de SINA quand il y en a un, sinon juste après le pied de page du thème. */
export function avecLeBadgeDuTheme(spec: ThemeSpec, projectId: string): ThemeSpec {
  const b = leBadge(projectId, spec.language === "en" ? "en" : "fr"), sections = Object.entries(spec.customSections ?? {});
  if (!b || sections.some(([, s]) => s.liquid.includes(MARQUE))) return spec;
  const pieds = sections.filter(([, s]) => PIED_SINA.test(s.liquid) && s.liquid.includes("</footer>"));
  if (pieds.length) return { ...spec, customSections: { ...spec.customSections, ...Object.fromEntries(pieds.map(([type, s]) => [type, { ...s, liquid: s.liquid.replace(/<\/footer>/g, () => `${b}</footer>`) }])) } };
  const footer = spec.groups.footer;
  return {
    ...spec,
    customSections: { ...spec.customSections, [TYPE]: { name: "Fait avec le Studio", liquid: `${b}\n{% schema %}\n${JSON.stringify({ name: "Fait avec le Studio", settings: [] })}\n{% endschema %}\n` } },
    groups: { ...spec.groups, footer: { ...footer, sections: { ...footer.sections, "badge-studio": { type: TYPE, settings: {} } }, order: [...footer.order.filter((x) => x !== "badge-studio"), "badge-studio"] } },
  };
}
