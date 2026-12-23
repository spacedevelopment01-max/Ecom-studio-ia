/**
 * SES VRAIS CLIENTS (23 décembre 2026, engagements 11 et 12). Qui écrit, réserve, signe, règle ou commande se range tout seul dans le carnet, avec
 * la bonne origine ; écrire ne vaut jamais un accord ; une personne effacée ne revient pas. Le lien où l'on laisse un avis est un vrai lien d'avis.
 * Sans IA, sans réseau, sans aucun envoi.
 */
import { describe, expect, it } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices } from "@/lib/projects";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, type Action, type Brouillon } from "@/lib/gestion/modele";
import { lecture, modifier } from "@/lib/gestion/store";
import { readPrestations, savePrestations } from "@/lib/contenus/prestations";
import { listBookings, ouvrirAgenda, proCancel, proCreate, setRdvLive } from "@/lib/rendez-vous";
import { deleteRequest, enregistrerLaDemande } from "@/lib/sites/requests";
import * as C from "@/lib/suivi/carnet";
import { leBonMoment } from "@/lib/suivi/bon-moment";
import { signer, empreinteDevis } from "@/lib/suivi/devis";
import { POST as signerEnLigne } from "@/app/api/public/devis/[token]/route";

const auj = jour(), JOUR = 86_400_000;
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const PAUL = { name: "Paul Martin", email: "Paul@Exemple.fr", phone: "06 12 34 56 78", body: "Bonjour, je voudrais refaire mon tableau électrique." };
const projet = async () => project(await account(), "services") as string;
const ecrire = (pid: string, fields: Record<string, string>, at = now()) => enregistrerLaDemande(pid, { publicationId: "p", hostname: "essai.test", page: "/contact", fields, email: fields.email?.toLowerCase() ?? "", ipHash: null }, at).id;
const lui = (pid: string) => C.carnet(pid)[0];

/** Une entreprise qui peut émettre, et un client dans le carnet. */
function gestion(pid: string) {
  const appliquer = (a: Action) => modifier(pid, action.parse(a)), e = lecture(pid).entreprise;
  appliquer({ op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Électricité Benali", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test", conditions: "À réception", factureTva: false } });
  const clientId = appliquer({ op: "client", id: id(), version: 0, valeur: { ...nouveauClient, nom: "Awa Diop", email: "awa@exemple.fr", adresse: "2 rue des Lilas" } });
  const donnees: Brouillon = { type: "devis", clientId, objet: "Tableau électrique", operation: "services", commande: "", execution: "", echeance: decalage(auj, 30), livraison: "", notes: "", lignes: [{ libelle: "Tableau", milli: 1000, unite: "forfait", tva: 0, prixHT: 80000, remise: 0 }], travail: nouveauTravail, ...reglagesDocument };
  const emis = (partie: Partial<Brouillon> = {}) => { const cle = appliquer({ op: "brouillon", id: id(), version: 0, valeur: { ...donnees, ...partie } }); appliquer({ op: "emettre", id: cle, version: 1 }); return cle; };
  const doc = (cle: string) => lecture(pid).documents.find((d) => d.id === cle)!;
  const sur = (cle: string, a: object) => appliquer({ id: cle, version: doc(cle).version, ...a } as Action);
  return { appliquer, clientId, emis, doc, sur, origine: () => C.carnet(pid).find((f) => f.id === clientId)?.origine };
}

