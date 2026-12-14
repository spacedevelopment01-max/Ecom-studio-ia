import { useEffect, useRef, type RefObject } from "react";
import { pathThrough, projectPoint, still, type Camera, type Geometry, type Point } from "./constellation-geometry";
import { bindSky } from "./sky-interaction";
import { home, type Pose } from "./sky-camera";

type Feature = { el: SVGPathElement; path: readonly Point[] };

// La projection dépend linéairement de la caméra. Calculer le décalage une seule
// fois par étoile puis déplacer tout le champ avec deux variables CSS.
export function position(at: Point) {
  const [x, y] = at;
  const [u, v] = projectPoint(at, { x: 1, y: 1 });
  return {
    left: "calc(" + x / 10 + "% + var(--pan-x, 0) * " + (u - x) / 10 + "%)",
    top: "calc(" + y / 10 + "% + var(--pan-y, 0) * " + (v - y) / 10 + "%)",
  };
}

// La projection déplace ensemble les boutons, leurs libellés, les segments et la lumière de SINA.
// Aucune mise à jour de la conversation ou de l'état React pendant le déplacement de la caméra.
export function useSkyView(paused: boolean, memory?: RefObject<Pose>, covered = false, geometry?: Geometry) {
  const local = useRef(home);
  const field = useRef<HTMLDivElement>(null);
  const features = useRef(new Set<Feature>());
  const eye = useRef<Camera>(still);
  const elapsed = useRef(0);

  function attach(item: Feature) {
    const set = features.current;
    set.add(item);
    draw(item, eye.current);
    return () => {
      set.delete(item);
    };
  }

  useEffect(() => {
    if (!field.current) return;
    const root = field.current;
    function paint(view: Camera) {
      eye.current = view;
      for (const f of features.current) draw(f, view);
      root.style.setProperty("--pan-x", view.x.toFixed(4));
      root.style.setProperty("--pan-y", view.y.toFixed(4));
      controls.refresh();
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const controls = bindSky(root, eye, memory ?? local, paused, reduce, geometry);
    let inView = false,
      hovering = false,
      pointer: Camera | null = null,
      raf = 0,
      prev = 0;
    const orbit = (now: number) => {
      // Au repos le déplacement est lent, inutile de recalculer tous les tracés à 120 Hz.
      if (!pointer && prev && now - prev < 32) {
        raf = requestAnimationFrame(orbit);
        return;
      }
      const delta = prev ? Math.min(60, now - prev) : 16;
      prev = now;
      if (!pointer) elapsed.current += delta / 1000;
      const target = pointer ?? { x: Math.sin(elapsed.current * 0.41) * 0.56, y: Math.sin(elapsed.current * 0.61) * 0.37 };
      const mix = 1 - Math.exp(-delta / 230);
      const old = eye.current;
      paint({ x: old.x + (target.x - old.x) * mix, y: old.y + (target.y - old.y) * mix });
      if (pointer && Math.hypot(pointer.x - eye.current.x, pointer.y - eye.current.y) < 0.003) {
        raf = 0;
        prev = 0;
        return;
      }
      raf = requestAnimationFrame(orbit);
    };
    function sync() {
      const visible = !covered && inView && !document.hidden;
      root.toggleAttribute("data-offscreen", !visible);
      controls.show(visible);
      const run = visible && !paused && !hovering && !reduce.matches;
      if (!run) {
        cancelAnimationFrame(raf);
        raf = prev = 0;
        if (reduce.matches) paint(still);
      } else if (!raf) raf = requestAnimationFrame(orbit);
    }
    function move(e: PointerEvent) {
      if (e.buttons || e.pointerType !== "mouse" || paused || reduce.matches) return;
      // L'étoile reste sous le pointeur le temps de lire son nom ou de cliquer.
      hovering = e.target instanceof Element && !!e.target.closest("button");
      if (hovering) {
        sync();
        return;
      }
      const box = root.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const axis = (v: number) => Math.max(-1, Math.min(1, 2 * v - 1));
      pointer = { x: axis((e.clientX - box.left) / box.width), y: axis((e.clientY - box.top) / box.height) };
      sync();
    }
    function leave() {
      hovering = false;
      pointer = null;
      sync();
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(root);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    sync();
    return () => {
      cancelAnimationFrame(raf);
      controls.destroy();
      observer.disconnect();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
    };
  }, [paused, memory, covered, geometry]);

  return {
    field,
    line: (path: readonly Point[]) => (el: SVGPathElement | null) => (el ? attach({ el, path }) : undefined),
  };
}

function draw(item: Feature, view: Camera) {
  item.el.setAttribute("d", pathThrough(item.path, view));
}
