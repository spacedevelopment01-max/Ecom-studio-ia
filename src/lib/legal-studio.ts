/**
 * L'ENTREPRISE QUI TIENT LE STUDIO (22 décembre 2026) : saisie dans Administration › Votre entreprise, lue par les pages légales, le
 * contact et le pied de page du Studio, et par les mentions légales des sites qu'il héberge (son hébergeur est aussi le leur). Avant,
 * seul un développeur pouvait remplir les « [À compléter : …] » de `legal.ts`. Ce qui manque reste écrit « À compléter ».
 */
import type { Lang } from "./i18n";
import { company as modele } from "./legal";
import { getJsonSetting, setJsonSetting } from "./settings";

export const CHAMPS_DU_STUDIO = ["legalName", "legalForm", "address", "registration", "vat", "director", "phone", "email", "host", "mediator"] as const;
export type ChampDuStudio = (typeof CHAMPS_DU_STUDIO)[number];
const CLE = "studio.entreprise";

export function entrepriseDuStudio(): Partial<Record<ChampDuStudio, string>> {
  const lu = getJsonSetting<Record<string, unknown>>(CLE, {});
  return Object.fromEntries(CHAMPS_DU_STUDIO.flatMap((k) => (typeof lu[k] === "string" && (lu[k] as string).trim() ? [[k, (lu[k] as string).trim()]] : [])));
}
/** Une case vidée redevient « À compléter » : jamais une ancienne adresse qui reste. */
export function enregistrerEntreprise(v: Partial<Record<ChampDuStudio, string>>) {
  const suite = { ...entrepriseDuStudio(), ...v };
  setJsonSetting(CLE, Object.fromEntries(Object.entries(suite).filter(([k, x]) => (CHAMPS_DU_STUDIO as readonly string[]).includes(k) && x?.trim()).map(([k, x]) => [k, x!.trim().slice(0, 600)])));
}
/** Le numéro de TVA est facultatif : une petite entreprise peut ne pas en avoir. */
export const manquesDuStudio = (v = entrepriseDuStudio()) => CHAMPS_DU_STUDIO.filter((k) => k !== "vat" && !v[k]);

/** Les informations de l'éditeur, telles que les pages les écrivent. */
export const company = (lang: Lang): ReturnType<typeof modele> => ({ ...modele(lang), ...entrepriseDuStudio() });
