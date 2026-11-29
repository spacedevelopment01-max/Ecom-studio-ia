/**
 * L'AVIS DU JUGE DU PLAN DES PUBLICATIONS, JAMAIS COUPÉ (29 novembre 2026, suite de l'essai de Havane ; voir
 * tests/havane-plan-publications-sans-coupe.test.ts pour les descriptions de photo). Le doute montré au client (« Mon doute
 * sur celle-ci »), les corrections du juge et son avis d'ensemble avaient des maxima dans le schéma (320 et 500 signes) :
 * plus longs, la réparation de forme de llmJson les raccourcissait sur un mot, et le doute était encore coupé à 320 signes
 * par le code. Rejoué ici sans aucun appel, par le vrai chemin de llmJson, sur la vraie base de Havane.
 */
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { HAVANE, long, planAuPlusLong, rejouerLePlan } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

/** Un texte de `n` signes environ, en phrases complètes, qui finit sur un point. */
const phrases = (debut: string, n: number) => `${long(debut, n).replace(/\s*\S*$/, "").replace(/[ ,.]+$/, "")}.`;

describe("l'avis du juge du plan des publications : rien de coupé (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const J = await import("@/lib/syna-agent/journey");
  const angle = HAVANE.parcours.angleChoice.id as string;
  const POURQUOI = phrases("Le groupe 2 glisse vers le catalogue sur fond nu, sans scène de vie ni conseil utile.", 520);
  const CORRECTION = phrases("Fais du groupe 2 une scène de vie à l'atelier, avec un vrai conseil pour choisir sa teinte.", 450);
  const AVIS = phrases("La série tient pour les groupes 1 et 3 ; le groupe 2 reste trop proche du catalogue.", 820);

  it("la cause : la réparation de forme coupait sur un mot le why, les fixes et l'overall au-delà du maximum du schéma ; le schéma du juge n'en a plus, la limite est dite au juge", () => {
    const avis = { groups: [{ groupe: 2, verdict: "reprendre", why: POURQUOI, fixes: [CORRECTION] }], overall: AVIS };
    // L'ancien schéma : la même réparation rendait des textes coupés.
    const ancienGroupe = PP.PostsJudgeSchema.shape.groups.element.extend({ why: z.string().min(4).max(320), fixes: z.array(z.string().min(8).max(320)).max(4).default([]) });
    const ancien = llm.salvage(PP.PostsJudgeSchema.extend({ groups: z.array(ancienGroupe).min(1).max(6), overall: z.string().max(500).default("") }), avis);
    expect(ancien.ok).toBe(true);
    if (ancien.ok) {
      expect([...ancien.data.groups[0].why].length).toBeLessThanOrEqual(320);
      expect(ancien.data.groups[0].why).not.toBe(POURQUOI);
      expect(ancien.data.overall).not.toBe(AVIS);
    }
    // Le schéma du juge : tout passe tel quel, la réparation n'y touche pas.
    expect(PP.PostsJudgeSchema.parse(avis)).toEqual(avis);
    const r = llm.salvage(PP.PostsJudgeSchema, avis);
    expect(r.ok && r.data).toEqual(avis);
    // La limite est dite au juge, avec la règle : rien n'est coupé.
    expect(PP.POSTS_JUDGE_SYSTEM).toContain("why 320, chaque correction (fixes) 320, overall 500");
    expect(PP.POSTS_JUDGE_SYSTEM).toContain("rien n'en est jamais coupé");
    // Le code mesure le texte entier.
    expect(PP.tropLongsDuJuge(avis)).toEqual([
      { champ: "groupe 2 why", signes: [...POURQUOI].length, limite: 320 },
      { champ: "groupe 2 fixes[1]", signes: [...CORRECTION].length, limite: 320 },
      { champ: "overall", signes: [...AVIS].length, limite: 500 },
    ]);
    expect(PP.tropLongsDuJuge({ groups: [{ groupe: 1, why: "Il tient.", fixes: [] }], overall: "La série tient." })).toEqual([]);
  });

  it("par le vrai chemin de llmJson : un doute, des corrections et un avis trop longs sont montrés et transmis ENTIERS, sans appel de plus, et le dépassement est noté", async () => {
    const groupes = planAuPlusLong(angle).groups.map((g, i) => ({ ...g, visual: `Une photo calme du groupe ${i + 1}, posée sur un établi en bois clair, avec la lumière douce du matin et aucune personne dans la scène.` }));
    let lectures = 0;
    // La reprise lit la demande que le juge a nourrie : on la garde pour y chercher la correction entière (réponse donnée ici).
    const reprises: string[] = [];
    PP.postsPlanDeps.fix = async (prompt) => { reprises.push(prompt); return { groups: [{ groupe: 2, group: { ...groupes[1], caption: `${groupes[1].caption} Une autre scène.` } }] }; };
    const { appels, erreur, t } = await rejouerLePlan({
      compter: (d) => Math.ceil(JSON.stringify(d ?? "").length / 2.2),
      repondre: (m) => {
        if (m.promptKey === "syna-posts-plan-1") return { groups: groupes };
        if (m.promptKey === "syna-posts-judge-1") return ++lectures === 1
          ? { groups: [{ groupe: 1, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 2, verdict: "reprendre", why: POURQUOI, fixes: [CORRECTION] }, { groupe: 3, verdict: "garde", why: "Il tient.", fixes: [] }], overall: AVIS }
          : { groups: [{ groupe: 2, verdict: "reprendre", why: POURQUOI, fixes: [CORRECTION] }], overall: AVIS };
        throw new Error(`appel inattendu : ${m.promptKey}`);
      },
    }).finally(() => { delete PP.postsPlanDeps.fix; });
    expect(erreur).toBeNull();
    // Aucun appel de plus pour un avis trop long : plan, lecture, (reprise), seconde lecture.
    expect(appels.map((a) => a.promptKey)).toEqual(["syna-posts-plan-1", "syna-posts-judge-1", "syna-posts-judge-1"]);
    // La reprise reçoit la correction entière.
    expect(reprises).toHaveLength(1);
    expect(reprises[0]).toContain(JSON.stringify(CORRECTION));
    const plan = J.journeyOf(t.cid).posts!;
    // Le doute montré au client et l'avis d'ensemble : entiers, jamais raccourcis.
    expect(plan.groups.map((g) => g.doubt ?? null)).toEqual([null, POURQUOI, null]);
    expect(plan.groups[1].doubt).toMatch(/\.$/);
    expect(plan.overall).toBe(AVIS);
    // Le dépassement est écrit dans les notes du plan (le Studio le voit), à chaque lecture.
    expect(plan.notes.filter((n) => n.startsWith("avis du juge plus long que permis, montré entier : groupe 2 why fait"))).toHaveLength(2);
  });

  it("un doute venu des contrôles du code, plus long que 320 signes, est montré entier (le code ne le coupe plus)", async () => {
    // Plusieurs textes trop longs, encore trop longs après la reprise : le défaut du code est long, et c'est le doute.
    const trop = (g: ReturnType<typeof planAuPlusLong>["groups"][number]) => ({ ...g, title: `${g.title} et encore plus`, cta: `${g.cta} et encore`, look: `${g.look} et encore un peu plus`, visual: `${g.visual} Une phrase de plus, qui dépasse la limite permise.`, caption: `${g.caption} Une phrase de plus, qui dépasse la limite.`, concept: { ...g.concept, idea: `${g.concept.idea} et encore`, composition: `${g.concept.composition} et encore`, rationale: `${g.concept.rationale} et encore` } });
    const groupes = planAuPlusLong(angle).groups.map((g, i) => (i === 1 ? trop(g) : { ...g, visual: `Une photo calme du groupe ${i + 1}, posée sur un établi en bois clair, avec la lumière douce du matin et aucune personne dans la scène.` }));
    const garde = (n: number[]) => ({ groups: n.map((groupe) => ({ groupe, verdict: "garde", why: "Il tient.", fixes: [] })), overall: "La série tient." });
    let lectures = 0;
    const { erreur, t } = await rejouerLePlan({
      compter: (d) => Math.ceil(JSON.stringify(d ?? "").length / 2.2),
      repondre: (m) => {
        if (m.promptKey === "syna-posts-plan-1") return { groups: groupes };
        if (m.promptKey === "syna-posts-judge-1") return ++lectures === 1 ? garde([1, 2, 3]) : garde([2]);
        if (m.promptKey === "syna-posts-fix-1") return { groups: [{ groupe: 2, group: groupes[1] }] };
        throw new Error(`appel inattendu : ${m.promptKey}`);
      },
    });
    expect(erreur).toBeNull();
    const doute = J.journeyOf(t.cid).posts!.groups[1].doubt!;
    expect([...doute].length).toBeGreaterThan(320);
    expect(doute).toMatch(/^trop long : title fait \d+ signes pour 70 au plus/);
    expect(doute).toMatch(/réécris-le plus court, en entier et en phrases complètes \(il n'est jamais coupé\)$/);
  });
});
