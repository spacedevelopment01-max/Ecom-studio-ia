"use client";
import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Check, Lightbulb, TriangleAlert, Plus, Minus, RotateCcw, RotateCw, LocateFixed, Orbit } from "lucide-react";
import { useT } from "../i18n";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { branchLabel, type Branch, type Work } from "./constellation-state";
import { defaultGeometry, pathThrough, routeBetween, routeTo, satellitePaths, still, travelTime, type Geometry, type Point } from "./constellation-geometry";
import type { Pose } from "./sky-camera";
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
  covered?: boolean;
  work: Work[];
  camera?: RefObject<Pose>;
  data: DashboardData;
  select: (phase: number) => void;
  reset: () => void;
  description: string;
  /** La carte de ce projet (sa forme à lui). */
  geometry?: Geometry;
  /** Ce qui vit autour de la constellation : produits, croissance, anneaux, demandes, éclat, naissance rejouée. */
  vie?: SkyLife;
};

/** Les éléments vivants posés sur la carte, tous tirés de vraies données (src/lib/ciel/vie.ts). */
export type SkyLife = {
  products: { id: string; name: string; at: Point; href: string }[];
  growth: { month: string; x: number; y: number; s: number }[];
  rings: number;
  ringGlow: boolean;
  glow: number;
  requests: { at: Point; unread: number; fresh: number; href: string } | null;
  /** Naissance rejouée : le délai d'apparition de chaque étape (en secondes), null si elle n'est pas encore finie. */
  replay: (number | null)[] | null;
  /** L'intérieur de l'étoile choisie, vu de près. */
  inside: Record<number, ReactNode>;
};

function Star() {
  return <span aria-hidden className="cs-spark" />;
}

