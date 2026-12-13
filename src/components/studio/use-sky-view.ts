import { useEffect, useRef } from "react";
import { pathThrough, projectPoint, still, type Camera, type Point } from "./constellation-geometry";

type Feature = { el: HTMLElement; at: Point } | { el: SVGPathElement; path: readonly Point[] };

// La projection déplace ensemble les boutons, leurs libellés, les segments et la lumière de SINA.
// Aucune mise à jour de la conversation ou de l'état React pendant le déplacement de la caméra.
export function useSkyView(paused: boolean) {
  const field = useRef<HTMLDivElement>(null);
  const features = useRef(new Set<Feature>());
  const eye = useRef<Camera>(still);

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
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false,
      hovering = false,
      pointer: Camera | null = null,
      raf = 0,
      elapsed = 0,
      prev = 0;
    const orbit = (now: number) => {
      const delta = prev ? Math.min(60, now - prev) : 16;
      prev = now;
      elapsed += delta / 1000;
      const target = pointer ?? { x: Math.sin(elapsed * 0.41) * 0.56, y: Math.sin(elapsed * 0.61) * 0.37 };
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
      const run = inView && !document.hidden && !paused && !hovering && !reduce.matches;
      if (!run) {
        cancelAnimationFrame(raf);
        raf = prev = 0;
        if (reduce.matches) paint(still);
      } else if (!raf) raf = requestAnimationFrame(orbit);
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse" || paused || reduce.matches) return;
      // L'étoile reste sous le pointeur le temps de lire son nom ou de cliquer.
      hovering = e.target instanceof Element && !!e.target.closest("button");
      if (hovering) {
        sync();
        return;
      }
      const box = root.getBoundingClientRect();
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
      observer.disconnect();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
    };
  }, [paused]);

  return {
    field,
    pin: (at: Point) => (el: HTMLElement | null) => (el ? attach({ el, at }) : undefined),
    line: (path: readonly Point[]) => (el: SVGPathElement | null) => (el ? attach({ el, path }) : undefined),
  };
}

function draw(item: Feature, view: Camera) {
  if ("path" in item) item.el.setAttribute("d", pathThrough(item.path, view));
  else {
    const [x, y] = projectPoint(item.at, view);
    item.el.style.left = (x / 10).toFixed(3) + "%";
    item.el.style.top = (y / 10).toFixed(3) + "%";
  }
}
