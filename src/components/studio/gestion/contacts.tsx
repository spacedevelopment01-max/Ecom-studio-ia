"use client";
import { useEffect, useState } from "react";
import { Ban, ChevronRight, FileText, Plus, Save, Star } from "lucide-react";
import { Badge, Button, coupable, Input, useToast } from "../../ui";
import { useT } from "../../i18n";
import { nouveauClient, bilan, type Gestion } from "@/lib/gestion/modele";
import { useSaisie } from "../saisie";
import { Avis, Texte, cadre, grille, identite, useConfirmation, useEuros, type Props } from "./champs";
import { BonMoment, Histoire, useCarnet } from "./carnet";
import { MessagePretCarte } from "../message-pret";
import { contient } from "@/lib/recherche";
import { numeroDit } from "@/lib/suivi/liens-envoi";
import type { MessagePret } from "@/lib/suivi/messages";

type Contact = Gestion["clients"][number];
/** D'où elle vient, dit au professionnel. Seuls les quatre derniers sont de vrais clients. */
function useOrigines() {
  const t = useT();
  return {
    demande: { nom: t("A écrit", "Wrote to you"), vrai: false },
    ajout: { nom: t("Ajouté à la main", "Added by hand"), vrai: false },
    reservation: { nom: t("A réservé", "Booked"), vrai: true },
    "devis-signe": { nom: t("Devis accepté", "Quote accepted"), vrai: true },
    achat: { nom: t("A acheté", "Bought"), vrai: true },
    chantier: { nom: t("Client", "Customer"), vrai: true },
  } satisfies Record<Contact["origine"], { nom: string; vrai: boolean }>;
}
const enClair = (j: string) => j.split("-").reverse().join("/");
/** `choisi` : la personne qu'un lien ou une demande ouvre. */
export default function Contacts({ g, enregistrer, busy, devisPour, choisi = "", choisir }: Props & { devisPour: (clientId: string) => void; choisi?: string; choisir: (id: string) => void }) {
  const t = useT(),
    eur = useEuros(),
    toast = useToast(),
    origines = useOrigines(),
    carnet = useCarnet();
  const { demander, fenetre } = useConfirmation();
  // Toujours la fiche du moment : un « Ne plus contacter » ou un avis noté se voient sans la rouvrir.
  const f = g.clients.find((x) => x.id === choisi) ?? null;
  // Une autre personne : ses coordonnées se chargent. La même, changée ailleurs : ce qu'il écrit reste, et le téléphone noté par SINA arrive à côté.
  const { saisie: client, changer: set, envoi, reprise } = useSaisie(f?.valeur ?? nouveauClient, f?.id ?? "", `gestion:client:${g.entreprise.id}`);
  const [message, garder] = useState<MessagePret | null>(null);
  useEffect(() => garder(null), [choisi, f?.version]);
  // Ouverte depuis une demande ou un lien, la fiche voulue vient sous les yeux : sans cela, il voyait d'abord « Le bon moment pour leur écrire ».
  const lu = !!carnet.vue;
  useEffect(() => { if (choisi && lu) document.getElementById("fiche-gestion")?.scrollIntoView({ block: "start" }); }, [choisi, lu]);
  const [filtre, chercher] = useState("");
  const [combien, plus] = useState(40);
  const liste = g.clients.filter((x) =>
    contient([x.valeur.nom, x.valeur.telephone, x.valeur.telephone?.replace(/\D/g, ""), x.valeur.email, x.valeur.siret, x.valeur.siret?.replace(/\D/g, ""), x.valeur.adresse], filtre),
  );
  function ouvrir(id: string) {
    choisir(id);
    requestAnimationFrame(() => document.getElementById("fiche-gestion")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
  const occupe = (action: string) => carnet.busy.startsWith(`${action}:${f?.id}`);
  async function demanderUnAvis(id: string) {
    if (!carnet.vue?.lienAvis) {
      document.querySelector("[data-lien-avis]")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return toast("info", t("Donnez d’abord le lien de votre fiche Google : une seule fois suffit.", "First give your Google profile link: once is enough."));
    }
    garder((await carnet.agir({ action: "preparer", client: id, quoi: "avis" }))?.message ?? null);
  }
  const champ = (
    cle: "nom" | "email" | "telephone" | "adresse" | "siret" | "tva" | "facturation",
    nom: string,
    max = 240,
    large = false,
  ) => (
    <Texte
      nom={nom}
      v={client[cle]}
      requis={cle === "nom"}
      type={cle === "email" ? "email" : "text"}
      max={max}
      large={large}
      set={(v) => set({ [cle]: cle === "siret" ? v.replace(/\D/g, "").slice(0, 14) : v })}
    />
  );
  const o = client.offres,
    accepte = o.courriel || o.sms || o.telephone,
    finAppel = o.telephone && o.le ? new Date(Date.parse(o.le) + 365 * 86400000).toISOString().slice(0, 10) : "";
  const pieces = f ? g.documents.filter((d) => d.valeur.clientId === f.id) : [];
  const chiffres = bilan(pieces, g.jour);
  const vrai = !!f && origines[f.origine].vrai && !f.pasVenu;
  const coordonnees = (
    <form
      className="grid min-w-0 gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const garde = envoi(),
          id = await enregistrer({ op: "client", ...identite(f ?? undefined), valeur: client });
        if (id) garde();
        if (id && !f) ouvrir(id);
      }}
    >
      {!f && (
        <p className="text-sm text-muted">
          {t(
            "Un e-mail ou un téléphone suffit pour commencer. L’adresse est demandée pour un devis ou une facture.",
            "An email or phone number is enough to start. The address is needed for a quote or invoice.",
          )}
        </p>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={client.pro} onChange={(e) => set({ pro: e.target.checked })} />
        {t("C’est une entreprise", "This is a business")}
      </label>
      {champ("nom", client.pro ? t("Raison sociale", "Legal name") : t("Nom et prénom", "Full name"))}
      <div className={grille}>
        {champ("email", t("E-mail", "Email"), 254)}
        <div className="grid content-start gap-1.5">
          {champ("telephone", t("Téléphone", "Phone"), 40)}
          {client.telephone && !client.pro && (
            <p className="text-xs leading-relaxed text-muted">
              {t(
                "N’appelez pas pour proposer une offre sans son accord écrit de moins d’un an, sauf s’il a un contrat en cours avec vous.",
                "Don’t call to sell without written consent under a year old, unless they have a current contract with you.",
              )}
            </p>
          )}
        </div>
      </div>
      {champ("adresse", t("Adresse complète", "Full address"), 600, true)}
      {client.pro && (
        <div className={grille}>
          {champ("siret", t("SIREN ou SIRET", "SIREN or SIRET"), 20)}
          {champ("tva", t("N° de TVA intracommunautaire", "EU VAT number"), 40)}
        </div>
      )}
      {champ("facturation", t("Adresse de facturation, si elle est différente", "Billing address, if different"), 600)}
      {f?.refus ? (
        <Avis ton="attention">
          {t("Cette personne a demandé à ne plus être contactée, le ", "This person asked not to be contacted, on ") +
            f.refus.split("-").reverse().join("/") +
            t(". Ne lui envoyez aucune offre.", ". Send them no offers.")}
        </Avis>
      ) : (
        <details className="rounded-2xl border border-line p-3" open={accepte}>
          <summary className="cursor-pointer text-sm font-medium">
            {t("Accord pour recevoir vos offres", "Consent to receive your offers")}{" "}
            {accepte && <Badge tone="ok">{t("noté", "recorded")}</Badge>}
          </summary>
          <div className="mt-3 grid gap-3">
            <p className="text-xs text-muted">
              {t(
                "Cochez seulement ce que le client a accepté par écrit.",
                "Tick only what the customer agreed to in writing.",
              )}
            </p>
            <div className="flex flex-wrap gap-4 text-sm">
              {(
                [
                  ["courriel", t("Par e-mail", "By email")],
                  ["sms", t("Par SMS", "By text")],
                  ["telephone", t("Par téléphone", "By phone")],
                ] as const
              ).map(([cle, nom]) => (
                <label key={cle} className="flex min-h-8 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={o[cle]}
                    onChange={(e) => set({ offres: { ...o, [cle]: e.target.checked, le: o.le || g.jour } })}
                  />
                  {nom}
                </label>
              ))}
            </div>
            {accepte && (
              <div className={grille}>
                <Texte nom={t("Date de l’accord", "Date of consent")} type="date" v={o.le} requis set={(le) => set({ offres: { ...o, le } })} />
                <Texte
                  nom={t("Comment il a été donné", "How it was given")}
                  v={o.source}
                  max={180}
                  requis
                  exemple={t("Case cochée sur le site, SMS du 12 mars…", "Box ticked on the site, text message…")}
                  set={(source) => set({ offres: { ...o, source } })}
                />
              </div>
            )}
            {finAppel && (
              <p className={"text-xs " + (finAppel < g.jour ? "text-bad" : "text-muted")}>
                {(finAppel < g.jour
                  ? t("L’accord pour l’appeler est terminé depuis le ", "Consent to call ended on ")
                  : t("L’accord pour l’appeler vaut jusqu’au ", "Consent to call is valid until ")) +
                  finAppel.split("-").reverse().join("/") +
                  "."}
              </p>
            )}
          </div>
        </details>
      )}
      {f && !client.email && !client.telephone && (
        <p className="text-sm text-warn">{t("Gardez au moins un e-mail ou un téléphone : sans eux, la fiche ne peut pas être enregistrée.", "Keep at least an email or a phone number: without them, the contact can’t be saved.")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !client.nom.trim() || (!client.email && !client.telephone)} icon={<Save size={16} />}>
          {t("Enregistrer", "Save")}
        </Button>
        {f && (
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={async () => {
              const oui = await demander({
                titre: t("Effacer cette fiche ?", "Remove this contact?"),
                texte: t(
                  "Le client disparaît de votre carnet, avec les messages préparés pour lui. Vos devis et vos factures déjà émis gardent ses coordonnées, comme la loi le demande. Les demandes qu’il a envoyées restent dans « Demandes » : effacez-les là-bas s’il vous l’a demandé.",
                  "The customer leaves your contacts, along with the messages prepared for them. Issued quotes and invoices keep their details, as the law requires. The requests they sent stay in “Requests”: delete them there if they asked you to.",
                ),
                bouton: t("Effacer la fiche", "Remove contact"),
                danger: true,
              });
              if (oui && (await enregistrer({ op: "effacer-client", ...identite(f) }))) choisir("");
            }}
          >
            {t("Effacer la fiche", "Remove contact")}
          </Button>
        )}
      </div>
    </form>
  );
  return (
    <div className="grid min-w-0 gap-4">
      {fenetre}
      {choisi && !f && <Avis>{t("Cette personne n’est plus dans votre carnet.", "This person is no longer in your contacts.")}</Avis>}
      <BonMoment carnet={carnet} ouvrir={ouvrir} vraisClients={g.clients.some((x) => origines[x.origine].vrai)} />
      <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[1.3fr_1fr]">
        <section id="fiche-gestion" className={cadre + " scroll-mt-20"} data-fiche={f?.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="grid min-w-0 gap-1.5">
              <h2 className="text-xl font-semibold [overflow-wrap:anywhere]">{f ? f.valeur.nom : t("Nouveau client", "New customer")}</h2>
              {f && (
                <p className="flex flex-wrap items-center gap-1.5 text-sm">
                  <Badge tone={vrai ? "ok" : "neutral"}>{origines[f.origine].nom}</Badge>
                  {f.refus && <Badge tone="bad">{t("Ne plus contacter", "Do not contact")}</Badge>}
                  {f.avisRecu ? <Badge tone="ok">{t("A laissé un avis", "Left a review")}</Badge> : f.avisDemande && <Badge tone="info">{t("Avis demandé", "Review requested")}</Badge>}
                  <span className="text-muted">{[f.valeur.email, f.valeur.telephone && numeroDit(f.valeur.telephone)].filter(Boolean).join(" · ")}</span>
                </p>
              )}
            </div>
            {f && (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => devisPour(f.id)} icon={<FileText size={14} />}>
                  {t("Préparer un devis", "Prepare a quote")}
                </Button>
                <Button variant="ghost" size="sm" type="button" onClick={() => ouvrir("")} icon={<Plus size={14} />}>
                  {t("Nouveau", "New")}
                </Button>
              </div>
            )}
          </div>
          {f && pieces.length > 0 && (
            <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-2xl bg-paper-2 p-3 text-sm">
              <span>
                {t("Encaissé", "Received")} <strong className="tabular-nums">{eur(chiffres.encaisse)}</strong>
              </span>
              <span>
                {t("À encaisser", "Outstanding")} <strong className="tabular-nums">{eur(chiffres.reste)}</strong>
              </span>
              <span>
                {t("Documents", "Documents")} <strong>{pieces.length}</strong>
              </span>
            </div>
          )}
          {f && (
            <div className="flex flex-wrap items-center gap-2" data-gestes-carnet>
              {vrai && !f.refus && !f.avisRecu && !f.avisDemande && !message && !carnet.vue?.sansAvis && (
                <Button size="sm" variant="secondary" icon={<Star size={14} />} loading={occupe("preparer")} onClick={() => void demanderUnAvis(f.id)}>
                  {t("Lui demander un avis", "Ask for a review")}
                </Button>
              )}
              {(vrai || f.avisRecu) && (
                <Button size="sm" variant="secondary" loading={occupe("avis-recu")} onClick={() => void carnet.agir({ action: "avis-recu", client: f.id, recu: !f.avisRecu }, f.avisRecu ? t("C’est retiré.", "Removed.") : t("C’est noté : on ne lui en demandera plus.", "Noted: they won’t be asked again."))}>
                  {f.avisRecu ? t("Finalement, pas d’avis", "No review after all") : t("A laissé un avis", "Left a review")}
                </Button>
              )}
              {f.avisDemande && !f.avisRecu && (
                <Button size="sm" variant="ghost" loading={occupe("avis-pas-envoye")} onClick={() => void carnet.agir({ action: "avis-pas-envoye", client: f.id }, t("C’est noté : la demande d’avis n’est pas partie.", "Noted: the review request wasn’t sent."))}>
                  {t("L’avis n’a pas été demandé", "The review wasn’t requested")}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                icon={<Ban size={14} />}
                loading={occupe("contact")}
                onClick={async () => {
                  if (f.refus) return void carnet.agir({ action: "contact", client: f.id, refuse: false }, t("On peut de nouveau lui écrire.", "They can be contacted again."));
                  const oui = await demander({
                    titre: t("Ne plus contacter cette personne ?", "Stop contacting this person?"),
                    texte: t(
                      "Le Studio ne vous proposera plus aucun message pour elle, et son accord pour recevoir vos offres est retiré. Vous pouvez revenir en arrière.",
                      "The Studio will no longer suggest messages for them, and their consent to receive your offers is withdrawn. You can undo this.",
                    ),
                    bouton: t("Ne plus la contacter", "Stop contacting"),
                  });
                  if (oui) void carnet.agir({ action: "contact", client: f.id, refuse: true }, t("C’est noté.", "Noted."));
                }}
              >
                {f.refus ? t("La contacter de nouveau", "Contact again") : t("Ne plus contacter", "Do not contact")}
              </Button>
            </div>
          )}
          {f && message && <MessagePretCarte projectId={carnet.id} message={message} envoiGeste={carnet.vue?.envoiGeste ?? false} />}
          {f && <Histoire key={f.id} client={f.id} />}
          {f ? (
            <details className="rounded-2xl border border-line p-3" data-coordonnees open={reprise || undefined}>
              <summary className="cursor-pointer text-sm font-medium">
                {t("Ses coordonnées et son accord", "Their details and consent")} {!f.valeur.adresse && <span className="font-normal text-muted">· {t("adresse à compléter", "address missing")}</span>}
              </summary>
              <div className="mt-4">{coordonnees}</div>
            </details>
          ) : coordonnees}
        </section>
        <section className={cadre}>
          <h2 className="text-xl font-semibold">
            {t("Vos clients", "Your customers")} · {g.clients.length}
          </h2>
          {g.clients.length > 5 && (
            <Input
              type="search"
              aria-label={t("Rechercher un client", "Find a customer")}
              placeholder={t("Nom, e-mail, téléphone…", "Name, email, phone…")}
              value={filtre}
              onChange={(e) => chercher(e.target.value)}
            />
          )}
          <div className="grid min-w-0 divide-y divide-line">
            {liste.slice(0, combien).map((x) => (
              <button
                type="button"
                key={x.id}
                onClick={() => ouvrir(x.id)}
                aria-current={f?.id === x.id}
                className="flex min-w-0 items-center justify-between gap-3 py-3 text-left aria-[current=true]:font-semibold"
              >
                {/* Le nom garde toute la ligne : à côté de lui, une étiquette n'en laissait lire que la moitié. */}
                <span className="grid min-w-0 gap-1">
                  <strong className="line-clamp-2 text-sm [overflow-wrap:anywhere]">{x.valeur.nom}</strong>
                  {/* L'adresse passe sous l'étiquette plutôt que d'être coupée. */}
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <Badge tone={x.refus ? "bad" : origines[x.origine].vrai && !x.pasVenu ? "ok" : "neutral"} className="shrink-0">{x.refus ? t("Ne plus contacter", "Do not contact") : origines[x.origine].nom}</Badge>
                    <span className="min-w-0 text-xs text-muted [overflow-wrap:anywhere]">{coupable(x.valeur.email || numeroDit(x.valeur.telephone))}</span>
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-muted" />
              </button>
            ))}
            {!liste.length && (
              <p className="text-sm text-muted">
                {g.clients.length
                  ? t("Aucun client ne correspond.", "No matching customer.")
                  : t(
                      "Personne pour l’instant. Qui vous écrit, réserve, signe un devis ou commande se range ici tout seul. Vous pouvez aussi remplir la fiche.",
                      "Nobody yet. Anyone who writes, books, signs a quote or orders is added here automatically. You can also fill in the form.",
                    )}
              </p>
            )}
          </div>
          {liste.length > combien && (
            <Button variant="secondary" size="sm" onClick={() => plus(combien + 100)}>
              {t("Voir plus", "Show more")}
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
