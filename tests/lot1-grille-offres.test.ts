/**
 * Lot 1 (issue #163, action 04) : la grille commerciale décidée (#150, rappelée par #163) est celle que le code
 * applique. Ce test ne crée aucune règle : il relit `plans.ts`, les droits aux thèmes et aux sections et le calcul
 * interne du budget IA, pour qu'un écart futur entre la grille, les écrans et le serveur soit vu tout de suite.
 * Intégration #194 : les droits aux thèmes suivent la décision la plus récente (#190) — plus de familles ni de quota
 * 1/3/tous, des listes par thème et par forfait réglées par Thomas ; tant qu'une liste n'est pas choisie, aucune
 * répartition n'est inventée (tous les thèmes proposés restent ouverts).
 */
import { describe, expect, it } from "vitest";
import { PACKS_FOR_SALE, PLANS, PLAN_IDS, PROJECTS_PER_SUBSCRIPTION, TOPUP_PRICE_EUR, type PlanId } from "../src/lib/plans";
import { planAllowsAds, planAllowsSection, planAllowsTheme, BASE_SECTIONS, ADVANCED_SECTIONS } from "../src/lib/plan-entitlements";
import { ACTIVE_THEMES } from "../src/lib/theme/theme-fit";
import { DEFAULT_THEME_RIGHTS, undecidedPlans } from "../src/lib/theme/theme-rights";
import { EUR, PACK_AI_SHARE, SALES_VAT_RATE, SUBSCRIPTION_AI_SHARE, htEur, monthlyAllowanceMicro } from "../src/lib/billing";

// Forfaits validés par le propriétaire (« Oui je valide comme ça » ; lot des forfaits du 15 décembre 2026, « oui », et
// « la formule à l'année je veux ») : 69 / 99 / 169 €, 690 / 990 / 1 690 € à l'année ; 2/3/4 identités ; 1/2/3 publications
// par jour ; 0/3/6 vidéos et 0/1/2 campagnes par mois.
const GRID: Record<PlanId, { month: number; sections: number; angles: number; posts: number; identites: number; videosParMois: number; campaigns: number; videos: boolean; ads: boolean; aiSections: boolean; pages: boolean; blog: boolean }> = {
  creer: { month: 69, sections: 8, angles: 1, posts: 1, identites: 2, videosParMois: 0, campaigns: 0, videos: false, ads: false, aiSections: false, pages: false, blog: false },
  vendre: { month: 99, sections: 12, angles: 2, posts: 2, identites: 3, videosParMois: 3, campaigns: 1, videos: true, ads: true, aiSections: false, pages: true, blog: true },
  dominer: { month: 169, sections: 20, angles: 5, posts: 3, identites: 4, videosParMois: 6, campaigns: 2, videos: true, ads: true, aiSections: true, pages: true, blog: true },
};

