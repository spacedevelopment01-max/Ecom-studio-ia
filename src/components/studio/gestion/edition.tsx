"use client";
import { useLayoutEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Select } from "../../ui";
import { useT } from "../../i18n";
import {
  calcul,
  decalage,
  nouveauTravail,
  repartir,
  reglagesDocument,
  sansPrix,
  somme,
  type Brouillon,
  type Ligne,
  type Gestion,
  type Fiche,
  type DocumentCommercial,
} from "@/lib/gestion/modele";
import { conseils } from "@/lib/gestion/conseils";
import { brouillonValable, poserBrouillon } from "../garde";
import { useSaisie } from "../saisie";
import { Avis, Choix, Texte, Nombre, LigneInfo, grille, classe, cadre, identite, useConfirmation, useEuros, type Props } from "./champs";

function ligne(tva = 2000): Ligne {
  return { libelle: "", unite: "unité", milli: 1000, prixHT: 0, tva, remise: 0 };
}
const TAUX = [2000, 1000, 550, 210, 0];
export function TauxTva({ v, set }: { v: number; set: (n: number) => void }) {
  const t = useT();
  // Un taux hors de la liste se montre toujours tel quel : une ligne retirée au-dessus de lui faisait lire « 20 % » pendant que le total en comptait un autre.
  const [ecrit, saisir] = useState(false),
    autre = ecrit || !TAUX.includes(v);
  if (autre && !ecrit) saisir(true);
  if (autre) return <Nombre nom={t("TVA", "VAT")} unite="%" max={10000} v={v} set={set} />;
  return (
    <label className={classe}>
      {t("TVA", "VAT")}
      <Select value={String(v)} onChange={(e) => (e.target.value === "autre" ? saisir(true) : set(+e.target.value))}>
        {TAUX.map((x) => (
          <option key={x} value={x}>
            {String(x / 100).replace(".", t(",", "."))}&nbsp;%
          </option>
        ))}
        <option value="autre">{t("Autre taux", "Other rate")}</option>
      </Select>
    </label>
  );
}
export function preparer(
  g: Gestion,
  type: Brouillon["type"],
  source?: Fiche<DocumentCommercial>,
  copie = false,
  clientId = "",
): Fiche<Brouillon> {
  const d = source?.valeur;
  return {
    ...identite(copie ? undefined : source),
    valeur: {
      type,
      clientId: d?.clientId ?? (clientId || (g.clients.length === 1 ? g.clients[0].id : "")),
      objet: d?.objet ?? "",
      operation: d?.operation ?? (g.services ? "services" : "biens"),
      livraison: d?.livraison ?? "",
      commande: d?.commande ?? "",
      execution: copie ? "" : (d?.execution ?? ""),
      echeance: !copie && d ? d.echeance : decalage(g.jour, 30),
      notes: d?.notes ?? "",
      lignes: d?.lignes ?? [ligne(g.entreprise.valeur.factureTva === false ? 0 : 2000)],
      travail: d?.travail ?? g.dernierTravail ?? nouveauTravail,
      gratuit: d?.gratuit ?? reglagesDocument.gratuit,
      prixDevis: d?.prixDevis ?? 0,
      exemption: d?.exemption ?? "",
      acompte: d?.acompte ?? 0,
      lieuAccord: d?.lieuAccord ?? reglagesDocument.lieuAccord,
    },
  };
}
type Montants = Pick<DocumentCommercial, "lignes" | "repartition" | "acomptes">;
export function Somme({ d, nette, avoir }: { d: Montants; nette: boolean; avoir?: boolean }) {
  const t = useT(),
    eur = useEuros(),
    brut = repartir(d, false),
    total = somme(brut),
    fin = somme(repartir(d));
  return (
    <div className="grid min-w-0 gap-2 rounded-2xl bg-paper-2 p-4">
      {!nette && (
        <>
          <LigneInfo nom={t("Total HT", "Subtotal")}>{eur(total.ht)}</LigneInfo>
          {brut.map((x) => (
            <LigneInfo key={x.taux} nom={t("TVA ", "VAT ") + String(x.taux / 100).replace(".", t(",", ".")) + "\u00a0%"}>
              {eur(x.tva)}
            </LigneInfo>
          ))}
        </>
      )}
      {d.acomptes?.map((a) => (
        <LigneInfo key={a.numero} nom={t("Acompte déjà facturé ", "Deposit already invoiced ") + a.numero}>
          −{eur(somme(a.repartition).ttc)}
        </LigneInfo>
      ))}
      <LigneInfo
        nom={
          avoir
            ? t("Montant rendu", "Amount credited")
            : d.acomptes?.length
              ? t("Net à payer", "Net payable")
              : nette
                ? t("Total à payer", "Total payable")
                : t("Total TTC", "Total incl. VAT")
        }
        fort
      >
        {eur(fin.ttc)}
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
        nom={devis ? t("Date prévue (facultatif)", "Planned date (optional)") : t("Date de la livraison ou des travaux", "Delivery or completion date")}
        type="date"
        v={execution}
        set={(execution) => set({ execution })}
        requis={!devis}
      />
    </div>
  );
}
const laisse = (projet: string) => `gestion:document-ouvert:${projet}`;
/** Le devis ou la facture qu'il était en train d'écrire quand il est parti voir un autre onglet. Émis ou effacé entre-temps : plus rien à reprendre. */
export function documentLaisse(g: Gestion): Fiche<Brouillon> | null {
  const f = brouillonValable<Fiche<Brouillon>>(laisse(g.entreprise.id), ""), d = f && g.documents.find((x) => x.id === f.id);
  return f && (d ? !d.valeur.numero : !f.version) ? f : null;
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
  const { demander, fenetre } = useConfirmation();
  // Le brouillon du moment : SINA peut le compléter pendant qu'il l'écrit. Parti de l'ancienne version, « Enregistrer » était refusé à chaque fois.
  const actuel = g.documents.find((x) => x.id === fiche.id && !x.valeur.numero),
    serveur = actuel ? preparer(g, fiche.valeur.type, actuel) : fiche;
  const { saisie: d, changer: set, change, oublier } = useSaisie(serveur.valeur, fiche.id, "gestion:document");
  // Un tour dans son agenda pour vérifier une date, et le devis était perdu : la Gestion le rouvre où il l'avait laissé.
  useLayoutEffect(() => poserBrouillon(laisse(g.entreprise.id), change ? { depart: "", valeur: fiche } : null), [g.entreprise.id, change, fiche]);
  const finir = (s?: string) => {
    oublier();
    poserBrouillon(laisse(g.entreprise.id), null);
    fin(s);
  };
  const e = g.entreprise.valeur,
    nette = e.factureTva === false,
    client = g.clients.find((c) => c.id === d.clientId)?.valeur;
  async function fermer() {
    if (
      !change ||
      (await demander({
        titre: t("Fermer sans enregistrer ?", "Close without saving?"),
        texte: t("Ce que vous venez d’écrire sera perdu.", "What you just wrote will be lost."),
        bouton: t("Fermer sans enregistrer", "Close without saving"),
        danger: true,
      }))
    )
      finir();
  }
  const setL = (i: number, v: Partial<Ligne>) => set({ lignes: d.lignes.map((l, n) => (n === i ? { ...l, ...v } : l)) });
  const w = d.travail;
  const setT = (v: Partial<typeof w>) => set({ travail: { ...w, ...v } });
  const lignes = nette ? d.lignes.map((l) => ({ ...l, tva: 0 })) : d.lignes;
  const details = calcul(lignes).details;
  const avis = client
    ? conseils({ ...d, lignes, client, entreprise: e, numero: "", date: g.jour, paiements: [] }).filter((c) => c.cle !== "electronique")
    : [];
  const devis = d.type === "devis";
  const chantier = w.metier === "batiment" || w.metier === "jardinage";
  const invalide = d.lignes.some((l) => l.milli < 1 || l.milli * l.prixHT > 100_000_000_000);
  return (
    <>
    {fenetre}
    <form
      className={cadre}
      onSubmit={async (e) => {
        e.preventDefault();
        const id = await enregistrer({ op: "brouillon", ...identite(serveur), valeur: d });
        if (id) finir(id);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{devis ? t("Votre devis", "Your quote") : t("Votre facture", "Your invoice")}</h2>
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
                {[c.valeur.nom, c.valeur.email || c.valeur.telephone].filter(Boolean).join(" · ")}
              </option>
            ))}
          </Select>
        </label>
        <label className={classe}>
          {t("Vous vendez", "You are selling")}
          <Select value={d.operation} onChange={(e) => set({ operation: e.target.value as Brouillon["operation"] })}>
            <option value="biens">{t("Des produits", "Goods")}</option>
            <option value="services">{t("Un service", "Services")}</option>
            <option value="mixte">{t("Les deux", "Both")}</option>
          </Select>
        </label>
      </div>
      <Texte
        nom={t("De quoi s’agit-il ?", "What is it about?")}
        v={d.objet}
        set={(objet) => set({ objet })}
        requis
        exemple={g.services ? t("Rénovation du tableau électrique", "Switchboard renovation") : t("Commande de mars", "March order")}
      />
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
      <h3 className="font-semibold">{t("Ce que vous facturez", "What you charge for")}</h3>
      {d.lignes.map((l, i) => (
        <fieldset key={i} className="grid min-w-0 gap-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-xs text-muted">
            {t("Ligne ", "Line ")}
            {i + 1}
          </legend>
          {g.produits.length > 0 && (
            <label className={classe}>
              {t("Reprendre un article ou une prestation (facultatif)", "Use an item or service (optional)")}
              <Select
                value=""
                onChange={(x) => {
                  const p = g.produits.find((y) => y.id === x.target.value);
                  if (p)
                    setL(i, {
                      libelle: p.nom,
                      ...(p.prix ? { prixHT: Math.round((p.prix * 10000) / (10000 + (nette ? 0 : l.tva))), offert: undefined } : {}),
                    });
                }}
              >
                <option value="">{t("Choisir", "Choose")}</option>
                {g.produits.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nom} · {x.prix ? eur(x.prix) : t("prix à saisir", "price to enter")}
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
          <div className="grid min-w-0 grid-cols-2 gap-3 @2xl:grid-cols-5">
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
            <Nombre nom={nette ? t("Prix unitaire", "Unit price") : t("Prix unitaire HT", "Unit price excl. VAT")} v={l.prixHT} set={(prixHT) => setL(i, { prixHT, ...(prixHT ? { offert: undefined } : {}) })} />
            {!nette && <TauxTva v={l.tva} set={(tva) => setL(i, { tva })} />}
            <Nombre nom={t("Remise", "Discount")} unite="%" max={10000} v={l.remise} set={(remise) => setL(i, { remise })} />
          </div>
          {l.prixHT === 0 && (
            <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" data-sans-prix={sansPrix(l) ? "1" : undefined}>
              <input type="checkbox" checked={!!l.offert} onChange={(x) => setL(i, { offert: x.target.checked || undefined })} />
              {t("Offert", "Free of charge")}
              {sansPrix(l) && <span className="text-warn">{t("Sinon, donnez son prix : ce document ne peut pas être émis sans.", "Otherwise, give its price: this document can’t be issued without it.")}</span>}
            </label>
          )}
          <div className="flex items-center justify-between gap-3">
            <strong className={sansPrix(l) ? "font-normal text-warn" : undefined}>
              {sansPrix(l) ? t("prix à donner", "price needed") : l.prixHT === 0 ? t("offert", "free") : eur(details[i].totalHT)}
              {nette || l.prixHT === 0
                ? ""
                : " " + t("HT", "net") + " · " + eur(Math.round((details[i].totalHT * (10000 + l.tva)) / 10000)) + " " + t("TTC", "gross")}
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
          onClick={() => set({ lignes: [...d.lignes, ligne(d.lignes.at(-1)?.tva)] })}
          icon={<Plus size={16} />}
        >
          {t("Ajouter une ligne", "Add line")}
        </Button>
      </div>
      {invalide && (
        <p role="alert" className="text-sm text-bad">
          {t("Vérifiez les quantités et la limite de 1 M€ HT par ligne.", "Check quantities and the €1m limit per line.")}
        </p>
      )}
      <Somme d={{ lignes }} nette={nette} />
      {!nette && lignes.some((l) => l.tva === 0) && (
        <Texte
          nom={t("Mention pour les lignes à 0 % (vide : celle de votre entreprise)", "Statement for 0% lines (empty: your default)")}
          v={d.exemption}
          max={360}
          exemple={e.exemption || t("Autoliquidation, article 283-2 nonies du CGI", "Reverse charge")}
          set={(exemption) => set({ exemption })}
        />
      )}
      {devis && (
        <div className="grid min-w-0 gap-4 rounded-2xl border border-line p-4">
          <h3 className="font-semibold">{t("L’accord et l’acompte", "Approval and deposit")}</h3>
          {client && !client.pro && (
            <Choix
              nom={t("Où votre client donnera-t-il son accord ?", "Where will your customer approve?")}
              v={d.lieuAccord}
              set={(lieuAccord) => set({ lieuAccord })}
              choix={[
                { v: "distance", nom: t("À distance (e-mail, courrier)", "Remotely (email, post)") },
                { v: "domicile", nom: t("Chez lui", "At their home") },
                { v: "urgence", nom: t("Chez lui, réparation urgente", "At their home, urgent repair") },
                { v: "etablissement", nom: t("Dans mes locaux", "At my premises") },
              ]}
              aide={
                d.lieuAccord === "etablissement"
                  ? t("Pas de délai pour renoncer dans ce cas.", "No withdrawal period in this case.")
                  : d.lieuAccord === "urgence"
                    ? t(
                        "Pas de délai pour renoncer aux travaux strictement nécessaires à l’urgence, s’il vous a appelé pour ça.",
                        "No withdrawal period for work strictly needed for the emergency they called you for.",
                      )
                    : t(
                        "Un particulier a alors 14 jours pour renoncer. Le texte et le formulaire obligatoires sont ajoutés tout seuls.",
                        "A private customer then has 14 days to withdraw. The compulsory text and form are added for you.",
                      )
              }
            />
          )}
          <div className={grille}>
            <Nombre
              nom={t("Acompte demandé à la commande", "Deposit requested with the order")}
              unite="%"
              max={9000}
              v={d.acompte}
              set={(acompte) => set({ acompte })}
            />
            <label className={classe}>
              {t("Ce devis est", "This quote is")}
              <Select
                value={d.gratuit ? "gratuit" : "payant"}
                onChange={(x) => set({ gratuit: x.target.value === "gratuit" })}
              >
                <option value="gratuit">{t("Gratuit", "Free")}</option>
                <option value="payant">{t("Payant", "Charged")}</option>
              </Select>
            </label>
            {!d.gratuit && (
              <Nombre nom={t("Prix du devis, TTC", "Price of the quote, incl. VAT")} min={1} v={d.prixDevis} set={(prixDevis) => set({ prixDevis })} />
            )}
          </div>
        </div>
      )}
      {avis.map((c) => (
        <Avis key={c.cle} ton={c.cle === "delai" || c.cle === "mediateur" ? "attention" : "info"}>
          {t(c.fr, c.en)}
        </Avis>
      ))}
      <label className={classe}>
        {t("Type de travail, pour les mentions obligatoires", "Type of work, for the required statements")}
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
              "Laissez 0 si c’est gratuit. Ce que vous facturez s’écrit dans les lignes au-dessus.",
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
      {w.metier === "services-personne" && !(e.sapNumero && e.sapMode) && (
        <Avis ton="attention">
          {t(
            "Ajoutez votre numéro de déclaration ou d’agrément et votre mode d’intervention dans l’onglet Entreprise.",
            "Add your registration number and service mode in the Business details tab.",
          )}
        </Avis>
      )}
      {(chantier || w.metier === "depannage") && !e.assurance && !w.assureur && (
        <Avis ton="attention">
          {t(
            "Avez-vous une assurance professionnelle obligatoire, comme la décennale ? Répondez une fois dans l’onglet Entreprise, elle sera reprise partout.",
            "Do you hold compulsory professional insurance? Answer once in the Business details tab and it will be reused everywhere.",
          )}
        </Avis>
      )}
      {(w.metier === "batiment" || w.assureur) && e.assurance !== "oui" && (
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
          "Rien n’est envoyé : vous verrez l’aperçu avant d’émettre.",
          "Nothing is sent: you will see a preview before issuing.",
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || invalide}>{t("Enregistrer le brouillon", "Save draft")}</Button>
        <Button variant="secondary" type="button" onClick={fermer}>
          {t("Annuler", "Cancel")}
        </Button>
      </div>
    </form>
    </>
  );
}
