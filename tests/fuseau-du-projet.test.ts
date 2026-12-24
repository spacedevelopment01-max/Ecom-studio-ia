/**
 * L'HEURE DE SON ENTREPRISE SE CHANGE (24 décembre 2026). Toujours celle de Paris, sans aucun écran pour le dire : un client de La Réunion recevait sa journée
 * à onze heures, et ses publications partaient trois heures trop tard. Aucun réseau, aucune IA, clients inventés.
 */
import { describe, expect, it, vi } from "vitest";
const etat = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => etat.user, currentUser: async () => etat.user }));
import { formatInTimeZone } from "date-fns-tz";
import { account, project } from "./conversation209-fixtures";
import { id as neuf, now, one, run } from "@/lib/db";
import { changerDeFuseau } from "@/lib/fuseau-du-projet";
import { FUSEAUX, fuseauDeLaListe, fuseauDit, fuseauValable, fuseauDuLieu } from "@/lib/fuseaux";
import { loadProject } from "@/lib/projects";
import { activityTools } from "@/lib/syna-agent/tools/activity";
import { creerAgenda } from "@/lib/agenda";

const REUNION = "Indian/Reunion";

describe("la liste", () => {
  it("chaque endroit est un vrai fuseau, dit dans les deux langues", () => {
    for (const f of FUSEAUX) { expect(fuseauValable(f.id), f.id).toBe(true); expect(f.fr && f.en).toBeTruthy(); }
    expect(new Set(FUSEAUX.map((f) => f.id)).size).toBe(FUSEAUX.length);
    expect(fuseauValable("Lune/Mer_de_la_Tranquillité")).toBe(false);
    expect(fuseauDit(REUNION, "fr")).toBe("La Réunion");
  });
  it("l'appareil d'un client dit souvent la ville d'à côté : c'est la même heure", () => {
    expect(fuseauDeLaListe("Europe/Brussels")).toBe("Europe/Paris");
    expect(fuseauDeLaListe("America/Martinique")).toBe("America/Guadeloupe");
    expect(fuseauDeLaListe("Africa/Abidjan")).toBe("Africa/Dakar");
    expect(fuseauDeLaListe(REUNION)).toBe(REUNION);
    // Nulle part dans la liste : on garde le sien.
    expect(fuseauDeLaListe("Asia/Tokyo")).toBe("Asia/Tokyo");
  });
});

