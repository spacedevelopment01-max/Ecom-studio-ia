/**
 * CE QUE SES CLIENTS DEMANDENT (engagement 16, 23 décembre 2026) : ce qui revient dans les demandes de son site, ses devis et les avis
 * qu'il a collés, trouvé par le code, avec les messages d'origine. « Rien de supposé : un sujet cité une seule fois n'est pas présenté
 * comme une tendance » : il faut deux personnes différentes. Aucun appel à l'IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { account, emptySpend, project } from "./conversation209-fixtures";
import { id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { createProduct } from "@/lib/products/catalog";
import { ensureSiteTables } from "@/lib/sites/store";
import { action, decalage, jour, nouveauTravail, reglagesDocument } from "@/lib/gestion/modele";
import { lecture, modifier } from "@/lib/gestion/store";
import { mesuresDeps } from "@/lib/suivi/mesures";
import { avecLesMessages, ceQuiRevient, ceQuiRevientDuMois, lieuxDe, messagesLus, sujetsAbsents, sujetsDeLOffre, sujetsDeLieu, sujetsDeQuestion, type MessageLu } from "@/lib/suivi/ce-qui-revient";
import { pointDuMois, pointEnregistre, suiviDuProjet } from "@/lib/syna-agent/rendez-vous";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const ICI = Date.UTC(2026, 11, 20, 11), le = (j: number, m = 12) => Date.UTC(2026, m - 1, j, 11);
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: ICI }); mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; });
afterEach(() => { vi.useRealTimers(); delete mesuresDeps.shopify; delete mesuresDeps.woo; });

let k = 0;
const m = (texte: string, o: Partial<MessageLu> = {}): MessageLu => { const x = `m${k++}`; return { id: x, genre: "demande", personne: x, qui: "", texte, lieux: lieuxDe(texte), at: ICI, devis: false, ...o }; };
const demande = (pid: string, champs: Record<string, string>, o: { at?: number; email?: string; kind?: string } = {}) => { ensureSiteTables(); const x = id(); run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", x, pid, "pub", "s", "/contact", JSON.stringify(champs), o.email ?? `x${k++}@exemple.test`, "h", o.at ?? ICI - 3_600_000, 0, o.kind ?? "contact"); return x; };

describe("un sujet, c'est deux personnes au moins", () => {
  const OFFRES = ["Tapis de yoga rose poudré", "Brique de yoga en liège", "Sangle de yoga", "Coffret découverte"];
  it("ce qu'il vend : le produit nommé, au singulier ou au pluriel, avec ou sans accent ; jamais le mot du métier", () => {
    const l = [m("Bonjour, vos briques en liege sont-elles solides ?"), m("Je voudrais deux briques."), m("Le tapis me plaît."), m("J'aime le yoga."), m("Je fais du yoga.")];
    const s = sujetsDeLOffre(l, OFFRES);
    expect(s.map((x) => [x.nom, x.personnes])).toEqual([["Brique de yoga en liège", 2]]);
    expect(s[0].messages).toEqual([l[0].id, l[1].id]);
  });
  it("un mot porté par plusieurs produits se dit seul, avec ses accents : on ne choisit pas à leur place", () => {
    expect(sujetsDeLOffre([m("Une théière pour deux ?"), m("La theiere est belle.")], ["Théière en fonte", "Théière en verre", "Tasse", "Boîte", "Cuillère"]).map((x) => x.nom)).toEqual(["théière"]);
  });
  it("la même personne qui écrit deux fois ne fait pas une tendance", () => {
    expect(sujetsDeLOffre([m("Ma brique ?", { personne: "lea" }), m("Alors, cette brique ?", { personne: "lea" })], OFFRES)).toEqual([]);
    expect(fr(() => sujetsDeQuestion([m("Quels sont vos délais ?", { personne: "lea" }), m("Et le délai ?", { personne: "lea" })]))).toEqual([]);
  });
  it("ce qu'on lui réclame et qu'il ne vend pas ; ni un renseignement, ni son propre métier", () => {
    const l = [m("Avez-vous des coussins de méditation ?"), m("Je cherche un coussin ferme."), m("Avez-vous un renseignement ?"), m("Je cherche un renseignement."), m("Je cherche un plombier."), m("Je cherche un plombier sérieux.")];
    expect(sujetsAbsents(l, OFFRES).map((x) => [x.nom, x.personnes])).toEqual([["coussins", 2]]);
    expect(sujetsAbsents([m("Avez-vous des tapis ?"), m("Je cherche un tapis.")], OFFRES)).toEqual([]);
    expect(sujetsAbsents([m("Faites-vous des terrasses ?"), m("Je voudrais une terrasse.")], ["Clôtures"], "Terrasses et clôtures en bois")).toEqual([]);
  });
  it("un lieu : lu après « à », « en », « dans le » ou un code postal ; sa propre ville n'apprend rien", () => {
    expect(lieuxDe("Livrez-vous à Bruxelles ou en Belgique ?")).toEqual(["Bruxelles", "Belgique"]);
    expect(lieuxDe("12 rue des Lilas, 13090 Aix-en-Provence")).toEqual(["Aix-en-Provence"]);
    expect(lieuxDe("Disponible en Décembre ? À Noël ? Sur Instagram ?")).toEqual([]);
    expect(lieuxDe("j'habite à la campagne")).toEqual([]);
    const l = [m("à Lyon"), m("vers Lyon"), m("à Bron"), m("à Bron")];
    expect(sujetsDeLieu(l).map((x) => x.nom).sort()).toEqual(["Bron", "Lyon"]);
    expect(sujetsDeLieu(l, "Lyon et 20 km autour, 3 rue Neuve, 69001 Lyon").map((x) => x.nom)).toEqual(["Bron"]);
  });
  it("une question, un reproche : « pas déçue » et « livraison rapide » dans un avis ne sont ni l'un ni l'autre", () => {
    const q = (l: MessageLu[], services = false) => fr(() => sujetsDeQuestion(l, services)).map((x) => x.nom);
    expect(q([m("Quels sont vos délais ?"), m("Quand pourrez-vous passer ?")])).toEqual(["tes délais"]);
    expect(q([m("Livraison rapide, bravo", { genre: "avis" }), m("Livraison parfaite", { genre: "avis" })])).toEqual([]);
    expect(q([m("Je n'ai pas été déçue", { genre: "avis" }), m("Jamais déçu, aucune réclamation", { genre: "avis" })])).toEqual([]);
    expect(q([m("Colis reçu abîmé", { genre: "avis" }), m("Je suis très déçue")])).toEqual(["un problème signalé"]);
    // Chez un artisan, une panne est une commande ; chez lui, le reproche parle du travail rendu.
    expect(q([m("Mon robinet est cassé"), m("La chaudière ne marche plus")], true)).toEqual([]);
    expect(q([m("Le joint est mal fait"), m("Je suis mécontent du travail")], true)).toEqual(["un problème signalé"]);
    // « Combien ça coûte » dans une demande de devis n'est pas une question sur ses prix.
    expect(q([m("Quel est le prix ?", { devis: true }), m("Votre prix ?", { devis: true })])).toEqual([]);
  });
});

describe("dans son projet", () => {
  const boutique = async () => {
    const u = await account(), pid = project(u) as string, p = () => loadProject(pid);
    for (const title of ["Tapis rose", "Brique en liège", "Sangle en coton"]) createProduct(pid, { title, price: 2000 });
    return { u, pid, p };
  };
  it("une demande et le devis qu'elle a donné ne comptent qu'une fois ; une inscription aux articles n'est pas une demande", async () => {
    const u = await account(), pid = project(u, "services") as string, p = () => loadProject(pid);
    const d1 = demande(pid, { name: "Nadia", message: "Un devis pour la terrasse, à Puyricard ?" }, { email: "nadia@client.example", kind: "devis" });
    demande(pid, { subject: "Inscription à vos articles", email: "z@z.example" });
    const faire = (a: object) => modifier(pid, action.parse(a)), auj = jour();
    faire({ op: "entreprise", id: pid, version: 0, valeur: { ...lecture(pid).entreprise.valeur, nom: "Bois & Fils", siret: "12345678900000", forme: "EI", adresse: "1 rue, 13100 Aix", email: "b@b.example", tva: "", conditions: "30 jours", factureTva: false } });
    // La demande devient sa fiche client et son devis, comme il le fait d'un geste dans Gestion.
    const doc = faire({ op: "demande", id: d1, version: 0, devis: true }), d = () => lecture(pid).documents.find((x) => x.id === doc)!;
    faire({ op: "brouillon", id: doc, version: d().version, valeur: { type: "devis", clientId: lecture(pid).clients[0].id, objet: "Terrasse", operation: "services", livraison: "", commande: "", execution: auj, echeance: decalage(auj, 30), notes: "", lignes: [{ libelle: "Pose de terrasse", milli: 1000, unite: "u", tva: 0, prixHT: 90000, remise: 0 }], travail: nouveauTravail, ...reglagesDocument } });
    const cl = lecture(pid).clients[0]; faire({ op: "client", id: cl.id, version: cl.version, valeur: { ...cl.valeur, adresse: "2 rue Haute\n13540 Puyricard" } });
    faire({ op: "emettre", id: doc, version: d().version });
    expect(d().valeur.demande).toBe(d1);
    const l = fr(() => messagesLus(p(), le(1), now() + 1));
    expect(l.map((x) => x.genre)).toEqual(["demande"]);
    expect(l[0].lieux).toEqual(["Puyricard"]);
    expect(fr(() => ceQuiRevient(p(), le(1), now() + 1))).toEqual({ lus: 1, sujets: [] });
  });
  it("le point du mois le dit avec sa proposition ; les messages se relisent, et un message effacé l'est vraiment", async () => {
    const { pid, p } = await boutique(), avant = emptySpend();
    demande(pid, { name: "Louise", message: "La brique existe-t-elle en plus grand ?" }, { at: le(3, 11) });
    const b = demande(pid, { name: "Marc", message: "Deux briques en liège, livrées à Bruxelles ?" }, { at: le(9, 11) });
    demande(pid, { name: "Ana", message: "Livrez-vous à Bruxelles ? C'est ma première commande." }, { at: le(12, 11) });
    demande(pid, { name: "Tom", message: "Proposez-vous des cartes cadeaux ?" }, { at: le(14, 11) });
    const pt = await fr(() => pointDuMois(p(), "2026-11", { ia: false }));
    expect(pt.revient).toMatchObject({ lus: 4, mois: 1 });
    const noms = pt.revient!.sujets.map((s) => [s.genre, s.nom, s.personnes]);
    expect(noms).toContainEqual(["offre", "Brique en liège", 2]);
    expect(noms).toContainEqual(["lieu", "Bruxelles", 2]);
    expect(noms).toContainEqual(["question", "la livraison", 2]);
    // Cité par une seule personne : jamais une tendance.
    expect(JSON.stringify(noms)).not.toMatch(/carte/i);
    for (const s of pt.revient!.sujets) { expect(s.propose.length).toBeGreaterThan(20); expect(s.demande.length).toBeGreaterThan(20); }
    // Dans le point gardé, des numéros seulement ; les mots de ses clients restent dans leur boîte.
    expect(JSON.stringify(pointEnregistre(pid, "2026-11")!.revient)).not.toContain("Louise");
    const vue = (await fr(() => suiviDuProjet(pid)))!.revient.find((s) => s.nom === "Brique en liège")!;
    expect(vue.messages.map((x) => [x.qui, x.texte])).toEqual([["Marc", "Deux briques en liège, livrées à Bruxelles ?"], ["Louise", "La brique existe-t-elle en plus grand ?"]]);
    run("DELETE FROM site_requests WHERE id=?", b);
    const apres = fr(() => avecLesMessages(p(), pointEnregistre(pid, "2026-11")!.revient!)).find((s) => s.nom === "Brique en liège")!;
    expect([apres.messages.length, apres.effaces]).toEqual([1, 1]);
    expect(emptySpend()).toEqual(avant);
  });
  it("un mois trop calme se lit sur trois mois, et c'est dit ; un vieux sujet sans nouveau message ne revient pas", async () => {
    const { pid, p } = await boutique();
    demande(pid, { message: "La sangle est-elle réglable ?" }, { at: le(5, 10) });
    demande(pid, { message: "Livrez-vous vite ?" }, { at: le(6, 9) }); demande(pid, { message: "La livraison est à combien ?" }, { at: le(8, 9) });
    demande(pid, { message: "Votre sangle tient-elle bien ?" }, { at: le(7, 11) });
    const r = fr(() => ceQuiRevientDuMois(p(), "2026-11"));
    expect(r).toMatchObject({ mois: 3, lus: 4 });
    expect(r.sujets.map((s) => s.nom)).toEqual(["Sangle en coton"]);
    expect((await fr(() => pointDuMois(p(), "2026-08", { ia: false }))).revient).toBeNull();
  });
});
