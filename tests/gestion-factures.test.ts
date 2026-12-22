import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";
import { unzipSync, strFromU8 } from "fflate";
import { account, emptySpend, project } from "./conversation209-fixtures";
import { id, one, run } from "@/lib/db";
import {
  action,
  aCrediter,
  calcul,
  decalage,
  jour,
  nouveauClient,
  nouveauTravail,
  reglagesDocument,
  repartir,
  somme,
  suivi,
  type Action,
  type Brouillon,
  type Client,
  type Entreprise,
  type Ligne,
} from "@/lib/gestion/modele";
import { lecture, modifier, obtenir } from "@/lib/gestion/store";
import { imprimer, journal } from "@/lib/gestion/export";
import { archive, pdfDuDocument, sha } from "@/lib/gestion/fichier";
import { adresse, codeUnite, facturx } from "@/lib/gestion/facturx";
import { encaisse, etatDuRegistre, registre } from "@/lib/gestion/registre";
import { mentions, MENTION_FRANCHISE } from "@/lib/gestion/mentions";
import { carnet, peutRecevoir } from "@/lib/suivi/carnet";

const auj = jour(),
  terme = decalage(auj, 30);
const contact: Client = {
  ...nouveauClient,
  nom: "Cliente fictive",
  adresse: "3 rue de Test\n31000 Toulouse",
  email: "fictif@example.invalid",
};
async function projet(e: Partial<Entreprise> = {}, c: Partial<Client> = {}) {
  const pid = project(await account()) as string;
  const appliquer = (a: Action) => modifier(pid, action.parse(a));
  appliquer({
    op: "entreprise",
    id: pid,
    version: 0,
    valeur: {
      ...lecture(pid).entreprise.valeur,
      nom: "Entreprise fictive",
      siret: "12345678900000",
      forme: "EI",
      adresse: "7 rue de Test, 64000 Pau",
      email: "pro@example.invalid",
      tva: "FR00123456789",
      conditions: "Virement à 30 jours",
      factureTva: true,
      ...e,
    },
  });
  const clientId = appliquer({ op: "client", id: id(), version: 0, valeur: { ...contact, ...c } });
  const ligne: Ligne = { libelle: "Intervention", milli: 1000, unite: "h", tva: 2000, prixHT: 10000, remise: 0 };
  const v = (key: string) => lecture(pid).documents.find((x) => x.id === key)!.version;
  const emis = (p: Partial<Brouillon> = {}) => {
    const key = appliquer({
      op: "brouillon",
      id: id(),
      version: 0,
      valeur: {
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
        ...p,
      },
    });
    return appliquer({ op: "emettre", id: key, version: 1 });
  };
  const accepte = (p: Partial<Brouillon> = {}) => {
    const d = emis(p);
    appliquer({ op: "decision", id: d, version: v(d), accord: true });
    return d;
  };
  const payer = (key: string, montant: number, op: "paiement" | "remboursement" = "paiement") =>
    appliquer({ op, id: key, version: v(key), date: auj, montant, mode: "virement", reference: "" });
  return { pid, appliquer, clientId, ligne, emis, accepte, payer, v, lire: (k: string) => obtenir(pid, k) };
}
/** Les vraies valeurs d'une balise du fichier électronique. */
const tous = (x: string, b: string) => [...x.matchAll(new RegExp(`<ram:${b}(?: [^>]*)?>([^<]*)</ram:${b}>`, "g"))].map((m) => m[1]);
const cts = (s: string) => Math.round(Number(s) * 100);
/** Les règles de calcul publiées d'EN 16931, relues sur le fichier lui-même. */
function verifierRegles(xml: string) {
  const lignes = [...xml.matchAll(/<ram:IncludedSupplyChainTradeLineItem>.*?<\/ram:IncludedSupplyChainTradeLineItem>/gs)].map((m) => m[0]);
  const entete = xml.slice(xml.indexOf("<ram:ApplicableHeaderTradeSettlement>"));
  expect(lignes.length).toBeGreaterThan(0); // BR-16
  for (const l of lignes) {
    const q = Number(tous(l, "BilledQuantity")[0]),
      p = cts(tous(l, "ChargeAmount")[0]),
      r = cts(tous(l, "ActualAmount")[0] ?? "0");
    expect(p).toBeGreaterThanOrEqual(0); // BR-27
    expect(Math.round(q * p) - r).toBe(cts(tous(l, "LineTotalAmount")[0]));
  }
  const [base] = tous(entete, "TaxBasisTotalAmount").map(cts),
    [taxe] = tous(entete, "TaxTotalAmount").map(cts),
    [grand] = tous(entete, "GrandTotalAmount").map(cts);
  const sommeLignes = lignes.reduce((s, l) => s + cts(tous(l, "LineTotalAmount")[0]), 0);
  expect(cts(tous(entete, "LineTotalAmount")[0])).toBe(sommeLignes); // BR-CO-10
  expect(base).toBe(sommeLignes); // BR-CO-13
  expect(grand).toBe(base + taxe); // BR-CO-15
  expect(cts(tous(entete, "DuePayableAmount")[0])).toBe(grand); // BR-CO-16
  const parTaux = [...entete.matchAll(/<ram:ApplicableTradeTax>.*?<\/ram:ApplicableTradeTax>/gs)].map((m) => m[0]);
  expect(parTaux.reduce((s, t) => s + cts(tous(t, "CalculatedAmount")[0]), 0)).toBe(taxe); // BR-CO-14
  for (const t of parTaux) {
    const [b] = tous(t, "BasisAmount").map(cts),
      [m] = tous(t, "CalculatedAmount").map(cts),
      [x] = tous(t, "RateApplicablePercent").map(Number),
      [cat] = tous(t, "CategoryCode");
    expect(Math.abs(m - Math.round((b * x) / 100))).toBeLessThanOrEqual(100); // BR-CO-17
    if (cat === "S") expect(x).toBeGreaterThan(0); // BR-S-05
    else expect([x, m, !!tous(t, "ExemptionReason")[0]]).toEqual([0, 0, true]); // BR-E-05, BR-E-09, BR-E-10
  }
  expect(xml).toMatch(/<ram:CountryID>[A-Z]{2}</); // BR-09, BR-11
}

