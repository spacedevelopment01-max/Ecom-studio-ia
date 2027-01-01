import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { avec, ecrite, montee, TEXTE } from "./clap-page";
import { navigateur } from "./clap-navigateur";

// Clap 3.35 : « La fenêtre de choix de voix est bloqué en sticky bar quand on défile elle reste » (1er janvier 2027). Sur un petit ordinateur, le
// panneau « Gratuit · Avec Modal · Sur mon ordinateur » restait collé en bas et cachait la liste des voix. La vraie page, dans un vrai navigateur.
const APP = process.env.CLAP_APP || path.join(process.cwd(), "fabrique-videos/kit/app"), PHOTO = process.env.CLAP_PHOTO;
let nav: any = null;
beforeAll(async () => { if (navigateur) nav = await navigateur.chromium.launch({ executablePath: navigateur.f }); }, 60000);
afterAll(async () => { await nav?.close(); });

async function ouvrir(etat: any, hash: string, viewport: { width: number; height: number }) {
  const c = await nav.newContext({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 }), p = await c.newPage();
  await p.addInitScript(() => { for (const n of [1, 2, 3, 4, 5, 6, 7]) localStorage.setItem("clap-guide-vu-" + n, "1"); localStorage.setItem("clap-guide-ouvert", "1"); localStorage.setItem("clap-pilote-invite-c", "jamais"); });
  await p.route("**/*", async (r: any) => {
    const u = new URL(r.request().url()), f = path.join(APP, u.pathname === "/" ? "page.html" : u.pathname.slice(1));
    if (u.pathname === "/api/etat") return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ...etat, salle: u.searchParams.get("video") }) });
    if (u.pathname.startsWith("/api/")) return r.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    if (/\.(js|html)$/.test(f) && fs.existsSync(f)) return r.fulfill({ contentType: f.endsWith("js") ? "text/javascript" : "text/html; charset=utf-8", body: fs.readFileSync(f) });
    return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  await p.goto("http://clap.test/#" + hash); await p.waitForFunction("!!E", null, { timeout: 15000 }); await p.waitForTimeout(200); return { p, fermer: () => c.close() };
}
const NOMS = ["La prof bienveillante", "Le prof sympa", "La voyageuse", "Le timide drôle", "L’enquêtrice", "L’animatrice pétillante", "La confidente", "Le voyageur", "La copine qui raconte"];
const voix = (e: any) => { e.voix_possibles = NOMS.map((nom, i) => ({ id: "q-" + i, nom, gratuite: true, clap: true, extrait: i + ".mp3" })); };
const texte = Array.from({ length: 9 }, (_, i) => ({ phrase: TEXTE[i % 2].phrase, image: TEXTE[i % 2].image }));
const SALLES: [string, any, string][] = [["la voix gratuite", ecrite("v1", { texte, prix_voix: 0 }), '[data-a="payer"]'], ["la voix payée", ecrite("v1", { texte, prix_voix: 0.3 }), '[data-a="payer"]'], ["la publication", montee("v1", { texte, controle: { valide: true, statut: "ok" } }), '[data-a="publier"]']];

describe.skipIf(!navigateur)("3.35 : dans la salle de montage, aucun panneau ne suit l'écran", () => {
  for (const [ecran, viewport] of [["petit ordinateur", { width: 1093, height: 560 }], ["grand ordinateur", { width: 1440, height: 900 }], ["téléphone", { width: 390, height: 780 }]] as const)
    for (const [nom, v, bouton] of SALLES) it(`${nom}, ${ecran} : le panneau défile avec la page et ne cache rien`, async () => {
      const o = await ouvrir(avec([v], [], voix), "montage/v1", viewport);
      if (PHOTO && nom === "la voix gratuite") { await o.p.evaluate(() => { const x = [...document.querySelectorAll("h2")].find((h) => /La voix de cette vidéo/.test(h.textContent!)); x && scrollTo(0, x.getBoundingClientRect().top + scrollY - 120); }); await o.p.waitForTimeout(150); await o.p.screenshot({ path: `${PHOTO}-${viewport.width}.png` }); }
      const r = await o.p.evaluate(async () => {
        const D = document.querySelector<HTMLElement>(".decision.colle")!, haut = document.documentElement.scrollHeight, places = new Set<number>(), caches: string[] = [];
        for (let y = 0; y <= haut; y += 120) { scrollTo(0, y); places.add(Math.round(D.getBoundingClientRect().top + scrollY)); }
        for (const e of document.querySelectorAll<HTMLElement>("#contenu select, #contenu button, #contenu textarea")) {   // tout ce qui se clique, amené dans l'écran, se clique vraiment
          const b0 = e.getBoundingClientRect(); if (!b0.width || e.closest(".decision") || e.closest("details:not([open])")) continue;
          e.scrollIntoView({ block: "nearest" }); const b = e.getBoundingClientRect(), d = D.getBoundingClientRect();
          if (b.bottom > d.top + 2 && b.top < d.bottom - 2 && b.right > d.left && b.left < d.right) caches.push(e.textContent!.trim().slice(0, 40));
        }
        D.scrollIntoView({ block: "end" }); return { places: [...places], caches, large: document.documentElement.scrollWidth <= innerWidth + 1, moniteur: getComputedStyle(document.querySelector(".moniteur")!).position };
      });
      expect(r.places).toHaveLength(1); expect(r.caches).toEqual([]); expect(r.large).toBe(true);
      expect(r.moniteur).toBe(ecran === "grand ordinateur" ? "sticky" : "static");   // la vidéo ne suit que si elle tient entière avec ses étapes
      expect(await o.p.locator(`.decision.colle ${bouton}`).count()).toBeGreaterThan(0); await o.fermer();
    }, 40000);
});
