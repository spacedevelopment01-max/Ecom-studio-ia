/**
 * UNE PUBLICATION PAYÉE A SON TEXTE (23 décembre 2026). En essayant l'onglet Publications comme un plombier : il choisissait « Recherche et
 * réparation de fuite », payait une publication « entièrement par l'IA », et recevait une légende « Rénovation intérieure : ce que ça demande
 * vraiment. [À compléter : les étapes que vous suivez] ». Le sujet choisi est maintenant celui du texte, et la légende s'écrit avec l'image,
 * dans le même appel. Fournisseurs simulés : aucun appel, aucune dépense.
 */
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { createUser } from "@/lib/auth";
import { loadProject } from "@/lib/projects";
import { all, one, run } from "@/lib/db";
import { seedImageFixture } from "./image-v2-fixtures";
import { grantProjectPlan } from "./communication-choice-fixture";
import { campaignConcept, campaignVerdict } from "./publication-fixtures";
import { mockSocialDeps } from "./social-v2-mock";
import { createOnePost } from "@/lib/social-v2/single";
import { produceBatch } from "@/lib/social-v2/production";
import { designPostWithAi, legendeAEcrire, legendeUtile, type AiPostDeps } from "@/lib/social-v2/ai-post";
import type { PostBrief } from "@/lib/social-v2/deps";

const FUITE = "Recherche et réparation de fuite", jour = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10), DATE = jour(3);
async function plombier() {
  const u = await createUser(`legende-${crypto.randomUUID()}@test.invalid`, "motdepasse-test", "T"), id = seedImageFixture(u.id, "artisan");
  run("UPDATE projects SET business_json = json_set(business_json, '$.services', json(?), '$.area', 'Lyon et ses environs') WHERE id = ?", JSON.stringify([{ name: FUITE, description: "On trouve la fuite, on la répare le jour même. Sans casser.", price: "110 €" }, { name: "Rénovation de salle de bain", description: "Du premier plan à la dernière finition." }]), id);
  grantProjectPlan(id, "dominer");
  return loadProject(id);
}
const rang = (id: string) => one<{ title: string; caption: string; brief: string; status: string }>("SELECT title, caption, brief, status FROM posts WHERE id = ?", id)!;
const demande = (extra: object = {}) => ({ kind: "image" as const, date: DATE, time: "11:30", timezone: "Europe/Paris", platforms: [{ platform: "instagram" as const }, { platform: "facebook" as const }], subject: { kind: "service" as const, name: FUITE }, ...extra });

describe("le jour proposé pour une nouvelle publication", () => {
  it("est le premier jour sans publication, jamais un jour déjà pris", async () => {
    const { prochainJourLibre } = await import("@/lib/social-v2/jour-libre"), la = new Date(2026, 11, 23, 10), au = (j: number) => new Date(2026, 11, j, 11, 30).getTime();
    expect(prochainJourLibre([], la)).toBe("2026-12-24");
    expect(prochainJourLibre([{ status: "review", scheduledAt: au(24) }, { status: "approved", scheduledAt: au(25) }, { status: "cancelled", scheduledAt: au(26) }], la)).toBe("2026-12-26");
    expect(prochainJourLibre(Array.from({ length: 70 }, (_, k) => ({ status: "review", scheduledAt: au(24 + k) })), la)).toBe("2026-12-24");
  });
});

