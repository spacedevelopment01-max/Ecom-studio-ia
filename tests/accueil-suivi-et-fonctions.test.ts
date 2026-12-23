/**
 * L'accueil fini (22 décembre 2026) : le suivi des tâches complet, un repère d'espace qui ne parle que de son espace, les
 * dates en mots, l'écran des fonctions (rien d'allumé tout seul). Aucun appel d'IA, aucun réseau.
 */
import fs from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ user: null as null | { id: string; role: string } }));
vi.mock("@/lib/auth", async (original) => ({ ...(await original<object>()), currentUser: async () => session.user, requireUser: async () => session.user, requireAdmin: async () => { if (session.user?.role !== "admin") throw new (await import("@/lib/auth")).HttpError(403, "Réservé"); return session.user; } }));
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/pilote", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));

import { all, id, now, one, run } from "@/lib/db";
import { account, project } from "./conversation209-fixtures";
import { ETAT_DE_TACHE, ouVoirLaTache, raisonDeLArret, repriseDe, dureeDeTache } from "@/lib/suivi-taches";
import { etapeDeLEspace, projectProgress } from "@/lib/project-progress";
import { avisAngle } from "@/lib/avis-angle";
import { marquerNouveauteVue, nouveautesVues } from "@/lib/ciel/nouveautes-vues";
import { SuiviDuProjet, jourEnMots, moisEnMots } from "@/components/studio/suivi-du-projet";

const tache = (u: string, p: string, o: { type?: string; status?: string; parent?: string | null; at?: number; error?: string }) => {
  const jid = id(), at = o.at ?? now();
  run("INSERT INTO jobs(id,user_id,project_id,parent_id,type,label,payload,status,error,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,?,'{}',?,?,?,?,?,?)", jid, u, p, o.parent ?? null, o.type ?? "image.single", "Une image", o.status ?? "done", o.error ?? null, at, at, at, at);
  return jid;
};

describe("le suivi des tâches", () => {
  it("l'historique : seulement ses tâches finies, sans sous-tâche ni tour de conversation, page par page", async () => {
    const u = await account(), pid = project(u) as string, autre = await account(), pid2 = project(autre) as string;
    session.user = { id: u.id, role: "client" };
    const mere = tache(u.id, pid, { at: 1000 });
    tache(u.id, pid, { parent: mere }); tache(u.id, pid, { type: "syna.agent" }); tache(u.id, pid, { status: "running" }); tache(autre.id, pid2, {});
    for (let i = 0; i < 16; i++) tache(u.id, pid, { at: 2000 + i, status: i % 2 ? "failed" : "cancelled" });
    const { GET } = await import("@/app/api/projects/[id]/jobs/route");
    const lire = async (n: number) => (await GET(new Request(`http://x/api/projects/${pid}/jobs?historique=1&page=${n}`), { params: Promise.resolve({ id: pid }) } as never)).json() as Promise<{ jobs: { id: string; result?: unknown }[]; suite: boolean }>;
    const a = await lire(0), b = await lire(1);
    expect(a.jobs).toHaveLength(15); expect(a.suite).toBe(true); expect(a.jobs[0]).not.toHaveProperty("result");
    expect(b.jobs).toHaveLength(2); expect(b.suite).toBe(false); expect(b.jobs.at(-1)!.id).toBe(mere);
  });
  it("chaque état a ses mots, un arrêt a sa raison, jamais un texte de machine", () => {
    for (const s of ["queued", "running", "paused", "blocked", "done", "failed", "cancelled"]) expect(ETAT_DE_TACHE[s as "done"].mots[0]).toMatch(/^[A-ZÉ]/);
    expect(raisonDeLArret({ status: "failed", error: "Le modèle a refusé la photo." }, "fr")).toBe("Le modèle a refusé la photo.");
    for (const e of ["TypeError: x is undefined", "fetch failed", "at run (/app/x.js:12:4)", '{"error":1}']) expect(raisonDeLArret({ status: "failed", error: e }, "fr")).toBe("Le Studio n'a pas pu la terminer. Ce qui était déjà fini est gardé.");
    expect(raisonDeLArret({ status: "done" }, "fr")).toBeNull();
    expect([repriseDe("syna.brand", "failed"), repriseDe("image.single", "failed"), repriseDe("image.single", "done")]).toEqual(["sina", "relancer", null]);
    expect([ouVoirLaTache("image.single"), ouVoirLaTache("syna.site"), ouVoirLaTache("inconnu")]).toEqual(["images", "boutique", null]);
    expect([dureeDeTache(0, 30_000, "fr"), dureeDeTache(0, 14 * 60_000, "fr"), dureeDeTache(0, 80 * 60_000, "fr")]).toEqual(["moins d'une minute", "14 min", "1 h 20 min"]);
  });
  it("la promesse d'un autre lot a disparu, et la fenêtre se ferme au clavier", () => {
    const shell = fs.readFileSync("src/components/studio/syna-shell.tsx", "utf8"), barre = fs.readFileSync("src/components/studio/shell.tsx", "utf8");
    expect(shell).not.toMatch(/arrivera avec le lot/); expect(shell).toContain("<SuiviTaches");
    expect(barre).toContain("useFermeture(open"); expect(barre).not.toMatch(/Prochaine étape|MobileNav/);
  });
});

describe("le repère de chaque espace", () => {
  it("ne nomme que ce qui manque ici, jamais l'étape d'un autre onglet", () => {
    const p = projectProgress({ business: "products", product: { questions: [] }, missingActivity: 0, brand: null, theme: null, counts: {}, posts: {} } as never);
    const manque = p.steps.find((s) => !s.done)!;
    expect(etapeDeLEspace(p, manque.tab)?.id).toBe(manque.id);
    expect(etapeDeLEspace(p, "fichiers")).toBeNull();
  });
});

