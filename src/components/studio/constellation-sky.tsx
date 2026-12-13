"use client";
import { useId, type CSSProperties } from "react";
import { Check, Lightbulb, TriangleAlert } from "lucide-react";
import { useT } from "../i18n";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { branchLabel, type Branch } from "./constellation-state";
import { arms, core, pathThrough, routeTo, still, type Point } from "./constellation-geometry";
import { useSkyView } from "./use-sky-view";

const short = [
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
  working?: number;
  data: DashboardData;
  select: (phase: number) => void;
  reset: () => void;
  description: string;
};

function Star() {
  return <span aria-hidden className="cs-spark" />;
}

export function ConstellationSky({ nodes, selected, working, paused = false, data, select, reset, description }: Props) {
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
  const { field, pin, line } = useSkyView(paused);
  const id = useId();
  const position = ([x, y]: Point) => ({ left: x / 10 + "%", top: y / 10 + "%" });
  const focus = working ?? selected;
  const route = routeTo(focus);
  const lit = nodes.find((b) => b.step.n === focus)?.state ?? "active";
  const running = working !== undefined || undefined;
  return (
    <div
      ref={field}
      className="cs-field"
      role="group"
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
        <g key={focus} data-tone={lit} className="cs-route" data-running={running}>
          <path ref={line(route)} d={pathThrough(route, still)} className="cs-trace" pathLength={100} />
          <g className="cs-comet" data-running={running}>
            <path ref={line(route)} d={pathThrough(route, still)} className="cs-glow" pathLength={100} />
            <path ref={line(route)} d={pathThrough(route, still)} className="cs-glint" pathLength={100} />
          </g>
        </g>
      </svg>
      {nodes.map((node) => {
        const { step: s, state, size } = node,
          active = s.n === selected,
          live = s.n === working;
        const { at, via, satellites } = arms[s.n];
        const full = t(s.fr, s.en);
        const status = branchLabel(node, t);
        const distance = 1 / (1 - at[2]);
        const diameter = (state === "later" ? 20 : 28 + Math.min(4, size) * 1.8) * distance;
        return (
          <div className="cs-branch" data-tone={state} key={s.n}>
            {via?.map((p, k) => (
              <i ref={pin(p)} className="cs-joint" key={"v" + k} aria-hidden style={position(p)} />
            ))}
            {satellites.slice(0, size).map((p, k) => (
              <i
                ref={pin(p)}
                className="cs-small-star"
                key={k}
                aria-hidden
                style={{ ...position(p), animationDelay: -(s.n + k) * 0.47 + "s" }}
              />
            ))}
            <button
              type="button"
              ref={pin(at)}
              className="cs-star"
              data-memory-state={state}
              data-node={s.n}
              aria-label={full + " · " + status + (live ? t(" · SINA y travaille", " · SINA is working here") : "")}
              style={{ ...position(at), "--size": diameter.toFixed(1) + "px", "--depth": distance.toFixed(2) } as CSSProperties}
              aria-pressed={active}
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
        title={data.name}
        aria-label={t("Recentrer sur la priorité de ", "Return to the priority for ") + data.name}
        style={{ ...position(core), "--brand": color } as CSSProperties}
        onClick={reset}
      >
        <Star />
        <span className="cs-project">{data.name}</span>
      </button>
    </div>
  );
}
