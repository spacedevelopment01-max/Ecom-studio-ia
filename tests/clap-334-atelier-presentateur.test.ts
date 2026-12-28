import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avec, montee } from "./clap-page";
import { navigateur } from "./clap-navigateur";

// 3.34 : dans l'atelier, le client voit son présentateur comme dans ses vidéos (en pâte, en papier, en vinyle), pas un dessin plat. La vraie page, dans un vrai
// navigateur, avec les deux fichiers que le vrai serveur lui donne (/personnage.js et /argile.js).
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), APP = path.join(KIT, "app"), SERVEUR = fs.readFileSync(path.join(APP, "serveur.mjs"), "utf8");
const bout = SERVEUR.slice(SERVEUR.indexOf("const DOSSIER_PERSO ="), SERVEUR.indexOf("function ecrirePersonnage("));
const S = new Function("fs", "path", "RACINE", bout + "\nreturn {dessinPersonnagePage, sculpteurPage, configPerso};")(fs, path, KIT) as { dessinPersonnagePage: () => string; sculpteurPage: () => string; configPerso: (x: unknown) => Record<string, string> };
let nav: any = null;
beforeAll(async () => { if (navigateur) nav = await navigateur.chromium.launch({ executablePath: navigateur.f, args: ["--no-sandbox"] }); }, 60000);
afterAll(async () => { await nav?.close(); });

async function ouvrir({ tel = false, sculpteur = true, vieux = false, calme = false, perso = null as any, propositions = [] as any[], styles = ["presentateur"], matiere = "pate" } = {}) {
  const etat: any = avec([montee("a")], [], (e) => { e.styles = styles; e.matiere = matiere; e.personnage = perso; e.personnage_propositions = propositions; });
  const c = await nav.newContext({ ...(tel ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 } }), reducedMotion: calme ? "reduce" : "no-preference" }), p = await c.newPage(), envois: any[] = [], erreurs: string[] = [], demandes: string[] = [];
  p.on("pageerror", (x: Error) => erreurs.push(String(x)));
  await p.addInitScript(() => { for (const n of [1, 2, 3, 4, 5, 6, 7]) localStorage.setItem("clap-guide-vu-" + n, "1"); localStorage.setItem("clap-guide-ouvert", "1"); localStorage.setItem("clap-pilote-invite-c", "jamais"); });
  if (vieux) await p.addInitScript(() => { delete (CanvasRenderingContext2D.prototype as any).filter; });
  await p.route("**/*", async (r: any) => {
    const u = new URL(r.request().url()); demandes.push(u.pathname);
    if (u.pathname === "/api/etat") return r.fulfill({ contentType: "application/json", body: JSON.stringify(etat) });
    if (u.pathname.startsWith("/api/")) { if (r.request().method() === "POST") envois.push([u.pathname, r.request().postDataJSON()]); return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true }) }); }
    if (u.pathname === "/personnage.js") return r.fulfill({ contentType: "text/javascript", body: S.dessinPersonnagePage() });
    if (u.pathname === "/argile.js") return sculpteur ? r.fulfill({ contentType: "text/javascript", body: S.sculpteurPage() }) : r.fulfill({ status: 500, body: "" });
    const f = path.join(APP, u.pathname === "/" ? "page.html" : u.pathname.slice(1));
    return /\.(js|html|jpg)$/.test(f) && fs.existsSync(f) ? r.fulfill({ contentType: f.endsWith("js") ? "text/javascript" : f.endsWith("jpg") ? "image/jpeg" : "text/html; charset=utf-8", body: fs.readFileSync(f) }) : r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  await p.goto("http://clap.test/#coulisses/videos"); await p.waitForFunction("!!E", null, { timeout: 15000 }); if (styles.includes("presentateur")) await p.waitForSelector("#perso_apercu svg", { state: "attached" }); await p.waitForTimeout(500);
  return { p, envois, erreurs, demandes, fermer: () => c.close() };
}
/** ce que montre l'aperçu : la toile (le relief) ou le dessin à plat, et ses points de couleur */
const vue = (p: any, sel = "#perso_apercu .perso-dessin") => p.evaluate((q: string) => {
  const z = document.querySelector(q)!, c = z.querySelector("canvas")!, s = z.querySelector("svg")!, d = c.width ? c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data : new Uint8ClampedArray(0); let plein = 0; const C = new Set<number>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { plein++; if (i % 52 === 0) C.add(((d[i] >> 3) << 10) + ((d[i + 1] >> 3) << 5) + (d[i + 2] >> 3)); }
  return { relief: getComputedStyle(c).display !== "none" && getComputedStyle(s).opacity === "0", plein: plein / Math.max(1, d.length / 4), couleurs: C.size, svg: s.outerHTML.length, matiere: (z as HTMLElement).dataset.matiere, l: c.width, h: c.height };
}, sel);