describe("qui écrit depuis le site est rangé à l'arrivée de sa demande", () => {
  it("une seule fiche, sans accord pour recevoir des offres, et jamais proposée pour un avis", async () => {
    const pid = await projet();
    ecrire(pid, PAUL);
    ecrire(pid, { ...PAUL, body: "Je relance ma demande." });
    ecrire(pid, { name: "Paul M.", phone: "+33 6 12 34 56 78", body: "Rappelez-moi." });
    expect(C.carnet(pid)).toHaveLength(1);
    expect(lui(pid)).toMatchObject({ nom: "Paul Martin", email: "paul@exemple.fr", origine: "demande", accord_offre_at: null, refus_at: null });
    fr(() => {
      expect(C.peutRecevoir(lui(pid), "relation").oui).toBe(true);
      expect(C.peutRecevoir(lui(pid), "offre", { semblable: true })).toMatchObject({ oui: false, raison: "pas d'accord écrit pour recevoir des offres" });
      expect(leBonMoment(pid)).toEqual({ avis: [], relances: [] });
    });
  });

  it("sans e-mail ni téléphone, personne n'est rangé ; la demande effacée emporte la fiche née d'elle seule, pas celle qu'il a complétée", async () => {
    const pid = await projet(), seule = ecrire(pid, PAUL);
    deleteRequest(pid, seule);
    expect(C.carnet(pid)).toEqual([]);
    const a = ecrire(pid, PAUL), b = ecrire(pid, { ...PAUL, body: "Deuxième message." });
    deleteRequest(pid, a);
    expect(C.carnet(pid)).toHaveLength(1);
    const f = lecture(pid).clients[0];
    modifier(pid, action.parse({ op: "client", id: f.id, version: f.version, valeur: { ...f.valeur, adresse: "3 rue du Port, Lyon" } }));
    deleteRequest(pid, b);
    expect(C.carnet(pid)).toHaveLength(1);
  });

  it("les personnes d'avant se rangent une seule fois ; une fiche effacée ne revient pas", async () => {
    const pid = await projet();
    ecrire(pid, PAUL);
    run("DELETE FROM carnet_clients WHERE project_id=?", pid);
    expect(lecture(pid).clients.map((c) => [c.valeur.nom, c.origine])).toEqual([["Paul Martin", "demande"]]);
    C.effacer(pid, lui(pid).id);
    expect(lecture(pid).clients).toEqual([]);
  });
});

describe("un devis accepté, une facture réglée : un vrai client", () => {
  it("accepté par lui, puis réglé en entier : « devis signé », puis « chantier » ; un acompte ne suffit pas", async () => {
    const pid = await projet(), g = gestion(pid), devis = g.emis();
    expect(g.origine()).toBe("ajout");
    g.sur(devis, { op: "decision", accord: true });
    expect(g.origine()).toBe("devis-signe");
    const acompte = g.sur(devis, { op: "acompte", taux: 3000, echeance: decalage(auj, 10) });
    g.sur(acompte, { op: "paiement", montant: 24000, date: auj, mode: "virement", reference: "" });
    expect(g.origine()).toBe("devis-signe");
    const facture = g.sur(devis, { op: "convertir", execution: auj, echeance: decalage(auj, 10) });
    g.sur(facture, { op: "paiement", montant: 30000, date: auj, mode: "virement", reference: "" });
    expect(g.origine()).toBe("devis-signe");
    g.sur(facture, { op: "paiement", montant: 26000, date: auj, mode: "carte", reference: "" });
    expect(g.origine()).toBe("chantier");
    expect(lecture(pid).clients[0]).toMatchObject({ origine: "chantier", dernier: auj });
  });

  it("un devis refusé ne fait pas un client ; une vente de produits réglée donne « achat »", async () => {
    const pid = await projet(), g = gestion(pid);
    g.sur(g.emis(), { op: "decision", accord: false });
    expect(g.origine()).toBe("ajout");
    const vente = g.emis({ type: "facture", operation: "biens", execution: auj });
    g.sur(vente, { op: "paiement", montant: 80000, date: auj, mode: "especes", reference: "" });
    expect(g.origine()).toBe("achat");
  });

  it("signé en ligne : la fiche change tout de suite, sans attendre qu'il ouvre Gestion", async () => {
    const pid = await projet(), g = gestion(pid), devis = g.emis();
    g.sur(devis, { op: "lien" });
    const token = g.doc(devis).valeur.signature!, d = JSON.parse(one<{ document: string }>("SELECT document FROM devis_signatures WHERE token=?", token)!.document);
    const r = await signerEnLigne(new Request(`http://localhost/api/public/devis/${token}`, { method: "POST", body: new URLSearchParams({ nom: "Awa Diop", mention: "Bon pour accord", empreinte: empreinteDevis(d) }) }), { params: Promise.resolve({ token }) });
    expect(r.status).toBe(200);
    // Lu directement dans le carnet : aucune lecture de Gestion n'est passée par là.
    expect(C.carnet(pid).find((f) => f.id === g.clientId)?.origine).toBe("devis-signe");
    expect(() => signer(token, { nom: "Awa Diop", mention: "bon pour accord", empreinteVue: empreinteDevis(d) })).toThrow(/déjà signé/);
  });

  it("une personne effacée du carnet n'y revient pas parce qu'elle règle sa facture", async () => {
    const pid = await projet(), g = gestion(pid), f = g.emis({ type: "facture", execution: auj }), c = lecture(pid).clients[0];
    g.appliquer({ op: "effacer-client", id: c.id, version: c.version });
    g.sur(f, { op: "paiement", montant: 80000, date: auj, mode: "virement", reference: "" });
    expect(C.carnet(pid)).toEqual([]);
  });
});

