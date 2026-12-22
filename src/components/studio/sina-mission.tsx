"use client";
import type { MissionView } from "@/lib/syna-agent/mission";
import type { Initiative } from "@/lib/syna-agent/initiatives";
import { useT } from "../i18n";
import { Button, cx } from "../ui";
import { insecables } from "@/lib/typographie";

export function MissionCard({ mission: m }: { mission: MissionView }) {
  const t = useT(),
    total = m.steps.length,
    n = m.steps.filter((s) => s.status === "verified").length;
  const labels = {
    verified: t("Vérifié", "Verified"),
    blocked: t("Bloqué", "Blocked"),
    review: t("À vérifier", "Needs review"),
    ready: t("À faire", "Ready"),
    later: t("En attente", "Pending"),
    waiting: t("En cours", "In progress"),
  };
  const heading =
    m.status === "cancelled"
      ? t("Mission arrêtée", "Stopped")
      : m.status === "failed"
        ? t("Mission interrompue", "Interrupted")
        : m.complete
          ? t("Mission terminée", "Completed")
          : m.status === "waiting_confirmation"
            ? t("Ton accord est attendu", "Awaiting approval")
            : m.status === "waiting_user" || m.status === "done"
              ? t("Mission en pause", "Paused")
              : t("Mission en cours", "In progress");
  const current = m.steps.find((s) => s.status === "waiting" || s.status === "ready");
  return (
    <section data-sina-mission className="rounded-2xl border border-line bg-card p-3 text-sm [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted" role="status">
        <span>{heading}</span>
        {total > 0 && (
          <span className="shrink-0 tabular-nums">
            {n} / {total} {t(total === 1 ? "étape" : "étapes", total === 1 ? "step" : "steps")}
          </span>
        )}
      </div>
      <h3 className="mt-1 font-semibold text-ink">{m.goal}</h3>
      {total > 0 && (
        <>
          <div className="mt-2 flex h-1 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {m.steps.map((s, i) => (
              <div
                key={i}
                className={cx(
                  "grow",
                  s.status === "verified"
                    ? "bg-emerald-500"
                    : s.status === "review" || s.status === "blocked"
                      ? "bg-amber-500"
                      : s === current
                        ? "bg-blue-500"
                        : "bg-slate-400/30",
                )}
              />
            ))}
          </div>
          <details className="mt-2" open={total <= 5 || m.status === "waiting_user"}>
            <summary className="cursor-pointer text-xs text-muted">
              {t("Plan de travail", "Work plan")}
              {total > 5 && current && !m.complete && m.status !== "cancelled" ? " · " + current.title : ""}
            </summary>
            <ol className="mt-1 divide-y divide-line">
              {m.steps.map((s, i) => (
                <li className="py-1.5" key={i}>
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="mr-auto min-w-0">
                      <span className="mr-2 text-xs tabular-nums text-muted">{i + 1}.</span>
                      {s.title}
                    </span>
                    <span
                      className={cx(
                        "text-xs",
                        s.status === "verified"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : s.status === "review" || s.status === "blocked"
                            ? "text-amber-800 dark:text-amber-300"
                            : "text-muted",
                      )}
                    >
                      {s.status === "waiting" && m.status === "waiting_confirmation"
                        ? t("Ton accord", "Your approval")
                        : s.status === "waiting" && m.status === "cancelled"
                          ? t("Interrompu", "Interrupted")
                          : s.status === "ready" && s.done > 0
                            ? t("En cours", "In progress")
                            : labels[s.status]}
                      {s.target > 1 && " · " + s.done + "/" + s.target}
                    </span>
                  </div>
                  {s.note && <p className="mt-0.5 text-xs text-muted">{s.note}</p>}
                  {s.assets.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      {s.assets.map((id, k) => (
                        <a
                          key={id + k}
                          className="underline underline-offset-2"
                          href={"/api/files/" + encodeURIComponent(id)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t("Ouvrir le fichier", "Open file")} {k + 1}
                        </a>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}

export function InitiativeCard({
  card,
  busy,
  onDecide,
  onPrompt,
}: {
  card: Initiative;
  busy: boolean;
  onDecide: (action: "preview" | "hide") => void;
  onPrompt: (text: string) => void;
}) {
  const t = useT();
  return (
    <aside data-sina-initiative className="rounded-2xl border border-line bg-card p-3 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-semibold">{card.title}</h3>
      <p className="mt-1 text-muted">{insecables(card.detail)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() => (card.prompt ? onPrompt(card.prompt) : onDecide("preview"))}
        >
          {card.prompt ? t("Préparer la demande", "Draft a request") : t("Voir la correction", "Review correction")}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDecide("hide")}>
          {t("Ignorer", "Dismiss")}
        </Button>
      </div>
    </aside>
  );
}
