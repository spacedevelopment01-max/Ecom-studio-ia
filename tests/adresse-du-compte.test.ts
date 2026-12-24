/**
 * MON NOM ET MON ADRESSE SE CORRIGENT (24 décembre 2026). Vraies routes et vraie base d'essai ; l'envoi des e-mails est joué, aucun destinataire réel.
 */
import fs from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
const { jarre, poste } = vi.hoisted(() => ({ jarre: { jeton: "" }, poste: { refuse: false, partis: [] as { to: string; subject: string; text: string }[] } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jarre.jeton ? { value: jarre.jeton } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: async (m: { to: string; subject: string; text: string }) => { if (poste.refuse) throw new Error("refus joué"); poste.partis.push(m); return { accepted: [m.to], rejected: [] }; } }) } }));
import { GET, PATCH } from "@/app/api/me/route";
import { DELETE, POST, PUT } from "@/app/api/me/email/route";
import { createUser, verifyLogin, type User } from "@/lib/auth";
import { id, now, one, run } from "@/lib/db";
import { createResetLink, resetTokenValid } from "@/lib/password";
import { sha256 } from "@/lib/secrets";
import { setSetting } from "@/lib/settings";

const SECRET = "un-mot-de-passe-d-essai";
const envoi = (method: string, corps?: object) => new Request("http://localhost/api/me", { method, headers: { "content-type": "application/json" }, ...(corps ? { body: JSON.stringify(corps) } : {}) });
const compte = async (nom = "Lena Essai") => { const u = await createUser(`compte-${id()}@essai.test`, SECRET, nom); jarre.jeton = `s-${id()}`; run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jarre.jeton), u.id, now() + 3600_000, now()); return u; };
const moi = async () => (await (await GET(envoi("GET"))).json()).user as User & { emailEnAttente: string | null };
const demander = (email: string, password = SECRET) => POST(envoi("POST", { email, password }));
const lien = () => decodeURIComponent(/jeton=([^\s]+)/.exec(poste.partis.at(-1)!.text)![1]);
beforeEach(() => { poste.refuse = false; poste.partis = []; setSetting("smtp.host", "mail.essai.invalid"); setSetting("smtp.from", "studio@essai.invalid"); });

it("il corrige son nom : il se retrouve, un nom vide est refusé", async () => {
  await compte("Lenna");
  expect(await (await PATCH(envoi("PATCH", { name: "  Léna   Martin " }))).json()).toMatchObject({ name: "Léna Martin" });
  expect((await moi()).name).toBe("Léna Martin");
  expect((await PATCH(envoi("PATCH", { name: "   " }))).status).toBe(400);
  expect((await moi()).name).toBe("Léna Martin");
});

it("la nouvelle adresse ne sert qu'une fois confirmée, et l'ancienne est prévenue", async () => {
  const u = await compte(), neuve = `neuve-${id()}@essai.test`, reinit = createResetLink(u.id, "self").token;
  expect((await demander(` ${neuve.toUpperCase()} `)).status).toBe(200);
  expect(poste.partis.map((m) => m.to)).toEqual([neuve]);
  expect(await moi()).toMatchObject({ email: u.email, emailEnAttente: neuve });
  const jeton = lien();
  // Ouvert sur son téléphone, sans être connecté.
  jarre.jeton = "";
  expect(await (await PUT(envoi("PUT", { token: jeton }))).json()).toMatchObject({ email: neuve });
  expect(await verifyLogin(neuve, SECRET)).toMatchObject({ id: u.id });
  expect(await verifyLogin(u.email, SECRET)).toBeNull();
  expect(resetTokenValid(reinit)).toBe(false);
  await vi.waitFor(() => expect(poste.partis.at(-1)!).toMatchObject({ to: u.email, subject: expect.stringContaining("a changé") }));
  // Une seule fois.
  expect((await PUT(envoi("PUT", { token: jeton }))).status).toBe(400);
});

it("rien ne change sans le bon mot de passe, sans e-mail réglé, si le message ne part pas, ou si l'on annule", async () => {
  const u = await compte(), neuve = `neuve-${id()}@essai.test`;
  expect((await demander(neuve, "mauvais")).status).toBe(403);
  expect((await demander("pas-une-adresse")).status).toBe(400);
  expect((await demander(u.email)).status).toBe(400);
  poste.refuse = true; expect((await demander(neuve)).status).toBe(502); expect((await moi()).emailEnAttente).toBeNull(); poste.refuse = false;
  await compte(); expect((await demander(neuve)).status).toBe(200);
  const jeton = lien(); await DELETE(envoi("DELETE")); expect((await moi()).emailEnAttente).toBeNull();
  expect((await PUT(envoi("PUT", { token: jeton }))).status).toBe(400);
  setSetting("smtp.host", null); await compte(); const r = await demander(neuve); expect(r.status).toBe(503); expect((await r.json()).error).toContain("Assistance et suivi");
});

it("une adresse déjà prise ne se dit pas, ne se vole pas ; un lien d'hier ne vaut plus rien", async () => {
  const pris = await compte("Déjà là"), u = await compte();
  expect((await demander(pris.email)).status).toBe(200);
  await vi.waitFor(() => expect(poste.partis).toEqual([expect.objectContaining({ to: pris.email, subject: expect.stringContaining("a déjà un compte") })]));
  expect(await moi()).toMatchObject({ email: u.email, emailEnAttente: null });
  const neuve = `neuve-${id()}@essai.test`; await demander(neuve); const jeton = lien();
  // Quelqu'un s'inscrit avec cette adresse avant la confirmation : elle est à lui.
  await createUser(neuve, SECRET, "Un autre");
  expect((await PUT(envoi("PUT", { token: jeton }))).status).toBe(400);
  run("UPDATE email_changes SET expires_at=? WHERE user_id=?", now() - 1, u.id);
  expect((await moi()).emailEnAttente).toBeNull();
  expect(one("SELECT 1 FROM email_changes WHERE token_hash=?", jeton)).toBeUndefined();
});

it("« Mon compte » les propose", () => { expect(fs.readFileSync("src/components/account.tsx", "utf8")).toContain("<MesInformations />"); });
