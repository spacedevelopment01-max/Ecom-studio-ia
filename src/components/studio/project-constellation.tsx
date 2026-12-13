"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, X, Pause, Play, Info } from "lucide-react";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { CompanyPanel } from "./company-memory";
import { useT } from "../i18n";
import { Logo } from "../ui";
import { useOptionalProject } from "./project-context";
import { useAgentPanel } from "./agent-ui-context";
import { branches, liveBranch, defaultBranch, signals } from "./constellation-state";
import { ConstellationDetail } from "./constellation-detail";
import { ConstellationSky } from "./constellation-sky";
import "./project-constellation.css";

type Props = { data: DashboardData };

export function ProjectConstellation({ data }: Props) {
  const router = useRouter(),
    t = useT(),
    id = useId();
  const project = useOptionalProject(),
    panel = useAgentPanel();
  const [picked, pick] = useState<number | null>(null);
  const [expanded, expand] = useState(false);
  const [paused, pause] = useState(false);
  const [legend, toggle] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const tasks = project?.id === data.projectId ? (project.data?.active ?? []) : [];
  const working = liveBranch(tasks);
  const busy = tasks.some((job) => job.status === "running" && job.alive);
  const previous = useRef(busy);
  // Le fournisseur du projet suit déjà les tâches. Relire le tableau une fois la dernière tâche terminée.
  useEffect(() => {
    if (previous.current && !busy && !data.building) router.refresh();
    previous.current = busy;
  }, [busy, router, data.building]);
  useEffect(() => {
    const box = dialog.current;
    if (!expanded || !box) return;
    box.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      box.close();
      document.body.style.overflow = before;
    };
  }, [expanded]);
  const nodes = branches(data);
  if (!nodes.length) return null;
  const priority = defaultBranch(nodes, data);
  const selected = nodes.find((b) => b.step.n === (picked ?? working?.phase)) ?? priority;
  const close = () => {
    dialog.current?.close();
    expand(false);
    toggle(false);
  };
  function discuss(text: string) {
    close();
    if (text) panel.offer({ projectId: data.projectId, text });
    else {
      panel.offer(null);
      panel.setOpen(true);
      requestAnimationFrame(() =>
        document.querySelector<HTMLTextAreaElement>("#syna-panel [data-syna-thread] textarea")?.focus(),
      );
    }
  }
  const done = nodes.filter((n) => n.step.status === "done").length;
  const title = t("Constellation du projet", "Project constellation");
  const controls = (
    <>
      <button
        type="button"
        className="cs-motion"
        onClick={() => pause(!paused)}
        title={paused ? t("Relancer les animations", "Resume motion") : t("Suspendre les animations", "Pause motion")}
        aria-label={paused ? t("Relancer les animations", "Resume motion") : t("Suspendre les animations", "Pause motion")}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
      <button
        type="button"
        onClick={() => toggle(!legend)}
        aria-expanded={legend}
        title={t("Légende", "Key")}
        aria-label={t("Légende", "Key")}
      >
        <Info size={17} />
      </button>
    </>
  );
  function frame(big: boolean) {
    const suffix = big ? "-full" : "-card";
    return (
      <div className="cs-stage" data-paused={paused || (!big && expanded) || undefined}>
        <div className="cs-panorama">
          <div className="cs-title">
            <h2>{t("Ton projet", "Your project")}</h2>
            <div className="cs-tools">
              {controls}
              {!big && (
                <button
                  className="cs-grow"
                  type="button"
                  onClick={() => {
                    toggle(false);
                    expand(true);
                  }}
                  aria-label={t("Agrandir la constellation", "Expand constellation")}
                  title={t("Agrandir", "Expand")}
                  aria-haspopup="dialog"
                >
                  <Maximize2 size={16} />
                  <span>{t("Agrandir", "Expand")}</span>
                </button>
              )}
            </div>
          </div>
          {legend && (
            <div className="cs-key">
              {(Object.keys(signals) as (keyof typeof signals)[]).map((k) => (
                <span data-tone={k} key={k}>
                  <i />
                  {t(signals[k][0], signals[k][1])}
                </span>
              ))}
            </div>
          )}
          <ConstellationSky
            data={data}
            paused={paused || (!big && expanded)}
            nodes={nodes}
            selected={selected.step.n}
            working={working?.phase}
            description={id + suffix}
            select={pick}
            reset={() => pick(null)}
          />
          <div className="cs-bottom">
            <span>
              {t(
                done + " étape" + (done > 1 ? "s" : "") + " validée" + (done > 1 ? "s" : "") + " sur " + nodes.length,
                done + " of " + nodes.length + " steps approved",
              )}
            </span>
            {working ? (
              <button className="cs-job" onClick={() => pick(null)}>
                {t(working.fr, working.en)}
              </button>
            ) : (
              <span>{t("Choisis une étoile", "Choose a star")}</span>
            )}
          </div>
        </div>
        <ConstellationDetail
          key={selected.step.n}
          data={data}
          node={selected}
          working={working}
          close={close}
          describe={id + suffix}
          discuss={discuss}
        />
      </div>
    );
  }
  return (
    <>
      <section className="cs-map" data-constellation aria-label={title}>
        {frame(false)}
      </section>
      <dialog ref={dialog} className="cs-theatre" onCancel={close} aria-label={title}>
        {expanded && (
          <>
            <header className="cs-masthead">
              <Logo />
              <span title={data.name}>{data.name}</span>
              <button
                type="button"
                className="cs-close"
                aria-label={t("Fermer la constellation", "Close constellation")}
                onClick={close}
              >
                <span>{t("Fermer", "Close")}</span>
                <X size={18} />
              </button>
            </header>
            <div className="cs-map" data-constellation="full">
              {frame(true)}
            </div>
          </>
        )}
      </dialog>
      <div className="mx-auto w-full max-w-3xl">
        <CompanyPanel key={selected.step.n} phase={selected.step.n} data={data} />
      </div>
    </>
  );
}
