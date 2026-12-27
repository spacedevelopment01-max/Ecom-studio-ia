import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, MOTEUR, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « je veux que tu apportes ses améliorations dans clap à tous les styles et thématique de vidéo ». Les gestes d'un dessin animé
// (moteur/src/gestes.tsx), l'exemple qui donne le niveau à égaler (exemples/chat.tsx) et la recette qui les enseigne : joués ici dans un
// vrai navigateur, jamais cherchés dans le code.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-gestes-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const R = createRequire(path.join(process.cwd(), "package.json")), sharp = navigateur && R("sharp");

describe.skipIf(!navigateur)("3.34 : les gestes, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  beforeAll(async () => {
    const photo = await sharp({ create: { width: 540, height: 960, channels: 3, background: "#4a6fa5" } }).jpeg().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Plan} from './scene'; import {Arrive, Choc, Eclat, Lueur, Rayons, Vitesse, TitreHaut, arc} from './gestes';
      import {PlanBh, Place, AvantApres, Duel, TuPreferes, Expression} from './formats'; import {cadreur} from './mouvement'; import {OBJETS, UNIV, UNIVERS} from './univers';
      import {PLANS as CHAT} from ${JSON.stringify(path.join(KIT, "exemples/chat"))};
      const B = ({id = 'b', y = 800, h = 100}) => <rect data-b={id} x={490} y={y} width={100} height={h} fill="#f00" />;
      const svg = (e) => <svg viewBox="0 0 1080 1920" width={1080} height={1920}>{e}</svg>;
      const X = {
        chat: () => null,
        tombe: () => { const t = window.__f / 30; return svg(<><Arrive t={t} a={0} de="tombe" x={540} y={900}><B /></Arrive><Arrive t={t} a={0} n={2} de="tombe" x={540} y={900}><B id="suivant" /></Arrive></>); },
        cotes: () => svg(['gauche', 'droite', 'haut', 'bas', 'zoom', 'pousse'].map((d) => <Arrive key={d} t={window.__f / 30} a={0} fin={2} de={d} x={540} y={900}><B id={d} /></Arrive>)),
        sansTemps: () => <PlanBh><Arrive a={0.5} de="tombe" x={540} y={900}><B /></Arrive></PlanBh>,
        titre: () => <TitreHaut texte="Sans toucher à *rien* du tout" sous="un petit mot" a={0.4} fin={2} />,
        choc: () => svg(<><g data-rien="1"><Lueur t={1} /><Rayons t={1} /><Eclat t={1} x={540} /></g><Vitesse t={1} x={540} y={900} /><Choc t={window.__f / 30} a={1} x={540} y={900} /></>),
        premier: () => <Plan debut={0} fin={2} sansSortie cam={() => ({z: 1})}>{() => <B />}</Plan>, second: () => <Plan debut={2} fin={4} sansEntree cam={() => ({z: 1})}>{() => <B />}</Plan>,
        ordinaire: () => <Plan debut={0} fin={2} cam={() => ({z: 1})}>{() => <B />}</Plan>,
        place: () => <Place rang={1} titre="Le guépard" sous="110 km/h" src="p.jpg" />, avantapres: () => <AvantApres avant={{src: 'p.jpg', etiquette: '1900'}} apres={{src: 'p.jpg', etiquette: '2026'}} />,
        loupe: () => <Expression expression="Poser un lapin" sens="Ne pas venir à un rendez-vous, sans prévenir personne" />,
      };
      let r = null;
      window.montrer = async (nom, t, pose = 0, duree) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>'; r = createRoot(document.getElementById('r')); const E = X[nom];
        flushSync(() => r.render(<Sequence from={Math.round(pose * 30)} durationInFrames={duree ? duree * 30 : undefined}><E /></Sequence>)); await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); };
      window.film = async (t) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r'));
        const [a, , E] = CHAT.findLast(([a, b]) => t >= a - 1e-6 && t < b); flushSync(() => r.render(<Sequence from={Math.round(a * 30)}><E /></Sequence>)); return regarder(document.querySelector('[data-film]')); };
      window.plans = () => CHAT.map(([a, b]) => [a, b]); window.regarder = () => regarder(document.querySelector('[data-film]'));
      window.boite = (id) => { const e = document.querySelector('[data-b="' + id + '"]'); if (!e) return null; const q = e.getBoundingClientRect(); return {x: q.left, y: q.top, x2: q.right, y2: q.bottom, l: q.width, h: q.height}; };
      window.flou = () => { let e = document.querySelector('[data-b]'); while (e && e !== document.body) { if (/blur\\((?!0)/.test(getComputedStyle(e).filter)) return true; if (getComputedStyle(e).filter.includes('url(')) return true; e = e.parentElement; } return false; };
      window.arc = arc; window.cadreur = cadreur; window.univ = () => [UNIV, UNIVERS, OBJETS]; window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { courante: { config: { style: "dessin", sujet: "oceans", univers: { signe: "trident", objets: "🐙 ⚓ requin  🐚" } } }, servir: (u) => (/p\.jpg$/.test(u) ? photo : null) });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const montrer = (nom: string, t: number, pose = 0, duree?: number) => o.p.evaluate(([a, b, c, d]: any) => (window as any).montrer(a, b, c, d), [nom, t, pose, duree]);
  const boite = (id = "b") => o.p.evaluate((x: string) => (window as any).boite(x), id) as Promise<any>;

  it("ce qui tombe accélère, s'écrase en touchant le sol, puis se pose exactement où on l'a mis ; le suivant part juste après", async () => {
    const Y: number[] = []; for (const f of [1, 3, 5, 7]) { await montrer("tombe", f / 30); Y.push((await boite()).y2); }
    expect(Y[1] - Y[0]).toBeGreaterThan(0); expect(Y[2] - Y[1]).toBeGreaterThan(Y[1] - Y[0]); expect(Y[3] - Y[2]).toBeGreaterThan(Y[2] - Y[1]); expect(Y[3]).toBeLessThan(902);
    await montrer("tombe", 9 / 30); const choc = await boite(); expect(choc.h, "écrasé").toBeLessThan(88); expect(choc.l).toBeGreaterThan(108); expect(choc.y2, "les pieds restent au sol").toBeCloseTo(900, 0);
    await montrer("tombe", 4 / 30); expect(await boite("suivant"), "0,16 s plus tard").toBeNull(); await montrer("tombe", 7 / 30); expect(await boite("suivant")).not.toBeNull();
    await montrer("tombe", 1.2); const pose = await boite(); expect(Math.abs(pose.y2 - 900)).toBeLessThan(2); expect(pose.h).toBeGreaterThan(97); expect(pose.h).toBeLessThan(103);
  });
  it("chacun arrive de son côté, dépasse un peu, se pose, puis repart par où il est venu", async () => {
    await montrer("cotes", 3 / 30); const d: any = {}; for (const x of ["gauche", "droite", "haut", "bas"]) d[x] = await boite(x);
    expect(d.gauche.x).toBeLessThan(440); expect(d.droite.x).toBeGreaterThan(540); expect(d.haut.y).toBeLessThan(750); expect(d.bas.y).toBeGreaterThan(850);
    let loin = 0; for (let f = 6; f < 20; f++) { await montrer("cotes", f / 30); loin = Math.max(loin, (await boite("gauche")).x - 490); } expect(loin, "il dépasse sa place avant de s'y poser").toBeGreaterThan(8);
    await montrer("cotes", 1.6); for (const x of ["gauche", "droite", "haut", "bas", "zoom", "pousse"]) { const b = await boite(x); expect(Math.abs((b.x + b.x2) / 2 - 540), x).toBeLessThan(14); expect(Math.abs(b.y2 - 900), x).toBeLessThan(14); }
    await montrer("cotes", 2.2); expect((await boite("gauche")).x).toBeLessThan(350); await montrer("cotes", 2.6); for (const x of ["gauche", "bas", "zoom"]) expect(await boite(x), x).toBeNull();
  });
  it("sans `t` écrit, un geste suit le temps de son plan, même quand ce plan commence à la 7e seconde", async () => {
    await montrer("sansTemps", 7.3, 7); expect(await boite()).toBeNull(); await montrer("sansTemps", 9, 7); expect(await boite()).not.toBeNull();
  });
  it("un lancer part d'ici, passe au-dessus et arrive là, le nez dans le sens du mouvement", async () => {
    const [a, m, b]: any[] = await o.p.evaluate(() => [0, 0.5, 1].map((t) => (window as any).arc(t, 0, 1, [100, 900], [700, 900], 300)));
    expect([a.x, a.y, b.x, b.y]).toEqual([100, 900, 700, 900]); expect(m.x).toBeCloseTo(400); expect(m.y).toBeCloseTo(600);
    const r: number[] = await o.p.evaluate(() => [0.2, 0.8].map((t) => (window as any).arc(t, 0, 1, [100, 900], [700, 900], 300).r)); expect(r[0]).toBeLessThan(-20); expect(r[1]).toBeGreaterThan(20);
  });
  it("le titre d'un plan dessiné : les mots entre astérisques en couleur, jamais l'astérisque, sous les onglets, et il s'en va", async () => {
    await montrer("titre", 0.2); expect(await o.p.evaluate(() => document.body.innerText.trim())).toBe("");
    await montrer("titre", 1.6); const t = await o.p.evaluate(() => {
      const w = document.createTreeWalker(document.getElementById("r")!, NodeFilter.SHOW_TEXT), L: any[] = []; for (let x: any = w.nextNode(); x; x = w.nextNode()) if (x.nodeValue.trim()) { const g = document.createRange(); g.selectNodeContents(x); L.push({ t: x.nodeValue.trim(), c: getComputedStyle(x.parentElement).fill, y: g.getBoundingClientRect().top }); } return L; });
    const mots = t.map((x: any) => x.t).join(" "); expect(mots).not.toContain("*"); expect(mots.replace(/\s+/g, " ")).toContain("Sans toucher à rien du tout"); expect(mots).toContain("un petit mot");
    const couleur = (m: string) => t.find((x: any) => x.t === m).c; expect(couleur("rien")).not.toBe(couleur("Sans")); expect(couleur("tout")).toBe(couleur("Sans")); expect(Math.min(...t.map((x: any) => x.y))).toBeGreaterThan(190);
    await montrer("titre", 2.4); expect(await o.p.evaluate(() => document.body.innerText.trim())).toBe("");
  });
  it("un raccord exact : la dernière image d'un plan `sansSortie` et la première du plan `sansEntree` montrent le sujet à la même place, net", async () => {
    await montrer("premier", 59 / 30, 0, 2); const a = await boite(), fa = await o.p.evaluate(() => (window as any).flou()); await montrer("second", 0, 0, 2); const b = await boite(), fb = await o.p.evaluate(() => (window as any).flou());
    expect(Math.abs(a.x - b.x)).toBeLessThan(3); expect(Math.abs(a.y - b.y)).toBeLessThan(3); expect(Math.abs(a.l - b.l)).toBeLessThan(3); expect([fa, fb]).toEqual([false, false]);
    await montrer("ordinaire", 59 / 30, 0, 2); const c = await boite(); expect(Math.abs(c.x - a.x) + Math.abs(c.y - a.y) + Math.abs(c.l - a.l), "sans raccord demandé, le plan sort avec élan").toBeGreaterThan(20);
  });
  it("la poussière du choc est là après le coup, jamais avant, et retombe", async () => {
    const n = async (t: number) => { await montrer("choc", t); return o.p.evaluate(() => document.querySelectorAll("ellipse").length); };
    expect(await n(0.9)).toBe(0); expect(await n(1.1)).toBe(12); expect(await n(2)).toBe(0);
  });
  it("une photo en hauteur dans un cadre plus bas garde le haut, où sont les têtes ; et le deuxième cadrage monte vers elles", async () => {
    for (const s of ["place", "avantapres"]) { await montrer(s, 1); const P: string[] = await o.p.evaluate(() => [...document.images].filter((i) => /p\.jpg$/.test(i.src)).map((i) => getComputedStyle(i).objectPosition)); expect(P.length, s).toBeGreaterThan(0); for (const p of P) expect(p, s).toBe("50% 30%"); }
    const [un, deux]: any[] = await o.p.evaluate(() => [1, 3.5].map((t) => (window as any).cadreur(t))); expect(un.y).toBeCloseTo(0); expect(deux.z).toBeGreaterThan(un.z); expect(deux.y, "l'image descend : on regarde plus haut").toBeGreaterThan(0.03);
  });
  it("la loupe qui repasse sur un texte n'est pas prise pour un dessin qui le cache", async () => {
    for (let t = 2.6; t < 6; t += 0.5) { await montrer("loupe", t); expect(await o.p.evaluate(() => (window as any).regarder()), `${t} s`).toEqual([]); }
  });
  it("le monde écrit dans config.json passe avant celui du sujet, et le reste du sujet est gardé", async () => {
    const [u, tous, objets]: any[] = await o.p.evaluate(() => (window as any).univ()); expect(u.signe).toBe("trident"); expect(u.lumiere).toBe(tous.oceans.lumiere); expect(u.passage).toBe(tous.oceans.passage); expect(objets).toEqual(["🐙", "⚓", "🐚"]);   // « requin » n'est pas un émoji de la réserve : oublié, et signalé expect(Object.keys(tous)).toHaveLength(52);
  });
  it("l'exemple à égaler (le chat) : aucun texte caché, coupé ou sous les boutons, aucun trou entre deux plans, et le sujet dès la première image", async () => {
    const P: [number, number][] = await o.p.evaluate(() => (window as any).plans()), fin = P[P.length - 1][1]; expect(P[0][0]).toBe(0); for (let i = 1; i < P.length; i++) expect(P[i][0]).toBe(P[i - 1][1]);
    let avant: any[] = []; const V: string[] = []; for (let t = 0; t < fin; t += 0.5) { const L: any[] = await o.p.evaluate((x: number) => (window as any).film(x), t); for (const d of L) if (avant.some((e) => e.q === d.q && e.t === d.t)) V.push(`${t} s : « ${d.t} » ${d.q} ${d.cote || d.par || ""}`); avant = L; }
    expect(V).toEqual([]); expect(fautes).toEqual([]);
    await o.p.evaluate(() => (window as any).film(0)); expect(await o.p.evaluate(() => document.body.innerText)).toMatch(/triche/); expect(await o.p.evaluate(() => [...document.querySelectorAll("path")].filter((x) => x.getAttribute("fill") === "url(#chat-poil)").length)).toBe(2);
  }, 60000);
});

