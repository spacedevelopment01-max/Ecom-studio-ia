/**
 * SINA PREND LES DEVANTS (22 décembre 2026). « je veux que sina prenne les devants… qui donne des conseils ». Ce qu'elle
 * sait de ce qui bouge et de ce qui arrive est compté par le code ; et, si le propriétaire l'allume, elle parle la première
 * quand son client revient. Aucun appel réel.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { dit, fournisseur } from "./sina-cerveau-fournisseur";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — ce qui bouge, ce qui arrive", async () => {
  const { all, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { account, project } = await import("./conversation209-fixtures");
  const { openThread, threadFor } = await import("@/lib/syna-agent/thread");
  const { runAgent, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { datesQuiArrivent, ceQuiBouge, depuisQuand, messageDAvant } = await import("@/lib/syna-agent/cerveau/moment");
  const { accueillirLeRetour, RETOUR_SETTING } = await import("@/lib/syna-agent/cerveau/retour");
  const { soldes, vendrediNoir } = await import("@/lib/ciel/moments");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const JOUR = 86_400_000, le = (d: string) => Date.parse(`${d}T12:00:00+01:00`);
  afterEach(() => { setSetting(RETOUR_SETTING, null); });

  it("les vraies dates du commerce français, six semaines devant, avec les règles de la loi pour les soldes", () => {
    // Dates officielles : hiver 2026 le 7 janvier, hiver 2027 le 6 janvier, été 2026 le 24 juin ; été 2027 par la règle.
    expect(soldes(2026)).toEqual({ hiver: { mois: 1, jour: 7 }, ete: { mois: 6, jour: 24 } });
    expect(soldes(2027)).toEqual({ hiver: { mois: 1, jour: 6 }, ete: { mois: 6, jour: 23 } });
    expect(vendrediNoir(2026)).toEqual({ mois: 11, jour: 27 });
    expect(datesQuiArrivent(le("2026-12-22"))).toEqual(["Noël (25 décembre)", "Nouvel An (1er janvier 2027)", "Épiphanie (6 janvier 2027)", "soldes d'hiver (du 6 janvier au 2 février 2027 ; en magasin, quelques départements ont leurs propres dates, la Lorraine dès le premier jour ouvré de janvier ; une semaine de plus a été annoncée, à vérifier avant de l'écrire)", "Chandeleur (2 février 2027)"]);
    // Une période commencée se dit en cours, une fête passée ne se dit plus.
    expect(datesQuiArrivent(le("2027-01-20"))).toEqual([expect.stringMatching(/^soldes d'hiver \(en cours jusqu'au 2 février ; en magasin, .*à vérifier avant de l'écrire\)$/), "Chandeleur (2 février)", "Saint-Valentin (14 février)"]);
    // L'annonce d'une semaine de plus ne concerne que 2027.
    expect(datesQuiArrivent(le("2027-12-20")).join(" ")).not.toContain("une semaine de plus");
    expect(datesQuiArrivent(le("2027-05-03"))).toEqual(["fête des mères (30 mai)"]);
    // Ailleurs qu'en France, seulement les dates qui valent partout.
    expect(datesQuiArrivent(le("2026-12-22"), { france: false })).toEqual(["Noël (25 décembre)", "Nouvel An (1er janvier 2027)"]);
  });

  it("elle sait depuis quand il n'avait pas écrit, sans le lui rappeler pour une nuit", async () => {
    const user = await account(), pid = project(user), cid = threadFor(user, pid);
    const parler = (texte: string) => fr(() => submitMessage(user, cid, { requestId: `d-${texte}`, text: texte }));
    const a = await parler("Bonjour");
    expect(messageDAvant(cid, a.id)).toBeNull();
    run("UPDATE syna_runs SET status='done' WHERE id=?", a.id);
    run("UPDATE syna_messages SET created_at=? WHERE conversation_id=? AND role='user'", now() - 9 * JOUR, cid);
    const b = await parler("Me revoilà"), avant = messageDAvant(cid, b.id)!;
    expect(Math.round((Date.now() - avant) / JOUR)).toBe(9);
    expect(depuisQuand(avant)).toMatch(/^Il ne t'avait pas écrit depuis le \d+ \p{L}+\.$/u);
    expect(depuisQuand(Date.now() - JOUR)).toBe("");
    expect(depuisQuand(null)).toBe("");
  });

  it("ce qui demande un geste : la publication du jour, celles oubliées, les demandes arrivées ; rien ne bouge, rien ne se dit", async () => {
    const user = await account(), pid = project(user), cid = threadFor(user, pid), at = le("2026-12-22");
    expect(ceQuiBouge(cid, pid, at - 5 * JOUR, at)).toEqual([]);
    const case_ = (id: string, ymd: string, time: string, network: string, status = "a_publier") => ({ id, kind: "publication", ref: "x", ymd, time, at: Date.parse(`${ymd}T${time}:00+01:00`), network, format: "4:5", mode: "manuel", status });
    const cal = { version: 1, settings: { startDate: "2026-12-15", days: 15, perDay: 1, times: ["11:30"], networks: ["instagram"], emojis: false, includeAds: false, timezone: "Europe/Paris" }, entries: [case_("a", "2026-12-20", "11:30", "instagram"), case_("b", "2026-12-21", "11:30", "instagram", "publie"), case_("c", "2026-12-22", "18:00", "facebook"), case_("d", "2026-12-23", "11:30", "instagram")], warnings: [], missing: 0, leftover: 0, reminded: [], createdAt: 1, updatedAt: 1 };
    const { saveCalendar } = await import("@/lib/syna-agent/calendar");
    const { loadProject } = await import("@/lib/projects");
    await fr(() => saveCalendar(loadProject(pid), cal as never, null));
    const vu = await fr(() => ceQuiBouge(cid, pid, null, at));
    expect(vu[0]).toBe("À publier aujourd'hui : Facebook à 18 h 00 ; l'image et le texte sont prêts dans son calendrier.");
    expect(vu[1]).toContain("1 publication des jours passés n'est pas cochée");
  });

  it("elle le lit en arrivant, et l'état du projet le lui redonne seulement quand ça change", async () => {
    const user = await account(), pid = project(user), cid = threadFor(user, pid);
    const f = fournisseur([[dit("Bonjour ! On reprend quand tu veux.")], [dit("Oui, je t'écoute.")]]);
    for (const t of ["Bonjour", "Tu es là ?"]) { const r = await fr(() => submitMessage(user, cid, { requestId: `m-${t}`, text: t })); await fr(() => runAgent(r.id, r.job_id!, { natif: f.penser })); }
    const premier = JSON.stringify(f.appels[0].messages), second = JSON.stringify(f.appels[1].messages.slice(f.appels[0].messages.length));
    expect(premier).toContain("# Ce qui bouge, ce qui arrive");
    expect(premier).toContain("Dates qui arrivent");
    expect(second).not.toContain("Dates qui arrivent");
  });

  it("éteint par défaut ; allumé, elle parle la première quand il revient, une seule fois par silence, et jamais au milieu d'un travail", async () => {
    const user = await account(), pid = project(user), cid = threadFor(user, pid);
    const r0 = await fr(() => submitMessage(user, cid, { requestId: "r0", text: "Je reviens la semaine prochaine" }));
    const f0 = fournisseur([[dit("À la semaine prochaine.")]]);
    await fr(() => runAgent(r0.id, r0.job_id!, { natif: f0.penser }));
    run("UPDATE syna_messages SET created_at=? WHERE conversation_id=?", now() - 6 * JOUR, cid);
    const demandes = () => all("SELECT id FROM syna_runs WHERE conversation_id=?", cid).length;
    await fr(() => openThread(user, pid));
    expect(demandes()).toBe(1);
    // Allumé : ouvrir le projet lance une seule réflexion, qui sait qu'il n'a rien écrit.
    setJsonSetting(RETOUR_SETTING, true);
    await fr(() => openThread(user, pid));
    await fr(() => openThread(user, pid));
    expect(demandes()).toBe(2);
    const r = one<{ id: string; job_id: string }>("SELECT id, job_id FROM syna_runs WHERE conversation_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1", cid)!;
    const f = fournisseur([[dit("Te revoilà ! On en était au nom de ta marque. Je commencerais par là : on le choisit ensemble ?")]]);
    await fr(() => runAgent(r.id, r.job_id, { natif: f.penser }));
    expect(f.dernier()).toContain("Il vient de rouvrir son projet et n'a encore rien écrit.");
    expect(f.dernier()).toContain("Il ne t'avait pas écrit depuis le");
    expect(getRun(r.id)!.status).toBe("done");
    const vus = (await fr(() => threadView(user, cid))).messages;
    expect(vus.at(-1)!.content.message).toContain("Te revoilà !");
    // Il ne répond pas : elle n'insiste ni le lendemain, ni trois jours après.
    expect(await fr(() => accueillirLeRetour(user, cid, pid, Date.now() + 3 * JOUR))).toBeNull();
    // Un premier message jamais envoyé, un fil sans projet : rien.
    const autre = await account(), p2 = project(autre), c2 = threadFor(autre, p2);
    expect(await fr(() => accueillirLeRetour(autre, c2, p2))).toBeNull();
    expect(await fr(() => accueillirLeRetour(autre, c2, null))).toBeNull();
  });
});