describe("changer d'heure", () => {
  const publication = (pid: string, quand: string, status = "planned", tz = "Europe/Paris") => { const id = neuf(); run("INSERT INTO posts (id, project_id, network, format, status, scheduled_at, timezone, title, caption, created_at, updated_at) VALUES (?,?,'instagram','image',?,?,?,'x','x',1,1)", id, pid, status, Date.parse(quand), tz); return id; };
  const heure = (id: string) => { const p = one<{ scheduled_at: number; timezone: string }>("SELECT scheduled_at, timezone FROM posts WHERE id=?", id)!; return `${formatInTimeZone(p.scheduled_at, p.timezone, "yyyy-MM-dd HH:mm")} ${p.timezone}`; };

  it("ce qui est prévu garde son heure écrite, à la sienne ; ce qui est parti ne bouge pas", async () => {
    const pid = project(await account()) as string, prevue = publication(pid, "2099-06-10T09:30:00Z"), partie = publication(pid, "2099-06-10T09:30:00Z", "published"), hier = publication(pid, "2020-06-10T09:30:00Z");
    expect(heure(prevue)).toBe("2099-06-10 11:30 Europe/Paris");
    expect(changerDeFuseau(pid, REUNION)).toBe(1);
    expect(loadProject(pid).settings.timezone).toBe(REUNION);
    expect(heure(prevue)).toBe(`2099-06-10 11:30 ${REUNION}`);
    expect(heure(partie)).toBe("2099-06-10 11:30 Europe/Paris");
    expect(heure(hier)).toContain("Europe/Paris");
    // Revenir en arrière rend tout comme avant ; le même choix ne fait rien.
    expect(changerDeFuseau(pid, REUNION)).toBe(0);
    changerDeFuseau(pid, "Europe/Paris");
    expect(heure(prevue)).toBe("2099-06-10 11:30 Europe/Paris");
    expect(() => changerDeFuseau(pid, "Nulle/Part")).toThrow();
  });

  it("le calendrier de SINA et l'agenda des rendez-vous suivent, sans rien perdre d'autre", async () => {
    const pid = project(await account()) as string;
    run("INSERT INTO syna_calendars(project_id,plan_json,created_at,updated_at) VALUES(?,?,?,?)", pid, JSON.stringify({ settings: { timezone: "Europe/Paris", perDay: 2 }, entries: [{ ymd: "2099-01-02", time: "11:30" }] }), now(), now());
    run("CREATE TABLE IF NOT EXISTS agenda_studio (project_id TEXT PRIMARY KEY, section TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
    run("INSERT INTO agenda_studio (project_id, section, version, updated_at) VALUES (?,?,1,?)", pid, JSON.stringify({ type: "an-salon", settings: { timezone: "Europe/Paris", slot_step: 30 } }), now());
    changerDeFuseau(pid, REUNION);
    expect(JSON.parse(one<{ plan_json: string }>("SELECT plan_json FROM syna_calendars WHERE project_id=?", pid)!.plan_json)).toEqual({ settings: { timezone: REUNION, perDay: 2 }, entries: [{ ymd: "2099-01-02", time: "11:30" }] });
    const a = one<{ section: string; version: number }>("SELECT section, version FROM agenda_studio WHERE project_id=?", pid)!;
    expect(JSON.parse(a.section).settings).toEqual({ timezone: REUNION, slot_step: 30 });
    expect(a.version).toBe(2);
  });

  it("SINA la change quand il lui dit d'où il écrit, et l'agenda naît à la bonne heure", async () => {
    const u = await account(), pid = project(u) as string, outil = activityTools.find((x) => x.name === "activity.company")!, prevue = publication(pid, "2099-06-10T09:30:00Z");
    const r = await outil.run({ user: u, projectId: pid, conversationId: "x" } as never, { fuseau: REUNION } as never);
    expect(r).toMatchObject({ ok: true, changes: [expect.objectContaining({ after: REUNION, verified: true })] });
    expect(r.summary).toMatch(/La Réunion, 1 publication/);
    expect(heure(prevue)).toBe(`2099-06-10 11:30 ${REUNION}`);
    run("UPDATE projects SET business_type='services' WHERE id=?", pid);
    expect(creerAgenda(pid).section.settings).toMatchObject({ timezone: REUNION });
    // Le lieu se dit comme le client le dit ; un lieu que le Studio ne connaît pas ne change rien et se dit.
    for (const [dit, id] of [["La Réunion", REUNION], ["île de la Réunion", REUNION], ["Martinique", "America/Guadeloupe"], ["québec", "America/Toronto"], ["Belgique", "Europe/Paris"], ["Europe/Brussels", "Europe/Paris"], ["Côte d'Ivoire", "Africa/Dakar"], ["États-Unis, côte ouest", "America/Los_Angeles"], ["Maroc", "Africa/Casablanca"], ["je vis à New York", "America/New_York"], ["Tahiti", "Pacific/Tahiti"], ["au Mali", "Africa/Dakar"]]) expect(fuseauDuLieu(dit), dit).toBe(id);
    for (const dit of ["Atlantide", "x", "Nulle/Part", "États-Unis"]) expect(fuseauDuLieu(dit), dit).toBeNull();
    const refus = await outil.run({ user: u, projectId: pid, conversationId: "x" } as never, { fields: { phone: "04 00 00 00 00" }, fuseau: "Atlantide" } as never);
    expect(refus).toMatchObject({ ok: false, summary: expect.stringContaining("rien n'a changé"), hint: expect.stringContaining("La Réunion") });
  });

  it("il la choisit dans « Votre entreprise » : la fenêtre la retrouve, ce qui est prévu garde son heure écrite", async () => {
    const { GET, POST } = await import("@/app/api/projects/[id]/entreprise/route"), u = (etat.user = await account()) as Awaited<ReturnType<typeof account>>, pid = project(u) as string, ctx = { params: Promise.resolve({ id: pid }) } as never;
    const lire = async () => (await (await GET(new Request("http://studio.test/x"), ctx)).json()) as { fuseau: string }, poser = (corps: object) => POST(new Request("http://studio.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ valeurs: {}, ...corps }) }), ctx);
    const prevue = publication(pid, "2099-06-10T09:30:00Z");
    expect((await lire()).fuseau).toBe("Europe/Paris");
    expect(await (await poser({ fuseau: REUNION })).json()).toMatchObject({ fuseau: REUNION });
    expect((await lire()).fuseau).toBe(REUNION);
    expect(heure(prevue)).toBe(`2099-06-10 11:30 ${REUNION}`);
    // Une autre case corrigée ne la remet pas à Paris ; une heure inconnue est refusée avant de rien changer.
    await poser({ valeurs: { legalName: "Atelier d'essai" } });
    expect((await lire()).fuseau).toBe(REUNION);
    const refus = await poser({ valeurs: { legalName: "Autre" }, fuseau: "Nulle/Part" });
    expect(refus.status).toBe(422);
    expect(await lire()).toMatchObject({ fuseau: REUNION, valeurs: { legalName: "Atelier d'essai" } });
  });

  it("posée par les réglages du projet, elle suit la même règle", async () => {
    const { PATCH } = await import("@/app/api/projects/[id]/route"), u = (etat.user = await account()) as Awaited<ReturnType<typeof account>>, pid = project(u) as string, prevue = publication(pid, "2099-06-10T09:30:00Z");
    const changer = (settings: object) => PATCH(new Request("http://studio.test/x", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ settings }) }), { params: Promise.resolve({ id: pid }) } as never);
    expect((await changer({ timezone: REUNION, peopleAllowed: true })).status).toBe(200);
    expect(loadProject(pid).settings).toMatchObject({ timezone: REUNION, peopleAllowed: true });
    expect(heure(prevue)).toBe(`2099-06-10 11:30 ${REUNION}`);
    expect((await changer({ timezone: "Nulle/Part" })).status).toBe(400);
  });

  it("à l'inscription, son compte prend l'heure de son appareil ; ses projets naissent à cette heure-là", async () => {
    const { requestRegistration, confirmRegistration } = await import("@/lib/registration"), { hmac, randomToken } = await import("@/lib/secrets"), jeton = randomToken(32), email = `ile-${neuf()}@essai.test`;
    await requestRegistration({ email, password: "un-mot-de-passe", name: "Île", lang: "fr", next: "/studio" });
    run("UPDATE pending_registrations SET token_hash=? WHERE email=?", hmac(jeton), email);
    expect((await confirmRegistration(jeton, "un-mot-de-passe", REUNION)).user.timezone).toBe(REUNION);
  });
});