describe("Les mentions d'une facture ne changent plus jamais", () => {
  it("fige le texte à l'émission, même si l'entreprise change ensuite", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    const avant = p.lire(f).mentions!;
    expect(avant.conditions).toContain("Virement à 30 jours");
    p.appliquer({
      op: "entreprise",
      id: p.pid,
      version: 1,
      valeur: { ...lecture(p.pid).entreprise.valeur, conditions: "Autres conditions", nom: "Autre nom" },
    });
    expect(p.lire(f).mentions).toEqual(avant);
    expect(await imprimer(p.lire(f)).text()).not.toContain("Autres conditions");
  });
  it("fige une fois pour toutes le texte d'alors sur les documents émis avant cette règle", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    run(
      "UPDATE gestion_fiches SET valeur=json_remove(valeur,'$.mentions','$.gratuit','$.entreprise.factureTva') WHERE project_id=? AND id=?",
      p.pid,
      f,
    );
    const texte = p.lire(f).mentions!;
    expect(texte.emetteur).toContain("TVA FR00123456789");
    expect(texte.emetteur).not.toContain("N° de TVA");
    const garde = one<{ v: string; version: number }>(
      "SELECT json_extract(valeur,'$.mentions.conditions') v, version FROM gestion_fiches WHERE id=?",
      f,
    )!;
    expect(garde).toEqual({ v: texte.conditions, version: 2 });
  });
  it("garde le même PDF, à l'octet près, après un changement de fiche", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    const a = await pdfDuDocument(p.pid, f);
    p.appliquer({ op: "client", id: p.clientId, version: 1, valeur: { ...contact, nom: "Nom changé" } });
    expect(sha((await pdfDuDocument(p.pid, f)).octets)).toBe(sha(a.octets));
  });
});

