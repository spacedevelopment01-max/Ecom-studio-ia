import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { GET as scanner } from "@/app/q/[code]/route";
import { contrast } from "@/lib/color";
import { all, id, json, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { afficheDuMoment, codeSeul, composer, etatDesImprimes, fichierPourImprimer, imageAEnvoyer, photosPossibles, regler, remettre, SUPPORTS, SUPPORT_IDS } from "@/lib/imprimes";
import { adresseDuCode, adressePropre, codeDuProjet, donnerLAdresse, etatDuCode, passagesDuCode } from "@/lib/imprimes/code";
import { enImage, finesse, Page, type Op } from "@/lib/imprimes/dessin";
import { encreSur, marqueImprimee, type MarqueImprimee } from "@/lib/imprimes/marque";
import type { Matiere, Mots } from "@/lib/imprimes/modeles";
import { enPdf } from "@/lib/imprimes/pdf";
import { saveAsset } from "@/lib/library";
import { createProduct } from "@/lib/products/catalog";
import { loadProject } from "@/lib/projects";
import { publishSite, unpublishSite } from "@/lib/sites/publish";
import { studioAddress } from "@/lib/sites/store";
import { saveCompany } from "@/lib/syna-agent/activity";
import { payingUser, servicesSite } from "./sites-fixtures";
import { lireImage } from "./lecteur-de-code";

/** Ses imprimés (engagement 14) : l'adresse du code, les pages, les fichiers. Entreprises inventées, aucun appel réseau. */
const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const PALETTE = { primary: "#1F3A34", secondary: "#E9E4D8", accent: "#E0A83C", light: "#FBF8F1", dark: "#16201D" };
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("SITES_CUSTOM_DOMAINS", ""); vi.stubEnv("APP_URL", "https://studio.exemple.fr"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function marque(pid: string, o: { palette?: typeof PALETTE; tagline?: string } = {}) {
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Atelier Lenoir", nameStatus: "validated", alternatives: [], tagline: o.tagline ?? "Le bois a une seconde vie.", positioning: "", audience: "", personality: [], tone: { voice: "", do: [], dont: [] }, palette: o.palette ?? PALETTE, fonts: { heading: "fraunces", body: "dm-sans" }, logo: { concept: "", status: "proposed" }, story: "", values: [], direction: "aplat", validated: [], generatedBy: "local" }), pid);
}
async function boutique(o: { photo?: [number, number]; produits?: boolean } = {}) {
  const u = await payingUser("imprimes"), pid = id();
  run("INSERT INTO projects(id,user_id,name,status,business_type,product_json,settings_json,business_json,created_at,updated_at) VALUES(?,?,'Atelier Lenoir','draft','products',?,'{}','{}',?,?)", pid, u.id, JSON.stringify({ category: "Meubles en bois restaurés" }), now(), now());
  await marque(pid);
  await fr(async () => saveCompany(pid, { email: "bonjour@lenoir.example", phone: "05 00 00 09 09", address: "3 rue des Copeaux, 33000 Bordeaux", directeur: "Anne Lenoir" }));
  const p = o.photo ? await photo(u.id, pid, o.photo) : null;
  if (o.produits) createProduct(pid, { title: "Commode en chêne", price: 42000, status: "active", images: p ? [{ assetId: p.id, alt: "" }] : [], variants: [{ options: [], price: 42000 }] } as never);
  return { u, pid, photo: p };
}
const photo = async (userId: string, pid: string, [l, h]: [number, number], o: { role?: string; meta?: Record<string, unknown> } = {}) =>
  saveAsset({ projectId: pid, userId, name: `photo-${id()}.jpg`, mime: "image/jpeg", role: o.role ?? "scene", origin: "upload", data: await sharp({ create: { width: l, height: h, channels: 3, background: { r: 176, g: 140, b: 100 } } }).jpeg().toBuffer(), meta: { verification: { etat: "verifiee", at: 1 }, ...o.meta } });
const scan = (code: string, h: Record<string, string> = { "user-agent": "Mozilla/5.0 (iPhone)" }) => scanner(new Request(`https://studio.exemple.fr/q/${code}`, { headers: h }), { params: Promise.resolve({ code }) });

describe("l'adresse du code à scanner", () => {
  it("ne change jamais : le site déménage, le code déjà imprimé suit, et chaque passage est compté par support", async () => {
    const u = await payingUser("scan"), { pid } = await fr(() => servicesSite(u.id, "aplat"));
    expect(etatDuCode(pid)).toMatchObject({ pret: false, raison: "rien-en-ligne", lue: null });
    const carte = adresseDuCode(pid, "carte"), segment = carte.split("/q/")[1];
    expect(carte).toMatch(/^https:\/\/studio\.exemple\.fr\/q\/[2-9a-hjkmnp-z]{6}-c$/);
    // Rien en ligne : la personne lit comment joindre l'entreprise, sans compter de passage vers un site absent.
    const avant = await scan(segment);
    expect([avant.status, await avant.text()]).toEqual([200, expect.stringContaining('href="tel:0400000000"')]);
    await fr(() => publishSite(pid, u.id));
    const studio = `https://${studioAddress(pid)!.hostname}/`, premier = await scan(segment);
    expect([premier.status, premier.headers.get("location"), premier.headers.get("cache-control")]).toEqual([302, expect.stringMatching(new RegExp(`^${studio.replace(/\./g, "\\.")}(#assistante)?$`)), "no-store"]);
    run("INSERT INTO site_addresses(hostname,project_id,kind,status,created_at) VALUES('atelier-lenoir.fr',?,'custom','active',?)", pid, now());
    expect((await scan(segment)).headers.get("location")).toMatch(/^https:\/\/atelier-lenoir\.fr\/(#assistante)?$/);
    expect(adresseDuCode(pid, "carte")).toBe(carte);
    await scan(adresseDuCode(pid, "vehicule").split("/q/")[1]);
    expect(passagesDuCode(pid)).toMatchObject({ total: 3, mois: 3, parSupport: [{ support: "carte", n: 2 }, { support: "vehicule", n: 1 }] });
    // Un robot, ou une personne qui a refusé la mesure, arrive au site sans être comptée. Rien ne dit qui a scanné.
    await scan(segment, { "user-agent": "Googlebot/2.1" });
    expect(passagesDuCode(pid).total).toBe(3);
    expect(all<{ name: string }>("PRAGMA table_info(passages_du_code)").map((c) => c.name)).toEqual(["project_id", "jour", "support", "n"]);
    unpublishSite(pid, u.id);
    expect((await scan(segment)).status).toBe(200);
    expect((await scan("zzzzzz-c")).status).toBe(404);
  });
  it("mène à l'adresse qu'il a donnée, même sans forfait ; une adresse fausse est refusée avec ce qu'il faut écrire", async () => {
    const { u, pid } = await boutique();
    donnerLAdresse(pid, "Atelier-Lenoir.fr/");
    expect(etatDuCode(pid)).toMatchObject({ pret: true, lue: "atelier-lenoir.fr", cible: { sorte: "donnee" } });
    run("UPDATE subscriptions SET status='canceled' WHERE user_id=?", u.id);
    expect((await scan(codeDuProjet(pid).code)).headers.get("location")).toBe("https://atelier-lenoir.fr/");
    for (const faux of ["bonjour", "ftp://a.fr", "https://user:mdp@a.fr", "http://localhost:3000", "studio.exemple.fr", "javascript:alert(1)"]) expect(() => adressePropre(faux)).toThrow(/adresse/i);
    donnerLAdresse(pid, "");
    expect(etatDuCode(pid).raison).toBe("rien-en-ligne");
  });
  it("n'imprime rien de faux : ni code ni adresse tant que rien n'est en ligne, ou sur une adresse d'essai du Studio", async () => {
    const { pid } = await boutique();
    await fr(async () => {
      for (const s of SUPPORT_IDS) { const c = await composer(pid, { support: s }); expect(c.pages.flatMap((p) => p.codes)).toEqual([]); expect(c.mots.appel ?? "").toBe(""); expect(JSON.stringify(c.pages.map((p) => p.ecrits))).not.toMatch(/est ici|studio\.exemple/); }
      await expect(codeSeul(pid, "image")).rejects.toThrow(/pas encore en ligne/);
      donnerLAdresse(pid, "atelier-lenoir.fr");
      vi.stubEnv("APP_URL", "http://localhost:3514");
      expect(etatDuCode(pid).raison).toBe("studio");
      expect((await composer(pid, { support: "carte" })).pages.flatMap((p) => p.codes)).toEqual([]);
    });
  });
});

// ---------------------------------------------------------------- les pages
const LONGS: Mots = {
  personne: "Anne-Sophie de la Ville-Baudouin", fonction: "Restauration de meubles anciens et ébénisterie sur mesure", telephone: "+33 5 00 00 09 09", email: "contact.atelier@ebenisterie-lenoir-bordeaux.fr", adresse: "117 bis avenue du Général de la République, 33000 Bordeaux", phrase: "Le bois a une seconde vie, la vôtre commence ici.", appel: "Une question ? La réponse est ici",
  produit: "Commode Louis-Philippe en chêne massif", ligne: "Bois français, cirée à la main, 1850", prix: "1 249,90 €", titre: "Vos meubles retrouvent leur jeunesse", date: "Samedi 6 et dimanche 7 juin, 9 h à 18 h", infos: "+33 5 00 00 09 09\n117 bis avenue du Général de la République, 33000 Bordeaux\nebenisterie-lenoir-bordeaux.fr\nDu mardi au samedi", metier: "Restauration de meubles et ébénisterie", couleur: "clair",
};
const COURTS: Mots = { personne: "Anne Lenoir", fonction: "Ébéniste", telephone: "05 00 00 09 09", email: "a@lenoir.fr", adresse: "Bordeaux", phrase: "Le bois vit.", appel: "Notre site est ici", produit: "Table", ligne: "Chêne", prix: "90 €", titre: "Marché de Noël", date: "6 juin", infos: "05 00 00 09 09", metier: "Ébéniste", couleur: "fonce" };
const LIGNES = Array.from({ length: 8 }, (_, i) => ({ nom: i % 2 ? "Rempaillage d'une chaise ancienne, toile comprise" : "Vernis", prix: `${40 + i * 15} €` }));
const uneMarque = async (palette = PALETTE): Promise<MarqueImprimee> => marqueImprimee({ id: `m-${id()}`, name: "Atelier Lenoir", brand: { name: "Atelier Lenoir", palette, fonts: { heading: "fraunces", body: "dm-sans" }, logo: {} } } as never);
const ADRESSE = "https://studio.exemple.fr/q/k7m2p9-a";
async function toutes(mots: Mots, o: { code?: boolean; m?: MarqueImprimee } = {}) {
  const m = o.m ?? (await uneMarque()), [l, h] = [600, 400], octets = await sharp({ create: { width: l, height: h, channels: 3, background: "#7d6a55" } }).jpeg().toBuffer(), out: { cle: string; s: (typeof SUPPORT_IDS)[number]; p: Page }[] = [];
  const x: Matiere = { m, mots, code: o.code === false ? null : { adresse: ADRESSE, lue: "ebenisterie-lenoir-bordeaux.fr" }, photo: { p: { octets, l, h }, centre: { x: 0.5, y: 0.5 } }, lignes: LIGNES };
  for (const s of SUPPORT_IDS) for (const t of SUPPORTS[s].tailles) for (const md of SUPPORTS[s].modeles) for (const p of await md.dessiner(x, t)) out.push({ cle: `${s} ${t.id} ${md.id} ${p.nom}`, s, p });
  return out;
}
const touche = (a: { x: number; y: number; l: number; h: number }, b: { x: number; y: number; l: number; h: number }, marge = 0) => a.x < b.x + b.l + marge && b.x < a.x + a.l + marge && a.y < b.y + b.h + marge && b.y < a.y + a.h + marge;

describe("les mises en page", () => {
  it.each([["longs", LONGS], ["courts", COURTS]] as const)("avec des mots %s : rien au bord, rien de minuscule, rien l'un sur l'autre", async (_n, mots) => {
    const defauts: string[] = [];
    for (const code of [true, false]) for (const { cle, s, p } of await toutes(mots, { code })) {
      const ici = `${cle}${code ? "" : " (sans code)"}`, { marge } = p.o, mini = s === "carte" || s === "etiquette" ? 5.8 : s === "vehicule" ? 40 : 7;
      if (p.alertes.length) defauts.push(`${ici} : ne tient pas ${JSON.stringify(p.alertes)}`);
      for (const e of p.ecrits) {
        const b = e.boite, dedans = p.o.forme ? Math.hypot(Math.max(Math.abs(b.x - p.l / 2), Math.abs(b.x + b.l - p.l / 2)), e.rond ? 0 : Math.max(Math.abs(b.y - p.h / 2), Math.abs(b.y + b.h - p.h / 2))) <= p.l / 2 - marge + 0.05 : b.x >= marge - 0.05 && b.y >= marge - 0.05 && b.x + b.l <= p.l - marge + 0.05 && b.y + b.h <= p.h - marge + 0.05;
        if (!dedans) defauts.push(`${ici} : « ${e.mots} » trop près du bord`);
        if (e.taille < mini) defauts.push(`${ici} : « ${e.mots} » en ${e.taille.toFixed(1)} points`);
      }
      const droits = p.ecrits.filter((e) => !e.rond);
      droits.forEach((a, i) => droits.slice(i + 1).forEach((b) => { if (touche(a.boite, b.boite, -0.3)) defauts.push(`${ici} : « ${a.mots} » sur « ${b.mots} »`); }));
      // Le code : des cases assez grandes, et sa marge vide de quatre cases que rien ne vient toucher.
      for (const c of p.codes) { if (c.pas < 0.35) defauts.push(`${ici} : cases de ${c.pas.toFixed(2)} mm`); for (const e of droits) if (touche(c, e.boite, p.ops.some((o) => o.k === "trace" && o.couleur === "#FFFFFF" && !o.fin) ? 0 : c.pas * 3.9)) defauts.push(`${ici} : « ${e.mots} » dans la marge du code`); }
      if (p.codes.length > 1) defauts.push(`${ici} : ${p.codes.length} codes`);
    }
    expect(defauts).toEqual([]);
  });
  it("se lisent sur toutes les marques : les mots ont toujours un contraste franc, et chaque code se relit dans l'image finie", async () => {
    const palettes = [PALETTE, { primary: "#FFD23F", secondary: "#FFF6DC", accent: "#FF6B4A", light: "#FFFFFF", dark: "#1B1F3B" }, { primary: "#FFFFFF", secondary: "#F4F4F4", accent: "#F2F2F2", light: "#FFFFFF", dark: "#000000" }, { primary: "#0B0B0D", secondary: "#141418", accent: "#C9A227", light: "#0B0B0D", dark: "#F5F1E6" }, { primary: "#E9C9CF", secondary: "#FBF4F2", accent: "#B7727F", light: "#FFFDFB", dark: "#4B2A31" }];
    for (const palette of palettes) {
      const m = await uneMarque(palette);
      for (const fond of [m.couleurs.forte, m.couleurs.papier, m.couleurs.douce, "#FFFFFF", "#1C1D20"]) expect(contrast(encreSur(m, fond), fond), `${palette.primary} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      for (const { cle, p } of await toutes(COURTS, { m })) if (p.codes.length) expect((await lireImage(await enImage(p, p.codes[0].l / Math.max(p.l, p.h) < 0.16 ? 2600 : 1500))).texte, `${palette.primary} ${cle}`).toBe(ADRESSE);
    }
  }, 120_000);
});

// ---------------------------------------------------------------- les fichiers
const boiteDe = (pdf: string, nom: string) => [...pdf.matchAll(new RegExp(`/${nom}\\[([^\\]]+)\\]`, "g"))].map((x) => x[1].split(" ").map(Number));
const mm = (points: number) => (points * 25.4) / 72;
const pdftoppm = (() => { try { execFileSync("pdftoppm", ["-v"], { stdio: "ignore" }); return true; } catch { return false; } })();

describe("le fichier de l'imprimeur", () => {
  it("a la vraie taille à la coupe, 3 mm de fond perdu, les encres de l'imprimerie et aucune police à fournir", async () => {
    const { pid } = await boutique({ photo: [3000, 2000], produits: true });
    donnerLAdresse(pid, "atelier-lenoir.fr");
    await fr(async () => {
      for (const s of SUPPORT_IDS) for (const t of SUPPORTS[s].tailles) {
        const c = await composer(pid, { support: s, taille: t.id }), f = await fichierPourImprimer(pid, c), pdf = f.data.toString("latin1"), perdu = c.pages[0].o.fondPerdu;
        expect(f.nom).toMatch(new RegExp(`^atelier-lenoir-.*-${t.id}\\.pdf$`));
        expect(pdf.startsWith("%PDF-1.4")).toBe(true);
        const coupe = boiteDe(pdf, "TrimBox"), fond = boiteDe(pdf, "BleedBox"), papier = boiteDe(pdf, "MediaBox");
        expect(coupe.length).toBe(c.pages.length);
        coupe.forEach((b, i) => {
          expect(mm(b[2] - b[0])).toBeCloseTo(t.l, 1); expect(mm(b[3] - b[1])).toBeCloseTo(t.h, 1);
          expect(mm(fond[i][2] - fond[i][0])).toBeCloseTo(t.l + 2 * perdu, 1);
          expect(papier[i][2]).toBeGreaterThan(fond[i][2]);
        });
        expect(perdu).toBeGreaterThanOrEqual(3);
        expect(pdf).not.toMatch(/\/Font|DeviceRGB|\/SMask|\/ca /);
        expect(pdf).toContain("/Trapped/False");
        if (t.id === "ronde" || t.id === "volante") expect(pdf).toContain("/Separation/CutContour");
      }
    });
  });
  it("va jusqu'au bout du fond perdu : aucune couleur, aucune photo ne s'arrête au bord de la coupe", async () => {
    for (const { cle, p } of await toutes(LONGS)) {
      if (p.o.dessous) continue; // des lettres collées sur une carrosserie n'ont pas de fond
      const f = p.o.fondPerdu, coins = [[-f, -f], [p.l + f, p.h + f]];
      const plein = p.ops.filter((o): o is Exclude<Op, { k: "decoupe" }> => o.k !== "decoupe" && !o.coupe).map((o) => (o.k === "photo" ? o.boite : (() => { const xs = o.c.flatMap((k) => k.slice(1).filter((_, i) => i % 2 === 0) as number[]), ys = o.c.flatMap((k) => k.slice(1).filter((_, i) => i % 2 === 1) as number[]); return { x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; })()));
      expect(plein.some((b) => b.x <= coins[0][0] + 0.01 && b.y <= coins[0][1] + 0.01 && b.x + b.l >= coins[1][0] - 0.01 && b.y + b.h >= coins[1][1] - 0.01), cle).toBe(true);
    }
  });
  it.skipIf(!pdftoppm)("montre la même chose que l'écran, et son code se relit une fois imprimé", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "imprime-"));
    try {
      const m = await uneMarque();
      for (const [s, t, md] of [["carte", "85x55", "pleine"], ["etiquette", "ronde", "claire"], ["comptoir", "A5", "code"]] as const) {
        const S = SUPPORTS[s], taille = S.tailles.find((x) => x.id === t)!, pages = await S.modeles.find((x) => x.id === md)!.dessiner({ m, mots: COURTS, code: { adresse: ADRESSE, lue: "lenoir.fr" }, photo: null, lignes: [] }, taille);
        fs.writeFileSync(path.join(dir, "x.pdf"), await enPdf(pages, { titre: "Essai", auteur: "Essai" }));
        execFileSync("pdftoppm", ["-r", "300", "-png", "-f", String(pages.length), "-l", String(pages.length), "x.pdf", "x"], { cwd: dir });
        const image = fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter((x) => x.endsWith(".png"))[0]));
        expect((await lireImage(image)).texte, `${s} ${md}`).toBe(ADRESSE);
        for (const x of fs.readdirSync(dir)) fs.rmSync(path.join(dir, x));
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);
});

describe("les photos sur le papier", () => {
  it("une photo trop petite bloque le fichier et dit ce qu'il faut ; une plus fine est prise d'elle-même", async () => {
    const { u, pid } = await boutique({ photo: [900, 700] });
    await fr(async () => {
      const c = await composer(pid, { support: "affiche", modele: "photo", taille: "A4" });
      expect(c.photo!.finesse).toBeLessThan(SUPPORTS.affiche.tailles[0].fin);
      expect(c.soucis[0]).toMatchObject({ bloque: true, texte: expect.stringMatching(/trop petite.*900 × 700 points, il en faudrait 950 × 740/) });
      await expect(fichierPourImprimer(pid, c)).rejects.toMatchObject({ status: 409 });
      // Pour l'envoyer par message, elle suffit.
      expect((await sharp((await imageAEnvoyer(pid, c)).data).metadata()).height).toBe(1600);
      const grande = await photo(u.id, pid, [2600, 1800], { role: "detail" }), d = await composer(pid, { support: "affiche", modele: "photo", taille: "A4" });
      expect(d.photo!.asset.id).toBe(grande.id);
      expect(d.soucis).toEqual([]);
    });
  });
  it("un produit n'est pas coupé en deux : l'affiche prend la forme d'une photo large, choisit celle qu'elle coupe le moins, et se pose là où elle attire l'œil", async () => {
    const { u, pid } = await boutique(), a = { support: "affiche", modele: "photo" } as const, part = (c: Awaited<ReturnType<typeof composer>>) => c.pages[0].ops.find((o) => o.k === "photo")!.part;
    // Un objet vif au bout d'une photo très large : le cadre va le chercher au lieu de rester au milieu.
    const fond = await sharp({ create: { width: 3200, height: 1500, channels: 3, background: "#d9d2c6" } }).composite([{ input: await sharp({ create: { width: 500, height: 700, channels: 3, background: "#c2185b" } }).png().toBuffer(), left: 2660, top: 500 }]).jpeg().toBuffer();
    await saveAsset({ projectId: pid, userId: u.id, name: "large.jpg", mime: "image/jpeg", role: "scene", origin: "upload", data: fond, meta: { verification: { etat: "verifiee", at: 1 } } });
    const large = await fr(() => composer(pid, a));
    expect(part(large).x + part(large).l).toBeGreaterThan(0.98); expect(part(large).l).toBeGreaterThan(0.68);
    const juste = await photo(u.id, pid, [2700, 1800]); await photo(u.id, pid, [1800, 2700]);
    const c = await fr(() => composer(pid, a));
    expect(c.photo!.asset.id).toBe(juste.id); expect(part(c).l * part(c).h).toBeGreaterThan(0.97);
  });
  it("un titre de deux phrases se coupe entre elles, jamais au milieu de la première", async () => {
    const { pid } = await boutique({ photo: [2700, 1800] }), ligne = vi.spyOn(Page.prototype, "ligne");
    for (const modele of ["photo", "cadre"]) { ligne.mockClear(); await fr(() => composer(pid, { support: "affiche", modele, mots: { titre: "Du mouvement. À votre rythme." } })); expect(ligne.mock.calls.map((x) => x[0])).toEqual(expect.arrayContaining(["Du mouvement.", "À votre rythme."])); }
    ligne.mockRestore();
  });
  it("jamais une photo refusée, mise de côté ou d'un autre projet ; jamais un prix à côté de la photo d'autre chose", async () => {
    const { u, pid } = await boutique({ produits: true }), ailleurs = await boutique({ photo: [2400, 1800] });
    const deCote = await photo(u.id, pid, [2400, 1800]);
    run("UPDATE assets SET meta=json_set(meta,'$.verification.etat','a_verifier') WHERE id=?", deCote.id);
    await fr(async () => {
      expect(photosPossibles(pid)).toEqual([]);
      for (const x of [deCote.id, ailleurs.photo!.id]) expect((await composer(pid, { support: "affiche", modele: "photo", photo: x })).modele.photo).toBeFalsy();
      const scene = await photo(u.id, pid, [2400, 1800]);
      expect((await composer(pid, { support: "affiche", modele: "photo" })).photo!.asset.id).toBe(scene.id);
      expect((await composer(pid, { support: "comptoir", modele: "produit" })).modele.id).not.toBe("produit");
      // Une photo qu'il choisit lui-même et que le Studio ne relie à rien : aucun nom, aucun prix d'un autre produit.
      const libre = await composer(pid, { support: "comptoir", modele: "produit", photo: scene.id });
      expect([libre.modele.id, libre.mots.titre, libre.mots.prix, libre.soucis[0].bloque]).toEqual(["produit", "", "", true]);
      const chaise = await photo(u.id, pid, [2400, 1800], { role: "original" }), coupee = await photo(u.id, pid, [2000, 1600], { role: "detail" });
      run("UPDATE assets SET source_asset_id=? WHERE id=?", chaise.id, coupee.id);
      createProduct(pid, { title: "Chaise paillée", price: 9000, status: "active", images: [{ assetId: chaise.id, alt: "" }], variants: [{ options: [], price: 9000 }] } as never);
      for (const x of [chaise.id, coupee.id]) expect((await composer(pid, { support: "comptoir", modele: "produit", photo: x })).mots).toMatchObject({ titre: "Chaise paillée", prix: "90 €" });
    });
  });
  it("part à la finesse de l'imprimerie, jamais agrandie", async () => {
    const { pid } = await boutique({ photo: [6000, 4000] }), c = await fr(() => composer(pid, { support: "carte", modele: "photo" }));
    const f = await fr(() => fichierPourImprimer(pid, c)), l = Number(/\/Width (\d+)/.exec(f.data.toString("latin1"))![1]), op = c.pages[0].ops.find((o) => o.k === "photo") as Extract<Op, { k: "photo" }>;
    expect(finesse(op)).toBeGreaterThan(300);
    expect(l / (op.boite.l / 25.4)).toBeCloseTo(300, 0);
  });
});

describe("ses réglages", () => {
  it("ne garde que ce qu'il a changé : son numéro change dans sa fiche, l'imprimé suit", async () => {
    const { pid } = await boutique();
    await fr(async () => {
      await regler(pid, { support: "carte", mots: { fonction: "Ébéniste d'art", telephone: "05 00 00 09 09" } });
      expect(json<{ mots: Mots }>(one<{ c: string }>("SELECT choix_json c FROM imprimes WHERE project_id=? AND support='carte'", pid)!.c, { mots: {} }).mots).toEqual({ fonction: "Ébéniste d'art" });
      saveCompany(pid, { phone: "05 00 00 77 77" });
      expect((await composer(pid, { support: "carte" })).mots).toMatchObject({ personne: "Anne Lenoir", fonction: "Ébéniste d'art", telephone: "05 00 00 77 77" });
      // Un champ vidé reste vide ; le titre d'une liste de prix n'est pas celui du grand code.
      await regler(pid, { support: "carte", mots: { personne: "" } });
      expect((await composer(pid, { support: "carte" })).mots.personne).toBe("");
      await regler(pid, { support: "comptoir", modele: "prix", mots: { titre: "Nos tarifs d'hiver" }, lignes: [{ nom: "Vernis", prix: "40 €" }] });
      expect((await composer(pid, { support: "comptoir", modele: "code" })).mots.titre).toBe("Le bois a une seconde vie.");
      expect((await composer(pid, { support: "comptoir" })).lignes).toEqual([{ nom: "Vernis", prix: "40 €" }]);
      remettre(pid, "carte");
      expect((await composer(pid, { support: "carte" })).mots).toMatchObject({ personne: "Anne Lenoir", fonction: "Meubles en bois restaurés" });
    });
  });
  it("respecte son adresse discrète, et ne remplit jamais un vide à sa place", async () => {
    const { pid } = await boutique();
    await fr(async () => {
      saveCompany(pid, { addressDiscreet: true });
      for (const s of SUPPORT_IDS) expect(JSON.stringify((await composer(pid, { support: s })).pages.map((p) => p.ecrits))).not.toMatch(/Copeaux/);
      run("UPDATE projects SET settings_json='{}', product_json='{}' WHERE id=?", pid);
      const c = await composer(pid, { support: "carte" });
      expect(c.mots).toMatchObject({ telephone: "", email: "", adresse: "", fonction: "" });
      expect(c.pages.flatMap((p) => p.ecrits.map((e) => e.mots)).join(" ")).not.toMatch(/compléter|exemple/i);
    });
  });
  it("dit un texte trop long au lieu de le couper, et retient le fichier", async () => {
    const { pid } = await boutique(), long = "Anticonstitutionnellementanticonstitutionnellement";
    const c = await fr(() => composer(pid, { support: "affiche", modele: "pleine", mots: { titre: long } }));
    expect(c.soucis).toEqual([{ bloque: true, texte: expect.stringMatching(/^« Anticonst.* » ne tient pas à cette place : raccourcissez ce texte\.$/) }]);
    await expect(fr(() => fichierPourImprimer(pid, c))).rejects.toThrow(/raccourcissez/);
  });
  it("l'état de l'écran dit où mène le code, ses passages, et chaque support ; sans marque, il attend", async () => {
    const { pid } = await boutique({ photo: [2400, 1800], produits: true });
    const e = await fr(() => etatDesImprimes(pid));
    expect(e.code).toMatchObject({ pret: false, mene: null, pourquoi: expect.stringMatching(/pas encore en ligne/), passages: { total: 0 } });
    expect(e.supports.map((s) => s.id)).toEqual(["carte", "etiquette", "affiche", "comptoir", "vehicule"]);
    expect(e.supports.every((s) => !s.champs.some((c) => c.cle === "appel"))).toBe(true);
    expect(e.supports.find((s) => s.id === "affiche")).toMatchObject({ modele: "photo", photo: { centre: { x: expect.closeTo(0.5, 1), y: expect.closeTo(0.5, 1) } }, soucis: [] });
    run("UPDATE projects SET brand_json='{}' WHERE id=?", pid);
    expect(await fr(() => etatDesImprimes(pid))).toMatchObject({ marque: null, supports: [] });
  });
});

describe("SINA prépare ses imprimés", () => {
  it("elle lit l'état, change un mot, regarde la page finie et donne le fichier ; elle ne montre rien de faux", async () => {
    const { getTool } = await import("@/lib/syna-agent/registry"), { u, pid } = await boutique({ photo: [2600, 1800] });
    const outil = getTool("imprimes.preparer")!, ctx = { user: u, projectId: pid, conversationId: id(), runId: id(), natif: true, attachment: () => null } as never, faire = (a: object) => fr(async () => outil.run(ctx, outil.args.parse(a))) as Promise<any>;
    const etat = await faire({});
    expect(etat.data).toMatchObject({ onglet: `/studio/${pid}/imprimes`, code: { pret: false }, supports: expect.arrayContaining([expect.objectContaining({ support: "vehicule" })]) });
    const carte = await faire({ support: "carte", mots: { fonction: "Ébéniste d'art" } });
    expect(carte).toMatchObject({ ok: true, summary: "Carte de visite, pleine couleur : prête pour l'imprimeur.", data: { code: "absent : rien n'est en ligne", images: [{ label: "Carte de visite, recto" }, { label: "Carte de visite, verso" }], href: expect.stringContaining("format=pdf") }, images: [{ empreinte: expect.any(String) }] });
    expect((await fr(() => composer(pid, { support: "carte" }))).mots.fonction).toBe("Ébéniste d'art");
    // L'affiche d'un jour ne touche pas à la sienne ; un champ inventé est refusé, avec les bons noms.
    const jour = await faire({ support: "affiche", moment: true, mots: { titre: "Marché de Noël", date: "12 décembre" } });
    expect(jour.data.ecran).toMatch(/imprimes\?support=affiche&taille=A4&modele=photo&titre=March/);
    expect((await fr(() => composer(pid, { support: "affiche" }))).mots.titre).toBe("Le bois a une seconde vie.");
    expect(await faire({ support: "carte", mots: { slogan: "x" } })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("personne, fonction, telephone") });
    const trop = await faire({ support: "affiche", modele: "pleine", mots: { titre: "Anticonstitutionnellementanticonstitutionnellement" } });
    expect(trop.data.href).toBeUndefined();
    expect(trop.data.a_regler[0]).toMatch(/raccourcissez/);
  });
});

describe("une affiche pour un moment", () => {
  it("naît d'un titre, d'une phrase, d'une date et d'une photo, sans toucher à ses affiches de tous les jours", async () => {
    const { pid, photo: p } = await boutique({ photo: [2600, 1800] });
    await fr(async () => {
      await regler(pid, { support: "affiche", mots: { titre: "L'atelier est ouvert" } });
      const a = await afficheDuMoment(pid, { titre: "Marché de Noël", phrase: "Trois jours pour offrir du bois.", date: "Du 12 au 14 décembre", photo: p!.id, format: "A3" });
      expect(a.soucis).toEqual([]);
      expect(a.composition.pages[0].ecrits.map((e) => e.mots).join(" ")).toMatch(/Marché de Noël.*Du 12 au 14 décembre|Du 12 au 14 décembre.*Marché de Noël/);
      expect((await a.pdf()).nom).toBe("atelier-lenoir-affiche-A3.pdf");
      expect((await a.image()).mime).toBe("image/jpeg");
      expect(a.svg).toContain("<svg");
      expect(a.lien).toBe(`/studio/${pid}/imprimes?support=affiche&taille=A3&titre=March%C3%A9+de+No%C3%ABl&phrase=Trois+jours+pour+offrir+du+bois.&date=Du+12+au+14+d%C3%A9cembre&photo=${p!.id}`);
      expect((await composer(pid, { support: "affiche" })).mots.titre).toBe("L'atelier est ouvert");
    });
  });
});
