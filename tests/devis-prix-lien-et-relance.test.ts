/**
 * SES DEVIS, JUSQU'AU BOUT (23 décembre 2026, engagement 9). Une ligne sans prix est nommée et demandée, jamais émise à 0 € en silence ; ce qui est
 * offert est écrit « Offert » ; le lien où l'on signe est dans le message prêt ; la relance se propose au bon moment, une fois par semaine au plus.
 * Sans IA, sans envoi.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { account, project } from "./conversation209-fixtures";
import { id } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { saveServices, loadProject } from "@/lib/projects";
import { setSetting } from "@/lib/settings";
import { argentQuiDort, lArgentQuiDort } from "@/lib/gestion/brouillon";
import { contenu } from "@/lib/gestion/contenu";
import { devis as pageDeSignature, manquePourEmettre } from "@/lib/gestion/mentions";
import { messageEnvoi, messageRelance } from "@/lib/gestion/messages";
import { action, aRelancer, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, sansPrix, type Action, type Brouillon, type Ligne } from "@/lib/gestion/modele";
import { lecture, lienDeSignature, modifier } from "@/lib/gestion/store";
import { getTool } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
let user: any, pid = "", clientId = "";
const agir = (a: Action) => modifier(pid, action.parse(a));
const ligne = (libelle: string, prixHT: number, plus: Partial<Ligne> = {}): Ligne => ({ libelle, milli: 1000, unite: "forfait", tva: 0, prixHT, remise: 0, ...plus });
const brouillon = (lignes: Ligne[], plus: Partial<Brouillon> = {}) => agir({ op: "brouillon", id: id(), version: 0, valeur: { type: "devis", clientId, objet: "Tableau électrique", operation: "services", commande: "", execution: "", echeance: decalage(jour(), 60), livraison: "", notes: "", lignes, travail: nouveauTravail, ...reglagesDocument, ...plus } });
const doc = (cle: string) => lecture(pid).documents.find((d) => d.id === cle)!;
const emettre = (cle: string) => agir({ op: "emettre", id: cle, version: doc(cle).version });
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 1, 9) });
  user = await account(); pid = project(user, "services") as string;
  const e = lecture(pid).entreprise;
  agir({ op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Électricité Benali", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test", conditions: "À réception", factureTva: false } });
  clientId = agir({ op: "client", id: id(), version: 0, valeur: { ...nouveauClient, nom: "Paul Durand", email: "paul@exemple.fr", adresse: "2 rue du Port" } });
  return () => { vi.useRealTimers(); setSetting("suivi.devis", null); };
});

describe("une ligne sans prix", () => {
  it("se nomme, sur le brouillon comme au moment d'émettre ; offerte, elle est écrite « Offert » et peut partir", () => {
    const cle = brouillon([ligne("Pose du tableau", 80000), ligne("Dépose de l'ancien", 0)]);
    fr(() => {
      expect(manquePourEmettre(doc(cle).valeur)).toEqual(["Donnez le prix de « Dépose de l'ancien ». Si c’est offert, cochez « Offert » sur cette ligne."]);
      expect(() => emettre(cle)).toThrow(/Donnez le prix de « Dépose de l'ancien »/);
      // L'aperçu du brouillon la montre à compléter, jamais « 0,00 € ».
      expect(contenu(doc(cle).valeur).lignes[1].slice(2)).toEqual(["À compléter", "—"]);
    });
    const d = doc(cle);
    agir({ op: "brouillon", id: cle, version: d.version, valeur: { ...brouillonDe(d.valeur), lignes: [ligne("Pose du tableau", 80000), ligne("Dépose de l'ancien", 0, { offert: true })] } });
    emettre(cle);
    const emis = doc(cle).valeur;
    expect(emis.numero).toMatch(/^D-/);
    expect(contenu(emis).lignes[1][2]).toBe("Offert");
    expect(pageDeSignature(emis).lignes.map((l) => l.libelle)).toEqual(["Pose du tableau", "Dépose de l'ancien (offert)"]);
  });

  it("aucun prix du tout : les lignes sont nommées, et « le total doit être positif » ne s'ajoute pas ; un prix nul mais offert, si", () => {
    fr(() => {
      expect(manquePourEmettre(doc(brouillon([ligne("Pose", 0), ligne("Dépose", 0)])).valeur)).toEqual(["Donnez le prix de ces lignes : « Pose », « Dépose ». Si l’une est offerte, cochez « Offert »."]);
      expect(manquePourEmettre(doc(brouillon([ligne("Conseil", 0, { offert: true })])).valeur)).toEqual(["Le total doit être positif."]);
      expect([sansPrix(ligne("x", 0)), sansPrix(ligne("x", 0, { offert: true })), sansPrix(ligne("x", 1))]).toEqual([true, false, false]);
    });
  });

  it("SINA : un prix qu'il n'a pas donné se demande ; il offre, elle l'écrit ; une prestation sans prix ne vaut pas zéro", async () => {
    saveServices(pid, { ...loadProject(pid).services, services: [{ key: "depose", name: "Dépose", description: "", price: "sur devis", duration: "" }] } as never);
    const t = getTool("gestion.preparer")!, ctx = { user, projectId: pid, conversationId: threadFor(user, pid), runId: id(), natif: true, attachment: () => null } as any;
    const r = await fr(() => t.run(ctx, t.args.parse({ client: { nom: "Paul Durand" }, lignes: [{ libelle: "Pose", prix: 800 }, { article: "Dépose" }, { libelle: "Déplacement", prix: 0 }] })));
    expect(r.summary).toBe("Brouillon de devis pour Paul Durand : il manque le prix de « Dépose ».");
    expect((r.data as any).lignes).toEqual([{ libelle: "Pose", quantite: "1 forfait", montant: 800 }, { libelle: "Dépose", quantite: "1 forfait", prix: "pas donné : à lui demander" }, { libelle: "Déplacement", quantite: "1 forfait", montant: 0, offert: true }]);
    expect((r.data as any).manquePourEmettre[0]).toContain("Donnez le prix de « Dépose »");
    expect(r.hint).toContain("tu ne le devines jamais");
  });

  it("un devis accepté avant cette règle, avec une ligne à 0 €, se facture tel qu'il a été signé", async () => {
    const cle = brouillon([ligne("Pose", 80000), ligne("Dépose", 0, { offert: true })]);
    emettre(cle);
    const { run } = await import("@/lib/db");
    run("UPDATE gestion_fiches SET valeur=json_remove(valeur,'$.lignes[1].offert') WHERE project_id=? AND id=?", pid, cle);
    agir({ op: "decision", id: cle, version: doc(cle).version, accord: true });
    const f = agir({ op: "convertir", id: cle, version: doc(cle).version, execution: jour(), echeance: decalage(jour(), 10) });
    expect(doc(f).valeur.numero).toMatch(/^F-/);
  });
});
const brouillonDe = (d: any): Brouillon => Object.fromEntries(["type", "clientId", "objet", "operation", "livraison", "commande", "execution", "echeance", "notes", "lignes", "travail", "gratuit", "prixDevis", "exemption", "acompte", "lieuAccord"].map((k) => [k, d[k]])) as never;

describe("le lien où l'on signe, dans le message", () => {
  it("il se crée une fois, pour un devis qui attend une réponse ; fermé dans les réglages, le message dit comment renvoyer le papier", () => {
    const cle = brouillon([ligne("Pose", 80000)]);
    expect(lienDeSignature(pid, cle)).toBeNull(); // un brouillon ne se signe pas
    emettre(cle);
    const lien = lienDeSignature(pid, cle)!;
    expect(lien).toMatch(/\/api\/public\/devis\/[\w-]{20,}$/);
    expect(lienDeSignature(pid, cle)).toBe(lien);
    const d = doc(cle).valeur;
    expect(messageEnvoi(d, lien).texte).toContain(`Pour le lire et le signer en ligne :\n${lien}\n\nVous pouvez aussi le renvoyer daté et signé, avec la mention « bon pour accord ».`);
    expect(messageRelance(d, 0, jour(), lien).texte).toContain(`Vous pouvez le lire et le signer ici :\n${lien}\n\nAvez-vous des questions`);
    expect(messageEnvoi(d).texte).toContain("Pour l’accepter, renvoyez-le daté et signé");
    expect(messageEnvoi(d).texte).not.toContain("http");
    agir({ op: "decision", id: cle, version: doc(cle).version, accord: true });
    expect(lienDeSignature(pid, cle)).toBeNull();
    setSetting("suivi.devis", "0");
    const autre = brouillon([ligne("Pose", 80000)]);
    emettre(autre);
    expect(lienDeSignature(pid, autre)).toBeNull();
  });

  it("le message que SINA prépare pour un devis porte le lien, sans qu'elle ait à le recopier", async () => {
    const cle = brouillon([ligne("Pose", 80000)]);
    emettre(cle);
    const t = getTool("message.preparer")!, ctx = { user, projectId: pid, conversationId: threadFor(user, pid), runId: id(), natif: true, attachment: () => null } as any;
    const r = await fr(() => t.run(ctx, t.args.parse({ pour: "facture", id: cle, objet: "Votre devis", texte: "Bonjour Paul,\n\nVoici votre devis.\n\nKarim" })));
    expect((r.data as any).messagePret.texte).toBe(`Bonjour Paul,\n\nVoici votre devis.\n\nKarim\n\nPour lire et signer ce devis en ligne : ${lienDeSignature(pid, cle)}`);
    expect(r.hint).toContain("Le lien pour lire et signer ce devis en ligne y est déjà");
  });
});

describe("la relance au bon moment", () => {
  it("un devis : après une semaine sans réponse, puis une semaine après chaque relance ; plus rien une fois répondu", () => {
    const cle = brouillon([ligne("Pose", 80000)]);
    emettre(cle);
    const le = (ymd: string) => { vi.setSystemTime(new Date(`${ymd}T09:00:00Z`)); return aRelancer(doc(cle).valeur, jour()); };
    expect([le("2026-12-05"), le("2026-12-08")]).toEqual([false, true]);
    expect(argentQuiDort(pid, jour()).dort).toHaveLength(1);
    expect(lArgentQuiDort(pid, jour())[0]).toContain("C'est le moment d'une relance.");
    agir({ op: "relance", id: cle, version: doc(cle).version, moyen: "courriel" });
    expect(argentQuiDort(pid, jour()).dort).toEqual([]);
    expect([le("2026-12-12"), le("2026-12-15")]).toEqual([false, true]);
    agir({ op: "decision", id: cle, version: doc(cle).version, accord: false });
    expect(le("2026-12-30")).toBe(false);
  });

  it("une facture : dès le lendemain de sa date, puis une fois par semaine ; réglée, plus jamais", () => {
    const cle = brouillon([ligne("Pose", 80000)], { type: "facture", execution: jour(), echeance: "2026-12-10" });
    emettre(cle);
    const le = (ymd: string) => { vi.setSystemTime(new Date(`${ymd}T09:00:00Z`)); return aRelancer(doc(cle).valeur, jour()); };
    expect([le("2026-12-10"), le("2026-12-11")]).toEqual([false, true]);
    agir({ op: "relance", id: cle, version: doc(cle).version, moyen: "telephone" });
    expect(lArgentQuiDort(pid, jour())[0]).toContain("Déjà relancé il y a moins d'une semaine");
    expect([le("2026-12-14"), le("2026-12-18")]).toEqual([false, true]);
    agir({ op: "paiement", id: cle, version: doc(cle).version, montant: 80000, date: jour(), mode: "virement", reference: "" });
    expect(le("2026-12-30")).toBe(false);
  });
});