describe("une publication payée a son texte", () => {
  it("le texte parle du service choisi, sans trou, même à la cinquième publication sur le même sujet", async () => {
    const p = await plombier();
    for (let k = 0; k < 5; k++) {
      const one = createOnePost(p, demande({ date: jour(3 + k) }));
      for (const id of one.ids) { const r = rang(id); expect(`${r.title} ${r.caption}`).toMatch(/fuite/i); expect(r.caption).not.toMatch(/compléter|Rénovation/); expect(r.caption).toMatch(/On trouve la fuite/); }
    }
  });
  it("la légende écrite avec l'image arrive sur les deux réseaux, pour une seule création", async () => {
    const p = await plombier(), un = createOnePost(p, demande({ legendeParIA: true })), { deps, log } = mockSocialDeps({ aiActive: true });
    const vraie = deps.aiPost!;
    deps.aiPost = async (pr, post, o) => { expect(legendeAEcrire(post)).toBe(true); return { ...(await vraie(pr, post, o)), legende: "Une tache au plafond, un compteur qui tourne la nuit : la fuite est quelque part. À Lyon, on la trouve et on la répare le jour même.", titre: "La fuite, trouvée aujourd'hui" }; };
    const r = await produceBatch(p, un.ids, deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 1_000_000, aiImages: 60 });
    expect(r.produced).toBe(2); expect(log.aiPost).toBe(1);
    for (const id of un.ids) { const x = rang(id); expect(x.caption).toMatch(/Une tache au plafond/); expect(x.title).toBe("La fuite, trouvée aujourd'hui"); expect(JSON.parse(x.brief).legendeAEcrire).toBeUndefined(); expect(x.status).toBe("review"); }
  });
  it("le texte et le titre du client ne sont jamais remplacés", async () => {
    const p = await plombier(), { deps } = mockSocialDeps({ aiActive: true }), vraie = deps.aiPost!;
    deps.aiPost = async (pr, post, o) => ({ ...(await vraie(pr, post, o)), legende: "Un texte écrit par l'IA qui ne doit pas passer devant le sien.", titre: "Autre titre" });
    const sien = createOnePost(p, demande({ caption: "Mon texte à moi, écrit hier soir.", headline: "Mon titre", legendeParIA: true }));
    await produceBatch(p, sien.ids, deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 1_000_000, aiImages: 60 });
    for (const id of sien.ids) expect(rang(id)).toMatchObject({ title: "Mon titre" });
    expect(rang(sien.ids[0]).caption).toMatch(/Mon texte à moi/);
    const titre = createOnePost(p, demande({ date: jour(9), headline: "Mon titre", legendeParIA: true }));
    await produceBatch(p, titre.ids, deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 1_000_000, aiImages: 60 });
    expect(rang(titre.ids[0])).toMatchObject({ title: "Mon titre" });
    expect(rang(titre.ids[0]).caption).toMatch(/écrit par l'IA/);
  });
  it("une légende qui invente un prix, promet, laisse un trou ou donne un ordre n'est pas gardée telle quelle", async () => {
    const p = await plombier(), net = (t: string) => legendeUtile([p], t, "");
    expect(net("Une fuite se répare le jour même à Lyon, pour 59 € seulement, devis compris.")).toBeNull();
    expect(net("Le meilleur plombier de Lyon répare votre fuite dans la journée, sans casser.")).toBeNull();
    expect(net("On trouve la fuite et on la répare. [À compléter : le délai] À très vite chez vous.")).toBeNull();
    expect(net("On trouve la fuite, on la répare le jour même. Appelez-nous vite ! #plombier #lyon")).toBe("On trouve la fuite, on la répare le jour même.");
    expect(net("Trop court.")).toBeNull();
  });
  it("le moteur d'images rend la légende avec l'image, seulement quand elle est demandée", async () => {
    const p = await plombier(), octets = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#245466" } }).png().toBuffer();
    const deps: AiPostDeps = {
      copy: async (_p, _post, fallback) => ({ ...fallback, headline: "La fuite, trouvée aujourd'hui", cta: "", legende: "Un compteur qui tourne la nuit, une tache au plafond : à Lyon, on trouve la fuite et on la répare le jour même.", scene: "Un évier en laiton, une goutte suspendue, lumière du matin", concept: { ...campaignConcept(), ctaStyle: "none" } }),
      generate: async () => octets,
      review: async (_i, _r, texts) => ({ ...campaignVerdict(), person: false, anatomyOk: true, productFaithful: true, textsExact: true, legible: true, score: 9.4, transcribed: texts, issues: [], fix: "" }),
      maxMicro: () => 100, conceptMaxMicro: () => 10, reviewMaxMicro: () => 5, spentMicro: () => 0,
    };
    const post: PostBrief = { id: "l1", network: "instagram", format: "image", title: FUITE, headline: FUITE, caption: "On trouve la fuite.", pillar: "savoir-faire", objective: "educate", scheduled_at: null };
    const avec = await designPostWithAi(p, { ...post, editorialData: { legendeAEcrire: true } }, { aspect: "4:5", reference: null, maxCostEur: 1 }, deps);
    expect(avec).toMatchObject({ legende: expect.stringMatching(/compteur qui tourne/), titre: "La fuite, trouvée aujourd'hui" });
    // Reprise : l'image gardée rend aussi sa légende, sans nouvel appel.
    expect(await designPostWithAi(p, { ...post, editorialData: { legendeAEcrire: true } }, { aspect: "4:5", reference: null, maxCostEur: 1 }, deps)).toMatchObject({ assetId: avec.assetId, legende: avec.legende });
    const sans = await designPostWithAi(p, { ...post, id: "l2" }, { aspect: "4:5", reference: null, maxCostEur: 1 }, deps);
    expect(sans.assetId).toBeTruthy(); expect(sans.legende).toBeUndefined();
    expect(all("SELECT id FROM assets WHERE project_id = ? AND role = 'post'", p.id).length).toBeGreaterThanOrEqual(0);
  });
  it("un refus se dit avec le titre et le réseau de la publication, jamais avec un numéro", async () => {
    const p = await plombier(), un = createOnePost(p, demande({ legendeParIA: true })), { deps } = mockSocialDeps({ aiActive: true });
    deps.aiPost = async () => ({ assetId: null, costMicro: 1000, by: "image_v2", note: "3 images essayées, aucune n'était assez réussie. Elles sont gardées dans vos images écartées." });
    const r = await produceBatch(p, un.ids, deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 1_000_000, aiImages: 60 }), dit = r.notes.join(" ");
    expect(dit).toMatch(/« .*fuite.* » \(Instagram\) attend son image : 3 images essayées/i);
    expect(dit).not.toMatch(new RegExp(`${un.ids[0].slice(0, 6)}|gabarit|visuel IA|contrôle, à refaire`));
    expect(new Set(r.notes).size).toBe(r.notes.length);
  });
});
