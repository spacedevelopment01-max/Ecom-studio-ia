/**
 * LE PLAN DES PUBLICATIONS DE HAVANE, ESSAYÉ POUR DE VRAI LE 29 NOVEMBRE 2026 AU SOIR (cas avec l'angle « L'appartenance »
 * et cas sans angle ; comptes rendus : docs/studio/essais-complets/angles-v2/publications/avec-2 et sans, branche des essais
 * complets). Trois défauts, rejoués ici sans aucun appel, sur la vraie base de Havane et les vrais textes de l'essai
 * (tests/fixtures/havane-plan-publications/essai-du-29-novembre.json) :
 *  1. Des descriptions de photo coupées en pleine phrase (« … aucun monument, aucun ») : la réparation de forme de llmJson
 *     raccourcissait sur un mot tout texte plus long que le maximum du schéma (700 signes pour la photo).
 *  2. Les photos décrites en anglais dans le cas sans angle, en français dans l'autre ; le client les lit sur sa carte.
 *  3. « Seul le groupe 1 glisse vers le catalogue » dit du deuxième groupe : le juge lisait les index (0, 1, 2).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { HAVANE, chargerHavane, planAuPlusLong, rejouerLePlan } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

const ESSAI = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/havane-plan-publications/essai-du-29-novembre.json"), "utf8")) as {
  avec: { groupes: { titre: string; texte: string; photo: string }[] };
  sans: { groupes: { titre: string; texte: string; photo: string }[]; avis: string };
};
/** La photo du groupe 2 du cas avec angle, coupée par le code à 698 signes, telle qu'elle aurait été écrite en entier. */
const PHOTO_ENTIERE = `${ESSAI.avec.groupes[1].photo} logo, aucune enseigne ni signalétique de rue, rien qui situe la façade ailleurs qu'à Toulouse.`;

