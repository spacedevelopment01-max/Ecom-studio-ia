/**
 * LES E-MAILS RÉGULIERS DU STUDIO SE COUPENT (24 décembre 2026) : le rappel du matin et le point du mois, chacun seul, depuis « Mon compte ». Vraies routes et
 * vraie base d'essai ; aucun e-mail réel, aucune IA.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { afficher, cliquer, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement } from "react";
const jarre = vi.hoisted(() => ({ jeton: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jarre.jeton ? { value: jarre.jeton } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/compte", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
process.env.STUDIO_SYNA_AGENT = "1";
import { GET, PATCH } from "@/app/api/me/route";
import { id, now, one, run } from "@/lib/db";
import { emailsReguliers, reglerLesEmails } from "@/lib/emails-reguliers";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { sha256 } from "@/lib/secrets";
import { courrielDuPoint, courrielDuPointDeps, envoyerLePoint } from "@/lib/suivi/courriel-du-point";
import { calendarDeps, remindDue } from "@/lib/syna-agent/calendar";
import { pointDuMois } from "@/lib/syna-agent/rendez-vous";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f), partis: { to: string; subject: string; text: string; html?: string }[] = [];
const envoi = (corps: object) => new Request("http://localhost/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
const entrer = async () => { const u = await account(), pid = project(u) as string; jarre.jeton = `s-${id()}`; run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jarre.jeton), u.id, now() + 60_000, now()); return { u, pid }; };
const cloche = (pid: string) => one<{ n: number }>("SELECT COUNT(*) n FROM notifications WHERE project_id=? AND title LIKE 'Aujourd''hui%'", pid)!.n;
beforeEach(() => { partis.length = 0; calendarDeps.sendMail = async (m) => { partis.push(m); }; courrielDuPointDeps.sendMail = async (m) => { partis.push(m); }; });
afterEach(async () => { await toutFermer(); delete calendarDeps.sendMail; delete courrielDuPointDeps.sendMail; vi.unstubAllGlobals(); });

it("allumés au départ ; l'un coupé, l'autre reste ; chacun se rallume", async () => {
  const { u } = await entrer(), lus = async () => (await (await GET()).json()).user.emails;
  expect(await lus()).toEqual({ matin: true, mois: true });
  expect(await (await PATCH(envoi({ emails: { matin: false } }))).json()).toEqual({ emails: { matin: false, mois: true } });
  await PATCH(envoi({ emails: { mois: false } })); expect(await lus()).toEqual({ matin: false, mois: false });
  await PATCH(envoi({ emails: { matin: true } })); expect(await lus()).toEqual({ matin: true, mois: false });
  // Corriger son nom n'y touche pas, et le réglage d'un compte n'est pas celui d'un autre.
  await PATCH(envoi({ name: "Léna" })); expect(emailsReguliers(u.id)).toEqual({ matin: true, mois: false });
  await entrer(); expect(await lus()).toEqual({ matin: true, mois: true });
});

it("le rappel du matin coupé ne part plus par e-mail, la cloche prévient toujours ; allumé, il dit où l'arrêter", async () => {
  const midi = Date.parse("2027-02-10T11:00:00Z"), publier = (pid: string) => run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,scheduled_at,created_at,updated_at) VALUES('v2',?,?,'instagram','image','approved','Le geste','Le geste du matin.','','[]',?,1,1)", id(), pid, midi + 3_600_000);
  const a = await entrer(), b = await entrer(); publier(a.pid); publier(b.pid); reglerLesEmails(a.u.id, { matin: false });
  await fr(() => remindDue(midi));
  expect([cloche(a.pid), cloche(b.pid)]).toEqual([1, 1]);
  expect(partis.map((m) => m.to)).toEqual([one<{ email: string }>("SELECT email FROM users WHERE id=?", b.u.id)!.email]);
  expect(partis[0].text).toMatch(/Pour ne plus recevoir cet e-mail : \S+\/studio\/compte#emails$/);
});

it("le point du mois coupé reste dans le Studio, sans e-mail ; allumé, son lien pour l'arrêter est dans le texte et dans la page", async () => {
  const { u, pid } = await entrer(), p = loadProject(pid), point = await fr(() => pointDuMois(p, "2026-11", { ia: false })), qui = { id: pid, userId: u.id, name: p.name };
  reglerLesEmails(u.id, { mois: false }); expect(await fr(() => envoyerLePoint(qui, point))).toBe(false); expect(partis).toEqual([]);
  reglerLesEmails(u.id, { mois: true }); expect(await fr(() => envoyerLePoint(qui, point))).toBe(true); expect(partis).toHaveLength(1);
  const m = fr(() => courrielDuPoint(qui, point)); expect(m.text).toContain("/studio/compte#emails"); expect(m.html).toMatch(/<a href="[^"]+\/studio\/compte#emails"[^>]*>Ne plus recevoir cet e-mail<\/a>/);
});

it("à l'écran, chaque interrupteur s'enregistre et se retrouve", async () => {
  await entrer();
  vi.stubGlobal("fetch", async (_: string, o?: RequestInit) => (o?.method === "PATCH" ? PATCH(envoi(JSON.parse(String(o.body)))) : GET()));
  const { EmailsDuStudio } = await import("@/components/mes-informations"), voir = async () => { const e = await afficher(createElement(EmailsDuStudio)); await pause(30); return e; };
  const e = await voir(), etats = (x = e) => x.tous('button[role="switch"]').map((b) => b.getAttribute("aria-checked"));
  expect(etats()).toEqual(["true", "true"]);
  await cliquer(e.tous('button[role="switch"]')[1]); await pause(60);
  expect(etats()).toEqual(["true", "false"]);
  await e.fermer(); expect(etats(await voir())).toEqual(["true", "false"]);
});
