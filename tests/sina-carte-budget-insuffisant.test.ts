/**
 * Essai réel du 18 novembre 2026 (Atelier Vasco) : la carte de la création du site a été confirmée alors que le budget
 * d'IA du mois de la cliente ne couvrait plus son plafond ; la création s'est arrêtée en route (4,48 € dépensés pour
 * rien). Le budget restant doit couvrir le plafond AVANT la carte ; sinon rien n'est lancé ni payé, et SINA le dit au
 * client (en pourcentages, jamais en euros). Sans IA.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("la carte de prix : le budget du mois doit couvrir le plafond", async () => {
  const { run } = await import("@/lib/db");
  const { account } = await import("./conversation209-fixtures");
  const { balance } = await import("@/lib/billing");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { budgetInsuffisant } = await import("@/lib/syna-agent/loop");
  const fr = <R,>(fn: () => R) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  it("assez de budget : rien n'est dit ; pas assez : pas lancé, rien de payé, la recharge est proposée, sans euros", async () => {
    const u = await account();
    run("UPDATE wallets SET monthly_allowance = 43000000, monthly_used = 37000000, topup_balance = 0, reserved = 0, reserved_topup = 0 WHERE user_id = ?", u.id);
    expect(balance(u.id, null).available).toBe(6_000_000);
    expect(await fr(() => budgetInsuffisant(u.id, null, 5_000_000))).toBeNull();
    const msg = await fr(() => budgetInsuffisant(u.id, null, 16_180_000));
    expect(msg).toMatch(/^Pas lancé, rien n'est payé/);
    expect(msg).toMatch(/recharger l'IA de son projet \(Mon compte\)/);
    expect(msg).toMatch(/%/);
    expect(msg).not.toMatch(/€/);
  });

  it("le site entier se reprend sans rien repayer : son coût probable, avec une marge, suffit pour partir ; la carte dit qu'il en restera peu", async () => {
    const { confirmationText } = await import("@/lib/syna-agent/loop");
    const { siteQuoteFor, relanceQuote } = await import("@/lib/syna-agent/custom-theme/site-job");
    const { customPhotoDeps } = await import("@/lib/syna-agent/custom-theme/tools");
    customPhotoDeps.unit = () => 150_000;
    try {
      const q = siteQuoteFor({ sections: 104, sectionsUsual: 80, photos: 34, photosUsual: 26 } as never);
      expect([q.seReprend, relanceQuote(q, 1_000_000).seReprend]).toEqual([true, true]);
    } finally { delete customPhotoDeps.unit; }
    // Une boutique de quatre produits au forfait « Créer », après sa marque : 17,23 € probables, 25,84 € au plus, 19,95 € devant elle.
    const u = await account();
    run("UPDATE wallets SET monthly_allowance = 28750000, monthly_used = 8800000, topup_balance = 0, reserved = 0, reserved_topup = 0 WHERE user_id = ?", u.id);
    expect(await fr(() => budgetInsuffisant(u.id, null, 25_840_000, 17_230_000))).toMatch(/^Pas lancé/);
    expect(await fr(() => budgetInsuffisant(u.id, null, 25_840_000, 17_230_000, true))).toBeNull();
    expect(await fr(() => budgetInsuffisant(u.id, null, 25_840_000, 17_800_000, true))).toMatch(/^Pas lancé, rien n'est payé/);
    const est = { label: "ton site entier", maxMicro: 25_840_000, probableMicro: 17_230_000, seReprend: true }, outil = { name: "site.create", description: "" } as never;
    expect(await fr(() => confirmationText(outil, {}, { conversationId: "x" } as never, u.id, null, est))).not.toMatch(/il en restera peu/); // sans projet, rien à dire de plus
  });

  it("la vérification passe avant la carte de prix, pour tout travail payant", () => {
    const src = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    const i = src.indexOf("const manque = budgetInsuffisant(r.user_id, r.project_id, est.maxMicro, annonceDuDevis(est));"), j = src.indexOf('return askConfirmation(r, t, parsed.data, tctx, "cost", est.maxMicro, est);');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(j);
  });
});
