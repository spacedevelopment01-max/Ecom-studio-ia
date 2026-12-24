"use client";
import { useMemo, useState } from "react";
import { Download, Eye, FileCheck2, Plus } from "lucide-react";
import { Badge, Button, Input, Select } from "../../ui";
import { useT } from "../../i18n";
import { aRelancer, bilan, suivi, type Brouillon, type Fiche, type DocumentCommercial } from "@/lib/gestion/modele";
import { Avis, Indicateur, cadre, classe, grille, useEuros, type Props } from "./champs";
import Edition, { documentLaisse, preparer } from "./edition";
import Details, { attente, date, useLibelles, type Panneau } from "./details";
import { ReceptionElectronique } from "./entreprise";
import { contient } from "@/lib/recherche";

const TONS: Record<string, "ok" | "bad" | "warn" | "neutral" | "info"> = {
  retard: "bad",
  paye: "ok",
  accepte: "ok",
  partiel: "warn",
  attente: "warn",
  rembourser: "warn",
  ouvert: "info",
};
export default function Documents(
  props: Props & {
    url: string;
    voir: (x: string) => void;
    selection: string;
    ouvrir: (id: string) => void;
    edition: Fiche<Brouillon> | null;
    modifier: (f: Fiche<Brouillon> | null) => void;
  },
) {
  const { g, url, voir, selection, ouvrir, edition, modifier } = props;
  const t = useT(),
    n = useLibelles(),
    eur = useEuros();
  const [filtre, filtrer] = useState(""),
    [q, chercher] = useState(""),
    [combien, plus] = useState(30);
  const [ouvert, garder] = useState<{ cle: string; panneau: Panneau }>({ cle: "", panneau: "" });
  const b = useMemo(() => bilan(g.documents, g.jour), [g]);
  const relances = useMemo(() => g.documents.filter((x) => aRelancer(x.valeur, g.jour)), [g]);
  function aller(id: string, panneau: Panneau = "") {
    if (panneau) garder({ cle: id, panneau });
    ouvrir(id);
    requestAnimationFrame(() => document.getElementById("detail-commercial")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
  const liste = g.documents.filter(({ valeur: d }) => {
    const s = suivi(d, g.jour);
    return (
      (!filtre ||
        filtre === d.type ||
        filtre === s.statut ||
        (filtre === "relancer" && aRelancer(d, g.jour)) ||
        (filtre === "partiel" && s.reste > 0 && s.regle > 0) ||
        (filtre === "solde" && s.reste > 0)) &&
      contient([d.numero, d.client.nom, d.objet, d.source], q)
    );
  });
  const f = g.documents.find((x) => x.id === selection);
  if (edition)
    return (
      <Edition
        {...props}
        key={edition.id}
        fiche={edition}
        fin={(cle) => {
          modifier(null);
          if (cle) {
            ouvrir(cle);
            filtrer("");
            chercher("");
          }
        }}
      />
    );
  const e = g.entreprise.valeur,
    etapes = [
      { fait: !!e.nom && !!e.adresse && !!e.siret && e.factureTva !== null && !!e.conditions && !!e.forme, nom: t("Compléter mon entreprise", "Complete my business"), va: "entreprise" },
      { fait: g.clients.length > 0, nom: t("Ajouter un premier client", "Add a first customer"), va: "clients" },
    ],
    pret = !!e.nom && g.clients.length > 0,
    annees = [...new Set(g.documents.filter((x) => x.valeur.numero && x.valeur.type !== "devis").map((x) => x.valeur.date.slice(0, 4)))].sort().reverse();
  // Celui qu'il avait commencé sans l'enregistrer l'attend : « Nouveau » le rouvre au lieu de le perdre.
  const nouveau = (type: Brouillon["type"]) => {
    const l = documentLaisse(g);
    modifier(l && !l.version && l.valeur.type === type ? l : preparer(g, type));
  };
  return (
    <div className="grid min-w-0 gap-4">
      {!e.plateforme && (
        <div className="grid gap-2 rounded-2xl border border-line bg-paper-2 p-4">
          <ReceptionElectronique />
          <div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                voir("entreprise");
                // Sous les yeux : la case où l'écrire est tout en bas de la fiche.
                requestAnimationFrame(() => {
                  const la = document.getElementById("facture-electronique");
                  la?.scrollIntoView({ block: "center" });
                  la?.querySelector("input")?.focus({ preventScroll: true });
                });
              }}
            >
              {t("J’ai choisi ma plateforme", "I have chosen my platform")}
            </Button>
          </div>
        </div>
      )}
      <div className="grid min-w-0 grid-cols-2 gap-2 @xl:grid-cols-4">
        <Indicateur nom={t("Encaissé", "Received")}>{eur(b.encaisse)}</Indicateur>
        <Indicateur nom={t("À encaisser", "Outstanding")}>{eur(b.reste)}</Indicateur>
        <Indicateur nom={t("Dont en retard", "Of which overdue")} bad={b.retard > 0}>
          {eur(b.retard)}
        </Indicateur>
        {b.aRendre > 0 ? (
          <Indicateur nom={t("À rembourser", "To refund")} bad>
            {eur(b.aRendre)}
          </Indicateur>
        ) : (
          <Indicateur nom={t("Devis en attente", "Pending quotes")}>{b.devis}</Indicateur>
        )}
      </div>
      {etapes.some((x) => !x.fait) && (
        <section className={cadre}>
          <h2 className="text-lg font-semibold">{t("Avant votre premier document", "Before your first document")}</h2>
          <ol className="grid gap-2">
            {etapes.map((x, i) => (
              <li key={x.va} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-2 p-3 text-sm">
                <span className={x.fait ? "text-muted line-through" : "font-medium"}>
                  {i + 1}. {x.nom}
                </span>
                {x.fait ? (
                  <Badge tone="ok">{t("Fait", "Done")}</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => voir(x.va)}>
                    {t("Y aller", "Go")}
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!pret} icon={<Plus size={16} />} onClick={() => nouveau("devis")}>
          {t("Nouveau devis", "New quote")}
        </Button>
        <Button disabled={!pret} variant="secondary" icon={<Plus size={16} />} onClick={() => nouveau("facture")}>
          {t("Nouvelle facture", "New invoice")}
        </Button>
      </div>
      {/* Un document ouvert prend la place : la liste des relances revient quand il se referme. */}
      {!f && relances.length > 0 && (
        <section className={cadre} data-a-relancer>
          <h2 className="text-lg font-semibold">{t("C’est le moment de relancer", "Time to follow up")}</h2>
          <ul className="grid min-w-0 divide-y divide-line">
            {relances.slice(0, 4).map(({ id, valeur: d }) => (
              <li key={id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <span className="grid min-w-0 gap-0.5 text-sm">
                  <strong>
                    {d.client.nom} · {eur(suivi(d, g.jour).reste || suivi(d, g.jour).total)}
                  </strong>
                  <span className="text-muted">
                    {n[d.type]} {d.numero}. {attente(t, d, g.jour)}
                  </span>
                </span>
                <Button size="sm" variant="secondary" onClick={() => aller(id, "message")}>
                  {t("Préparer la relance", "Prepare the follow-up")}
                </Button>
              </li>
            ))}
          </ul>
          {relances.length > 4 && (
            <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => filtrer("relancer")}>
              {t(`Voir les ${relances.length} documents à relancer`, `See all ${relances.length} documents`)}
            </Button>
          )}
        </section>
      )}
      {selection && !f && <Avis>{t("Ce document n’est plus dans votre Gestion. Les autres sont ci-dessous.", "This document is no longer in your records. The others are below.")}</Avis>}
      {f && (
        <Details
          {...props}
          key={f.id}
          f={f}
          ouvrir={ouvrir}
          panneau={ouvert.cle === f.id ? ouvert.panneau : ""}
          montrer={(panneau) => garder({ cle: f.id, panneau })}
          editer={(copie) => modifier(preparer(g, f.valeur.type === "devis" ? "devis" : "facture", f, copie))}
        />
      )}
      <section className={cadre}>
        {g.documents.length > 0 && (
          <div className={grille}>
            <label className={classe}>
              {t("Rechercher", "Search")}
              <Input
                type="search"
                value={q}
                onChange={(x) => chercher(x.target.value)}
                placeholder={t("Client, objet, numéro…", "Customer, subject, number…")}
              />
            </label>
            <label className={classe}>
              {t("Afficher", "Show")}
              <Select value={filtre} onChange={(x) => filtrer(x.target.value)}>
                <option value="">{t("Tous les documents", "All documents")}</option>
                <option value="solde">{t("Ce qui reste à encaisser", "Outstanding")}</option>
                <option value="relancer">{t("À relancer maintenant", "To follow up now")}</option>
                {(
                  ["devis", "facture", "avoir", "brouillon", "retard", "partiel", "rembourser", "paye", "accepte", "refuse", "converti", "expire"] as const
                ).map((x) => (
                  <option key={x} value={x}>
                    {n[x]}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        )}
        <div className="grid min-w-0 divide-y divide-line">
          {liste.slice(0, combien).map((x) => {
            const d: DocumentCommercial = x.valeur,
              s = suivi(d, g.jour);
            return (
              <button
                key={x.id}
                type="button"
                aria-current={x.id === selection}
                className="-mx-2 flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-4 text-left hover:bg-paper-2 aria-[current=true]:bg-paper-2"
                onClick={() => aller(x.id)}
              >
                <span className="grid min-w-0 gap-1">
                  <span className="text-xs text-muted">
                    {d.nature === "acompte" ? t("Facture d’acompte", "Deposit invoice") : n[d.type]} {d.numero} · {date(d.date)}
                  </span>
                  <strong className="text-sm">
                    {d.client.nom} · {d.objet}
                  </strong>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  {aRelancer(d, g.jour) && <Badge tone="warn">{t("À relancer", "Follow up")}</Badge>}
                  <Badge tone={TONS[s.statut] ?? "neutral"}>{n[s.statut]}</Badge>
                  <strong className="text-sm tabular-nums">
                    {d.type === "avoir" ? "−" : ""}
                    {eur(s.total)}
                  </strong>
                </span>
              </button>
            );
          })}
          {!liste.length && (
            <p className="py-2 text-sm text-muted">
              {g.documents.length
                ? t("Aucun document ne correspond.", "No matching document.")
                : t(
                    "Vos devis et vos factures apparaîtront ici. Commencez par un devis : une fois accepté, il devient une facture en un geste.",
                    "Your quotes and invoices will appear here. Start with a quote: once approved, it becomes an invoice in one step.",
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
      {g.documents.some((x) => x.valeur.numero) && (
        <section className={cadre}>
          <div>
            <h2 className="text-lg font-semibold">{t("Pour votre comptable, et pour vous", "For your accountant, and for you")}</h2>
            <p className="mt-1 text-sm text-muted">
              {t(
                "La loi demande de garder vos factures 10 ans. Ces téléchargements restent ouverts même sans abonnement.",
                "The law requires keeping invoices for 10 years. These downloads stay open even without a subscription.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {annees.map((a) => (
              <Telecharger key={a} href={url + "?format=archive&annee=" + a}>
                {t("Tout " + a + ", avec les PDF", "All of " + a + ", with PDFs")}
              </Telecharger>
            ))}
            <Telecharger href={url + "?format=csv"}>{t("Journal des factures (tableur)", "Invoice ledger (spreadsheet)")}</Telecharger>
            <Telecharger href={url + "?format=registre"}>{t("Registre des encaissements", "Payment register")}</Telecharger>
          </div>
          <p className={"flex gap-2 text-xs leading-relaxed " + (g.registre.intact ? "text-muted" : "text-bad")}>
            {g.registre.intact ? <FileCheck2 size={15} className="mt-0.5 shrink-0" /> : <Eye size={15} className="mt-0.5 shrink-0" />}
            <span>
              {g.registre.intact
                ? t(
                    `Registre des encaissements : ${g.registre.nombre} écriture(s), chacune liée à la précédente. Aucune n’a été changée.`,
                    `Payment register: ${g.registre.nombre} entries, each linked to the previous one. None has been altered.`,
                  )
                : t(
                    "Le registre des encaissements ne correspond plus à ce qui a été enregistré : une écriture a été changée ou retirée. Contactez le Studio.",
                    "The payments register no longer matches what was recorded: an entry was changed or removed. Contact the Studio.",
                  )}
              {g.archives[0] && (
                <>
                  <br />
                  {t("Dernière archive, ", "Last archive, ")}
                  {g.archives[0].annee} · {t("numéro de contrôle ", "control number ")}
                  {g.archives[0].empreinte.slice(0, 16)}…
                </>
              )}
            </span>
          </p>
          {e.factureTva !== false && (
            <Avis ton="attention">
              {t(
                "Si vous facturez la TVA à des particuliers, ne notez pas vos encaissements ici : utilisez un logiciel de caisse avec attestation.",
                "If you charge VAT to private customers, don’t record payments here: use certified till software.",
              )}
            </Avis>
          )}
        </section>
      )}
    </div>
  );
}
function Telecharger({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      download
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-[13px] font-medium hover:border-ink"
    >
      <Download size={15} />
      {children}
    </a>
  );
}