// La lumière se déplace quand le travail change d’étape. Une sélection, une
// nouvelle progression ou un rafraîchissement du projet ne rejouent pas le trajet.
function Flight({ phase, line, geometry }: { phase: number; line: ReturnType<typeof useSkyView>["line"]; geometry: Geometry }) {
  const [trip, setTrip] = useState({ from: 0, to: phase });
  if (phase !== trip.to) {
    setTrip({ from: trip.to, to: phase });
    return null;
  }
  if (!phase) return null;
  const path = routeBetween(trip.from, phase, geometry);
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

export function ConstellationSky({
  nodes,
  selected,
  work,
  camera,
  paused = false,
  covered = false,
  data,
  select,
  reset,
  description,
  geometry = defaultGeometry,
  vie,
}: Props) {
  const { arms, core } = geometry;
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
  const { field, line } = useSkyView(paused, camera, covered, geometry);
  const id = useId();
  const lead = work[0]?.phase ?? 0;
  const route = routeTo(selected, geometry);
  const stars = nodes.map((node) => ({ ...node, twigs: satellitePaths(node.step.n, node.size, geometry) }));
  const lit = nodes.find((b) => b.step.n === selected)?.state ?? "active";
  const resetTitle = t("Recentrer la vue à 100 %", "Reset view to 100%");
  const actions = [
    ["left", RotateCcw, t("Tourner à gauche", "Rotate left")],
    ["right", RotateCw, t("Tourner à droite", "Rotate right")],
    ["orbit", Orbit, t("Rotation automatique", "Auto-rotate")],
    ["out", Minus, t("Dézoomer", "Zoom out")],
    ["reset", LocateFixed, resetTitle],
    ["in", Plus, t("Zoomer", "Zoom in")],
  ] as const;
  return (
    <>
      <div
        ref={field}
        tabIndex={0}
        aria-keyshortcuts="+ - 0 Shift+ArrowLeft Shift+ArrowRight"
        className="cs-field"
        data-rejoue={vie?.replay ? "" : undefined}
        role="group"
        onKeyDown={navigate}
        aria-label={t("Les neuf étapes de ton projet", "Your nine project steps")}
      >
        <div className="cs-haze" aria-hidden />
        <div className="cs-foreground" aria-hidden />
        <div className="cs-viewport">
          <div className="cs-world">
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none" aria-hidden>
              {stars.map(({ step, state, twigs }) => {
                const path = routeTo(step.n, geometry);
                const [origin, at] = path;
                const gradient = id + "-" + step.n;
                return (
                  <g key={step.n} data-tone={state}>
                    <linearGradient
                      id={gradient}
                      x1={origin[0] < at[0] ? 0 : 1}
                      x2={origin[0] < at[0] ? 1 : 0}
                      y1={origin[1] < at[1] ? 0 : 1}
                      y2={origin[1] < at[1] ? 1 : 0}
                    >
                      <stop stopOpacity={0.67 + origin[2] * 0.8} />
                      <stop offset={1} stopOpacity={0.67 + at[2] * 0.8} />
                    </linearGradient>
                    <path
                      stroke={"url(#" + gradient + ")"}
                      ref={line(path)}
                      d={pathThrough(path, still)}
                      className="cs-ray"
                      data-from={0}
                      data-to={step.n}
                    />
                    {twigs.map((sub, i) => (
                      <path key={i} ref={line(sub)} d={pathThrough(sub, still)} className="cs-twig" data-branch={step.n} />
                    ))}
                  </g>
                );
              })}
              <g key={selected} data-tone={lit} className="cs-route">
                <path ref={line(route)} d={pathThrough(route, still)} className="cs-trace" pathLength={100} />
              </g>
              {work.map(({ phase }) => {
                const path = routeTo(phase, geometry);
                return (
                  <g
                    key={"live-" + phase}
                    className="cs-stream"
                    data-phase={phase}
                    style={{ "--period": 2000 + travelTime(path) * 1.5 + phase * 93 + "ms" } as CSSProperties}
                  >
                    {["wake", "glow", "glint"].map((kind) => (
                      <path
                        key={kind}
                        ref={line(path)}
                        d={pathThrough(path, still)}
                        className={"cs-" + kind}
                        pathLength={100}
                      />
                    ))}
                  </g>
                );
              })}
              <Flight phase={lead} line={line} geometry={geometry} />
              {/* L'anneau d'anniversaire : un anneau de lumière par année pleine du projet. */}
              {Array.from({ length: vie?.rings ?? 0 }, (_, i) => (
                <ellipse key={"ring" + i} className="cs-ring" data-glow={vie?.ringGlow || undefined} cx={core[0]} cy={core[1]} rx={78 + i * 26} ry={70 + i * 24} />
              ))}
            </svg>
            {/* La croissance : chaque mois de vrai travail a ajouté ses petites étoiles. */}
            {vie?.growth.map((g, i) => (
              <i key={"g" + i} aria-hidden className="cs-growth" title={g.month} style={{ ...position([g.x, g.y, -0.3]), "--g": g.s } as CSSProperties} />
            ))}
            {/* Les produits, en étoiles autour de « L'activité » : un clic ouvre la fiche. */}
            {vie?.products.map((p) => (
              <a key={p.id} className="cs-product" href={p.href} style={position(p.at)} aria-label={t("Ouvrir la fiche : ", "Open the product: ") + p.name}>
                <i aria-hidden />
                <span className="cs-product-name">{p.name}</span>
              </a>
            ))}
            {/* La boîte des demandes : une étoile à part ; les nouvelles arrivent en étoiles filantes. */}
            {vie?.requests && (
              <a className="cs-requests" href={vie.requests.href} style={position(vie.requests.at)} data-unread={vie.requests.unread || undefined} aria-label={t(`Les demandes : ${vie.requests.unread} à lire`, `Requests: ${vie.requests.unread} to read`)}>
                <i aria-hidden />
                {vie.requests.unread > 0 && <span className="cs-badge" aria-hidden>{vie.requests.unread}</span>}
                <span className="cs-product-name">{t("Les demandes", "Requests")}{vie.requests.unread ? ` · ${vie.requests.unread}` : ""}</span>
                {Array.from({ length: Math.min(3, vie.requests.fresh) }, (_, k) => <b key={k} aria-hidden className="cs-shooting" style={{ animationDelay: k * 0.9 + "s" } as CSSProperties} />)}
              </a>
            )}
            {/* De près, on entre dans l'étoile choisie : sa partie du projet apparaît dedans. */}
            {vie?.inside[selected] && (
              <button type="button" className="cs-inside" style={position(arms[selected].at)} onClick={() => select(selected)} aria-label={t("Voir le détail", "See the details")}>
                <span>{vie.inside[selected]}</span>
              </button>
            )}
            {stars.map((node) => {
              const { step: s, state, size } = node,
                active = s.n === selected,
                live = work.some((w) => w.phase === s.n);
              const { at } = arms[s.n];
              const full = t(s.fr, s.en);
              const status = branchLabel(node, t);
              const distance = 1 / (1 - at[2]);
              const diameter = (state === "later" ? 20 : 28 + Math.min(4, size) * 1.8) * distance;
              return (
                <div className="cs-branch" data-tone={state} key={s.n} style={vie?.replay ? ({ "--naitre": (vie.replay[s.n - 1] ?? 30) + "s" } as CSSProperties) : undefined} data-unborn={vie?.replay && vie.replay[s.n - 1] === null ? "" : undefined}>
                  {node.twigs
                    .flatMap((path) => path.slice(1))
                    .map((p, k) => (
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
                      {
                        ...position(at),
                        "--size": diameter.toFixed(1) + "px",
                        "--depth": distance.toFixed(2),
                      } as CSSProperties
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
              style={{ ...position(core), "--brand": color, "--glow": vie?.glow ?? 1 } as CSSProperties}
              onClick={reset}
            >
              <Star />
              <span className="cs-project">{data.name}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="cs-controls" role="group" aria-label={t("Orienter la constellation", "Constellation view controls")}>
        {actions.map(([key, Icon, label]) => (
          <button
            type="button"
            key={key}
            data-control={key}
            aria-label={label}
            title={label}
            aria-pressed={key === "orbit" ? false : undefined}
          >
            <Icon size={17} aria-hidden />
            {key === "reset" && <output aria-live="off">100 %</output>}
          </button>
        ))}
      </div>
    </>
  );
}
