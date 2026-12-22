/**
 * UNE SEULE CONVERSATION (22 décembre 2026) : dans la Boutique, l'élément cliqué ouvre une carte sur l'aperçu (le modifier soi-même,
 * ou le demander à SINA). L'ancienne « Discussion » du site ne vit plus à côté d'elle ; ses échanges restent lisibles dans les versions.
 */
import fs from "node:fs";
import { expect, it } from "vitest";
const tab = fs.readFileSync("src/components/studio/tab-boutique.tsx", "utf8"), carte = fs.readFileSync("src/components/studio/element-designe.tsx", "utf8");

it("avec SINA, pas de seconde conversation : ni vue, ni colonne, ni retour vers elle", () => {
  expect(tab).toContain('...(agentUi ? [] : [["chat", MessageSquare, t("Discussion", "Chat")]])');
  expect(tab).toContain("{!agentUi && <section");
  expect(tab).toContain('setView(agentUi ? "preview" : "chat")');
  expect(tab).toContain("data-anciennes-demandes");
});

it("l'élément désigné : le changer soi-même d'abord, puis SINA, avec l'élément et ses images dans la demande", () => {
  expect(tab).toMatch(/<ElementDesigne [\s\S]{0,900}modifier=\{modifierMoiMeme\}/);
  expect(tab).toContain("[Élément désigné dans l'aperçu : ");
  expect(carte.indexOf("Modifier moi-même")).toBeLessThan(carte.indexOf("Demander à SINA"));
  // Sur téléphone la carte tient en bas de l'écran, jamais coupée, et ses champs ne font pas zoomer la page.
  expect(carte).toContain("max-sm:fixed"); expect(carte).toContain("safe-area-inset-bottom"); expect(carte).toContain("max-sm:text-base");
  // L'interface vouvoie ; aucun mot d'initié.
  expect(carte).not.toMatch(/header|prompt|\btu\b|\bton\b/i);
});

it("le bouton « Modifier » est visible, pas rangé dans les outils", () => {
  expect(tab).toContain("{agentUi && !full && Designer}");
  expect(tab).toContain("{!agentUi && Designer}");
});
