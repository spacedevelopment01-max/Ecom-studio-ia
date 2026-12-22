import { describe, expect, it } from "vitest";
import { account, emptySpend, project } from "./conversation209-fixtures";
import { id, one, run } from "@/lib/db";
import { setSetting } from "@/lib/settings";
import { createProduct, getProduct } from "@/lib/products/catalog";
import {
  action,
  jour,
  nouveauClient,
  nouveauTravail,
  reglagesDocument,
  suivi,
  bilan,
  decalage,
  type Action,
  type Brouillon,
} from "@/lib/gestion/modele";
import { lecture, modifier, obtenir } from "@/lib/gestion/store";
import { imprimer, journal } from "@/lib/gestion/export";
import { initial } from "@/lib/gestion/marges";
import { reponseGestion } from "@/lib/gestion/reponse";
import { carnet, refuse } from "@/lib/suivi/carnet";
import { preuve, signer, devisARelancer } from "@/lib/suivi/devis";

const auj = jour();
const terme = decalage(auj, 30);
const contact = { ...nouveauClient, nom: "Cliente fictive", adresse: "3 rue de Test", email: "fictif@example.invalid" };
async function projet() {
  const pid = project(await account()) as string;
  const e = {
    ...lecture(pid).entreprise.valeur,
    nom: "Entreprise fictive",
    siret: "12345678900000",
    forme: "EI",
    adresse: "7 rue de Test",
    tva: "FR00123456789",
    conditions: "Virement à 30 jours",
    factureTva: true,
    penalites: "",
  };
  function appliquer(a: Action) {
    return modifier(pid, action.parse(a));
  }
  appliquer({ op: "entreprise", id: pid, version: 0, valeur: e });
  const clientId = appliquer({ op: "client", id: id(), version: 0, valeur: contact });
  const ligne = { libelle: "Intervention", milli: 1500, unite: "h", tva: 2000, prixHT: 10000, remise: 0 };
  const donnees: Brouillon = {
    type: "devis",
    clientId,
    objet: "Maintenance",
    operation: "services",
    commande: "",
    execution: auj,
    echeance: terme,
    livraison: "",
    notes: "",
    lignes: [ligne],
    travail: nouveauTravail,
    ...reglagesDocument,
  };
  const brouillon = (partie: Partial<Brouillon> = {}) =>
    appliquer({ op: "brouillon", id: id(), version: 0, valeur: { ...donnees, ...partie } });
  const emettre = (key: string) => appliquer({ op: "emettre", id: key, version: 1 });
  return { pid, appliquer, clientId, donnees, brouillon, emettre };
}
describe("Gestion privée du projet", () => {
  it("reprend les prix et variantes du catalogue en euros sans jamais les écrire", async () => {
    const { pid, appliquer } = await projet();
    const a = createProduct(pid, {
      title: "Sac",
      price: 14900,
      options: [{ name: "Couleur", values: ["Bleu"] }],
      variants: [{ options: ["Bleu"], price: 13900 }],
    });
    createProduct(pid, { title: "Sans options", price: 8900 });
    createProduct(pid, { title: "Dollar", price: 10, currency: "USD" });
    const avant = emptySpend();
    expect(lecture(pid).produits.map((x) => x.prix)).toEqual([14900, 13900, 8900]);
    expect(reponseGestion(pid, "quelle est ma marge")).toContain("Enregistre");
    const key = id();
    appliquer({
      op: "marge",
      id: key,
      version: 0,
      valeur: { ...initial, produit: a.id, nom: "Sac en promo", prix: 12900, achat: 5000 },
    });
    expect(getProduct(pid, a.id).data.price).toBe(14900);
    expect(reponseGestion(pid, "quelle est ma marge")).toContain("Sac en promo");
    expect(reponseGestion(pid, "quel est mon budget pub maximum")).toContain("57,50");
    expect(reponseGestion(pid, "quelle est ma marge et modifie le prix")).toBeNull();
    appliquer({ op: "supprimer-marge", id: key, version: 1 });
    expect(lecture(pid).simulations).toHaveLength(0);
    expect(emptySpend()).toEqual(avant);
  });
  it("garde le refus de contact lors des corrections et empêche les doublons", async () => {
    const { pid, appliquer, clientId } = await projet();
    refuse(pid, clientId);
    expect(() =>
      appliquer({ op: "client", id: id(), version: 0, valeur: { ...contact, email: contact.email.toUpperCase() } }),
    ).toThrow(/déjà/);
    appliquer({ op: "client", id: clientId, version: 1, valeur: { ...contact, nom: "Mise à jour" } });
    expect(carnet(pid)[0].refus_at).toBeTruthy();
    expect(carnet(pid)[0].accord_offre_at).toBeNull();
    appliquer({ op: "effacer-client", id: clientId, version: 2 });
    expect(lecture(pid).clients).toHaveLength(0);
    expect(one("SELECT 1 FROM gestion_fiches WHERE project_id=? AND groupe='client'", pid)).toBeUndefined();
  });
  it("ne lit ni ne modifie les documents ou clients d’un autre projet", async () => {
    const p = await projet(),
      q = await projet();
    const key = p.brouillon();
    expect(() => obtenir(q.pid, key)).toThrow(/introuvable/);
    expect(() => q.emettre(key)).toThrow();
    expect(() => q.brouillon({ clientId: p.clientId })).toThrow();
    expect(() => q.appliquer({ op: "effacer-client", id: p.clientId, version: 1 })).toThrow();
    expect(lecture(q.pid).documents).toHaveLength(0);
    expect(lecture(p.pid).clients).toHaveLength(1);
  });
  it("bloque les mentions manquantes avant de réserver un numéro et fige les coordonnées", async () => {
    const { pid, appliquer, brouillon, emettre, clientId, donnees } = await projet();
    expect(() => emettre(brouillon({ travail: { ...nouveauTravail, metier: "batiment" } }))).toThrow(/assurance/);
    expect(() => emettre(brouillon({ lignes: [{ ...donnees.lignes[0], tva: 0 }] }))).toThrow(/exonération/);
    expect(() => emettre(brouillon({ echeance: auj }))).toThrow();
    const d = emettre(brouillon());
    expect(obtenir(pid, d).numero).toMatch(/^D-.*-000001$/);
    expect(() => emettre(d)).toThrow();
    expect(() => appliquer({ op: "supprimer", id: d, version: 2 })).toThrow();
    expect(() => appliquer({ op: "brouillon", id: d, version: 2, valeur: donnees })).toThrow();
    appliquer({ op: "client", id: clientId, version: 1, valeur: { ...contact, nom: "Nom modifié" } });
    expect(obtenir(pid, d).client.nom).toBe(contact.nom);
    expect(obtenir(pid, emettre(brouillon())).numero).toMatch(/-000002$/);
  });
  it("convertit un devis accepté une seule fois et journalise paiements, rectification et solde", async () => {
    const { pid, appliquer, brouillon, emettre } = await projet();
    const avant = emptySpend();
    const d = emettre(brouillon());
    const conv = { op: "convertir" as const, id: d, version: 2, echeance: terme, execution: auj };
    expect(() => appliquer(conv)).toThrow();
    appliquer({ op: "decision", id: d, version: 2, accord: true });
    const f = appliquer({ ...conv, version: 3 });
    expect(() => appliquer({ ...conv, version: 3 })).toThrow();
    expect(() => appliquer({ ...conv, version: 4 })).toThrow();
    expect(obtenir(pid, f).numero).toMatch(/^F-.*-000001$/);
    expect(obtenir(pid, f).source).toBe(obtenir(pid, d).numero);
    const v = {
      op: "paiement" as const,
      id: f,
      version: 1,
      date: auj,
      mode: "carte" as const,
      montant: 5000,
      reference: "test interne",
    };
    expect(() => appliquer({ ...v, date: terme })).toThrow();
    expect(() => appliquer({ ...v, montant: 18001 })).toThrow();
    appliquer(v);
    expect(() => appliquer(v)).toThrow();
    expect(() => appliquer({ op: "avoir", id: f, version: 2, motif: "test" })).toThrow();
    expect(suivi(obtenir(pid, f), auj)).toMatchObject({ statut: "partiel", reste: 13000, regle: 5000 });
    expect(bilan(lecture(pid).documents, decalage(terme, 1))).toMatchObject({
      reste: 13000,
      retard: 13000,
      ouverts: 1,
      encaisse: 5000,
    });
    const message = reponseGestion(pid, "combien me reste-t-il à encaisser");
    expect(message).toContain("130,00");
    expect(message).not.toContain(contact.nom);
    appliquer({ op: "rectifier", id: f, version: 2, paiement: obtenir(pid, f).paiements[0].id, motif: "Erreur de saisie" });
    expect(obtenir(pid, f).paiements[0].annule).toBe("Erreur de saisie");
    appliquer({ ...v, version: 3, montant: 18000 });
    expect(suivi(obtenir(pid, f), auj)).toMatchObject({ statut: "paye", reste: 0, regle: 18000 });
    expect(emptySpend()).toEqual(avant);
  });
  it("un refus ferme le devis et un avoir neutralise la facture sans supprimer le numéro", async () => {
    const { pid, appliquer, brouillon, emettre } = await projet();
    const q = emettre(brouillon());
    appliquer({ op: "decision", id: q, version: 2, accord: false });
    expect(() => appliquer({ op: "convertir", id: q, version: 3, echeance: terme, execution: auj })).toThrow();
    const f = emettre(brouillon({ type: "facture", objet: "=1+1", notes: "<script>alert(1)</script>" }));
    const a = appliquer({ op: "avoir", id: f, version: 2, motif: "Annulation intégrale" });
    expect(obtenir(pid, a).source).toBe(obtenir(pid, f).numero);
    expect(suivi(obtenir(pid, f), auj)).toMatchObject({ reste: 0, statut: "credite" });
    expect(() => appliquer({ op: "avoir", id: f, version: 3, motif: "Doublon" })).toThrow();
    const csv = await journal(lecture(pid)).text();
    expect(csv).toContain("-180,00");
    expect(csv).toContain("'=1+1");
    const page = await imprimer(obtenir(pid, f)).text();
    expect(page).toContain("&lt;script&gt;");
    expect(page).not.toContain("<script>alert");
    expect(page).not.toContain("40 €");
  });
  it("la page de signature présente les conditions et s’éteint à l’archivage du projet", async () => {
    const { pid, appliquer, brouillon, emettre } = await projet();
    const d = emettre(brouillon({ notes: "Mention de test <non HTML>" }));
    setSetting("suivi.devis", "1");
    try {
      appliquer({ op: "lien", id: d, version: 2 });
      const token = obtenir(pid, d).signature!;
      const { GET } = await import("@/app/api/public/devis/[token]/route");
      const ouvrir = () =>
        GET(new Request("http://localhost/api/public/devis/" + token), { params: Promise.resolve({ token }) });
      const page = await (await ouvrir()).text();
      expect(page).toContain("Mention de test &lt;non HTML&gt;");
      expect(page).toContain("Virement à 30 jours");
      expect(page).not.toContain("40 €");
      expect(devisARelancer(pid, Date.parse(decalage(auj, 10)))).toEqual([token]);
      expect(devisARelancer(pid, Date.parse(decalage(terme, 2)))).toEqual([]);
      run("UPDATE projects SET archived=1 WHERE id=?", pid);
      expect((await ouvrir()).status).toBe(404);
      expect(() =>
        signer(token, { nom: "Test interne", mention: "bon pour accord", empreinteVue: preuve(token)!.empreinte }),
      ).toThrow();
    } finally {
      setSetting("suivi.devis", null);
    }
  });
  it("une facture professionnelle vérifie les identifiants, les pénalités et la TVA à zéro", async () => {
    const { pid, appliquer, clientId, donnees, brouillon, emettre } = await projet();
    const x = { ...contact, pro: true, siret: "987654321" };
    appliquer({ op: "client", id: clientId, version: 1, valeur: x });
    const incomplet = brouillon({ type: "facture" });
    expect(() => emettre(incomplet)).toThrow(/pénalités/);
    expect(() => appliquer({ op: "effacer-client", id: clientId, version: 2 })).toThrow(/brouillon/);
    appliquer({ op: "supprimer", id: incomplet, version: 1 });
    const e = {
      ...lecture(pid).entreprise.valeur,
      penalites: "Taux contractuel de test",
      exemption: "Motif de franchise fourni par l’entreprise",
    };
    appliquer({ op: "entreprise", id: pid, version: 1, valeur: e });
    const f = emettre(brouillon({ type: "facture", lignes: [{ ...donnees.lignes[0], tva: 0 }] }));
    const page = await imprimer(obtenir(pid, f)).text();
    for (const chaine of ["40 €", "987654321", e.penalites, e.exemption]) expect(page).toContain(chaine);
    expect(suivi(obtenir(pid, f), auj).total).toBe(15000);
    appliquer({ op: "effacer-client", id: clientId, version: 2 });
    expect(obtenir(pid, f).client.siret).toBe(x.siret);
  });
  it("réserve la signature simple aux réglages actifs, refuse l’expiration et réconcilie la preuve", async () => {
    const { pid, appliquer, brouillon, emettre } = await projet();
    const d = emettre(brouillon());
    const lien = { op: "lien" as const, id: d, version: 2 };
    setSetting("suivi.devis", "0");
    expect(() => appliquer(lien)).toThrow();
    setSetting("suivi.devis", "1");
    try {
      appliquer(lien);
      const token = obtenir(pid, d).signature!;
      const a = { nom: "Cliente fictive", mention: "bon pour accord", empreinteVue: preuve(token)!.empreinte };
      expect(() => signer(token, a, Date.parse(decalage(terme, 2)))).toThrow(/expiré/);
      signer(token, a);
      expect(obtenir(pid, d).decision).toBe("accepte");
      expect(() => appliquer({ op: "decision", id: d, version: 3, accord: false })).toThrow();
      const f = appliquer({ op: "convertir", id: d, version: 3, echeance: terme, execution: auj });
      expect(obtenir(pid, f).signature).toBeUndefined();
      const autre = emettre(brouillon());
      appliquer({ ...lien, id: autre });
      const ancien = obtenir(pid, autre).signature!;
      appliquer({ op: "decision", id: autre, version: 3, accord: false });
      expect(preuve(ancien)).toBeNull();
    } finally {
      setSetting("suivi.devis", null);
    }
  });
});