describe("une réservation", () => {
  it("prise au téléphone, elle range la personne ; l'avis attend que le rendez-vous soit passé, et rien n'est demandé s'il est annulé", async () => {
    const pid = await projet(), mardi = (() => { let d = decalage(auj, 7); while (new Date(`${d}T12:00:00Z`).getUTCDay() !== 2) d = decalage(d, 1); return d; })();
    saveServices(pid, { ...loadProject(pid).services, address: "4 rue du Pont, Lyon", email: "salon@exemple.fr", services: [{ key: "coupe", name: "Coupe femme", description: "", price: "45 €", duration: "45 min" }] } as never);
    ouvrirAgenda(pid);
    savePrestations(pid, { hours: Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((j) => [j, j === "sun" ? "" : "09:00-18:00"])) });
    setRdvLive(pid, true);
    const service = readPrestations(pid)!.services[0].id;
    const prendre = (h: string, nom: string, tel: string) => proCreate(pid, "salon", { service, date: mardi, time: h, firstName: nom, lastName: "", email: "", phone: tel });
    const n = prendre("10:00", "Léa", "06 00 00 00 01"), m = prendre("14:00", "Hugo", "06 00 00 00 02");
    proCancel(pid, "salon", m);
    expect(C.carnet(pid).map((f) => [f.nom, f.origine]).sort()).toEqual([["Hugo", "reservation"], ["Léa", "reservation"]]);
    expect(listBookings(pid, "salon", mardi, mardi).filter((b) => b.status === "confirmed")).toHaveLength(1);
    const avant = Date.parse(`${mardi}T06:00:00Z`), apres = Date.parse(`${mardi}T20:00:00Z`);
    expect(leBonMoment(pid, avant).avis).toEqual([]);
    expect(leBonMoment(pid, apres).avis).toMatchObject([{ nom: "Léa", chose: { le: mardi, sorte: "rendez-vous" } }]);
    // Sur sa fiche, le geste « Lui demander un avis » attend aussi : il n'est là qu'une fois le rendez-vous passé.
    expect(lecture(pid).clients.map((c) => c.pasVenu)).toEqual([true, true]);
    run("UPDATE salon_appointments SET date=? WHERE number=?", decalage(auj, -2), n);
    expect(Object.fromEntries(lecture(pid).clients.map((c) => [c.valeur.nom, !!c.pasVenu]))).toEqual({ Hugo: true, Léa: false });
    fr(() => {
      const lea = C.carnet(pid).find((f) => f.nom === "Léa")!;
      expect(C.demandeAvis(lea, { lienAvis: "https://g.page/r/abc/review", prenomPro: "", venu: false })).toMatchObject({ ok: false, raison: expect.stringContaining("n'est pas encore passé") });
      expect(C.peutRecevoir(lea, "offre", { semblable: true, venu: false }).oui).toBe(false);
      expect(C.peutRecevoir(lea, "offre", { semblable: true, venu: true }).oui).toBe(true);
    });
    expect(n).toBeTruthy();
  });
});

