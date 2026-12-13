/** Les étoiles suivent l'état réel du projet. Aucune action, génération ou publication dans ce test. */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { branches, liveBranch, liveBranches, defaultBranch, sectionFor } from "@/components/studio/constellation-state";
import {
  arms,
  core,
  pathThrough,
  projectPoint,
  routeTo,
  satellitePaths,
  routeBetween,
  travelTime,
  still,
} from "@/components/studio/constellation-geometry";
import {
  changeView,
  fit,
  home,
  maxZoom,
  minZoom,
  pairGesture,
  projectSky,
  shortAngle,
} from "@/components/studio/sky-camera";
import { questions, ConstellationDetail } from "@/components/studio/constellation-detail";
import { ConstellationSky } from "@/components/studio/constellation-sky";
import { enqueue, publicJob } from "@/lib/jobs";
import { ProjectConstellation } from "@/components/studio/project-constellation";
import { AgentUiProvider } from "@/components/studio/agent-ui-context";
import { dashboardOf } from "@/lib/syna-agent/dashboard";
import { account, project } from "./conversation209-fixtures";
import { createProduct, updateProduct } from "@/lib/products/catalog";
import { id, now, one, run } from "@/lib/db";
import { changeVisual } from "@/lib/syna-agent/visual-memory";
import { loadProject } from "@/lib/projects";
import { saveAsset } from "@/lib/library";
import sharp from "sharp";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("Géométrie de la constellation", () => {
  it("relie les neuf étapes au centre par des rayons directs, de longueurs et d’angles variés", () => {
    expect(Object.keys(arms)).toHaveLength(9);
    const lengths: number[] = [],
      angles: number[] = [];
    for (const [key, { at }] of Object.entries(arms)) {
      expect(routeTo(Number(key))).toEqual([core, at]);
      const dx = at[0] - core[0],
        dy = at[1] - core[1];
      lengths.push(Math.hypot(dx, dy));
      angles.push(Math.atan2(dy, dx));
    }
    expect(new Set(lengths.map((v) => Math.round(v))).size).toBe(9);
    expect(Math.max(...lengths)).toBeGreaterThan(3 * Math.min(...lengths));
    angles.sort((a, b) => a - b);
    const gaps = angles.map((angle, i) => (angles[i + 1] ?? angles[0] + 2 * Math.PI) - angle);
    expect(Math.min(...gaps)).toBeGreaterThan(Math.PI / 12);
    expect(Math.max(...gaps)).toBeGreaterThan(2 * Math.min(...gaps));
  });

  it("fait pousser les petites étoiles depuis leur étape en gardant les créations précédentes en place", () => {
    for (const [key, { at, satellites }] of Object.entries(arms)) {
      const n = Number(key);
      const points = satellites.flat();
      expect(points.length).toBeGreaterThan(0);
      expect(satellitePaths(n, 0)).toEqual([]);
      for (let count = 1; count <= points.length + 1; count++) {
        const paths = satellitePaths(n, count);
        for (const branch of paths) {
          expect(branch[0]).toBe(at);
          expect(branch).not.toContain(core);
        }
        expect(paths.flatMap((path) => path.slice(1))).toEqual(points.slice(0, count));
      }
    }
  });

  it("fait passer SINA par le centre entre deux étapes distinctes", () => {
    const points = [core, ...Object.values(arms).map((a) => a.at)];
    for (const [from, start] of points.entries())
      for (const [to, end] of points.entries()) {
        const path = routeBetween(from, to);
        if (from && to && from !== to) expect(path).toEqual([start, core, end]);
        expect(path[0]).toBe(start);
        expect(path.at(-1)).toBe(end);
        expect(new Set(path).size).toBe(path.length);
        expect(routeBetween(to, from)).toEqual([...path].reverse());
        expect(travelTime(path)).toBeGreaterThanOrEqual(750);
        expect(travelTime(path)).toBeLessThanOrEqual(2100);
      }
  });

  it("ancre le projet et sépare les plans en gardant les traits attachés aux cibles", () => {
    const view = { x: 1, y: -1 };
    const drift = (n: number) => projectPoint(arms[n].at, view)[0] - arms[n].at[0];
    expect(projectPoint(core, view)).toEqual(projectPoint(core, still));
    expect(drift(7)).toBeGreaterThan(Math.abs(drift(4)));
    expect(drift(4)).toBeLessThan(0);
    for (const [key, { at }] of Object.entries(arms)) {
      const route = routeTo(Number(key));
      const [x, y] = projectPoint(at, view);
      expect(pathThrough(route, view).startsWith(pathThrough([core], view) + " L")).toBe(true);
      expect(pathThrough(route, view).endsWith(" L" + Number(x.toFixed(2)) + " " + Number(y.toFixed(2)))).toBe(true);
    }
  });

  it("garde les étoiles visibles et les cibles distinctes aux limites du déplacement", () => {
    const stars = Object.values(arms).flatMap(({ at, satellites }) => [at, ...satellites.flat()]);
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const view = { x, y };
        for (const p of stars) {
          const [u, v] = projectPoint(p, view);
          expect(u > 0 && u < 1000 && v > 0 && v < 1000).toBe(true);
        }
        const buttons = [core, ...Object.values(arms).map((arm) => arm.at)].map((p) => projectPoint(p, view));
        for (const [i, [u, v]] of buttons.entries())
          for (const [a, b] of buttons.slice(i + 1)) {
            // Les zones de sélection de 44 pixels doivent rester distinctes sur un téléphone.
            expect(
              Math.max((Math.abs(a - u) * 320 * 0.95) / 1000, (Math.abs(b - v) * 470 * 0.72) / 1000),
            ).toBeGreaterThanOrEqual(44);
          }
      }
  });
});

