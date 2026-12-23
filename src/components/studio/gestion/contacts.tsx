"use client";
import { useState } from "react";
import { ChevronRight, FileText, Plus, Save } from "lucide-react";
import { Badge, Button, Input } from "../../ui";
import { useT } from "../../i18n";
import { nouveauClient, bilan, type Client, type Gestion } from "@/lib/gestion/modele";
import { Avis, Texte, cadre, grille, identite, useConfirmation, useEuros, type Props } from "./champs";
import { contient } from "@/lib/recherche";

type Contact = Gestion["clients"][number];
export default function Contacts({ g, enregistrer, busy, devisPour }: Props & { devisPour: (clientId: string) => void }) {
  const t = useT(),
    eur = useEuros();
  const { demander, fenetre } = useConfirmation();
  const [f, charger] = useState<Contact | null>(null);
  const [client, setClient] = useState(nouveauClient);
  const [filtre, chercher] = useState("");
  const [combien, plus] = useState(40);
  const liste = g.clients.filter((x) =>
    contient([x.valeur.nom, x.valeur.telephone, x.valeur.telephone?.replace(/\D/g, ""), x.valeur.email, x.valeur.siret, x.valeur.siret?.replace(/\D/g, ""), x.valeur.adresse], filtre),
  );
  const set = (v: Partial<Client>) => setClient({ ...client, ...v });
  function ouvrir(x: Contact | null) {
    charger(x);
    setClient(x?.valeur ?? nouveauClient);
    document.getElementById("fiche-gestion")?.scrollIntoView({ block: "start", behavior: "smooth" });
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
  return (
    <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[1.3fr_1fr]">
      {fenetre}
      <form
        id="fiche-gestion"
        className={cadre + " scroll-mt-20"}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await enregistrer({ op: "client", ...identite(f ?? undefined), valeur: client })) ouvrir(null);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{f ? t("Fiche client", "Customer details") : t("Nouveau client", "New customer")}</h2>
          {f && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" type="button" onClick={() => devisPour(f.id)} icon={<FileText size={14} />}>
                {t("Préparer un devis", "Prepare a quote")}
              </Button>
              <Button variant="ghost" size="sm" type="button" onClick={() => ouvrir(null)} icon={<Plus size={14} />}>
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
                    "Le client disparaît de votre carnet. Vos devis et vos factures déjà émis gardent ses coordonnées, comme la loi le demande.",
                    "The customer leaves your contacts. Issued quotes and invoices keep their details, as the law requires.",
                  ),
                  bouton: t("Effacer la fiche", "Remove contact"),
                  danger: true,
                });
                if (oui && (await enregistrer({ op: "effacer-client", ...identite(f) }))) ouvrir(null);
              }}
            >
              {t("Effacer la fiche", "Remove contact")}
            </Button>
          )}
        </div>
      </form>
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
              onClick={() => ouvrir(x)}
              aria-current={f?.id === x.id}
              className="flex min-w-0 items-center justify-between gap-3 py-3 text-left aria-[current=true]:font-semibold"
            >
              <span className="grid min-w-0 gap-0.5">
                <strong className="truncate text-sm">{x.valeur.nom}</strong>
                <span className="truncate text-xs text-muted">{x.valeur.email || x.valeur.telephone}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted" />
            </button>
          ))}
          {!liste.length && (
            <p className="text-sm text-muted">
              {g.clients.length
                ? t("Aucun client ne correspond.", "No matching customer.")
                : t(
                    "Aucun client pour l’instant. Remplissez la fiche, ou partez d’une demande reçue de votre site.",
                    "No customers yet. Fill in the form, or start from a request sent through your website.",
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
  );
}
