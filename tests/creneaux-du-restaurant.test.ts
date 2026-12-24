/**
 * LES HEURES D'UN RESTAURANT, CHOISIES PUIS ENREGISTRÉES (24 décembre 2026) : sans avoir touché « Ajouter ces heures », elles étaient perdues derrière « Enregistré ». Elles
 * partent avec le reste, comme une fermeture tapée ; à l'envers, l'écran dit pourquoi et n'enregistre rien. Aucun réseau, aucune IA.
 */
import { afterEach, expect, it, vi } from "vitest";
import { afficher, cliquer, ecrire, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement as h } from "react";
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/rendez-vous", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
afterEach(async () => { await toutFermer(); vi.unstubAllGlobals(); });

it("les heures choisies s'enregistrent avec le reste ; à l'envers, rien ne part", async () => {
  const fiche = { kind: "restaurant", live: false, address: "", services: [], staff: [], hours: {}, closures: "", versionId: "v1", origine: "studio", restaurant: { openDays: [2, 3], lunchSlots: "12:00, 12:30", dinnerSlots: "19:30", capacity: 20, minParty: 1, maxParty: 8, defaults: false }, open: true }, recus: any[] = [];
  vi.stubGlobal("fetch", async (_: string, o?: RequestInit) => { if (o?.method === "PUT") { const b = JSON.parse(String(o.body)); recus.push(b.restaurant); Object.assign(fiche.restaurant, b.restaurant); return Response.json({ number: 2, warnings: [] }); } return Response.json(fiche); });
  const { PrestationsEditor } = await import("@/components/studio/prestations-editor"), e = await afficher(h(PrestationsEditor, { projectId: "p1", onSaved: () => {} } as never));
  await pause(20);
  const heure = (service: string, rang: string) => e.champ(new RegExp(`${service}.*${rang} heure`)), enregistrer = async () => { await cliquer(e.un("[data-prestations-save]")); await pause(30); };
  await ecrire(heure("déjeuner", "première"), "13:00"); await ecrire(heure("déjeuner", "dernière"), "14:00");
  expect(e.texte()).toContain("Elles s'ajoutent quand vous enregistrez.");
  await enregistrer();
  expect(recus.at(-1)).toMatchObject({ lunchSlots: "12:00, 12:30, 13:00, 13:30, 14:00", dinnerSlots: "19:30" });
  // Enregistrées, la ligne repart à neuf : un second « Enregistrer » n'ajoute rien de plus.
  expect(e.texte()).not.toContain("Elles s'ajoutent quand vous enregistrez."); await enregistrer(); expect(recus.at(-1).lunchSlots).toBe("12:00, 12:30, 13:00, 13:30, 14:00");
  const n = recus.length; await ecrire(heure("dîner", "première"), "22:00"); await enregistrer();
  expect(recus).toHaveLength(n); expect(e.texte()).toContain("la dernière doit venir après la première");
});
