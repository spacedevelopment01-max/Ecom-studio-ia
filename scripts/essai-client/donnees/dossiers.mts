/**
 * Domaine « ses vrais clients » : ceux qu'un professionnel suit depuis plus d'un an. L'entretien et la soirée de l'an dernier, des travaux tout
 * juste finis, une facture en retard, un devis sans réponse, une ligne sans prix, une urgence, des commandes (les rendez-vous : `gestion.mts`).
 * Passe avant `gestion.mts` : les numéros se suivent dans l'ordre des dates. L'horloge recule le temps d'écrire chaque chose, pour que tout
 * porte sa vraie date. Relançable.
 */
import type { Contexte } from "../studio.mts";

const JOUR = 86_400_000;
function aCeMoment<T>(t: number, f: () => T): T {
  const Vraie = globalThis.Date, ecart = t - Vraie.now();
  globalThis.Date = class extends Vraie { constructor(...a: unknown[]) { super(...((a.length ? a : [Vraie.now() + ecart]) as [number])); } static now() { return Vraie.now() + ecart; } } as DateConstructor;
  try { return f(); } finally { globalThis.Date = Vraie; }
}

export async function remplir(c: Contexte): Promise<void> {
  const { modifier, lecture } = await import(`${c.repo}/src/lib/gestion/store`) as typeof import("../../../src/lib/gestion/store");
  const M = await import(`${c.repo}/src/lib/gestion/modele`) as typeof import("../../../src/lib/gestion/modele");
  const { enregistrerLaDemande } = await import(`${c.repo}/src/lib/sites/requests`) as typeof import("../../../src/lib/sites/requests");
  const { achatsDe, noterUnAchat } = await import(`${c.repo}/src/lib/suivi/carnet`) as typeof import("../../../src/lib/suivi/carnet");
  const cle = () => crypto.randomUUID(), auj = M.jour(), ilYA = (n: number) => c.jours(-n), lAnDernier = (dans: number) => Date.parse(`${Number(auj.slice(0, 4)) - 1}${auj.slice(4)}T10:00:00Z`) + dans * JOUR;
  type D = import("../../../src/lib/gestion/modele").Brouillon;
  await c.fr(() => {
    const x = c.clients.electricien;
    if (x && !lecture(x.pid).documents.length) {
      const faire = (a: object) => modifier(x.pid, M.action.parse(a)), doc = (id: string) => lecture(x.pid).documents.find((d) => d.id === id)!, e = lecture(x.pid).entreprise;
      faire({ op: "entreprise", id: x.pid, version: e.version, valeur: { ...e.valeur, forme: "EI", factureTva: true, tva: "FR00000000086", conditions: "Virement ou carte, à 30 jours" } });
      const client = (nom: string, email: string, telephone: string, plus = {}) => faire({ op: "client", id: cle(), version: 0, valeur: { ...M.nouveauClient, nom, email, telephone, adresse: "14 rue des Tilleuls\n13090 Aix-en-Provence", ...plus } });
      const ligne = (libelle: string, prixHT: number, plus = {}) => ({ libelle, milli: 1000, unite: "forfait", tva: 1000, prixHT, remise: 0, ...plus });
      const brouillon = (clientId: string, type: D["type"], objet: string, lignes: object[], plus = {}) => faire({ op: "brouillon", id: cle(), version: 0, valeur: { type, clientId, objet, operation: "services", livraison: "", commande: "", execution: M.jour(), echeance: M.decalage(M.jour(), 30), notes: "", lignes, travail: M.nouveauTravail, ...M.reglagesDocument, ...plus } });
      const emis = (...a: Parameters<typeof brouillon>) => { const id = brouillon(...a); faire({ op: "emettre", id, version: doc(id).version }); return id; };
      const regle = (id: string, mode = "carte") => faire({ op: "paiement", id, version: doc(id).version, montant: M.suivi(doc(id).valeur, M.jour()).reste, date: M.jour(), mode, reference: "" });
      // L'an dernier, à la même saison.
      aCeMoment(lAnDernier(16), () => regle(emis(client("Françoise Delmas", "francoise@client.example", "06 00 00 04 01"), "facture", "Contrôle annuel du tableau électrique", [ligne("Contrôle et resserrage du tableau", 14000)])));
      aCeMoment(lAnDernier(20), () => regle(emis(client("Association Les Olivettes", "bureau@olivettes.example", "04 00 00 04 02", { pro: true, siret: "00000000000402" }), "facture", "Éclairage de la soirée associative", [ligne("Installation et retrait des guirlandes", 32000, { tva: 2000 })]), "virement"));
      // Une facture dont la date de paiement est passée, et des travaux finis dont on se souvient encore.
      aCeMoment(ilYA(44), () => emis(client("Mireille Castan", "mireille@client.example", "06 00 00 04 03"), "facture", "Recherche de panne au garage", [ligne("Recherche de panne", 9500), ligne("Remplacement du disjoncteur", 6200)]));
      for (const [jours, nom, email, tel, objet, prix] of [[33, "Sylvie Costa", "sylvie@client.example", "06 00 00 04 04", "Dépannage du chauffe-eau", 11500], [24, "Rachid Amrani", "rachid@client.example", "06 00 00 04 05", "Éclairage de la terrasse", 64000], [12, "Julie Fabre", "julie@client.example", "06 00 00 04 06", "Remplacement du tableau du studio", 89000], [5, "Marc Dupuis", "marc@client.example", "06 00 00 04 07", "Pose d'une borne de recharge", 135000]] as const)
        aCeMoment(ilYA(jours), () => regle(emis(client(nom, email, tel), "facture", objet, [ligne(objet, prix)])));
      const lucas = aCeMoment(ilYA(9), () => { const p = client("Lucas Perrin", "lucas@client.example", "06 00 00 04 08"); emis(p, "devis", "Prises et éclairage de la cuisine", [ligne("Pose de prises", 4550, { milli: 6000, unite: "u" }), ligne("Déplacement", 0, { offert: true })]); return p; });
      brouillon(lucas, "devis", "Volets roulants du séjour", [ligne("Motorisation de deux volets", 0), ligne("Passage du câble", 18000)]);
      const ecrire = (fields: Record<string, string>, heures: number) => enregistrerLaDemande(x.pid, { publicationId: "essai", hostname: "essai.example", page: "/contact", fields, email: fields.email ?? "", ipHash: null }, c.db.now() - heures * 3600_000);
      ecrire({ name: "Claire Vasseur", phone: "06 00 00 04 09", ville: "Aix-en-Provence", message: "Urgent : plus de courant dans toute la maison depuis ce matin, le disjoncteur saute dès que je le relève. Pouvez-vous venir aujourd'hui ?" }, 5);
      ecrire({ name: "Olivier Marchand", email: "olivier@client.example", phone: "06 00 00 04 10", prestation: "Dépannage électrique", date: M.decalage(auj, 17), heure: "14:30", message: "Je voudrais prendre rendez-vous pour deux prises qui ne marchent plus." }, 26);
    }
    // La boutique : des commandes livrées, et une acheteuse de l'avent dernier.
    const boutique = c.clients.boutique;
    if (boutique && !achatsDe(boutique.pid).length) for (const [ref, t, livree, nom, email, montant, nomProduit, nombre] of [["1011", lAnDernier(-14), true, "Inès Ferrand", "ines@client.example", 7900, "Coffret de Noël", 1], ["1042", ilYA(19), true, "Tom Girard", "tom.girard@client.example", 11800, "Tapis de yoga rose poudré", 2], ["1047", ilYA(3), false, "Léna Fournier", "lena@client.example", 2400, "Brique de yoga en liège", 1]] as const)
      noterUnAchat(boutique.pid, { nom, email }, { source: "shopify", ref, le: t, fini_le: livree ? t + 4 * JOUR : null, montant, devise: "EUR", produits: [{ nom: nomProduit, nombre }] });
  });
}
