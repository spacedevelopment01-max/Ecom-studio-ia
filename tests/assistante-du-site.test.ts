/**
 * L'ASSISTANTE DU SITE, JUSQU'AU BOUT (23 décembre 2026, engagement 7) : elle ne sait que ce que son site montre, jamais ce qu'il a confié à SINA ;
 * une question sans réponse l'attend dans ses demandes, il y répond une fois, elle le redit à tous. Clients inventés, aucun appel réel.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices, saveSettings } from "@/lib/projects";
import { setSetting } from "@/lib/settings";
import * as A from "@/lib/suivi/assistante";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { saveCompany } from "@/lib/syna-agent/activity";
import { updateJourney } from "@/lib/syna-agent/journey";
import { getTool } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
const JOUR = 86_400_000;
let uid = "", pid = "", cid = "", prompts: string[] = [];
const p = () => ({ id: pid, userId: uid, name: "Claire Eau" });
const poser = (q: string, at = now()) => fr(() => A.repondreVisiteur(p(), q, { at }));
beforeEach(async () => {
  setSetting("suivi.assistante", "1");
  const u = await account(); uid = u.id; pid = project(u) as string; cid = threadFor(one<any>("SELECT * FROM users WHERE id=?", uid), pid); prompts = [];
  run("UPDATE projects SET business_type='services' WHERE id=?", pid);
  saveServices(pid, { ...loadProject(pid).services, services: [{ name: "Réparation de fuite", description: "On trouve la fuite, on la répare le jour même.", price: "90 €", duration: "1 heure", source: "client" }, { name: "Salle de bain", description: "", price: "", source: "client" }], hours: "Lun-Ven 8 h-18 h", area: "Lyon et 20 km autour", phone: "04 65 71 00 12", email: "", address: "" } as never);
  saveCompany(pid, { address: "3 rue Secrète, 69007 Lyon", email: "bonjour@claire-eau.example" });
  saveSettings(pid, { ...loadProject(pid).settings, company: { ...(loadProject(pid).settings as any).company, addressDiscreet: true } } as never);
  // Ce qu'il a confié à SINA : à elle seule.
  updateJourney(cid, (j) => { j.start.audience = { value: "des propriétaires aisés", status: "answered", source: "client", at: 1 } as never; j.start.price = { value: "je marge à 45 %", status: "answered", source: "client", at: 1 } as never; });
  A.assistanteDeps.ecrire = async (_s, prompt) => { prompts.push(prompt); const q = /QUESTION DU VISITEUR : (.*)/.exec(prompt)![1]; return /fuite/.test(q) ? { reponse: "La réparation de fuite est à 90 €.", transmettre: false } : /samedi/i.test(q) && /sa réponse : /.test(prompt) ? { reponse: "Oui, le samedi matin, sur rendez-vous.", transmettre: false } : { reponse: "Je ne sais pas.", transmettre: true }; };
});
afterEach(() => { setSetting("suivi.assistante", null); delete A.assistanteDeps.ecrire; delete A.assistanteDeps.fiche; });

describe("ce qu'elle sait", () => {
  it("ses prestations, ses prix, ses horaires, sa zone ; jamais ce qu'il a confié à SINA, ni une adresse qu'il garde discrète", async () => {
    const f = await fr(() => A.ficheAssistante(pid)), dit = JSON.stringify(f);
    expect(f).toEqual(expect.arrayContaining([
      { sujet: "Réparation de fuite", texte: "prix : 90 € ; durée : 1 heure ; On trouve la fuite, on la répare le jour même." },
      { sujet: "Salle de bain", texte: "prix : non donné" },
      { sujet: "Horaires", texte: "Lun-Ven 8 h-18 h" }, { sujet: "Zone où il se déplace", texte: "Lyon et 20 km autour" }, { sujet: "Téléphone", texte: "04 65 71 00 12" }, { sujet: "E-mail", texte: "bonjour@claire-eau.example" },
    ]));
    for (const secret of ["aisés", "45 %", "rue Secrète"]) expect(dit).not.toContain(secret);
    expect(await poser("Combien coûte une réparation de fuite ?")).toEqual({ reponse: "La réparation de fuite est à 90 €.", transmettre: false, formulaire: false, badge: "Assistante IA" });
    expect(prompts[0]).toContain("- Réparation de fuite : prix : 90 €");
  });
});

describe("ce qu'elle ne sait pas", () => {
  it("la question l'attend, une seule fois même posée trois fois ; il est prévenu une fois par jour ; il répond, et elle le redit", async () => {
    // Hier à midi : passé minuit, deux heures en arrière tombaient la veille, et « une fois par jour » en comptait deux.
    const jour = 86_400_000, t = Math.floor(now() / jour) * jour - jour / 2;
    const r = await poser("Vous travaillez le samedi ?", t - 2 * 3_600_000);
    expect(r).toMatchObject({ transmettre: true, formulaire: true, raison: "hors fiche" });
    expect(r.reponse).toContain("votre question y sera déjà écrite");
    await poser("vous travaillez le SAMEDI", t - 3_600_000); await poser("Vous faites les piscines ?", t - 60_000); await poser("azerty", t); await poser("https://spam.example achetez vite", t);
    const liste = await fr(() => A.questionsSansReponse(pid));
    expect(liste.map((x) => [x.question, x.fois])).toEqual([["vous travaillez le SAMEDI", 2], ["Vous faites les piscines ?", 1]]);
    const annonces = all<{ title: string; body: string; lien: string }>("SELECT title,body,lien FROM notifications WHERE project_id=? AND title LIKE '%question%'", pid);
    expect(annonces).toEqual([{ title: "Une question sur votre site attend votre réponse", body: "Vous travaillez le samedi ?", lien: "gestion?vue=demandes" }]);
    // Sa journée le dit, puis il répond.
    expect((await fr(() => chosesAFaire(loadProject(pid), now(), { max: 9 }))).find((x) => x.cle === "questions")).toMatchObject({ onglet: "gestion?vue=demandes", texte: expect.stringMatching(/^2 questions posées sur ton site sont restées sans réponse/) });
    await expect(fr(() => A.repondreALaQuestion(pid, liste[0].id, " "))).rejects.toThrow("Écrivez d'abord la réponse.");
    await fr(() => A.repondreALaQuestion(pid, liste[0].id, "Oui, le samedi matin, sur rendez-vous."));
    expect((await fr(() => A.questionsSansReponse(pid))).map((x) => x.question)).toEqual(["Vous faites les piscines ?"]);
    expect(await poser("Et le samedi, vous venez ?")).toMatchObject({ transmettre: false, reponse: "Oui, le samedi matin, sur rendez-vous." });
    expect(prompts.at(-1)).toContain("sa réponse : Oui, le samedi matin, sur rendez-vous.");
    // Laissée, elle ne revient pas ; retirée, sa réponse n'est plus dite.
    await fr(() => A.laisserLaQuestion(pid, liste[1].id));
    expect(await fr(() => A.questionsSansReponse(pid))).toEqual([]);
    const [apprise] = await fr(() => A.reponsesApprises(pid));
    await fr(() => A.retirerLaReponse(pid, apprise.id));
    expect(JSON.stringify(await fr(() => A.ficheAssistante(pid)))).not.toContain("samedi matin");
    // Une autre cliente ne lit ni ne règle rien ici.
    const autre = project(await account()) as string;
    expect(await fr(() => A.questionsSansReponse(autre))).toEqual([]);
    await expect(fr(() => A.repondreALaQuestion(autre, liste[0].id, "Oui"))).rejects.toThrow("n'est plus là");
  });
  it("au bout des réponses du jour, ou de sa part du budget du mois : plus aucun appel, la question est gardée et le visiteur a le formulaire", async () => {
    const jour = new Date().toISOString().slice(0, 10);
    await poser("Vous faites les piscines ?");
    for (let i = 0; i < A.PLAFOND_JOUR; i++) run("INSERT INTO assistante_echanges(id,project_id,jour,question,reponse,transmis,created_at,appel) VALUES(?,?,?,?,?,?,?,1)", id(), pid, jour, "q", "r", 0, now());
    const n = prompts.length;
    expect(await poser("Vous intervenez à Vienne ?")).toMatchObject({ raison: "plafond", formulaire: true });
    expect(prompts).toHaveLength(n);
    expect((await fr(() => A.questionsSansReponse(pid))).map((x) => x.question)).toContain("Vous intervenez à Vienne ?");
    // Le lendemain, sa part du mois est prise : elle se tait aussi, sans rien entamer du reste de son budget.
    const { capPctToMicro } = await import("@/lib/ai/budget-pct"), part = capPctToMicro(uid, A.PART_DU_MOIS, pid), demain = now() + JOUR;
    expect(part).toBeGreaterThan(0);
    run("INSERT INTO ai_calls(id,created_at,user_id,project_id,task,provider,requested_model,unit,cost,usage_key,status) VALUES(?,?,?,?,?,?,?,?,?,?,'ok')", id(), demain - 60_000, uid, pid, "copywriting", "anthropic", "x", "tokens", part + 1, `assistante:${pid}:x`);
    expect(await poser("Et à Givors ?", demain)).toMatchObject({ raison: "part du mois", formulaire: true });
    expect(prompts).toHaveLength(n);
  });
});

describe("dans le Studio et avec SINA", () => {
  it("SINA les lit avec les demandes ; sa réponse passe par une carte, puis le site la connaît", async () => {
    await poser("Vous travaillez le samedi ?");
    const user = one<any>("SELECT * FROM users WHERE id=?", uid), ctx = { user, projectId: pid, conversationId: cid, runId: id(), natif: true } as any;
    const lu = await fr(() => getTool("demandes.lire")!.run(ctx, {})) as any, [q] = lu.data.questionsSansReponseSurSonSite;
    expect(q).toMatchObject({ question: "Vous travaillez le samedi ?", posee: 1 });
    const t = getTool("demandes.ranger")!, a = t.args.parse({ id: q.id, reponse: "Oui, le samedi matin." }) as any;
    expect((t.sensitive as (a: unknown, c: unknown) => boolean)(a, ctx)).toBe(true);
    expect((t.sensitive as (a: unknown, c: unknown) => boolean)({ id: q.id }, ctx)).toBe(false);
    expect(await fr(() => t.preview!(ctx, a))).toBe("À « Vous travaillez le samedi ? », ton site répondra : « Oui, le samedi matin. »");
    const r = await fr(() => t.run(ctx, a)) as any;
    expect(r).toMatchObject({ ok: true, summary: "Ton site sait maintenant répondre à « Vous travaillez le samedi ? ».", hint: expect.stringContaining("n'est pas allumée") });
    expect((await fr(() => A.reponsesApprises(pid))).map((x) => x.reponse)).toEqual(["Oui, le samedi matin."]);
    expect(((await fr(() => getTool("demandes.lire")!.run(ctx, {}))) as any).data.questionsSansReponseSurSonSite).toBeUndefined();
  });
  it("sa question est déjà écrite dans le formulaire quand le visiteur l'ouvre", () => {
    const b = A.bulleAssistante("https://studio.test/a", "Bonjour", "Assistante IA");
    expect(b).toContain("sessionStorage.setItem(K,der)");
    expect(b).toContain("#contact_form textarea,form[action='/contact'] textarea");
    expect(b.match(/remplir\(\)/g)).toHaveLength(3);
    expect(() => new Function(b.replace(/^<script[^>]*>|<\/script>$/g, ""))).not.toThrow();
  });
});
