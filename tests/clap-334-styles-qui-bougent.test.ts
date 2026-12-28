import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { base } from "./clap-page";
import { navigateur } from "./clap-navigateur";

// Clap 3.34 : le choix des styles montre les nouvelles vidéos. Chaque carte a son image et une petite boucle muette, qui ne joue que sur la
// carte visée. Trouvé en relisant : la page ne se redessine pas tant qu'une vidéo joue ; une boucle ne doit jamais retenir Clap.
const APP = path.join(process.cwd(), "fabrique-videos/kit/app"), STYLES = path.join(APP, "images/styles");
const TYPES: Record<string, string> = { ".js": "text/javascript", ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".mp4": "video/mp4" };
let nav: any = null;
beforeAll(async () => { if (navigateur) nav = await navigateur.chromium.launch({ executablePath: navigateur.f }); }, 60000);
afterAll(async () => { await nav?.close(); });

async function ouvrir({ tel = false, calme = false, sans = "" } = {}) {
  const etat: any = base((e: any) => { e.styles = ["quiz"]; });
  const c = await nav.newContext({ ...(tel ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 } }), reducedMotion: calme ? "reduce" : "no-preference" }), p = await c.newPage();
  const lus: string[] = [], erreurs: string[] = [];
  p.on("pageerror", (x: Error) => erreurs.push(String(x)));
  await p.addInitScript(() => { for (const n of [1, 2, 3, 4, 5, 6, 7]) localStorage.setItem("clap-guide-vu-" + n, "1"); localStorage.setItem("clap-guide-ouvert", "1"); localStorage.setItem("clap-pilote-invite-c", "jamais"); });
  await p.route("**/*", async (r: any) => {
    const u = new URL(r.request().url()), f = path.join(APP, u.pathname === "/" ? "page.html" : u.pathname.slice(1));
    if (u.pathname === "/api/etat") return r.fulfill({ contentType: "application/json", body: JSON.stringify(etat) });
    if (u.pathname.startsWith("/api/")) return r.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    if (f.endsWith(".mp4")) lus.push(path.basename(f, ".mp4"));
    if (sans && f.endsWith(sans)) return r.fulfill({ status: 404, body: "" });
    if (fs.existsSync(f) && TYPES[path.extname(f)]) return r.fulfill({ contentType: TYPES[path.extname(f)], body: fs.readFileSync(f) });
    return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  await p.goto("http://clap.test/#coulisses/videos"); await p.waitForFunction("!!E", null, { timeout: 15000 }); await p.locator(".theme").first().waitFor();
  const carte = (id: string) => p.locator(`.theme[data-v="${id}"]`);
  /** les styles qui bougent en ce moment (la boucle avance, et on la voit) */
  const bougent = () => p.evaluate(() => [...document.querySelectorAll<HTMLVideoElement>(".theme .boucle.joue")].filter((v) => !v.paused && v.muted && v.loop).map((v) => (v.closest(".theme") as HTMLElement).dataset.v));
  const attendre = (id: string) => p.waitForFunction((x: string) => { const v = document.querySelector<HTMLVideoElement>(`.theme[data-v="${x}"] .boucle.joue`); return !!v && v.currentTime > 0.1; }, id, { timeout: 8000 });
  return { p, etat, lus, erreurs, carte, bougent, attendre, fermer: () => c.close() };
}

describe("3.34 : l'image et la boucle de chaque style", () => {
  const plateau = fs.readFileSync(path.join(APP, "choix.js"), "utf8"), ids = [...new Set([...plateau.matchAll(/\['([a-z_]+)', '[^']+', '[^']+', '[^']+'/g)].map((m) => m[1]))].filter((x) => fs.existsSync(path.join(STYLES, x + ".jpg")));
  it("les 37 styles ont les deux, du même format, légères", () => {
    expect(ids.length).toBe(37); let total = 0;
    for (const id of ids) {
      const f = path.join(STYLES, id + ".mp4"); expect(fs.existsSync(f), id).toBe(true); const n = fs.statSync(f).size; total += n; expect(n, id).toBeLessThan(125000); expect(n, id).toBeGreaterThan(15000);
      const b = fs.readFileSync(f); expect(b.indexOf("moov"), id).toBeLessThan(b.indexOf("mdat")); expect(b.includes(Buffer.from("avc1")), id).toBe(true); expect(b.includes(Buffer.from("mp4a")), id).toBe(false);   // joue sans tout télécharger, lisible partout, jamais de son
    }
    expect(total).toBeLessThan(4e6);
  });
  it("elles sont enregistrées dans le dépôt et partent dans la mise à jour", () => {
    let ignore = ""; try { ignore = execFileSync("git", ["check-ignore", "-v", path.join(STYLES, "quiz.mp4")], { encoding: "utf8" }); } catch { /* rien ne l'écarte */ }
    expect(ignore === "" || /:!/.test(ignore)).toBe(true);
    const e = fs.readFileSync(path.join(APP, "../emballer.sh"), "utf8"), exclure = e.slice(e.indexOf("EXCLURE = ["), e.indexOf("]", e.indexOf("EXCLURE = [")));
    expect(exclure).not.toMatch(/'app\/images|'\*\.mp4'|'app\/\*/);
  });
});

describe.skipIf(!navigateur)("3.34 : la carte bouge quand on la vise", () => {
  it("à la souris : une seule carte à la fois, rien avant, tout s'arrête en partant", async () => {
    const o = await ouvrir(); await o.p.mouse.move(2, 2); await o.p.waitForTimeout(300); expect(o.lus).toEqual([]);
    await o.carte("quiz").hover(); await o.attendre("quiz"); expect(await o.bougent()).toEqual(["quiz"]);
    await o.carte("peur").hover(); await o.attendre("peur"); expect(await o.bougent()).toEqual(["peur"]);
    // la coche et « Choisi » restent devant la boucle
    expect(await o.p.evaluate(() => { const im = document.querySelector('.theme[data-v="quiz"] .im')!, i = [...im.children].map((x) => x.className || x.tagName); return i.indexOf("coche") > i.indexOf("IMG"); })).toBe(true);
    await o.p.mouse.move(2, 2); await o.p.waitForTimeout(100); expect(await o.p.locator(".boucle").count()).toBe(0);
    expect(new Set(o.lus)).toEqual(new Set(["quiz", "peur"])); expect(o.erreurs).toEqual([]); await o.fermer();
  }, 40000);
  it("une boucle qui joue n'empêche jamais la page de suivre Clap, et la carte visée repart après", async () => {
    const o = await ouvrir(); await o.carte("quiz").hover(); await o.attendre("quiz");
    o.etat.styles = ["quiz", "peur"]; await o.p.evaluate("(async () => { document.activeElement?.blur?.(); pauseFichier = 0; await charger(); })()");
    expect(await o.carte("peur").getAttribute("aria-pressed")).toBe("true"); await o.attendre("quiz"); expect(await o.bougent()).toEqual(["quiz"]); await o.fermer();
  }, 40000);
  it("au clavier : la carte sélectionnée bouge", async () => {
    const o = await ouvrir(); await o.p.mouse.move(2, 2); await o.p.keyboard.press("Tab"); await o.carte("quiz").focus(); await o.attendre("quiz"); expect(await o.bougent()).toEqual(["quiz"]); await o.fermer();
  }, 40000);
  it("au doigt : la rangée au milieu de l'écran, trois cartes au plus", async () => {
    const o = await ouvrir({ tel: true }); await o.carte("quiz").evaluate((x: Element) => x.scrollIntoView({ block: "center" })); await o.attendre("quiz");
    const L = await o.bougent(); expect(L).toContain("quiz"); expect(L.length).toBeLessThanOrEqual(3); await o.fermer();
  }, 40000);
  it("un appareil qui demande moins de mouvement : l'image seule ; une boucle absente : l'image reste", async () => {
    const a = await ouvrir({ calme: true }); await a.carte("quiz").hover(); await a.p.waitForTimeout(400); expect(a.lus).toEqual([]); expect(await a.p.locator(".boucle").count()).toBe(0); await a.fermer();
    const b = await ouvrir({ sans: "quiz.mp4" }); await b.carte("quiz").hover(); await b.p.waitForTimeout(600); expect(b.lus).toContain("quiz"); expect(await b.p.locator(".boucle").count()).toBe(0);
    expect(await b.p.evaluate(() => document.querySelector<HTMLImageElement>('.theme[data-v="quiz"] img')!.naturalWidth)).toBe(240); expect(b.erreurs).toEqual([]); await b.fermer();
  }, 40000);
});
