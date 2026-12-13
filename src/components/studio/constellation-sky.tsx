"use client";
import { useId, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Check, Lightbulb, TriangleAlert } from "lucide-react";
import { useT } from "../i18n";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { branchLabel, type Branch, type Work } from "./constellation-state";
import { arms, core, pathThrough, routeBetween, routeTo, still, travelTime } from "./constellation-geometry";
import { position, useSkyView } from "./use-sky-view";

export const short: readonly (readonly [string, string])[] = [
  ["Rencontre", "Intro"],
  ["Marque", "Brand"],
  ["Angles", "Angles"],
  ["Activité", "Business"],
  ["Site", "Website"],
  ["Mise en ligne", "Go live"],
  ["Publications", "Posts"],
  ["Publicité", "Ads"],
  ["Suivi", "Insights"],
] as const;
type Props = {
  nodes: Branch[];
  selected: number;
  paused?: boolean;
  work: Work[];
  data: DashboardData;
  select: (phase: number) => void;
  reset: () => void;
  description: string;
};

function Star() {
  return <span aria-hidden className="cs-spark" />;
}

// La lumière se déplace quand le travail change d’étape. Une sélection, une
// nouvelle progression ou un rafraîchissement du projet ne rejouent pas le trajet.
function Flight({ phase, line }: { phase: number; line: ReturnType<typeof useSkyView>["line"] }) {
  const [trip, setTrip] = useState({ from: 0, to: phase });
  if (phase !== trip.to) {
    setTrip({ from: trip.to, to: phase });
    return null;
  }
  if (!phase) return null;
  const path = routeBetween(trip.from, phase);
  return (
    <g
      key={phase}
      className="cs-comet"
      data-running
      data-origin={trip.from}
      data-destination={phase}
      style={{ "--flight": travelTime(path) + "ms" } as CSSProperties}
    >
      {["wake", "glow", "glint"].map((kind) => (
        <path key={kind} ref={line(path)} d={pathThrough(path, still)} className={"cs-" + kind} pathLength={100} />
      ))}
    </g>
  );
}

// Les flèches suivent les positions visibles, y compris après un mouvement de caméra.
function navigate(e: KeyboardEvent<HTMLDivElement>) {
  const origin = e.target;
  if (!(origin instanceof HTMLButtonElement) || e.altKey || e.ctrlKey || e.metaKey) return;
  const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(".cs-star,.cs-heart")];
  const axis = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
  let next: HTMLButtonElement | undefined;
  if (e.key === "Home") next = buttons.find((b) => b.classList.contains("cs-heart"));
  else if (e.key === "End") next = buttons.find((b) => b.dataset.node === "9");
  else if (axis) {
    const [dx, dy] = axis;
    const rect = origin.getBoundingClientRect();
    let best = Infinity;
    for (const b of buttons) {
      const box = b.getBoundingClientRect(),
        x = box.x - rect.x,
        y = box.y - rect.y;
      const ahead = x * dx + y * dy,
        across = Math.abs(x * dy - y * dx);
      if (ahead < 1 || across > ahead * 1.6) continue;
      const score = ahead + across * 1.8;
      if (score < best) {
        next = b;
        best = score;
      }
    }
  } else return;
  e.preventDefault();
  next?.focus({ preventScroll: true });
  next?.click();
}

