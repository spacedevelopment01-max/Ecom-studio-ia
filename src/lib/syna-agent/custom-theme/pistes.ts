/** Trois lectures du même contenu. Aucun HTML généré, aucune nouvelle photo.
 * Le rendu et le choix utilisent exactement le même constructeur de thème natif. */
import { createHash } from "node:crypto";
import { HttpError } from "../../auth";
import { L } from "../../i18n-server";
import { listProducts } from "../../products/catalog";
import { loadProject } from "../../projects";
import { currentStep, horsDuChemin, type Journey } from "../journey";
import { familleOf, OUVERTURES_PHOTO_PLEINE, type FamilleId } from "./familles";
import { SIGNATURES, reglagesDePage } from "./signatures";
import { DEFAULT_TENUE, constructionsOf, validConstruction } from "./tenue";
import { loadCustomTheme, type CustomTheme, type CtSection } from "./theme";

export const PISTES = ["A", "B", "C"] as const;
export type Piste = (typeof PISTES)[number];

// Ne pas changer les formulaires, la navigation, les obligations de preuve, ni le bloc d'achat.
// Les ouvertures gardent les contraintes du site d'origine (photo, adresse et téléphone).
const editoriales = new Set([
  "tn-ouverture",
  "tn-ouverture-metier",
  "tn-bande",
  "tn-de-pres",
  "tn-emotion",
  "tn-places",
  "tn-questions",
  "tn-final",
  "tn-atouts",
  "tn-produits",
  "tn-histoire",
  "tn-description",
  "tn-prestations",
  "tn-methode",
  "tn-realisations",
]);
function disposition(s: CtSection, index: number): CtSection {
  if (!editoriales.has(s.id)) return s;
  const base = validConstruction(s.id, s.construction);
  const candidates = constructionsOf(s.id)
    .map((x) => x.key)
    .filter(
      (key) =>
        key !== base &&
        (!s.id.startsWith("tn-ouverture") || OUVERTURES_PHOTO_PLEINE.some((o) => o === s.id + ":" + key)),
    );
  // Une ouverture centrée pour la version calme, une grande accroche pour la version contrastée.
  const order = [
    "titre-centre",
    "photo-centre",
    "dans-la-photo",
    "photo-pleine",
    "titre-en-bas",
    "titre-massif",
    "photo-bandeau",
    "bandeau",
  ];
  if (s.id.startsWith("tn-ouverture")) candidates.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const construction = index === 0 ? candidates[0] : candidates.at(-1);
  return { ...s, reglages: null, ...(construction ? { construction } : {}) };
}

export function pisteTheme(t: CustomTheme, piste: Piste): CustomTheme {
  if (piste === "A") return t;
  const i = piste === "B" ? 0 : 1;
  const style: FamilleId =
    i === 0
      ? t.famille === "epure-editorial"
        ? "maison-chaleureuse"
        : "epure-editorial"
      : t.famille === "confiance-savoir-faire"
        ? "spectaculaire"
        : "confiance-savoir-faire";
  const f = familleOf(style)!.tenue;
  return {
    ...t,
    famille: style,
    familleWhy: null,
    tenue: {
      ...DEFAULT_TENUE,
      ...t.tenue,
      titres: f.titres[0],
      bouton: f.bouton[0],
      cadre: f.cadre[0],
      fond: f.fond[0],
      petits: f.petits[0],
      signeForme: SIGNATURES[style].signe,
    },
    pages: t.pages.map((pg) =>
      pg.coque
        ? pg
        : {
            ...pg,
            sections: reglagesDePage(
              style,
              pg.key,
              pg.sections.map((s) => disposition(s, i)),
            ),
          },
    ),
  };
}

const miseEnPage = (t: CustomTheme): NonNullable<CustomTheme["avantChoix"]> => ({
  famille: t.famille,
  familleWhy: t.familleWhy,
  tenue: t.tenue,
  sections: Object.fromEntries(
    t.pages.flatMap((pg) =>
      pg.coque ? [] : pg.sections.map((s) => [s.uid, { construction: s.construction, reglages: s.reglages }]),
    ),
  ),
});

/** La version qu'il garde, posée sur son site tel qu'il est maintenant. S'il en change ensuite, la mise en page d'origine revient
 * d'abord : ses textes, ses photos et ses parties ajoutées depuis restent. */
export function versionDuSite(t: CustomTheme, piste: Piste): CustomTheme {
  // Sur l'originale, ce qu'il a changé depuis fait partie de l'originale.
  const avantChoix = t.piste && t.piste !== "A" && t.avantChoix ? t.avantChoix : miseEnPage(t);
  const { sections, ...site } = avantChoix;
  const base: CustomTheme = {
    ...t,
    ...site,
    pages: t.pages.map((pg) =>
      pg.coque ? pg : { ...pg, sections: pg.sections.map((s) => ({ ...s, ...(sections[s.uid] ?? {}) })) },
    ),
  };
  return { ...pisteTheme(base, piste), piste, avantChoix, chosen: false };
}

/** « Annuler » après son choix : le parcours redit la version affichée, ou lui remontre les trois. */
export function versionApresRetour(j: Journey, avant: CustomTheme | null, apres: CustomTheme) {
  if (!j.site?.comparaison || j.delivery || (avant?.piste ?? null) === (apres.piste ?? null)) return;
  if (apres.piste) j.site.choix = apres.piste;
  else delete j.site.choix;
}

export function compatible(t: CustomTheme) {
  return (
    !t.chosen &&
    t.pages.some((pg) => pg.key === "home" && !pg.coque && pg.sections.some((s) => s.id.startsWith("tn-"))) &&
    t.pages.every((pg) => pg.sections.length > 0)
  );
}

export function comparison(pid: string, j: Journey) {
  if (horsDuChemin(j) || currentStep(j) !== 6 || j.steps[6].status !== "review" || !j.site?.comparaison || j.site.choix)
    return null;
  const t = loadCustomTheme(pid);
  if (!t || !compatible(t)) return null;
  const p = loadProject(pid);
  // Un ticket lié aux données effectivement affichées, et non au simple numéro de version du site.
  const ticket = createHash("sha256")
    .update(
      JSON.stringify([
        "pistes-v1",
        pid,
        j.site.at,
        t,
        p.name,
        p.brand,
        p.product,
        p.services,
        p.catalog,
        p.settings,
        p.platform,
        listProducts(pid).map((x) => [x.id, x.version, x.variants.map((v) => [v.id, v.version])]),
      ]),
    )
    .digest("hex");
  return { t, ticket, pages: t.pages.map(({ key, label }) => ({ key, label })) };
}

export function readPiste(pid: string, j: Journey, ticket: string | null, piste: string) {
  const c = comparison(pid, j);
  if (!c || ticket !== c.ticket || !PISTES.some((x) => x === piste))
    throw new HttpError(
      409,
      L(
        "Le projet a changé. Actualise la conversation pour revoir les versions.",
        "Project changed. Refresh the conversation to compare the latest versions.",
      ),
    );
  return pisteTheme(c.t, piste as Piste);
}
