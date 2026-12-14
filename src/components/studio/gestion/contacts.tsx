"use client";
import { useState } from "react";
import { Plus, Save } from "lucide-react";
import { Button, Input } from "../../ui";
import { useT } from "../../i18n";
import { nouveauClient, bilan, type Client, type Entreprise, type Fiche } from "@/lib/gestion/modele";
import { Texte, grille, cadre, identite, useEuros, type Props } from "./champs";

export default function Contacts({ g, enregistrer, busy, entreprise }: Props & { entreprise: boolean }) {
  const t = useT(),
    eur = useEuros();
  const [f, charger] = useState<Fiche<Client> | null>(null);
  const [client, setClient] = useState(nouveauClient),
    [societe, setSociete] = useState(g.entreprise.valeur);
  const [filtre, chercher] = useState("");
  const v = entreprise ? societe : client;
  const liste = g.clients.filter((x) =>
    [x.valeur.nom, x.valeur.telephone, x.valeur.email, x.valeur.siret]
      .join(" ")
      .toLowerCase()
      .includes(filtre.toLowerCase().trim()),
  );
  function ouvrir(x: Fiche<Client> | null) {
    charger(x);
    setClient(x?.valeur ?? nouveauClient);
    document.getElementById("fiche-gestion")?.scrollIntoView({ block: "start" });
  }
  const commun = (cle: keyof Omit<Client, "pro" | "facturation">, nom: string, max = 240, large = false) => (
    <Texte
      nom={nom}
      v={v[cle]}
      requis={cle === "nom"}
      type={cle === "email" ? "email" : "text"}
      max={max}
      large={large}
      set={(texte) => {
        const val = cle === "siret" ? texte.replace(/\D/g, "") : texte;
        entreprise ? setSociete({ ...societe, [cle]: val }) : setClient({ ...client, [cle]: val });
      }}
    />
  );
  const pro = (cle: keyof Omit<Entreprise, "debits">, nom: string, max: number, exemple?: string) => (
    <Texte
      nom={nom}
      v={societe[cle]}
      set={(val) => setSociete({ ...societe, [cle]: val })}
      max={max}
      large={max > 400}
      exemple={exemple}
    />
  );
  const chiffres = f
    ? bilan(
        g.documents.filter((d) => d.valeur.clientId === f.id),
        g.jour,
      )
    : null;
  async function sauver() {
    if (entreprise) {
      await enregistrer({ op: "entreprise", ...identite(g.entreprise), valeur: societe });
      return;
    }
    const id = await enregistrer({ op: "client", ...identite(f ?? undefined), valeur: client });
    if (id) ouvrir(null);
  }
  return (
    <div className={"grid min-w-0 items-start gap-4 " + (!entreprise ? "lg:grid-cols-[1.3fr_1fr]" : "")}>
      <form
        id={entreprise ? "entreprise-gestion" : "fiche-gestion"}
        className={cadre}
        onSubmit={(e) => {
          e.preventDefault();
          void sauver();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">
            {entreprise
              ? t("Entreprise émettrice", "Issuing business")
              : f
                ? t("Fiche client", "Customer details")
                : t("Nouveau client", "New customer")}
          </h2>
          {f && (
            <Button variant="secondary" size="sm" type="button" onClick={() => ouvrir(null)} icon={<Plus size={14} />}>
              {t("Nouveau", "New")}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted">
          {entreprise
            ? t(
                "Ces informations servent uniquement aux documents commerciaux. Relis tes mentions avant la première émission.",
                "These details are only used on business documents. Check your terms before issuing.",
              )
            : t(
                "Un e-mail ou un téléphone suffit pour créer la fiche. Ajoute l’adresse avant d’émettre un document.",
                "An email address or phone number is enough to create a contact. Add the address before issuing a document.",
              )}
        </p>
        {!entreprise && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={client.pro} onChange={(e) => setClient({ ...client, pro: e.target.checked })} />
            {t("Client professionnel", "Business customer")}
          </label>
        )}
        {commun("nom", t("Nom ou raison sociale", "Name or legal name"))}
        <div className={grille}>
          {commun("email", t("E-mail", "Email"), 254)}
          {commun("telephone", t("Téléphone", "Phone"), 40)}
        </div>
        {commun("adresse", t("Adresse complète", "Full address"), 600, true)}
        {(entreprise || client.pro) && (
          <div className={grille}>
            {commun("siret", t("SIREN ou SIRET", "SIREN or SIRET"), 14)}
            {commun("tva", t("N° de TVA intracommunautaire", "EU VAT number"), 40)}
          </div>
        )}
        {entreprise ? (
          <>
            {pro(
              "forme",
              t("Forme juridique, capital et immatriculation", "Legal form, capital and registration"),
              400,
              t("EI ou forme, capital et registre", "Sole trader or legal details"),
            )}
            {pro("conditions", t("Conditions et moyens de paiement", "Payment terms and methods"), 1400)}
            <div className={grille}>
              {pro("penalites", t("Pénalités de retard entre professionnels", "B2B late payment penalties"), 360)}
              {pro("escompte", t("Escompte pour paiement anticipé", "Early payment discount"), 300)}
            </div>
            {pro("exemption", t("Mention d’exonération si TVA à 0 %", "Exemption statement for zero VAT"), 360)}
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={societe.debits}
                onChange={(e) => setSociete({ ...societe, debits: e.target.checked })}
              />
              {t("Option pour le paiement de la TVA d’après les débits", "VAT on debits option")}
            </label>
          </>
        ) : (
          <>
            <Texte
              nom={t("Adresse de facturation si différente", "Billing address if different")}
              large
              max={600}
              v={client.facturation}
              set={(facturation) => setClient({ ...client, facturation })}
            />
            {chiffres && (
              <div className="rounded-2xl bg-paper-2 p-3 text-sm">
                {t("Encaissé", "Received")} · {eur(chiffres.encaisse)}
                <br />
                {t("À encaisser", "Outstanding")} · {eur(chiffres.reste)}
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !v.nom.trim()} icon={<Save size={16} />}>
            {t("Enregistrer", "Save")}
          </Button>
          {f && (
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  confirm(
                    t(
                      "Effacer la fiche du carnet ? Les documents émis conserveront les coordonnées.",
                      "Remove contact? Issued documents retain their details.",
                    ),
                  ) &&
                  (await enregistrer({ op: "effacer-client", ...identite(f) }))
                )
                  ouvrir(null);
              }}
            >
              {t("Effacer la fiche", "Remove contact")}
            </Button>
          )}
        </div>
      </form>
      {!entreprise && (
        <section className={cadre}>
          <h2 className="text-xl font-semibold">
            {t("Carnet clients", "Customers")} · {g.clients.length}
          </h2>
          <Input
            type="search"
            aria-label={t("Rechercher un client", "Find a customer")}
            placeholder={t("Nom, e-mail, téléphone…", "Name, email, phone…")}
            value={filtre}
            onChange={(e) => chercher(e.target.value)}
          />
          <div className="grid min-w-0 divide-y divide-line">
            {liste.map((x) => (
              <button
                type="button"
                key={x.id}
                onClick={() => ouvrir(x)}
                className="grid min-w-0 gap-1 py-3 text-left hover:underline"
              >
                <strong className="text-sm">{x.valeur.nom}</strong>
                <span className="text-xs text-muted">{x.valeur.email || x.valeur.telephone}</span>
              </button>
            ))}
            {!liste.length && (
              <p className="text-sm text-muted">
                {g.clients.length
                  ? t("Aucun résultat.", "No results.")
                  : t("Ton carnet est vide.", "Your contact list is empty.")}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
