"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Select } from "../../ui";
import { useT } from "../../i18n";
import {
  calcul,
  decalage,
  nouveauTravail,
  type Brouillon,
  type Ligne,
  type Gestion,
  type Fiche,
  type DocumentCommercial,
} from "@/lib/gestion/modele";
import { Texte, Nombre, LigneInfo, grille, classe, cadre, identite, useEuros, type Props } from "./champs";

function ligne(): Ligne {
  return { libelle: "", unite: "unité", milli: 1000, prixHT: 0, tva: 2000, remise: 0 };
}
export function preparer(
  g: Gestion,
  type: Brouillon["type"],
  source?: Fiche<DocumentCommercial>,
  copie = false,
): Fiche<Brouillon> {
  const d = source?.valeur;
  return {
    ...identite(copie ? undefined : source),
    valeur: {
      type,
      clientId: d?.clientId ?? (g.clients.length === 1 ? g.clients[0].id : ""),
      objet: d?.objet ?? "",
      operation: d?.operation ?? "biens",
      livraison: d?.livraison ?? "",
      commande: d?.commande ?? "",
      execution: copie ? "" : (d?.execution ?? ""),
      echeance: !copie && d ? d.echeance : decalage(g.jour, 30),
      notes: d?.notes ?? "",
      lignes: d?.lignes ?? [ligne()],
      travail: d?.travail ?? nouveauTravail,
    },
  };
}
export function Somme({ lignes }: { lignes: Ligne[] }) {
  const t = useT(),
    eur = useEuros(),
    s = calcul(lignes);
  return (
    <div className="grid min-w-0 gap-2 rounded-2xl bg-paper-2 p-4">
      <LigneInfo nom={t("Total HT", "Subtotal")}>{eur(s.ht)}</LigneInfo>
      {s.tva.map((x) => (
        <LigneInfo key={x.taux} nom={t("TVA ", "VAT ") + x.taux + " %"}>
          {eur(x.montant)}
        </LigneInfo>
      ))}
      <LigneInfo nom={t("Total TTC", "Total incl. VAT")} fort>
        {eur(s.ttc)}
      </LigneInfo>
    </div>
  );
}
export function Dates({
  devis,
  execution,
  echeance,
  set,
}: {
  devis: boolean;
  execution: string;
  echeance: string;
  set: (v: Partial<Pick<Brouillon, "execution" | "echeance">>) => void;
}) {
  const t = useT();
  return (
    <div className={grille}>
      <Texte
        nom={devis ? t("Valable jusqu’au", "Valid through") : t("Échéance", "Due date")}
        type="date"
        v={echeance}
        set={(echeance) => set({ echeance })}
        requis
      />
      <Texte
        nom={t("Livraison ou exécution", "Delivery or completion")}
        type="date"
        v={execution}
        set={(execution) => set({ execution })}
        requis={!devis}
      />
    </div>
  );
}
export default function Edition({
  g,
  busy,
  enregistrer,
  fiche,
  fin,
}: Props & { fiche: Fiche<Brouillon>; fin: (s?: string) => void }) {
  const t = useT(),
    eur = useEuros();
  const [d, changer] = useState(fiche.valeur);
  function fermer() {
    if (
      JSON.stringify(d) === JSON.stringify(fiche.valeur) ||
      confirm(t("Fermer sans enregistrer les changements ?", "Discard unsaved changes?"))
    )
      fin();
  }
  const set = (v: Partial<Brouillon>) => changer({ ...d, ...v });
  const setL = (i: number, v: Partial<Ligne>) => set({ lignes: d.lignes.map((l, n) => (n === i ? { ...l, ...v } : l)) });
  const w = d.travail;
  const setT = (v: Partial<typeof w>) => set({ travail: { ...w, ...v } });
  const details = calcul(d.lignes).details;
  const devis = d.type === "devis";
  const chantier = w.metier === "batiment" || w.metier === "jardinage";
  const invalide = d.lignes.some((l) => l.milli < 1 || l.milli * l.prixHT > 100_000_000_000);
  return (
    <form
      className={cadre}
      onSubmit={async (e) => {
        e.preventDefault();
        const id = await enregistrer({ op: "brouillon", ...identite(fiche), valeur: d });
        if (id) fin(id);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{devis ? t("Devis gratuit", "Free quote") : t("Facture", "Invoice")}</h2>
        <Button variant="secondary" type="button" onClick={fermer}>
          {t("Fermer", "Close")}
        </Button>
      </div>
      <div className={grille}>
        <label className={classe}>
          {t("Client", "Customer")}
          <Select required value={d.clientId} onChange={(e) => set({ clientId: e.target.value })}>
            <option value="">{t("Sélectionner", "Choose")}</option>
            {g.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.valeur.nom} · {c.valeur.email || c.valeur.telephone}
              </option>
            ))}
          </Select>
        </label>
        <label className={classe}>
          {t("Opération", "Transaction")}
          <Select value={d.operation} onChange={(e) => set({ operation: e.target.value as Brouillon["operation"] })}>
            <option value="biens">{t("Livraison de biens", "Goods")}</option>
            <option value="services">{t("Prestation de services", "Services")}</option>
            <option value="mixte">{t("Biens et services", "Goods and services")}</option>
          </Select>
        </label>
      </div>
      <Texte nom={t("Objet", "Subject")} v={d.objet} set={(objet) => set({ objet })} requis />
      <Dates {...d} devis={devis} set={set} />
      <div className={grille}>
        <Texte
          nom={t("N° du bon de commande", "Purchase order number")}
          v={d.commande}
          set={(commande) => set({ commande })}
          max={120}
        />
        <Texte
          nom={t("Lieu de livraison ou d’intervention", "Delivery or work address")}
          v={d.livraison}
          set={(livraison) => set({ livraison })}
          max={600}
        />
      </div>
      <h3 className="font-semibold">{t("Articles et prestations", "Goods and services")}</h3>
      {d.lignes.map((l, i) => (
        <fieldset key={i} className="grid min-w-0 gap-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-xs text-muted">
            {t("Ligne ", "Line ")}
            {i + 1}
          </legend>
          {g.produits.length > 0 && (
            <label className={classe}>
              {t("Catalogue TTC → prix HT selon la TVA de la ligne", "Catalogue gross → net price at line VAT rate")}
              <Select
                value=""
                onChange={(e) => {
                  const produit = g.produits.find((x) => x.id === e.target.value);
                  if (produit)
                    setL(i, { libelle: produit.nom, prixHT: Math.round((produit.prix * 10000) / (10000 + l.tva)) });
                }}
              >
                <option value="">{t("Importer un article", "Import item")}</option>
                {g.produits.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nom} · {eur(x.prix)}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <Texte
            nom={t("Désignation", "Description")}
            v={l.libelle}
            set={(libelle) => setL(i, { libelle })}
            max={360}
            requis
          />
          <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-5">
            <Nombre
              nom={t("Quantité", "Quantity")}
              min={1}
              dec={3}
              max={10_000_000}
              v={l.milli}
              set={(milli) => setL(i, { milli })}
              unite=""
            />
            <Texte nom={t("Unité", "Unit")} requis max={30} v={l.unite} set={(unite) => setL(i, { unite })} />
            <Nombre nom={t("Prix unitaire HT", "Unit price excl. VAT")} v={l.prixHT} set={(prixHT) => setL(i, { prixHT })} />
            <Nombre nom={t("TVA", "VAT")} unite="%" max={10000} v={l.tva} set={(tva) => setL(i, { tva })} />
            <Nombre nom={t("Remise", "Discount")} unite="%" max={10000} v={l.remise} set={(remise) => setL(i, { remise })} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <strong>
              {eur(details[i].totalHT)} {t("HT", "net")}
            </strong>
            <Button
              variant="ghost"
              type="button"
              size="sm"
              disabled={d.lignes.length === 1}
              onClick={() => set({ lignes: d.lignes.filter((_, n) => n !== i) })}
              aria-label={t("Retirer la ligne ", "Remove line ") + (i + 1)}
              icon={<Trash2 size={16} />}
            />
          </div>
        </fieldset>
      ))}
      <div>
        <Button
          variant="secondary"
          disabled={d.lignes.length >= 60}
          type="button"
          onClick={() => set({ lignes: [...d.lignes, ligne()] })}
          icon={<Plus size={16} />}
        >
          {t("Ajouter une ligne", "Add line")}
        </Button>
      </div>
      {invalide && (
        <p role="alert" className="text-sm text-bad">
          {t("Vérifie les quantités et la limite de 1 M€ HT par ligne.", "Check quantities and the €1m limit per line.")}
        </p>
      )}
      <Somme lignes={d.lignes} />
      <label className={classe}>
        {t("Métier et mentions complémentaires", "Trade and required details")}
        <Select value={w.metier} onChange={(e) => setT({ metier: e.target.value as typeof w.metier })}>
          <option value="autre">{t("Vente ou autre activité", "Retail or other")}</option>
          <option value="batiment">{t("Bâtiment", "Construction")}</option>
          <option value="jardinage">{t("Jardinage", "Gardening")}</option>
          <option value="depannage">{t("Dépannage", "Repairs")}</option>
          <option value="services-personne">{t("Services à la personne", "Personal services")}</option>
        </Select>
      </label>
      {(chantier || w.metier === "depannage") && (
        <div className={grille}>
          <Nombre
            nom={t("Taux horaire TTC", "Hourly rate incl. VAT")}
            v={w.tauxHoraireTTC ?? 0}
            set={(tauxHoraireTTC) => setT({ tauxHoraireTTC })}
          />
          <Texte
            nom={t("Décompte du temps", "Time billing")}
            v={w.decompteTemps}
            set={(decompteTemps) => setT({ decompteTemps })}
          />
          <Nombre
            nom={t("Déplacement TTC", "Travel incl. VAT")}
            v={w.deplacement ?? 0}
            set={(deplacement) => setT({ deplacement })}
          />
          <p className="text-xs text-muted">
            {t(
              "Précise 0 si gratuit. Ajoute les frais facturés aux lignes du document.",
              "Enter 0 if free. Add billed costs to the document lines.",
            )}
          </p>
        </div>
      )}
      {chantier && (
        <div className={grille}>
          <Texte nom={t("Volume de déchets", "Waste volume")} v={w.quantite} set={(quantite) => setT({ quantite })} />
          <Texte nom={t("Tri", "Sorting")} v={w.tri} set={(tri) => setT({ tri })} />
          <Texte
            nom={t("Point de collecte et adresse", "Collection point and address")}
            max={400}
            v={w.collecte}
            set={(collecte) => setT({ collecte })}
          />
          <Nombre nom={t("Coût des déchets", "Waste costs")} v={w.cout ?? 0} set={(cout) => setT({ cout })} />
        </div>
      )}
      {w.metier === "batiment" && (
        <div className={grille}>
          <Texte nom={t("Assureur", "Insurer")} v={w.assureur} set={(assureur) => setT({ assureur })} />
          <Texte
            nom={t("Coordonnées de l’assureur", "Insurer contact")}
            v={w.coordonnees}
            set={(coordonnees) => setT({ coordonnees })}
          />
          <Texte
            nom={t("Zone de couverture", "Coverage area")}
            v={w.couverture}
            set={(couverture) => setT({ couverture })}
          />
        </div>
      )}
      <Texte
        nom={t("Précisions et mentions spécifiques", "Notes and specific terms")}
        max={1800}
        v={d.notes}
        set={(notes) => set({ notes })}
        large
      />
      <p className="text-xs text-muted">
        {t(
          "Enregistrer reprend les coordonnées actuelles du client et de l’entreprise. Vérifie le document avant de l’émettre.",
          "Saving uses the latest customer and business details. Check the document before issue.",
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || invalide}>{t("Enregistrer le brouillon", "Save draft")}</Button>
        <Button variant="secondary" type="button" onClick={fermer}>
          {t("Annuler", "Cancel")}
        </Button>
      </div>
    </form>
  );
}
