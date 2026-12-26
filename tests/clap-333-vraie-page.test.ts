import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { avec, base, montee, TEXTE } from "./clap-page";
import { navigateur } from "./clap-navigateur";

// Clap 3.33 : la vraie page dans un vrai navigateur. Elle se redessine toute seule pendant que le client s'en sert : rien de ce qu'il a tapé,
// coché ou choisi ne doit changer sous ses doigts. Trouvé en relisant : un réseau décoché dans « Où publier » se recochait tout seul.
const APP = path.join(process.cwd(), "fabrique-videos/kit/app");
let nav: any = null;
beforeAll(async () => { if (navigateur) nav = await navigateur.chromium.launch({ executablePath: navigateur.f }); }, 60000);
afterAll(async () => { await nav?.close(); });

/** ouvre la page sur `hash` ; `etat` est lu à chaque question de la page (on le change pour jouer Clap qui travaille) */
async function ouvrir(etat: any, hash: string, { tel = false, reponses = {} as Record<string, any> } = {}) {
  const c = await nav.newContext(tel ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 } }), p = await c.newPage();
  const envois: [string, any][] = [], salles: (string | null)[] = [], erreurs: string[] = [];
  p.on("pageerror", (x: Error) => erreurs.push(String(x)));
  await p.addInitScript(() => { for (const n of [1, 2, 3, 4, 5, 6, 7]) localStorage.setItem("clap-guide-vu-" + n, "1"); localStorage.setItem("clap-guide-ouvert", "1"); localStorage.setItem("clap-pilote-invite-c", "jamais"); });
  await p.route("**/*", async (r: any) => {
    const u = new URL(r.request().url()), f = path.join(APP, u.pathname === "/" ? "page.html" : u.pathname.slice(1));
    if (u.pathname === "/api/etat") {
      const v = u.searchParams.get("video"), e = structuredClone(etat); salles.push(v); e.salle = v;   // comme le vrai serveur : les réglages de la seule vidéo ouverte
      for (const w of Object.values(e.videos) as any[]) if (w.id !== v) for (const k of ["musique_lecture", "debut_lecture", "phrase_lecture"]) delete w[k];
      return r.fulfill({ contentType: "application/json", body: JSON.stringify(e) });
    }
    if (u.pathname.startsWith("/api/")) {
      const corps = r.request().postDataJSON?.() ?? null; if (r.request().method() === "POST") envois.push([u.pathname, corps]);
      const j = typeof reponses[u.pathname] === "function" ? await reponses[u.pathname](corps) : reponses[u.pathname] || { ok: true };
      return r.fulfill({ status: j.erreur ? 400 : 200, contentType: "application/json", body: JSON.stringify(j) });
    }
    if (/\.(js|html)$/.test(f) && fs.existsSync(f)) return r.fulfill({ contentType: f.endsWith("js") ? "text/javascript" : "text/html; charset=utf-8", body: fs.readFileSync(f) });
    return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  await p.goto("http://clap.test/#" + hash); await p.waitForFunction("!!E", null, { timeout: 15000 }); await p.waitForTimeout(150);
  /** Clap change quelque chose à l'écran : la page se relit et se redessine, comme toutes les 2,5 secondes */
  const clap = async (f: (e: any) => void) => { f(etat); await p.evaluate("(async () => { document.activeElement?.blur?.(); pauseFichier = 0; await charger(); })()"); };
  return { p, envois, salles, erreurs, clap, fermer: () => c.close() };
}
const lect = { debut_lecture: { note: 8.5, valide: true, versions: [] }, musique_lecture: { nom: "Mystère", fichier: "m.mp3", possible: true, v: 1, niveaux: {} }, phrase_lecture: { possible: true }, texte: TEXTE };
const prete = (id: string, plus: any = {}) => montee(id, { ...lect, controle: { valide: true, statut: "ok" }, ...plus });

describe.skipIf(!navigateur)("3.33 : ce que le client coche, tape ou choisit ne change pas tout seul", () => {
  it("un réseau décoché reste décoché quand la page se redessine, et la vidéo n'y part pas", async () => {
    const o = await ouvrir(avec([prete("v1")]), "montage/v1"), insta = o.p.locator('#reseaux_v1 input[value="instagram"]');
    expect(await insta.isChecked()).toBe(true); expect(await o.p.locator('#reseaux_v1 input[value="facebook"]').isChecked()).toBe(false);
    await insta.click(); await o.clap((e) => { e.videos.v1.titre = "La cave de mamie, la suite"; });
    expect(await o.p.locator("h1").innerText()).toContain("la suite"); expect(await insta.isChecked()).toBe(false);
    await o.p.locator('[data-a="publier"][data-quand="maintenant"]').click(); await o.p.waitForTimeout(200);
    expect(o.envois.find(([u, d]) => u === "/api/demande" && d.type === "publier")?.[1]).toMatchObject({ video: "v1", moment: "maintenant", reseaux: ["tiktok", "youtube"] });
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
  it("une autre voix choisie dans la liste reste choisie ; une clé collée reste dans son champ, et s'efface une fois enregistrée", async () => {
    const o = await ouvrir(avec([prete("v1", { voix_video: "q-a" })], [], (e) => { e.voix_possibles = ["a", "b", "c"].map((x) => ({ id: "q-" + x, nom: "Voix " + x, gratuite: true, clap: true })); e.cle_pixabay.enregistree = false; }), "montage/v1", { reponses: { "/api/cle": { ok: true } } });
    await o.p.evaluate(() => { document.querySelector<HTMLDetailsElement>('details[data-perso-partie="retouches"]')!.open = true; });
    await o.p.selectOption("#nv_v1", "q-c"); await o.clap((e) => { e.videos.v1.titre = "Un autre titre"; }); expect(await o.p.locator("#nv_v1").inputValue()).toBe("q-c");
    await o.p.evaluate(() => { location.hash = "#coulisses/argent"; }); await o.p.locator("#cle_px").fill("ma-cle"); await o.clap((e) => { e.depenses_tous = 3; e.depense_mois = 3; e.depenses = [{ quoi: "voix", euros_estimes: 3, date: new Date().toISOString() }]; });
    expect(await o.p.locator("#cle_px").inputValue()).toBe("ma-cle"); await o.p.locator('[data-a="enregistrerCle"][data-champ="cle_px"]').click(); await o.p.waitForTimeout(200);
    expect(o.envois.find(([u]) => u === "/api/cle")?.[1]).toMatchObject({ cle: "ma-cle", service: "pixabay" }); await o.clap((e) => { e.depenses_tous = 4; }); expect(await o.p.locator("#cle_px").inputValue()).toBe("");
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
  it("il change d'onglet pendant que sa clé s'enregistre : la réponse s'affiche quand même", async () => {
    const e0 = avec([prete("v1")], [], (e) => { e.cle_pixabay.enregistree = false; }), o = await ouvrir(e0, "coulisses/argent", { reponses: { "/api/cle": async () => { await new Promise((k) => setTimeout(k, 400)); return { ok: true }; } } });
    await o.p.locator("#cle_px").fill("ma-cle"); await o.p.locator('[data-a="enregistrerCle"][data-champ="cle_px"]').click(); await o.p.evaluate(() => { location.hash = "#coulisses/aide"; }); expect(await o.p.locator("#cle_px").count()).toBe(0);
    await o.p.waitForFunction(() => document.body.innerText.includes("Clé Pixabay enregistrée."), null, { timeout: 5000 }); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
  it("la fenêtre de Pilote : le plafond tapé reste quand il change de voix, l'accord se redonne", async () => {
    const P = { id: "MBIQRZjHPU6xEjGuB3b8", nom: "Paul" }, e0 = base((e) => { e.offre = "pilote"; e.licence.offre = "pilote"; e.pilote = { actif: false }; e.pilote_pret = { pret: true, manque: [], points: [] }; e.voix_gratuite = false; e.voix_chaine = P; e.voix_proposees = [{ id: "el-2", nom: "Alice" }]; });
    const o = await ouvrir(e0, "plateau", { reponses: { "/api/demande": () => { e0.voix_chaine = { id: "el-2", nom: "Alice" }; return { ok: true, statut: "faite" }; } } });
    await o.p.evaluate("A.preparerPilote()"); await o.p.locator("#dl_plafond").fill("12"); await o.p.locator("#pl_accord").check(); await o.p.selectOption("#dialogue select", "el-2"); await o.p.waitForTimeout(250);
    expect(await o.p.locator("#dialogue select").inputValue()).toBe("el-2"); expect(await o.p.locator("#dl_plafond").inputValue()).toBe("12"); expect(await o.p.locator("#pl_accord").isChecked()).toBe(false); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
});

describe.skipIf(!navigateur)("3.33 : une erreur ne reste jamais dans un bloc replié", () => {
  const ouvert = (o: any) => o.p.evaluate(() => document.querySelector<HTMLDetailsElement>('details[data-perso-partie="retouches"]')!.open);
  it("il referme « Retoucher cette vidéo » pendant le travail ; l'erreur le rouvre, une seule fois", async () => {
    const o = await ouvrir(avec([prete("v1", { musique_lecture: { ...lect.musique_lecture, travail: { depuis: new Date().toISOString() } } })]), "montage/v1"); expect(await ouvert(o)).toBe(true);
    await o.p.locator('details[data-perso-partie="retouches"] > summary').click(); expect(await ouvert(o)).toBe(false); await o.clap((e) => { e.videos.v1.titre = "Titre changé"; }); expect(await ouvert(o)).toBe(false);
    await o.clap((e) => { delete e.videos.v1.musique_lecture.travail; e.videos.v1.musique_lecture.erreur = "La musique n’a pas pu se faire."; }); expect(await ouvert(o)).toBe(true);
    await o.p.locator('details[data-perso-partie="retouches"] > summary').click(); await o.clap((e) => { e.videos.v1.titre = "Encore un titre"; }); expect(await ouvert(o)).toBe(false); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
  it("un début refait arrêté en route : le bloc s'ouvre, avec « Reprendre »", async () => {
    const o = await ouvrir(avec([prete("v1")]), "montage/v1"); expect(await ouvert(o)).toBe(false);
    await o.clap((e) => { e.demandes.push({ id: "r1", type: "refaire_debut", video: "v1", statut: "arretee", quand: new Date().toISOString(), compte: "c" }); });
    expect(await ouvert(o)).toBe(true); expect(await o.p.locator('details[data-perso-partie="retouches"] [data-a="reprendreTravail"][data-id="r1"]').isVisible()).toBe(true); await o.fermer();
  }, 40000);
});

describe.skipIf(!navigateur)("3.33 : une seule fenêtre à la fois", () => {
  // vu en rejouant la mise à jour d'un client : « Une nouvelle version de Clap est prête » s'ouvrait derrière la vidéo d'aide
  it("la nouvelle version ne s'ouvre jamais derrière la vidéo d'aide : elle attend qu'il la ferme", async () => {
    const o = await ouvrir(avec([prete("v1")]), "plateau"); await o.p.evaluate("ouvrirGuide(2, true)");
    const maj = { disponible: true, derniere: "3.34", actuelle: "3.33", notes: "3.34 — Une nouveauté." };
    await o.clap((e) => { e.maj = maj; }); expect(await o.p.locator("#mj_oui").count()).toBe(0); expect(await o.p.locator("#guide").isVisible()).toBe(true);
    await o.p.locator("#guide .fermer").first().click(); await o.clap(() => {}); expect(await o.p.locator("#mj_oui").isVisible()).toBe(true);
    await o.p.locator("#mj_oui").click(); await o.p.waitForTimeout(200); expect(o.envois.some(([u]) => u === "/api/maj")).toBe(true);
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
});

describe.skipIf(!navigateur)("3.33 : sur un téléphone, rien n'est coupé ni ne dépasse", () => {
  // vu en photographiant chaque écran : « Inventio » et « inventio » à la place du nom et du pseudo à copier, « Automatique » hors de sa carte
  it("le nom et le pseudo à copier se lisent en entier, les trois apparences tiennent dans leur carte", async () => {
    const o = await ouvrir(avec([prete("v1")], [], (e) => { e.chaine = { nom: "Les inventions loupées", pseudo: "lesinventionsloupees" }; }), "coulisses/diffusion", { tel: true });
    for (const id of ["#rx_nom", "#rx_pseudo"]) { const c = o.p.locator(id); expect(await c.inputValue()).toMatch(/inventions ?loupees|inventions loupées/); expect(await c.evaluate((e: any) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1); }
    await o.p.evaluate(() => { location.hash = "#coulisses/aide"; }); await o.p.locator(".apparence-choix").first().waitFor();
    const depasse = await o.p.locator(".apparence-choix").evaluateAll((L: any[]) => L.map((c) => { const g = document.createRange(); g.selectNodeContents(c.querySelector("b")); return g.getBoundingClientRect().right - c.getBoundingClientRect().right; }));
    expect(depasse).toHaveLength(3); expect(Math.max(...depasse)).toBeLessThan(0);
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
});

describe("3.33 : chaque texte se lit, de nuit comme de jour", () => {
  // mesuré sur 9 000 textes : dans Clap de jour, tous les petits textes gris étaient trop pâles, et les initiales de la chaîne blanches sur jaune
  const page = fs.readFileSync(path.join(APP, "page.html"), "utf8"), bloc = (t: string) => Object.fromEntries([...page.slice(page.indexOf(t), page.indexOf("}", page.indexOf(t))).matchAll(/--([a-z0-9-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const nuit = bloc(":root {"), jour = { ...nuit, ...bloc(':root[data-theme="clair"] {') };
  const lum = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const melange = (a: string, b: string, p: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, "0")).join("");
  it.each([["de nuit", nuit, ["texte", "doux", "pale", "rose", "cobalt", "vert", "craie"]], ["de jour", jour, ["texte", "doux", "pale", "rose", "cobalt", "vert", "craie-texte"]]] as [string, any, string[]][])("Clap %s : chaque couleur de texte se détache d'au moins 4,5 de chaque fond, et d'une case choisie", (_n, C, textes) => {
    const fonds = { nuit: C.nuit, "nuit-2": C["nuit-2"], surface: C.surface, "surface-2": C["surface-2"], choisie: melange(C.craie, C["nuit-2"], 0.12) };
    const faibles = textes.flatMap((t) => Object.entries(fonds).filter(([, f]) => contraste(C[t], f as string) < 4.5).map(([f, v]) => `${t} sur ${f} : ${contraste(C[t], v as string).toFixed(2)}`));
    expect(faibles).toEqual([]);
  });
  it("les initiales d'une chaîne se lisent sur chacune de ses couleurs", () => {
    const encre = page.match(/\.pastille-ch \{[^}]*[^-]color: (#[0-9a-f]{6})/)![1], couleurs = [...page.match(/const COULEURS = \[([^\]]+)\]/)![1].matchAll(/#[0-9a-f]{6}/g)].map((m) => m[0]);
    expect(couleurs.length).toBeGreaterThan(5); for (const c of couleurs) expect(contraste(encre, c)).toBeGreaterThan(4.5);
  });
  it("un sujet qui ne va avec aucun style s'efface, mais la phrase qui dit pourquoi reste lisible", () => {
    expect(page).not.toMatch(/\.(sujet|pris)\.estompe(\[[^\]]*\])? \{ opacity/); expect(page).not.toMatch(/\.puces button\.estompe \{ opacity/);
  });
});

describe.skipIf(!navigateur)("3.33 : la salle de montage ouverte par le menu", () => {
  it("elle retient la vidéo qu'elle montre, avec tous ses réglages, et n'en change pas toute seule", async () => {
    const o = await ouvrir(avec([prete("v2", { publiee: new Date().toISOString() }), prete("v1"), prete("v3")]), "plateau");
    await o.p.locator('.nav-haut a[data-vue="montage"]').click(); await o.p.waitForTimeout(400);
    const adresse = () => o.p.evaluate(() => location.hash); expect(await adresse()).toBe("#montage/v1"); expect(o.salles.pop()).toBe("v1");
    for (const t of ["Le début", "La première phrase", "La musique"]) expect(await o.p.locator(`details[data-perso-partie="retouches"] h2:has-text("${t}")`).count(), t).toBe(1);
    await o.clap((e) => { e.demandes.push({ id: "m1", type: "message", video: "v1", statut: "en_cours", quand: new Date().toISOString(), compte: "c" }); }); expect(await adresse()).toBe("#montage/v1"); expect(await o.p.locator('.bobine-choix [aria-pressed="true"]').getAttribute("data-id")).toBe("v1");
    await o.clap((e) => { delete e.videos.v1; e.ordre_videos = ["v2", "v3"]; }); expect(await adresse()).toBe("#montage/v3"); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
});

describe.skipIf(!navigateur)("3.34 : « Mettre à jour » dit la vérité sur la version", () => {
  it("la dernière version n'est nommée que s'il y en a une à installer ; sans Internet, Clap ne dit pas « tu as la dernière »", async () => {
    const lire = async (maj: any) => { const e0 = base((e) => { e.version = maj.actuelle; e.maj = { notes: "", possible: true, paquet: "createur", travail: null, passage_pilote: false, ...maj }; });
      const o = await ouvrir(e0, "coulisses/aide", { reponses: { "/api/maj": () => e0.maj } }), mot = await o.p.locator(".panneau", { has: o.p.locator("h2", { hasText: /^Mettre à jour$/ }) }).innerText(); expect(o.erreurs).toEqual([]); await o.fermer(); return mot.replace(/\s+/g, " "); };
    const neuve = await lire({ actuelle: "3.31", derniere: "3.34", disponible: true }); expect(neuve).toContain("Ta version : Clap 3.31 · dernière : 3.34"); expect(neuve).toContain("Mettre à jour maintenant");
    const jour = await lire({ actuelle: "3.34", derniere: "3.34", disponible: false }); expect(jour).toContain("Tu as la dernière version."); expect(jour).not.toContain("dernière :");
    // la liste en ligne pas encore changée, ou remise à la version d'avant : jamais « Ta version : 3.34 · dernière : 3.31 »
    const avance = await lire({ actuelle: "3.34", derniere: "3.31", disponible: false }); expect(avance).not.toContain("3.31"); expect(avance).toContain("Tu as la dernière version.");
    const coupe = await lire({ actuelle: "3.34", derniere: null, disponible: false }); expect(coupe).not.toContain("Tu as la dernière version"); expect(coupe).toContain("il me faut Internet");
  }, 60000);
  it("dès « Oui, mettre à jour », la page dit que la mise à jour se prépare ; un second clic n'en lance jamais une deuxième", async () => {
    const e0 = base((e) => { e.version = "3.31"; e.maj = { notes: "", possible: true, paquet: "createur", travail: null, passage_pilote: false, actuelle: "3.31", derniere: "3.34", disponible: true }; });
    // comme le vrai serveur : occupé, puis deux secondes pour poser son travail avant de répondre
    const o = await ouvrir(e0, "coulisses/aide", { reponses: { "/api/maj": async (d: any) => { if (!d) return e0.maj; if (!d.forcer) return { erreur: " ", occupe: "Clap travaille sur tes vidéos en ce moment.", forcable: true }; await new Promise((k) => setTimeout(k, 1200)); e0.maj.travail = { statut: "en_cours", message: "Téléchargement… 10 %", depuis: new Date().toISOString() }; return e0.maj; } } });
    await o.p.route("**/api/maj", async (r: any) => { if (r.request().method() === "POST" && !r.request().postDataJSON()?.forcer) { o.envois.push(["/api/maj", { forcer: false }]); return r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ occupe: "Clap travaille sur tes vidéos en ce moment.", forcable: true }) }); } return r.fallback(); });
    const b = o.p.locator('.panneau [data-a="majLancer"]'); await o.p.locator('[data-a="majFenetreLancer"]').click(); await o.p.getByRole("button", { name: "Oui, mettre à jour" }).click(); await o.p.waitForTimeout(150);
    expect(await b.count()).toBe(0); expect(await o.p.locator("main").innerText()).toContain("Je prépare la mise à jour…");
    await o.p.evaluate("A.majLancer()"); await o.p.evaluate("charger()"); await o.p.evaluate("A.majLancer()");   // la page s'est relue entre-temps, le bouton est revenu, et il clique encore
    await o.p.waitForFunction(() => /Téléchargement… 10\s%/.test(document.body.innerText), null, { timeout: 5000 });
    expect(o.envois.filter(([u]) => u === "/api/maj").map(([, d]) => d?.forcer)).toEqual([false, true]); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
});
