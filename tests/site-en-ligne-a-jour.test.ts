/**
 * Le site en ligne dit-il encore vrai ? (22 décembre 2026). Un site monté par SINA prend ses informations dans le projet : une fois
 * préparé, un numéro, un horaire ou un plat changé ailleurs doit le marquer « à mettre à jour », et la mise en ligne repartir avec la
 * nouvelle information, jamais avec l'ancienne. Client inventé, aucun appel réseau, aucune IA.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
let personne: any = null;
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import { withAccessScope } from "@/lib/access-scope";
import { one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { assetUrl, saveAsset } from "@/lib/library";
import { loadProject, saveServices } from "@/lib/projects";
import { mettreLeSiteEnLigne, siteEnLigneAJour } from "@/lib/sites/a-jour";
import { relectureDeps, relectureDuMois } from "@/lib/sites/relecture";
import { serveSite } from "@/lib/sites/serve";
import { studioAddress } from "@/lib/sites/store";
import { siteDepasse } from "@/lib/syna-agent/cerveau/etat";
import * as E from "@/lib/syna-agent/custom-theme/edition";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { FICHE_COMPLETE } from "./fiche-entreprise-essai";
import { pieceEcrite } from "./pieces-ecrites";
import { payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); personne = null; });
const page = async (pid: string, chemin = "/") => { const host = studioAddress(pid)!.hostname; return withAccessScope({ kind: "http" }, async () => (await serveSite(new Request(`https://${host}${chemin}`, { headers: { host } }), host, chemin)).text()); };

/** Un site complet, comme SINA le livre : ses sections, ses textes écrits, ses photos à lui. */
async function siteDeSina(o: { travaux?: boolean } = {}) {
  const u = await payingUser("ajour"), { pid } = await fr(() => servicesSite(u.id, "aplat"));
  personne = { ...u, role: "client" };
  const reglages = JSON.parse(one<{ s: string }>("SELECT settings_json s FROM projects WHERE id=?", pid)!.s);
  run("UPDATE projects SET settings_json=? WHERE id=?", JSON.stringify({ ...reglages, company: { ...FICHE_COMPLETE } }), pid);
  saveServices(pid, { ...loadProject(pid).services, phone: "04 65 71 00 12", email: "bonjour@essai.test", address: "12 rue des Essais, 69003 Lyon", area: "Lyon", hours: "Du lundi au vendredi, de 9 h à 18 h", services: [{ name: "Recherche de fuite", description: "Sans casser", price: "90 €", duration: "" }] } as never);
  const { default: sharp } = await import("sharp");
  const photo = (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 600, channels: 3, background: "#557799" } }).jpeg().toBuffer(), name: "atelier.jpg", mime: "image/jpeg", role: "original", kind: "image", origin: "upload" } as never)).id;
  let t: any = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
  t = S.applyStructure(t, [
    { op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-ouverture-metier", construction: "appel" }, { op: "add", page: "home", section: "tn-prestations", construction: "liste" },
    { op: "page", key: "about", label: "Notre histoire" }, { op: "add", page: "about", section: "tn-presentation" },
    ...(o.travaux ? [{ op: "page", key: "travaux", label: "Nos travaux" }, { op: "add", page: "travaux", section: "tn-realisations" }] : []),
    { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces", construction: "horaires" },
    { op: "shell", slot: "header", section: "tn-entete" }, { op: "shell", slot: "footer", section: "tn-pied" },
  ] as never);
  t.menu = [{ label: "Notre histoire", to: "about" }, { label: "Contact", to: "contact" }];
  // Un site écrit pour lui : une pièce restée avec les textes de la bibliothèque ne part pas (tests/site-tel-qu-il-est.test.ts).
  for (const { s } of S.allSections(t)) s.clientTexts = true, s.html = pieceEcrite(S.sectionHtml(s)).replace(/\[À compléter[^\]]*\]/g, "Un texte écrit").replace(/photos\/[\w-]+\.\w+/g, assetUrl({ id: photo })).replace(/__[A-Z_]+__/g, "");
  const rev = S.saveCustomTheme(pid, t).rev;
  return { u, pid, rev };
}

