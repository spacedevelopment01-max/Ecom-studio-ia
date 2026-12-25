"use client";
import { useState } from "react";
import { Save, Plus, Trash2 } from "lucide-react";
import { Button, Select } from "../../ui";
import { useT } from "../../i18n";
import { initial, rentabilite, type Hypothese } from "@/lib/gestion/marges";
import { useSaisie } from "../saisie";
import { Avis, Texte, Nombre, Indicateur, useConfirmation, LigneInfo, grille, classe, cadre, identite, useEuros, type Props } from "./champs";

/** Un nom de case sur deux lignes ne descend plus la case d'à côté : elles restent à la même hauteur. */
const CASES_A_NIVEAU = " items-end";
export default function Marges({ g, enregistrer, busy }: Props) {
  const t = useT(),
    eur = useEuros();
  const { demander, fenetre } = useConfirmation();
  const franchise = g.entreprise.valeur.factureTva === false;
  // On part du vrai : le premier article dont le prix est connu, et la situation de TVA de l'entreprise.
  const premier = g.produits.find((x) => x.prix > 0);
  const depart: Hypothese = {
    ...initial,
    tva: franchise ? 0 : initial.tva,
    ventes: g.services ? 10 : initial.ventes,
    ...(premier ? { produit: premier.id, nom: premier.nom, prix: premier.prix } : {}),
  };
  // Le calcul du moment, relu à chaque fois : parti d'une ancienne version (SINA l'a changé, une autre fenêtre aussi), « Enregistrer » était refusé sans fin.
  const [ouvert, choisir] = useState(g.simulations[0]?.id ?? ""),
    f = g.simulations.find((x) => x.id === ouvert),
    nouvelle = !f;
  const { saisie: p, changer: set, envoi, oublier } = useSaisie(f?.valeur ?? depart, f?.id ?? "", `gestion:marge:${g.entreprise.id}`);
  function ouvrir(id: string) {
    choisir(id);
    // « Nouveau » sur un calcul neuf repart de rien ; depuis un autre, celui qu'il avait commencé l'attend.
    if (!id && !f) {
      oublier();
      set(depart);
    }
  }
  const source = g.produits.find((x) => x.id === p.produit);
  const champ = (cle: Exclude<keyof Hypothese, "produit" | "nom">, nom: string, unite = "€") => (
    <Nombre
      nom={nom}
      v={p[cle]}
      set={(n) => set({ [cle]: n })}
      dec={unite === "" || unite === "min" ? 0 : 2}
      unite={unite}
      min={cle === "prix" || cle === "ventes" ? 1 : 0}
      max={unite === "%" ? 10000 : unite === "min" ? 60000 : unite === "" ? 1000000 : undefined}
    />
  );
  const r = rentabilite({ ...p, ventes: p.ventes || 1 }),
    // Sans aucun coût, « il vous reste tout » serait faux : on attend au moins un coût avant de donner un résultat.
    sansCout = !(p.achat + p.port + p.emballage + p.autres + r.temps + p.fraisFixes + p.commission + p.taxes + p.publicite + p.charges),
    valide = p.prix > 0 && p.ventes > 0 && !sansCout;
  const montant = (n: number | null) => (n === null ? "—" : eur(n));
  const pct = (n: number) => String(n).replace(".", t(",", ".")) + "\u00a0%";
  const cac = (n: number) => (n < 0 ? t("Impossible", "Unattainable") : eur(n));
  async function sauver(copie: boolean) {
    const garde = envoi(),
      id = await enregistrer({ op: "marge", ...identite(copie ? undefined : f), valeur: { ...p, nom: p.nom.trim() } });
    if (!id) return;
    garde();
    ouvrir(id);
  }
  const changes = g.simulations.filter((x) => {
    const actuel = g.produits.find((y) => y.id === x.valeur.produit);
    return !!actuel?.prix && actuel.prix !== x.valeur.prix;
  });
  const perdu = valide ? r.marge < 0 : false;
  return (
    <div className="grid min-w-0 gap-4">
      {fenetre}
      <p className="text-sm text-muted">
        {t(
          "Combien vous reste-t-il vraiment sur une vente, une fois tout payé ? Indiquez vos coûts, le calcul se fait tout seul.",
          "How much do you really keep from a sale once everything is paid? Enter your costs and the maths is done for you.",
        )}
      </p>
      {changes.length > 0 && (
        <Avis ton="attention">
          {t("Un prix a changé dans votre catalogue depuis ces calculs : ", "A catalogue price has changed since these calculations: ")}
          {changes.map((x) => x.valeur.nom).join(", ")}.{" "}
          {t("Ouvrez-les pour reprendre le prix actuel.", "Open them to use the current price.")}
        </Avis>
      )}
      <div className="flex flex-wrap items-end gap-3">
        {/* Au téléphone, la liste prend toute la ligne : « Nouveau » et la corbeille restent ensemble dessous. */}
        <label className={classe + " min-w-0 flex-1 basis-full @md:basis-52"}>
          {t("Mes calculs", "My calculations")}
          <Select value={f?.id ?? ""} onChange={(e) => ouvrir(e.target.value)}>
            <option value="">{t("Nouveau calcul", "New calculation")}</option>
            {g.simulations.map((x) => (
              <option key={x.id} value={x.id}>
                {x.valeur.nom} · {eur(x.valeur.prix)}
              </option>
            ))}
          </Select>
        </label>
        <Button variant="secondary" icon={<Plus size={16} />} onClick={() => { ouvrir(""); requestAnimationFrame(() => { const x = document.querySelector<HTMLInputElement>("[data-marge-saisie] input:not([type=range])"); x?.focus(); x?.select(); }); }}>
          {t("Nouveau", "New")}
        </Button>
        {!nouvelle && (
          <Button
            variant="danger"
            aria-label={t("Supprimer ce calcul", "Delete calculation")}
            disabled={busy}
            onClick={async () => {
              if (
                (await demander({
                  titre: t("Supprimer ce calcul ?", "Delete this calculation?"),
                  texte: t("Vos prix et votre catalogue ne changent pas.", "Your prices and catalogue stay unchanged."),
                  bouton: t("Supprimer", "Delete"),
                  danger: true,
                })) &&
                (await enregistrer({ op: "supprimer-marge", ...identite(f) }))
              )
                ouvrir("");
            }}
            icon={<Trash2 size={16} />}
          />
        )}
      </div>
      <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[1.12fr_1fr]">
        <form
          data-marge-saisie
          className="grid min-w-0 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void sauver(false);
          }}
        >
          <section className={cadre}>
            <h2 className="text-xl font-semibold">{t("Une vente", "One sale")}</h2>
            {!!g.produits.length && (
              <label className={classe}>
                {t("Votre article ou votre prestation", "Your item or service")}
                <Select
                  value={p.produit}
                  onChange={(e) => {
                    const x = g.produits.find((x) => x.id === e.target.value);
                    set(x ? { produit: x.id, nom: x.nom, ...(x.prix ? { prix: x.prix } : {}) } : { produit: "" });
                  }}
                >
                  <option value="">{t("Saisie libre", "Manual entry")}</option>
                  {g.produits.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nom} · {x.prix ? eur(x.prix) : t("prix à saisir", "price to enter")}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {p.produit && source?.prix !== p.prix && source?.prix !== 0 && (
              <div className="text-sm text-muted">
                {source ? (
                  <button className="underline" type="button" onClick={() => set({ prix: source.prix })}>
                    {t("Reprendre le prix actuel du catalogue", "Use current catalogue price")} · {eur(source.prix)}
                  </button>
                ) : (
                  t(
                    "Cet article n’est plus au catalogue. Le prix de votre calcul est gardé.",
                    "Unavailable in catalogue. Saved price retained.",
                  )
                )}
              </div>
            )}
            <Texte
              requis
              nom={t("Nom de ce calcul", "Name of this calculation")}
              v={p.nom}
              set={(nom) => set({ nom })}
              exemple={t("Ex. Coffret · tarif de lancement", "e.g. Box · launch offer")}
            />
            <div className={grille + CASES_A_NIVEAU}>
              {champ("prix", franchise ? t("Prix de vente", "Selling price") : t("Prix de vente TTC", "Price incl. VAT"))}
              {(!franchise || p.tva > 0) && champ("tva", t("TVA", "VAT"), "%")}
              {champ("portFacture", g.services ? t("Déplacement facturé", "Travel charged") : t("Livraison payée par le client", "Shipping paid by the customer"))}
              {champ("remise", t("Remise, hors livraison", "Discount, excluding shipping"), "%")}
            </div>
            <input
              aria-label={t("Simuler une remise", "Simulate discount")}
              type="range"
              min="0"
              max="10000"
              step="1"
              className="w-full accent-current"
              value={p.remise}
              onChange={(e) => set({ remise: +e.target.value })}
            />
            <div aria-live="polite" className="flex flex-wrap justify-between gap-2 rounded-2xl bg-paper-2 p-3 text-sm">
              <span>{t("Il vous reste sur cette vente", "You keep from this sale")}</span>
              <strong className={r.marge < 0 ? "text-bad" : ""}>{valide ? eur(r.marge) : "—"}</strong>
            </div>
          </section>
          <section className={cadre}>
            <div>
              <h2 className="text-xl font-semibold">{t("Ce que cette vente vous coûte", "What this sale costs you")}</h2>
              <p className="mt-1 text-xs text-muted">
                {franchise
                  ? t(
                      "Vous ne récupérez pas la TVA : indiquez vos coûts TTC.",
                      "You don’t reclaim VAT: enter costs including VAT.",
                    )
                  : t(
                      "Vous récupérez la TVA de vos achats : indiquez vos coûts HT.",
                      "You reclaim VAT on purchases: enter costs excluding VAT.",
                    )}
              </p>
            </div>
            <div className={grille + CASES_A_NIVEAU}>
              {champ("achat", g.services ? t("Matériel et fournitures", "Materials and supplies") : t("Achat ou fabrication", "Purchase or production"))}
              {champ("port", g.services ? t("Votre déplacement", "Your travel") : t("Livraison que vous payez", "Shipping you pay"))}
              {(!g.services || p.emballage > 0) && champ("emballage", t("Emballage", "Packaging"))}
              {champ("minutes", t("Temps passé sur une vente", "Time spent on one sale"), "min")}
              {champ("heure", t("Ce que vaut votre heure", "What your hour is worth"))}
              {champ("autres", t("Autres coûts (retours, main-d’œuvre…)", "Other costs (returns, labour…)"))}
              {champ("fraisFixes", t("Paiement par carte : frais fixes", "Card payment: fixed fee"))}
              {champ("commission", t("Paiement par carte : commission", "Card payment: commission"), "%")}
              {champ("taxes", t("Cotisations sur le chiffre d’affaires", "Contributions on turnover"), "%")}
              {champ("publicite", t("Publicité par vente", "Ad spend per sale"))}
            </div>
            <p className="text-xs text-muted">
              {p.minutes > 0 && p.heure > 0
                ? t("Votre temps compte pour ", "Your time counts for ") + eur(r.temps) + t(" dans cette vente.", " in this sale.")
                : t("Votre temps est un coût : sans lui, un prix paraît toujours bon. Préparation et trajet compris.", "Your time is a cost: without it, any price looks good. Include preparation and travel.")}
            </p>
            <div className="grid gap-2 rounded-2xl bg-paper-2 p-3 text-xs leading-relaxed">
              <p>
                {t(
                  "Vous êtes en micro-entreprise ? Choisissez votre activité pour compter vos cotisations :",
                  "Running a French micro-business? Pick your activity to include contributions:",
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    [1230, t("Vente · 12,3 %", "Goods · 12.3%")],
                    [2120, t("Artisan, service · 21,2 %", "Trade, services · 21.2%")],
                    [2560, t("Libéral · 25,6 %", "Professional · 25.6%")],
                    [0, t("Pas concerné", "Not applicable")],
                  ] as const
                ).map(([taxes, nom]) => (
                  <button
                    key={taxes}
                    type="button"
                    aria-pressed={p.taxes === taxes}
                    onClick={() => set({ taxes })}
                    className={
                      "min-h-9 rounded-full border px-3 font-medium " +
                      (p.taxes === taxes ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")
                    }
                  >
                    {nom}
                  </button>
                ))}
              </div>
              <p className="text-muted">
                {t(
                  "Taux de base au 1er janvier 2026, d’après service-public. Le vôtre peut être différent (aide au démarrage, profession réglementée, impôt payé en même temps) : corrigez-le au-dessus si besoin.",
                  "Base rates on 1 January 2026, from service-public. Yours may differ: adjust it above if needed.",
                )}
              </p>
            </div>
          </section>
          <section className={cadre}>
            <h2 className="text-xl font-semibold">{t("Votre mois", "Your month")}</h2>
            <div className={grille + CASES_A_NIVEAU}>
              {champ("charges", t("Charges fixes du mois (loyer, abonnements…)", "Monthly overhead (rent, subscriptions…)"))}
              {champ("ventes", t("Ventes prévues dans le mois", "Expected sales in the month"), "")}
              {champ("objectif", t("Ce que vous voulez gagner", "What you want to earn"))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || !valide || !p.nom.trim()} icon={<Save size={16} />}>
                {t("Enregistrer", "Save")}
              </Button>
              {!nouvelle && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy || !valide || !p.nom.trim()}
                  onClick={() => sauver(true)}
                >
                  {t("Copier", "Save copy")}
                </Button>
              )}
            </div>
            {/* Sur téléphone, le résultat et son explication sont plus bas : le bouton éteint dit lui-même ce qu'il attend. */}
            {(!valide || !p.nom.trim()) && (
              <p className="text-sm text-warn">
                {!p.nom.trim()
                  ? t("Donnez un nom à ce calcul pour l’enregistrer.", "Give this calculation a name to save it.")
                  : p.prix > 0 && p.ventes > 0
                    ? t("Indiquez au moins un coût pour l’enregistrer.", "Enter at least one cost to save it.")
                    : t("Indiquez un prix et un nombre de ventes pour l’enregistrer.", "Enter a price and a sales volume to save it.")}
              </p>
            )}
            <p className="text-xs text-muted">
              {t(
                "Vos calculs sont privés. Le prix de votre catalogue ne change pas.",
                "Your simulations are private. Catalogue prices remain unchanged.",
              )}
            </p>
          </section>
        </form>
        <div className="grid min-w-0 gap-4 @2xl:sticky @2xl:top-4">
          <div className="rounded-3xl bg-ink p-5 text-paper">
            <p className="text-sm opacity-80">{t("Il vous resterait à la fin du mois", "You would keep at month end")}</p>
            <strong className="mt-2 block text-3xl tracking-tight tabular-nums">{valide ? eur(r.apresCharges) : "—"}</strong>
            <p className="mt-2 text-sm opacity-80">
              {p.prix > 0 && p.ventes > 0 && sansCout
                ? t("Indiquez au moins ce que vous coûte la vente : le résultat s'affiche aussitôt.", "Enter at least what the sale costs you: the result appears right away.")
                : !valide
                ? t("Indiquez un prix et un nombre de ventes.", "Enter a price and a sales volume.")
                : r.apresCharges >= p.objectif
                  ? t("Votre objectif est atteint.", "This scenario meets your goal.")
                  : eur(p.objectif - r.apresCharges) + t(" de moins que votre objectif.", " below your goal.")}
            </p>
          </div>
          {perdu && (
            <Avis ton="attention">
              {t("Vous perdez de l’argent sur chaque vente. ", "You lose money on every sale. ") +
                (r.seuil !== null
                  ? t("Il faudrait vendre au moins ", "You would need to charge at least ") + eur(r.seuil) + "."
                  : t("Aucun prix ne suffit avec ces coûts.", "No price is enough with these costs."))}
            </Avis>
          )}
          {valide && (
            <>
              <div className="grid min-w-0 grid-cols-2 gap-2">
                <Indicateur nom={t("Il vous reste par vente", "You keep per sale")} bad={r.marge < 0}>
                  {eur(r.marge)}
                </Indicateur>
                <Indicateur nom={t("Une vente vous coûte, tout compris", "Full cost of one sale")}>{eur(r.revient)}</Indicateur>
                <Indicateur nom={t("Publicité au plus, par vente, sans perdre", "Max ads per sale without a loss")} bad={r.cacMax < 0}>
                  {cac(r.cacMax)}
                </Indicateur>
                <Indicateur nom={t("Publicité au plus, pour votre objectif", "Max ads for your goal")} bad={r.cacCible < 0}>
                  {cac(r.cacCible)}
                </Indicateur>
              </div>
              <section className={cadre}>
                <h3 className="font-semibold">{t("Vos repères", "Your reference points")}</h3>
                <LigneInfo nom={t("Prix en dessous duquel vous perdez", "Price below which you lose money")}>
                  {montant(r.seuil)}
                </LigneInfo>
                <LigneInfo nom={t("Prix qui atteint votre objectif", "Price that meets your goal")} fort>
                  {montant(r.conseille)}
                </LigneInfo>
                <LigneInfo nom={t("Remise la plus forte possible", "Largest possible discount")}>
                  {r.promotion === null ? t("Aucune", "None") : pct(r.promotion / 100)}
                </LigneInfo>
                <LigneInfo nom={t("Ventes pour payer vos charges fixes", "Sales to cover overhead")}>{r.pointMort ?? "—"}</LigneInfo>
                <LigneInfo nom={t("Ventes pour atteindre votre objectif", "Sales to reach your goal")}>
                  {r.ventesCible ?? "—"}
                </LigneInfo>
                <p className="text-xs leading-relaxed text-muted">
                  {t(
                    "Prix que paie le client, livraison en plus. Un tiret veut dire : impossible avec ces coûts.",
                    "Prices after discounts, excluding shipping. Maximum discount uses the original price. Ad limits replace the entered ad cost. A dash means out of range or unreachable.",
                  )}
                </p>
              </section>
              <section className={cadre}>
                <h3 className="font-semibold">{t("Détail d’une commande", "Order breakdown")}</h3>
                <LigneInfo nom={t("Payé par le client, livraison comprise", "Paid by the customer, shipping included")}>{eur(r.ttc)}</LigneInfo>
                <LigneInfo nom={t("Dont TVA à reverser", "Of which VAT to pay over")}>{eur(r.tva)}</LigneInfo>
                <LigneInfo nom={t("Votre chiffre d’affaires", "Your turnover")}>{eur(r.ht)}</LigneInfo>
                {r.commission + p.fraisFixes > 0 && (
                  <LigneInfo nom={t("Frais de paiement", "Payment fees")}>−{eur(r.commission + p.fraisFixes)}</LigneInfo>
                )}
                {r.taxes > 0 && <LigneInfo nom={t("Cotisations", "Contributions")}>−{eur(r.taxes)}</LigneInfo>}
                <LigneInfo nom={t("Autres coûts de la vente", "Other costs of the sale")}>
                  −{eur(r.cout - r.commission - p.fraisFixes - r.taxes)}
                </LigneInfo>
                {p.publicite > 0 && <LigneInfo nom={t("Publicité", "Ads")}>−{eur(p.publicite)}</LigneInfo>}
                <LigneInfo nom={t("Il vous reste", "You keep")} fort>{eur(r.marge)}</LigneInfo>
                <LigneInfo nom={t("Soit, sur votre chiffre d’affaires", "As a share of turnover")}>
                  {r.tauxMarge === null ? "—" : pct(Math.round(r.tauxMarge * 1000) / 10)}
                </LigneInfo>
                <p className="text-xs leading-relaxed text-muted">
                  {t(
                    "Estimation avant impôt sur le revenu, d’après les coûts que vous avez indiqués.",
                    "Estimate before profit tax, with one VAT rate for goods and shipping. Full cost includes ads and allocated overhead.",
                  )}
                </p>
              </section>
            </>
          )}
          <p className="text-sm text-muted">
            {t(
              "Demandez à SINA « Quelle est ma marge ? » : elle lit votre dernier calcul enregistré.",
              "Ask SINA “What is my margin?” for your last saved scenario.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
