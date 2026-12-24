/**
 * Revenir en arrière montre l'état d'aujourd'hui (24 décembre 2026) : le navigateur remontre la page gardée, et ce que le client venait de faire dans un
 * autre onglet paraissait défait. Chaque lecture du serveur porte son numéro ; la revoir demande une relecture.
 */
import fs from "node:fs";
import { expect, it } from "vitest";
import { pageGardee } from "@/components/studio/relire-au-retour";

it("une lecture neuve ne se relit pas, une page gardée si", () => {
  expect(pageGardee("a")).toBe(false);
  expect(pageGardee("b")).toBe(false);
  expect(pageGardee("a")).toBe(true);
  expect(pageGardee("b")).toBe(true);
});

it("chaque page du projet écrite par le serveur porte son numéro de lecture", () => {
  for (const f of ["src/app/studio/[projectId]/[tab]/page.tsx", "src/app/studio/[projectId]/layout.tsx", "src/app/studio/ciel/[cle]/page.tsx"]) expect(fs.readFileSync(f, "utf8"), f).toContain("<RelireAuRetour lecture={randomUUID()} />");
});
