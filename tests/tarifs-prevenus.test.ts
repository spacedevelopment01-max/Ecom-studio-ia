/** Le propriétaire est prévenu quatorze jours avant, trois jours avant, puis le jour où les créations s'arrêtent : une fois chacun, jamais avant. */
import { beforeAll, expect, it } from "vitest";
import { all, now, run } from "@/lib/db";
import { setSetting } from "@/lib/settings";
import { PRICE_REVIEW_DAYS } from "@/lib/ai/config";
import { prevenirDesTarifs } from "@/lib/ai/tarifs-a-verifier";
import { createUser } from "@/lib/auth";

const JOUR = 86_400_000;
let admin = "";
const annonces = () => all<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE user_id=? ORDER BY created_at, rowid", admin);
beforeAll(async () => { const u = await createUser(`tarifs-${Date.now()}@example.invalid`, "motdepasse-test", "A"); admin = u.id; run("UPDATE users SET role='admin' WHERE id=?", admin); });

it("rien tant qu'aucun service d'IA n'est réglé, ni quand la vérification est récente", () => {
  setSetting("ai.prices.checkedAt", String(now() - 200 * JOUR));
  expect(prevenirDesTarifs()).toBeNull();
  process.env.ANTHROPIC_API_KEY = "essai";
  setSetting("ai.prices.checkedAt", String(now() - 10 * JOUR));
  expect(prevenirDesTarifs()).toBeNull();
  expect(annonces()).toEqual([]);
});

it("quatorze jours, trois jours, puis l'arrêt ; une fois chacun ; une vérification remet tout à zéro", () => {
  const vus = now();
  setSetting("ai.prices.checkedAt", String(vus));
  const dans = (reste: number) => prevenirDesTarifs(vus + (PRICE_REVIEW_DAYS - reste) * JOUR);
  expect([dans(20), dans(14), dans(9), dans(3), dans(1), dans(0), dans(-5)]).toEqual([null, 14, null, 3, null, 0, null]);
  const a = annonces();
  expect(a.map((x) => x.title)).toEqual(["Tarifs d'IA à vérifier avant 14 jours", "Tarifs d'IA à vérifier avant 3 jours", "Les créations payantes sont en pause"]);
  expect(a[0].body).toContain("Administration › Modèles et tarifs");
  setSetting("ai.prices.checkedAt", String(vus + 91 * JOUR));
  expect(prevenirDesTarifs(vus + 91 * JOUR)).toBeNull();
  delete process.env.ANTHROPIC_API_KEY;
});
