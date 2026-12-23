/**
 * UNE CONVERSATION NETTE (22 décembre 2026) : devant les conversations jouées, le client lisait en rouge « Cette proposition n'a pas pu être
 * préparée. Relis les éléments… » et « no such table: products ». Une phrase écrite pour SINA reste à elle, un message de machine devient
 * une phrase simple. Aucune IA.
 */
import { expect, it } from "vitest";
import fs from "node:fs";
import { causePourLeClient, panneDuStudio, pourLeClient } from "@/lib/ai/phrase-pour-le-client";
import { pourSinaSeule } from "@/lib/syna-agent/phrase-d-outil";

it("une panne du Studio ne montre jamais le texte de la machine", () => {
  for (const e of [new Error("no such table: products"), new TypeError("Cannot read properties of undefined (reading 'id')"), new Error("UNIQUE constraint failed: posts.id"), Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" }), new Error("Unexpected token < in JSON"), "x is not a function"]) {
    expect(panneDuStudio(e), String(e)).toBe(true);
    expect(pourLeClient(e)).toBe("J'ai gardé tout ce qui est fait. Une étape n'a pas pu se terminer, à cause d'un problème passager : je peux la reprendre quand tu veux.");
    expect(causePourLeClient(e)).toBe("un problème du côté du Studio");
  }
  // Une phrase écrite pour lui reste la sienne.
  for (const m of ["Ton budget d'IA du mois est atteint.", "Le nombre de publications par jour du forfait est atteint.", "Il manque une photo de ce produit."]) { expect(panneDuStudio(new Error(m))).toBe(false); expect(pourLeClient(new Error(m))).toBe(m); }
});

it("une phrase d'outil écrite pour SINA ne s'affiche pas au client ; une phrase pour lui, si", () => {
  for (const x of ["Aucun plan encore : il se fait d'abord (posts.plan).", "Cherche le bon avec outils_chercher.", "Demande-lui d'abord ses images.", "Le client garde son nom tel quel.", "Textes à écrire avec lui.", "Rouvert à sa demande : sa marque complète.", "À sa demande, c'est retiré."]) expect(pourSinaSeule(x), x).toBe(true);
  for (const x of ["Image recadrée ; l'original est gardé.", "Ta vidéo se prépare : 3 plans, 9 secondes.", "Ton site est en ligne : https://site.exemple.fr", "Le dossier Instagram et Facebook de « Le tapis du matin » est prêt.", "", null]) expect(pourSinaSeule(x), String(x)).toBe(false);
});

it("l'écran : les boutons d'une question répondue disparaissent, un échec déjà dit par SINA ne s'affiche pas en rouge", () => {
  const ui = fs.readFileSync("src/components/studio/syna-thread.tsx", "utf8");
  expect(ui).toContain("(!v.natif || rang > dernierMot) && <ChoixDeLaQuestion");
  expect(ui).toContain("if (c.internal || (natif && !c.ok && parle)) return null;");
});

/** Ce que les outils disent au client se dit à lui : « ta liste », jamais « sa liste ». */
it("aucun résultat réussi ne parle du client à la troisième personne", () => {
  const fautes: string[] = [];
  const tous = (fs.readdirSync("src/lib/syna-agent", { recursive: true }) as string[]).filter((f) => f.endsWith(".ts"));
  expect(tous.length).toBeGreaterThan(150);
  for (const f of tous) for (const [i, l] of fs.readFileSync(`src/lib/syna-agent/${f}`, "utf8").split("\n").entries())
    for (const m of l.matchAll(/ok: true, summary: L\((?:[^"`]*\? )?["`]([^"`]+)/g)) if (/^(?:Sa|Son|Ses)\b|\b(?:avec lui|de ses|sur son site|dans son|sa demande|sa marque|son angle|sa planche|son logo)\b/.test(m[1])) fautes.push(`${f}:${i + 1} ${m[1]}`);
  expect(fautes).toEqual([]);
});