describe("La TVA selon l'entreprise", () => {
  it("demande si l'entreprise facture la TVA avant toute émission", async () => {
    const p = await projet({ factureTva: null });
    expect(() => p.emis()).toThrow(/Facturez-vous la TVA/);
  });
  it("sans TVA : aucun taux, aucune colonne, et la mention posée toute seule", async () => {
    const p = await projet({ factureTva: false, tva: "FR00123456789" });
    const f = p.emis({ type: "facture" });
    const d = p.lire(f);
    expect(d.lignes[0].tva).toBe(0);
    expect(suivi(d, auj).total).toBe(10000);
    const page = await imprimer(d).text();
    expect(page).toContain(MENTION_FRANCHISE);
    expect(page).toContain("Total à payer");
    expect(page).not.toMatch(/Total TTC|TVA 0|<th>TVA|PU HT|Montant HT/);
    const x = facturx(d)!.toString();
    expect(x).toContain("VATEX-FR-FRANCHISE");
    verifierRegles(x);
  });
  it("pose le texte officiel du client pour les travaux à 10 et 5,5 %", async () => {
    const p = await projet();
    const travail = {
      ...nouveauTravail,
      metier: "batiment" as const,
      tauxHoraireTTC: 5000,
      decompteTemps: "à l'heure",
      deplacement: 0,
      quantite: "1 m³",
      tri: "séparé",
      collecte: "Déchetterie, 1 rue du Tri",
      cout: 0,
      assureur: "Assureur",
      coordonnees: "Paris",
      couverture: "France",
    };
    const reduit = { ...p.ligne, tva: 1000 };
    const devis = p.lire(p.emis({ travail, lignes: [reduit] })).mentions!.conditions;
    expect(devis).toContain("Je soussigné(e) Cliente fictive certifie");
    const f = p.lire(p.emis({ type: "facture", travail, lignes: [{ ...p.ligne, tva: 550 }] })).mentions!.conditions;
    expect(f).toContain("Par le règlement de la présente facture, le client certifie");
    expect(f).toContain("et qu’ils ont la nature de travaux de rénovation énergétique.");
    expect(p.lire(p.emis({ type: "facture", travail })).mentions!.conditions).not.toContain("certifie");
  });
});

describe("Les totaux, vérifiés à la main", () => {
  const l = (prixHT: number, milli: number, tva: number, remise = 0): Ligne => ({ libelle: "x", unite: "u", prixHT, milli, tva, remise });
  it.each([
    // 3 × 19,99 = 59,97 ; TVA 20 % = 11,994 → 11,99
    [[l(1999, 3000, 2000)], 5997, 1199, 7196],
    // 2,5 h × 47,50 = 118,75 ; remise 10 % = 11,875 → 11,88 ; net 106,87 ; TVA 10 % = 10,687 → 10,69
    [[l(4750, 2500, 1000, 1000)], 10687, 1069, 11756],
    // Trois taux : 100 à 20 %, 100 à 10 %, 33,33 à 5,5 % (1,83315 → 1,83)
    [[l(10000, 1000, 2000), l(10000, 1000, 1000), l(3333, 1000, 550)], 23333, 3183, 26516],
    // La TVA se calcule sur la somme : 3 lignes à 0,33 → 0,99 ; TVA 0,198 → 0,20, et non 3 × 0,07
    [[l(33, 1000, 2000), l(33, 1000, 2000), l(33, 1000, 2000)], 99, 20, 119],
  ])("cas %#", (lignes, ht, tva, ttc) => {
    expect(somme(repartir({ lignes }))).toEqual({ ht, tva, ttc });
    expect(calcul(lignes).ttc).toBe(ttc);
  });
});

