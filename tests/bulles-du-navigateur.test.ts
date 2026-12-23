/** Un champ vide se dit dans la langue du Studio, jamais dans celle du navigateur (« Please fill out this field »), et reste visible sous l'en-tête. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bulle, type ChampRefuse, type Refus } from "@/components/bulles";

const CAS: [string, Refus, Partial<ChampRefuse>, string][] = [
  ["un client à choisir", { valueMissing: true }, { liste: true, type: "select-one" }, "Choisissez dans la liste."],
  ["un texte vide", { valueMissing: true }, { type: "text" }, "Ce champ est à remplir."],
  ["une case", { valueMissing: true }, { type: "checkbox" }, "Cochez cette case pour continuer."],
  ["une date", { valueMissing: true }, { type: "date" }, "Choisissez une date."],
  ["un e-mail", { typeMismatch: true }, { type: "email" }, "Écrivez une adresse e-mail complète, comme nom@exemple.fr."],
  ["un lien", { typeMismatch: true }, { type: "url" }, "Écrivez une adresse complète, comme https://exemple.fr."],
  ["trop court", { tooShort: true }, { type: "password", minLength: 10 }, "Écrivez au moins 10 caractères."],
  ["des lettres dans un nombre", { badInput: true }, { type: "number" }, "Écrivez un nombre."],
  ["trop petit", { rangeUnderflow: true }, { type: "number", min: "1" }, "Pas moins de 1."],
  ["une date passée", { rangeUnderflow: true }, { type: "date", min: "2027-01-12" }, "Choisissez une date à partir du 12 janvier 2027."],
  ["l'aide de l'écran d'abord", { patternMismatch: true }, { type: "text", aide: "Neuf chiffres, sans espace." }, "Neuf chiffres, sans espace."],
];
describe("les bulles du navigateur", () => {
  it.each(CAS)("%s", (_n, v, c, attendu) => {
    const b = bulle(v, { liste: false, type: "text", ...c });
    expect(b?.[0]).toBe(attendu);
    if (!c.aide) expect(b?.[1]).not.toMatch(/[éèàç]|\b(?:Choisissez|Écrivez|remplir)\b/);
  });
  it("une phrase déjà posée par l'écran n'est jamais remplacée", () => expect(bulle({ customError: true, valueMissing: true }, { liste: false, type: "text" })).toBeNull());
  it("branchées pour toutes les pages, et le champ remonte sous l'en-tête", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain("<BullesDuNavigateur />");
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/main :is\(input, select, textarea\) \{ scroll-margin-block: 7rem; \}/);
  });
});
