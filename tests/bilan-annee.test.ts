/**
 * LE BILAN DE L'ANNÉE (23 décembre 2026) : à partir du premier anniversaire du projet, ses vrais chiffres, chacun avec sa source ; un
 * chiffre illisible est dit « non disponible » avec sa raison, un chiffre compté en partie est dit « au moins ». Compté une fois, puis
 * gardé : ce qui s'efface ensuite ne le change plus. Aucun appel à l'IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { account, emptySpend, project } from "./conversation209-fixtures";
import { all, id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { ensureSiteTables } from "@/lib/sites/store";
import { compterVue } from "@/lib/sites/visites";
import { mesuresDeps } from "@/lib/suivi/mesures";
import { bilanDeLAnnee, periodeDeLAnnee, preparerLesBilans, tranches } from "@/lib/suivi/bilan-annee";
import { Feuille } from "@/components/studio/ciel/bilan-annee";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), en = <T,>(fn: () => T) => runWithLang({ ui: "en", content: "en" }, fn);
/** Créé le 14 décembre 2025 ; on est le matin de son premier anniversaire. */
const NE = Date.UTC(2025, 11, 14, 9), ANNIV = Date.UTC(2026, 11, 14, 9), JOUR = 86_400_000;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: ANNIV }); mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; });
afterEach(() => { vi.useRealTimers(); delete mesuresDeps.shopify; delete mesuresDeps.woo; delete mesuresDeps.fetch; });

const depart = async (genre: "products" | "services" = "services", ne = NE) => {
  vi.setSystemTime(ne); const u = await account(), pid = project(u, genre) as string; vi.setSystemTime(ANNIV);
  run("UPDATE projects SET created_at=? WHERE id=?", ne, pid);
  return { u, pid, p: () => loadProject(pid) };
};
const enLigne = (pid: string, uid: string, at: number, pages = 9) => { ensureSiteTables(); const x = id(); run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,(SELECT COUNT(*)+1 FROM site_publications WHERE project_id=?),'t','h','f','c','ready',?,10,'m','o',?)", x, pid, uid, pid, pages, at); run("INSERT INTO site_live_history (id, project_id, publication_id, action, user_id, at) VALUES (?,?,?,'publish',?,?)", id(), pid, x, uid, at); };
const demande = (pid: string, at: number) => { ensureSiteTables(); run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id(), pid, "pub", "s", "/contact", "{}", "a@b.fr", "h", at, 0, "contact"); };
const parue = (pid: string, at: number, groupe: string | null = null) => run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,group_id,published_at,created_at,updated_at) VALUES('v2',?,?,'instagram','image','published','t','c','','[]',?,?,?,?)", id(), pid, groupe, at, at, at);
const point = (pid: string, month: string, chiffres: object[]) => run("INSERT INTO syna_points_du_mois(project_id,month,empreinte,point_json,updated_at) VALUES(?,?,?,?,1)", pid, month, "e", JSON.stringify({ month, chiffres }));
const ligne = (b: NonNullable<Awaited<ReturnType<typeof bilanDeLAnnee>>>, cle: string) => b.lignes.find((l) => l.cle === cle);
const ici = (s: string | null | undefined) => (s ?? "").replace(/[\u00a0\u202f]/g, " ");
const annonces = (pid: string) => all<{ title: string; lien: string | null }>("SELECT title, lien FROM notifications WHERE project_id=?", pid);

