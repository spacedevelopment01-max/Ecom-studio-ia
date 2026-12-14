/** Les étoiles suivent l'état réel du projet. Aucune action, génération ou publication dans ce test. */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { branches, liveBranch, liveBranches, defaultBranch, sectionFor } from "@/components/studio/constellation-state";
import { questions, ConstellationDetail } from "@/components/studio/constellation-detail";
import { CielDuProjet } from "@/components/studio/ciel/ciel-du-projet";
import { formeDe } from "@/lib/ciel/forme";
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

describe("Constellation de SINA", () => {
  it("affiche les neuf étapes nommées et le projet au centre, sans progression ou dépense fictive", async () => {
    const pid = project(await account());
    const data = dashboardOf(pid)!;
    const before = one("SELECT COUNT(*) n FROM ai_calls");
    const html = renderToStaticMarkup(h(ProjectConstellation, { data }));
    expect(html.match(/data-node=/g)).toHaveLength(9);
    // Le moteur du ciel de l'accueil dessine la constellation : une toile, neuf étoiles-boutons, le nom au cœur.
    expect(html).toContain('class="ciel ciel-projet"');
    expect(html).toContain("<canvas");
    expect(html).toContain(data.name.replaceAll("'", "&#x27;"));
    for (const s of data.steps) expect(html.replaceAll("&#x27;", "'")).toContain(s.fr);
    expect(html).not.toContain("SINA y travaille");
    expect(html).not.toContain('class="cs-stream"');
    expect(html).not.toContain('class="cs-comet"');
    for (const label of ["Zoomer", "Dézoomer", "Recentrer la vue", "Tourner à gauche", "Tourner à droite"]) expect(html).toContain('aria-label="' + label + '"');
    expect(html).not.toContain('class="cs-primary"');
    expect(html).not.toContain("data-satellite");
    expect(one("SELECT COUNT(*) n FROM ai_calls")).toEqual(before);
    expect(branches(data).every((b) => b.state === "later")).toBe(true);
    expect(
      renderToStaticMarkup(h(AgentUiProvider, { enabled: true, children: h(ProjectConstellation, { data }) })),
    ).toContain('aria-controls="syna-panel"');
  });
  it("ne simule aucune tâche quand la marque est à valider ou que le client est en train de répondre", async () => {
    const data = dashboardOf(project(await account()))!;
    for (const status of ["review", "doing"] as const) {
      const steps = data.steps.map((s) => s.n === 2 ? { ...s, status } : s);
      const html = renderToStaticMarkup(h(ProjectConstellation, { data: { ...data, current: 2, building: true, started: true, steps } }));
      expect(html).not.toContain("SINA y travaille");
      expect(html).not.toContain("data-ici=");
      if (status === "review") expect(html).toContain("À valider</small>");
    }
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
        h(CielDuProjet, {
          id: data.projectId, nom: data.name, forme: formeDe(data.projectId), couleurs: null,
          nodes: branches(data), selected: selection, work,
          select: vi.fn(), reset: vi.fn(),
          ambiance: { heure: "nuit", moments: [], aurore: false }, satellites: [], vie: {}, allumees: null, interieur: {},
        }),
      );
    for (const n of [2, 5, 7]) {
      const html = sky(n);
      // SINA va sur l'étoile de la tâche la plus ancienne ; les deux étapes en travail le disent.
      expect(html.match(/SINA y travaille<\/small>/g)).toHaveLength(2);
      expect(html).toContain('data-etoile="7" data-node="7" data-etat="avenir" data-memory-state="later" data-ici=""');
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
      expect(html).toContain(`data-etoile="${n}"`);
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
