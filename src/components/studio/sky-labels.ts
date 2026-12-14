import { defaultGeometry, projectPoint, type Camera, type Geometry } from "./constellation-geometry";
import { clamp, projectSky, type Frame, type Pose } from "./sky-camera";

type Box = { x: number; y: number; w: number; h: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x && a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y;

// En vue libre, placer les noms en coordonnées écran. On conserve une position
// tant qu’elle reste libre, puis on essaie les autres côtés de l’étoile.
export function skyLabels(field: HTMLElement, refresh: () => void, { arms, core }: Geometry = defaultGeometry) {
  const labels = Array.from(field.querySelectorAll<HTMLButtonElement>(".cs-star,.cs-heart"), (button) => ({
    button,
    name: button.querySelector<HTMLElement>(".cs-name,.cs-project")!,
    point: arms[Number(button.dataset.node)]?.at ?? core,
    w: 0,
    h: 0,
    side: 0,
  }));
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const label = labels.find((item) => item.name === entry.target);
      if (label) {
        label.w = entry.contentRect.width;
        label.h = entry.contentRect.height;
      }
    }
    refresh();
  });
  for (const l of labels) {
    l.w = l.name.offsetWidth;
    l.h = l.name.offsetHeight;
    observer.observe(l.name);
  }
  function place(pose: Pose, scale: number, frame: Frame, view: Camera) {
    const { width, height } = frame;
    const stars = labels.map((l) => {
      const [u, v] = projectPoint(l.point, view);
      const p = projectSky({ x: width * (u / 1000 - 0.5), y: height * (v / 1000 - 0.5) }, pose, scale);
      const priority =
        l.point === core
          ? 4
          : l.button.matches(":focus-visible,:hover")
            ? 3
            : l.button.getAttribute("aria-pressed") === "true"
              ? 2
              : l.button.hasAttribute("data-running")
                ? 1
                : 0;
      return { l, priority, x: p.x + width / 2, y: p.y + height / 2 };
    });
    const blocks: Box[] = stars.map(({ x, y, l }) => {
      const d = l.point === core ? 17 : 10;
      return { x: x - d, y: y - d, w: d * 2, h: d * 2 };
    });
    for (const { l, priority, x, y } of stars.sort((a, b) => b.priority - a.priority)) {
      const { w, h } = l,
        d = l.point === core ? 24 : 15;
      const candidates = [
        [-w / 2, d],
        [-w / 2, -d - h],
        [d, -h / 2],
        [-d - w, -h / 2],
        [d, 5],
        [-d - w, 5],
        [d, -h - 5],
        [-w - d, -h - 5],
      ];
      let chosen: Box | undefined;
      if (x >= -3 && x <= width + 3 && y >= -3 && y <= height + 3) {
        for (const i of [l.side, 0, 1, 2, 3, 4, 5, 6, 7]) {
          const [dx, dy] = candidates[i];
          const option = { x: clamp(x + dx, 2, width - w - 2), y: clamp(y + dy, 1, height - h - 1), w, h };
          if (blocks.some((b) => overlaps(b, option))) continue;
          chosen = option;
          l.side = i;
          break;
        }
        if (!chosen && priority)
          chosen = { x: clamp(x - w / 2, 2, width - w - 2), y: y + d + h < height ? y + d : y - d - h, w, h };
        // Le nom et l'état d'une étoile restent toujours écrits : sans place libre, la place qui recouvre le moins.
        if (!chosen) {
          let best = Infinity;
          for (const [i, [dx, dy]] of candidates.entries()) {
            const option = { x: clamp(x + dx, 2, width - w - 2), y: clamp(y + dy, 1, height - h - 1), w, h };
            const gene = blocks.reduce((s, b) => s + Math.max(0, Math.min(b.x + b.w, option.x + w) - Math.max(b.x, option.x)) * Math.max(0, Math.min(b.y + b.h, option.y + h) - Math.max(b.y, option.y)), 0);
            if (gene < best) { best = gene; chosen = option; l.side = i; }
          }
        }
      }
      l.name.toggleAttribute("data-crowded", !chosen);
      if (chosen) {
        blocks.push(chosen);
        l.name.style.setProperty("--label-x", (chosen.x - x).toFixed(2) + "px");
        l.name.style.setProperty("--label-y", (chosen.y - y).toFixed(2) + "px");
      }
    }
  }
  return { place, disconnect: () => observer.disconnect() };
}