describe("l'année du projet", () => {
  it("va du jour de sa création à la veille de son anniversaire, même né un 29 février", () => {
    expect(periodeDeLAnnee(NE, 1)).toEqual({ du: "2025-12-14", au: "2026-12-13", fin: "2026-12-14" });
    expect(periodeDeLAnnee(NE, 2)).toEqual({ du: "2026-12-14", au: "2027-12-13", fin: "2027-12-14" });
    expect(periodeDeLAnnee(Date.UTC(2028, 1, 29, 12), 1)).toEqual({ du: "2028-02-29", au: "2029-02-28", fin: "2029-03-01" });
    const t = tranches("2025-12-14", "2026-12-13");
    expect(t).toHaveLength(13);
    expect(t[0]).toEqual({ month: "2025-12", du: "2025-12-14", au: "2025-12-31", entier: false });
    expect(t[1]).toMatchObject({ month: "2026-01", entier: true }); expect(t[12]).toMatchObject({ au: "2026-12-13", entier: false });
  });
  it("n'existe pas avant le premier anniversaire", async () => {
    const { p } = await depart();
    expect(await fr(() => bilanDeLAnnee(p(), 1, ANNIV - 2 * JOUR))).toBeNull();
    expect(await fr(() => bilanDeLAnnee(p(), 2, ANNIV))).toBeNull();
  });
});

