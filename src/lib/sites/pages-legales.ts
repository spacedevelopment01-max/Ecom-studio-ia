/**
 * Pages légales dessinées par les thèmes de métier (salon, restaurant, cabinet, artisan, agence…) : leurs cases provisoires
 * reçoivent, au rendu, les mêmes textes que les autres pages légales, écrits avec la fiche de l'entreprise. Ce que le client
 * a rédigé lui-même n'est jamais touché. Le thème enregistré ne change pas ; l'aperçu, l'export et le site lisent la même chose.
 */
import type { ThemeSpec } from "../theme/spec";
import { partieLegale, type ContexteLegal } from "./textes-legaux";

type Sec = { type: string; settings: Record<string, unknown>; blocks?: Record<string, { type: string; settings: Record<string, unknown> }>; block_order?: string[] };
const PROVISOIRE = /(?:À|\bA) (?:renseigner|compléter|préciser|définir|confirmer)|(?:est|sont) à (?:compléter|renseigner)|(?:Contenu|Structure) à compléter|To (?:complete|be confirmed)/;
const PHRASE = /à (?:compléter|renseigner|valider)[^.]{0,30}(?:avant (?:la )?(?:publication|mise en ligne)|\.?$)/i;
const texte = (x: unknown) => String(x ?? "").replace(/<[^>]+>/g, " ").trim();
const provisoire = (x: unknown) => !texte(x) || PROVISOIRE.test(texte(x));
const p = (x: string) => (/^\s*<(p|ul|ol|div)\b/.test(x) ? x : `<p>${x}</p>`);
const ONGLETS = ["Mentions légales", "Confidentialité", "Conditions de réservation", "Cookies"];
const MESURE = "Désactivée tant que vous ne l'acceptez pas.", EXTERNE = "Cartes et vidéos d'autres sites : affichées seulement si vous l'acceptez.";

/** Les rubriques d'une page, avec un titre court devant chacune. */
export function rubriques(titre: string, c: ContexteLegal): { titre: string; texte: string }[] {
  const t = partieLegale(titre, "", c) ?? [];
  if (!/mentions|informations légales|legal notice/i.test(titre)) return t.length ? [{ titre: /confidentialit/i.test(titre) ? "Vos informations" : /cookie/i.test(titre) ? "Les cookies de ce site" : "Nos conditions", texte: t.map(p).join("") }] : [];
  const noms: [RegExp, string][] = [[/^Ce site est édité/, "Éditeur du site"], [/^Courriel/, "Contact"], [/^Immatriculation/, "Immatriculation"], [/^Directeur/, "Publication"], [/^Hébergeur/, "Hébergement"], [/^Médiateur/, "Médiation"], [/^Identifiant/, "Éco-organisme"]];
  return t.map((x) => ({ titre: noms.find(([r]) => r.test(x))?.[1] ?? "Informations", texte: p(x) }));
}

