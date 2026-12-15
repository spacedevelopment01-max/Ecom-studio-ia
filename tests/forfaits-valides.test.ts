/**
 * Le lot des forfaits (15 décembre 2026, accord écrit du propriétaire : « oui », puis « la formule à l'année je veux ») :
 * un test par point. Prix 69 / 99 / 169 € (690 / 990 / 1 690 € à l'année) depuis une seule source ; 1 / 2 / 3
 * publications par jour ; 0 / 1 / 2 campagnes préparées par mois ; budget d'IA 50 % puis 40 % ; 0 / 3 / 6 vidéos par mois,
 * un seul compteur pour l'Atelier et SINA ; 2 / 3 / 4 identités ; blog compté retiré ; calendrier de 7 / 30 / 90 jours
 * gardé (« oui » du propriétaire au retour) ;
 * cartes au contenu validé seulement. L'appel de départ est gardé, tel qu'avant le lot (« L'appel de départ est retiré
 * ca je veux le garder ») ; le blog reste compris avec Développer et Dominer, sans nombre fixe (« on grade les blog »),
 * avec sa ligne sur leurs cartes (« oui »).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createUser } from "@/lib/auth";
import { id, now, run } from "@/lib/db";
import { PLANS, PLAN_IDS } from "@/lib/plans";
import { grantProjectPlan } from "./communication-choice-fixture";

const fixture = async (plan: "creer" | "vendre" | "dominer") => {
  const user = await createUser(`forfaits-valides-${id()}@example.test`, "motdepasse-test-valides", "Test");
  const pid = id();
  run("INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)", pid, user.id, "Projet de test", now(), now());
  grantProjectPlan(pid, plan);
  return { user, pid };
};
const fichiers = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(path.join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []));

describe("le lot des forfaits validés", () => {
  it("1. prix : 69 / 99 / 169 € par mois, 690 / 990 / 1 690 € à l'année, une seule source ; aucun ancien prix écrit en dur", () => {
    expect(PLAN_IDS.map((p) => PLANS[p].price)).toEqual([{ month: 69, year: 690 }, { month: 99, year: 990 }, { month: 169, year: 1690 }]);
    // L'accueil avec le ciel lit ses prix dans plans.ts ; le paiement aussi.
    expect(fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8")).toContain("prix: PLANS.dominer.price.month");
    expect(fs.readFileSync("src/lib/payments.ts", "utf8")).toContain("plan.price[billing]");
    // Plus aucun message qui cite un ancien prix de forfait.
    const anciens = /\b(49|89|129) ?€ par mois|€(49|89|129) per month|Dominer \(129/;
    for (const f of fichiers("src")) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(anciens);
  });

  it("2. publications en images : 1, 2 et 3 par jour", () => {
    expect(PLAN_IDS.map((p) => PLANS[p].postsPerDay)).toEqual([1, 2, 3]);
  });

  it("3. campagnes préparées : 0, 1 et 2 par mois ; la publicité ouvre à Développer ; une campagne reprise n'est pas recomptée", async () => {
    const gates = await import("@/lib/plan-gates");
    const { planAllowsAds } = await import("@/lib/plan-entitlements");
    expect(PLAN_IDS.map((p) => PLANS[p].campaigns)).toEqual([0, 1, 2]);
    expect(PLAN_IDS.map((p) => planAllowsAds(p))).toEqual([false, true, true]);
    const camp = (pid: string, at = now(), status = "draft") => run("INSERT INTO campaigns (id,project_id,name,objective,networks,status,brief,plan,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id(), pid, "C", "", "[]", status, "{}", "{}", at, at);
    const v = await fixture("vendre");
    expect(() => gates.assertCampaignSlot(null, v.pid)).not.toThrow();
    camp(v.pid);
    expect(() => gates.assertCampaignSlot(null, v.pid)).toThrow(/1 campagne préparée par mois/);
    // Une campagne d'un mois passé ne compte pas ce mois-ci.
    const v2 = await fixture("vendre");
    camp(v2.pid, now() - 40 * 86_400_000, "archived");
    expect(() => gates.assertCampaignSlot(null, v2.pid)).not.toThrow();
    const d = await fixture("dominer");
    camp(d.pid); expect(() => gates.assertCampaignSlot(null, d.pid)).not.toThrow();
    camp(d.pid); expect(() => gates.assertCampaignSlot(null, d.pid)).toThrow(/2 campagnes préparées par mois/);
    const c = await fixture("creer");
    expect(() => gates.assertCampaignSlot(null, c.pid)).toThrow();
    // Reprendre une campagne archivée ne passe plus par le compteur.
    expect(fs.readFileSync("src/lib/campaigns/manual.ts", "utf8")).not.toMatch(/old\.status==='archived'&&b\.status!=='archived'\)assertCampaignSlot/);
  });

  it("4. budget d'IA : 50 % du HT le premier mois, puis 40 % ; à l'année, le même budget par mois qu'au mois", async () => {
    const { monthlyAllowanceMicro, EUR } = await import("@/lib/billing");
    const cree = Date.UTC(2026, 11, 15);
    const s = { status: "active" as const, plan: "dominer" as const, billing: "month" as const, created_at: cree };
    expect(monthlyAllowanceMicro(s, cree)).toBe(Math.floor(0.5 * (169 / 1.2) * EUR));
    expect(monthlyAllowanceMicro(s, Date.UTC(2027, 0, 15))).toBe(Math.floor(0.4 * (169 / 1.2) * EUR));
    expect(monthlyAllowanceMicro({ ...s, billing: "year" }, cree)).toBe(monthlyAllowanceMicro(s, cree));
    expect(monthlyAllowanceMicro({ ...s, billing: "year" }, Date.UTC(2027, 3, 15))).toBe(monthlyAllowanceMicro(s, Date.UTC(2027, 3, 15)));
  });

  it("5. vidéos : 0, 3 et 6 par mois, un seul compteur pour l'Atelier et SINA", async () => {
    const { noterVideoDeSina, videosFaitesDuMois } = await import("@/lib/videos-du-mois");
    const { plafondDuProjet } = await import("@/lib/atelier/service");
    const { VIDEOS_ATELIER_PAR_MOIS } = await import("@/lib/atelier/prix");
    expect(PLAN_IDS.map((p) => PLANS[p].videosParMois)).toEqual([0, 3, 6]);
    expect(VIDEOS_ATELIER_PAR_MOIS).toEqual({ creer: 0, vendre: 3, dominer: 6 });
    const v = await fixture("vendre");
    expect(plafondDuProjet(v.user.id, v.pid)).toMatchObject({ inclus: 3, faites: 0, restantes: 3 });
    noterVideoDeSina(v.pid, "run-1"); noterVideoDeSina(v.pid, "run-1"); noterVideoDeSina(v.pid, "run-2");
    expect(videosFaitesDuMois(v.pid, 0)).toBe(2);
    // Les vidéos de SINA comptent dans l'Atelier, et inversement : une seule limite.
    expect(plafondDuProjet(v.user.id, v.pid)).toMatchObject({ inclus: 3, faites: 2, restantes: 1 });
    noterVideoDeSina(v.pid, "run-3");
    const { assertVideoAtelier } = await import("@/lib/atelier/service");
    expect(() => assertVideoAtelier(v.user.id, v.pid)).toThrow(/3 vidéos du mois/);
    // SINA vérifie le même compteur avant de filmer, et compte une vidéo au premier plan filmé par l'IA.
    const engine = fs.readFileSync("src/lib/video-v2/engine.ts", "utf8");
    expect(engine).toContain("videosRestantes(plan, faites) <= 0");
    expect(engine).toContain("if (stats.generated > 0) noterVideoDeSina(p.id, runId);");
  });

  it("6. identités : 2, 3 et 4, lues dans plans.ts par le choix des esquisses ; plus de directions artistiques", async () => {
    const { ROUTES_BY_PLAN } = await import("@/lib/syna-agent/brand-routes");
    const { esquissesAChoisir } = await import("@/lib/syna-agent/logo-graphistes");
    expect(PLAN_IDS.map((p) => PLANS[p].identites)).toEqual([2, 3, 4]);
    expect(ROUTES_BY_PLAN).toEqual({ creer: 2, vendre: 3, dominer: 4 });
    expect(PLAN_IDS.map((p) => esquissesAChoisir(p))).toEqual([2, 3, 4]);
    for (const p of PLAN_IDS) expect(PLANS[p]).not.toHaveProperty("artDirections");
  });

  it("7. retirés : les articles de blog comptés ; le calendrier de 7, 30 et 90 jours est gardé comme avant le lot", async () => {
    expect(PLAN_IDS.map((p) => PLANS[p].calendarDays)).toEqual([7, 30, 90]);
    for (const p of PLAN_IDS) expect(PLANS[p].quotas).not.toHaveProperty("blog");
    const { assertCalendarDays } = await import("@/lib/plan-gates");
    const c = await fixture("creer");
    expect(() => assertCalendarDays(null, c.pid, 8)).toThrow(/7 jours/);
    const page = fs.readFileSync("src/app/page.tsx", "utf8"), pricing = fs.readFileSync("src/components/pricing.tsx", "utf8"), blog = fs.readFileSync("src/components/studio/tab-blog.tsx", "utf8");
    for (const s of [page, pricing]) { expect(s).not.toMatch(/quotas\.blog/); }
    expect(blog).not.toMatch(/t\(`?\$?\{?[^)]*articles par mois|Il vous reste \$\{left\}/);
    expect(blog).not.toContain("access.left");
  });

  it("7 bis. l'appel de départ est gardé comme avant le lot : 1 h à 60 € (Créer), 30 € (Développer), offert pour Dominer", async () => {
    expect([PLANS.creer.callPrice, PLANS.vendre.callPrice, PLANS.dominer.callPrice]).toEqual([60, 30, null]);
    expect([PLANS.creer.freeFirstCall, PLANS.vendre.freeFirstCall, PLANS.dominer.freeFirstCall]).toEqual([false, false, true]);
    const { quoteCall } = await import("@/lib/appointments");
    const c = await fixture("creer"), v = await fixture("vendre"), d = await fixture("dominer");
    expect(quoteCall(c.user.id, c.pid)).toMatchObject({ state: "available", priceCents: 6000, free: false });
    expect(quoteCall(v.user.id, v.pid)).toMatchObject({ state: "available", priceCents: 3000, free: false });
    expect(quoteCall(d.user.id, d.pid)).toMatchObject({ state: "available", priceCents: 0, free: true });
    // Le même texte qu'avant, sur l'accueil et l'écran des rendez-vous.
    const page = fs.readFileSync("src/app/page.tsx", "utf8"), calls = fs.readFileSync("src/components/studio/calls.tsx", "utf8");
    expect(page).toContain("la première heure est offerte, une seule fois.");
    expect(calls).toContain("Un seul appel d’une heure par compte, à réserver quand vous le souhaitez ; il ne revient pas chaque mois.");
  });

  it("8. les cartes : le contenu validé, et rien d'autre", async () => {
    const { planLines } = await import("@/components/pricing");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const React = await import("react");
    const t = <T,>(fr: T) => fr;
    const texte = (p: (typeof PLAN_IDS)[number]) => planLines(PLANS[p], t).map((l) => renderToStaticMarkup(React.createElement(React.Fragment, null, l.text)).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'"));
    expect(texte("creer")).toEqual(["Sans prix de création", "Votre site sur mesure, et SINA chaque jour", "2 identités de marque proposées", "Calendrier 7 jours · 1 publication par jour", "Un appel de départ de 1 h : 60 €"]);
    expect(texte("vendre")).toEqual(["Sans prix de création", "Votre site sur mesure, et SINA chaque jour", "3 identités de marque proposées", "Calendrier 30 jours · 2 publications par jour", "3 vidéos par mois", "1 campagne de publicité préparée par mois", "Articles de blog écrits par SINA", "Un appel de départ de 1 h : 30 €"]);
    expect(texte("dominer")).toEqual(["Sans prix de création", "Votre site sur mesure, et SINA chaque jour", "4 identités de marque proposées", "Calendrier 90 jours · 3 publications par jour", "6 vidéos par mois", "2 campagnes de publicité préparées par mois", "Articles de blog écrits par SINA", "1 heure d'accompagnement offerte (une seule fois)"]);
    const src = fs.readFileSync("src/components/pricing.tsx", "utf8");
    // L'interrupteur « Annuel, 2 mois offerts », « Sans engagement », les noms, les accroches et « Notre recommandation » restent.
    for (const garde of ['t("2 mois offerts", "2 months free")', 't("Sans engagement", "No commitment")', "{p.name[lang]}", "{p.pitch[lang]}", 't("Notre recommandation", "Our recommendation")']) expect(src).toContain(garde);
    // Décisions du propriétaire (15 décembre 2026) : les cartes vouvoient ; la pastille « 1 projet inclus par
    // abonnement » revient sur chaque carte, aux deux styles, comme avant le lot.
    expect(src.split('t("1 projet inclus par abonnement", "1 project included per subscription")').length - 1).toBe(2);
    const cartes = src.slice(src.indexOf("export function planLines"), src.indexOf("/** Prix affiché d'un forfait. */")) + src.slice(src.indexOf("export function PricingCards"), src.indexOf("export function CompareTable"));
    for (const fr of [...cartes.matchAll(/t\(\s*[`"]([^`"]*)[`"]/g)].map((m) => m[1])) expect(fr).not.toMatch(/\b(Ton|ton|Ta|ta|Tes|tes|tu|Tu|toi)\b/);
  });

  it("9. CLAUDE.md dit l'état réel et la formule à l'année validée", () => {
    const c = fs.readFileSync("CLAUDE.md", "utf8");
    expect(c).not.toContain("code a encore 49, 89 et 129 €");
    expect(c).toContain("« la formule à l'année je veux »");
    expect(c).toContain("690 €, 990 € et 1 690 €");
  });
});