describe("ses vrais chiffres", () => {
  it("chacun avec sa source ; ce qui ne se lit pas est dit, avec sa raison ; gardé une fois pour toutes", async () => {
    const { u, pid, p } = await depart(), avant = emptySpend();
    enLigne(pid, u.id, NE + 20 * JOUR, 7); enLigne(pid, u.id, NE + 200 * JOUR, 12);
    for (const j of [30, 90, 300, 364.5]) demande(pid, NE + j * JOUR);
    demande(pid, ANNIV + 60_000); // le jour même : c'est déjà l'année suivante
    parue(pid, NE + 40 * JOUR, "g"); parue(pid, NE + 40 * JOUR, "g"); parue(pid, NE + 50 * JOUR); parue(pid, ANNIV + 1000);
    compterVue(pid, "/", NE + 60 * JOUR); compterVue(pid, "/", NE + 61 * JOUR); compterVue(pid, "/", ANNIV + JOUR);
    for (const j of [10, 100, 101]) run("INSERT INTO theme_versions(id,project_id,number,spec,summary,author,created_at) VALUES(?,?,?,'{}','','user',?)", id(), pid, j, NE + j * JOUR);
    // Décembre 2026 n'est pas fini : il appartient à l'année suivante, jamais « manqué » dans celle-ci.
    for (const [m, cible, lu, atteint] of [["2026-10", 4, 6, 1], ["2026-11", 10, 5, null], ["2026-12", 9, 2, null]] as const) run("INSERT INTO objectifs_du_mois(project_id,month,but,cible,lu,atteint_at,created_at,updated_at) VALUES(?,?,'demandes',?,?,?,1,1)", pid, m, cible, lu, atteint);
    const b = (await fr(() => bilanDeLAnnee(p(), 1)))!;
    expect([b.du, b.au]).toEqual(["14 décembre 2025", "13 décembre 2026"]);
    const dit = Object.fromEntries(b.lignes.filter((l) => l.texte !== null).map((l) => [l.cle, l.texte]));
    expect(dit).toEqual({ publications: "2", demandes: "4", visites: "2", objectifs: "1 sur 2", pages: "12", changements: "3" });
    for (const l of b.lignes) expect(l.texte === null ? l.raison : l.source, l.cle).toBeTruthy();
    expect(ligne(b, "pages")!.source).toBe("ton site, mis en ligne 2 fois");
    expect(ligne(b, "commandes")).toMatchObject({ texte: null, raison: "aucune boutique reliée dont je puisse lire les commandes" });
    expect(ligne(b, "encaisse")).toMatchObject({ texte: null, raison: "aucun devis ni aucune facture dans Gestion" });
    // Douze lunes, une par mois ; vide quand il n'avait pas d'objectif.
    expect([b.mois.length, b.mois[0].month, b.mois[11].month]).toEqual([12, "2025-12", "2026-11"]);
    expect(b.mois.filter((m) => m.part !== null)).toEqual([{ month: "2026-10", part: 1, atteint: true }, { month: "2026-11", part: 0.5, atteint: false }]);
    // Effacé depuis : le bilan de l'année, lui, ne change plus. Et il se lit dans l'autre langue.
    run("DELETE FROM site_requests WHERE project_id=?", pid);
    vi.setSystemTime(ANNIV + 40 * JOUR);
    expect(ligne((await fr(() => bilanDeLAnnee(p(), 1)))!, "demandes")!.texte).toBe("4");
    const a = (await en(() => bilanDeLAnnee(p(), 1)))!;
    expect(ligne(a, "demandes")).toMatchObject({ libelle: "requests received", texte: "4", source: "your site's forms" });
    expect(a.du).toBe("14 December 2025");
    expect(emptySpend()).toEqual(avant);
  });
  it("les pages sont celles du site en ligne au bout de l'année : un site retiré n'en a plus, un site remis en ligne les retrouve", async () => {
    const { u, pid, p } = await depart(), geste = (action: string, at: number) => run("INSERT INTO site_live_history (id, project_id, publication_id, action, user_id, at) VALUES (?,?,?,?,?,?)", id(), pid, action === "unpublish" ? null : all<{ id: string }>("SELECT id FROM site_publications WHERE project_id=? ORDER BY number LIMIT 1", pid)[0].id, action, u.id, at);
    const lire = async () => { run("DELETE FROM bilans_annee WHERE project_id=?", pid); return ligne((await fr(() => bilanDeLAnnee(p(), 1)))!, "pages")!; };
    enLigne(pid, u.id, NE + 20 * JOUR, 7); enLigne(pid, u.id, NE + 60 * JOUR, 12); geste("unpublish", NE + 300 * JOUR);
    expect(await lire()).toMatchObject({ texte: null, raison: "ton site n'est pas en ligne par le Studio" });
    geste("restore", NE + 310 * JOUR); // la première version, celle de sept pages
    expect(await lire()).toMatchObject({ texte: "7", source: "ton site, mis en ligne 2 fois" });
    geste("unpublish", ANNIV + JOUR); // retiré après l'anniversaire : l'année, elle, ne change pas
    expect((await lire()).texte).toBe("7");
  });
  it("des demandes déjà effacées : les points du mois les rendent ; sans eux, « au moins »", async () => {
    const { u, pid, p } = await depart();
    enLigne(pid, u.id, NE + JOUR); demande(pid, NE + 300 * JOUR);
    vi.setSystemTime(ANNIV + 80 * JOUR); // compté en retard : décembre, janvier et février sont effacés
    point(pid, "2026-01", [{ cle: "demandes", valeur: 5 }]); point(pid, "2026-02", [{ cle: "demandes", valeur: 2 }]);
    const d = ligne((await fr(() => bilanDeLAnnee(p(), 1)))!, "demandes")!;
    expect(d.texte).toBe("au moins 8"); // 5 + 2 + 1 ; décembre 2025, effacé et sans point, manque
    expect(d.source).toContain("les mois qui se lisent encore");
  });
  it("une boutique Shopify ne laisse relire que soixante jours : ce qu'on ne lit plus n'est jamais dit zéro", async () => {
    const { pid, p } = await depart("products");
    const { shopifyAppDeps } = await import("@/lib/integrations/shopify-app"), { encrypt } = await import("@/lib/secrets");
    mesuresDeps.shopify = () => ({ id: "c", external_id: "b.myshopify.com", access_token: encrypt("jeton"), scopes: "read_orders" } as never);
    let muette = false;
    shopifyAppDeps.fetch = (async (_u: string, o: { body: string }) => {
      if (muette) return new Response("{}", { status: 500 });
      const du = /created_at:>=(\d{4}-\d{2}-\d{2})/.exec(o.body)![1], n = du >= "2026-10-16" ? 3 : 0;
      return new Response(JSON.stringify({ data: { orders: { nodes: Array.from({ length: n }, () => ({ cancelledAt: null, totalPriceSet: { shopMoney: { amount: "10.50", currencyCode: "EUR" } } })), pageInfo: { hasNextPage: false } } } }), { status: 200 });
    }) as never;
    try {
      muette = true;
      expect(ligne((await fr(() => bilanDeLAnnee(p(), 1)))!, "commandes")).toMatchObject({ texte: null, raison: "ta boutique Shopify n'a pas répondu ; je réessaie" });
      muette = false; point(pid, "2026-09", [{ cle: "commandes", valeur: 20 }, { cle: "montant", libelle: "montant des commandes (EUR)", valeur: 400 }]);
      // Une boutique muette se redemande, une fois par heure au plus.
      expect(ligne((await fr(() => bilanDeLAnnee(p(), 1)))!, "commandes")!.texte).toBeNull();
      vi.setSystemTime(ANNIV + 2 * 3_600_000);
      const b = (await fr(() => bilanDeLAnnee(p(), 1)))!;
      expect(ligne(b, "commandes")!.texte).toBe("au moins 26"); // septembre (point du mois), puis novembre et décembre
      expect(ici(ligne(b, "montant")!.texte)).toBe("au moins 463 €");
      expect(ligne(b, "commandes")!.source).toBe("ta boutique Shopify ; les mois qui se lisent encore");
    } finally { delete shopifyAppDeps.fetch; }
  });
});

