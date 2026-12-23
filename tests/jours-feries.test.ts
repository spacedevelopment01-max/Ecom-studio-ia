/**
 * Les jours fériés : calculés, jamais inventés. Un agenda encore ouvert un jour férié se dit une fois, trois semaines avant : sur l'onglet
 * Rendez-vous, sur le tableau de bord et à SINA. Il travaille ce jour-là : on ne le redemande pas. Il ferme : plus personne ne réserve, et les
 * rendez-vous déjà pris restent.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { account, project } from "./conversation209-fixtures";
import { ferieDit, joursFeries } from "@/lib/jours-feries";
import { fermetures } from "@/lib/contenus/horaires-dits";
import { readPrestations, savePrestations } from "@/lib/contenus/prestations";
import { ferieADecider, ouvrirAgenda, proCreate, rdvOverview, setRdvLive } from "@/lib/rendez-vous";
import { loadProject, saveServices } from "@/lib/projects";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { ceQuiBouge } from "@/lib/syna-agent/cerveau/moment";
import { getTool } from "@/lib/syna-agent/registry";
import { motsDesChamps } from "@/lib/syna-agent/tools/mots-des-champs";
import { threadFor } from "@/lib/syna-agent/thread";
import { runWithLang } from "@/lib/i18n-server";
import { POST } from "@/app/api/projects/[id]/rendez-vous/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
/** Un 10 décembre à midi : le 25 (vendredi) et le 1er janvier arrivent. */
const DIX_DECEMBRE = Date.UTC(2026, 11, 10, 11);
const HORAIRES = { mon: "09:00-12:00", tue: "09:00-12:00", wed: "09:00-12:00", thu: "09:00-12:00", fri: "09:00-12:00" };
let user: any, pid = "";
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: DIX_DECEMBRE });
  user = await account(); state.user = { ...user, role: "client" };
  pid = project(user, "services") as string;
  saveServices(pid, { ...loadProject(pid).services, address: "3 rue des Lilas, 44000 Nantes", email: "atelier@example.invalid", services: [{ name: "Révision", description: "", price: "45 €", duration: "30 min" }] });
  ouvrirAgenda(pid);
  savePrestations(pid, { hours: HORAIRES });
  setRdvLive(pid, true);
  return () => { vi.useRealTimers(); };
});
const envoyer = (body: unknown) => POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: pid }) } as any);

describe("le calendrier", () => {
  it("onze jours par an, Pâques comprise, dans l'ordre", () => {
    expect(joursFeries(2026).map((f) => f.ymd)).toEqual(["2026-01-01", "2026-04-06", "2026-05-01", "2026-05-08", "2026-05-14", "2026-05-25", "2026-07-14", "2026-08-15", "2026-11-01", "2026-11-11", "2026-12-25"]);
    expect(joursFeries(2027).map((f) => f.ymd).slice(1, 6)).toEqual(["2027-03-29", "2027-05-01", "2027-05-06", "2027-05-08", "2027-05-17"]);
    expect(ferieDit({ ymd: "2026-12-25", nom: ["Noël", "Christmas Day"] })).toBe("vendredi 25 décembre (Noël)");
    expect(ferieDit(joursFeries(2027)[2])).toBe("samedi 1er mai");
  });
});

describe("l'agenda encore ouvert ce jour-là", () => {
  it("se dit trois semaines avant, sur l'écran, au tableau de bord et à SINA ; un jour déjà fermé ou sans horaires ne se dit pas", () => {
    expect(ferieADecider(pid)?.ymd).toBe("2026-12-25");
    expect(ferieADecider(pid, Date.UTC(2026, 10, 20))).toBeNull(); // trop tôt
    expect((rdvOverview(pid, "2026-12-01", "2027-01-31") as any).ferie).toMatchObject({ ymd: "2026-12-25", reserves: 0 });
    const chose = fr(() => chosesAFaire(loadProject(pid), DIX_DECEMBRE, { max: 20 })).find((x) => x.cle === "ferie")!;
    expect(chose).toMatchObject({ onglet: "rendez-vous" });
    expect(chose.texte).toBe("Le vendredi 25 décembre (Noël) est férié, et on peut encore réserver chez toi ce jour-là : tu travailles ?");
    expect(ceQuiBouge(threadFor(user, pid), pid, null, DIX_DECEMBRE).join("\n")).toContain("vendredi 25 décembre (Noël) est férié");
    savePrestations(pid, { hours: { fri: "" } });
    expect(ferieADecider(pid)).toBeNull();
    setRdvLive(pid, false); savePrestations(pid, { hours: HORAIRES });
    expect(ferieADecider(pid)).toBeNull();
  });
  it("« Fermer ce jour-là » : le jour rejoint ses fermetures, celles d'avant restent, le rendez-vous déjà pris aussi", async () => {
    savePrestations(pid, { closures: "2026-12-28..2026-12-30" });
    proCreate(pid, "salon", { service: readPrestations(pid)!.services[0].id, date: "2026-12-25", time: "10:00", firstName: "Client", lastName: "Fictif", email: "un@example.invalid" });
    expect(ferieADecider(pid)?.reserves).toBe(1);
    expect((await envoyer({ action: "ferie", date: "2026-12-25", travaille: false })).status).toBe(200);
    expect(fermetures(readPrestations(pid)!.closures)).toEqual([{ du: "2026-12-25", au: "2026-12-25" }, { du: "2026-12-28", au: "2026-12-30" }]);
    expect((rdvOverview(pid, "2026-12-25", "2026-12-25") as any).bookings).toHaveLength(1);
    // Le jour de l'an n'arrive que dans vingt-deux jours : pas encore ; une semaine plus tard, oui.
    expect(ferieADecider(pid)).toBeNull();
    expect(ferieADecider(pid, DIX_DECEMBRE + 7 * 86_400_000)?.ymd).toBe("2027-01-01");
  });
  it("« Je travaille ce jour-là » : rien ne ferme, et on ne redemande plus ; SINA sait le noter, dans ses mots", async () => {
    expect((await envoyer({ action: "ferie", date: "2026-12-25", travaille: true })).status).toBe(200);
    expect(ferieADecider(pid)).toBeNull();
    expect(readPrestations(pid)!.closures).toBe("");
    const outil = getTool("bookings.configure")!, ctx: any = { user, projectId: pid, conversationId: threadFor(user, pid), runId: "r1", attachment: () => null };
    const r = await fr(() => outil.run(ctx, outil.args.parse({ joursTravailles: ["2027-01-01"] })));
    expect(r).toMatchObject({ ok: true, summary: "C'est noté : tu travailles le 1er janvier 2027." });
    expect(ferieADecider(pid, DIX_DECEMBRE + 7 * 86_400_000)).toBeNull();
    const regle = await fr(() => outil.run(ctx, outil.args.parse({ closures: "2026-12-26" })));
    expect(regle.changes?.[0].summary).toBe("fermetures");
  });
  it("hors de France, ce ne sont pas ses jours fériés : rien ne se dit", () => {
    saveServices(pid, { ...loadProject(pid).services, address: "Rue du Midi, 1000 Bruxelles, Belgique" });
    expect(ferieADecider(pid)).toBeNull();
  });
});

it("ce qui a changé se dit en français simple, jamais avec le nom d'un champ", () => {
  expect(fr(() => motsDesChamps({ hours: 1, bookingUrl: 2, inconnu: 3 }))).toBe("horaires, lien de réservation");
  expect(fr(() => motsDesChamps({ inconnu: 3 }))).toBe("réglages");
});