describe("Acompte, solde et avoirs", () => {
  it("l'acompte se déduit de la facture finale au centime, taux par taux", async () => {
    const p = await projet();
    const lignes = [
      { ...p.ligne, prixHT: 33333 },
      { ...p.ligne, prixHT: 7777, tva: 1000 },
    ];
    const d = p.accepte({ lignes, acompte: 3000 });
    expect(p.lire(d).mentions!.conditions).toContain("L’acompte engage les deux parties.");
    const a = p.appliquer({ op: "acompte", id: d, version: p.v(d), taux: 3000, echeance: terme });
    // 30 % : 99,999 → 100,00 HT + 20,00 ; 23,331 → 23,33 HT + 2,33
    expect(somme(repartir(p.lire(a)))).toEqual({ ht: 12333, tva: 2233, ttc: 14566 });
    expect(p.lire(d).suite).toBeUndefined();
    const f = p.appliquer({ op: "convertir", id: d, version: p.v(d), execution: auj, echeance: terme });
    const solde = p.lire(f),
      total = calcul(lignes).ttc;
    expect(suivi(solde, auj).total + 14566).toBe(total);
    expect(solde.nature).toBe("solde");
    const page = await imprimer(solde).text();
    expect(page).toContain(p.lire(a).numero);
    expect(page).toContain("Net à payer");
    const x = facturx(solde)!.toString();
    verifierRegles(x);
    verifierRegles(facturx(p.lire(a))!.toString());
    expect(tous(facturx(p.lire(a))!.toString(), "TypeCode")[0]).toBe("386");
    expect(tous(x, "BilledQuantity")).toContain("-1.000");
    expect(() => p.appliquer({ op: "acompte", id: d, version: p.v(d), taux: 1000, echeance: terme })).toThrow();
  });
  it("refuse des acomptes qui atteignent le total, et ne déduit pas un acompte rendu", async () => {
    const p = await projet();
    const d = p.accepte();
    const a = p.appliquer({ op: "acompte", id: d, version: p.v(d), taux: 6000, echeance: terme });
    expect(() => p.appliquer({ op: "acompte", id: d, version: p.v(d), taux: 4000, echeance: terme })).toThrow(/total/);
    p.appliquer({ op: "avoir", id: a, version: p.v(a), motif: "Annulé" });
    const f = p.appliquer({ op: "convertir", id: d, version: p.v(d), execution: auj, echeance: terme });
    expect(suivi(p.lire(f), auj).total).toBe(12000);
  });
  it("rend une partie d'une facture déjà payée, puis le remboursement solde le compte", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    p.payer(f, 12000);
    const avoir = (montants?: { taux: number; ttc: number }[]) =>
      p.appliquer({ op: "avoir", id: f, version: p.v(f), motif: "Geste", montants });
    expect(() => avoir([{ taux: 2000, ttc: 12001 }])).toThrow(/dépasse/);
    expect(() => avoir([{ taux: 1000, ttc: 100 }])).toThrow(/dépasse/);
    const a = avoir([{ taux: 2000, ttc: 5000 }]);
    // 50,00 TTC : 41,67 HT + 8,33 de TVA
    expect(repartir(p.lire(a))).toEqual([{ taux: 2000, ht: 4167, tva: 833 }]);
    verifierRegles(facturx(p.lire(a))!.toString());
    expect(suivi(p.lire(f), auj)).toMatchObject({ statut: "rembourser", aRendre: 5000, reste: 0 });
    expect(() => p.payer(f, 5001, "remboursement")).toThrow(/rendre/);
    p.payer(f, 5000, "remboursement");
    expect(suivi(p.lire(f), auj)).toMatchObject({ statut: "paye", regle: 7000, aRendre: 0 });
    expect(() => avoir()).toThrow(/précisez les montants/);
    avoir([{ taux: 2000, ttc: 7000 }]);
    expect(aCrediter(p.lire(f))).toEqual([]);
    expect(() => avoir()).toThrow(/entièrement/);
    p.payer(f, 7000, "remboursement");
    expect(suivi(p.lire(f), auj)).toMatchObject({ statut: "credite", regle: 0 });
    expect(encaisse(p.pid, auj, auj)).toBe(0);
  });
  it("numérote sans trou, chaque nature dans sa série", async () => {
    const p = await projet();
    const n = [1, 2, 3].map(() => p.lire(p.emis({ type: "facture" })).numero);
    expect(n.map((x) => x.slice(-6))).toEqual(["000001", "000002", "000003"]);
    expect(n[0]).toMatch(/^F-[0-9A-F]{4}-000001$/);
  });
  it("un projet qui avait déjà émis garde la forme de ses numéros", async () => {
    const p = await projet();
    run("INSERT INTO gestion_series(project_id,serie,dernier,date) VALUES(?,'F',7,?)", p.pid, auj);
    expect(p.lire(p.emis({ type: "facture" })).numero).toMatch(/^F-[0-9A-F]{10}-000008$/);
    expect(p.lire(p.emis()).numero).toMatch(/^D-[0-9A-F]{10}-000001$/);
  });
});

