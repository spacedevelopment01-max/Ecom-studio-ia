/**
 * CE QU'ON RÈGLE SUR UNE PUBLICATION OU SUR LE RYTHME TIENT, SE RETROUVE ET SERT (24 décembre 2026, le propriétaire : « tu dois
 * impérativement corriger tout ce genre de défauts »). Côté serveur : ce que la base garde, et ce que la tâche de fond en fait.
 */
import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { formatInTimeZone } from "date-fns-tz";

describe("Publications : ce qu'on règle tient", async () => {
  const { createUser } = await import("@/lib/auth");
  const { all, id, now, one, run } = await import("@/lib/db");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const native = await import("@/lib/project-subscriptions");
  const { loadProject, saveSettings: reglerLeProjet } = await import("@/lib/projects");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { mockSocialDeps, fakeImage } = await import("./social-v2-mock");
  const { runWithLang, setUserLang } = await import("@/lib/i18n-server");
  const soi = await import("@/lib/social-v2/soi-meme");
  const { applySocialEdit, editPostV2 } = await import("@/lib/social-v2/engine");
  const ap = await import("@/lib/social-v2/autopilot");
  const auto = await import("@/lib/social-v2/automations");
  const { heuresDuRythme } = await import("@/lib/social-v2/heures");
  const { jourPlus } = await import("@/lib/saison/moments");
  const { createOnePost } = await import("@/lib/social-v2/single");
  const { socialStrategy } = await import("@/lib/social-v2/strategy");
  const { planCalendar, readCalendar, remindDue, publicationsDatees } = await import("@/lib/syna-agent/calendar");
  const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const JOUR = 86_400_000, TZ = "Europe/Paris", ymd = (t: number) => formatInTimeZone(t, TZ, "yyyy-MM-dd"), heure = (t: number) => formatInTimeZone(t, TZ, "HH:mm");
  const etat = (x: string) => one<any>("SELECT * FROM posts WHERE id=?", x);

  const projet = async (genre: "cosmetic" | "artisan" = "cosmetic", forfait: "creer" | "vendre" | "dominer" = "dominer") => {
    const u = await createUser(`tient-${Date.now()}-${Math.random()}@test.fr`, "motdepasse-test", "A"), pid = seedImageFixture(u.id, genre);
    grantProjectPlan(pid, forfait);
    const p = loadProject(pid);
    return { u, p, photos: [(await fakeImage(p, "un.jpg")).id, (await fakeImage(p, "deux.jpg")).id, (await fakeImage(p, "trois.jpg")).id], film: (await fakeImage(p, "film.mp4", "video")).id };
  };
  const TEXTES = ["Le soir, la lumière baisse et la peau se repose.", "Au réveil, une noisette suffit pour toute la journée.", "Dans le sac de voyage, le flacon tient debout."];
  const ecrire = (x: Awaited<ReturnType<typeof projet>>, i: number, plus: object = {}) => fr(() => soi.creerSoiMeme(x.p, x.u.id, { cle: `${id()}abcd`, networks: ["instagram"] as any, title: "", caption: TEXTES[i], hashtags: "", link: null, media: [x.photos[i]], at: now() + (i + 2) * JOUR, brouillon: false, ...plus })).ids[0];

  it("le jour se retire : elle reste validée, et ne revient pas à son ancienne date", async () => {
    const x = await projet(), a = ecrire(x, 0);
    expect(editPostV2(x.p, a, { scheduledAt: null })).toEqual({ reapproval: false });
    expect(etat(a)).toMatchObject({ scheduled_at: null, status: "approved" });
    // Programmée sur un compte relié : sans jour, elle n'a plus d'heure d'envoi.
    run("UPDATE posts SET scheduled_at=?, status='scheduled' WHERE id=?", now() + JOUR, a);
    editPostV2(x.p, a, { scheduledAt: null });
    expect(etat(a)).toMatchObject({ scheduled_at: null, status: "approved" });
  });

  it("le format suit les photos posées : plusieurs, une seule, une vidéo ; une story reste une story", async () => {
    const x = await projet(), a = ecrire(x, 0), format = (medias: string[]) => { editPostV2(x.p, a, { media: medias }); return etat(a).format; };
    expect(etat(a).format).toBe("image");
    expect(format(x.photos)).toBe("carousel");
    expect(format([x.photos[1]])).toBe("image");
    expect(format([x.film])).toBe("reel");
    expect(format([x.photos[0]])).toBe("image");
    run("UPDATE posts SET format='story' WHERE id=?", a);
    expect(format([x.photos[2]])).toBe("story");
    // Aucun fichier : ce qui était prévu reste prévu.
    expect(format([])).toBe("story");
    // Un autre réseau : le format vient des fichiers, pas du réseau d'avant.
    editPostV2(x.p, a, { media: x.photos, network: "pinterest" }); editPostV2(x.p, a, { network: "instagram" });
    expect(etat(a)).toMatchObject({ network: "instagram", format: "carousel" });
  });

  it("un autre réseau : le compte de l'ancien ne la suit pas", async () => {
    const x = await projet(), a = ecrire(x, 0), compte = (provider: string) => { const c = id(); run("INSERT INTO connections (id,user_id,provider,external_id,name,scopes,status,created_at,updated_at) VALUES (?,?,?,?,?,'','active',?,?)", c, x.u.id, provider, c, provider, now(), now()); return c; };
    const ig = compte("instagram"), fb = compte("facebook");
    editPostV2(x.p, a, { connectionId: ig }); editPostV2(x.p, a, { network: "facebook" });
    expect(etat(a).connection_id).toBe(fb);
    editPostV2(x.p, a, { network: "pinterest" });
    expect(etat(a).connection_id).toBeNull();
  });

  it("déplacée, corrigée ou supprimée dans l'onglet Publications : le calendrier de SINA et le rappel du matin suivent", async () => {
    const x = await projet(), ids = [0, 1, 2].map((i) => ecrire(x, i, { at: null }));
    fr(() => planCalendar(x.p, { days: 7, perDay: 1, networks: ["instagram"] }));
    const case_ = (ref: string) => readCalendar(x.p.id)!.entries.find((e) => e.ref === ref), [a, b, c] = ids;
    expect(ids.every((y) => case_(y))).toBe(true);
    const voulu = now() + 6 * JOUR;
    editPostV2(x.p, a, { scheduledAt: voulu });
    expect(case_(a)).toMatchObject({ at: voulu, ymd: ymd(voulu), time: heure(voulu) });
    editPostV2(x.p, a, { media: [x.photos[1], x.photos[2]] });
    expect(case_(a)).toMatchObject({ assetIds: [x.photos[1], x.photos[2]], format: "carousel" });
    // Sans jour, elle n'a plus de case.
    editPostV2(x.p, a, { scheduledAt: null }); expect(case_(a)).toBeUndefined();
    // « Décale tout d'un jour » déplace aussi les cases.
    const avant = case_(b)!.at;
    await fr(() => applySocialEdit(x.p, "décale tout d'un jour", mockSocialDeps().deps, { confirm: true }));
    expect([ymd(etat(b).scheduled_at), heure(etat(b).scheduled_at)]).toEqual([jourPlus(ymd(avant), 1), heure(avant)]); expect(case_(b)!.at).toBe(etat(b).scheduled_at);
    // Supprimée, puis remise.
    fr(() => soi.retirerPublication(x.p, c)); expect(case_(c)).toBeUndefined();
    fr(() => soi.remettrePublication(x.p, c)); expect(case_(c)).toBeDefined();
    // Le rappel du matin ne parle plus d'une publication supprimée.
    fr(() => soi.retirerPublication(x.p, b)); fr(() => soi.retirerPublication(x.p, c));
    for (const y of [b, c]) { const le = Math.max(etat(y).scheduled_at, now()); await fr(() => remindDue(Date.parse(`${ymd(le)}T10:00:00Z`))); }
    expect(all("SELECT 1 FROM notifications WHERE project_id=? AND title LIKE 'Aujourd''hui%'", x.p.id)).toEqual([]);
    expect(publicationsDatees(x.p.id, TZ).map((y) => y.id)).toEqual([]);
  });

  it("« Publiées » retrouve toutes celles qui sont en ligne, même d'il y a des mois ; le reste de la liste garde sa période", async () => {
    const x = await projet(), [vieille, retard, neuve] = [0, 1, 2].map((i) => ecrire(x, i, { at: now() + (i + 1) * JOUR })), depuis = now() - 40 * JOUR;
    run("UPDATE posts SET status='published', scheduled_at=?, published_at=? WHERE id=?", now() - 90 * JOUR, now() - 90 * JOUR, vieille);
    run("UPDATE posts SET scheduled_at=? WHERE id=?", now() - 90 * JOUR, retard);
    const auth = await import("@/lib/auth"), qui = vi.spyOn(auth, "requireUser").mockResolvedValue(x.u as never);
    try {
      const { GET } = await import("@/app/api/projects/[id]/social/v2/route");
      const lire = async (plus = "") => { const r = await GET(new Request(`http://localhost/api/projects/${x.p.id}/social/v2?from=${depuis}&to=${now() + 120 * JOUR}${plus}`), { params: Promise.resolve({ id: x.p.id }) } as never), d = await r.json(); return { ids: d.posts.map((y: { id: string }) => y.id), enLigne: d.stats.counts.published }; };
      expect(await lire()).toEqual({ ids: [neuve], enLigne: 1 });
      expect(await lire("&publiees=1")).toEqual({ ids: [vieille, neuve], enLigne: 1 });
    } finally { qui.mockRestore(); }
  });

  it("le rappel du matin parle la langue du client : la tâche de fond n'a aucun écran pour la lui dire", async () => {
    const x = await projet(), a = ecrire(x, 0, { at: now() + JOUR });
    setUserLang(x.u.id, "en"); await remindDue(Date.parse(`${ymd(etat(a).scheduled_at)}T10:00:00Z`));
    expect(all<{ title: string }>("SELECT title FROM notifications WHERE project_id=?", x.p.id).map((n) => n.title)).toContain("Today: 1 post to do");
  });

  it("une demande en une phrase que le forfait refuse dit pourquoi, jamais seulement « non modifiée »", async () => {
    const x = await projet("cosmetic", "creer"); ecrire(x, 0);
    const r = await fr(() => applySocialEdit(x.p, "décale tout de 3 semaines", mockSocialDeps().deps, { confirm: true }));
    expect(r.applied).toBe(false); expect(r.summary).toMatch(/0 fait, 1 non modifiée\. Le forfait prépare jusqu'à 7 jours à l'avance/);
  });

  // ------------------------------------------------------------------ le rythme automatique

  it("les heures montrées sont les heures utilisées", async () => {
    expect(heuresDuRythme([], 1)).toEqual(["09:00"]);
    expect(heuresDuRythme(["10:00"], 2)).toEqual(["10:00", "12:30"]);
    expect(heuresDuRythme(["12:30"], 2)).toEqual(["12:30", "18:00"]);
    expect(heuresDuRythme(["18:00", "18:00", "7h"], 3)).toEqual(["18:00", "12:30", "11:00"]);
    expect(heuresDuRythme(["08:00", "09:00", "10:00"], 1)).toEqual(["08:00"]);
    for (const n of [1, 2, 3, 4, 5]) expect(new Set(heuresDuRythme(["11:00"], n)).size).toBe(n);
    const x = await projet();
    fr(() => ap.saveSettings(x.p, { active: true, perDay: 2, slots: ["10:00"], horizonDays: 2, platforms: ["instagram"] }));
    await fr(() => ap.runAutopilot(x.p, mockSocialDeps().deps));
    expect([...new Set(all<{ at: number }>("SELECT scheduled_at at FROM posts WHERE project_id=?", x.p.id).map((y) => heure(y.at)))].sort()).toEqual(["10:00", "12:30"]);
  });

  it("changer l'heure ne double pas les jours déjà préparés ; en vouloir plus par jour les complète", async () => {
    const x = await projet(), compte = () => { const m = new Map<string, number>(); for (const y of all<{ at: number }>("SELECT scheduled_at at FROM posts WHERE project_id=?", x.p.id)) m.set(ymd(y.at), (m.get(ymd(y.at)) ?? 0) + 1); return [...new Set(m.values())]; };
    const passe = async (c: object) => { fr(() => ap.saveSettings(x.p, c)); return (await fr(() => ap.runAutopilot(x.p, mockSocialDeps().deps))).created; };
    expect(await passe({ active: true, perDay: 1, slots: ["09:00"], horizonDays: 3, platforms: ["instagram"] })).toBe(3);
    expect(await passe({ slots: ["17:00"] })).toBe(0); expect(compte()).toEqual([1]);
    expect(await passe({ perDay: 2, slots: ["17:00", "19:00"] })).toBe(3); expect(compte()).toEqual([2]);
    // Un réseau de plus : la même publication, à la même heure.
    expect(await passe({ perDay: 1, slots: ["09:00"], platforms: ["instagram", "facebook"] })).toBe(3);
  });

  it("le ton choisi accompagne chaque publication préparée ; le fuseau est celui du projet", async () => {
    const x = await projet();
    fr(() => ap.saveSettings(x.p, { active: true, perDay: 1, horizonDays: 1, platforms: ["instagram"], tone: " chaleureux, direct " }));
    reglerLeProjet(x.p.id, { ...x.p.settings, timezone: "America/Montreal" });
    const p = loadProject(x.p.id);
    expect(ap.getSettings(p).config.timezone).toBe("America/Montreal");
    await fr(() => ap.runAutopilot(p, mockSocialDeps().deps));
    const y = one<{ at: number; brief: string }>("SELECT scheduled_at at, brief FROM posts WHERE project_id=?", p.id)!;
    expect(formatInTimeZone(y.at, "America/Montreal", "HH:mm")).toBe("09:00");
    expect(JSON.parse(y.brief).request).toBe("Ton voulu : chaleureux, direct.");
  });

  it("chaque passage se note, celui de « Préparer maintenant » aussi ; un échec dit sa raison dans la langue du client", async () => {
    const x = await projet(), dernier = () => ap.getSettings(loadProject(x.p.id));
    fr(() => ap.saveSettings(x.p, { active: true, perDay: 1, horizonDays: 2, platforms: ["instagram"] }));
    fr(() => ap.noterLePassage(x.p.id, { created: 2, produced: 0, paidJob: null, approved: 0, scheduled: 0, waiting: 1, refused: [], notes: [] }));
    expect(dernier()).toMatchObject({ lastResult: "2 préparées, 1 à relire." }); expect(dernier().lastRunAt).toBeGreaterThan(now() - 60_000);
    // Un prestataire sans angle choisi : rien ne se prépare, et c'est dit.
    const u = await createUser(`tient-svc-${Date.now()}-${Math.random()}@test.fr`, "motdepasse-test", "A"), pid = seedImageFixture(u.id, "artisan");
    native.grantProjectPlan(pid, "dominer"); setUserLang(u.id, "en");
    ap.saveSettings(loadProject(pid), { active: true, perDay: 1, horizonDays: 2, platforms: ["facebook"] });
    run("UPDATE social_settings SET next_run_at=0 WHERE project_id=?", pid);
    await ap.runDueAutopilots(() => mockSocialDeps().deps);
    expect(ap.getSettings(loadProject(pid)).lastResult).toMatch(/^Nothing was prepared\. .+/);
    expect(ap.autopilotLog(pid)[0]).toMatchObject({ action: "run", detail: ap.getSettings(loadProject(pid)).lastResult });
  });

  // ------------------------------------------------------------------ les règles gratuites

  it("une règle existe une seule fois : rallumée, jamais doublée ; éteinte, ses doublons d'avant s'éteignent avec elle", async () => {
    const { p } = await projet(), regles = () => auto.listAutomations(p.id).map((r) => r.status);
    const a = auto.createAutomation(p.id, "require_validation");
    expect(auto.createAutomation(p.id, "require_validation")).toBe(a); expect(regles()).toEqual(["active"]);
    run("INSERT INTO social_automations (id,project_id,kind,config,status,created_at,updated_at) VALUES (?,?,'require_validation','{}','active',?,?)", id(), p.id, now() + 5, now());
    auto.setAutomationStatus(p.id, a, "paused"); expect(regles()).toEqual(["paused", "paused"]);
    auto.setAutomationStatus(p.id, a, "active"); expect(regles()).toEqual(["active", "paused"]);
  });

  it("« Tout mettre en pause » arrête aussi la préparation de la semaine ; elle passe dès la reprise", async () => {
    const { p } = await projet(), combien = () => one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id=?", p.id)!.n;
    auto.createAutomation(p.id, "prepare_next_week"); fr(() => ap.pauseAll(p, true));
    await auto.runDueAutomations(); expect(combien()).toBe(0);
    expect(auto.listAutomations(p.id)[0].last_run_at).toBeNull();
    fr(() => ap.pauseAll(p, false));
    await auto.runDueAutomations(); expect(combien()).toBeGreaterThan(0);
  });

  it("« Préparer la semaine suivante » marche sans calendrier d'avant, avec les réglages du rythme ; une publication faite seule n'est pas un modèle", async () => {
    const x = await projet();
    fr(() => ap.saveSettings(x.p, { perDay: 1, slots: ["08:15"], platforms: ["facebook"], weekdays: [1, 3, 5] }));
    const seule = fr(() => createOnePost(x.p, { kind: "image", date: ymd(now() + 20 * JOUR), time: "22:00", timezone: TZ, platforms: [{ platform: "pinterest" }], subject: { kind: "product", key: "main" } as never }));
    auto.createAutomation(x.p.id, "prepare_next_week"); await auto.runDueAutomations();
    const l = all<{ at: number; network: string }>("SELECT scheduled_at at, network FROM posts WHERE project_id=? AND plan_id!=?", x.p.id, seule.planId);
    expect(l).toHaveLength(3); expect(new Set(l.map((y) => `${y.network} ${heure(y.at)}`))).toEqual(new Set(["facebook 08:15"]));
    expect(auto.listAutomations(x.p.id)[0].last_result).toBe("3 brouillons préparés.");
  });

  it("un prestataire sans angle : un simple rappel s'allume, déplacer se fait ; seule la règle qui rédige demande l'angle", async () => {
    const u = await createUser(`tient-angle-${Date.now()}-${Math.random()}@test.fr`, "motdepasse-test", "A"), pid = seedImageFixture(u.id, "artisan");
    native.grantProjectPlan(pid, "dominer");
    const auth = await import("@/lib/auth"), qui = vi.spyOn(auth, "requireUser").mockResolvedValue(u as never);
    try {
      const { POST } = await import("@/app/api/projects/[id]/social/v2/route");
      const envoyer = async (corps: object) => { const r = await POST(new Request(`http://localhost/api/projects/${pid}/social/v2`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }), { params: Promise.resolve({ id: pid }) } as never); return { statut: r.status, corps: await r.json() }; };
      expect((await envoyer({ action: "automation", kind: "require_validation" })).statut).toBe(200);
      expect((await envoyer({ action: "automation", kind: "prepare_next_week" })).statut).toBe(409);
      const at = Math.floor((now() + 3 * JOUR) / 60_000) * 60_000, post = id();
      run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,media,scheduled_at,created_at,updated_at) VALUES('v2',?,?,'facebook','image','review','Un','Deux','[]',?,?,?)", post, pid, at, now(), now());
      const r = await envoyer({ action: "edit", text: "décale tout d'un jour", confirm: true });
      expect([r.statut, r.corps.applied]).toEqual([200, true]); expect([ymd(etat(post).scheduled_at), heure(etat(post).scheduled_at)]).toEqual([jourPlus(ymd(at), 1), heure(at)]);
    } finally { qui.mockRestore(); }
  });

  it("le thème choisi pour une publication commande son texte ; sans matière, le sujet le sert", async () => {
    const x = await projet(), s = fr(() => socialStrategy(x.p, { lang: "fr", platforms: ["instagram"], startDate: ymd(now()), days: 1, perDay: 1 } as never));
    const un = (pillar: string, sujetParDefaut = true) => { const r = fr(() => createOnePost(x.p, { kind: "image", date: ymd(now() + 5 * JOUR), time: "11:30", timezone: TZ, platforms: [{ platform: "instagram" }], pillar, subject: { kind: "product", key: "main" } as never, sujetParDefaut })), post = etat(r.ids[0]); return { ...post, matiere: JSON.parse(post.brief).material as string }; };
    const faites = s.pillars.map((y) => un(y.id));
    // Chaque thème donne sa publication, même celui qui pèse le moins dans son calendrier.
    expect(faites.map((y) => [y.pillar, y.objective])).toEqual(s.pillars.map((y) => [y.id, y.objective]));
    expect(faites.some((y) => !y.matiere.startsWith("sujet:"))).toBe(true); expect(faites.map((y) => y.matiere)).not.toContain("missing");
    // Le sujet qu'il a vraiment choisi (création avec l'IA) garde le dernier mot.
    expect(s.pillars.every((y) => un(y.id, false).matiere.startsWith("sujet:"))).toBe(true);
  });

  it("un refus dit sa raison en mots, dans la langue de l'écran ; jamais l'état tel qu'il est écrit en base", async () => {
    const x = await projet(), [a, b] = [0, 1].map((i) => ecrire(x, i, { at: now() + (i + 2) * JOUR })), { approve, planFromAsk } = await import("@/lib/social-v2/engine"), { schedulePosts } = await import("@/lib/social-v2/scheduler");
    run("UPDATE posts SET status='published' WHERE id=?", a); run("UPDATE posts SET status='draft' WHERE id=?", b);
    const raisons = (ui: "fr" | "en") => runWithLang({ ui, content: "fr" }, () => [...approve(x.p, [a], x.u.id).refused, ...schedulePosts([a, b], () => ({ blocking: [] })).refused].map((r) => r.reason));
    expect(raisons("fr")).toEqual(["déjà publiée", "déjà publiée", "à valider d'abord"]);
    expect(raisons("en")).toEqual(["already posted", "already posted", "to approve first"]);
    // Son calendrier demandé en une phrase : les remarques suivent la langue de l'écran, pas celle des textes à écrire.
    const y = await projet("cosmetic", "creer"), notes = runWithLang({ ui: "en", content: "fr" }, () => planFromAsk(y.p, "3 posts a day for 90 days, then schedule them", { lang: "fr" }).notes);
    expect(notes).toEqual(expect.arrayContaining(["3 posts a day asked for: limited to 1 by your plan", "90 days asked for: limited to 7 days by your plan"])); expect(notes.join(" ")).not.toMatch(/[éèêàç]|jours|votre/);
  });

  it("la nuit du changement d'heure, « demain » est le jour d'après au calendrier, jamais le jour même", async () => {
    // Le 25 octobre 2026 dure 25 heures : à minuit et demi, « dans 24 heures » tombe encore le 25.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-10-24T22:30:00Z") });
    try {
      const { movedAt, resolveTargets } = await import("@/lib/social-v2/local-edit"), { atZoned } = await import("@/lib/social-v2/planner"), x = await projet();
      const lignes = ["2026-10-25", "2026-10-26", "2026-10-27"].map((j) => ({ id: j, status: "review", scheduled_at: atZoned(j, "11:30", TZ), timezone: TZ, network: "instagram", format: "image", plan_id: null }));
      const vises = (texte: string) => resolveTargets(texte, lignes as never, now()).map((r) => r.id);
      expect([vises("supprime les publications de demain"), vises("supprime les publications d'après-demain")]).toEqual([["2026-10-26"], ["2026-10-27"]]);
      expect(heure(movedAt(atZoned("2026-10-24", "11:30", TZ), TZ, { days: 1 }))).toBe("11:30");
      fr(() => ap.saveSettings(x.p, { active: true, perDay: 1, horizonDays: 3, platforms: ["instagram"] }));
      await fr(() => ap.runAutopilot(x.p, mockSocialDeps().deps));
      expect(all<{ at: number }>("SELECT scheduled_at at FROM posts WHERE project_id=? ORDER BY scheduled_at", x.p.id).map((r) => ymd(r.at))).toEqual(["2026-10-26", "2026-10-27", "2026-10-28"]);
    } finally { vi.useRealTimers(); }
  });

  it("le premier jour libre se compte dans le fuseau du projet, comme son calendrier", async () => {
    const { prochainJourLibre } = await import("@/lib/social-v2/jour-libre"), la = new Date("2026-12-23T10:00:00Z");
    // 23 h 30 à Londres le 24 : à Paris, c'est déjà le 25. Le 24 est donc libre, le 25 pris.
    const prise = [{ status: "review", scheduledAt: Date.parse("2026-12-24T23:30:00Z") }];
    expect(prochainJourLibre(prise, la, 60, TZ)).toBe("2026-12-24");
    expect(prochainJourLibre([...prise, { status: "approved", scheduledAt: Date.parse("2026-12-24T10:30:00Z") }], la, 60, TZ)).toBe("2026-12-26");
  });
});
