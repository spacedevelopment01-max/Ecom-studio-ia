/**
 * L'HEURE DE SON ENTREPRISE SE CHANGE (24 décembre 2026). Toujours celle de Paris, sans aucun écran pour le dire : un client de La Réunion recevait sa journée
 * à onze heures, et ses publications partaient trois heures trop tard. Aucun réseau, aucune IA, clients inventés.
 */
import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { formatInTimeZone } from "date-fns-tz";
import { account, project } from "./conversation209-fixtures";
import { id as neuf, now, one, run } from "@/lib/db";
import { changerDeFuseau } from "@/lib/fuseau-du-projet";
import { FUSEAUX, fuseauDeLaListe, fuseauDit, fuseauValable } from "@/lib/fuseaux";
import { loadProject } from "@/lib/projects";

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
});
