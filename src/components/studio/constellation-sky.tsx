"use client";
import type { CSSProperties } from "react";
import { Check, Lightbulb, TriangleAlert } from "lucide-react";
import { useT } from "../i18n";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { branchLabel, type Branch } from "./constellation-state";

// Chaque point conserve sa place. L'extension d'une branche dépend des éléments réellement présents.
// Les coordonnées des lignes et des cibles sont communes, y compris au redimensionnement de la conversation.
const centre = [480, 466] as const;
const points = [
  {
    x: 467,
    y: 170,
    label: "over",
    tail: [
      [550, 137],
      [566, 80],
      [626, 109],
    ],
  },
  {
    x: 228,
    y: 251,
    label: "right",
    tail: [
      [180, 169],
      [214, 131],
      [128, 142],
      [108, 82],
    ],
  },
  {
    x: 116,
    y: 446,
    label: "over",
    tail: [
      [52, 494],
      [96, 548],
      [170, 529],
    ],
  },
  {
    x: 251,
    y: 664,
    label: "right",
    tail: [
      [166, 732],
      [120, 669],
      [84, 785],
      [177, 805],
    ],
  },
  {
    x: 741,
    y: 248,
    label: "right",
    tail: [
      [819, 180],
      [839, 113],
      [909, 74],
      [922, 152],
    ],
  },
  {
    x: 896,
    y: 393,
    label: "over",
    tail: [
      [957, 343],
      [940, 260],
    ],
  },
  {
    x: 794,
    y: 531,
    label: "over",
    tail: [
      [910, 581],
      [949, 652],
      [852, 659],
      [905, 718],
    ],
  },
  {
    x: 697,
    y: 708,
    label: "right",
    tail: [
      [755, 783],
      [806, 817],
      [788, 913],
    ],
  },
  {
    x: 420,
    y: 776,
    label: "under",
    tail: [
      [311, 846],
      [281, 912],
      [264, 859],
    ],
  },
] as const;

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
const link = (a: number, b: number, x: number, y: number) => "M" + a + " " + b + " L" + x + " " + y;
type Props = {
  nodes: Branch[];
  selected: number;
  working?: number;
  data: DashboardData;
  select: (phase: number) => void;
  reset: () => void;
  description: string;
};

function Star() {
  return (
    <span aria-hidden className="cs-spark">
      <span />
      <i />
    </span>
  );
}

export function ConstellationSky({ nodes, selected, working, data, select, reset, description }: Props) {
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
  const [cx, cy] = centre;
  const style = (x: number, y: number) => ({ left: x / 10 + "%", top: y / 10 + "%" });
  return (
    <div className="cs-field" role="group" aria-label={t("Les neuf étapes de ton projet", "Your nine project steps")}>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none" aria-hidden>
        {nodes.map(({ step, state, size }, i) => {
          const { x, y, tail } = points[i],
            n = step.n;
          const path = link(cx, cy, x, y);
          const next = points[i + 1];
          return (
            <g key={n} data-tone={state} data-lit={n === selected || n === working || undefined}>
              {next && step.status === "done" && nodes[i + 1]?.step.status === "done" && (
                <path d={link(x, y, next.x, next.y)} className="cs-bridge" />
              )}
              <path d={path} className="cs-ray" />
              <path d={path} pathLength={100} className="cs-trace" />
              {tail.slice(0, Math.min(4, size)).map(([a, b], k) => {
                const [sx, sy] = k === 0 || k === 2 ? [x, y] : tail[k - 1];
                return <path key={a} d={link(sx, sy, a, b)} className="cs-twig" />;
              })}
            </g>
          );
        })}
      </svg>
      {nodes.map((node, i) => {
        const { step: s, state, size } = node,
          active = s.n === selected,
          live = s.n === working;
        const { x, y, label, tail } = points[i];
        const full = t(s.fr, s.en);
        const status = branchLabel(node, t);
        return (
          <div className="cs-branch" data-tone={state} key={s.n}>
            {tail.slice(0, Math.min(4, size)).map(([a, b], k) => (
              <i
                className="cs-small-star"
                key={k}
                aria-hidden
                style={{ ...style(a, b), animationDelay: -(i + k) * 0.47 + "s" }}
              />
            ))}
            {(live || (active && !working)) && (
              <i
                className="cs-comet"
                data-running={live || undefined}
                aria-hidden
                key={live ? "work" : "pick"}
                style={{ "--dx": (x - cx) / 10 + "%", "--dy": (y - cy) / 10 + "%" } as CSSProperties}
              />
            )}
            <button
              type="button"
              className="cs-star"
              data-memory-state={state}
              data-position={label}
              data-node={s.n}
              aria-label={full + " · " + status + (live ? t(" · SINA y travaille", " · SINA is working here") : "")}
              style={
                { ...style(x, y), "--diameter": (state === "later" ? 20 : Math.min(42, 27 + size * 3)) + "px" } as CSSProperties
              }
              aria-pressed={active}
              aria-describedby={active ? description : undefined}
              data-running={live || undefined}
              onClick={() => select(s.n)}
            >
              <Star />
              <span className="cs-name">
                <span className="cs-long">{full}</span>
                <span className="cs-short">{t(short[i][0], short[i][1])}</span>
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
        style={{ ...style(cx, cy), "--brand": color } as CSSProperties}
        onClick={reset}
      >
        <Star />
        <span className="cs-project">{data.name}</span>
      </button>
    </div>
  );
}