describe("Lot 1 — grille commerciale appliquée par le code", () => {
  it("prix TTC, un projet par abonnement, recharge 10 €, anciens packs plus vendus", () => {
    expect(PLAN_IDS).toEqual(["creer", "vendre", "dominer"]);
    for (const id of PLAN_IDS) {
      expect(PLANS[id].price.month).toBe(GRID[id].month);
      // La formule à l'année, validée le 15 décembre 2026 : 10 mois payés (« 2 mois offerts »).
      expect(PLANS[id].price.year).toBe(GRID[id].month * 10);
    }
    expect(PROJECTS_PER_SUBSCRIPTION).toBe(1);
    expect(TOPUP_PRICE_EUR).toBe(10);
    expect(PACKS_FOR_SALE).toEqual([]);
  });

  it("thèmes : droits par thème et par forfait (#190), sections 8/12/20 de la bibliothèque, angles 1/2/5", () => {
    // Aucune répartition choisie : rien n'est inventé, tous les thèmes proposés restent ouverts à chaque forfait.
    expect(undecidedPlans(DEFAULT_THEME_RIGHTS)).toEqual(["creer", "vendre", "dominer"]);
    for (const id of PLAN_IDS) expect(ACTIVE_THEMES.every((t) => planAllowsTheme(id, t))).toBe(true);
    // Liste réglée pour un forfait : seuls ses thèmes ; les autres forfaits non réglés gardent tout.
    const [first, second] = ACTIVE_THEMES;
    const rights = { plans: { creer: [first], vendre: [first, second] } };
    expect(ACTIVE_THEMES.filter((t) => planAllowsTheme("creer", t, rights))).toEqual([first]);
    expect(ACTIVE_THEMES.filter((t) => planAllowsTheme("vendre", t, rights))).toEqual([first, second]);
    expect(ACTIVE_THEMES.every((t) => planAllowsTheme("dominer", t, rights))).toBe(true);
    expect(planAllowsTheme("dominer", "theme-inexistant")).toBe(false);
    for (const id of PLAN_IDS) {
      const g = GRID[id];
      expect(PLANS[id].librarySections).toBe(g.sections);
      expect(PLANS[id].marketingAngles).toBe(g.angles);
      // Bibliothèque : 8 fonctions de base, 12 avec les avancées ; « 20 » ouvre toute la bibliothèque.
      for (const f of Object.keys(BASE_SECTIONS) as (keyof typeof BASE_SECTIONS)[]) {
        const base = BASE_SECTIONS[f].map((k) => `${f}.${k}`);
        const adv = ADVANCED_SECTIONS[f].map((k) => `${f}.${k}`);
        expect(base).toHaveLength(8);
        expect(base.length + adv.length).toBe(12);
        expect(base.every((k) => planAllowsSection(id, k))).toBe(true);
        expect(adv.every((k) => planAllowsSection(id, k))).toBe(g.sections >= 12);
      }
      // Fonction hors bibliothèque : seulement au forfait qui ouvre toute la bibliothèque ; sections du thème toujours.
      expect(planAllowsSection(id, "catalog.fonction-inconnue")).toBe(g.sections >= 20);
      expect(planAllowsSection(id, "own:hero")).toBe(true);
    }
    expect(planAllowsTheme(null, ACTIVE_THEMES[0])).toBe(false);
    expect(planAllowsSection(null, "catalog.hero")).toBe(false);
  });

  it("publications 1/2/3 par jour, identités 2/3/4, vidéos 0/3/6 et campagnes 0/1/2 par mois, publicité dès le 2e, sections IA au 3e ; calendrier 7/30/90 jours, plus de blog compté par forfait", () => {
    for (const id of PLAN_IDS) {
      const g = GRID[id];
      expect(PLANS[id].postsPerDay).toBe(g.posts);
      expect(PLANS[id].identites).toBe(g.identites);
      expect(PLANS[id].videosParMois).toBe(g.videosParMois);
      expect(PLANS[id].campaigns).toBe(g.campaigns);
      expect(PLANS[id].blog).toBe(g.blog);
      expect(PLANS[id].calendarDays).toBe({ creer: 7, vendre: 30, dominer: 90 }[id]);
      expect(PLANS[id].quotas).not.toHaveProperty("blog");
      expect(PLANS[id].videos !== "none").toBe(g.videos);
      expect(planAllowsAds(id)).toBe(g.ads);
      expect(PLANS[id].aiSections).toBe(g.aiSections);
      expect(PLANS[id].pageModels).toBe(g.pages);
    }
    expect(planAllowsAds(null)).toBe(false);
  });

  it("appel initial unique : 60 € / 30 € / inclus (gardé le 15 décembre 2026)", () => {
    expect(PLANS.creer.callPrice).toBe(60);
    expect(PLANS.vendre.callPrice).toBe(30);
    expect(PLANS.dominer.freeFirstCall).toBe(true);
    expect(PLANS.creer.freeFirstCall || PLANS.vendre.freeFirstCall).toBe(false);
    for (const id of PLAN_IDS) expect(PLANS[id]).not.toHaveProperty("artDirections");
  });

  it("budget interne caché : 50 % du HT le premier mois, puis 40 % ; à l'année, le même budget par mois qu'au mois ; 50 % du HT d'une recharge (TVA 20 %)", () => {
    expect(SALES_VAT_RATE).toBe(0.2);
    expect(SUBSCRIPTION_AI_SHARE).toBe(0.4);
    expect(PACK_AI_SHARE).toBe(0.5);
    for (const id of PLAN_IDS) {
      const micro = monthlyAllowanceMicro({ status: "active", plan: id, billing: "month" });
      expect(micro).toBe(Math.floor(0.4 * (GRID[id].month / 1.2) * EUR));
      expect(micro / EUR).toBeLessThanOrEqual(0.4 * htEur(GRID[id].month));
    }
    // Le premier mois de l'abonnement : 50 %.
    const cree = Date.UTC(2026, 11, 15);
    for (const id of PLAN_IDS) expect(monthlyAllowanceMicro({ status: "active", plan: id, billing: "month", created_at: cree }, cree)).toBe(Math.floor(0.5 * (GRID[id].month / 1.2) * EUR));
    // Le mois suivant : 40 %.
    expect(monthlyAllowanceMicro({ status: "active", plan: "vendre", billing: "month", created_at: cree }, Date.UTC(2027, 0, 15))).toBe(Math.floor(0.4 * (99 / 1.2) * EUR));
    // À l'année : le même budget par mois que la formule au mois du même forfait (le premier mois comme les suivants).
    for (const id of PLAN_IDS) {
      expect(monthlyAllowanceMicro({ status: "active", plan: id, billing: "year" })).toBe(monthlyAllowanceMicro({ status: "active", plan: id, billing: "month" }));
      expect(monthlyAllowanceMicro({ status: "active", plan: id, billing: "year", price_cents: GRID[id].month * 1000, created_at: cree }, cree)).toBe(monthlyAllowanceMicro({ status: "active", plan: id, billing: "month", created_at: cree }, cree));
    }
    expect(monthlyAllowanceMicro({ status: "none", plan: "dominer", billing: "month" })).toBe(0);
  });
});
