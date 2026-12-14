import type { RefObject } from "react";
import type { Camera, Geometry } from "./constellation-geometry";
import {
  changeView,
  clamp,
  fit,
  home,
  maxZoom,
  minZoom,
  pairGesture,
  shortAngle,
  turn,
  type Pose,
  type XY,
} from "./sky-camera";
import { skyLabels } from "./sky-labels";

type Transition = { from: Pose; to: Pose; start: number };
const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

// Les deux vues (carte et plein écran) partagent un cadrage par projet.
// Les déplacements restent locaux, sans rechargement du fil ou du tableau de bord.
export function bindSky(
  field: HTMLDivElement,
  eye: RefObject<Camera>,
  memory: RefObject<Pose>,
  paused: boolean,
  reduced: MediaQueryList,
  geometry?: Geometry,
) {
  const toolbar = field.parentElement!.querySelector<HTMLElement>(".cs-controls")!;
  const readout = toolbar.querySelector("output")!;
  const action = (key: string) => toolbar.querySelector<HTMLButtonElement>('[data-control="' + key + '"]')!;
  const auto = action("orbit"),
    plus = action("in"),
    minus = action("out");
  const frame = { width: field.clientWidth, height: field.clientHeight, geometry };
  const restore = () => ({ ...memory.current, x: memory.current.x * frame.width, y: memory.current.y * frame.height });
  let pose = restore(),
    visible = false,
    spinning = false,
    raf = 0,
    previous = 0;
  let tween: Transition | null = null;
  const pointers = new Map<number, XY>();
  let origin: XY = home,
    moved = false,
    pan = false,
    lastTap: { at: number; position: XY } | null = null;
  const labels = skyLabels(field, () => paint(false), geometry);
  function paint(save = true) {
    if (!frame.width || !frame.height) return;
    const { zoom, angle, x, y } = pose;
    const changed = zoom !== 1 || angle !== 0 || x !== 0 || y !== 0;
    field.toggleAttribute("data-camera", changed);
    field.toggleAttribute("data-zoomed", zoom > 1);
    // De très près, on entre dans l'étoile : sa partie du projet apparaît dedans.
    field.toggleAttribute("data-deep", zoom >= 1.9);
    const scale = zoom * fit(angle, frame);
    if (save) memory.current = { ...pose, x: x / frame.width, y: y / frame.height };
    field.style.setProperty("--sky-x", x + "px");
    field.style.setProperty("--sky-y", y + "px");
    field.style.setProperty("--turn", angle + "rad");
    field.style.setProperty("--sky-scale", String(scale));
    field.style.setProperty("--undo-scale", String(1 / scale));
    field.style.setProperty("--light-size", String(Math.pow(zoom, 0.32)));
    // Les impulsions suivent la longueur SVG. Seule leur épaisseur est compensée en pixels d’écran.
    field.style.setProperty("--beam-unit", 1000 / (Math.sqrt(frame.width * frame.height) * scale) + "px");
    // Les noms sont placés par le calcul même au repos : chaque constellation a sa forme, ils ne se recouvrent pas.
    labels.place(pose, scale, frame, eye.current);
    field.setAttribute("data-placed", "");
    const value = Math.round(zoom * 100) + " %";
    if (readout.textContent !== value) readout.textContent = value;
    plus.disabled = zoom >= maxZoom;
    minus.disabled = zoom <= minZoom;
  }
  function refresh() {
    labels.place(pose, pose.zoom * fit(pose.angle, frame), frame, eye.current);
  }
  function tick(now: number) {
    raf = 0;
    if (!visible) return;
    if (tween) {
      const { from, to, start } = tween;
      const t = clamp((now - start) / 300, 0, 1),
        k = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * k;
      pose =
        t === 1
          ? to
          : {
              x: mix(from.x, to.x),
              y: mix(from.y, to.y),
              angle: from.angle + shortAngle(to.angle - from.angle) * k,
              zoom: mix(from.zoom, to.zoom),
            };
      if (t === 1) tween = null;
    } else if (spinning && previous) {
      pose = { ...pose, angle: pose.angle + Math.min(50, now - previous) * 0.000092 };
    }
    previous = now;
    paint();
    if (tween || spinning) raf = requestAnimationFrame(tick);
  }
  function spin(value: boolean) {
    const next = value && !paused && !reduced.matches;
    if (spinning === next && auto.getAttribute("aria-pressed") === String(next)) return;
    spinning = next;
    auto.setAttribute("aria-pressed", String(spinning));
    previous = 0;
    if (spinning && visible && !raf) raf = requestAnimationFrame(tick);
  }
  function show(value: boolean) {
    visible = value;
    if (!visible) {
      cancelAnimationFrame(raf);
      raf = previous = 0;
    }
    if (reduced.matches) {
      spin(false);
      if (tween) {
        pose = tween.to;
        tween = null;
        paint();
      }
    }
    if (visible && (tween || spinning) && !raf) raf = requestAnimationFrame(tick);
  }
  function move(to: Pose, animate = false) {
    spin(false);
    if (animate && !paused && !reduced.matches && visible) {
      tween = { from: pose, to, start: performance.now() };
      if (!raf) raf = requestAnimationFrame(tick);
    } else {
      tween = null;
      pose = to;
      paint();
    }
  }
  function command(key: string) {
    const target = tween?.to ?? pose;
    switch (key) {
      case "in":
      case "out":
        move(changeView(target, frame, key === "in" ? 1.25 : 0.8, 0), true);
        break;
      case "left":
      case "right":
        move(changeView(target, frame, 1, key === "right" ? turn : -turn), true);
        break;
      case "reset":
        move(home, true);
        break;
      case "orbit":
        spin(!spinning);
        break;
    }
  }
  function control(e: MouseEvent) {
    const key = (e.target as Element).closest<HTMLElement>("[data-control]")?.dataset.control;
    if (key) command(key);
  }
  function keyboard(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    let key = ({ "+": "in", "=": "in", "-": "out", "0": "reset", "[": "left", "]": "right" } as Record<string, string>)[
      e.key
    ];
    if (e.shiftKey && e.key === "ArrowLeft") key = "left";
    if (e.shiftKey && e.key === "ArrowRight") key = "right";
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    command(key);
  }
  function local(clientX: number, clientY: number) {
    const box = field.getBoundingClientRect();
    return { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 };
  }
  function down(e: PointerEvent) {
    if ((e.button !== 0 && e.button !== 1) || pointers.size >= 2) return;
    if (e.button === 1) e.preventDefault();
    spin(false);
    tween = null;
    origin = local(e.clientX, e.clientY);
    pointers.set(e.pointerId, origin);
    moved = pointers.size > 1;
    pan = pose.zoom > 1 && !e.shiftKey;
    const target = (e.target as Element).closest("button,.cs-small-star") ?? field;
    target.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    const before = pointers.get(e.pointerId);
    if (!before) return;
    const point = local(e.clientX, e.clientY);
    if (!moved && distance(origin, point) < 5) return;
    moved = true;
    lastTap = null;
    field.setAttribute("data-drag", "");
    const [a, b] = pointers.values();
    pointers.set(e.pointerId, point);
    if (b) {
      const [c, d] = pointers.values();
      const p = pairGesture(a, b),
        q = pairGesture(c, d);
      const delta = q.angle - p.angle;
      move(changeView(pose, frame, q.distance / p.distance, shortAngle(delta), p.center, q.center));
    } else if (pan) move(changeView(pose, frame, 1, 0, before, point));
    else {
      const around =
        distance(origin, home) > Math.min(frame.width, frame.height) * 0.16 &&
        distance(before, home) > 18 &&
        distance(point, home) > 18;
      const angle = around
        ? Math.atan2(before.x * point.y - before.y * point.x, before.x * point.x + before.y * point.y)
        : ((point.x - before.x) * Math.PI * 2) / frame.width;
      move(changeView(pose, frame, 1, angle));
    }
  }
  function up(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    if (!pointers.size) field.removeAttribute("data-drag");
    else {
      origin = [...pointers.values()][0];
      pan = pose.zoom > 1;
    }
    if (e.type === "pointercancel") lastTap = null;
  }
  function wheel(e: WheelEvent) {
    const delta = e.deltaY || e.deltaX;
    if (!delta) return;
    const amount = clamp(delta * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? frame.height : 1), -180, 180);
    if (!e.shiftKey && !e.ctrlKey && ((amount > 0 && pose.zoom <= minZoom) || (amount < 0 && pose.zoom >= maxZoom))) return;
    e.preventDefault();
    move(
      changeView(
        pose,
        frame,
        e.shiftKey ? 1 : Math.exp(-amount * (e.ctrlKey ? 0.009 : 0.0025)),
        e.shiftKey ? -amount * 0.002 : 0,
        local(e.clientX, e.clientY),
      ),
    );
  }
  function tap(e: MouseEvent) {
    // Laisser fonctionner les clics au clavier, même après un geste tactile.
    if (!e.detail) return;
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const position = local(e.clientX, e.clientY);
    if (lastTap && e.timeStamp - lastTap.at < 360 && distance(position, lastTap.position) < 22) {
      const target = (e.target as Element).closest(".cs-star,.cs-heart")?.getBoundingClientRect();
      const center = target ? local(target.left + target.width / 2, target.top + target.height / 2) : position;
      move(pose.zoom > 1.65 ? home : changeView(pose, frame, 2 / pose.zoom, 0, center, home), true);
      lastTap = null;
    } else lastTap = { at: e.timeStamp, position };
  }
  function reveal(el: HTMLElement, animate: boolean) {
    if (!visible || !frame.width || pose.zoom <= 1 || pointers.size) return;
    const box = el.getBoundingClientRect(),
      at = local(box.x + box.width / 2, box.y + box.height / 2);
    if (Math.abs(at.x) > frame.width / 2 - 24 || Math.abs(at.y) > frame.height / 2 - 24)
      move(changeView(pose, frame, 1, 0, at, home), animate);
  }
  function focus(e: FocusEvent) {
    const el = e.target as HTMLElement;
    if (el.matches(".cs-star:focus-visible,.cs-heart:focus-visible")) reveal(el, false);
  }
  // Ramener dans le champ l’étape que SINA vient de rejoindre si le suivi est actif.
  const selection = new MutationObserver(() => {
    const active = field.querySelector<HTMLButtonElement>(".cs-star[aria-pressed=true]");
    if (active) reveal(active, true);
    refresh();
  });
  selection.observe(field, { subtree: true, attributeFilter: ["aria-pressed"] });
  const resize = new ResizeObserver(() => {
    if (!field.clientWidth || !field.clientHeight) return;
    frame.width = field.clientWidth;
    frame.height = field.clientHeight;
    pose = restore();
    paint(false);
  });
  resize.observe(field);
  spin(false);
  paint(false);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  field.addEventListener("pointerdown", down, options);
  field.addEventListener("pointermove", drag, options);
  field.addEventListener("pointerup", up, options);
  field.addEventListener("pointercancel", up, options);
  field.addEventListener("lostpointercapture", up, options);
  field.addEventListener("wheel", wheel, { ...options, passive: false });
  field.addEventListener("click", tap, { ...options, capture: true });
  field.addEventListener("focusin", focus, options);
  field.addEventListener("keydown", keyboard, options);
  toolbar.addEventListener("click", control, options);
  toolbar.addEventListener("keydown", keyboard, options);
  return {
    show,
    refresh,
    destroy() {
      controller.abort();
      selection.disconnect();
      resize.disconnect();
      labels.disconnect();
      cancelAnimationFrame(raf);
      field.removeAttribute("data-drag");
    },
  };
}
