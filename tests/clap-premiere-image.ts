import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// Refonte (3.33) : les exemples que Clap recopie pour monter ses vidéos, joués en entier dans un vrai navigateur. Trouvé en les
// regardant tous : des premières images presque vides (un duel sans son « VS », une carte sans rien dessus), alors qu'une vue se
// compte à la première image ; et des textes posés là où TikTok met ses onglets, ses boutons et sa légende (le prénom d'une
// conversation, la fin de chaque message envoyé, le « kg » d'un duel). Désormais Clap le voit lui-même à chaque brouillon.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-img0-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");
/** les styles en 3D et ceux qui lisent un calcul se regardent ailleurs (vrais rendus, tests/clap-333-calcules) */
const STYLES = fs.readdirSync(path.join(KIT, "exemples/styles")).map((f) => f.replace(/\.tsx$/, "")).filter((s) => !["decoupe", "pixels", "course", "echappe", "descente", "illusion"].includes(s));

/** le lieu vu du ciel de l'exemple « décryptage », en petit (la vraie fiche est faite par outils/lieu.py, voir tests/clap-334-decryptage) */
const LIEU = Buffer.from(JSON.stringify({ cote: 2048, loin: 4, metre: 3, rayon: 430, batiments: [{ h: 20, p: [[724, 724], [1324, 724], [1324, 1324], [724, 1324]], t: [[[874, 874], [1174, 874], [1174, 1174], [874, 1174]]] }] }));
/** les endroits de l'exemple « Et si c'était chez toi ? » (la vraie fiche est faite par outils/poser.py, voir tests/clap-334-cheztoi) */
const CHEZ = Buffer.from(JSON.stringify({ zone: { nom: "Centrale nucléaire de Tchernobyl", lat: 51.3892, lon: 30.0993, rayon: 30, agrandie: 39 }, ville: { nom: "Paris", lat: 48.853, lon: 2.3499 }, lieux: { Versailles: { lat: 48.8014, lon: 2.1301, km: 17.1, ou: "ville", dedans: true }, "Aéroport d'Orly": { lat: 48.7262, lon: 2.3652, km: 14.1, ou: "ville", dedans: true }, "Aéroport de Paris-Charles-de-Gaulle": { lat: 49.0097, lon: 2.5479, km: 22.6, ou: "ville", dedans: true }, "Disneyland Paris": { lat: 48.8722, lon: 2.7758, km: 31.2, ou: "ville", dedans: false } } }));
/** les contrôles, en deux moitiés (deux fichiers de test) : elles tournent en même temps, et les contrôles de Clap finissent plus tôt */
export const premiereImage = (moitie: 0 | 1) => {
describe.skipIf(!navigateur)("3.33 : les exemples de styles, dans un vrai navigateur", () => {
  let o: any, haute = false; const fautes: string[] = [];
  beforeAll(async () => {
    const photo = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#4a6fa5" } }).jpeg().toBuffer(), P = [await photo(960, 640), await photo(540, 960)];
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Conversation} from './formats/sms'; import {GravureDossier} from './formats/dossier';
      ${STYLES.map((s, i) => `import {PLANS as P${i}} from ${JSON.stringify(path.join(KIT, "exemples/styles", s))};`).join("\n")}
      const TOUS = {${STYLES.map((s, i) => `${s}: P${i}`).join(", ")},
        conversation: [[0, 9, () => <Conversation contact="Maman" messages={[{de: 'moi', texte: 'Maman, j’ai un truc à te dire', t: 0.2}, {de: 'lui', texte: 'Quoi ??', t: 1}, {de: 'moi', texte: 'J’ai mangé le gâteau du mariage de Julie', t: 2}]} />]],
        gravure: [[0, 9, () => <GravureDossier t={3} a={0} b={9} image="haute" y={430} l={860} legende="Une gravure tout en hauteur" />]]}; let r = null, quoi = '';
      window.plans = (s) => TOUS[s].map(([a, b]) => [a, b]);
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
      window.voir = async (s, t) => {
        const Q = TOUS[s], n = Q.findLastIndex(([a, b]) => t >= a - 1e-6 && t < b), [a, , X] = Q[n]; window.__f = Math.round(t * 30);
        if (quoi !== s) { document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); quoi = s; }
        const avant = window.__attend();   // ce qu'un style précédent, retiré trop tôt, attendait encore
        flushSync(() => r.render(<Sequence key={n + '-' + t} from={Math.round(a * 30)}><X /></Sequence>));
        await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
        if (/dossier|gravure|decryptage|chaquepays|cheztoi/.test(s)) for (let i = 0; i < 900 && window.__attend() > avant; i++) await new Promise((z) => setTimeout(z, 6));   // les papiers, les photos et la Terre se peignent quand leurs images sont là
        return regarder(document.querySelector('[data-film]'));
      };
      window.boites = (motif) => { const L = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT), g = document.createRange(), m = new RegExp(motif);
        for (let x = w.nextNode(); x; x = w.nextNode()) if (m.test(x.nodeValue)) { g.selectNodeContents(x); const q = g.getBoundingClientRect(), e = x.parentElement.getBoundingClientRect(); L.push({t: x.nodeValue, x: q.left, y: q.top, x2: q.right, y2: q.bottom, large: e.width}); } return L; };
      window.regarderNu = (html) => { document.body.innerHTML = '<div data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123">' + html + '</div>'; quoi = ''; return regarder(document.querySelector('[data-film]')); };`,
    { servir: (u) => (/^courante\/.*\.(jpe?g|png|webp)$/.test(u) ? P[haute ? 1 : 0] : /carte\/assemblee\.json$/.test(u) ? LIEU : /carte\/chez-toi\.json$/.test(u) ? CHEZ : /carte\/couches\.json$/.test(u) ? Buffer.from("{}") : null) });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); o.p.on("console", (m: any) => { if (m.type() === "error" && !/404/.test(m.text())) fautes.push(m.text().slice(0, 300)); });
    await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const voir = (s: string, t: number) => o.p.evaluate(([x, y]: any) => (window as any).voir(x, y), [s, t]) as Promise<any[]>;
  const boites = (motif: string) => o.p.evaluate((m: string) => (window as any).boites(m), motif) as Promise<any[]>;

  it.each(STYLES.filter((_, i) => i % 2 === moitie))("%s : aucun texte caché, coupé ou sous les boutons des applications, et une vraie première image", async (s) => {
    const P: [number, number][] = await o.p.evaluate((x: string) => (window as any).plans(x), s), fin = P[P.length - 1][1], V: string[] = []; let avant: any[] = [];
    for (let t = 0; t < fin; t++) { const L = await voir(s, t); for (const d of L) if (avant.some((e) => e.q === d.q && e.t === d.t)) V.push(`${t} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = L; }
    expect(V).toEqual([]); expect(fautes.splice(0)).toEqual([]);
    if (["vitrine", "fondhypnotique"].includes(s)) return;   // une vidéo du client, un motif calculé : rien à voir sans eux
    if (s === "dessinvie") {   // 3.34 : il quitte la page puis bat des ailes dès la première seconde. On le compare donc au moment où il vient de se soulever, ailes ouvertes : même dessin, même place, et déjà toute sa couleur
      const points = async (t: number) => { await voir(s, t); return sharp(await o.p.screenshot()).resize(108, 192, { fit: "fill" }).removeAlpha().raw().toBuffer() as Promise<Buffer>; }, a = await points(0), z = await points(0.5);
      let union = 0, commun = 0, peint = [0, 0];
      for (let y = 36; y < 108; y++) for (let x = 3; x < 100; x++) { const k = (y * 108 + x) * 3, [u, v] = [a, z].map((c, n) => { if (c[k] > 150 && c[k] - c[k + 2] > 100) peint[n]++; return Math.abs(c[k] - 246) + Math.abs(c[k + 1] - 232) + Math.abs(c[k + 2] - 205) > 110; }); if (u || v) union++; if (u && v) commun++; }
      expect(union, "un grand dessin").toBeGreaterThan(2200); expect(commun / union, "le même dessin, à la même place").toBeGreaterThan(0.85); expect(peint[1]).toBeGreaterThan(1200); expect(peint[0] / peint[1], "déjà peint à la première image").toBeGreaterThan(0.8);
      return;
    }
    // 3.34 : au-dessus de la vraie Terre, la caméra glisse un peu et le relief est plein de détails : on compare en plus gros (mesuré : 13 quand le pays est là dès la première image, 20 quand il manque)
    const [l, h] = /chaquepays|cheztoi/.test(s) ? [27, 48] : [108, 192], photo = async (t: number) => { await voir(s, t); return (await o.p.screenshot()) as Buffer; }, gris = (I: Buffer, x = l, y = h) => sharp(I).resize(x, y, { fit: "fill" }).greyscale().raw().toBuffer() as Promise<Buffer>;
    const A = await photo(0), Z = await photo(0.7), a = await gris(A), z = await gris(Z), fin0 = await gris(A, 108, 192);
    let bouge = 0, bords = 0; for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - z[k]) > 24) bouge += 100 / a.length; for (let k = 0; k < fin0.length; k++) if (k % 108 && Math.abs(fin0[k] - fin0[k - 1]) > 16) bords += 100 / fin0.length;
    expect(bords, "la première image montre déjà quelque chose").toBeGreaterThan(2.9); expect(bouge, "ce qu'on voit à la première image est déjà ce qu'on verra juste après").toBeLessThan(18);
  }, 240000);
  if (moitie) return;
  it("un duel : le « VS », les deux noms et ce qui va être comparé sont là dès la première image, à l'abri des onglets", async () => {
    await voir("duel", 0);
    const [vs] = await boites("^VS$"); expect(vs.large).toBeGreaterThan(130); expect(vs.large).toBeLessThan(240);
    expect(await boites("^(Lion|Tigre)$")).toHaveLength(2); expect((await boites("^(Poids|Vitesse de pointe)$")).length).toBe(2); expect((await boites("^\\?$")).length).toBeGreaterThanOrEqual(4);
    for (const x of await boites("^(LION|TIGRE)$")) expect(x.y + (x.y2 - x.y) * 0.2, "les lettres elles-mêmes").toBeGreaterThan(190);
    await voir("duel", 31); for (const x of await boites("kg|seul")) expect(x.x2).toBeLessThan(955);
  });
  it("une conversation : le prénom se lit sous les onglets, et la fin des messages envoyés avant les boutons", async () => {
    expect(await voir("conversation", 3)).toEqual([]);
    expect((await boites("^Maman$"))[0].y).toBeGreaterThan(180); const M = await boites("truc|mariage"); expect(M).toHaveLength(2);
    for (const x of M) { expect(x.x2).toBeLessThan(955); expect(x.y2).toBeLessThan(1510); }
  });
  it("un dossier : une gravure tout en hauteur ne descend jamais sur les sous-titres", async () => {
    // 3.34 : elle est peinte sur une toile, tirée sur du papier photo : on regarde où est sa couleur sur l'écran
    haute = true; await voir("gravure", 3); haute = false; const vu = await sharp(await o.p.screenshot()).removeAlpha().raw().toBuffer(), q = { y: 9999, y2: -1 };
    for (let y = 0; y < 1920; y += 2) { let n = 0; for (let x = 0; x < 1080; x += 8) { const k = (y * 1080 + x) * 3; if (vu[k + 2] > vu[k] + 35) n++; } if (n > 12) { q.y = Math.min(q.y, y); q.y2 = y; } }
    expect(q.y2 - q.y).toBeGreaterThan(600); expect(q.y2).toBeLessThan(1350); expect((await boites("tout en\\s+hauteur"))[0].y2).toBeLessThan(1400);
  });
  it("le regard : un texte sous les onglets, les boutons ou la légende est signalé ; une source, un détail de dessin ou un gros plan, non", async () => {
    const dit = (x: number, y: number, t: string, a = "", taille = 60) => o.p.evaluate(([X, Y, T, A, C]: any) => (window as any).regarderNu(`<div ${A}><div style="position:absolute;left:${X}px;top:${Y}px;font:800 ${C}px Inter,sans-serif;color:#fff;white-space:nowrap">${T}</div></div>`), [x, y, t, a, taille]).then((L: any[]) => L.map((d) => [d.q, d.cote]));
    expect(await dit(200, 110, "Sous les onglets")).toEqual([["application", "en haut"]]); expect(await dit(800, 1000, "250 kg")).toEqual([["application", "à droite"]]); expect(await dit(100, 1600, "Sous la légende")).toEqual([["application", "en bas"]]);
    expect(await dit(200, 200, "Bien placé")).toEqual([]); expect(await dit(680, 600, "Au-dessus")).toEqual([]); expect(await dit(200, 1400, "Au-dessus de la légende")).toEqual([]);
    expect(await dit(100, 1800, "Source : IGN", "", 26)).toEqual([]); expect(await dit(200, 1600, "Hallo", "data-decor")).toEqual([]); expect(await dit(-60, 1000, "AU ZOO", "data-gros-plan")).toEqual([]);
  });
});

