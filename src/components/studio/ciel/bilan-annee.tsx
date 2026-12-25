"use client";
/**
 * LE BILAN DE L'ANNÉE, avec l'anneau d'anniversaire (référence, partie 15) : une fenêtre à lire, et une feuille à imprimer. Les
 * chiffres viennent du serveur, chacun avec sa source ; celui qui ne se lit pas est écrit « non disponible », avec sa raison. Le ciel
 * du haut est dessiné par le navigateur (partage.ts), avec un anneau par année ; une lune par mois montre ses objectifs.
 */
import "./bilan-annee.css";
import { useEffect, useMemo, useState } from "react";
import { Printer, RotateCcw } from "lucide-react";
import { useLang, useT } from "../../i18n";
import { Button, cx, Modal, Portail, useApi } from "../../ui";
import { Lune } from "../objectif-du-mois";
import type { BilanAnnee } from "@/lib/suivi/bilan-annee";
import { bandeauAnniversaire, type Dessin } from "./partage";

const lettre = (month: string, lang: "fr" | "en", long: boolean) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { month: long ? "long" : "narrow", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));

/** La même feuille sert à l'écran et sur le papier. */
export function Feuille({ b, nom, image }: { b: BilanAnnee; nom: string; image: string }) {
  const t = useT(), { lang } = useLang(), lus = b.lignes.filter((l) => l.texte !== null), pas = b.lignes.filter((l) => l.texte === null), avecLunes = b.mois.some((m) => m.part !== null);
  return (
    <div className="@container" data-bilan>
      <div className="relative flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl bg-[#060B1E] p-5 text-white @2xl:min-h-72 @2xl:p-8">
        {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover object-right" />}
        <span className="absolute inset-y-0 left-0 w-3/4 bg-gradient-to-r from-[#060B1E] via-[#060B1E]/75 to-transparent @2xl:w-1/2 @2xl:via-[#060B1E]/45" aria-hidden />
        <div className="relative max-w-[62%] [text-shadow:0_0_18px_rgba(5,8,24,.95)]">
          <p className="font-serif text-4xl italic leading-[1.05] @2xl:text-6xl">{b.annee > 1 ? t(`${b.annee} ans ensemble`, `${b.annee} years together`) : t("Un an ensemble", "One year together")}</p>
          <p className="mt-2 text-base font-medium [overflow-wrap:anywhere] @2xl:text-lg">{nom}</p>
          <p className="mt-0.5 text-xs text-[#C9D3FF] @2xl:text-sm">{t(`Du ${b.du} au ${b.au}`, `From ${b.du} to ${b.au}`)}</p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-5 @2xl:grid-cols-3 @2xl:gap-x-8">
        {lus.map((l) => (
          <div key={l.cle} className="flex min-w-0 flex-col border-t border-line pt-3" data-chiffre={l.cle}>
            <dt className="order-2 mt-1.5 text-sm font-medium first-letter:uppercase">{l.libelle}</dt>
            <dd className="order-1 font-display text-[1.7rem] font-semibold leading-none tabular-nums [overflow-wrap:anywhere] @2xl:text-4xl">{l.texte}</dd>
            <dd className="order-3 mt-0.5 text-xs text-muted first-letter:uppercase">{l.source}</dd>
          </div>
        ))}
      </dl>

      {avecLunes && (
        <div className="mt-7 border-t border-line pt-4" data-lunes>
          <h3 className="text-sm font-medium">{t("Tes objectifs, mois après mois", "Your goals, month after month")}</h3>
          <ol className="mt-3 flex justify-between gap-1">
            {b.mois.map((m) => (
              <li key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-xs text-muted">
                {m.part === null ? <span className="aspect-square w-full max-w-9 rounded-full border border-dashed border-muted/50" aria-hidden /> : <Lune part={m.atteint ? 1 : Math.min(m.part, 0.97)} className="w-full max-w-9" />}
                <span aria-hidden>{lettre(m.month, lang, false)}</span>
                <span className="sr-only">{lettre(m.month, lang, true)}&nbsp;: {m.part === null ? t("pas d'objectif", "no goal") : m.atteint ? t("objectif atteint", "goal reached") : t(`${Math.round(m.part * 100)} % de l'objectif`, `${Math.round(m.part * 100)}% of the goal`)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2.5 text-xs text-muted">{t("Une lune pleine : objectif atteint. Un cercle vide : pas d'objectif ce mois-là.", "A full moon: goal reached. An empty circle: no goal that month.")}</p>
        </div>
      )}

      {pas.length > 0 && (
        <div className="mt-6 border-t border-line pt-4" data-non-disponibles>
          <h3 className="text-sm font-medium">{t("Ce que je n'ai pas pu compter", "What I couldn't count")}</h3>
          <ul className="mt-1.5 space-y-1 text-sm">{pas.map((l) => <li key={l.cle}><span className="inline-block first-letter:uppercase">{l.libelle}</span>{t(" : non disponible", ": not available")} <span className="text-muted">({l.raison})</span></li>)}</ul>
        </div>
      )}
      <p className="mt-6 text-xs text-muted">{t(`Compté le ${b.faitLe}, dans tes données. Aucun chiffre n'est estimé.`, `Counted on ${b.faitLe}, from your data. No figure is estimated.`)}</p>
    </div>
  );
}

export function BilanDeLAnnee({ projectId, dessin, annees, fermer }: { projectId: string; dessin: Dessin; annees: number; fermer: () => void }) {
  const t = useT(), [annee, setAnnee] = useState(annees);
  const { data, error, loading, reload } = useApi<{ bilan: BilanAnnee | null }>(`/api/projects/${projectId}/bilan-annee?annee=${annee}`);
  const [image, setImage] = useState("");
  // Le ciel de l'année, avec ses anneaux : une image, pour qu'elle s'imprime comme le reste.
  useEffect(() => { try { setImage(bandeauAnniversaire(dessin, annee).toDataURL("image/jpeg", 0.9)); } catch { setImage(""); } }, [dessin, annee]);
  const b = data?.bilan?.annee === annee ? data.bilan : null, feuille = useMemo(() => b && <Feuille b={b} nom={dessin.nom} image={image} />, [b, dessin.nom, image]);
  const imprimer = () => {
    const h = document.documentElement, fini = () => { delete h.dataset.impression; window.removeEventListener("afterprint", fini); };
    h.dataset.impression = ""; window.addEventListener("afterprint", fini); window.print();
  };
  return (
    <>
      <Modal open onClose={fermer} title={t("Ton bilan de l'année", "Your year in review")} wide>
        {annees > 1 && <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("Choisir l'année", "Choose the year")}>{Array.from({ length: annees }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-pressed={n === annee} onClick={() => setAnnee(n)} className={cx("min-h-10 rounded-full border px-4 text-sm", n === annee ? "border-ink bg-ink font-medium text-paper" : "border-line hover:border-ink")}>{t(`Année ${n}`, `Year ${n}`)}</button>)}</div>}
        {feuille ?? (error
          ? <p role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-bad-soft p-4 text-sm text-bad"><span className="min-w-0 flex-1">{error}</span><Button variant="secondary" onClick={() => void reload()} icon={<RotateCcw className="size-4" aria-hidden />}>{t("Réessayer", "Try again")}</Button></p>
          : loading ? <div role="status" aria-label={t("Je compte ton année…", "Counting your year…")} className="space-y-5"><div className="grid h-56 place-items-center rounded-2xl bg-[#060B1E] text-sm text-[#C9D3FF]">{t("Je compte ton année…", "Counting your year…")}</div><div className="grid grid-cols-2 gap-5 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-paper-2 motion-reduce:animate-none" />)}</div></div>
          : <p className="text-sm text-muted">{t("Cette année n'est pas encore finie.", "This year isn't over yet.")}</p>)}
        {b && <div className="mt-5 flex flex-wrap gap-2"><Button onClick={imprimer} icon={<Printer className="size-4" aria-hidden />}>{t("Imprimer, ou garder en PDF", "Print, or keep as a PDF")}</Button><Button variant="secondary" onClick={fermer}>{t("Fermer", "Close")}</Button></div>}
      </Modal>
      {feuille && <Portail><div className="bilan-papier" aria-hidden="true">{feuille}</div></Portail>}
    </>
  );
}