describe("les bandeaux", () => {
  const etat = (o: object) => ({ scope: "project", active: { inputDigest: "a" }, analysis: { inputDigest: "a" }, alignment: [], ...o }) as never;
  const post = (o: object = {}) => ({ module: "post", scheduled: true, published: false, aligned: false, ...o });
  it("l'angle ne parle que pour un vrai geste, dans l'onglet où il se fait", () => {
    expect(avisAngle(etat({ alignment: [post(), post({ scheduled: false }), post({ aligned: true })] }), "publications")).toEqual({ genre: "programmees", nombre: 1 });
    expect(avisAngle(etat({ alignment: [post()] }), "catalogue")).toBeNull();
    expect(avisAngle(etat({ alignment: [post({ scheduled: false })] }), "publications")).toBeNull();
    expect(avisAngle(etat({ active: null, alignment: [post()] }), "publications")).toBeNull();
    expect(avisAngle(etat({ analysis: { inputDigest: "b" } }), "publicites")).toEqual({ genre: "informations" });
    expect(fs.readFileSync("src/components/studio/strategy-status.tsx", "utf8")).not.toMatch(/alignés|désalignée|retouche protégée/);
  });
  it("une nouveauté vue l'est pour tout le compte", async () => {
    const u = await account(); expect(nouveautesVues(u.id)).toEqual([]);
    marquerNouveauteVue(u.id, "x"); marquerNouveauteVue(u.id, "x"); expect(nouveautesVues(u.id)).toEqual(["x"]);
  });
});

describe("la journée et le point du mois", () => {
  it("les dates sont en mots, la publication se finit d'ici", () => {
    expect(jourEnMots("2026-12-22", "fr")).toBe("mardi 22 décembre"); expect(moisEnMots("2026-11", "fr")).toBe("novembre 2026");
    const x = { entryId: "e1", time: "18:00", networkLabel: "Instagram", action: "", title: "Le soir", copyText: "Texte", files: [{ kind: "image", href: "/a.jpg", fileName: "a.jpg", thumb: "/t.jpg" }] };
    const html = renderToStaticMarkup(h(SuiviDuProjet, { projectId: "p1", suivi: { journee: { ymd: "2026-12-22", aPublier: [x], enRetard: 0, chiffres: [{ cle: "commandes", libelle: "Commandes", valeur: null, raison: "non disponible" }], message: "Une publication.", vide: false }, point: null } as never }));
    expect(html).toContain("mardi 22 décembre"); expect(html).not.toContain("2026-12-22");
    expect(html).toContain("Copier le texte"); expect(html).toMatch(/data-prendre="true"[^>]*>.*?Prendre l(&#x27;|')image/); expect(html).toContain('src="/t.jpg"'); expect(html).toMatch(/C(&#x27;|')est publié/); expect(html).toContain("/studio/p1/calendrier");
    expect(html).toContain("<details"); // ce qui ne se compte pas est replié, jamais caché
  });
});

describe("Administration › Fonctions", () => {
  it("rien n'est allumé par la lecture ; un geste de l'administrateur allume et éteint, et lui seul", async () => {
    const { GET, POST } = await import("@/app/api/admin/fonctions/route");
    const { stepReady } = await import("@/lib/syna-agent/journey"), { suiviAllume } = await import("@/lib/suivi/reglages");
    const poster = (b: object) => POST(new Request("http://x/api/admin/fonctions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }));
    session.user = { id: "c", role: "client" };
    expect((await GET()).status).toBe(403); expect((await poster({ cle: "etape.9", allumer: true })).status).toBe(403);
    session.user = { id: "a", role: "admin" };
    const avant = all("SELECT key FROM settings").length;
    const { fonctions } = await (await GET()).json() as { fonctions: { cle: string; allumee: boolean; fixe: boolean }[] };
    expect(all("SELECT key FROM settings").length).toBe(avant);
    expect(fonctions.filter((f) => f.allumee && !f.fixe).map((f) => f.cle).sort()).toEqual(["etape.10", "etape.11", "etape.12", "etape.13", "etape.9", "sina.planche.envrai", "suivi.brasDroit", "suivi.demandes", "suivi.devis", "suivi.envoiGeste", "suivi.ficheGoogle", "suivi.journee", "suivi.studioPhoto"]);
    await poster({ cle: "etape.9", allumer: false }); await poster({ cle: "etape.10", allumer: false }); await poster({ cle: "etape.11", allumer: false }); await poster({ cle: "suivi.journee", allumer: false });
    expect([stepReady(9), stepReady(10), stepReady(11), stepReady(12), suiviAllume("journee")]).toEqual([false, false, false, true, false]);
    await poster({ cle: "etape.9", allumer: true }); await poster({ cle: "etape.11", allumer: true }); await poster({ cle: "suivi.journee", allumer: true });
    expect([stepReady(9), stepReady(10), stepReady(11), suiviAllume("journee")]).toEqual([true, false, true, true]);
    await poster({ cle: "etape.9", allumer: false }); await poster({ cle: "etape.11", allumer: false }); await poster({ cle: "suivi.journee", allumer: false });
    expect([stepReady(9), stepReady(11), suiviAllume("journee")]).toEqual([false, false, false]);
    expect((await poster({ cle: "stripe.secretKey", allumer: true })).status).toBe(400);
    expect(one("SELECT 1 FROM settings WHERE key='stripe.secretKey'")).toBeUndefined();
  });
});
