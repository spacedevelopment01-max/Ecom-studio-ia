"use client";
import { useState } from "react";
import { Download, Printer, Plus } from "lucide-react";
import { Button, Select, Input } from "../../ui";
import { useT } from "../../i18n";
import { bilan, suivi, decalage, modes, type Brouillon, type Fiche, type DocumentCommercial } from "@/lib/gestion/modele";
import { Texte, Nombre, Indicateur, classe, grille, cadre, identite, useEuros, type Props } from "./champs";
import Edition, { preparer, Somme, Dates } from "./edition";

const date = (j: string) => j.split("-").reverse().join("/");
function useLibelles() {
  const t = useT();
  return {
    converti: t("Facturé", "Invoiced"),
    devis: t("Devis", "Quote"),
    facture: t("Facture", "Invoice"),
    avoir: t("Avoir", "Credit note"),
    ouvert: t("En attente d’accord", "Awaiting approval"),
    expire: t("Expiré", "Expired"),
    brouillon: t("Brouillon", "Draft"),
    accepte: t("Accepté", "Accepted"),
    refuse: t("Refusé", "Declined"),
    attente: t("À régler", "Unpaid"),
    partiel: t("Partiel", "Partial"),
    retard: t("En retard", "Overdue"),
    paye: t("Payé", "Paid"),
    credite: t("Crédité", "Credited"),
    carte: t("Carte", "Card"),
    virement: t("Virement", "Transfer"),
    especes: t("Espèces", "Cash"),
    cheque: t("Chèque", "Cheque"),
    autre: t("Autre", "Other"),
  };
}
type Piece = Fiche<DocumentCommercial>;
export default function Documents(props: Props & { url: string; voir: (x: string) => void }) {
  const { g, url, voir } = props;
  const t = useT(),
    n = useLibelles(),
    eur = useEuros();
  const [edition, modifier] = useState<Fiche<Brouillon> | null>(null);
  const [selection, ouvrir] = useState(""),
    [filtre, filtrer] = useState(""),
    [q, chercher] = useState("");
  const b = bilan(g.documents, g.jour);
  const liste = g.documents.filter(({ valeur: d }) => {
    const s = suivi(d, g.jour);
    return (
      (!filtre ||
        filtre === d.type ||
        filtre === s.statut ||
        (filtre === "partiel" && s.reste > 0 && s.regle > 0) ||
        (filtre === "solde" && s.reste > 0)) &&
      [d.numero, d.client.nom, d.objet, d.source].join(" ").toLowerCase().includes(q.trim().toLowerCase())
    );
  });
  const f = g.documents.find((x) => x.id === selection);
  function fin(cle?: string) {
    modifier(null);
    if (cle) {
      ouvrir(cle);
      filtrer("");
      chercher("");
    }
  }
  function editer(type: Brouillon["type"], x?: Piece, copie = false) {
    modifier(preparer(g, type, x, copie));
  }
  const pret = g.clients.length > 0 && !!g.entreprise.valeur.nom;
  if (edition) return <Edition {...props} fiche={edition} fin={fin} />;
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-4">
        <Indicateur nom={t("Encaissé", "Received")}>{eur(b.encaisse)}</Indicateur>
        <Indicateur nom={t("À encaisser", "Outstanding")}>{eur(b.reste)}</Indicateur>
        <Indicateur nom={t("Dont en retard", "Of which overdue")} bad={b.retard > 0}>
          {eur(b.retard)}
        </Indicateur>
        <Indicateur nom={t("Devis en attente", "Pending quotes")}>{b.devis}</Indicateur>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!pret} icon={<Plus size={16} />} onClick={() => editer("devis")}>
          {t("Nouveau devis", "New quote")}
        </Button>
        <Button disabled={!pret} variant="secondary" icon={<Plus size={16} />} onClick={() => editer("facture")}>
          {t("Nouvelle facture", "New invoice")}
        </Button>
        <a href={url + "?format=csv"} download className="inline-flex items-center gap-1 px-2 py-2 text-sm underline">
          <Download size={15} />
          {t("Journal CSV", "CSV ledger")}
        </a>
      </div>
      {!pret && (
        <div className="grid gap-3 rounded-2xl bg-paper-2 p-4 text-sm">
          <span>
            {t(
              "Prépare tes documents en renseignant ton entreprise et au moins un client.",
              "Enter your business details and at least one customer to prepare documents.",
            )}
          </span>
          <div className="flex flex-wrap gap-2">
            {!g.entreprise.valeur.nom && (
              <Button variant="secondary" onClick={() => voir("entreprise")}>
                {t("Mon entreprise", "My business")}
              </Button>
            )}
            {!g.clients.length && (
              <Button variant="secondary" onClick={() => voir("clients")}>
                {t("Ajouter un client", "Add customer")}
              </Button>
            )}
          </div>
        </div>
      )}
      {f && (
        <Details
          {...props}
          key={f.id + "-" + f.version}
          f={f}
          ouvrir={ouvrir}
          editer={(copie) => editer(f.valeur.type === "devis" ? "devis" : "facture", f, copie)}
        />
      )}
      <section className={cadre}>
        <div className={grille}>
          <label className={classe}>
            {t("Rechercher", "Search")}
            <Input
              type="search"
              value={q}
              onChange={(e) => chercher(e.target.value)}
              placeholder={t("Client, objet, numéro…", "Customer, subject, number…")}
            />
          </label>
          <label className={classe}>
            {t("Afficher", "Show")}
            <Select value={filtre} onChange={(e) => filtrer(e.target.value)}>
              <option value="">{t("Tous les documents", "All documents")}</option>
              <option value="solde">{t("Reste à encaisser", "Outstanding")}</option>
              {(
                [
                  "devis",
                  "facture",
                  "avoir",
                  "brouillon",
                  "retard",
                  "partiel",
                  "paye",
                  "accepte",
                  "refuse",
                  "converti",
                  "expire",
                ] as const
              ).map((x) => (
                <option key={x} value={x}>
                  {n[x]}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <div className="grid min-w-0 divide-y divide-line">
          {liste.map((x) => {
            const d = x.valeur,
              s = suivi(d, g.jour);
            return (
              <button
                key={x.id}
                type="button"
                className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-4 text-left hover:underline"
                onClick={() => {
                  ouvrir(x.id);
                  requestAnimationFrame(() =>
                    document.getElementById("detail-commercial")?.scrollIntoView({ block: "start" }),
                  );
                }}
              >
                <span className="grid min-w-0 gap-1">
                  <span className="text-xs text-muted">
                    {n[d.type]} {d.numero} · {date(d.date)}
                  </span>
                  <strong className="text-sm">
                    {d.client.nom} · {d.objet}
                  </strong>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <span className={"rounded-full bg-paper-2 px-2.5 py-1 text-xs " + (s.retard ? "text-bad" : "")}>
                    {n[s.statut]}
                  </span>
                  <strong className="text-sm tabular-nums">
                    {d.type === "avoir" ? "−" : ""}
                    {eur(s.total)}
                  </strong>
                </span>
              </button>
            );
          })}
          {!liste.length && (
            <p className="text-sm text-muted">{t("Aucun document à afficher.", "No documents to display.")}</p>
          )}
        </div>
      </section>
      <p className="text-xs leading-relaxed text-muted">
        {t(
          "Les documents sont en français et en euros. Les règlements sont saisis manuellement. Aucun envoi automatique ni transmission à une plateforme de facturation électronique. Vérifie les mentions de ton activité avant utilisation.",
          "French documents in euros. Payments are logged manually. No automatic delivery or e-invoicing network submission. Check trade-specific requirements before use.",
        )}
      </p>
    </div>
  );
}

function Details({
  g,
  f,
  busy,
  enregistrer,
  ouvrir,
  editer,
  url,
}: Props & { f: Piece; ouvrir: (s: string) => void; editer: (copie: boolean) => void; url: string }) {
  const t = useT(),
    n = useLibelles(),
    eur = useEuros();
  const d = f.valeur,
    s = suivi(d, g.jour),
    ref = identite(f);
  const [dates, changer] = useState({ echeance: decalage(g.jour, 30), execution: d.execution || g.jour });
  const [paiement, set] = useState({
    date: g.jour,
    montant: s.reste,
    mode: "virement" as (typeof modes)[number],
    reference: "",
  });
  const [montre, afficher] = useState("");
  const lien =
    d.signature && typeof window !== "undefined" ? window.location.origin + "/api/public/devis/" + d.signature : "";
  const brouillon = !d.numero;
  const suite = g.documents.find((x) => x.valeur.numero === d.suite);
  return (
    <section id="detail-commercial" className={cadre + " scroll-mt-20"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">
            {n[d.type]} {d.numero} · {n[s.statut]}
          </p>
          <h2 className="mt-1 text-xl font-semibold">{d.objet}</h2>
          <p className="text-sm">
            {d.client.nom} · {date(d.date)}
          </p>
          {d.type !== "avoir" && (
            <p className={"text-sm " + (s.retard ? "text-bad" : "text-muted")}>
              {d.type === "devis" ? t("Validité", "Valid until") : t("Échéance", "Due")} · {date(d.echeance)}
            </p>
          )}
          {d.source && (
            <p className="text-xs text-muted">
              {t("Référence", "Reference")} · {d.source}
            </p>
          )}
        </div>
        <Button variant="secondary" size="sm" onClick={() => ouvrir("")}>
          {t("Fermer", "Close")}
        </Button>
      </div>
      <div className="grid min-w-0 gap-1">
        {d.lignes.map((l, i) => (
          <div key={i} className="text-sm">
            {l.milli / 1000} {l.unite} × {eur(l.prixHT)} {t("HT", "net")} · {l.libelle}
            {l.remise > 0 ? " (−" + l.remise / 100 + " %)" : ""}
          </div>
        ))}
      </div>
      <Somme lignes={d.lignes} />
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={url + "?document=" + encodeURIComponent(f.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm hover:border-ink"
        >
          <Printer size={15} />
          {t("Aperçu et PDF", "Preview & PDF")}
        </a>
        {brouillon ? (
          <>
            <Button variant="secondary" disabled={busy} onClick={() => editer(false)}>
              {t("Modifier", "Edit")}
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    t(
                      "Après émission, le numéro et les données seront définitifs. As-tu vérifié l’aperçu ? Aucun envoi automatique.",
                      "This will permanently assign a number and lock the details. Have you checked the preview? No automatic delivery.",
                    ),
                  )
                )
                  void enregistrer({ op: "emettre", ...ref });
              }}
            >
              {t("Émettre", "Issue")}
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  confirm(t("Supprimer ce brouillon ?", "Delete this draft?")) &&
                  (await enregistrer({ op: "supprimer", ...ref }))
                )
                  ouvrir("");
              }}
            >
              {t("Supprimer", "Delete")}
            </Button>
          </>
        ) : (
          <>
            {d.type !== "avoir" && (
              <Button variant="secondary" onClick={() => editer(true)}>
                {t("Dupliquer", "Duplicate")}
              </Button>
            )}
            {suite && (
              <Button variant="secondary" onClick={() => ouvrir(suite.id)}>
                {suite.valeur.numero}
              </Button>
            )}
          </>
        )}
      </div>
      {brouillon && (
        <p className="text-xs text-muted">
          {t(
            "Si tu as corrigé une fiche, modifie et enregistre à nouveau le brouillon pour reprendre les coordonnées.",
            "After changing contact details, edit and save the draft again to refresh them.",
          )}
        </p>
      )}
      {s.statut === "ouvert" && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    t(
                      "Je confirme avoir reçu l’accord du client. Tout lien de signature en attente sera fermé.",
                      "I confirm receipt of the customer’s approval. Any pending signature link will close.",
                    ),
                  )
                )
                  void enregistrer({ op: "decision", ...ref, accord: true });
              }}
            >
              {t("Accord reçu", "Approval received")}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    t(
                      "Confirmer le refus du client et fermer le devis ?",
                      "Confirm the customer declined and close the quote?",
                    ),
                  )
                )
                  void enregistrer({ op: "decision", ...ref, accord: false });
              }}
            >
              {t("Refus reçu", "Declined")}
            </Button>
          </div>
          {g.signature &&
            (lien ? (
              <label className={classe}>
                {t("Lien privé à transmettre uniquement au client", "Private link for the customer only")}
                <Input readOnly value={lien} onFocus={(e) => e.target.select()} />
              </label>
            ) : (
              <div>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        t(
                          "Créer un lien de signature simple ? Toute personne disposant du lien pourra consulter et signer le devis.",
                          "Create a simple signature link? Anyone with the link can read and sign the quote.",
                        ),
                      )
                    )
                      void enregistrer({ op: "lien", ...ref });
                  }}
                >
                  {t("Créer un lien de signature", "Create signing link")}
                </Button>
              </div>
            ))}
        </>
      )}
      {d.decision && (
        <p className="text-sm">
          {d.decision === "refuse"
            ? t("Refus reçu", "Declined")
            : d.signataire
              ? t("Signature simple de ", "Signed by ") + d.signataire
              : t("Accord enregistré manuellement", "Approval logged manually")}{" "}
          · {date(d.decideLe!)}
        </p>
      )}
      {s.statut === "accepte" && (
        <>
          <Dates {...dates} devis={false} set={(x) => changer({ ...dates, ...x })} />
          <div>
            <Button
              disabled={busy || !dates.execution || !dates.echeance}
              onClick={async () => {
                if (
                  confirm(
                    t(
                      "Émettre une facture définitive aux conditions de ce devis ?",
                      "Issue a final invoice for this quote?",
                    ),
                  )
                ) {
                  const id = await enregistrer({ op: "convertir", ...ref, ...dates });
                  if (id) ouvrir(id);
                }
              }}
            >
              {t("Créer la facture", "Create invoice")}
            </Button>
          </div>
        </>
      )}
      {d.type === "facture" && !brouillon && (
        <>
          <div className={grille}>
            <Indicateur nom={t("Déjà réglé", "Already paid")}>{eur(s.regle)}</Indicateur>
            <Indicateur nom={t("Reste à payer", "Balance due")} bad={s.retard}>
              {eur(s.reste)}
            </Indicateur>
          </div>
          {d.paiements.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className={p.annule ? "line-through" : ""}>
                {date(p.date)} · {eur(p.montant)} · {n[p.mode]} {p.reference}
              </span>
              {p.annule ? (
                <span>
                  {t("Corrigé", "Corrected")} · {p.annule}
                </span>
              ) : (
                <Button
                  disabled={busy}
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const motif = prompt(
                      t(
                        "Annuler cette écriture sans remboursement bancaire. Indique la raison.",
                        "Reverse this entry without a bank refund. Enter the reason.",
                      ),
                    )?.trim();
                    if (motif) void enregistrer({ op: "rectifier", ...ref, paiement: p.id, motif });
                  }}
                >
                  {t("Corriger", "Correct")}
                </Button>
              )}
            </div>
          ))}
          {s.reste > 0 && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => afficher(montre ? "" : "paiement")}>
                  {montre ? t("Fermer la saisie", "Close form") : t("Saisir un règlement", "Record payment")}
                </Button>
                {!s.regle && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => {
                      const motif = prompt(
                        t(
                          "Émettre un avoir intégral définitif ? Précise le motif.",
                          "Issue a final full credit note? Enter the reason.",
                        ),
                      )?.trim();
                      if (motif) {
                        const id = await enregistrer({ op: "avoir", ...ref, motif });
                        if (id) ouvrir(id);
                      }
                    }}
                  >
                    {t("Avoir intégral", "Full credit")}
                  </Button>
                )}
              </div>
              {montre && (
                <form
                  className="grid min-w-0 gap-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      confirm(
                        t("Confirmer le règlement déjà reçu de ", "Confirm payment already received of ") +
                          eur(paiement.montant) +
                          " ?",
                      )
                    )
                      await enregistrer({ op: "paiement", ...ref, ...paiement });
                  }}
                >
                  <div className={grille}>
                    <Nombre
                      nom={t("Montant reçu", "Amount received")}
                      min={1}
                      v={paiement.montant}
                      set={(montant) => set({ ...paiement, montant })}
                      max={Math.max(100_000_000, s.reste)}
                    />
                    <Texte
                      nom={t("Date du règlement", "Payment date")}
                      type="date"
                      v={paiement.date}
                      set={(date) => set({ ...paiement, date })}
                      requis
                    />
                    <label className={classe}>
                      {t("Mode de règlement", "Method")}
                      <Select
                        value={paiement.mode}
                        onChange={(e) => set({ ...paiement, mode: e.target.value as typeof paiement.mode })}
                      >
                        {modes.map((m) => (
                          <option value={m} key={m}>
                            {n[m]}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <Texte
                      nom={t("Référence", "Reference")}
                      v={paiement.reference}
                      max={180}
                      set={(reference) => set({ ...paiement, reference })}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    {paiement.montant > s.reste
                      ? t("Le montant dépasse le solde.", "Amount exceeds balance.")
                      : t("Saisie de suivi uniquement. Aucun débit bancaire.", "Record keeping only. No bank charge.")}
                  </p>
                  <div>
                    <Button disabled={busy || paiement.montant <= 0 || paiement.montant > s.reste}>
                      {t("Enregistrer le règlement", "Save payment")}
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
