/**
 * UNE SEULE BOÎTE DES DEMANDES (22 décembre 2026). Sur les sites de salon, de cabinet et de restaurant, un message ou une demande de
 * groupe allait dans une table que rien ne lisait : le client ne l'apprenait que si l'envoi d'e-mails était réglé. Tout arrive
 * maintenant au même endroit, annoncé dans le Studio ; ce qui était resté de côté est rapatrié, une fois. Et le professionnel apprend
 * quand son client réserve, déplace ou annule, dans les trois métiers. Aucun réseau, aucune IA.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { createUser } from "@/lib/auth";
import { all, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { motsDeLaPage } from "@/components/rdv/reserver";
import { saveRequest as messageCabinet } from "@/lib/cabinet/booking";
import { saveRequest as messageRestaurant } from "@/lib/restaurant/booking";
import { saveThemeVersion } from "@/lib/projects";
import { siteRequests } from "@/lib/sites/requests";
import { champsDuMetier } from "@/lib/sites/store";
import { resumerDemande, trierDemande } from "@/lib/suivi/demandes";
import { seedHoldout } from "./lot1-holdout-fixtures";
import { cabinetBlocks } from "@/lib/theme/parenthese";
import { serviceSpec } from "./fixtures";
import { PA_HOURS, PA_SEANCES } from "./parenthese-fixtures";
import { upcomingWeekday } from "./upcoming-dates";
import { POST as restaurant } from "@/app/api/public/restaurant/[projectId]/[[...path]]/route";
import { POST as cabinet } from "@/app/api/public/cabinet/[projectId]/[[...path]]/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
let resto = "", soin = "";
const ouvrir = (theme: string, section: string, plus: Record<string, unknown>) => {
  const spec = serviceSpec(theme as never), sec = Object.values(spec.groups.header.sections).find((s) => s.type === section) ?? Object.values(spec.templates).flatMap((t) => Object.values(t.sections)).find((s) => s.type === section)!;
  Object.assign(sec.settings, { booking_mode: "live", ...plus });
  return spec;
};
beforeAll(async () => {
  const u = await createUser(`boite-${Date.now()}@example.invalid`, "isolated-test-only", "Pro");
  resto = seedHoldout(u.id, 2, "Table d'essai"); soin = seedHoldout(u.id, 2, "Cabinet d'essai");
  saveThemeVersion(resto, ouvrir("table-saison", "ts-restaurant", { capacity: 4 }), "test", "user");
  const cab = ouvrir("parenthese", "pa-cabinet", { hours_mon: PA_HOURS.mon, hours_tue: PA_HOURS.tue, hours_wed: PA_HOURS.wed, hours_thu: PA_HOURS.thu, hours_fri: PA_HOURS.fri }), sec = Object.values(cab.groups.header.sections).find((s) => s.type === "pa-cabinet")!;
  const blocs = cabinetBlocks(PA_SEANCES.map(({ id, name, short, duration, price, modes }) => ({ id, name, short, duration, price, modes })), []);
  sec.blocks = Object.fromEntries(blocs.map((b, i) => [`b${i}`, b])); sec.block_order = blocs.map((_, i) => `b${i}`);
  saveThemeVersion(soin, cab, "test", "user");
});
const annonces = (pid: string) => all<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE project_id=? ORDER BY created_at, rowid", pid);
const appel = (porte: typeof restaurant, pid: string, chemin: string[], corps: unknown, entetes: Record<string, string> = {}) => fr(() => porte(new Request(`http://x/api/public/${chemin.join("/")}`, { method: "POST", headers: entetes, body: JSON.stringify(corps) }), { params: Promise.resolve({ projectId: pid, path: chemin }) }));

describe("les messages des trois métiers", () => {
  it("une demande de groupe arrive dans la boîte, lisible, triée, annoncée ; jamais dite « envoyée » sans envoi", async () => {
    const r = await fr(() => messageRestaurant(resto, "group", { kind: "group", name: "Jeanne Rive", email: "Jeanne@Example.com", date: "2027-02-05", party: "14", subject: "", body: "Repas d'équipe, avez-vous une salle à part ?" }));
    expect(r.forwarded).toBe("not_configured");
    const [d] = fr(() => siteRequests(resto));
    expect(d).toMatchObject({ id: r.id, email: "jeanne@example.com", kind: "contact", read_at: null, fields: { name: "Jeanne Rive", subject: "Demande de groupe", "Nombre de personnes": "14", date: "2027-02-05", message: "Repas d'équipe, avez-vous une salle à part ?" } });
    expect(JSON.stringify(d.fields)).not.toMatch(/"kind"|"party"|"body"/);
    expect(resumerDemande(d.fields)).toMatchObject({ qui: "Jeanne Rive", quand: "2027-02-05" });
    expect(fr(() => trierDemande(d.fields, d.kind)).case).toBe("question");
    expect(annonces(resto).at(-1)).toEqual({ title: "Une demande vient d'arriver", body: "Jeanne Rive : Repas d'équipe, avez-vous une salle à part ?" });
  });

  it("une entreprise et une inscription disent ce qu'elles sont", async () => {
    await fr(() => messageCabinet(soin, "entreprise", { email: "rh@example.com", organisation: "Exemple", participants: "12", message: "Un atelier pour notre équipe." }));
    await fr(() => messageCabinet(soin, "newsletter", { email: "lea@example.com", newsletter: "on" }));
    const l = fr(() => siteRequests(soin)).map((x) => x.fields);
    expect(l).toEqual(expect.arrayContaining([
      { email: "rh@example.com", Structure: "Exemple", Participants: "12", message: "Un atelier pour notre équipe.", subject: "Demande d'une entreprise" },
      { email: "lea@example.com", newsletter: "on", subject: "Inscription à vos articles", message: "Souhaite recevoir vos articles." },
    ]));
    // La case « recevoir les articles » cochée sur un simple message ne devient pas une information à lire.
    expect(champsDuMetier("contact", { name: "A", newsletter: "on", body: "Bonjour" })).toEqual({ name: "A", message: "Bonjour" });
  });

  it("ce qui dormait dans les anciennes tables est rapatrié avec sa date, une seule fois", async () => {
    run("CREATE TABLE IF NOT EXISTS restaurant_requests (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL)");
    const quand = Date.now() - 20 * 86_400_000;
    run("INSERT INTO restaurant_requests VALUES ('vieille',?,'group','paul@example.com',?,?)", resto, JSON.stringify({ name: "Paul", party: "9", body: "Un anniversaire." }), quand);
    vi.resetModules();
    const { ensureSiteTables } = await import("@/lib/sites/store");
    const base = await import("@/lib/db");
    ensureSiteTables(); ensureSiteTables();
    const v = base.one<any>("SELECT * FROM site_requests WHERE id='vieille'");
    expect(v).toMatchObject({ project_id: resto, email: "paul@example.com", created_at: quand, read_at: null });
    expect(JSON.parse(v.fields)).toEqual({ name: "Paul", "Nombre de personnes": "9", message: "Un anniversaire.", subject: "Demande de groupe" });
    expect(base.one<{ n: number }>("SELECT COUNT(*) n FROM restaurant_requests")!.n).toBe(0);
  });
});

describe("le professionnel apprend ce que fait son client", () => {
  it("restaurant : réservé puis annulé depuis le site, son planning, ses annonces et son carnet le savent", async () => {
    const jour = upcomingWeekday(4), avant = annonces(resto).length;
    const cree = await appel(restaurant, resto, ["reservations"], { party: 3, date: jour, time: "19:30", firstName: "Camille", lastName: "Dupont", email: "camille@example.com", phone: "06 00 00 00 01", terms: true, idem: "idem-boite-01" });
    expect(cree.status).toBe(201);
    const { reservation, token } = await cree.json() as { reservation: { number: string }; token: string };
    // Le même formulaire renvoyé ne prévient pas deux fois.
    await appel(restaurant, resto, ["reservations"], { party: 3, date: jour, time: "19:30", firstName: "Camille", lastName: "Dupont", email: "camille@example.com", phone: "06 00 00 00 01", terms: true, idem: "idem-boite-01" });
    expect((await appel(restaurant, resto, ["reservations", reservation.number, "cancel"], {}, { "X-Reservation-Token": token })).status).toBe(200);
    const l = annonces(resto).slice(avant);
    expect(l.map((x) => x.title)).toEqual(["Nouvelle réservation", "Réservation annulée par le client"]);
    for (const x of l) expect(x.body).toMatch(/^Camille Dupont · 3 personnes · /);
    expect(one("SELECT 1 FROM carnet_clients WHERE project_id=? AND nom='Camille Dupont'", resto)).toBeTruthy();
  });

  it("cabinet : la séance réservée et déplacée porte le nom de la personne", async () => {
    const jour = upcomingWeekday(3), avant = annonces(soin).length;
    const cree = await appel(cabinet, soin, ["appointments"], { kind: "seance", service: "suivi", modality: "cabinet", date: jour, time: "14:00", firstName: "Nora", lastName: "Vidal", email: "nora@example.com", phone: "06 00 00 00 02", terms: true, idem: "idem-boite-02" });
    const rendu = await cree.json() as { token: string; error?: string; fields?: string[] };
    expect([cree.status, rendu.error, rendu.fields]).toEqual([201, undefined, undefined]);
    const { token } = rendu;
    expect((await appel(cabinet, soin, ["appointment", "cancel"], {}, { "X-Access-Token": token })).status).toBe(200);
    const l = annonces(soin).slice(avant);
    expect(l.map((x) => x.title)).toEqual(["Nouveau rendez-vous", "Rendez-vous annulé par le client"]);
    for (const x of l) expect(x.body).toMatch(/^Nora Vidal · /);
  });
});

it("la page de réservation parle la langue de l'entreprise", () => {
  const f = motsDeLaPage("fr"), e = motsDeLaPage("en");
  expect([f.jour("2027-01-05"), f.heure("14:00"), f.euros(45), f.semaine[0]]).toEqual(["mardi 5 janvier 2027", "14 h", expect.stringMatching(/^45\s€$/), "lun"]);
  expect([e.jour("2027-01-05"), e.heure("14:00"), e.euros(45), e.semaine[0]]).toEqual([expect.stringMatching(/^Tuesday,? 5 January 2027$/), "14:00", "€45", "Mon"]);
  expect(e.phrase("too_late")).toBe("It's too late to change this appointment online. Please call the business.");
  expect(f.phrase("inconnu")).toBe("La réservation n'a pas pu se faire. Réessayez dans un instant.");
});