describe("3.34 : ce que la recette enseigne existe vraiment", () => {
  const recette = lire("recettes/dessin.md"), moteur: any = (() => {
    const sortie = path.join(D, "moteur.cjs"), esbuild = R("esbuild");
    esbuild.buildSync({ stdin: { contents: "export * as gestes from './gestes'; export {SIGNES, UNIVERS, OBJETS_DU_SUJET} from './univers'; export {fichierEmo} from './relief';", resolveDir: path.join(MOTEUR, "src"), loader: "tsx" }, bundle: true, platform: "node", format: "cjs", outfile: sortie, logLevel: "silent",
      nodePaths: [path.join(MOTEUR, "node_modules")], alias: { react: path.join(MOTEUR, "node_modules/react") } });
    return createRequire(sortie)(sortie);
  })();
  it("chaque geste cité s'importe ; chaque passage et chaque signe cités sont dans le moteur (tous y sont), et les objets de l'exemple sont dans la réserve", () => {
    const g = [...recette.matchAll(/import \{([^}]+)\} from '\.\.\/gestes'/g)].flatMap((m) => m[1].split(",").map((x) => x.trim())); expect(g.length).toBeGreaterThan(8); for (const x of g) expect(moteur.gestes[x], x).toBeTruthy();
    expect(recette.match(/Signes : ([^.]+)\./)![1].split(", ").sort()).toEqual(Object.keys(moteur.SIGNES).sort());
    const passages = lire("moteur/src/univers.tsx").match(/export type PassageUnivers = ([^;]+);/)![1].match(/[a-z]+/g)!.sort(); expect(recette.match(/Passages : ([^.]+)\./)![1].split(", ").sort()).toEqual(passages);
    const ex = JSON.parse("{" + recette.match(/`("univers": \{[^`]+\})`/)![1] + "}").univers; expect(Object.keys(ex)).toEqual(["objets", "passage", "signe"]); expect(passages).toContain(ex.passage); expect(moteur.SIGNES[ex.signe]).toBeTruthy(); for (const e of ex.objets.split(" ")) expect(moteur.fichierEmo(e), e).toBeTruthy();
  });
  it("les cinquante-deux sujets ont chacun une teinte, un signe, un passage et des objets qui existent", () => {
    expect(Object.keys(moteur.UNIVERS)).toHaveLength(52);
    for (const [k, u] of Object.entries<any>(moteur.UNIVERS)) { expect(u.lumiere, k).toMatch(/^#[0-9a-f]{6}$/); expect(moteur.SIGNES[u.signe], k).toBeTruthy(); const O = moteur.OBJETS_DU_SUJET[k].split(" "); expect(O.length, k).toBeGreaterThanOrEqual(6); for (const e of O) expect(moteur.fichierEmo(e), `${k} ${e}`).toBeTruthy(); }
  });
  it("plus aucune brique de lumière dans le moteur : ni fond qui luit, ni rayons, ni reflet, ni poussière, ni décor plat", () => {
    const L = (fs.readdirSync(path.join(MOTEUR, "src"), { recursive: true }) as string[]).filter((f) => /\.(tsx?|js)$/.test(f) && !/^(courante|modules)\//.test(f)); expect(L.length).toBeGreaterThan(60);
    for (const f of L) expect(fs.readFileSync(path.join(MOTEUR, "src", f), "utf8"), f).not.toMatch(/\b(FondVivant|Reflet|HorizonSat|Pellicule|Tension)\b|halo-decor|from '[./]*decors'/);
    expect(fs.existsSync(path.join(MOTEUR, "src/decors.tsx"))).toBe(false); for (const n of ["Lueur", "Rayons", "Eclat"]) expect(moteur.gestes[n]({ t: 1 }), n).toBeNull();   // gardés vides : une vidéo déjà écrite se remonte
  });
  it("le chat est le premier exemple montré, dans la recette, la fiche du style et la liste des exemples ; et il n'est plus un sujet à refaire en dessin animé", () => {
    expect(recette).toContain("`exemples/chat.tsx`"); expect(lire("recettes/styles/dessin.md")).toContain("`exemples/chat.tsx`");
    const L = lire("exemples/LISEZMOI.md"); for (const f of fs.readdirSync(path.join(KIT, "exemples")).filter((f) => f.endsWith(".tsx"))) expect(L, f).toContain("`" + f + "`");
    const pris = (texte: string, style: string) => spawnSync("python3", ["-c", "import sys; sys.path.insert(0, 'outils'); import etat; print(etat.sujet_pris(sys.argv[1], sys.argv[2]))", texte, style], { cwd: KIT, encoding: "utf8" }).stdout.trim();
    expect(pris("Pourquoi un chat retombe toujours sur ses pattes", "dessin")).toContain("Marey"); expect(pris("Pourquoi un chat retombe toujours sur ses pattes", "motion")).toBe("None"); expect(pris("Le chat noir porte-t-il malheur ?", "dessin")).toBe("None");
  });
});

describe("3.34 : la vidéo dit au moteur son style et son sujet", () => {
  it("le style et le sujet viennent de l'état de la chaîne ; un essai sans chaîne garde un monde neutre", () => {
    const c = path.join(D, "compte"), v = path.join(c, "videos/baleine"); fs.mkdirSync(v, { recursive: true });
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ videos: { baleine: { titre: "La baleine", style: "motion", categorie: "oceans" }, libre: { categorie: "libre:3" } } })); fs.mkdirSync(path.join(c, "videos/libre"));
    const monde = (d: string) => JSON.parse(spawnSync("python3", ["-c", "import sys, json, pathlib; sys.path.insert(0, 'outils'); import identite; print(json.dumps(identite.univers_video(pathlib.Path(sys.argv[1]))))", d], { cwd: KIT, encoding: "utf8" }).stdout);
    expect(monde(v)).toMatchObject({ style: "motion", sujet: "oceans" }); expect(monde(path.join(c, "videos/libre")).style).toBe("dessin"); expect(monde(path.join(D, "ailleurs"))).toEqual({ style: "", sujet: "" });
  });
});