describe("Navigation dans le ciel", () => {
  it("conserve le centre et les neuf étoiles principales pendant un tour à 100 %", () => {
    for (const [width, height] of [
      [266, 314],
      [650, 400],
      [1380, 330],
      [710, 1050],
    ]) {
      const frame = { width, height };
      for (let i = 0; i <= 72; i++) {
        const angle = (i * Math.PI) / 36,
          pose = changeView(home, frame, 1, angle),
          scale = fit(angle, frame);
        expect(projectSky(still, pose, scale)).toEqual(still);
        for (const {
          at: [x, y],
        } of Object.values(arms)) {
          const p = projectSky({ x: (x / 1000 - 0.5) * width, y: (y / 1000 - 0.5) * height }, pose, scale);
          expect(Math.abs(p.x)).toBeLessThan(width / 2);
          expect(Math.abs(p.y)).toBeLessThan(height / 2);
        }
      }
    }
  });

  it("garde le même point sous deux doigts qui tournent, s’écartent et se déplacent", () => {
    const frame = { width: 360, height: 525 };
    const a = pairGesture({ x: -40, y: -4 }, { x: 80, y: -4 });
    const b = pairGesture({ x: -12, y: -90 }, { x: -12, y: 126 });
    const pose = changeView(home, frame, b.distance / a.distance, b.angle - a.angle, a.center, b.center);
    expect(pose.angle).toBeCloseTo(Math.PI / 2);
    expect(pose.zoom).toBeCloseTo(1.8);
    const p = projectSky(a.center, pose, pose.zoom * fit(pose.angle, frame));
    expect(p.x).toBeCloseTo(b.center.x);
    expect(p.y).toBeCloseTo(b.center.y);
    expect(pairGesture(a.center, a.center).distance).toBeGreaterThan(0);
  });

  it("borne le déplacement, recentre au dézoom et ne rembobine pas les tours précédents", () => {
    const frame = { width: 640, height: 400 };
    const far = { x: 1e5, y: -1e5 };
    const zoom = changeView(home, frame, 10, 0, home, far);
    expect(zoom.zoom).toBe(maxZoom);
    expect(zoom.x).toBeLessThanOrEqual((frame.width * zoom.zoom) / 2);
    expect(zoom.y).toBeGreaterThanOrEqual((-frame.height * zoom.zoom) / 2);
    expect(changeView(zoom, frame, 0.001, 0)).toEqual({ ...home, zoom: minZoom });
    expect(shortAngle(20 * Math.PI - 0.03)).toBeCloseTo(-0.03);
  });
});

