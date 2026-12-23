/**
 * LA PHRASE D'UN CHAMP REFUSÉ PAR LE NAVIGATEUR (23 décembre 2026). Vu en enregistrant un devis vide : la bulle disait « Please fill out this field » dans un
 * Studio en français, parce qu'elle suit la langue du navigateur. Elle suit maintenant celle du Studio, et dit quoi faire.
 */
export type Refus = Partial<Record<"valueMissing" | "typeMismatch" | "tooShort" | "tooLong" | "badInput" | "rangeUnderflow" | "rangeOverflow" | "stepMismatch" | "patternMismatch" | "customError", boolean>>;
export type ChampRefuse = { liste: boolean; type: string; min?: string; max?: string; minLength?: number; maxLength?: number; aide?: string };

const jour = (x: string, langue: string) => { const d = new Date(`${x}T12:00:00`); return Number.isNaN(d.getTime()) ? x : d.toLocaleDateString(langue, { day: "numeric", month: "long", year: "numeric" }); };

/** Français, anglais ; null quand l'écran a déjà posé sa propre phrase. */
export function bulle(v: Refus, c: ChampRefuse): [fr: string, en: string] | null {
  if (v.customError) return null;
  const date = c.type === "date", heure = c.type === "time";
  if (v.valueMissing) {
    if (c.liste) return ["Choisissez dans la liste.", "Choose from the list."];
    if (c.type === "checkbox") return ["Cochez cette case pour continuer.", "Tick this box to continue."];
    if (c.type === "radio") return ["Choisissez une réponse.", "Choose an answer."];
    if (c.type === "file") return ["Choisissez un fichier.", "Choose a file."];
    if (date) return ["Choisissez une date.", "Choose a date."];
    if (heure) return ["Choisissez une heure.", "Choose a time."];
    return ["Ce champ est à remplir.", "Please fill this in."];
  }
  if (v.badInput) return date ? ["Cette date n'existe pas.", "This date doesn't exist."] : ["Écrivez un nombre.", "Enter a number."];
  if (v.typeMismatch) return c.type === "email" ? ["Écrivez une adresse e-mail complète, comme nom@exemple.fr.", "Enter a complete email address, such as name@example.com."] : ["Écrivez une adresse complète, comme https://exemple.fr.", "Enter a complete address, such as https://example.com."];
  if (v.tooShort) return [`Écrivez au moins ${c.minLength} caractères.`, `Enter at least ${c.minLength} characters.`];
  if (v.tooLong) return [`Écrivez ${c.maxLength} caractères au plus.`, `Enter ${c.maxLength} characters at most.`];
  if (v.rangeUnderflow) return date ? [`Choisissez une date à partir du ${jour(c.min ?? "", "fr-FR")}.`, `Choose a date from ${jour(c.min ?? "", "en-GB")}.`] : [`Pas moins de ${c.min}.`, `No less than ${c.min}.`];
  if (v.rangeOverflow) return date ? [`Choisissez une date jusqu'au ${jour(c.max ?? "", "fr-FR")}.`, `Choose a date up to ${jour(c.max ?? "", "en-GB")}.`] : [`Pas plus de ${c.max}.`, `No more than ${c.max}.`];
  if (v.stepMismatch) return ["Ce nombre n'est pas accepté ici.", "This number isn't accepted here."];
  if (v.patternMismatch) return c.aide ? [c.aide, c.aide] : ["Ce n'est pas écrit comme attendu.", "This isn't written as expected."];
  return null;
}