function section(s: Sec, c: ContexteLegal): Sec {
  const g = s.settings ?? {}, blocs = s.blocks ?? {}, ordre = s.block_order ?? Object.keys(blocs);
  const onglet = ONGLETS[Number(g.current) - 1] ?? "";
  // « Informations légales » est le nom que certains thèmes donnent aux mentions.
  const titre = onglet || String(g.heading ?? "").replace(/\[\/?y\]/g, "").replace(/^Informations légales$/i, "Mentions légales");
  if (s.type === "an-legal" || s.type === "pa-legal") {
    if (!provisoire(g.body)) return PROVISOIRE.test(texte(g.notice_title)) ? { ...s, settings: { ...g, notice_title: "", notice_text: "" } } : s;
    const r = rubriques(titre, c); if (!r.length) return s;
    return { ...s, settings: { ...g, body: r.map((x) => (r.length > 1 ? `<p><strong>${x.titre}</strong></p>` : "") + x.texte).join(""), notice_title: "", ...(s.type === "an-legal" ? { notice_text: "" } : {}) } };
  }
  if (s.type === "ts-legal") {
    // Une case provisoire à côté d'un vrai texte (« Mesure d'audience ») s'efface ; un texte du client reste.
    const siens = ordre.filter((k) => blocs[k] && !provisoire(blocs[k].settings.text)), manque = ordre.some((k) => blocs[k] && provisoire(blocs[k].settings.text));
    const neufs: NonNullable<Sec["blocks"]> = {}, suite: string[] = [];
    if (manque || !ordre.length) rubriques(titre, c).forEach((x, i) => { const k = `studio_${i}`; neufs[k] = { type: "item", settings: { title: x.titre, value: "", text: x.texte } }; suite.push(k); });
    if (!suite.length && !siens.length) return s;
    for (const k of siens) neufs[k] = { ...blocs[k], settings: { ...blocs[k].settings, value: PROVISOIRE.test(texte(blocs[k].settings.value)) ? "" : blocs[k].settings.value } };
    return { ...s, blocks: neufs, block_order: [...suite, ...siens] };
  }
  if (s.type === "ap-legal") {
    if (g.kind === "cookies") return { ...s, settings: { ...g, ...mesures(g) } };
    const parts = ordre.filter((k) => blocs[k]?.type === "part"), flou = (k: string) => PROVISOIRE.test([blocs[k].settings.text, blocs[k].settings.items, blocs[k].settings.note].map(texte).join(" "));
    if (parts.length && !parts.some(flou) && !PROVISOIRE.test(texte(g.notice_title))) return s;
    const duTheme = ["editeur", "contact-site", "hebergement", "credits", "donnees", "conservation", "demande"], gardees = parts.filter((k) => !flou(k) && !duTheme.includes(String(blocs[k].settings.anchor ?? "")));
    const neufs: NonNullable<Sec["blocks"]> = {}, suite: string[] = [];
    rubriques(g.kind === "privacy" ? "Confidentialité" : "Mentions légales", c).forEach((x, i) => { const k = `studio_${i}`; neufs[k] = { type: "part", settings: { icon: g.kind === "privacy" ? "doc" : "none", title: x.titre, anchor: `studio-${i + 1}`, text: x.texte } }; suite.push(k); });
    for (const k of gardees) neufs[k] = blocs[k];
    return { ...s, settings: { ...g, notice_title: "", notice_text: "", intro: String(g.intro ?? "").replace(/<p>[^<]*<\/p>/g, (m) => (PROVISOIRE.test(m) ? "" : m)) }, blocks: neufs, block_order: [...suite, ...gardees] };
  }
  if (s.type === "ph-legal") {
    if (!ordre.some((k) => provisoire(blocs[k]?.settings.value))) return s;
    const r = rubriques("Mentions légales", c), siens = ordre.filter((k) => !provisoire(blocs[k]?.settings.value)), neufs: NonNullable<Sec["blocks"]> = {}, suite: string[] = [];
    r.forEach((x, i) => { const k = `studio_${i}`; neufs[k] = { type: "row", settings: { label: x.titre, value: x.texte.replace(/^<p>|<\/p>$/g, "").replace(/^(?:Directeur de la publication|Hébergeur|Médiateur de la consommation|Immatriculation|Identifiant unique) : /, ""), label_mobile: "", hint: "" } }; suite.push(k); });
    for (const k of siens) neufs[k] = blocs[k];
    return { ...s, blocks: neufs, block_order: [...suite, ...siens] };
  }
  if (s.type === "re-legal") {
    const neufs = Object.fromEntries(Object.entries(blocs).map(([k, b]) => { const t = PROVISOIRE.test(texte(b.settings.body)) || !texte(b.settings.body) ? rubriques(String(b.settings.title ?? b.settings.heading ?? ""), c) : []; return [k, t.length ? { ...b, settings: { ...b.settings, body: t.map((x) => x.texte).join("") } } : b]; }));
    const reste = Object.values(neufs).some((b) => /\[(?:À|To )/.test(texte(b.settings.body)));
    return { ...s, settings: { ...g, ...(reste ? {} : { notice: "" }) }, blocks: neufs };
  }
  return s;
}
/** Choix des cookies : une explication vraie à la place de « À préciser selon le fonctionnement réel du site. » */
const mesures = (g: Record<string, unknown>) => ({
  ...(provisoire(g.consent_audience_text) ? { consent_audience_text: MESURE } : {}), ...(provisoire(g.consent_external_text) ? { consent_external_text: EXTERNE } : {}),
  ...(PROVISOIRE.test(texte(g.consent_audience_mobile_text)) ? { consent_audience_mobile_text: MESURE } : {}), ...(PROVISOIRE.test(texte(g.consent_external_mobile_text)) ? { consent_external_mobile_text: EXTERNE } : {}),
});

const CONCERNEES = new Set(["an-legal", "pa-legal", "ts-legal", "ap-legal", "ph-legal", "re-legal"]), ACCES = new Set(["ts-contact", "an-map"]);
export function avecPagesLegales(spec: ThemeSpec, c: ContexteLegal): ThemeSpec {
  let change = false;
  let legale = false;
  const va = (x: unknown): unknown => {
    if (Array.isArray(x) || !x || typeof x !== "object") return x;
    const o = x as Partial<Sec>;
    if (typeof o.type === "string" && o.settings) {
      let r = o as Sec;
      // Sur une page légale, l'ouverture dit parfois encore « Structure à compléter avant publication » : ce sous-titre s'en va.
      if (legale && spec.language !== "en") { const vides = Object.entries(r.settings).filter(([k, y]) => typeof y === "string" && (!CONCERNEES.has(r.type) || !/^(?:body|text|value)$/.test(k)) && !y.includes("[") && PHRASE.test(texte(y))); if (vides.length) r = { ...r, settings: { ...r.settings, ...Object.fromEntries(vides.map(([k]) => [k, ""])) } }; }
      if (CONCERNEES.has(o.type) && spec.language !== "en") r = section(r, c);
      if (o.type === "ap-footer" && spec.language !== "en") r = { ...r, settings: { ...r.settings, ...mesures(r.settings) } };
      // Un accès que le client n'a pas décrit n'est pas obligatoire : sa ligne se cache au lieu de bloquer la mise en ligne.
      if (ACCES.has(o.type)) r = { ...r, settings: { ...r.settings, hide_empty: true } };
      if (r !== o) change = true;
      return r;
    }
    // Une page : on sait d'abord si elle est légale, puis on règle ses sections.
    const sections = (x as { sections?: Record<string, Sec> }).sections, avant = legale;
    if (sections) legale = Object.values(sections).some((y) => CONCERNEES.has(y?.type));
    const fait = Object.fromEntries(Object.entries(x).map(([k, y]) => [k, va(y)]));
    legale = avant;
    return fait;
  };
  const out = { ...spec, templates: va(spec.templates), ...(spec.groups ? { groups: va(spec.groups) } : {}) } as ThemeSpec;
  return change ? out : spec;
}
