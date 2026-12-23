"use client";
/**
 * UN DEVIS OU UNE FACTURE PRÉPARÉS PAR SINA (22 décembre 2026) : ce qu'elle a écrit, le total, ce qui manque encore, et le chemin
 * pour le relire et l'émettre soi-même dans Gestion. L'état est celui du moment : émis, payé ou supprimé depuis, la carte le dit.
 */
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import type { DocumentVu } from "@/lib/gestion/brouillon";
import { euros } from "@/lib/gestion/marges";
import { useLang, useT } from "../i18n";

export function DocumentPretCarte({ projectId, d }: { projectId: string; d: DocumentVu }) {
  const t = useT(), { lang } = useLang(), eur = (n: number) => euros(n, lang), devis = d.type === "devis", brouillon = !d.numero;
  const nom = devis ? t("Devis", "Quote") : t("Facture", "Invoice"), jour = d.echeance.split("-").reverse().join("/");
  return (
    <section className="mt-2 overflow-hidden rounded-2xl border border-line bg-card text-sm" data-document-pret={d.id} data-statut={d.statut} aria-label={`${nom} · ${d.client}`}>
      <header className="flex items-start gap-3 border-b border-line px-4 py-3">
        <FileText className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium [overflow-wrap:anywhere]">{t(`${nom} pour ${d.client}`, `${nom} for ${d.client}`)} <span className="whitespace-nowrap font-normal text-muted">· {brouillon ? t("brouillon", "draft") : `${d.numero}, ${d.etat}`}</span></p>
          <p className="text-muted [overflow-wrap:anywhere]">{d.objet}</p>
        </div>
      </header>
      <ul className="divide-y divide-line px-4">
        {d.lignes.slice(0, 8).map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4 py-2.5">
            <span className="min-w-0 [overflow-wrap:anywhere]">{l.libelle} <span className="text-muted">· {l.quantite}</span></span>
            <span className={`shrink-0 tabular-nums ${l.prixManquant ? "text-warn" : ""}`}>{l.prixManquant ? t("prix à donner", "price needed") : l.offert ? t("offert", "free") : eur(l.montant)}</span>
          </li>
        ))}
        {d.lignes.length > 8 && <li className="py-2.5 text-muted">{t(`Et ${d.lignes.length - 8} autres lignes`, `And ${d.lignes.length - 8} more lines`)}</li>}
      </ul>
      <dl className="grid gap-1 border-t border-line px-4 py-3">
        {!d.sansTva && <>
          <div className="flex justify-between gap-4 text-muted"><dt>{t("Total hors taxes", "Subtotal")}</dt><dd className="tabular-nums">{eur(d.horsTaxe)}</dd></div>
          <div className="flex justify-between gap-4 text-muted"><dt>{t("TVA", "VAT")}</dt><dd className="tabular-nums">{eur(d.tva)}</dd></div>
        </>}
        <div className="flex justify-between gap-4 text-base font-semibold"><dt>{d.sansTva ? t("Total à payer", "Total payable") : t("Total toutes taxes comprises", "Total incl. VAT")}</dt><dd className="tabular-nums">{eur(d.total)}</dd></div>
        <p className="text-xs text-muted">{devis ? t(`Valable jusqu'au ${jour}`, `Valid until ${jour}`) : t(`À payer avant le ${jour}`, `Due by ${jour}`)}</p>
      </dl>
      {brouillon && d.manque.length > 0 && <p className="border-t border-line bg-paper-2 px-4 py-2.5 text-xs text-ink-2" data-document-manque>{t("Avant de l'émettre : ", "Before issuing it: ")}{d.manque.join(" ")}</p>}
      <footer className="border-t border-line px-4 py-3">
        <Link href={`/studio/${projectId}/gestion?vue=documents&document=${d.id}`} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-ink px-4 font-medium text-paper transition hover:opacity-90" data-document-ouvrir>
          {brouillon ? t("Relire et émettre", "Review and issue") : t("Ouvrir dans Gestion", "Open in Business")}<ArrowRight className="size-4" aria-hidden />
        </Link>
      </footer>
    </section>
  );
}
