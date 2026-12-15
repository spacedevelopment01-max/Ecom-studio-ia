// Clap 2.72 (fabrique-videos/kit) : une demande restée « en cours » sans personne pour la faire (Clap fermé ou ordinateur
// éteint en plein travail) reprend toute seule ; sinon elle bloquait tout (Pilote lance une vidéo à la fois) et le programme
// la montrait « en tournage » sans tournage (3 décembre 2026). Trois reprises sans aboutir : elle s'arrête et le dit.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
const bloc = s.slice(s.indexOf("function reprendreAbandonnees()"), s.indexOf("async function boucleChef()"));

describe("les demandes abandonnées reprennent", () => {
  it("seules celles sans poste ouvert reprennent ; au-delà de trois reprises, elles s'arrêtent en le disant", () => {
    const etat: any = {demandes: [{id: "a", statut: "en_cours"}, {id: "b", statut: "en_cours"}, {id: "c", statut: "en_cours", reprise: 3}, {id: "d", statut: "faite"}]};
    const chef = {postes: new Map([["x", {travail: {id: "b"}}]])};
    const f = new Function("chef", "liste", "lire", "modifier", "journal", bloc + "\nreturn reprendreAbandonnees;")(chef, () => ({comptes: [{id: "c1"}]}), () => etat, (_c: string, m: any) => m(etat), () => {});
    f();
    expect(etat.demandes.map((d: any) => d.statut)).toEqual(["en_attente", "en_cours", "erreur", "faite"]);
    // 3.29 : le compteur s'appelle « reprises_auto » (« reprise » est le lien d'un travail arrêté vers la demande qui le reprend) ;
    // les anciens compteurs sont rangés sous le nouveau nom
    expect(etat.demandes[0].reprises_auto).toBe(1);
    expect(etat.demandes[0].reprise).toBeUndefined();
    expect(etat.demandes[2].reprises_auto).toBe(4);
    expect(etat.demandes[2].reprise).toBeUndefined();
    expect(etat.demandes[2].reponse).toContain("s’est arrêtée plusieurs fois");
  });
  it("le chef d'orchestre les reprend chaque minute", () => {
    expect(s).toContain("if (Date.now() - pilote > 60000) { pilote = Date.now(); for (const c of liste().comptes) try { realignerVoix(c.id); } catch {} reprendreAbandonnees();");
  });
});