describe("Ce que le client doit savoir", () => {
  it("un particulier qui accepte à distance ou chez lui reçoit son droit de renoncer et le formulaire", async () => {
    const p = await projet({ mediateur: "Médiateur fictif, 1 rue du Test, mediateur.example" });
    const m = p.lire(p.emis()).mentions!;
    expect(m.conditions).toContain("Vous avez 14 jours à compter de la signature pour renoncer");
    expect(m.conditions).toContain("en écrivant à pro@example.invalid");
    expect(m.conditions).toContain("Médiateur de la consommation : Médiateur fictif");
    expect(m.formulaire).toContain("FORMULAIRE DE RÉTRACTATION");
    expect(p.lire(p.emis({ lieuAccord: "etablissement" })).mentions!.formulaire).toBeUndefined();
    const urgence = p.lire(p.emis({ lieuAccord: "urgence" })).mentions!;
    expect(urgence.conditions).toContain("Réparation urgente");
    expect(urgence.formulaire).toBeUndefined();
  });
  it("aucun paiement avant sept jours quand le devis a été signé chez le client", async () => {
    const p = await projet();
    const d = p.accepte({ lieuAccord: "domicile" });
    const f = p.appliquer({ op: "acompte", id: d, version: p.v(d), taux: 3000, echeance: terme });
    expect(p.lire(f).paiementDes).toBe(decalage(auj, 7));
    expect(() => p.payer(f, 100)).toThrow(/7 jours/);
  });
  it("dit le prix d'un devis payant, et l'assurance pour tous les métiers de travaux", async () => {
    const p = await projet();
    expect(() => p.emis({ gratuit: false })).toThrow(/prix du devis/);
    expect(p.lire(p.emis({ gratuit: false, prixDevis: 4000 })).mentions!.conditions).toMatch(/Devis payant · 40,00/);
    const travail = { ...nouveauTravail, metier: "depannage" as const, tauxHoraireTTC: 6000, decompteTemps: "au quart d'heure", deplacement: 3000 };
    expect(() => p.emis({ travail })).toThrow(/assurance/);
    expect(() => p.emis({ travail: { ...nouveauTravail, metier: "services-personne" } })).toThrow(/services à la personne/);
  });
  it("garde l'accord pour des offres moyen par moyen, un an au plus par téléphone", async () => {
    const p = await projet();
    const offres = { courriel: false, sms: false, telephone: true, le: auj, source: "" };
    const noter = (o: typeof offres) => p.appliquer({ op: "client", id: p.clientId, version: p1(), valeur: { ...contact, offres: o } });
    const p1 = () => lecture(p.pid).clients[0].version;
    expect(() => noter(offres)).toThrow(/par écrit/);
    noter({ ...offres, source: "Case cochée" });
    const [f] = carnet(p.pid);
    expect(peutRecevoir(f, "offre", { moyen: "telephone" }).oui).toBe(true);
    expect(peutRecevoir(f, "offre", { moyen: "sms" }).oui).toBe(false);
    expect(peutRecevoir(f, "offre", { moyen: "telephone", at: Date.now() + 367 * 86400000 }).oui).toBe(false);
    noter({ ...offres, telephone: false });
    expect(carnet(p.pid)[0].accord_offre_at).toBeNull();
  });
});