if (!moitie) describe("3.33 : ce que Clap lit après un brouillon", () => {
  it("un texte sous l'interface des applications se dit avec sa place et le remède, s'il y reste au moins une seconde", () => {
    const r = spawnSync("python3", ["-c", `import json, sys\nsys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\nimport rendu
d = lambda t, c: {'q': 'application', 't': t, 'cote': c, 'y': 1000}
for f in range(0, 90, 15): rendu.VUS[f] = [d('180 à 260 kg', 'à droite'), d('Maman', 'en haut'), d('Le numéro 1', 'en bas')]
rendu.VUS[90] = [d('un éclair', 'à droite')]; rendu.VUS[105] = [d('un éclair', 'à droite')]
print(json.dumps(rendu.textes_a_revoir(15), ensure_ascii=False))`], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    expect(r.stderr).toBe(""); const L = JSON.parse(r.stdout); expect(L.map((x: any) => x.t).sort()).toEqual(["180 à 260 kg", "Le numéro 1", "Maman"]);
    const quoi = (t: string) => L.find((x: any) => x.t === t).quoi;
    expect(quoi("180 à 260 kg")).toMatch(/boutons des applications.*avant x = 950/); expect(quoi("Maman")).toMatch(/onglets.*sous y = 190/); expect(quoi("Le numéro 1")).toMatch(/légende.*au-dessus de y = 1510/);
  });
});
};