describe("le matin de l'anniversaire", () => {
  it("il est compté et annoncé une seule fois, à partir de huit heures ; jamais sans forfait, ni comme une nouvelle un mois après", async () => {
    const a = await depart(), sans = await depart(), vieux = await depart("services", NE - 60 * JOUR);
    run("UPDATE subscriptions SET status='canceled' WHERE project_id=?", sans.pid);
    await preparerLesBilans(Date.UTC(2026, 11, 14, 5)); // 6 h à Paris
    expect(annonces(a.pid)).toEqual([]);
    await preparerLesBilans(ANNIV); await preparerLesBilans(ANNIV + 600_000);
    expect(annonces(a.pid)).toEqual([{ title: "SIMULATION — lot A a un an : ton bilan de l'année est prêt", lien: "pilote?bilan=1" }]);
    // SINA le sait la même semaine ; le mois d'après, elle n'en parle plus.
    const { ceQuiBouge } = await import("@/lib/syna-agent/cerveau/moment");
    expect(fr(() => ceQuiBouge("fil", a.pid, null, ANNIV)).join("\n")).toContain("Son projet a un an cette semaine : son bilan de l'année");
    expect(fr(() => ceQuiBouge("fil", vieux.pid, null, ANNIV)).join("\n")).not.toContain("bilan de l'année");
    expect(annonces(sans.pid)).toEqual([]); expect(annonces(vieux.pid)).toEqual([]);
    expect(all("SELECT 1 FROM bilans_annee WHERE project_id=?", vieux.pid)).toHaveLength(1);
  });
});

describe("la feuille à lire et à imprimer", () => {
  it("montre chaque chiffre avec sa source, une lune par mois, et dit « non disponible »", async () => {
    const { u, pid, p } = await depart(); enLigne(pid, u.id, NE + JOUR); demande(pid, NE + 30 * JOUR);
    run("INSERT INTO objectifs_du_mois(project_id,month,but,cible,lu,atteint_at,created_at,updated_at) VALUES(?,'2026-10','demandes',4,6,1,1,1)", pid);
    const b = (await fr(() => bilanDeLAnnee(p(), 1)))!, vu = renderToStaticMarkup(h(Feuille, { b, nom: "Copeau", image: "" }));
    expect(vu).toContain("Un an ensemble"); expect(vu).toContain("Du 14 décembre 2025 au 13 décembre 2026");
    expect(vu).toMatch(/demandes reçues<\/dt><dd[^>]*>1<\/dd><dd[^>]*>les formulaires de ton site/);
    expect(vu).toMatch(/commandes et leur montant<\/span> : non disponible <span[^>]*>\(aucune boutique reliée/);
    expect(vu.match(/<li class="flex min-w-0 flex-1 flex-col/g)).toHaveLength(12);
    expect(vu).toContain("octobre 2026 : objectif atteint");
    expect(now()).toBe(ANNIV);
  });
});