export function ConstellationSky({ nodes, selected, work, paused = false, data, select, reset, description }: Props) {
  const t = useT();
  const palette = data.brand?.colors.filter((c) => /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(c));
  const color =
    palette?.find((c) => {
      const v = c
        .slice(1)
        .match(c.length === 4 ? /./g : /../g)!
        .map((x) => Number.parseInt(x, 16));
      return Math.max(...v) - Math.min(...v) > (c.length === 4 ? 3 : 55);
    }) ??
    palette?.[0] ??
    "#3899ff";
  const { field, line } = useSkyView(paused);
  const id = useId();
  const lead = work[0]?.phase ?? 0;
  const route = routeTo(selected);
  const lit = nodes.find((b) => b.step.n === selected)?.state ?? "active";
  return (
    <div
      ref={field}
      className="cs-field"
      role="group"
      onKeyDown={navigate}
      aria-label={t("Les neuf étapes de ton projet", "Your nine project steps")}
    >
      <div className="cs-haze" aria-hidden />
      <div className="cs-foreground" aria-hidden />
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none" aria-hidden>
        {nodes.map(({ step, state, size }) => {
          const arm = arms[step.n],
            origin = arms[arm.from]?.at ?? core;
          const path = [origin, ...(arm.via ?? []), arm.at];
          const sub = [arm.at, ...arm.satellites.slice(0, size)];
          const gradient = id + "-" + step.n;
          return (
            <g key={step.n} data-tone={state}>
              <linearGradient
                id={gradient}
                x1={origin[0] < arm.at[0] ? 0 : 1}
                x2={origin[0] < arm.at[0] ? 1 : 0}
                y1={origin[1] < arm.at[1] ? 0 : 1}
                y2={origin[1] < arm.at[1] ? 1 : 0}
              >
                <stop stopOpacity={0.67 + origin[2] * 0.8} />
                <stop offset={1} stopOpacity={0.67 + arm.at[2] * 0.8} />
              </linearGradient>
              <path
                stroke={"url(#" + gradient + ")"}
                ref={line(path)}
                d={pathThrough(path, still)}
                className="cs-ray"
                data-from={arm.from}
                data-to={step.n}
              />
              {sub.length > 1 && <path ref={line(sub)} d={pathThrough(sub, still)} className="cs-twig" />}
            </g>
          );
        })}
        <g key={selected} data-tone={lit} className="cs-route">
          <path ref={line(route)} d={pathThrough(route, still)} className="cs-trace" pathLength={100} />
        </g>
        <Flight phase={lead} line={line} />
      </svg>
      {nodes.map((node) => {
        const { step: s, state, size } = node,
          active = s.n === selected,
          live = work.some((w) => w.phase === s.n);
        const { at, via, satellites } = arms[s.n];
        const full = t(s.fr, s.en);
        const status = branchLabel(node, t);
        const distance = 1 / (1 - at[2]);
        const diameter = (state === "later" ? 20 : 28 + Math.min(4, size) * 1.8) * distance;
        return (
          <div className="cs-branch" data-tone={state} key={s.n}>
            {via?.map((p, k) => (
              <i onClick={() => select(s.n)} className="cs-joint" key={"v" + k} aria-hidden style={position(p)} />
            ))}
            {satellites.slice(0, size).map((p, k) => (
              <i
                onClick={() => select(s.n)}
                className="cs-small-star"
                key={k}
                aria-hidden
                style={{ ...position(p), animationDelay: -(s.n + k) * 0.47 + "s" }}
              />
            ))}
            <button
              type="button"
              className="cs-star"
              data-memory-state={state}
              data-node={s.n}
              aria-label={full + " · " + status + (live ? t(" · SINA y travaille", " · SINA is working here") : "")}
              style={
                { ...position(at), "--size": diameter.toFixed(1) + "px", "--depth": distance.toFixed(2) } as CSSProperties
              }
              aria-pressed={active}
              aria-controls={description + "-detail"}
              aria-describedby={active ? description : undefined}
              data-running={live || undefined}
              onClick={() => select(s.n)}
            >
              <Star />
              <span className="cs-name">
                <span className="cs-long">{full}</span>
                <span className="cs-short">{t(short[s.n - 1][0], short[s.n - 1][1])}</span>
                {live ? (
                  <span className="cs-live">{t("SINA y travaille", "In progress")}</span>
                ) : s.status === "done" && state === "done" ? (
                  <Check aria-hidden size={12} />
                ) : state === "conflict" || state === "review" ? (
                  <TriangleAlert aria-hidden size={12} />
                ) : state === "idea" ? (
                  <Lightbulb aria-hidden size={12} />
                ) : null}
              </span>
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="cs-heart"
        title={lead ? t("Suivre SINA", "Follow SINA") : data.name}
        aria-label={
          lead
            ? t("Suivre SINA", "Follow SINA")
            : t("Recentrer sur la priorité de ", "Return to the priority for ") + data.name
        }
        style={{ ...position(core), "--brand": color } as CSSProperties}
        onClick={reset}
      >
        <Star />
        <span className="cs-project">{data.name}</span>
      </button>
    </div>
  );
}