describe("le plan des publications de Havane : rien de coupé, la langue du client, les numéros du client (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const J = await import("@/lib/syna-agent/journey");
  const { loadProject } = await import("@/lib/projects");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <R,>(fn: () => Promise<R> | R) => runWithLang({ ui: "fr", content: "fr" } as never, async () => fn());
  const angle = HAVANE.parcours.angleChoice.id as string;
  const garde = (n: number[]) => ({ groups: n.map((groupe) => ({ groupe, verdict: "garde", why: "Il tient.", fixes: [] })), overall: "La série tient." });

  it("1. la cause : la réparation de forme coupait sur un mot un texte au-delà du maximum du schéma ; le schéma du plan n'a plus de maximum de longueur", () => {
    expect(ESSAI.avec.groupes[1].photo).toMatch(/aucun monument, aucun$/);
    expect([...ESSAI.avec.groupes[1].photo].length).toBeLessThanOrEqual(700);
    // L'ancien maximum : la même réparation rend exactement le texte coupé de l'essai.
    const ancien = llm.salvage(PP.PostGroupSchema.extend({ visual: PP.PostGroupSchema.shape.visual.max(700) }), { ...planAuPlusLong(angle).groups[1], visual: PHOTO_ENTIERE });
    expect(ancien.ok && ancien.data.visual).toBe(ESSAI.avec.groupes[1].photo);
    // Le schéma du plan : la description entière passe telle quelle, la réparation n'y touche pas.
    const plan = { groups: planAuPlusLong(angle).groups.map((g, i) => (i === 1 ? { ...g, visual: PHOTO_ENTIERE } : g)) };
    expect(PP.PostsPlanSchema.parse(plan).groups[1].visual).toBe(PHOTO_ENTIERE);
    const r = llm.salvage(PP.PostsPlanSchema, plan);
    expect(r.ok && r.data.groups[1].visual).toBe(PHOTO_ENTIERE);
    // La limite est dite à la stratège (et au juge), avec la règle : refusé et réécrit, jamais coupé.
    for (const s of [PP.POSTS_PLAN_SYSTEM, PP.POSTS_JUDGE_SYSTEM]) expect(s).toContain("visual 700");
    expect(PP.POSTS_PLAN_SYSTEM).toContain("un texte plus long n'est jamais coupé, il est refusé et réécrit");
    expect(PP.tropLongs({ ...plan.groups[1], visual: PHOTO_ENTIERE })).toEqual([{ champ: "visual", signes: [...PHOTO_ENTIERE].length, limite: 700 }]);
  });

  it("1. par le vrai chemin de llmJson : une photo trop longue est reprise par la stratège, et jamais coupée, même si la reprise la rend encore trop longue", async () => {
    for (const reprise of ["courte", "encore longue"] as const) {
      const courte = "Photo presque frontale, format 4:5, d'un pan de façade toulousaine en briques roses. Dans le tiers bas à droite, une fenêtre aux volets de bois bleu pâle. La moitié haute est un mur de briques : partie calme pour le titre. Soleil rasant de fin d'après-midi venu de gauche. Aucune personne, aucun texte, aucun logo.";
      const groupes = planAuPlusLong(angle).groups.map((g, i) => ({ ...g, visual: i === 1 ? PHOTO_ENTIERE : `Une photo calme du groupe ${i + 1}, posée sur un établi en bois clair, avec la lumière douce du matin et aucune personne dans la scène.` }));
      let lectures = 0;
      const { appels, erreur, t } = await rejouerLePlan({
        compter: (d) => Math.ceil(JSON.stringify(d ?? "").length / 2.2),
        repondre: (m) => {
          if (m.promptKey === "syna-posts-plan-1") return { groups: groupes };
          if (m.promptKey === "syna-posts-judge-1") return ++lectures === 1 ? garde([1, 2, 3]) : garde([2]);
          if (m.promptKey === "syna-posts-fix-1") return { groups: [{ groupe: 2, group: { ...groupes[1], visual: reprise === "courte" ? courte : PHOTO_ENTIERE } }] };
          throw new Error(`appel inattendu : ${m.promptKey}`);
        },
      });
      expect(erreur).toBeNull();
      // Le juge a tout gardé : c'est le contrôle du code (trop long) qui fait reprendre le groupe 2, puis la seconde lecture.
      expect(appels.map((a) => a.promptKey)).toEqual(["syna-posts-plan-1", "syna-posts-judge-1", "syna-posts-fix-1", "syna-posts-judge-1"]);
      const plan = J.journeyOf(t.cid).posts!;
      if (reprise === "courte") {
        expect(plan.groups[1].visual).toBe(courte);
        expect(plan.groups.map((g) => g.doubt ?? null)).toEqual([null, null, null]);
      } else {
        // Encore trop longue : montrée ENTIÈRE, avec le défaut dit au client ; jamais raccourcie par le code.
        expect(plan.groups[1].visual).toBe(PHOTO_ENTIERE);
        expect(plan.groups[1].doubt).toMatch(/^trop long : visual fait \d+ signes pour 700 au plus/);
      }
      for (const g of plan.groups) expect(g.visual).toMatch(/[.!?»]$/);
    }
  });

  it("2. la langue : les photos de l'essai sans angle sont reconnues en anglais, celles du cas avec angle en français ; une photo en anglais sous un texte français est un défaut à reprendre", async () => {
    expect(ESSAI.sans.groupes.map((g) => PP.langueDuTexte(g.photo))).toEqual(["en", "en", "en"]);
    expect(ESSAI.sans.groupes.map((g) => PP.langueDuTexte(g.texte))).toEqual(["fr", "fr", "fr"]);
    expect(ESSAI.avec.groupes.map((g) => PP.langueDuTexte(g.photo))).toEqual(["fr", "fr", "fr"]);
    expect(PP.langueDuTexte("Cuir, fil, aiguille.")).toBeNull();
    // La consigne : la photo et le concept dans la langue du client, même pour le modèle d'images.
    expect(PP.POSTS_PLAN_SYSTEM).toMatch(/LA LANGUE : tout le plan est écrit dans la langue du client[^\n]*la description de la photo \(visual\)[^\n]*Jamais en anglais pour un client francophone, même pour le modèle d'images/);
    const t = await chargerHavane({ sansAngle: true });
    const p = loadProject(t.pid), base = planAuPlusLong("marque").groups;
    const groupes = ESSAI.sans.groupes.map((x, i) => ({ ...base[i], caption: x.texte, visual: x.photo }));
    const issues = await fr(() => PP.planIssues(p, groupes, { angleIds: ["marque"], products: [], people: false }));
    expect(issues.filter((x) => /décrite en anglais/.test(x.issue)).map((x) => x.index)).toEqual([0, 1, 2]);
    expect(issues.find((x) => /décrite en anglais/.test(x.issue))!.issue).toMatch(/écris visual, look et le concept de l'image en français, comme le texte sous l'image/);
    const enFrancais = ESSAI.avec.groupes.map((x, i) => ({ ...base[i], caption: x.texte, visual: `${x.photo.replace(/[, ]+aucun$/, "")}.` }));
    expect((await fr(() => PP.planIssues(p, enFrancais, { angleIds: ["marque"], products: [], people: false }))).filter((x) => /décrite en/.test(x.issue))).toEqual([]);
  });

  it("3. les numéros : le juge lit et rend les numéros que le client voit (1, 2, 3) ; « le groupe 2 » de son avis est bien le deuxième groupe de la carte", async () => {
    const t = await chargerHavane({ sansAngle: true });
    const base = planAuPlusLong("marque").groups.map((g, i) => ({ ...g, title: ESSAI.sans.groupes[i].titre, visual: `Une photo calme du groupe ${i + 1}, posée sur un établi en bois clair, avec la lumière douce du matin et aucune personne dans la scène.` }));
    const juges: string[] = [], reprises: string[] = [];
    let lectures = 0;
    PP.postsPlanDeps.plan = async () => ({ groups: base });
    // L'avis de l'essai, avec le bon numéro : les trois bandes de cuir sont le DEUXIÈME groupe.
    PP.postsPlanDeps.judge = async (prompt) => {
      juges.push(prompt);
      return ++lectures === 1
        ? { groups: [{ groupe: 1, verdict: "garde", why: "Il tient.", fixes: [] }, { groupe: 2, verdict: "reprendre", why: "Le groupe 2 glisse vers le catalogue sur fond nu.", fixes: ["Fais du groupe 2 une scène et un vrai conseil pour choisir sa teinte."] }, { groupe: 3, verdict: "garde", why: "Il tient.", fixes: [] }], overall: "Seul le groupe 2 glisse vers le catalogue sur fond nu." }
        : { groups: [{ groupe: 2, verdict: "reprendre", why: "Le groupe 2 reste proche du catalogue.", fixes: ["Une scène de vie."] }], overall: "Seul le groupe 2 reste proche du catalogue." };
    };
    PP.postsPlanDeps.fix = async (prompt) => { reprises.push(prompt); return { groups: [{ groupe: 2, group: { ...base[1], caption: `${base[1].caption} Une autre scène.` } }] }; };
    try {
      const ctx: any = { job: { id: `job-${Math.random()}` }, payload: { ...t.payload }, progress() {}, step: async (_k: string, fn: () => Promise<unknown>) => fn() };
      const out: any = await fr(() => PP.runPostsPlanJob(ctx));
      // Ce que le juge lit : le numéro de la carte, jamais l'index.
      const lus = JSON.parse(juges[0].slice(juges[0].lastIndexOf("PLAN À JUGER :\n") + "PLAN À JUGER :\n".length));
      expect(lus.map((g: any) => [g.groupe, g.titre])).toEqual(ESSAI.sans.groupes.map((g, i) => [i + 1, g.titre]));
      expect(juges[0]).not.toMatch(/"index":/);
      expect(PP.POSTS_JUDGE_SYSTEM).toMatch(/« groupe » 1, 2 et 3 : les numéros que le client voit/);
      expect(juges[1]).toMatch(/le groupe 2 vient d'être réécrit : juge-le/);
      // La reprise reçoit le même numéro : le groupe 2 à réécrire, les groupes 1 et 3 gardés.
      const aReecrire = JSON.parse(reprises[0].slice(reprises[0].lastIndexOf("GROUPES À RÉÉCRIRE :\n") + "GROUPES À RÉÉCRIRE :\n".length));
      expect(aReecrire.map((g: any) => [g.groupe, g.titre])).toEqual([[2, ESSAI.sans.groupes[1].titre]]);
      const gardes = reprises[0].slice(reprises[0].indexOf("GROUPES GARDÉS"), reprises[0].indexOf("GROUPES À RÉÉCRIRE"));
      expect(gardes).toContain(`"groupe":1,`); expect(gardes).toContain(`"groupe":3,`); expect(gardes).not.toContain(`"groupe":2,`);
      // Le doute va sur le deuxième groupe de la carte, celui des trois bandes de cuir ; l'avis dit le même numéro.
      const plan = J.journeyOf(t.cid).posts!;
      expect(plan.groups.map((g) => g.doubt ?? null)).toEqual([null, "Le groupe 2 reste proche du catalogue.", null]);
      expect(plan.groups[1].caption).toMatch(/Une autre scène\.$/);
      expect(out.groupes.map((g: any) => g.doute ?? null)).toEqual([null, "Le groupe 2 reste proche du catalogue.", null]);
      expect(out.groupes[1].titre).toBe("Cuir Havane : trois teintes, un tannage");
      expect(J.postsStepContext(J.journeyOf(t.cid)).join("\n")).toContain("Cuir Havane : trois teintes, un tannage");
    } finally { for (const k of ["plan", "judge", "fix"] as const) delete PP.postsPlanDeps[k]; }
  });
});
