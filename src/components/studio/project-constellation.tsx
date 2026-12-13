"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, X, Pause, Play, Info, ChevronDown, Radio } from "lucide-react";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { CompanyPanel } from "./company-memory";
import { useT } from "../i18n";
import { Logo } from "../ui";
import { useOptionalProject } from "./project-context";
import { useAgentPanel } from "./agent-ui-context";
import { branches, liveBranches, defaultBranch, signals } from "./constellation-state";
import { ConstellationDetail } from "./constellation-detail";
import { ConstellationSky, short } from "./constellation-sky";
import { home } from "./sky-camera";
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
  const camera = useRef(home);
  const dialog = useRef<HTMLDialogElement>(null);
  const tasks = project?.id === data.projectId && !project.error ? (project.data?.active ?? []) : [];
  const work = liveBranches(tasks);
  const working = work[0];
  const previous = useRef<string[]>([]);
  // Relire aussi les créations livrées pendant qu’une autre tâche continue.
  useEffect(() => {
    if (project?.error) return;
    const running = tasks.filter((j) => j.status === "running" && j.alive).map((j) => j.id);
    if (!data.building && previous.current.some((id) => !running.includes(id))) router.refresh();
    previous.current = running;
  }, [tasks, router, data.building, project?.error]);
  const bookmark = "sina:constellation:" + data.projectId;
  useEffect(() => {
    try {
      const n = Number(sessionStorage.getItem(bookmark));
      if (Number.isInteger(n) && n >= 1 && n <= 9) pick(n);
      sessionStorage.removeItem(bookmark);
    } catch {
      /* La navigation reste utilisable sans stockage local. */
    }
  }, [bookmark]);
  useEffect(() => {
    const box = dialog.current;
    if (!expanded || !box) return;
    box.showModal();
    box.scrollTop = 0;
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
  function select(phase: number | null) {
    toggle(false);
    pick(phase);
  }
  const close = () => {
    dialog.current?.close();
    expand(false);
    toggle(false);
  };
  function discuss(text: string) {
    select(selected.step.n);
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
      <div
        className="cs-stage"
        data-paused={paused || (!big && expanded) || undefined}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !legend) return;
          e.preventDefault();
          e.stopPropagation();
          toggle(false);
        }}
        onClick={(e) => {
          if ((e.target as Element).closest("a.cs-open") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            try {
              sessionStorage.setItem(bookmark, String(selected.step.n));
            } catch {}
            close();
          }
        }}
      >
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
          {legend && big === expanded && (
            <div className="cs-key">
              {(Object.keys(signals) as (keyof typeof signals)[]).map((k) => (
                <span data-tone={k} key={k}>
                  <i />
                  {t(signals[k][0], signals[k][1])}
                </span>
              ))}
              <p>
                {t(
                  "Glisse pour tourner. Pince ou utilise la molette pour zoomer, puis glisse pour déplacer la vue. Deux appuis sur une étoile la rapprochent.",
                  "Drag to rotate. Pinch or scroll to zoom, then drag to pan. Double-tap a star to focus.",
                )}
              </p>
              <p>
                {t(
                  "Au clavier, utilise + et − pour zoomer, Maj et les flèches pour tourner, et 0 pour recentrer.",
                  "Use + and − to zoom, Shift and the arrow keys to rotate, and 0 to reset.",
                )}
              </p>
            </div>
          )}
          <ConstellationSky
            data={data}
            paused={paused}
            covered={!big && expanded}
            nodes={nodes}
            camera={camera}
            selected={selected.step.n}
            work={work}
            description={id + suffix}
            select={select}
            reset={() => select(null)}
          />
          <div className="cs-bottom">
            {working ? (
              <button
                type="button"
                className="cs-job"
                aria-pressed={picked === null}
                title={
                  picked === null ? t("Garder cette étape à l’écran", "Stay on this step") : t("Suivre SINA", "Follow SINA")
                }
                onClick={() => select(picked === null ? selected.step.n : null)}
              >
                <Radio size={16} aria-hidden />
                {picked === null ? "SINA · " + t(...short[working.phase - 1]) : t("Suivre SINA", "Follow SINA")}
                {work.length > 1 && <span>+{work.length - 1}</span>}
              </button>
            ) : (
              <span>
                {t(
                  done + " étape" + (done > 1 ? "s" : "") + " validée" + (done > 1 ? "s" : "") + " sur " + nodes.length,
                  done + " of " + nodes.length + " steps approved",
                )}
              </span>
            )}
            <button
              type="button"
              className="cs-jump"
              aria-label={t("Voir le détail de l’étape ", "View step details for ") + t(selected.step.fr, selected.step.en)}
              aria-controls={id + suffix + "-detail"}
              onClick={() => {
                select(selected.step.n);
                const detail = document.getElementById(id + suffix + "-detail");
                detail?.focus({ preventScroll: true });
                detail?.scrollIntoView({ block: "start" });
              }}
            >
              {working && picked === null ? t("Détails", "Details") : t(...short[selected.step.n - 1])}
              <ChevronDown size={16} aria-hidden />
            </button>
            <span className="cs-hint">{working ? t(working.fr, working.en) : t("Choisis une étoile", "Choose a star")}</span>
          </div>
        </div>
        <ConstellationDetail
          key={selected.step.n}
          data={data}
          node={selected}
          working={work.find((w) => w.phase === selected.step.n)}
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
      <dialog
        ref={dialog}
        className="cs-theatre"
        onCancel={(e) => {
          if (legend) {
            e.preventDefault();
            toggle(false);
          } else close();
        }}
        aria-label={title}
      >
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
