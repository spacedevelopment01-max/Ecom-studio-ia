"use client";
/**
 * L'OBJECTIF DU MOIS (engagement 15), à côté de « Ta journée » : où il en est, si son rythme suffit, et le plan du mois avec le geste
 * de chaque action. Tout est compté par le serveur dans ses vraies données (`suivi/objectif.ts`) ; ici, on ne calcule rien : on montre,
 * et on enregistre le nombre qu'il écrit. La même lune se remplit dans sa constellation (`ciel/lune.ts`) : un appui là-haut mène ici.
 */
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, MessageCircle, Minus } from "lucide-react";
import { api, Button, cx, inputCls } from "../ui";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useLang, useT } from "../i18n";
import type { ObjectifFixe, ObjectifVue } from "@/lib/suivi/objectif";
import { nombreEcrit, valeurEcrite } from "@/lib/nombre-ecrit";
import { insecables } from "@/lib/typographie";

const geste = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50";
const lien = "min-h-9 text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-50";

/** La part éclairée du disque est exactement l'avancement ; atteinte, la lune est pleine et brille. */
export function Lune({ part, className }: { part: number; className?: string }) {
  const g = useId().replace(/:/g, ""), f = Math.min(1, Math.max(0, part)), k = 1 - 2 * f;
  return (
    <svg viewBox="0 0 48 48" className={cx("text-ink", f >= 1 && "[filter:drop-shadow(0_0_6px_rgba(233,184,92,.75))]", className)} aria-hidden>
      <defs>
        <radialGradient id={`${g}a`} cx="62%" cy="36%" r="70%"><stop offset="0" stopColor="#FFF1C9" /><stop offset=".55" stopColor="#F3CF86" /><stop offset="1" stopColor="#DFA54B" /></radialGradient>
        <clipPath id={`${g}b`}><circle cx="24" cy="24" r="20" /></clipPath>
      </defs>
      <circle cx="24" cy="24" r="20" fill="currentColor" opacity=".13" />
      {f > 0 && <path d={f >= 1 ? "M24 4a20 20 0 1 1 0 40a20 20 0 1 1 0-40Z" : `M24 4A20 20 0 0 1 24 44A${(Math.abs(k) * 20).toFixed(2)} 20 0 0 ${k > 0 ? 0 : 1} 24 4Z`} fill={`url(#${g}a)`} />}
      <g clipPath={`url(#${g}b)`} fill="#7A5A22" opacity=".16"><circle cx="31" cy="17" r="4.6" /><circle cx="36.5" cy="27" r="2.6" /><circle cx="27" cy="32.5" r="3.4" /><circle cx="17" cy="14" r="2.4" /><circle cx="14" cy="28" r="4" /></g>
    </svg>
  );
}