describe("Le registre des encaissements", () => {
  it("enchaîne chaque écriture, refuse une modification et voit une ligne changée ou retirée", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    p.payer(f, 5000);
    p.appliquer({ op: "rectifier", id: f, version: p.v(f), paiement: p.lire(f).paiements[0].id, motif: "Erreur" });
    p.payer(f, 12000);
    expect(registre(p.pid).map((e) => [e.operation, e.montant])).toEqual([
      ["reglement", 5000],
      ["correction", -5000],
      ["reglement", 12000],
    ]);
    expect(encaisse(p.pid, auj, auj)).toBe(12000);
    expect(etatDuRegistre(p.pid).intact).toBe(true);
    expect(() => run("UPDATE gestion_registre SET montant=1 WHERE project_id=?", p.pid)).toThrow(/ne se modifie pas/);
    run("DELETE FROM gestion_registre WHERE project_id=? AND rang=3", p.pid);
    expect(etatDuRegistre(p.pid).intact).toBe(false);
  });
  it("reprend une seule fois les règlements notés avant lui", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    p.payer(f, 5000);
    run("DELETE FROM gestion_registre WHERE project_id=?", p.pid);
    run("DELETE FROM gestion_registre_etat WHERE project_id=?", p.pid);
    lecture(p.pid);
    lecture(p.pid);
    expect(registre(p.pid).map((e) => e.operation)).toEqual(["reprise"]);
  });
  it("l'archive de l'année contient les factures, le journal, le registre et leurs empreintes", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture" });
    p.payer(f, 12000);
    const a = await archive(p.pid, auj.slice(0, 4));
    const z = unzipSync(a.zip);
    const noms = Object.keys(z);
    expect(noms.filter((n) => n.endsWith(".pdf"))).toHaveLength(1);
    const liste = strFromU8(z["EMPREINTES.txt"]);
    for (const n of noms.filter((x) => x !== "EMPREINTES.txt")) expect(liste).toContain(sha(z[n]) + "  " + n);
    expect(liste).toContain(a.empreinte);
    expect(lecture(p.pid).archives[0].empreinte).toBe(a.empreinte);
  });
});