it("un numéro changé après la préparation : le site se dit à mettre à jour, et c'est le nouveau numéro qui part", async () => {
  const { u, pid, rev } = await siteDeSina();
  const pret = fr(() => E.preparerLaMiseEnLigne(pid, rev)) as { ok: boolean; bloquants?: string[] };
  expect(pret, JSON.stringify(pret.bloquants)).toMatchObject({ ok: true });
  expect(fr(() => E.etatDuSite(pid))!.prepare).toMatchObject({ aJour: true, retouche: false });
  expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]);
  expect(fr(() => siteEnLigneAJour(pid))).toEqual({ enLigne: true, aJour: true, retouches: false, aValider: false });
  expect(await page(pid)).toContain("04 65 71 00 12");

  saveServices(pid, { ...loadProject(pid).services, phone: "04 99 88 77 66" } as never);
  // Le site n'a pas été retouché, mais ce qu'il dit n'est plus vrai.
  expect(fr(() => E.etatDuSite(pid))!.prepare).toMatchObject({ aJour: false, retouche: false });
  expect(fr(() => siteEnLigneAJour(pid))).toEqual({ enLigne: true, aJour: false, retouches: false, aValider: false });
  expect(await page(pid)).toContain("04 65 71 00 12");
  expect(fr(() => siteDepasse(pid))).toMatch(/ne montre pas encore ses derniers changements\. Propose de le mettre à jour/);

  // Un seul geste, depuis l'onglet où il l'a changé.
  const route = await import("@/app/api/projects/[id]/site-publication/a-jour/route"), ctx = { params: Promise.resolve({ id: pid }) } as never;
  expect(await (await route.GET(new Request("http://x/"), ctx)).json()).toMatchObject({ enLigne: true, aJour: false });
  expect(await (await route.POST(new Request("http://x/", { method: "POST", body: "{}" }), ctx)).json()).toMatchObject({ enLigne: true, aJour: true, manque: [] });
  const html = await page(pid);
  expect(html).toContain("04 99 88 77 66");
  expect(html).not.toContain("04 65 71 00 12");
  expect(fr(() => siteDepasse(pid))).toBe("");
  expect(one("SELECT 1 FROM ai_calls WHERE project_id=?", pid)).toBeUndefined();
}, 120_000);

it("ses retouches du site partiraient avec : c'est dit ; ce qui manque est nommé et rien ne part", async () => {
  const { u, pid, rev } = await siteDeSina();
  fr(() => E.preparerLaMiseEnLigne(pid, rev)); await fr(() => mettreLeSiteEnLigne(pid, u.id));
  const uid = S.loadCustomTheme(pid)!.pages[0].sections[1].uid;
  fr(() => E.modifierSonSite(pid, E.GESTE.parse({ action: "cacher", uid, cachee: true }), S.loadCustomTheme(pid)!.rev));
  expect(fr(() => siteEnLigneAJour(pid))).toEqual({ enLigne: true, aJour: false, retouches: true, aValider: false });
  // Une information encore à compléter : la mise à jour s'arrête, le public garde le site d'avant.
  const t = S.loadCustomTheme(pid)!, histoire = t.pages[1].sections[0];
  histoire.html = S.sectionHtml(histoire).replace(/<\/section>\s*$/, "<p>[À compléter : ton histoire]</p></section>");
  S.saveCustomTheme(pid, t);
  const manque = await fr(() => mettreLeSiteEnLigne(pid, u.id));
  expect(manque.join(" ")).toContain("à compléter : ton histoire");
  expect(await page(pid)).toContain("04 65 71 00 12");
}, 120_000);

