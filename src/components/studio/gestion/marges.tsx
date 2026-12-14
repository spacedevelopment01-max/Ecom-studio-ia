"use client";
import { useState } from "react";
import { Save, Plus, Trash2 } from "lucide-react";
import { Button, Select } from "../../ui";
import { useT } from "../../i18n";
import { initial, rentabilite, type Hypothese } from "@/lib/gestion/marges";
import { Texte, Nombre, Indicateur, LigneInfo, grille, classe, cadre, identite, useEuros, type Props } from "./champs";

export default function Marges({ g, enregistrer, busy }: Props) {
  const t = useT(),
    eur = useEuros();
  const [f, charger] = useState(g.simulations[0]),
    [p, changer] = useState(f?.valeur ?? initial);
  const [nouvelle, creer] = useState(!f);
  const source = g.produits.find((x) => x.id === p.produit);
  function ouvrir(id: string) {
    const x = g.simulations.find((x) => x.id === id);
    if (x) charger(x);
    creer(!x);
    changer(x?.valeur ?? initial);
  }
  const set = (val: Partial<Hypothese>) => changer({ ...p, ...val });
  const champ = (cle: Exclude<keyof Hypothese, "produit" | "nom">, nom: string, unite = "€") => (
    <Nombre
      nom={nom}
      v={p[cle]}
      set={(n) => set({ [cle]: n })}
      dec={unite === "" ? 0 : 2}
      unite={unite}
      min={cle === "prix" || cle === "ventes" ? 1 : 0}
      max={unite === "%" ? 10000 : unite === "" ? 1000000 : undefined}
    />
  );
  const r = rentabilite({ ...p, ventes: p.ventes || 1 }),
    valide = p.prix > 0 && p.ventes > 0;
  const montant = (n: number | null) => (n === null ? "—" : eur(n));
  const pct = (n: number) => String(n).replace(".", t(",", ".")) + " %";
  const cac = (n: number) => (n < 0 ? t("Impossible", "Unattainable") : eur(n));
  async function sauver(copie: boolean) {
    const v = { ...p, nom: p.nom.trim() };
    const piece = identite(nouvelle || copie ? undefined : f);
    const id = await enregistrer({ op: "marge", ...piece, valeur: v });
    if (id) {
      creer(false);
      charger({ id, version: piece.version + 1, valeur: v });
      changer(v);
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className={classe + " min-w-0 flex-1 basis-52"}>
          {t("Mes simulations", "My simulations")}
          <Select value={nouvelle ? "" : f.id} onChange={(e) => ouvrir(e.target.value)}>
            <option value="">{t("Nouvelle simulation", "New simulation")}</option>
            {g.simulations.map((x) => (
              <option key={x.id} value={x.id}>
                {x.valeur.nom} · {eur(x.valeur.prix)}
              </option>
            ))}
          </Select>
        </label>
        <Button variant="secondary" icon={<Plus size={16} />} onClick={() => ouvrir("")}>
          {t("Nouvelle", "New")}
        </Button>
        {!nouvelle && (
          <Button
            variant="danger"
            aria-label={t("Supprimer cette simulation", "Delete simulation")}
            disabled={busy}
            onClick={async () => {
              if (
                confirm(t("Supprimer cette simulation ?", "Delete this simulation?")) &&
                (await enregistrer({ op: "supprimer-marge", ...identite(f) }))
              )
                ouvrir("");
            }}
            icon={<Trash2 size={16} />}
          />
        )}
      </div>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[1.12fr_1fr]">
        <form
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
                {t("Tarif du catalogue en euros", "Euro catalogue price")}
                <Select
                  value={p.produit}
                  onChange={(e) => {
                    const x = g.produits.find((x) => x.id === e.target.value);
                    set(x ? { produit: x.id, nom: x.nom, prix: x.prix } : { produit: "" });
                  }}
                >
                  <option value="">{t("Saisie libre", "Manual entry")}</option>
                  {g.produits.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nom} · {eur(x.prix)}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {p.produit && source?.prix !== p.prix && (
              <div className="text-sm text-muted">
                {source ? (
                  <button className="underline" type="button" onClick={() => set({ prix: source.prix })}>
                    {t("Reprendre le prix actuel du catalogue", "Use current catalogue price")} · {eur(source.prix)}
                  </button>
                ) : (
                  t(
                    "Tarif indisponible. Le prix enregistré est conservé.",
                    "Unavailable in catalogue. Saved price retained.",
                  )
                )}
              </div>
            )}
            <Texte
              requis
              nom={t("Nom de la simulation", "Simulation name")}
              v={p.nom}
              set={(nom) => set({ nom })}
              exemple={t("Ex. Coffret · tarif de lancement", "e.g. Box · launch offer")}
            />
            <div className={grille}>
              {champ("prix", t("Prix de vente TTC", "Price incl. VAT"))}
              {champ("tva", t("TVA", "VAT"), "%")}
              {champ("portFacture", t("Port facturé TTC", "Shipping charged incl. VAT"))}
              {champ("remise", t("Remise hors port", "Discount excluding shipping"), "%")}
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
              <span>{t("Marge après pub", "After ads")}</span>
              <strong className={r.marge < 0 ? "text-bad" : ""}>{valide ? eur(r.marge) : "—"}</strong>
            </div>
          </section>
          <section className={cadre}>
            <div>
              <h2 className="text-xl font-semibold">{t("Coûts par commande", "Costs per order")}</h2>
              <p className="mt-1 text-xs text-muted">
                {t(
                  "Retire uniquement la TVA récupérable. Compte les retours moyens et la main-d’œuvre dans les autres coûts.",
                  "Exclude recoverable VAT. Include average returns and labour in other costs.",
                )}
              </p>
            </div>
            <div className={grille}>
              {champ("achat", t("Achat ou production", "Purchase or production"))}
              {champ("port", t("Livraison payée", "Shipping paid"))}
              {champ("emballage", t("Emballage", "Packaging"))}
              {champ("autres", t("Autres coûts", "Other costs"))}
              {champ("fraisFixes", t("Frais fixes de paiement", "Fixed payment fee"))}
              {champ("commission", t("Commission sur le TTC", "Fee on gross sales"), "%")}
              {champ("taxes", t("Autres taxes sur le HT", "Other taxes on net sales"), "%")}
              {champ("publicite", t("Publicité par vente", "Ad spend per sale"))}
            </div>
          </section>
          <section className={cadre}>
            <h2 className="text-xl font-semibold">{t("Objectif mensuel", "Monthly target")}</h2>
            <div className={grille}>
              {champ("charges", t("Charges fixes", "Fixed overhead"))}
              {champ("ventes", t("Ventes prévues", "Expected sales"), "")}
              {champ("objectif", t("Bénéfice visé", "Target profit"))}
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
            <p className="text-xs text-muted">
              {t(
                "Tes simulations sont privées. Le prix du catalogue reste inchangé.",
                "Your simulations are private. Catalogue prices remain unchanged.",
              )}
            </p>
          </section>
        </form>
        <div className="grid min-w-0 gap-4 xl:sticky xl:top-4">
          <div className="rounded-3xl bg-ink p-5 text-paper">
            <p className="text-sm opacity-80">{t("Résultat mensuel estimé", "Estimated monthly result")}</p>
            <strong className="mt-2 block text-3xl tracking-tight tabular-nums">{valide ? eur(r.apresCharges) : "—"}</strong>
            <p className="mt-2 text-sm opacity-80">
              {!valide
                ? t("Saisis un prix et un volume de ventes.", "Enter a price and a sales volume.")
                : r.apresCharges >= p.objectif
                  ? t("Objectif atteint dans cette simulation.", "This scenario meets your goal.")
                  : eur(p.objectif - r.apresCharges) + t(" sous ton objectif.", " below your goal.")}
            </p>
          </div>
          {valide && (
            <>
              <div className="grid min-w-0 grid-cols-2 gap-2">
                <Indicateur nom={t("Marge après pub", "After ads")} bad={r.marge < 0}>
                  {eur(r.marge)}
                </Indicateur>
                <Indicateur nom={t("Coût de revient complet", "Full unit cost")}>{eur(r.revient)}</Indicateur>
                <Indicateur nom={t("Pub max. avant charges fixes", "Max ads before overhead")} bad={r.cacMax < 0}>
                  {cac(r.cacMax)}
                </Indicateur>
                <Indicateur nom={t("Pub max. pour l’objectif", "Max ads for target")} bad={r.cacCible < 0}>
                  {cac(r.cacCible)}
                </Indicateur>
              </div>
              <section className={cadre}>
                <h3 className="font-semibold">{t("Tes seuils", "Your thresholds")}</h3>
                <LigneInfo nom={t("Prix TTC sans perte avant charges fixes", "Break-even price before overhead")}>
                  {montant(r.seuil)}
                </LigneInfo>
                <LigneInfo nom={t("Prix TTC conseillé pour l’objectif", "Target price incl. VAT")} fort>
                  {montant(r.conseille)}
                </LigneInfo>
                <LigneInfo nom={t("Remise max. pour l’objectif", "Max discount for your goal")}>
                  {r.promotion === null ? t("Aucune", "None") : pct(r.promotion / 100)}
                </LigneInfo>
                <LigneInfo nom={t("Ventes pour couvrir les charges", "Sales to break even")}>{r.pointMort ?? "—"}</LigneInfo>
                <LigneInfo nom={t("Ventes pour atteindre l’objectif", "Sales to reach target")}>
                  {r.ventesCible ?? "—"}
                </LigneInfo>
                <p className="text-xs leading-relaxed text-muted">
                  {t(
                    "Prix après remise, hors port. La remise maximale part du prix initial. Les plafonds pub remplacent le coût publicitaire saisi. Un tiret indique un objectif hors plage ou inaccessible.",
                    "Prices after discounts, excluding shipping. Maximum discount uses the original price. Ad limits replace the entered ad cost. A dash means out of range or unreachable.",
                  )}
                </p>
              </section>
              <section className={cadre}>
                <h3 className="font-semibold">{t("Détail d’une commande", "Order breakdown")}</h3>
                <LigneInfo nom={t("Payé TTC, port compris", "Gross incl. shipping")}>{eur(r.ttc)}</LigneInfo>
                <LigneInfo nom={t("TVA collectée", "VAT collected")}>{eur(r.tva)}</LigneInfo>
                <LigneInfo nom={t("Chiffre d’affaires HT", "Net sales")}>{eur(r.ht)}</LigneInfo>
                <LigneInfo nom={t("Coûts hors publicité", "Costs excluding ads")}>{eur(r.cout)}</LigneInfo>
                <LigneInfo nom={t("Marge avant publicité", "Before ads")}>{eur(r.avantPub)}</LigneInfo>
                <LigneInfo nom={t("Marge après publicité sur le HT", "After ads / net sales")}>
                  {r.tauxMarge === null ? "—" : pct(Math.round(r.tauxMarge * 1000) / 10)}
                </LigneInfo>
                <p className="text-xs leading-relaxed text-muted">
                  {t(
                    "Estimation avant impôt sur le bénéfice, selon tes coûts et un taux de TVA commun au produit et au port. Le coût complet inclut la publicité et la part des charges fixes.",
                    "Estimate before profit tax, with one VAT rate for goods and shipping. Full cost includes ads and allocated overhead.",
                  )}
                </p>
              </section>
            </>
          )}
          <p className="text-sm text-muted">
            {t(
              "Demande à SINA « Quelle est ma marge ? » pour retrouver la dernière simulation enregistrée.",
              "Ask SINA “What is my margin?” for your last saved scenario.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
