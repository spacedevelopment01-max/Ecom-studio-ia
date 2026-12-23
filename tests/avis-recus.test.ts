/** Les avis reçus dans le point du mois (23 décembre 2026) : collés ou notés dans le carnet, la même personne une seule fois ; rien de noté, rien d'affirmé. Clients inventés. */
import { beforeEach, describe, expect, it } from "vitest";
import { id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices } from "@/lib/projects";
import { avisRecus } from "@/lib/suivi/avis-recus";
import { carnet } from "@/lib/suivi/carnet";
import { garderAvis } from "@/lib/suivi/fiche-google";
import { bornesDuMois } from "@/lib/suivi/mois";
import { chiffresDuMois } from "@/lib/syna-agent/rendez-vous";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
const [a, b] = bornesDuMois("2026-12", "Europe/Paris"), le = (jour: number, mois = 12) => Date.UTC(2026, mois - 1, jour, 12);
let pid = "";
const client = (nom: string, avis: number | null) => { carnet(pid); run("INSERT INTO carnet_clients(id,project_id,nom,telephone,origine,dernier_contact_at,created_at,avis_recu_at) VALUES(?,?,?,?,?,?,?,?)", id(), pid, nom, "06 00 00 00 00", "facture", now(), now(), avis); };
beforeEach(async () => { pid = project(await account()) as string; });

describe("les avis reçus", () => {
  it("collés et notés : chacun compte une fois, dans son mois ; « Julie M. » et Julie Martin ne font qu'une", async () => {
    garderAvis(pid, { auteur: "Julie M.", texte: "Parfait.", note: 5 }, undefined, le(4)); garderAvis(pid, { auteur: "Paul Roy", texte: "Bien.", note: 4 }, undefined, le(12)); garderAvis(pid, { auteur: "Anna", texte: "Top.", note: 5 }, undefined, le(20, 11));
    client("Julie Martin", le(6)); client("Karim Sadi", le(9)); client("Paul Durand", le(15)); client("Sans avis", null);
    // Décembre : Julie (une fois), Paul Roy, Karim, Paul Durand. Novembre : Anna.
    expect(avisRecus(pid, a, b)).toBe(4);
    expect(avisRecus(pid, ...bornesDuMois("2026-11", "Europe/Paris"))).toBe(1);
    expect((await fr(() => chiffresDuMois(loadProject(pid), "2026-12"))).find((x) => x.cle === "avis")).toEqual({ cle: "avis", libelle: "avis reçus", valeur: 4, source: "les avis que tu as collés ou notés dans ton carnet" });
  });
  it("rien de noté : « non disponible » et comment faire, jamais zéro ; un mois vide après en avoir noté est un vrai zéro ; un métier de santé n'a pas cette ligne", async () => {
    expect(avisRecus(pid, a, b)).toBeNull();
    expect((await fr(() => chiffresDuMois(loadProject(pid), "2026-12"))).find((x) => x.cle === "avis")).toMatchObject({ valeur: null, raison: expect.stringContaining("Colle-moi un avis reçu") });
    client("Karim Sadi", le(9, 10));
    expect(avisRecus(pid, a, b)).toBe(0);
    saveServices(pid, { ...loadProject(pid).services, services: [{ name: "Consultation de dentiste", description: "", source: "client" }] } as never);
    expect((await fr(() => chiffresDuMois(loadProject(pid), "2026-12"))).some((x) => x.cle === "avis")).toBe(false);
  });
});