describe("une commande de sa boutique", () => {
  const achat = { source: "woocommerce", ref: "1024", le: now() - 30 * JOUR, fini_le: null, montant: 11800, devise: "EUR", produits: [{ nom: "Tapis rose", nombre: 2 }] };
  it("l'acheteur devient un vrai client avec ce qu'il a pris ; relue, elle ne se double pas ; annulée, elle s'enlève", async () => {
    const pid = await projet(), qui = { nom: "Mina Leroy", email: "mina@exemple.fr", telephone: "06 11 22 33 44" };
    ecrire(pid, { name: "Mina", email: "mina@exemple.fr", body: "Livrez-vous en Belgique ?" });
    const f = C.noterUnAchat(pid, qui, achat)!;
    expect(f).toMatchObject({ nom: "Mina", origine: "achat", telephone: "0611223344" });
    C.noterUnAchat(pid, qui, { ...achat, fini_le: now() - 20 * JOUR, montant: 11000 });
    expect(C.carnet(pid)).toHaveLength(1);
    expect(C.achatsDe(pid, f.id)).toMatchObject([{ ref: "1024", montant: 11000, produits: [{ nom: "Tapis rose", nombre: 2 }] }]);
    expect(leBonMoment(pid).avis).toMatchObject([{ nom: "Mina", chose: { quoi: "Tapis rose", sorte: "achat" } }]);
    C.retirerUnAchat(pid, "woocommerce", "1024");
    expect(C.achatsDe(pid, f.id)).toEqual([]);
  });
  it("effacée du carnet, la personne ne revient pas à la lecture suivante, et ses commandes ne disent plus rien d'elle", async () => {
    const pid = await projet(), qui = { nom: "Mina Leroy", email: "mina@exemple.fr" }, f = C.noterUnAchat(pid, qui, achat)!;
    C.effacer(pid, f.id);
    expect(C.noterUnAchat(pid, qui, achat)).toBeNull();
    expect(C.carnet(pid)).toEqual([]);
    expect(all("SELECT montant, produits FROM carnet_achats WHERE project_id=?", pid)).toEqual([{ montant: null, produits: "[]" }]);
    expect(C.noterUnAchat(pid, { nom: "Anonyme" }, { ...achat, ref: "9" })).toBeNull();
  });
});

describe("le lien où l'on laisse un avis", () => {
  it("les trois formes que donne Google, remises droites ; le reste est refusé avec la bonne explication", async () => {
    const pid = await projet();
    const place = "https://www.google.com/maps/place/Chez+Lou/@45.7,4.8,17z/data=!4m8!3m7!1s0x0:0x1!8m2!3d45.7!4d4.8!9m1!1b1!16s%2Fg%2F11!12e1";
    expect(["https://g.page/r/CXyz_9-a/review", "g.page/r/CXyz_9-a", "https://g.page/chez-lou/review?gm", "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4&hl=fr", place].map(C.adresseDAvis))
      .toEqual(["https://g.page/r/CXyz_9-a/review", "https://g.page/r/CXyz_9-a/review", "https://g.page/chez-lou/review", "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4", place]);
    for (const faux of ["", "https://exemple.fr", "https://g.page.exemple.fr/r/abc/review", "https://maps.app.goo.gl/abc", "https://www.google.com/search?q=chez+lou", "javascript:alert(1)", "https://search.google.com/local/writereview?placeid=x", "deux mots"]) expect(C.adresseDAvis(faux), faux).toBeNull();
    fr(() => {
      expect(C.defautDuLienDAvis("https://maps.app.goo.gl/abc")).toContain("« Voir les avis », puis « Partager », puis « Copier »");
      expect(C.defautDuLienDAvis("https://exemple.fr")).toContain("Ce n'est pas un lien d'avis Google");
      expect(() => C.garderLeLienDAvis(pid, "https://exemple.fr")).toThrow(/pas un lien d'avis/);
      expect([C.lienDAvis(pid), C.garderLeLienDAvis(pid, " g.page/r/CXyz "), C.lienDAvis(pid), C.garderLeLienDAvis(pid, ""), C.lienDAvis(pid)]).toEqual([null, "https://g.page/r/CXyz/review", "https://g.page/r/CXyz/review", null, null]);
    });
  });
});
