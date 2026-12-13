/** Les étoiles suivent l'état réel du projet. Aucune action, génération ou publication dans ce test. */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { branches, liveBranch, defaultBranch } from "@/components/studio/constellation-state";
import { arms, core, pathThrough, projectPoint, routeTo, still } from "@/components/studio/constellation-geometry";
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
  it("dessine des ramifications dès le démarrage et éclaire chaque détour jusqu’à la bonne étape", () => {
    expect(Object.keys(arms)).toHaveLength(9);
    expect(Object.values(arms).filter((arm) => arm.from === 0)).toHaveLength(3);
    expect(routeTo(6)).toEqual([core, arms[4].at, ...arms[5].via!, arms[5].at, arms[6].at]);
    expect(routeTo(8)).toEqual([...routeTo(7), arms[8].at]);
    const lengths = Object.values(arms).map(({ from, at, via = [] }) => {
      const points = [arms[from]?.at ?? core, ...via, at];
      return points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
    });
    expect(Math.max(...lengths)).toBeGreaterThan(3 * Math.min(...lengths));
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
    const stars = Object.values(arms).flatMap(({ at, via = [], satellites }) => [at, ...via, ...satellites]);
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

describe("Constellation de SINA", () => {
  it("affiche les neuf étapes nommées et le projet au centre, sans progression ou dépense fictive", async () => {
    const pid = project(await account());
    const data = dashboardOf(pid)!;
    const before = one("SELECT COUNT(*) n FROM ai_calls");
    const html = renderToStaticMarkup(h(ProjectConstellation, { data }));
    expect(html.match(/data-node=/g)).toHaveLength(9);
    expect(html.match(/data-from="0"/g)).toHaveLength(3);
    expect(html).toContain('class="cs-project">' + data.name);
    for (const s of data.steps) expect(html.replaceAll("&#x27;", "'")).toContain(s.fr);
    expect(html).not.toContain("SINA y travaille");
    expect(html).not.toContain('class="cs-primary"');
    expect(html).not.toContain('class="cs-small-star"');
    expect(one("SELECT COUNT(*) n FROM ai_calls")).toEqual(before);
    expect(branches(data).every((b) => b.state === "later")).toBe(true);
    expect(renderToStaticMarkup(h(AgentUiProvider, { enabled: true, children: h(ProjectConstellation, { data }) }))).toContain(
      'aria-controls="syna-panel"',
    );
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
        data: await sharp({ create: { width: 72, height: 72, channels: 3, background: name.startsWith("A") ? "red" : "blue" } })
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