it("une photo de chantier : un seul clic, et ses visiteurs la voient sur son site (engagement 2)", async () => {
  const { u, pid, rev } = await siteDeSina({ travaux: true }), P = await import("@/lib/suivi/photo-prete"), { default: sharp } = await import("sharp");
  const pret = fr(() => E.preparerLaMiseEnLigne(pid, rev)) as { ok: boolean; bloquants?: string[] };
  expect(pret, JSON.stringify(pret.bloquants)).toMatchObject({ ok: true });
  expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]);
  const photo = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#cc7755" } }).jpeg().toBuffer(), name: "douche.jpg", mime: "image/jpeg", role: "original", kind: "image", origin: "upload", status: "ready", meta: { verification: { etat: "verifiee", le: 1 } } });
  const { id } = await fr(() => P.preparerPhoto(loadProject(pid), u.id, { photos: [photo.id], nom: "Une douche à la place de la baignoire", genre: "realisations", texte: "Dépose, plomberie et carrelage en une semaine.", legende: "La baignoire est partie, la douche est là.", reseaux: ["facebook"] }));
  // Avant son clic, personne ne la voit, et le site en ligne n'est pas dit dépassé.
  expect(await page(pid, "/pages/travaux")).not.toContain("Une douche à la place de la baignoire");
  expect(fr(() => siteEnLigneAJour(pid)).aJour).toBe(true);
  const r = await fr(() => P.mettreEnLigne(pid, u.id, id));
  expect(r.faits.join(" ")).toContain("La fiche est en ligne sur ton site.");
  expect(fr(() => siteEnLigneAJour(pid))).toEqual({ enLigne: true, aJour: true, retouches: false, aValider: false });
  expect(await page(pid, "/pages/travaux")).toContain("Une douche à la place de la baignoire");
  expect(one("SELECT 1 FROM ai_calls WHERE project_id=?", pid)).toBeUndefined();
}, 120_000);

it("pas encore en ligne : rien ne s'affiche dans les onglets, et le geste renvoie à l'onglet Site", async () => {
  const { pid } = await siteDeSina();
  expect(fr(() => siteEnLigneAJour(pid))).toEqual({ enLigne: false, aJour: true, retouches: false, aValider: false });
  const route = await import("@/app/api/projects/[id]/site-publication/a-jour/route");
  const r = await route.POST(new Request("http://x/", { method: "POST", body: "{}" }), { params: Promise.resolve({ id: pid }) } as never);
  expect(r.status).toBe(409);
}, 120_000);

it("le Studio améliore l'affichage commun : aucun de SES changements n'attend ; c'est proposé à part, et un geste l'emporte", async () => {
  const { u, pid } = await siteDeSina();
  expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]);
  const avant = fr(() => E.versionPreparee(pid))!; expect(avant).toMatchObject({ aJour: true, duStudio: false });
  // La feuille du Studio a changé depuis : l'empreinte entière n'est plus la même, la sienne si.
  const ancienne = () => { const r = one<{ id: string; value: string }>("SELECT id, value FROM memory WHERE project_id=? AND value LIKE '%\"empreinte\"%' AND state='active'", pid)!; run("UPDATE memory SET value=? WHERE id=?", JSON.stringify({ ...JSON.parse(r.value), empreinte: "une feuille d'avant" }), r.id); };
  ancienne();
  expect(fr(() => E.versionPreparee(pid))).toMatchObject({ aJour: false, retouche: false, duStudio: true });
  expect(fr(() => siteEnLigneAJour(pid))).toMatchObject({ enLigne: true, aJour: true });
  relectureDeps.controler = async () => null;
  const r = (await fr(() => relectureDuMois(loadProject(pid), { refaire: true })))!; delete relectureDeps.controler;
  expect(r.aCorriger.map((x) => x.cle)).not.toContain("en-ligne"); expect(r.idees.concat(r.aCorriger).some((x) => x.cle === "idee:studio") || r.idees.length === 3).toBe(true);
  // Son prix, lui, est bien à lui : le site se dit à mettre à jour.
  saveServices(pid, { ...loadProject(pid).services, phone: "04 65 71 99 99" } as never);
  expect(fr(() => E.versionPreparee(pid))).toMatchObject({ aJour: false, duStudio: false }); expect(fr(() => siteEnLigneAJour(pid)).aJour).toBe(false);
  // Remettre en ligne repart avec la feuille d'aujourd'hui, même quand elle seule a changé.
  expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]); ancienne(); const numero = fr(() => E.versionPreparee(pid))!.numero;
  expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]); expect(fr(() => E.versionPreparee(pid))).toMatchObject({ aJour: true, numero: numero + 1 });
}, 60_000);