function Gestes({ projectId, demande, onglet }: { projectId: string; demande: string; onglet: string | null }) {
  const t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  return (
    <span className="flex flex-wrap gap-2">
      {agentUi && <button type="button" className={geste} onClick={() => offer({ projectId, text: demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
      {onglet && <Link href={`/studio/${projectId}/${onglet}`} className={geste}>{t("Ouvrir", "Open")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
    </span>
  );
}

function LePlan({ f, projectId }: { f: ObjectifFixe; projectId: string }) {
  const t = useT(), comptent = f.plan.filter((a) => a.etat !== "passe"), faites = comptent.filter((a) => a.etat === "fait").length;
  if (!f.plan.length) return null;
  return (
    <div className="mt-4 border-t border-line pt-3" data-plan-du-mois>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h3 className="text-sm font-medium">{t("Le plan du mois", "The plan for the month")}</h3>{comptent.length > 0 && <span className="text-xs text-muted">{t(`${faites} action(s) faite(s) sur ${comptent.length}`, `${faites} of ${comptent.length} done`)}</span>}</div>
      <ul className="mt-1 divide-y divide-line">
        {f.plan.map((a) => (
          <li key={a.cle} className="flex gap-3 py-2.5 text-sm" data-action={a.cle} data-etat={a.etat}>
            <span className={cx("mt-px grid size-5 shrink-0 place-items-center rounded-full border", a.etat === "fait" ? "border-ok bg-ok text-card" : "border-muted/50 text-muted")} aria-hidden>{a.etat === "fait" ? <Check className="size-3" strokeWidth={3.2} /> : a.etat === "passe" ? <Minus className="size-3" /> : null}</span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
              {a.etat === "a_faire"
                ? <><span className="min-w-0 flex-1 basis-56">{insecables(a.texte)}{a.suivi && <span className="mt-0.5 block text-xs text-muted">{insecables(a.suivi)}</span>}</span><Gestes projectId={projectId} demande={a.demande} onglet={a.onglet} /></>
                : <span className="text-muted first-letter:uppercase">{insecables(a.court)}<span className="sr-only">{a.etat === "fait" ? t(" : fait", ": done") : ""}</span>{a.etat === "passe" && t(" : ce n'est plus d'actualité", ": no longer relevant")}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Les buts qu'on ne sait pas encore compter : la raison, et le geste qui la lève. */
function PasEncore({ o, projectId, ouvert }: { o: ObjectifVue; projectId: string; ouvert?: boolean }) {
  const t = useT(), l = o.buts.filter((b) => b.empeche);
  if (!l.length) return null;
  const liste = (
    <ul className="mt-1 divide-y divide-line">
      {l.map((b) => (
        <li key={b.but} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm" data-pas-encore={b.but}>
          <span className="min-w-0 flex-1 basis-56"><b className="font-medium">{b.nom}</b><span className="block text-xs text-muted first-letter:uppercase">{insecables(b.empeche ?? "")}</span></span>
          {b.ou && <Link href={`/studio/${projectId}/${b.ou.onglet}`} className={geste}>{b.ou.libelle}<ArrowRight className="size-3.5" aria-hidden /></Link>}
        </li>
      ))}
    </ul>
  );
  return ouvert ? liste : <details className="mt-3 text-sm"><summary className="w-fit cursor-pointer py-1.5 text-xs text-muted">{t("Ce que je ne peux pas encore compter", "What I can't count yet")}</summary>{liste}</details>;
}

/** Il choisit ce qu'il vise, puis son nombre : celui que SINA propose est déjà écrit, il écrit le sien s'il veut. */
function Choisir({ o, projectId, fini }: { o: ObjectifVue; projectId: string; /** Refermer, quand il l'a ouvert lui-même : un objectif à changer, ou finalement voulu ce mois-ci. */ fini?: () => void }) {
  const t = useT(), { lang } = useLang(), router = useRouter(), champ = useId(), possibles = o.buts.filter((b) => !b.empeche);
  const [but, setBut] = useState(o.fixe?.but ?? possibles[0]?.but), [ecrits, setEcrits] = useState<Record<string, string>>({}), [erreur, setErreur] = useState(""), [envoi, setEnvoi] = useState(false), [arret, setArret] = useState(false), [suite, relire] = useTransition();
  const b = possibles.find((x) => x.but === but) ?? possibles[0];
  if (!b) return null;
  const argent = b.but === "argent", propose = o.fixe?.but === b.but && o.fixe.rythme !== "atteint" ? o.fixe.cible : b.propose, nombre = ecrits[b.but] ?? (propose == null ? "" : argent ? (propose % 100 ? (propose / 100).toFixed(2) : String(propose / 100)).replace(".", lang === "en" ? "." : ",") : String(propose)), occupe = envoi || suite;
  const envoyer = async (corps: Record<string, unknown>) => {
    setErreur(""); setEnvoi(true);
    // La carte se referme avec les nouveaux chiffres, pas avant : jamais l'ancien objectif un instant de trop.
    try { await api(`/api/projects/${projectId}/objectif`, { body: corps }); relire(() => { router.refresh(); fini?.(); }); }
    catch (e) { setErreur((e as Error).message); }
    setEnvoi(false);
  };
  const fixer = () => {
    const ecrit = nombreEcrit(nombre, argent ? 2 : 0), n = ecrit === null ? 0 : valeurEcrite(ecrit);
    if (n <= 0) return setErreur(argent ? t("Écris un montant plus grand que zéro.", "Enter an amount greater than zero.") : t("Écris un nombre entier, plus grand que zéro.", "Enter a whole number greater than zero."));
    void envoyer({ action: "fixer", but: b.but, cible: argent ? Math.round(n * 100) : n });
  };
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); fixer(); }} data-choisir-objectif>
      {possibles.length > 1 && (
        <fieldset>
          <legend className="text-xs text-muted">{t("Ce que tu vises", "What you're aiming for")}</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {possibles.map((x) => (
              <label key={x.but} className={cx("inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal", x.but === b.but ? "border-ink bg-ink font-medium text-paper" : "border-line hover:border-ink")}>
                <input type="radio" name={champ} value={x.but} checked={x.but === b.but} onChange={() => { setBut(x.but); setErreur(""); }} className="sr-only" />{x.nom}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-3">
        <div className="min-w-0">
          <label htmlFor={`${champ}n`} className="block text-xs text-muted">{t(`Combien, d'ici le ${o.fin}`, `${argent ? "How much" : "How many"}, by ${o.fin}`)}</label>
          <span className="mt-1.5 flex items-center gap-2 text-sm">
            <input id={`${champ}n`} inputMode={argent ? "decimal" : "numeric"} autoComplete="off" value={nombre} onChange={(e) => { setEcrits({ ...ecrits, [b.but]: e.target.value }); setErreur(""); }} aria-invalid={!!erreur} aria-describedby={`${champ}p`} className={cx(inputCls, "!w-28 text-center font-display text-lg font-semibold tabular-nums")} />
            {b.unite}
          </span>
        </div>
        <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
          <Button type="submit" loading={occupe} disabled={occupe}>{o.fixe ? t("Enregistrer", "Save") : t("Fixer cet objectif", "Set this goal")}</Button>
          {fini ? <button type="button" className={lien} onClick={fini} disabled={occupe}>{t("Annuler", "Cancel")}</button> : o.etat === "propose" && <button type="button" className={lien} onClick={() => void envoyer({ action: "arreter" })} disabled={occupe}>{t("Pas ce mois-ci", "Not this month")}</button>}
        </div>
      </div>
      <p id={`${champ}p`} className="mt-2 text-xs text-muted">{insecables(b.pourquoi)} {t(`Je compte ${b.aide}.`, `I count ${b.aide}.`)}</p>
      {erreur && <p role="alert" className="mt-2 text-sm text-bad">{erreur}</p>}
      {o.fixe && (arret
        ? <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">{t("Arrêter cet objectif pour ce mois-ci ?", "Stop this goal for this month?")}<button type="button" className={geste} onClick={() => void envoyer({ action: "arreter" })} disabled={occupe}>{t("Oui, l'arrêter", "Yes, stop it")}</button><button type="button" className={lien} onClick={() => setArret(false)}>{t("Non, je le garde", "No, keep it")}</button></p>
        : <button type="button" className={cx(lien, "mt-2")} onClick={() => setArret(true)}>{t("Arrêter cet objectif", "Stop this goal")}</button>)}
    </form>
  );
}

function LesMoisDAvant({ o }: { o: ObjectifVue }) {
  const t = useT();
  if (!o.avant.length) return null;
  return (
    <details className="mt-2 text-sm" data-mois-d-avant>
      <summary className="w-fit cursor-pointer py-1.5 text-xs text-muted">{t("Les mois d'avant", "Previous months")}</summary>
      <ul className="mt-1 space-y-1.5">
        {o.avant.map((m) => <li key={m.month} className="flex items-center gap-2.5"><Lune part={m.part} className="size-5 shrink-0" /><span className="min-w-0"><span className="first-letter:uppercase">{m.mois}</span><span className="text-muted"> · {insecables(m.texte)}</span><span className="sr-only">{m.atteint ? t(" Atteint.", " Reached.") : t(" Pas atteint.", " Not reached.")}</span></span></li>)}
      </ul>
    </details>
  );
}

export function ObjectifDuMois({ o, projectId }: { o: ObjectifVue; projectId: string }) {
  const t = useT(), [ouvert, setOuvert] = useState(false), f = o.fixe;
  return (
    <section id="objectif-du-mois" tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-line bg-card px-4 py-4 outline-none focus:border-signal sm:px-5" data-objectif={o.etat} data-rythme={f?.rythme}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-lg font-semibold">{t("Ton objectif du mois", "Your goal this month")}<span className="ml-2 text-sm font-normal tracking-normal text-muted">{o.mois}</span></h2>
        {f && !ouvert && <button type="button" className={cx(lien, "-my-2")} onClick={() => setOuvert(true)}>{f.rythme === "atteint" ? t("Viser plus haut", "Aim higher") : t("Changer", "Change")}</button>}
      </div>

      {f && !ouvert && <>
        <div className="mt-3 flex items-center gap-4">
          <Lune part={f.part} className="size-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2"><b className="font-display text-3xl font-semibold leading-none tabular-nums">{f.grand}</b><span className="text-sm">{insecables(f.petit)}</span></p>
            <p className="mt-1 text-sm text-muted">{f.jours ? t(`Il reste ${f.jours} jour(s).`, `${f.jours} day(s) left.`) : t("C'est le dernier jour.", "It's the last day.")}</p>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={t("Où tu en es", "Where you are")} aria-valuenow={Math.round(f.part * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={f.phrase}>
          <div className={cx("h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none", f.rythme === "atteint" ? "bg-ok" : "bg-signal")} style={{ width: `${f.fait ? Math.max(2, f.part * 100) : 0}%` }} />
        </div>
        <p className={cx("mt-2.5 text-sm font-medium", f.rythme === "insuffisant" ? "text-warn" : f.rythme === "debut" ? "" : "text-ok")}>{insecables(f.suite)}</p>
        <p className="mt-0.5 text-xs text-muted first-letter:uppercase">{insecables(f.pasRelu ?? `${f.source}.`)}</p>
        <LePlan f={f} projectId={projectId} />
      </>}

      {o.etat === "propose" && <p className="mt-1.5 text-sm">{t("Choisis un but simple. Je le compte chaque jour dans tes vraies données, et je te fais le plan pour l'atteindre.", "Choose a simple goal. I count it every day from your real data, and I make you a plan to reach it.")}</p>}
      {o.etat === "impossible" && <><p className="mt-1.5 text-sm">{t("Je n'en propose pas encore : rien ne se compte pour l'instant. Voilà ce qui le permettrait.", "I'm not suggesting one yet: nothing can be counted for now. Here's what would make it possible.")}</p><PasEncore o={o} projectId={projectId} ouvert /></>}
      {o.etat === "sans" && !ouvert && <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">{t("Pas d'objectif ce mois-ci : je t'en reparle le mois prochain.", "No goal this month: I'll bring it up again next month.")}{o.buts.some((b) => !b.empeche) && <button type="button" className={geste} onClick={() => setOuvert(true)}>{t("En choisir un quand même", "Set one anyway")}</button>}</p>}

      {(o.etat === "propose" || ouvert) && <><Choisir o={o} projectId={projectId} fini={ouvert ? () => setOuvert(false) : undefined} /><PasEncore o={o} projectId={projectId} /></>}
      <LesMoisDAvant o={o} />
    </section>
  );
}