describe("Le PDF et son fichier électronique", () => {
  it("joint au PDF le fichier de données exact, avec les marques du format", async () => {
    const p = await projet({ iban: "FR76 3000 6000 0112 3456 7890 189", debits: true }, { pro: true, siret: "98765432100001", tva: "FR11987654321" });
    const cles = [
      p.emis({ type: "facture", commande: "BC-7", livraison: "9 rue du Quai, 33000 Bordeaux", operation: "mixte", lignes: [{ ...p.ligne, prixHT: 1999, milli: 3500, remise: 1250, unite: "m²" }, { ...p.ligne, prixHT: 4000, tva: 550, unite: "forfait" }] }),
    ];
    cles.push(p.appliquer({ op: "avoir", id: cles[0], version: 2, motif: "Retour", montants: [{ taux: 550, ttc: 1001 }] }));
    const q = p.accepte({ lignes: [{ ...p.ligne, prixHT: 33333 }] });
    cles.push(p.appliquer({ op: "acompte", id: q, version: p.v(q), taux: 3000, echeance: terme }));
    cles.push(p.appliquer({ op: "convertir", id: q, version: p.v(q), execution: auj, echeance: terme }));
    const s = await projet({ factureTva: false, tva: "" });
    const avant = emptySpend();
    const sorties: [typeof p, string][] = [...cles.map((k) => [p, k] as [typeof p, string]), [s, s.emis({ type: "facture", notes: "Très longue note. ".repeat(60), lignes: Array.from({ length: 40 }, (_, i) => ({ ...s.ligne, libelle: "Prestation n° " + (i + 1) + " avec un libellé assez long pour passer à la ligne suivante" })) })]];
    for (const [pr, k] of sorties) {
      const { octets, d } = await pdfDuDocument(pr.pid, k);
      const brut = octets.toString("latin1");
      expect(brut.startsWith("%PDF-1.7")).toBe(true);
      for (const x of ["/AFRelationship/Alternative", "GTS_PDFA1", "<pdfaid:part>3</pdfaid:part>", "<fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>", "(factur-x.xml)"]) expect(brut).toContain(x);
      const i = brut.indexOf("/Type/EmbeddedFile"),
        debut = brut.indexOf("stream\n", i) + 7,
        long = Number(/\/Length (\d+)>>/.exec(brut.slice(i, debut))![1]);
      const joint = inflateSync(octets.subarray(debut, debut + long)).toString("utf8");
      expect(joint).toBe(facturx(d)!.toString());
      verifierRegles(joint);
      if (process.env.GESTION_SORTIE) {
        mkdirSync(process.env.GESTION_SORTIE, { recursive: true });
        writeFileSync(process.env.GESTION_SORTIE + "/" + d.numero + ".pdf", octets);
        writeFileSync(process.env.GESTION_SORTIE + "/" + d.numero + ".xml", joint);
      }
    }
    if (process.env.GESTION_SORTIE) writeFileSync(process.env.GESTION_SORTIE + "/devis.pdf", (await pdfDuDocument(p.pid, q)).octets);
    const x = facturx(p.lire(cles[0]))!.toString();
    for (const v of ['schemeID="0002">987654321<', "FR7630006000011234567890189", ">PMT<", ">PMD<", ">AAB<", "<ram:DueDateTypeCode>5<", ">BC-7<", ">33000<", "<ram:ID>M1</ram:ID>"]) expect(x).toContain(v);
    expect(emptySpend()).toEqual(avant);
  });
  it("lit une adresse sans rien inventer", () => {
    expect(adresse("7 rue de Test, 64000 Pau")).toContain("<ram:PostcodeCode>64000</ram:PostcodeCode><ram:LineOne>7 rue de Test</ram:LineOne><ram:CityName>Pau</ram:CityName>");
    expect(adresse("Lieu-dit sans code")).not.toContain("PostcodeCode");
    expect(["Heure", "m²", "forfait", "unité"].map(codeUnite)).toEqual(["HUR", "MTK", "LS", "C62"]);
  });
  it("un devis ou un brouillon n'a pas de fichier électronique", async () => {
    const p = await projet();
    expect(facturx(p.lire(p.emis()))).toBeNull();
  });
  it("le journal du comptable s'additionne, taux par taux", async () => {
    const p = await projet();
    const f = p.emis({ type: "facture", lignes: [p.ligne, { ...p.ligne, tva: 1000 }] });
    p.appliquer({ op: "avoir", id: f, version: 2, motif: "x", montants: [{ taux: 1000, ttc: 1100 }] });
    const l = (await journal(lecture(p.pid)).text()).split("\r\n").slice(1).map((x) => x.split(";"));
    expect(l).toHaveLength(3);
    const total = l.reduce((s, c) => s + cts(c[10].replace(",", ".")), 0);
    expect(total).toBe(12000 + 11000 - 1100);
    expect(mentions(p.lire(f)).conditions).toContain("Virement");
  });
});
