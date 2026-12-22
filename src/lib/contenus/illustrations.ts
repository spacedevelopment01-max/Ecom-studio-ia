/**
 * « Image d'illustration » sous une réalisation créée et non envoyée par le client (22 décembre 2026, règle 2). La
 * création est maintenue (décision du propriétaire du 14 novembre 2026) : le visiteur sait seulement que cette photo ne
 * montre pas un chantier fait. L'information est lue sur l'image elle-même ; une photo du client, même retouchée, n'a
 * jamais la mention. Posé au rendu : aperçu, export et site en ligne ; rien n'est enregistré.
 */
import { one } from "../db";
import { sectionSchema, type SectionInstance, type ThemeSpec } from "../theme/spec";

export const MENTION = "Image d'illustration", MENTION_EN = "Illustrative image";

/** Image créée, sans photo du client à l'origine. */
export function photoCreee(assetId: string): boolean {
  let id: string | null = assetId;
  for (let i = 0; id && i < 8; i++) {
    const a: { origin: string; source: string | null; kind: string } | undefined = one("SELECT origin, source_asset_id source, kind FROM assets WHERE id=?", id);
    if (!a) return i > 0;
    if (a.origin !== "generated") return i > 0 && a.kind !== "image";
    id = a.source;
  }
  return true;
}

const PIECES_DE_SINA = new Set(["tn-realisations", "tn-realisations-types", "tn-avant-apres"]);
/** Site monté par SINA : la mention ferme la légende de la figure. */
export function avecIllustrations(pieceId: string, html: string): string {
  if (!PIECES_DE_SINA.has(pieceId)) return html;
  return html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/g, (f) => {
    const id = f.match(/\/api\/files\/([\w-]+)/)?.[1];
    if (!id || f.includes("data-illustration") || !photoCreee(id)) return f;
    const mention = `<small data-illustration>${MENTION}</small>`;
    return f.includes("</figcaption>") ? f.replace(/<\/figcaption>(?![\s\S]*<\/figcaption>)/, `${mention}</figcaption>`) : f.replace(/<\/figure>$/, `<figcaption>${mention}</figcaption></figure>`);
  });
}

/** Sections des thèmes qui montrent des réalisations : où se lit la légende de chaque photo. */
const BLOCS: Record<string, { type: string; legende: string[]; si?: (s: SectionInstance, gabarit: string) => boolean }> = {
  portfolio: { type: "project", legende: ["caption"] },
  "ap-cards": { type: "card", legende: ["text", "mobile_text"], si: (s) => ["gallery", "projects"].includes(String(s.settings?.layout)) },
  "ph-cards": { type: "card", legende: ["text", "text_mobile"], si: (s) => ["gallery", "projects"].includes(String(s.settings?.layout)) },
  "ph-gallery": { type: "photo", legende: ["caption"] },
  "fs-case": { type: "photo", legende: ["caption"] },
};
const SECTIONS: Record<string, string[]> = { "ph-project": ["caption", "caption_mobile"], "ap-compare": ["note"], "before-after": ["text"] };

export function withIllustrations(spec: ThemeSpec): ThemeSpec {
  const mention = spec.language === "en" ? MENTION_EN : MENTION, vu = new Map<string, boolean>();
  const creee = (settings: Record<string, unknown> | undefined) => Object.entries(settings ?? {}).some(([k, v]) => {
    if (typeof v !== "string" || !/image|before|after/.test(k)) return false;
    const id = spec.files[v.replace(/^shopify:\/\/shop_images\//, "")];
    if (!id) return false;
    if (!vu.has(id)) vu.set(id, photoCreee(id));
    return vu.get(id)!;
  });
  const legender = (settings: Record<string, unknown>, cles: string[], riches: Set<string>) => {
    const out = { ...settings };
    cles.forEach((k, i) => {
      const v = String(out[k] ?? "").trim();
      // La version téléphone reste vide quand elle reprend celle de l'ordinateur.
      if (v.includes(mention) || (i > 0 && !v)) return;
      out[k] = riches.has(k) ? `${v}<p>${mention}</p>` : v ? `${v.replace(/[.\s]+$/, "")} · ${mention}` : mention;
    });
    return out;
  };
  const richesDe = (type: string) => new Set((sectionSchema(spec, type)?.settings ?? []).filter((x: { type: string; id?: string }) => x.type === "richtext" && x.id).map((x: { id?: string }) => x.id!));
  let change = false;
  const templates = Object.fromEntries(Object.entries(spec.templates).map(([g, tp]) => [g, { ...tp, sections: Object.fromEntries(Object.entries(tp.sections).map(([sid, s]) => {
    const b = BLOCS[s.type], c = SECTIONS[s.type];
    if (c && creee(s.settings)) { change = true; return [sid, { ...s, settings: legender(s.settings ?? {}, c, richesDe(s.type)) }]; }
    if (b && (!b.si || b.si(s, g)) && s.blocks) {
      let ici = false;
      const blocks = Object.fromEntries(Object.entries(s.blocks).map(([bid, x]) => (x.type === b.type && creee(x.settings) ? ((ici = change = true), [bid, { ...x, settings: legender(x.settings ?? {}, b.legende, new Set()) }]) : [bid, x])));
      if (ici) return [sid, { ...s, blocks }];
    }
    return [sid, s];
  })) }]));
  return change ? { ...spec, templates } : spec;
}
