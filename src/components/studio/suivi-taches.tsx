"use client";
/**
 * Suivi des tâches du projet : ce qui tourne (avancement, annuler, tout mettre en pause) et l'historique (résultat, durée,
 * raison d'un arrêt, reprise). Le même contenu dans la fenêtre de l'en-tête (ordinateur) et la feuille « Suivi » (téléphone).
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import { api, Badge, formatDate, Progress } from "../ui";
import { useLang, useT } from "../i18n";
import { useProject, type JobView } from "./project-context";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { annulable, dureeDeTache, etatDeTache, fondreLHistorique, ouVoirLaTache, raisonDeLArret, repriseDe } from "@/lib/suivi-taches";
import { insecables } from "@/lib/typographie";

type Tache = Omit<JobView, "result">;
type Geste = { id: string; quoi: "cancel" | "retry" };
const petit = "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50";

export function SuiviTaches({ onFermer }: { onFermer?: () => void }) {
  const t = useT(), { lang } = useLang();
  const { id, data, reload } = useProject();
  const agentUi = useAgentUi(), { offer } = useAgentPanel();
  const active = data?.active ?? [];
  const [finies, setFinies] = useState<Tache[] | null>(null), [suite, setSuite] = useState(false), [page, setPage] = useState(0);
  const [aConfirmer, setAConfirmer] = useState<Geste | null>(null), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState<string | null>(null);
  const vivant = useRef(true), enCours = useRef(active);
  enCours.current = active;
  useEffect(() => { vivant.current = true; return () => { vivant.current = false; }; }, []);

  const lire = async (n: number) => {
    try {
      const r = await api<{ jobs: Tache[]; suite: boolean }>(`/api/projects/${id}/jobs?historique=1&page=${n}`);
      if (!vivant.current) return;
      setFinies((avant) => fondreLHistorique(avant, r.jobs, n, enCours.current));
      if (n >= page) { setSuite(r.suite); setPage(n); }
      setErreur(null);
    } catch (e) { if (vivant.current) { setErreur((e as Error).message); setFinies((a) => a ?? []); } }
  };
  // Une tâche qui finit passe d'elle-même dans l'historique.
  const cle = active.map((j) => j.id).sort().join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void lire(0); }, [id, cle]);

  const faire = async (geste: () => Promise<unknown>) => {
    if (occupe) return;
    setOccupe(true); setErreur(null);
    // La conversation se relit aussi : « Reprendre » et « Annuler » répondent à sa question « je continue ? ».
    try { await geste(); setAConfirmer(null); window.dispatchEvent(new CustomEvent("syna:refresh")); await reload(); await lire(0); }
    catch (e) { setErreur((e as Error).message); }
    finally { if (vivant.current) setOccupe(false); }
  };
  const tout = (action: "pause" | "resume") => faire(() => api(`/api/projects/${id}/pause`, { body: { action } }));
  const reprendre = (jid: string) => faire(() => api(`/api/jobs/${jid}`, { body: { action: "resume" } }));
  const confirmer = (g: Geste) => faire(() => api(`/api/jobs/${g.id}`, { body: { action: g.quoi } }));
  const toutEnPause = active.length > 0 && active.every((j) => j.status === "paused");

  const confirmation = (j: Tache, quoi: Geste["quoi"]) => aConfirmer?.id === j.id && aConfirmer.quoi === quoi && (
    <div className="mt-2 rounded-xl bg-paper-2 p-3" role="alertdialog" aria-label={quoi === "cancel" ? t("Annuler cette tâche ?", "Cancel this task?") : t("Relancer cette tâche ?", "Run this task again?")}>
      <p className="text-xs text-ink-2">{quoi === "cancel"
        ? t("Annuler cette tâche ? Ce qui est déjà fini est gardé ; ce qui a déjà été créé reste compté sur votre budget IA.", "Cancel this task? What is already finished is kept; what was already created stays counted on your AI budget.")
        : t("Relancer cette tâche ? Elle repart de la dernière étape gardée ; la suite peut utiliser votre budget IA.", "Run this task again? It restarts from the last saved step; the rest may use your AI budget.")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" autoFocus disabled={occupe} onClick={() => confirmer({ id: j.id, quoi })} className={petit + " border-ink bg-ink text-paper"}>{quoi === "cancel" ? t("Oui, annuler", "Yes, cancel") : t("Oui, relancer", "Yes, run again")}</button>
        <button type="button" disabled={occupe} onClick={() => setAConfirmer(null)} className={petit}>{t("Non", "No")}</button>
      </div>
    </div>
  );

  return (
    <div className="grid gap-4" data-suivi-taches>
      <section aria-label={t("Tâches en cours", "Tasks in progress")}>
        <h3 className="text-sm font-semibold">{t("En cours", "In progress")}</h3>
        {!active.length ? <p className="mt-1 text-sm text-muted">{t("Rien ne tourne en ce moment.", "Nothing is running right now.")}</p> : (
          <ul className="mt-1 divide-y divide-line">
            {active.map((j) => (
              <li key={j.id} className="py-3">
                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words font-medium">{j.label || t("Tâche du Studio", "Studio task")}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{j.status === "running" ? t(`${Math.round(j.progress * 100)} %`, `${Math.round(j.progress * 100)}%`) : t(...etatDeTache(j.status).mots)}</span>
                </div>
                {j.message && <p className="mt-0.5 text-xs text-muted">{insecables(j.message)}</p>}
                <Progress value={j.progress} className="mt-2" />
                {annulable(j.status) && aConfirmer?.id !== j.id && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {/* Le Studio renvoie ici pour « Reprendre » : le bouton est là même quand une autre tâche tourne. */}
                    {j.status === "paused" && !toutEnPause && <button type="button" disabled={occupe} className={petit} onClick={() => reprendre(j.id)}><Play className="size-3.5" aria-hidden />{t("Reprendre", "Resume")}</button>}
                    <button type="button" className={petit} onClick={() => setAConfirmer({ id: j.id, quoi: "cancel" })}><X className="size-3.5" aria-hidden />{t("Annuler", "Cancel")}</button>
                  </div>
                )}
                {confirmation(j, "cancel")}
              </li>
            ))}
          </ul>
        )}
        {active.length > 0 && (
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{toutEnPause ? t("Rien n'est perdu : la reprise repart de l'étape en cours.", "Nothing is lost: resuming picks up from the current step.") : t("Les tâches continuent même si vous fermez la page.", "Tasks keep running even if you close the page.")}</p>
            {toutEnPause
              ? <button type="button" disabled={occupe} onClick={() => tout("resume")} className={petit + " border-ink bg-ink text-paper"}><Play className="size-3.5" aria-hidden />{t("Reprendre", "Resume")}</button>
              : <button type="button" disabled={occupe} onClick={() => tout("pause")} className={petit}><Pause className="size-3.5" aria-hidden />{t("Tout mettre en pause", "Pause all")}</button>}
          </div>
        )}
      </section>

      {erreur && <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{insecables(erreur)}</p>}

      <section aria-label={t("Historique", "History")}>
        <h3 className="text-sm font-semibold">{t("Historique", "History")}</h3>
        {!finies ? <div className="skeleton mt-2 h-14 rounded-xl" aria-label={t("Lecture de l'historique", "Reading the history")} /> : !finies.length ? <p className="mt-1 text-sm text-muted">{t("Les tâches terminées apparaîtront ici.", "Completed tasks will show here.")}</p> : (
          <ul className="mt-1 divide-y divide-line">
            {finies.map((j) => {
              const etat = etatDeTache(j.status), ou = j.status === "done" ? ouVoirLaTache(j.type) : null, raison = raisonDeLArret(j, lang), reprise = repriseDe(j.type, j.status);
              const duree = j.status === "done" ? dureeDeTache(j.startedAt ?? j.createdAt, j.finishedAt, lang) : null;
              return (
                <li key={j.id} className="py-3 text-sm" data-tache={j.status}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words font-medium">{j.label || t("Tâche du Studio", "Studio task")}</span>
                    <Badge tone={etat.ton} className="shrink-0">{t(...etat.mots)}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{formatDate(j.finishedAt ?? j.updatedAt ?? j.createdAt)}{duree && ` · ${duree}`}</p>
                  {raison && <p className="mt-1 text-xs text-ink-2">{insecables(raison)}</p>}
                  {(ou || reprise) && aConfirmer?.id !== j.id && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {ou && <Link href={`/studio/${id}/${ou}`} onClick={onFermer} className={petit}>{t("Voir le résultat", "See the result")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
                      {reprise === "relancer" && <button type="button" className={petit} onClick={() => setAConfirmer({ id: j.id, quoi: "retry" })}><RotateCcw className="size-3.5" aria-hidden />{t("Relancer", "Run again")}</button>}
                      {reprise === "sina" && agentUi && <button type="button" className={petit} onClick={() => { onFermer?.(); offer({ projectId: id, text: t(`La tâche « ${j.label} » n'est pas allée au bout. Où en est-elle, et comment la finir ?`, `The task "${j.label}" was not completed. Where does it stand, and how do we finish it?`) }); }}><Sparkles className="size-3.5" aria-hidden />{t("Reprendre avec SINA", "Finish it with SINA")}</button>}
                    </div>
                  )}
                  {confirmation(j, "retry")}
                </li>
              );
            })}
          </ul>
        )}
        {suite && <button type="button" className={petit + " mt-2"} onClick={() => void lire(page + 1)}>{t("Voir les tâches plus anciennes", "See older tasks")}</button>}
      </section>
    </div>
  );
}
