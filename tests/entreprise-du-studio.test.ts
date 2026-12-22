/**
 * LES INFORMATIONS LÉGALES SE REMPLISSENT SANS DÉVELOPPEUR (22 décembre 2026) : le propriétaire du Studio écrit sa fiche dans l'Administration ;
 * ses pages légales la lisent, et l'hébergeur s'écrit tout seul sur les sites de ses clients. Ce qui manque reste « À compléter ». Aucune IA.
 */
import { afterEach, expect, it, vi } from "vitest";
const jar = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "ecs_session" && jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }) }));
import { now, one, run } from "@/lib/db";
import { CHAMPS_DU_STUDIO, company, enregistrerEntreprise, manquesDuStudio } from "@/lib/legal-studio";
import { sha256 } from "@/lib/secrets";
import { setSetting } from "@/lib/settings";
import { ficheLegale } from "@/lib/sites/fiche-legale";
import { hebergeurDuSite, SHOPIFY } from "@/lib/sites/hebergeur";
import { mentionsLegales } from "@/lib/sites/textes-legaux";
import { activityPlan, saveCompany } from "@/lib/syna-agent/activity";
import { emptyJourney } from "@/lib/syna-agent/journey";
import { account, project } from "./conversation209-fixtures";

afterEach(() => { setSetting("studio.entreprise", null); jar.token = ""; });
const HOTE = "Hébergeur d'essai, 1 rue du Nuage, 59000 Lille, 03 00 00 00 00";
const demande = (pid: string) => activityPlan(pid, emptyJourney()).missing.some((m) => m.key === "hebergeur");

it("rien de rempli : « À compléter » ; rempli : la vraie réponse, dans les deux langues ; vidé : de nouveau « À compléter »", () => {
  expect(company("fr").legalName).toMatch(/^\[À compléter/);
  expect(manquesDuStudio()).toEqual(CHAMPS_DU_STUDIO.filter((k) => k !== "vat"));
  enregistrerEntreprise({ legalName: "  Studio d'essai SASU ", phone: "04 00 00 00 00" });
  expect(company("fr")).toMatchObject({ legalName: "Studio d'essai SASU", phone: "04 00 00 00 00", brand: "E-COM STUDIO IA" });
  expect(company("en").legalName).toBe("Studio d'essai SASU");
  expect(company("en").address).toMatch(/^\[To complete/);
  enregistrerEntreprise({ phone: "" });
  expect(company("fr").phone).toMatch(/^\[À compléter/);
  expect(company("fr").legalName).toBe("Studio d'essai SASU");
});

it("un site de services : l'hébergeur est celui du Studio, jamais demandé au client ; sans réponse, le texte dit que c'est au Studio", async () => {
  const pid = project(await account(), "services") as string;
  expect(demande(pid)).toBe(false);
  expect(mentionsLegales(ficheLegale(pid)).join(" ")).toContain("[À compléter : hébergeur du site, le Studio s'en charge]");
  enregistrerEntreprise({ host: HOTE });
  expect(hebergeurDuSite(pid)).toEqual({ texte: HOTE, de: "studio" });
  expect(mentionsLegales(ficheLegale(pid))).toContain(`Hébergeur : ${HOTE}.`);
});

it("une boutique Shopify : Shopify ; une boutique installée ailleurs : on le lui demande ; sa réponse passe avant tout", async () => {
  const pid = project(await account()) as string;
  expect(hebergeurDuSite(pid)).toEqual({ texte: SHOPIFY, de: "shopify" });
  expect(demande(pid)).toBe(false);
  expect(activityPlan(pid, emptyJourney()).company.hebergeur).toBe(SHOPIFY);
  run("UPDATE projects SET platform='woocommerce' WHERE id=?", pid);
  expect(hebergeurDuSite(pid)).toBeNull();
  expect(demande(pid)).toBe(true);
  saveCompany(pid, { hebergeur: "Mon hébergeur, 2 rue du Serveur, 75000 Paris" });
  run("UPDATE projects SET platform='shopify' WHERE id=?", pid);
  expect(ficheLegale(pid).hebergeur).toBe("Mon hébergeur, 2 rue du Serveur, 75000 Paris");
});

it("la fiche s'enregistre depuis l'Administration, et de là seulement", async () => {
  const { GET, POST } = await import("@/app/api/admin/entreprise/route"), u = await account();
  jar.token = `essai-entreprise-${u.id}`;
  run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), u.id, now() + 3_600_000, now());
  const envoyer = (valeurs: object) => POST(new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ valeurs }) }));
  expect((await envoyer({ legalName: "Pirate" })).status).toBe(403);
  expect(one("SELECT 1 FROM settings WHERE key='studio.entreprise'")).toBeUndefined();
  run("UPDATE users SET role='admin' WHERE id=?", u.id);
  expect((await envoyer({ email: "pas une adresse" })).status).toBe(422);
  expect((await envoyer({ inconnu: "x" })).status).toBe(400);
  expect(await (await envoyer({ legalName: "Studio d'essai", host: HOTE })).json()).toMatchObject({ valeurs: { legalName: "Studio d'essai", host: HOTE } });
  const lu = await (await GET()).json();
  expect(lu.manques).toEqual(CHAMPS_DU_STUDIO.filter((k) => !["vat", "legalName", "host"].includes(k)));
});
