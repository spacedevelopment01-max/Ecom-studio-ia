"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Download, Eye } from "lucide-react";
import { Badge, Button, Input, Select, Textarea, useToast } from "../../ui";
import { useT } from "../../i18n";
import {
  aCrediter,
  aRelancer,
  calcul,
  decalage,
  joursEntre,
  lignesAcompte,
  modes,
  sansPrix,
  sansTva,
  somme,
  suivi,
  type DocumentCommercial,
  type Fiche,
} from "@/lib/gestion/modele";
import { conseils } from "@/lib/gestion/conseils";
import { quantiteDite } from "@/lib/gestion/dire";
import { messageEnvoi, messageRelance } from "@/lib/gestion/messages";
import { insecables } from "@/lib/typographie";
import { copier } from "../publications-commun";
import { Avis, Indicateur, Nombre, Texte, cadre, classe, grille, identite, useConfirmation, useEuros, type Props } from "./champs";
import { Dates, Somme } from "./edition";

export const date = (j: string) => j.split("-").reverse().join("/");
export function useLibelles() {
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
    partiel: t("Payé en partie", "Partly paid"),
    retard: t("En retard", "Overdue"),
    paye: t("Payé", "Paid"),
    credite: t("Annulé par avoir", "Credited"),
    rembourser: t("À rembourser", "To refund"),
    carte: t("Carte", "Card"),
    virement: t("Virement", "Transfer"),
    especes: t("Espèces", "Cash"),
    cheque: t("Chèque", "Cheque"),
    autre: t("Autre", "Other"),
  };
}
type Piece = Fiche<DocumentCommercial>;
/** Depuis quand ce document attend, en jours ou en semaines : la raison d'une relance. */
export function attente(t: (fr: string, en: string) => string, d: DocumentCommercial, jour: string): string {
  const j = joursEntre(d.type === "devis" ? d.date : d.echeance, jour);
  if (d.type === "devis") return j > 1 ? t(`Émis il y a ${j} jours, toujours sans réponse.`, `Issued ${j} days ago, still no answer.`) : t("Émis hier, toujours sans réponse.", "Issued yesterday, still no answer.");
  return j > 1 ? t(`En retard de ${j} jours.`, `${j} days overdue.`) : t("En retard depuis hier.", "Overdue since yesterday.");
}
export type Panneau = "" | "paiement" | "remboursement" | "avoir" | "acompte" | "facture" | "message";
/** Le panneau ouvert est tenu par la liste : chaque geste enregistré redessine ce document, et le message prêt ne doit pas se refermer. */
export default function Details({
  g,
  f,
  busy,
  enregistrer,
  ouvrir,
  editer,
  url,
  panneau,
  montrer,
}: Props & { f: Piece; ouvrir: (s: string) => void; editer: (copie: boolean) => void; url: string; panneau: Panneau; montrer: (p: Panneau) => void }) {
  const t = useT(),
    n = useLibelles(),
    eur = useEuros(),
    toast = useToast();
  const { demander, fenetre } = useConfirmation();
  const d = f.valeur,
    s = suivi(d, g.jour),
    ref = identite(f),
    nette = sansTva(d),
    brouillon = !d.numero,
    facture = d.type === "facture" && !brouillon;
  // Une ligne sans prix se dit avant « Émettre », pas après : elle est nommée, avec ce qu'il y a à faire.
  const nues = brouillon ? d.lignes.filter(sansPrix).map((l) => `« ${l.libelle} »`) : [];
  const sansSonPrix = nues.length
    ? t(
        `${nues.join(", ")} : ${nues.length > 1 ? "ces lignes n’ont" : "cette ligne n’a"} pas de prix. Touchez « Modifier » pour le donner, ou pour cocher « Offert » : sans cela, ce document ne peut pas être émis.`,
        `${nues.join(", ")}: ${nues.length > 1 ? "these lines have" : "this line has"} no price. Tap “Edit” to give it, or to tick “Free of charge”: this document can’t be issued without it.`,
      )
    : "";
  /** Un geste réussi referme son panneau, et la fois d'après repart à neuf. Refusé, il laisse à l'écran tout ce qu'il a écrit. */
  const finir = async (a: Parameters<typeof enregistrer>[0]) => {
    const id = await enregistrer(a);
    if (id) {
      montrer("");
      set(vierge);
      rendre({});
      ecrire("");
      retoucher({});
      choisir(null);
    }
    return id;
  };
  const [dates, changer] = useState({ echeance: decalage(g.jour, 30), execution: d.execution && d.execution <= g.jour ? d.execution : g.jour });
  const [taux, setTaux] = useState(d.acompte || 3000);
  const vierge = { date: g.jour, montant: 0, mode: "virement" as (typeof modes)[number], reference: "" };
  const [paiement, set] = useState({ ...vierge, montant: panneau === "paiement" ? s.reste : panneau === "remboursement" ? s.aRendre : 0 });
  const possible = facture ? aCrediter(d) : [];
  const [rendu, rendre] = useState<Record<number, number>>({});
  const [motif, ecrire] = useState("");
  const lien =
    d.signature && typeof window !== "undefined" ? window.location.origin + "/api/public/devis/" + d.signature : "";
  // Le moment décide du message proposé ; les deux restent à portée, et une retouche ne se perd pas en passant de l'un à l'autre.
  const moment = aRelancer(d, g.jour),
    derniere = d.relances?.at(-1)?.le;
  const [choix, choisir] = useState<"envoi" | "relance" | null>(null);
  const sorte = choix ?? (moment ? "relance" : "envoi");
  const message = brouillon ? null : sorte === "relance" ? messageRelance(d, s.reste, g.jour, lien) : messageEnvoi(d, lien);
  const [retouches, retoucher] = useState<{ envoi?: string; relance?: string }>({});
  const texte = retouches[sorte] ?? insecables(message?.texte ?? "");
  // Le lien de signature fait partie du message : il se crée quand on ouvre celui-ci, une seule fois.
  const aLier = g.signature && d.type === "devis" && s.statut === "ouvert" && !d.signature,
    lie = useRef(false);
  useEffect(() => {
    if (panneau !== "message" || !aLier || lie.current) return;
    lie.current = true;
    void enregistrer({ op: "lien", ...ref });
  }, [panneau, aLier]);
  // Tout ce qui touche à ce document : son devis, ses acomptes, sa facture, ses avoirs.
  const lies = d.numero
    ? g.documents.filter(
        (x) =>
          x.id !== f.id &&
          x.valeur.numero &&
          (x.valeur.source === d.numero ||
            x.valeur.numero === d.source ||
            (!!d.source && d.type !== "avoir" && x.valeur.source === d.source && x.valeur.type === "facture")),
      )
    : [];
  const document = url + "?document=" + encodeURIComponent(f.id);
  const bouton =
    "inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-[13px] font-medium hover:border-ink";
  const basculer = (p: Panneau) => {
    if (p === "paiement") set({ ...paiement, montant: s.reste });
    if (p === "remboursement") set({ ...paiement, montant: s.aRendre });
    montrer(panneau === p ? "" : p);
  };
  const totalRendu = possible.reduce((x, r) => x + Math.min(rendu[r.taux] ?? 0, r.ht + r.tva), 0);
  const totalPossible = somme(possible).ttc;
  return (
    <section id="detail-commercial" className={cadre + " scroll-mt-20"}>
      {fenetre}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {d.nature === "acompte" ? t("Facture d’acompte", "Deposit invoice") : n[d.type]} {d.numero}
            <Badge tone={s.retard ? "bad" : s.statut === "paye" || s.statut === "accepte" ? "ok" : "neutral"}>{n[s.statut]}</Badge>
          </p>
          <h2 className="mt-1 text-xl font-semibold">{d.objet}</h2>
          <p className="text-sm">
            {d.client.nom} · {date(d.date)}
          </p>
          {d.type !== "avoir" && (
            <p className={"text-sm " + (s.retard ? "text-bad" : "text-muted")}>
              {d.type === "devis" ? t("Valable jusqu’au ", "Valid until ") : t("À payer avant le ", "Due ")}
              {date(d.echeance)}
            </p>
          )}
          {d.motif && (
            <p className="text-sm text-muted">
              {t("Motif", "Reason")} · {d.motif}
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={() => ouvrir("")}>
          {t("Fermer", "Close")}
        </Button>
      </div>
      <ul className="grid min-w-0 gap-1.5">
        {d.lignes.map((l, i) => (
          <li key={i} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 text-sm">
            <span className="min-w-0">
              {l.libelle}{" "}
              <span className="text-muted">
                · {quantiteDite(l.milli / 1000, l.unite, t("fr", "en") as "fr" | "en")}
                {l.prixHT > 0 ? " × " + eur(l.prixHT) : ""}
                {l.remise > 0 ? " (−" + l.remise / 100 + "\u00a0%)" : ""}
              </span>
            </span>
            <span className={"tabular-nums " + (brouillon && sansPrix(l) ? "text-warn" : "")}>
              {brouillon && sansPrix(l) ? t("prix à donner", "price needed") : l.offert && !l.prixHT ? t("offert", "free") : eur(calcul([l]).ht)}
            </span>
          </li>
        ))}
      </ul>
      <Somme d={d} nette={nette} avoir={d.type === "avoir"} />
      {sansSonPrix && <Avis ton="attention">{sansSonPrix}</Avis>}
      {conseils(d)
        .filter((c) => brouillon || c.cle === "electronique" || c.cle === "attestation")
        .map((c) => (
          <Avis key={c.cle} ton={c.cle === "delai" || c.cle === "mediateur" ? "attention" : "info"}>
            {t(c.fr, c.en)}
          </Avis>
        ))}
      <div className="flex flex-wrap items-center gap-2">
        <a href={document} target="_blank" rel="noopener noreferrer" className={bouton}>
          <Eye size={15} />
          {t("Voir", "Preview")}
        </a>
        <a href={document + "&format=pdf"} className={bouton} download>
          <Download size={15} />
          {t("Télécharger le PDF", "Download PDF")}
        </a>
        {!brouillon && d.type !== "devis" && (
          <a href={document + "&format=xml"} className={bouton} download title={t("Les données au format légal, pour votre plateforme ou votre comptable", "Data in the legal format, for your platform or accountant")}>
            <Download size={15} />
            {t("Données électroniques", "Electronic data")}
          </a>
        )}
        {brouillon ? (
          <>
            <Button variant="secondary" disabled={busy} onClick={() => editer(false)}>
              {t("Modifier", "Edit")}
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (sansSonPrix) return toast("bad", sansSonPrix);
                const oui = await demander({
                  titre: d.type === "devis" ? t("Émettre ce devis ?", "Issue this quote?") : t("Émettre cette facture ?", "Issue this invoice?"),
                  texte: t(
                    "Il reçoit son numéro et ne pourra plus être modifié. Regardez l’aperçu avant. Rien n’est envoyé à votre client : vous le ferez vous-même.",
                    "It gets its number and can no longer be changed. Check the preview first. Nothing is sent to your customer: you will do that yourself.",
                  ),
                  bouton: t("Émettre", "Issue"),
                });
                if (oui) void enregistrer({ op: "emettre", ...ref });
              }}
            >
              {t("Émettre", "Issue")}
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                const oui = await demander({
                  titre: t("Supprimer ce brouillon ?", "Delete this draft?"),
                  texte: t("Il n’a pas encore de numéro : rien d’autre ne change.", "It has no number yet: nothing else changes."),
                  bouton: t("Supprimer", "Delete"),
                  danger: true,
                });
                if (oui && (await enregistrer({ op: "supprimer", ...ref }))) ouvrir("");
              }}
            >
              {t("Supprimer", "Delete")}
            </Button>
          </>
        ) : (
          d.type !== "avoir" && (
            <Button variant="ghost" onClick={() => editer(true)}>
              {t("Dupliquer", "Duplicate")}
            </Button>
          )
        )}
      </div>
      {lies.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{t("Documents liés", "Linked documents")}</span>
          {lies.map((x) => (
            <Button key={x.id} variant="secondary" size="sm" onClick={() => ouvrir(x.id)}>
              {(x.valeur.nature === "acompte" ? t("Acompte", "Deposit") : n[x.valeur.type]) + " " + x.valeur.numero}
            </Button>
          ))}
        </div>
      )}
      {message && (s.statut === "ouvert" || s.reste > 0) && (
        <div className="grid gap-3 rounded-2xl border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold" data-moment={moment ? "relance" : "envoi"}>
              {moment ? t("C’est le moment de relancer votre client", "It’s time to follow up with your customer") : t("Envoyer à votre client", "Send to your customer")}
            </h3>
            <Button size="sm" variant={moment ? "primary" : "secondary"} onClick={() => basculer("message")}>
              {panneau === "message" ? t("Refermer", "Close") : t("Voir le message prêt", "See the ready message")}
            </Button>
          </div>
          {moment && <p className="text-sm text-ink-2">{attente(t, d, g.jour)}</p>}
          {derniere && (
            <p className="text-xs text-muted">
              {t("Déjà relancé le ", "Already followed up on ") + d.relances!.map((r) => date(r.le)).join(", ")}
              {!moment && t(" : laissez-lui une semaine pour répondre.", ": give them a week to answer.")}
            </p>
          )}
          {panneau === "message" && (
            <>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("Quel message ?", "Which message?")}>
                {(
                  [
                    ["envoi", d.type === "devis" ? t("Envoyer le devis", "Send the quote") : t("Envoyer la facture", "Send the invoice")],
                    ["relance", t("Relancer", "Follow up")],
                  ] as const
                ).map(([cle, nom]) => (
                  <button
                    key={cle}
                    type="button"
                    aria-pressed={sorte === cle}
                    onClick={() => choisir(cle)}
                    className={
                      "min-h-10 rounded-full border px-4 text-[13px] font-medium " +
                      (sorte === cle ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")
                    }
                  >
                    {nom}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">
                {t(
                  "Téléchargez le PDF, puis joignez-le à votre message : le Studio n’envoie rien à votre place.",
                  "Download the PDF, then attach it to your message: the Studio sends nothing on your behalf.",
                )}
              </p>
              <label className={classe}>
                {t("Votre message", "Your message")}
                {/* Le lien de signature est en train de s'y écrire : un mot tapé à cet instant partait avec lui. */}
                <Textarea autoGrow rows={8} readOnly={busy && aLier} value={texte} maxLength={3000} onChange={(e) => retoucher({ ...retouches, [sorte]: e.target.value })} data-message-gestion={sorte} />
              </label>
              {lien && s.statut === "ouvert" && (
                <p className="text-xs text-muted">
                  {t(
                    "Le lien de signature est dans le message : toute personne qui l’a peut lire et signer ce devis. Envoyez-le seulement à votre client.",
                    "The signing link is in the message: anyone who has it can read and sign this quote. Send it only to your customer.",
                  )}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {d.client.email && (
                  <a
                    className={bouton}
                    href={`mailto:${encodeURIComponent(d.client.email)}?subject=${encodeURIComponent(message.sujet)}&body=${encodeURIComponent(texte)}`}
                  >
                    {t("Ouvrir dans ma messagerie", "Open in my email")}
                  </a>
                )}
                <Button
                  variant="secondary"
                  icon={<Copy size={15} />}
                  onClick={async () =>
                    (await copier(texte))
                      ? toast("ok", t("Message copié.", "Message copied."))
                      : toast("bad", t("Copie impossible : sélectionnez le texte à la main.", "Copy failed: select the text by hand."))
                  }
                >
                  {t("Copier", "Copy")}
                </Button>
                {sorte === "relance" && (
                  <Button variant="ghost" disabled={busy} onClick={() => void finir({ op: "relance", ...ref, moyen: "courriel" })}>
                    {t("Noter que je l’ai relancé", "Record the follow-up")}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {s.statut === "ouvert" && (
        <div className="grid gap-3">
          <h3 className="font-semibold">{t("Sa réponse", "Their answer")}</h3>
          <div className="flex flex-wrap gap-2">
            {([true, false] as const).map((accord) => (
              <Button
                key={String(accord)}
                variant={accord ? "primary" : "secondary"}
                disabled={busy}
                onClick={async () => {
                  const oui = await demander({
                    titre: accord ? t("Votre client a dit oui ?", "Did your customer say yes?") : t("Votre client a dit non ?", "Did your customer decline?"),
                    texte: accord
                      ? t(
                          "Gardez son devis signé ou son message : c’est votre preuve. Un lien de signature en attente sera fermé.",
                          "Keep the signed quote or their message as proof. Any pending signing link will close.",
                        )
                      : t("Le devis sera fermé. Vous pourrez toujours le dupliquer.", "The quote will close. You can still duplicate it."),
                    bouton: accord ? t("Oui, il est accepté", "Yes, it’s accepted") : t("Oui, il est refusé", "Yes, it’s declined"),
                  });
                  if (oui) void enregistrer({ op: "decision", ...ref, accord });
                }}
              >
                {accord ? t("Il a accepté", "Accepted") : t("Il a refusé", "Declined")}
              </Button>
            ))}
            {g.signature && !lien && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={async () => {
                  const oui = await demander({
                    titre: t("Créer un lien de signature ?", "Create a signing link?"),
                    texte: t(
                      "Toute personne qui a ce lien peut lire et signer le devis : envoyez-le seulement à votre client.",
                      "Anyone with this link can read and sign the quote: send it only to your customer.",
                    ),
                    bouton: t("Créer le lien", "Create link"),
                  });
                  if (oui) void enregistrer({ op: "lien", ...ref });
                }}
              >
                {t("Créer un lien de signature", "Create signing link")}
              </Button>
            )}
          </div>
          {g.signature && lien && (
            <label className={classe}>
              {t("Lien à envoyer seulement à votre client", "Link for your customer only")}
              <Input readOnly value={lien} onFocus={(e) => e.target.select()} />
            </label>
          )}
        </div>
      )}
      {s.statut === "expire" && (
        <Avis ton="attention">
          {t("Ce devis n’est plus valable. Dupliquez-le pour en refaire un à jour.", "This quote has expired. Duplicate it to make an up-to-date one.")}
        </Avis>
      )}
      {d.decision && (
        <p className="text-sm">
          {d.decision === "refuse"
            ? t("Refusé", "Declined")
            : d.signataire
              ? t("Signé en ligne par ", "Signed online by ") + d.signataire
              : t("Accord noté par vous", "Approval recorded by you")}{" "}
          · {date(d.decideLe!)}
          {!d.signataire && !d.suite && !lies.length && (
            <>
              {" · "}
              <button
                type="button"
                className="underline underline-offset-4"
                disabled={busy}
                onClick={async () => {
                  const oui = await demander({
                    titre: t("Retirer cette réponse ?", "Remove this answer?"),
                    texte: t("Vous l’aviez notée par erreur : le devis attend de nouveau la réponse de votre client. Rien d’autre ne change.", "You recorded it by mistake: the quote waits for your customer’s answer again. Nothing else changes."),
                    bouton: t("Oui, la retirer", "Yes, remove it"),
                  });
                  if (oui) void enregistrer({ op: "decision", ...ref, accord: null });
                }}
              >
                {t("C’était une erreur", "It was a mistake")}
              </button>
            </>
          )}
        </p>
      )}
      {s.statut === "accepte" && (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <Button variant={d.acompte && !lies.some((x) => x.valeur.nature === "acompte") ? "primary" : "secondary"} onClick={() => basculer("acompte")}>
              {t("Facture d’acompte", "Deposit invoice")}
            </Button>
            <Button variant={d.acompte && !lies.some((x) => x.valeur.nature === "acompte") ? "secondary" : "primary"} onClick={() => basculer("facture")}>
              {t("Facture finale", "Final invoice")}
            </Button>
          </div>
          {panneau === "acompte" && (
            <form
              className="grid gap-3 rounded-2xl border border-line p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const id = await finir({ op: "acompte", ...ref, taux, echeance: dates.echeance });
                if (id) ouvrir(id);
              }}
            >
              <div className={grille}>
                <Nombre nom={t("Part du devis", "Share of the quote")} unite="%" min={100} max={9000} v={taux} set={setTaux} />
                <Texte nom={t("À payer avant le", "Due date")} type="date" requis v={dates.echeance} set={(echeance) => changer({ ...dates, echeance })} />
              </div>
              <p className="text-sm">
                {t("Montant de l’acompte : ", "Deposit amount: ")}
                <strong className="tabular-nums">{eur(calcul(lignesAcompte(d, taux)).ttc)}</strong>.{" "}
                <span className="text-muted">
                  {t("Il sera déduit tout seul de la facture finale. L’acompte engage les deux parties.", "It is deducted from the final invoice automatically. The deposit binds both parties.")}
                </span>
              </p>
              <div>
                <Button disabled={busy || taux < 100}>{t("Émettre la facture d’acompte", "Issue the deposit invoice")}</Button>
              </div>
            </form>
          )}
          {panneau === "facture" && (
            <form
              className="grid gap-3 rounded-2xl border border-line p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const id = await finir({ op: "convertir", ...ref, ...dates });
                if (id) ouvrir(id);
              }}
            >
              <Dates {...dates} devis={false} set={(x) => changer({ ...dates, ...x })} />
              <p className="text-sm text-muted">
                {t(
                  "La facture reprend le devis, avec un numéro définitif. Les acomptes déjà facturés sont déduits.",
                  "The invoice takes over the quote, with a final number. Deposits already invoiced are deducted.",
                )}
              </p>
              <div>
                <Button disabled={busy || !dates.execution || !dates.echeance}>{t("Émettre la facture", "Issue the invoice")}</Button>
              </div>
            </form>
          )}
        </div>
      )}
      {facture && (
        <>
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
            <Indicateur nom={t("Déjà réglé", "Already paid")}>{eur(s.regle)}</Indicateur>
            {s.credite > 0 && <Indicateur nom={t("Rendu par avoir", "Credited")}>{eur(s.credite)}</Indicateur>}
            <Indicateur nom={s.aRendre ? t("À rembourser au client", "To refund") : t("Reste à payer", "Balance due")} bad={s.retard || s.aRendre > 0}>
              {eur(s.aRendre || s.reste)}
            </Indicateur>
          </div>
          {d.paiementDes && d.paiementDes > g.jour && (
            <Avis ton="attention">
              {t(
                "Devis signé chez le client : aucun paiement n’est permis avant le ",
                "Quote signed at the customer’s home: no payment is allowed before ",
              ) + date(d.paiementDes)}
              .
            </Avis>
          )}
          {d.paiements.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className={p.annule ? "text-muted line-through" : ""}>
                {date(p.date)} · {p.montant < 0 ? t("Remboursé ", "Refunded ") : ""}
                {eur(Math.abs(p.montant))} · {n[p.mode]} {p.reference}
              </span>
              {p.annule ? (
                <span className="text-muted">
                  {t("Corrigé", "Corrected")} · {p.annule}
                </span>
              ) : (
                <Button
                  disabled={busy}
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    const raison = await demander({
                      titre: t("Corriger cette écriture ?", "Correct this entry?"),
                      texte: t(
                        "Elle est annulée dans votre suivi, avec la raison. Elle reste visible dans le registre, et rien ne bouge sur votre compte bancaire.",
                        "It is cancelled in your records, with the reason. It stays visible in the register, and nothing moves in your bank account.",
                      ),
                      raison: t("La raison", "The reason"),
                      bouton: t("Annuler l’écriture", "Cancel the entry"),
                      danger: true,
                    });
                    if (raison) void enregistrer({ op: "rectifier", ...ref, paiement: p.id, motif: raison });
                  }}
                >
                  {t("Corriger", "Correct")}
                </Button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {s.reste > 0 && (
              <Button disabled={busy} onClick={() => basculer("paiement")}>
                {t("Noter un paiement reçu", "Record a payment")}
              </Button>
            )}
            {s.aRendre > 0 && (
              <Button disabled={busy} onClick={() => basculer("remboursement")}>
                {t("Noter le remboursement", "Record the refund")}
              </Button>
            )}
            {possible.length > 0 && (
              <Button variant="secondary" disabled={busy} onClick={() => basculer("avoir")}>
                {t("Faire un avoir", "Issue a credit note")}
              </Button>
            )}
          </div>
          {(panneau === "paiement" || panneau === "remboursement") && (
            <form
              className="grid min-w-0 gap-3 rounded-2xl border border-line p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void finir({ op: panneau, ...ref, ...paiement });
              }}
            >
              <div className={grille}>
                <Nombre
                  nom={panneau === "paiement" ? t("Montant reçu", "Amount received") : t("Montant rendu", "Amount refunded")}
                  min={1}
                  v={paiement.montant}
                  set={(montant) => set({ ...paiement, montant })}
                  max={Math.max(100_000_000, s.reste)}
                />
                <Texte nom={t("Date", "Date")} type="date" v={paiement.date} set={(x) => set({ ...paiement, date: x })} requis />
                <label className={classe}>
                  {t("Moyen", "Method")}
                  <Select value={paiement.mode} onChange={(e) => set({ ...paiement, mode: e.target.value as typeof paiement.mode })}>
                    {modes.map((m) => (
                      <option value={m} key={m}>
                        {n[m]}
                      </option>
                    ))}
                  </Select>
                </label>
                <Texte nom={t("Référence (facultatif)", "Reference (optional)")} v={paiement.reference} max={180} set={(reference) => set({ ...paiement, reference })} />
              </div>
              {!d.client.pro && !nette && panneau === "paiement" && (
                <Avis ton="attention">
                  {t(
                    "Vous facturez la TVA à un particulier : utilisez plutôt un logiciel de caisse avec attestation pour noter cet encaissement.",
                    "You charge VAT to a private customer: use certified till software to record this payment instead.",
                  )}
                </Avis>
              )}
              <p className={"text-xs " + (paiement.montant > (s.aRendre || s.reste) ? "text-bad" : "text-muted")}>
                {paiement.montant > (s.aRendre || s.reste)
                  ? t("Le montant dépasse ce qui reste.", "The amount exceeds the balance.")
                  : t("Une note pour votre suivi : aucun argent n’est déplacé.", "A record for you: no money is moved.")}
              </p>
              <div>
                <Button disabled={busy || paiement.montant <= 0 || paiement.montant > (s.aRendre || s.reste)}>{t("Enregistrer", "Save")}</Button>
              </div>
            </form>
          )}
          {panneau === "avoir" && (
            <form
              className="grid min-w-0 gap-3 rounded-2xl border border-line p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const id = await finir({
                  op: "avoir",
                  ...ref,
                  motif: motif.trim(),
                  montants: possible.filter((r) => rendu[r.taux]).map((r) => ({ taux: r.taux, ttc: rendu[r.taux] })),
                });
                if (id) ouvrir(id);
              }}
            >
              <p className="text-sm text-muted">
                {t(
                  "Une facture émise ne se modifie pas : l’avoir rend tout ou partie de son montant, avec son propre numéro.",
                  "An issued invoice can’t be edited: a credit note gives back all or part of it, with its own number.",
                )}
              </p>
              <div className={grille}>
                {possible.map((r) => (
                  <Nombre
                    key={r.taux}
                    nom={
                      (nette
                        ? t("Montant à rendre", "Amount to credit")
                        : t("À rendre TTC, sur la part à ", "To credit incl. VAT, on the part at ") + String(r.taux / 100).replace(".", t(",", ".")) + "\u00a0%") +
                      " (" + t("au plus ", "up to ") + eur(r.ht + r.tva) + ")"
                    }
                    v={rendu[r.taux] ?? 0}
                    max={r.ht + r.tva}
                    set={(x) => rendre({ ...rendu, [r.taux]: x })}
                  />
                ))}
              </div>
              <button
                type="button"
                className="justify-self-start text-sm underline"
                onClick={() => rendre(Object.fromEntries(possible.map((r) => [r.taux, r.ht + r.tva])))}
              >
                {t("Tout rendre", "Credit everything")} · {eur(totalPossible)}
              </button>
              <Texte nom={t("Le motif", "The reason")} v={motif} set={ecrire} max={180} requis exemple={t("Article rendu, geste commercial…", "Item returned, goodwill…")} />
              <div>
                <Button disabled={busy || !totalRendu || !motif.trim()}>
                  {t("Émettre un avoir de ", "Issue a credit note for ") + eur(totalRendu)}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