describe.skipIf(!navigateur)("3.34 : l'atelier du présentateur, dans la vraie page", () => {
  it("l'aperçu a le relief des vidéos, il bouge, et chaque matière se voit tout de suite ; elle part avec le personnage gardé", async () => {
    const o = await ouvrir(); const a = await vue(o.p); expect(a).toMatchObject({ relief: true, matiere: "pate" }); expect(a.plein).toBeGreaterThan(0.2); expect(a.couleurs, "du volume, pas des aplats").toBeGreaterThan(120);
    const image = () => o.p.evaluate(() => (document.querySelector("#perso_apercu canvas") as HTMLCanvasElement).toDataURL().length); const vues = new Set<number>(); for (let i = 0; i < 8; i++) { vues.add(await image()); await o.p.waitForTimeout(140); } expect(vues.size, "il parle et il bouge").toBeGreaterThan(2);
    const boutons = await o.p.$$eval('button[data-a="persoRegler"][data-k="matiere"]', (L: any[]) => L.map((b) => b.textContent)); expect(boutons).toEqual(["Pâte à modeler", "Papier", "Vinyle", "Dessin 2D"]);
    for (const m of ["papier", "vinyle"]) { await o.p.click(`button[data-a="persoRegler"][data-k="matiere"][data-v="${m}"]`); await o.p.waitForTimeout(250); expect(await vue(o.p)).toMatchObject({ relief: true, matiere: m }); expect(await o.p.getAttribute(`button[data-k="matiere"][data-v="${m}"]`, "aria-pressed")).toBe("true"); }
    await o.p.click('button[data-a="persoGarder"]'); await o.p.waitForTimeout(150); const e = o.envois.find((x) => x[0] === "/api/personnage")!; expect(e[1].config.matiere).toBe("vinyle"); expect(S.configPerso(e[1].config).matiere, "le serveur la garde").toBe("vinyle"); expect(S.configPerso({ matiere: "or massif" }).matiere).toBeUndefined();
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 60000);

  it("les trois propositions de Clap ont chacune leur relief et leur matière, sur l'ordinateur comme sur le téléphone", async () => {
    const propositions = [{ nom: "Lou", description: "Une renarde", config: { espece: "renard", matiere: "papier" } }, { nom: "Zed", description: "Un robot", config: { espece: "robot", matiere: "vinyle" } }, { nom: "Ana", description: "Une cheffe", config: { silhouette: "femme", chapeau: "toque", matiere: "pate" } }];
    for (const tel of [false, true]) {
      const o = await ouvrir({ tel, propositions }); for (let i = 0; i < 3; i++) { const v = await vue(o.p, `.perso-propositions button:nth-child(${i + 1}) .perso-dessin`); expect(v, `${tel} ${i}`).toMatchObject({ relief: true, matiere: propositions[i].config.matiere }); expect(v.plein).toBeGreaterThan(0.15); expect(Math.abs(v.l / v.h - 680 / 1100), "jamais étiré").toBeLessThan(0.02); }
      expect(o.erreurs).toEqual([]); await o.fermer();
    }
  }, 60000);

  it("sans le sculpteur, ou sur un navigateur trop ancien pour lui, l'aperçu reste le dessin à plat : jamais un cadre vide", async () => {
    for (const cas of [{ sculpteur: false }, { vieux: true }]) { const o = await ouvrir(cas); const v = await vue(o.p); expect(v.relief).toBe(false); expect(v.svg).toBeGreaterThan(3000); expect(await o.p.evaluate(() => getComputedStyle(document.querySelector("#perso_apercu svg")!).opacity)).toBe("1"); expect(o.erreurs).toEqual([]); await o.fermer(); }
    const o = await ouvrir({ calme: true }); const v = await vue(o.p); expect(v.relief, "sans animation, le relief est là quand même").toBe(true); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 60000);

  it("le client choisit la matière de ses dessins sur des images, pour une chaîne qui a des dessins animés ; son présentateur la prend au départ, puis garde la sienne", async () => {
    const o = await ouvrir({ styles: ["presentateur", "dessin"], matiere: "vinyle" }), L = await o.p.$$eval(".matieres button", (B: any[]) => B.map((b) => [b.dataset.v, b.textContent, b.getAttribute("aria-pressed"), b.querySelector("img").getAttribute("src"), Math.round(b.getBoundingClientRect().width)]));
    expect(L.map((x: any) => x[1])).toEqual(["Pâte à modeler", "Papier", "Vinyle", "Dessin 2D"]); expect(L.filter((x: any) => x[2] === "true").map((x: any) => x[0])).toEqual(["vinyle"]); expect(L.map((x: any) => x[0])).toEqual(JSON.parse(fs.readFileSync(path.join(KIT, "moteur/src/personnage/options.json"), "utf8")).matiere.map((x: any) => x[0]));
    for (const x of L as any[]) { const t = fs.statSync(path.join(APP, x[3])).size; expect(t).toBeGreaterThan(8000); expect(t).toBeLessThan(40000); expect(x[4]).toBeGreaterThan(90); }
    expect(await vue(o.p), "sans présentateur gardé, il est de la même matière que les dessins").toMatchObject({ relief: true, matiere: "vinyle" });
    await o.p.click('.matieres button[data-v="papier"]'); await o.p.waitForTimeout(150); expect(o.envois.find((x) => x[0] === "/api/preference")![1]).toMatchObject({ cle: "matiere", valeur: "papier" }); expect(o.erreurs).toEqual([]); await o.fermer();
    const garde = await ouvrir({ styles: ["presentateur"], matiere: "vinyle", perso: { nom: "Zoé", config: { espece: "chat", matiere: "papier" } } }); expect(await garde.p.$$(".matieres button"), "aucun dessin animé dans cette chaîne : pas de choix inutile").toHaveLength(0); expect(await vue(garde.p)).toMatchObject({ matiere: "papier" }); expect(await garde.p.textContent('[data-a="persoGarder"]')).toContain("il est gardé"); await garde.fermer();
    const tel = await ouvrir({ tel: true, styles: ["presentateur", "dessin"] }); const cadre = await tel.p.$$eval(".matieres button", (B: any[]) => ({ rangs: new Set(B.map((b) => Math.round(b.getBoundingClientRect().top))).size, droite: Math.max(...B.map((b) => b.getBoundingClientRect().right)), w: innerWidth })); expect(cadre.rangs, "deux par deux sur un téléphone").toBe(2); expect(cadre.droite).toBeLessThanOrEqual(cadre.w); await tel.fermer();
  }, 60000);

  // 28 décembre 2026 : « On doit aussi laisser le choix au client si il souhaite du 2D »
  it("la 2D : proposée aux chaînes de jeux et d'infos aussi, jamais à une chaîne qu'elle ne changerait pas ; choisie, elle dit ce qui ne change pas, et le présentateur passe en 2D avec elle", async () => {
    const cartes = async (styles: string[], matiere = "pate") => { const o = await ouvrir({ styles, matiere }); const L = await o.p.$$eval(".matieres button", (B: any[]) => B.map((b) => [b.dataset.v, b.textContent, b.getAttribute("aria-pressed"), b.querySelector("img").complete && b.querySelector("img").naturalWidth > 0])), t = await o.p.evaluate(() => document.querySelector(".matieres + p.note")?.textContent || ""); return { o, L, t }; };
    const jeux = await cartes(["quiz"]); expect(jeux.L).toEqual([["pate", "En 3D", "true", true], ["plat", "Dessin 2D", "false", true]]); expect(jeux.t).not.toContain("gardent leurs images");
    await jeux.o.p.click('.matieres button[data-v="plat"]'); await jeux.o.p.waitForTimeout(150); expect(jeux.o.envois.find((x) => x[0] === "/api/preference")![1]).toMatchObject({ cle: "matiere", valeur: "plat" }); await jeux.o.fermer();
    const papier = await cartes(["quiz"], "papier"); expect(papier.L.map((x: any) => x[2]), "une matière sans effet sur ses jeux : ils sont en 3D").toEqual(["true", "false"]); await papier.o.fermer();
    const rien = await cartes(["etsi", "carte", "sms"]); expect(rien.L).toEqual([]); await rien.o.fermer();
    const plat = await cartes(["dessin", "presentateur"], "plat"); expect(plat.L.map((x: any) => [x[0], x[2]])).toEqual([["pate", "false"], ["papier", "false"], ["vinyle", "false"], ["plat", "true"]]); expect(plat.t).toContain("gardent leurs images");
    expect(await vue(plat.o.p)).toMatchObject({ relief: true, matiere: "plat" }); expect(await plat.o.p.$$('button[data-a="persoRegler"][data-k="matiere"]'), "sa matière suit celle de la chaîne").toHaveLength(0); await plat.o.fermer();
    const garde = await ouvrir({ styles: ["dessin", "presentateur"], matiere: "plat", perso: { nom: "Zoé", config: { espece: "chat", matiere: "vinyle" } } }); const v = await vue(garde.p); expect(v, "même un présentateur gardé en vinyle").toMatchObject({ matiere: "plat" });
    const relief = await ouvrir({ styles: ["dessin", "presentateur"], matiere: "vinyle", perso: { nom: "Zoé", config: { espece: "chat", matiere: "vinyle" } } }), w = await vue(relief.p); expect(w.matiere).toBe("vinyle"); expect(v.couleurs, "des aplats, pas du volume").toBeLessThan(w.couleurs * 0.7); expect(garde.erreurs.concat(relief.erreurs)).toEqual([]); await garde.fermer(); await relief.fermer();
  }, 90000);

  it("une partie de l'atelier ouverte ou fermée par le client le reste quand il clique un réglage", async () => {
    const o = await ouvrir(), ouvertes = () => o.p.$$eval("details[data-perso-partie]", (L: any[]) => L.filter((d) => d.open).map((d) => d.dataset.persoPartie));
    expect(await ouvertes()).toEqual(["Qui", "Sa matière", "Les cheveux"]);
    await o.p.click('details[data-perso-partie="La tenue"] summary'); await o.p.click('details[data-perso-partie="Les cheveux"] summary'); await o.p.waitForTimeout(80);
    await o.p.click('button[data-k="matiere"][data-v="papier"]'); await o.p.waitForTimeout(150); expect(await ouvertes()).toEqual(["Qui", "Sa matière", "La tenue"]);
    await o.p.click('button[data-k="tenue"]:not([aria-pressed="true"])'); await o.p.waitForTimeout(150); expect(await ouvertes()).toEqual(["Qui", "Sa matière", "La tenue"]); expect(await vue(o.p)).toMatchObject({ relief: true, matiere: "papier" });
    expect(o.erreurs).toEqual([]); await o.fermer();
  }, 60000);

  it("le sculpteur n'est demandé que quand l'atelier s'ouvre", async () => {
    const o = await ouvrir(); expect(o.demandes.filter((x) => x === "/argile.js").length).toBe(1); await o.fermer();
    const c = await nav.newContext(), p = await c.newPage(), D: string[] = []; await p.route("**/*", async (r: any) => { const u = new URL(r.request().url()); D.push(u.pathname); if (u.pathname === "/api/etat") return r.fulfill({ contentType: "application/json", body: JSON.stringify(avec([montee("a")])) }); const f = path.join(APP, u.pathname === "/" ? "page.html" : u.pathname.slice(1)); return u.pathname === "/personnage.js" ? r.fulfill({ contentType: "text/javascript", body: S.dessinPersonnagePage() }) : /\.(js|html)$/.test(f) && fs.existsSync(f) ? r.fulfill({ contentType: f.endsWith("js") ? "text/javascript" : "text/html; charset=utf-8", body: fs.readFileSync(f) }) : r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
    await p.goto("http://clap.test/#plateau"); await p.waitForFunction("!!E"); await p.waitForTimeout(300); expect(D).not.toContain("/argile.js"); await c.close();
  }, 60000);
});
