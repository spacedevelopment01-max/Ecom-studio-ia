/** La gestion et les rendez-vous d'un Studio qui sert depuis des mois : clients, devis, factures, encaissements, demandes, agenda. */
import type { Contexte } from "../studio.mts";

export async function remplir(c: Contexte): Promise<void> {
  const { modifier, lecture } = await import(`${c.repo}/src/lib/gestion/store`) as typeof import("../../../src/lib/gestion/store");
  const M = await import(`${c.repo}/src/lib/gestion/modele`) as typeof import("../../../src/lib/gestion/modele");
  const R = await import(`${c.repo}/src/lib/rendez-vous`) as typeof import("../../../src/lib/rendez-vous");
  const { readPrestations, savePrestations } = await import(`${c.repo}/src/lib/contenus/prestations`) as typeof import("../../../src/lib/contenus/prestations");
  const { saveServices, loadProject } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  const { emptyServiceProfile } = await import(`${c.repo}/src/lib/project-types`) as typeof import("../../../src/lib/project-types");
  const { ensureSiteTables } = await import(`${c.repo}/src/lib/sites/store`) as typeof import("../../../src/lib/sites/store");
  const auj = M.jour(), terme = M.decalage(auj, 30), cle = () => crypto.randomUUID();
  type D = import("../../../src/lib/gestion/modele").Brouillon;
  await c.fr(() => {
    for (const nom of ["electricien", "velo", "boutique"]) {
      const x = c.clients[nom];
      // Déjà rempli ici (`dossiers.mts` a pu ranger des clients avant).
      if (!x || lecture(x.pid).clients.some((k) => k.valeur.email === "nadia@client.example")) continue;
      const faire = (a: import("../../../src/lib/gestion/modele").Action) => modifier(x.pid, M.action.parse(a));
      const v = (id: string) => lecture(x.pid).documents.find((d) => d.id === id)!.version;
      const e = lecture(x.pid).entreprise;
      const tva = nom !== "velo";
      faire({ op: "entreprise", id: x.pid, version: e.version, valeur: { ...e.valeur, forme: nom === "boutique" ? "SAS" : "EI", factureTva: tva, tva: nom === "electricien" ? "FR00000000086" : nom === "boutique" ? "FR00000000045" : "", conditions: "Virement ou carte, à 30 jours" } });
      const client = (valeur: object) => faire({ op: "client", id: cle(), version: 0, valeur: { ...M.nouveauClient, ...valeur } });
      const a = client({ nom: "Nadia Berthier", adresse: "14 rue des Tilleuls\n13090 Aix-en-Provence", email: "nadia@client.example", telephone: "06 00 00 01 01" });
      const b = client({ nom: "Cabinet Morel et associés", adresse: "2 avenue Victor-Hugo\n13100 Aix-en-Provence", email: "compta@morel.example", telephone: "04 00 00 01 02", pro: true, siret: "00000000000102", tva: tva ? "FR00000000102" : "" });
      client({ nom: "Une très longue raison sociale pour vérifier que rien ne déborde, Établissements Delacroix-Fontanges et Fils", adresse: "Résidence du Grand Parc, bâtiment C, escalier 4, appartement 312\n13540 Puyricard", email: "adresse.tres.longue.pour.verifier@etablissements-delacroix.example" });
      const taux = (n: number) => (tva ? n : 0);
      const lignes: D["lignes"] = nom === "electricien"
        ? [{ libelle: "Mise aux normes du tableau électrique", milli: 1000, unite: "forfait", tva: taux(1000), prixHT: 78000, remise: 0 }, { libelle: "Pose de prises", milli: 6000, unite: "u", tva: taux(1000), prixHT: 4550, remise: 1000 }, { libelle: "Déplacement et contrôle", milli: 1500, unite: "h", tva: taux(2000), prixHT: 5500, remise: 0 }]
        : nom === "velo"
          ? [{ libelle: "Révision complète", milli: 1000, unite: "forfait", tva: 0, prixHT: 8500, remise: 0 }, { libelle: "Paire de pneus", milli: 1000, unite: "u", tva: 0, prixHT: 5990, remise: 500 }]
          : [{ libelle: "Tapis de yoga rose poudré", milli: 12000, unite: "u", tva: 2000, prixHT: 5750, remise: 1500 }, { libelle: "Brique de yoga en liège", milli: 24000, unite: "u", tva: 2000, prixHT: 2000, remise: 1000 }];
      const doc = (p: Partial<D>) => { const id = faire({ op: "brouillon", id: cle(), version: 0, valeur: { type: "devis", clientId: a, objet: "Travaux", operation: nom === "boutique" ? "biens" : "services", livraison: "", commande: "", execution: auj, echeance: terme, notes: "", lignes, travail: M.nouveauTravail, ...M.reglagesDocument, ...p } as D }); return id; };
      const emis = (p: Partial<D>) => { const id = doc(p); faire({ op: "emettre", id, version: v(id) }); return id; };
      const objet = { electricien: "Mise aux normes de la maison", velo: "Remise en route du vélo de ville", boutique: "Équipement du studio de yoga" }[nom]!;
      try {
        doc({ objet: `${objet}, seconde tranche` });
        emis({ objet: `${objet}, en attente de réponse`, clientId: b, acompte: 3000 });
        const d = emis({ objet, acompte: 3000 });
        faire({ op: "decision", id: d, version: v(d), accord: true });
        const ac = faire({ op: "acompte", id: d, version: v(d), taux: 3000, echeance: terme });
        const reste = (id: string) => M.suivi(lecture(x.pid).documents.find((y) => y.id === id)!.valeur, auj).reste;
        faire({ op: "paiement", id: ac, version: v(ac), montant: reste(ac), date: auj, mode: "virement", reference: "Acompte" });
        const so = faire({ op: "convertir", id: d, version: v(d), execution: auj, echeance: terme });
        faire({ op: "paiement", id: so, version: v(so), montant: Math.floor(reste(so) / 2), date: auj, mode: "carte", reference: "" });
        const f = emis({ type: "facture", objet: `${objet}, à rembourser en partie`, clientId: b });
        const t = M.aCrediter(lecture(x.pid).documents.find((y) => y.id === f)!.valeur)[0];
        faire({ op: "avoir", id: f, version: v(f), motif: "Geste commercial", montants: [{ taux: t.taux, ttc: 1000 }] });
      } catch (err) { console.log(`Gestion de ${x.nom} : ${String((err as Error).stack).slice(0, 700)}`); }
      ensureSiteTables();
      const demande = (n: string, champs: object, email: string, kind: string) => c.db.run("INSERT OR IGNORE INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?)", `essai-${nom}-${n}`, x.pid, "essai", "essai.example", "/contact", JSON.stringify(champs), email, c.db.now() - 3600_000 * Number(n), "queued", kind);
      demande("2", { name: "Hugo Lemaire", phone: "06 00 00 02 02", ville: "Aix-en-Provence", message: "Bonjour, j'aimerais refaire l'éclairage du salon et de la cuisine. Pouvez-vous me faire un devis ?" }, "hugo@client.example", "devis");
      demande("30", { name: "Aïcha Benali", message: "Quels sont vos délais en janvier ?" }, "aicha@client.example", "contact");
    }
    // Le réparateur de vélos : son site monté par SINA n'a pas de réservation, l'agenda du Studio la donne.
    const velo = c.clients.velo;
    if (velo && !R.rdvSource(velo.pid)) {
      const p = loadProject(velo.pid), s = p.services ?? emptyServiceProfile();
      if (!s.services.some((y: { name: string }) => y.name.trim())) saveServices(velo.pid, { ...s, services: [{ name: "Révision complète", description: "Freins, vitesses, roues et transmission.", price: "85 €", duration: "1 h 30" }, { name: "Crevaison", description: "Chambre à air comprise.", price: "15 €", duration: "30 min" }, { name: "Diagnostic", description: "", price: "", duration: "" }] });
      R.ouvrirAgenda(velo.pid);
      const r = readPrestations(velo.pid)!;
      savePrestations(velo.pid, { services: r.services.map((y) => ({ id: y.id, name: y.name, short: y.short, duration: y.duration ?? 30, price: y.price, priceFrom: y.priceFrom })), hours: Object.fromEntries(["tue", "wed", "thu", "fri", "sat"].map((j) => [j, "09:30-12:30, 14:00-18:30"])) });
      R.setRdvLive(velo.pid, true);
      const jour = new Date(c.jours(2)); while (jour.getUTCDay() < 2) jour.setUTCDate(jour.getUTCDate() + 1);
      const date = jour.toISOString().slice(0, 10), service = readPrestations(velo.pid)!.services[0].id;
      R.proCreate(velo.pid, "salon", { service, date, time: "09:30", firstName: "Hugo", lastName: "Lemaire", email: "hugo@client.example", phone: "06 00 00 02 02", note: "Le frein arrière grince." });
      R.proCreate(velo.pid, "salon", { service, date, time: "14:00", firstName: "Mireille", lastName: "", email: "", phone: "06 00 00 03 03" });
    }
    // Deux qui sont déjà venus : pris comme les autres, puis reculés dans le passé.
    if (velo && R.rdvSource(velo.pid) && !c.db.one("SELECT 1 FROM salon_appointments WHERE project_id=? AND email='aurelie@client.example'", velo.pid)) {
      const jour = new Date(c.jours(9)); while (jour.getUTCDay() !== 5) jour.setUTCDate(jour.getUTCDate() + 1);
      const date = jour.toISOString().slice(0, 10), service = readPrestations(velo.pid)!.services[0].id;
      for (const [time, firstName, lastName, email, il] of [["09:30", "Aurélie", "Blanc", "aurelie@client.example", 3], ["14:00", "Karim", "Saïdi", "karim.saidi@client.example", 8]] as const)
        c.db.run("UPDATE salon_appointments SET date=? WHERE project_id=? AND number=?", M.jour(c.jours(-il)), velo.pid, R.proCreate(velo.pid, "salon", { service, date, time, firstName, lastName, email, phone: "", note: "" }));
    }
  });
}
