"use client";
import { Save } from "lucide-react";
import { Button, cx, Select } from "../../ui";
import { useT } from "../../i18n";
import type { Entreprise } from "@/lib/gestion/modele";
import { PENALITES } from "@/lib/gestion/textes";
import { useSaisie } from "../saisie";
import { Avis, Choix, Texte, cadre, classe, grille, identite, type Props } from "./champs";

type Cle = { [K in keyof Entreprise]: Entreprise[K] extends string ? K : never }[keyof Entreprise];
export default function FicheEntreprise({ g, enregistrer, busy }: Props) {
  const t = useT();
  // Relue pendant qu'il la remplit, elle garde ce qu'il écrit et prend le reste : son téléphone corrigé ailleurs n'est pas remis à l'ancien.
  const { saisie: e, changer: set, envoi, change } = useSaisie(g.entreprise.valeur, g.entreprise.id, "gestion:entreprise");
  const champ = (cle: Cle, nom: string, max = 240, o: { exemple?: string; large?: boolean; type?: string } = {}) => (
    <Texte
      nom={nom}
      v={e[cle]}
      requis={cle === "nom"}
      max={max}
      {...o}
      set={(v) => set({ [cle]: cle === "siret" ? v.replace(/\D/g, "").slice(0, 14) : v })}
    />
  );
  // Ce qui manque encore pour pouvoir émettre, dit avant et pas au moment d'émettre.
  const manque = [
    !e.adresse && t("l’adresse", "address"),
    !e.siret && t("le SIREN ou SIRET", "SIREN or SIRET"),
    !e.forme && t("la forme juridique", "legal form"),
    e.factureTva === null && t("la réponse sur la TVA", "the VAT answer"),
    e.factureTva && !e.tva && t("le numéro de TVA", "the VAT number"),
    !e.conditions && t("les conditions de paiement", "payment terms"),
  ].filter(Boolean);
  return (
    <form
      id="entreprise-gestion"
      className="grid min-w-0 gap-4"
      onSubmit={async (x) => {
        x.preventDefault();
        const garde = envoi();
        if (await enregistrer({ op: "entreprise", ...identite(g.entreprise), valeur: e })) garde();
      }}
    >
      <section className={cadre}>
        <div>
          <h2 className="text-xl font-semibold">{t("Votre entreprise", "Your business")}</h2>
          <p className="mt-1 text-sm text-muted">
            {t(
              "Ces informations sont imprimées sur vos devis et vos factures. À remplir une seule fois.",
              "These details are printed on your quotes and invoices. Fill them in once.",
            )}
          </p>
        </div>
        {manque.length > 0 && (
          <Avis ton="attention">
            {t("Avant votre premier devis ou votre première facture, il manque : ", "Before your first quote or invoice, add: ") +
              manque.join(", ") +
              "."}
          </Avis>
        )}
        {champ("nom", t("Nom ou raison sociale", "Name or legal name"))}
        {champ("adresse", t("Adresse complète", "Full address"), 600, {
          large: true,
          exemple: t("Rue, code postal et ville", "Street, postcode and city"),
        })}
        <div className={grille}>
          {champ("siret", t("SIREN ou SIRET", "SIREN or SIRET"), 20)}
          {champ("forme", t("Forme juridique, capital et registre", "Legal form, capital and registration"), 400, {
            exemple: t("EI, ou SARL au capital de … €, RCS de …", "Sole trader, or company form, capital and registry"),
          })}
          {champ("email", t("E-mail", "Email"), 254, { type: "email" })}
          {champ("telephone", t("Téléphone", "Phone"), 40)}
        </div>
      </section>
      <section className={cadre}>
        <h2 className="text-xl font-semibold">{t("La TVA", "VAT")}</h2>
        <Choix
          nom={t("Facturez-vous la TVA à vos clients ?", "Do you charge VAT to your customers?")}
          v={e.factureTva === null ? "" : e.factureTva ? "oui" : "non"}
          set={(v) => set({ factureTva: v === "oui" })}
          choix={[
            { v: "oui", nom: t("Oui", "Yes") },
            { v: "non", nom: t("Non, je suis en franchise", "No, I’m VAT-exempt") },
          ]}
          aide={t(
            "La plupart des micro-entreprises répondent non. En cas de doute, regardez votre dernier courrier des impôts ou demandez à votre comptable : une TVA facturée par erreur est due à l’État.",
            "Most French micro-businesses answer no. If unsure, ask your accountant: VAT charged by mistake is owed to the State.",
          )}
        />
        {e.factureTva === false && (
          <Avis>
            {t(
              "Aucune TVA n’apparaîtra sur vos documents, et la mention obligatoire (article 293 B du CGI) sera ajoutée toute seule.",
              "No VAT will appear on your documents, and the compulsory statement (article 293 B) is added for you.",
            )}
          </Avis>
        )}
        <div className={grille}>
          {champ(
            "tva",
            e.factureTva === false
              ? t("N° de TVA, si vous en avez un", "VAT number, if you have one")
              : t("N° de TVA intracommunautaire", "EU VAT number"),
            40,
          )}
          {e.factureTva !== false &&
            champ("exemption", t("Mention pour vos ventes à 0 %, si vous en faites", "Statement for zero-rated sales, if any"), 360)}
        </div>
        {e.factureTva && (
          <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={e.debits} onChange={(x) => set({ debits: x.target.checked })} />
            {t(
              "J’ai choisi l’option de payer la TVA d’après les débits (votre comptable vous l’a dit)",
              "I opted to pay VAT on debits (your accountant told you so)",
            )}
          </label>
        )}
      </section>
      <section className={cadre}>
        <h2 className="text-xl font-semibold">{t("Le paiement", "Payment")}</h2>
        {champ("conditions", t("Conditions et moyens de paiement", "Payment terms and methods"), 1400, {
          large: true,
          exemple: t("Paiement par virement ou par carte, à 30 jours", "Payment by transfer or card, within 30 days"),
        })}
        <div className={grille}>
          {champ("iban", t("IBAN, imprimé sur vos factures (facultatif)", "IBAN, printed on invoices (optional)"), 60)}
          {champ("escompte", t("Remise si le client paie en avance", "Early payment discount"), 300)}
        </div>
        {champ("penalites", t("Pénalités de retard entre professionnels", "B2B late payment penalties"), 360, { large: true })}
        {e.penalites !== PENALITES && (
          <button type="button" className="justify-self-start text-sm underline" onClick={() => set({ penalites: PENALITES })}>
            {t("Reprendre le texte conseillé", "Use the suggested text")}
          </button>
        )}
      </section>
      <section className={cadre}>
        <h2 className="text-xl font-semibold">{t("Vos garanties envers le client", "Your commitments to customers")}</h2>
        {champ("mediateur", t("Médiateur de la consommation : nom, adresse et site", "Consumer mediator: name, address and website"), 400, { large: true })}
        <p className="-mt-2 text-xs text-muted">
          {t(
            "Obligatoire si vous vendez à des particuliers. Il est ajouté à leurs devis.",
            "Compulsory if you sell to private customers. It is added to their quotes.",
          )}
        </p>
        <Choix
          nom={t(
            "Avez-vous une assurance professionnelle obligatoire, comme la décennale ?",
            "Do you hold a compulsory professional insurance, such as ten-year liability?",
          )}
          v={e.assurance}
          set={(assurance) => set({ assurance })}
          choix={[
            { v: "oui", nom: t("Oui", "Yes") },
            { v: "non", nom: t("Non", "No") },
          ]}
        />
        {e.assurance === "oui" && (
          <>
            <div className={grille}>
              {champ("assureur", t("Assureur", "Insurer"))}
              {champ("assureurContact", t("Coordonnées de l’assureur", "Insurer contact"))}
              {champ("assureurZone", t("Zone couverte", "Area covered"))}
            </div>
            <Avis>
              {t(
                "Elle sera reprise sur vos devis et vos factures. Joignez aussi votre attestation à chaque devis.",
                "It will appear on your quotes and invoices. Also attach your certificate to each quote.",
              )}
            </Avis>
          </>
        )}
        <div className={grille}>
          {champ(
            "sapNumero",
            t("N° de déclaration ou d’agrément de services à la personne, si concerné", "Personal services registration number, if any"),
            60,
          )}
          {e.sapNumero && (
            <label className={classe}>
              {t("Mode d’intervention", "Service mode")}
              <Select value={e.sapMode} onChange={(x) => set({ sapMode: x.target.value as Entreprise["sapMode"] })}>
                <option value="">{t("Choisir", "Choose")}</option>
                <option value="prestataire">{t("Prestataire", "Provider")}</option>
                <option value="mandataire">{t("Mandataire", "Agent")}</option>
                <option value="mise-a-disposition">{t("Mise à disposition de personnel", "Staff placement")}</option>
              </Select>
            </label>
          )}
        </div>
      </section>
      <section id="facture-electronique" className={cadre}>
        <h2 className="text-xl font-semibold">{t("La facture électronique", "Electronic invoicing")}</h2>
        <ReceptionElectronique />
        {champ("plateforme", t("Ma plateforme agréée", "My approved platform"), 160, {
          exemple: t("Le nom de celle que vous avez choisie", "The one you chose"),
        })}
      </section>
      {/* Une vraie barre, au-dessus du menu du téléphone : le bouton seul se posait sur les mots, et sous le menu. Elle ne suit la page que s'il y a quelque chose à enregistrer. */}
      <div className={cx(change && "sticky bottom-[var(--ss-bas,12px)] z-10", "flex justify-end rounded-3xl border border-line bg-card/95 p-3 shadow-soft backdrop-blur")}>
        <Button disabled={busy || !e.nom.trim()} icon={<Save size={16} />} className="shadow-soft">
          {t("Enregistrer mon entreprise", "Save my business")}
        </Button>
      </div>
    </form>
  );
}
export function ReceptionElectronique() {
  const t = useT();
  return (
    <p className="text-sm leading-relaxed text-ink-2">
      {t(
        "Depuis le 1er septembre 2026, vous devez avoir choisi une plateforme agréée pour recevoir vos factures. C’est obligatoire même en micro-entreprise. La liste est sur ",
        "Since 1 September 2026 you must have chosen an approved platform to receive invoices. This applies even to micro-businesses. The list is on ",
      )}
      <a
        className="underline"
        href="https://www.impots.gouv.fr/facturation-electronique-et-plateformes-agreees"
        target="_blank"
        rel="noopener noreferrer"
      >
        impots.gouv.fr
      </a>
      {t(
        ". À partir du 1er septembre 2027, vos factures à des entreprises devront aussi partir par cette plateforme. Le Studio prépare le fichier au bon format ; il ne le transmet pas.",
        ". From 1 September 2027, invoices to businesses must also go through it. The Studio prepares the file in the right format; it does not transmit it.",
      )}
    </p>
  );
}
