/**
 * SINA tutoie le client et l'appelle par son prénom de temps en temps (15 décembre 2026, ses mots : « non, SINA garde le
 * tutoiement et donne le prénom aussi de temps en temps »). Seulement un prénom sûr (dit par le client, ou le nom du
 * compte en deux mots au moins), jamais le nom de l'entreprise, jamais deux réponses de suite ; sans prénom, aucun.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { contientLePrenom, lignePrenom, prenomDit, prenomDuClient, prenomDuCompte } from "@/lib/syna-agent/prenom-du-client";
import { SYNA_SYSTEM } from "@/lib/syna-agent/prompt";

describe("le prénom du client", () => {
  it("nom du compte : le prénom seulement quand il est sûr", () => {
    expect(prenomDuCompte("Marie Dupont")).toBe("Marie");
    expect(prenomDuCompte("DUPONT Marie")).toBe("Marie");
    expect(prenomDuCompte("Jean-Luc Martin")).toBe("Jean-Luc");
    // Un seul mot : ce peut être un nom de famille seul, il ne sert pas.
    expect(prenomDuCompte("Dupont")).toBeNull();
    expect(prenomDuCompte("")).toBeNull();
    expect(prenomDuCompte(null)).toBeNull();
    expect(prenomDuCompte("DUPONT MARTIN")).toBeNull();
  });

  it("ce que le client a écrit lui-même passe en premier ; jamais deviné", () => {
    expect(prenomDit(["Bonjour, je m'appelle Sophie et je fais des bougies"])).toBe("Sophie");
    expect(prenomDit(["Moi c'est Karim.", "Appelle-moi Kim"])).toBe("Kim");
    expect(prenomDit(["je fais des bougies à Lyon"])).toBeNull();
    expect(prenomDit(["moi c'est pas grave"])).toBeNull();
    expect(prenomDuClient({ nomDuCompte: "Marie Dupont", messagesDuClient: ["Appelle-moi Mimi"] })).toEqual({ prenom: "Mimi", source: "dit" });
    expect(prenomDuClient({ nomDuCompte: "Marie Dupont", messagesDuClient: [] })).toEqual({ prenom: "Marie", source: "compte" });
    expect(prenomDuClient({ nomDuCompte: "Dupont", messagesDuClient: ["je vends du thé"] })).toBeNull();
  });

  it("jamais le nom de l'entreprise ni de la marque", () => {
    expect(prenomDuClient({ nomDuCompte: "Lumen Atelier", messagesDuClient: [], nomsDeLEntreprise: ["Lumen"] })).toBeNull();
    expect(prenomDuClient({ nomDuCompte: "Marie Dupont", messagesDuClient: ["moi c'est Lumen"], nomsDeLEntreprise: ["Atelier Lumen"] })).toEqual({ prenom: "Marie", source: "compte" });
  });

  it("donné à SINA de temps en temps : jamais deux réponses de suite ; sans prénom, ni invention ni question", () => {
    const sure = { prenom: "Marie" };
    expect(lignePrenom(sure, "Voilà ton logo.")).toMatch(/^Prénom du client : Marie\. .*de temps en temps.*pas à chaque message/);
    const apres = lignePrenom(sure, "Bravo Marie, ta marque est prête !");
    expect(apres).not.toContain("Marie");
    expect(apres).toMatch(/ne l'appelle pas par son prénom/);
    expect(lignePrenom(null, null)).toMatch(/inconnu.*ne l'invente pas et ne le lui demande pas/);
    expect(contientLePrenom("Bravo MARIE !", "Marie")).toBe(true);
    expect(contientLePrenom("Mariette est là", "Marie")).toBe(false);
  });

  it("la consigne de SINA garde le tutoiement et porte la règle du prénom ; le contexte de chaque réponse la reçoit", () => {
    expect(SYNA_SYSTEM).toContain("en le TUTOYANT toujours");
    expect(SYNA_SYSTEM).toMatch(/tu l'appelles par son prénom de temps en temps.*jamais à chaque message ni dans deux réponses de suite/);
    expect(SYNA_SYSTEM).toMatch(/jamais un prénom deviné, jamais le nom de son entreprise ni son nom de famille, et tu ne le lui demandes pas pour ça/);
    const loop = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(loop).toMatch(/lignePrenomDuFil\(\{ conversationId: r\.conversation_id, nomDuCompte: user\.name, nomsDeLEntreprise: \[p\?\.name, p\?\.brand\?\.name\] \}\)/);
    expect(loop.match(/\$\{prenom\}/g)?.length).toBe(2);
  });
});