describe("Constellation de SINA", () => {
  it("affiche les neuf étapes nommées et le projet au centre, sans progression ou dépense fictive", async () => {
    const pid = project(await account());
    const data = dashboardOf(pid)!;
    const before = one("SELECT COUNT(*) n FROM ai_calls");
    const html = renderToStaticMarkup(h(ProjectConstellation, { data }));
    expect(html.match(/data-node=/g)).toHaveLength(9);
    expect(html.match(/data-from="0"/g)).toHaveLength(9);
    for (const s of data.steps) expect(html).toContain('data-from="0" data-to="' + s.n + '"');
    expect(html).toContain('class="cs-project">' + data.name);
    for (const s of data.steps) expect(html.replaceAll("&#x27;", "'")).toContain(s.fr);
    expect(html).not.toContain("SINA y travaille");
    expect(html).not.toContain('class="cs-stream"');
    expect(html).not.toContain('class="cs-comet"');
    for (const key of ["left", "right", "orbit", "in", "out", "reset"]) expect(html).toContain('data-control="' + key + '"');
    expect(html).not.toContain('class="cs-primary"');
    expect(html).not.toContain('class="cs-small-star"');
    expect(one("SELECT COUNT(*) n FROM ai_calls")).toEqual(before);
    expect(branches(data).every((b) => b.state === "later")).toBe(true);
    expect(
      renderToStaticMarkup(h(AgentUiProvider, { enabled: true, children: h(ProjectConstellation, { data }) })),
    ).toContain('aria-controls="syna-panel"');
  });
  it("montre le mouvement uniquement pour une tâche identifiée avec bail actif, même après la livraison", () => {
    const job = { type: "social.v2.produce", status: "running", alive: true };
    expect(liveBranch([job])?.phase).toBe(7);
    expect(liveBranch([{ ...job, type: "syna.site" }])?.phase).toBe(5);
    expect(liveBranch([{ ...job, type: "syna.point-du-mois" }])?.phase).toBe(9);
    expect(
      liveBranch([
        { ...job, type: "syna.agent" },
        { ...job, type: "ads.v2" },
      ])?.phase,
    ).toBe(8);
    expect(
      liveBranch([
        { ...job, alive: false },
        { ...job, type: "syna.agent" },
        { ...job, status: "paused" },
        { ...job, status: "queued" },
      ]),
    ).toBeNull();
  });
  it("suit la tâche la plus ancienne et garde les autres branches en activité", async () => {
    const running = { status: "running", alive: true };
    const plan = { ...running, type: "syna.posts.plan", id: "a", startedAt: 9, progress: 0.43 };
    const site = { ...running, type: "syna.product.gallery", id: "b", startedAt: 12 };
    const tasks = [
      site,
      { ...plan, type: "social.v2.produce", startedAt: 14 },
      plan,
      { ...site, alive: false, type: "ads.v2" },
    ];
    const work = liveBranches(tasks);
    expect(work.map((w) => w.phase)).toEqual([7, 5]);
    expect(work).toEqual(liveBranches([...tasks].reverse()));
    expect(work[0].progress).toBe(0.43);
    expect(work[1].progress).toBeUndefined();
    const data = dashboardOf(project(await account()))!;
    const sky = (selection: number) =>
      renderToStaticMarkup(
        h(ConstellationSky, {
          nodes: branches(data),
          selected: selection,
          data,
          work,
          select: vi.fn(),
          reset: vi.fn(),
          description: "info",
        }),
      );
    for (const n of [2, 5, 7]) {
      const html = sky(n);
      expect(html.match(/SINA y travaille<\/span>/g)).toHaveLength(2);
      expect(html).toContain('data-destination="7"');
      expect(html.match(/class="cs-stream"/g)).toHaveLength(2);
      expect(html).toContain('data-phase="7"');
      expect(html).toContain('data-phase="5"');
      expect(html).not.toContain('data-phase="8"');
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    }
  });

  it("utilise la destination du visuel ou du montage sans exposer la demande privée", async () => {
    const user = await account();
    const job = enqueue({ userId: user.id, projectId: project(user), type: "social.v2.produce" });
    for (const [type, request, phase] of [
      ["video.v2.render", { as: "ad" }, 8],
      ["video.v2.render", { as: "post" }, 7],
      ["image.ai_post", { as: "ad" }, 8],
      ["image.v2", { support: "brand" }, 2],
      ["image.v2", { support: "product_page" }, 5],
      ["image.v2", { support: "social" }, 7],
      ["image.v2", { support: "inconnu" }, 9],
    ] as const) {
      const payload = JSON.stringify({ request: { ...request, text: "PRIVÉ" } });
      const view = publicJob({ ...job, type, status: "running", locked_until: now() + 10000, payload });
      expect(liveBranch([view])?.phase).toBe(phase);
      expect(JSON.stringify(view)).not.toContain("PRIVÉ");
      expect(liveBranch([{ ...view, alive: false }])).toBeNull();
    }
    expect(publicJob(job)).not.toHaveProperty("mediaTarget");
  });

  it("propose neuf demandes distinctes et ne donne aucun accès aux espaces verrouillés", async () => {
    const data = dashboardOf(project(await account()))!;
    const nodes = branches(data);
    expect(new Set(questions.map((q) => q[0])).size).toBe(nodes.length);
    expect(sectionFor(nodes[3].step, true)).toBe("produit");
    expect(sectionFor(nodes[3].step, false)).toBe("catalogue");
    for (const node of nodes) {
      const render = (building: boolean) =>
        renderToStaticMarkup(
          h(AgentUiProvider, {
            enabled: true,
            children: h(ConstellationDetail, {
              data: { ...data, building },
              node,
              describe: "info",
              close: vi.fn(),
              discuss: vi.fn(),
            }),
          }),
        );
      const locked = render(true);
      expect(locked).not.toContain('href="/studio/');
      expect(locked).toContain('href="#sina-phase-' + node.step.n + '"');
      expect(locked).toContain("Préparer cette question");
      expect(locked).toContain(questions[node.step.n - 1][0]);
      if (node.step.n === 7) expect(render(false)).toContain('/calendrier"');
    }
  });

  it("éclaire le bon support et sa photo, retire la photo écartée, et éteint l'alerte après correction", async () => {
    const user = await account(),
      pid = project(user);
    async function photo(name: string) {
      return saveAsset({
        name,
        origin: "generated",
        role: "packshot",
        projectId: pid,
        userId: user.id,
        mime: "image/png",
        data: await sharp({
          create: { width: 72, height: 72, channels: 3, background: name.startsWith("A") ? "red" : "blue" },
        })
          .png()
          .toBuffer(),
      });
    }
    const a = await photo("Abricot.png"),
      b = await photo("Myrtille.png");
    createProduct(pid, { title: "Myrtille", price: 890, images: [{ assetId: b.id, alt: "Myrtille" }] });
    const p = createProduct(pid, { title: "Abricot", price: 790, images: [{ assetId: a.id, alt: "Abricot" }] });
    const post = id();
    run(
      "INSERT INTO posts(id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES(?,?,'instagram','image','draft','Les fruits de la Drôme','Abricot à 7,90 €',?,?)",
      post,
      pid,
      now(),
      now(),
    );
    updateProduct(pid, p.id, { price: 690 });
    const data = dashboardOf(pid)!;
    expect(data.alertPhotos).toEqual({ [p.id]: a.id });
    const list = branches(data);
    expect(list.filter((b) => b.state === "conflict").map((b) => b.step.n)).toEqual([4, 7]);
    expect(defaultBranch(list, data).step.n).toBe(7);
    const html = renderToStaticMarkup(h(ProjectConstellation, { data }));
    expect(html).toContain("Les fruits de la Drôme");
    expect(html).toContain('class="cs-preview"');
    changeVisual(loadProject(pid), { assetId: a.id, version: a.version, choice: "exclude", reason: "Palette dépassée" });
    expect(dashboardOf(pid)!.alertPhotos).toEqual({});
    run("UPDATE posts SET caption='Abricot à 6,90 €' WHERE id=?", post);
    expect(branches(dashboardOf(pid)!).some((b) => b.state === "conflict")).toBe(false);
  });
});
