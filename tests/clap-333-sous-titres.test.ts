import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { couperPhrase, grouperMots, lieAuSuivant, motsEcrits, type Mot } from "../fabrique-videos/kit/moteur/src/groupes";
import { pousse } from "../fabrique-videos/kit/moteur/src/mouvement";

// Refonte (3.33) : les sous-titres. Vu en rejouant les styles avec de vrais mots : « Il a parcouru 5 | 000 kilomètres » ou « Elle coûte
// 12 | € » (coupés au milieu d'un nombre), « exactement pareille depuis » (trop long pour une ligne), et, dans les styles qui dessinent
// les leurs, des sous-titres écrits sur le texte de la carte (« astuce ») ou sous la légende de TikTok (dessin, mini-série, présentateur).
const KIT = path.join(process.cwd(), "fabrique-videos/kit"), M = path.join(KIT, "moteur");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-st-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
/** une phrase dite à 4 mots par seconde, avec un silence d'une demi-seconde après chaque ponctuation */
const dite = (t: string): Mot[] => { let s = 0; return t.split(" ").map((w) => { const m = { w, s: +s.toFixed(2), e: +(s + 0.21).toFixed(2) }; s += /[.!?…]$/.test(w) ? 0.8 : /[,:;]$/.test(w) ? 0.45 : 0.25; return m; }); };
const coupe = (t: string, n = 3, ideal = 18) => grouperMots(motsEcrits(dite(t)), "bas", n, ideal).map((g) => g.map((m) => m.w.replace(/\u00a0/g, " ")).join(" "));

describe("3.33 : une phrase se coupe au mieux", () => {
  it("un nombre reste entier, avec son signe et ce qu'il compte", () => {
    expect(coupe("Il a parcouru 5 000 kilomètres en 3 ans et il pesait 1 893 kilos au départ de Paris.")).toEqual(["Il a parcouru", "5 000 kilomètres", "en 3 ans", "et il pesait", "1 893 kilos", "au départ de Paris."]);
    expect(coupe("Elle coûte 12 € à fabriquer et se vend 300 fois plus cher, soit 3 600 € pièce.")).toEqual(["Elle coûte 12 €", "à fabriquer et se vend", "300 fois plus cher,", "soit 3 600 € pièce."]);
    expect(coupe("Le 14 juillet 1789 à 17 h 30, tout bascule en 15 % du temps prévu.")).toEqual(["Le 14 juillet 1789", "à 17 h 30,", "tout bascule en 15 %", "du temps prévu."]);
    const S = ["En 1912, 1 500 personnes sont mortes dans 2 °C pendant 20 minutes.", "Les 3 ou 4 premières minutes, il ne se passe rien du tout.", "De 10 à 15 personnes dorment là.", "Tu fais 4 sur 4 ?", "Il gagne 1 000 000 de dollars en 1 nuit, à 2 h du matin."];
    for (const t of S) for (const n of [3, 4]) {
      const G = coupe(t, n);
      for (let k = 0; k < G.length - 1; k++) expect(/\d$/.test(G[k]) && /^(\d{3}|[a-zà-ÿ%€°])/.test(G[k + 1]) && !/^\d{4}$/.test(G[k].split(" ").pop()!), G.join(" | ")).toBe(false);
    }
  });
  it("une fourchette, un score, une heure et une date se lisent d'un coup ; une année ne s'accroche pas à la suite", () => {
    const w = (t: string) => dite(t), lie = (t: string, i: number) => { const L = w(t); return lieAuSuivant(L[i], L[i + 1], L[i + 2], L[i - 1]); };
    expect([lie("3 ou 4 ans", 0), lie("3 ou 4 ans", 1), lie("4 sur 4", 0), lie("4 sur 4", 1), lie("17 h 30", 0), lie("17 h 30", 1), lie("juillet 1789", 0)]).toEqual([true, true, true, true, true, true, true]);
    expect([lie("1789 à 17 heures", 0), lie("12, puis 13", 0), lie("en 1912 il meurt", 1), lie("Le chat dort", 0)]).toEqual([false, false, false, false]);
  });
  // vu sur une vraie vidéo de Clap : « Un gamin de cinq | ans appuie | sur l'invention »
  it("un nombre en toutes lettres reste entier lui aussi, avec ce qu'il compte", () => {
    expect(coupe("Un gamin de cinq ans appuie sur l'invention ratée de son père.")).toEqual(["Un gamin de cinq ans", "appuie sur l'invention", "ratée de son père."]);
    expect(coupe("Il a vendu deux cents mètres de rideaux en vingt-cinq jours.")).toEqual(["Il a vendu", "deux cents mètres", "de rideaux", "en vingt-cinq jours."]);
    expect(coupe("Vingt pour cent des gens la gardent toute leur vie.")).toEqual(["Vingt pour cent des gens", "la gardent", "toute leur vie."]);
    const S = ["Elle est née à plus de sept mille kilomètres d'ici.", "Il lui faut huit minutes et vingt secondes pour arriver.", "Il faut trois ou quatre minutes pour comprendre.", "Le Soleil est à cent cinquante millions de kilomètres.",
      "Il a tenu quatre-vingt-dix-neuf ans dans la même maison.", "Trente et un hommes dorment six mois sous la glace.", "Il est mort il y a neuf ans dans son lit."];
    for (const t of S) for (const [mode, n] of [["bas", 3], ["bas", 4], ["centre", 7]] as [string, number][]) {
      const G = grouperMots(dite(t), mode, n).map((g) => g.map((m) => m.w).join(" "));
      for (let k = 0; k < G.length - 1; k++) expect(/(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|trente|quarante|cinquante|cents?|mille)$/i.test(G[k]) && /^(ans|mois|minutes|secondes|kilomètres|cents?|mille|cinquante|millions|ou quatre)\b/.test(G[k + 1]), `${mode} ${n} : ${G.join(" | ")}`).toBe(false);
      expect(G.join(" ")).toBe(t);
    }
    const lie = (t: string, i: number) => { const L = dite(t); return lieAuSuivant(L[i], L[i + 1], L[i + 2], L[i - 1]); };
    expect([lie("un vélo neuf dort", 2), lie("les deux dorment", 1), lie("elle vote pour cent raisons", 2), lie("dix, vingt", 0)]).toEqual([false, false, false, false]);
  });
  it("un nom garde sa suite quand elle tient ; après un verbe, couper là se lit bien", () => {
    expect(coupe("Il est arrivé à la gare de Shibuya.")).toEqual(["Il est arrivé", "à la gare de Shibuya."]);
    const v = (t: string): Mot[] => { let s = 0; return t.split(" ").map((w) => { const d = 0.1 + w.length * 0.04, m = { w, s, e: s + d }; s += d + 0.04; return m; }); }, bas = (t: string) => grouperMots(v(t), "bas", 3).map((g) => g.map((m) => m.w).join(" "));
    expect(bas("Il a revu la mer du Titanic, seul.")).toContain("la mer du Titanic,");
    expect(coupe("Alors quel pays a le plus de fuseaux horaires ?")).toEqual(["Alors quel pays", "a le plus", "de fuseaux horaires ?"]);   // jamais une fin sur « de » quand on peut l'éviter
  });
  it("jamais un mot seul ni une fin sur un petit mot quand on peut l'éviter, et une virgule coupe", () => {
    expect(coupe("Un lit-réveil te virait du lit.")).toEqual(["Un lit-réveil", "te virait du lit."]);
    expect(coupe("Un canard mécanique digérait ses graines.")).toEqual(["Un canard mécanique", "digérait ses graines."]);
    expect(coupe("Et mon deuxième métier, il a pas marché non plus.")).toEqual(["Et mon deuxième métier,", "il a pas marché", "non plus."]);
    expect(coupe("Exactement pareille depuis soixante ans, personne ne comprend pourquoi.")).toEqual(["Exactement pareille", "depuis soixante ans,", "personne ne comprend pourquoi."]);
  });
  // trouvé en relisant : la pause qu'il pose avant une chute (0,8 à 1,2 s) ne coupait plus ; « Nager devient impossible. » s'écrivait en entier une seconde trop tôt
  it("une pause voulue avant la chute : le dernier mot ne s'écrit jamais avant que la voix le dise", () => {
    const voix = (t: string, k: number, blanc: number): Mot[] => { let s = 0; return t.split(" ").map((w, i) => { if (i === k) s += blanc; const d = 0.12 + w.length * 0.045, m = { w, s: +s.toFixed(2), e: +(s + d).toFixed(2) }; s += d + 0.03; return m; }); };
    const P: [string, number][] = [["Nager devient impossible.", 2], ["La réponse est Paris.", 3], ["Il ouvre la porte et là personne.", 6], ["Et le voleur c'était lui.", 4], ["Il en reste un seul.", 3], ["Personne.", 0], ["Son assassin était son propre frère.", 4]];
    for (const [t, k] of P) for (const s of [0.8, 1, 1.2, 3]) for (const mode of ["bas", "centre"]) for (const n of [3, 4]) {
      const G = grouperMots(motsEcrits(voix(t, k, s)), mode, n), mot = t.split(" ")[k];
      expect(G.some((g) => g[0].w === mot), `${t} ${s} s ${mode} ${n} : ${G.map((g) => g.map((m) => m.w).join(" ")).join(" | ")}`).toBe(true);
    }
    // une respiration ordinaire ne hache rien
    expect(grouperMots(motsEcrits(voix("Nager devient impossible.", 2, 0.2)), "bas", 3).map((g) => g.map((m) => m.w).join(" "))).toEqual(["Nager devient impossible."]);
  });
  it("une seconde de silence n'importe où dans une phrase : rien n'est écrit pendant, sauf au milieu d'un nombre", () => {
    const M = "le chien de la voisine ouvre une grande boîte et trouve dedans son vieux jouet perdu depuis des années il court partout avec une joie folle".split(" "); let g = 7; const r = () => (g = (g * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 600; i++) {
      const n = 4 + Math.floor(r() * 9), k = 1 + Math.floor(r() * (n - 1)); let s = 0; const L: Mot[] = [];
      for (let j = 0; j < n; j++) { if (j === k) s += 1; const w = M[Math.floor(r() * M.length)] + (j === n - 1 ? "." : r() < 0.1 && j !== k - 1 ? "," : ""), d = 0.12 + w.length * 0.045; L.push({ w, s, e: s + d }); s += d + 0.03 + (/,$/.test(w) ? 0.3 : 0); }
      for (const mode of ["bas", "centre"]) for (const G of grouperMots(L, mode, 3)) for (let q = 1; q < G.length; q++) expect(G[q].s - G[q - 1].e, L.map((m) => m.w).join(" ")).toBeLessThan(0.8);
    }
  });
  it("tous les mots y sont, dans l'ordre, quelle que soit la phrase", () => {
    const T = "Une phrase sans fin qui continue encore et encore sans la moindre ponctuation pendant très longtemps jusqu'à 3 200 mètres d'altitude, là où plus rien ne pousse : ni arbre, ni fleur, ni herbe… et pourtant !";
    for (const n of [3, 4]) for (const ideal of [18, 24]) expect(grouperMots(motsEcrits(dite(T)), "bas", n, ideal).flat().map((m) => m.w)).toEqual(motsEcrits(dite(T)).map((m) => m.w));
    expect(couperPhrase([], 3, 18)).toEqual([]); expect(grouperMots([], "bas", 3)).toEqual([]);
    const seul = couperPhrase([{ w: "Anticonstitutionnellement", s: 0, e: 1 }], 3, 18); expect(seul).toHaveLength(1);
  });
  it("la ponctuation, les milliers et les signes se collent au mot d'avant, avec le bon temps", () => {
    const L = motsEcrits(dite("Tu fais 4 sur 4 ? Oui , 1 000 000 € !"));
    expect(L.map((m) => m.w)).toEqual(["Tu", "fais", "4", "sur", "4\u00a0?", "Oui,", "1\u00a0000\u00a0000\u00a0€\u00a0!"]);
    expect(L[6].e).toBeGreaterThan(L[6].s + 0.8);
    expect(motsEcrits(dite("En 1912 300 hommes")).map((m) => m.w)).toEqual(["En", "1912", "300", "hommes"]);
  });
});

const R = createRequire(path.join(process.cwd(), "package.json"));
const navigateur = (() => {
  try {
    const { chromium } = R("playwright"), f = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find((x: string) => x && fs.existsSync(x) && fs.statSync(x).isFile());
    R.resolve("esbuild"); return f && fs.existsSync(path.join(M, "node_modules/remotion/dist/esm/index.mjs")) ? { chromium, f } : null;
  } catch { return null; }
})();
describe.skipIf(!navigateur)("3.33 : les styles qui dessinent leurs sous-titres, dans un vrai navigateur", () => {
  let b: any, p: any;
  const PHRASES = ["Voici une phrase ordinaire, lue comme dans une vraie vidéo.", "Il a parcouru 5 000 kilomètres, exactement pareille depuis, pour 12 € à peine !", "Particulièrement impressionnante, extraordinairement silencieuse.", "Et personne ne comprend pourquoi."];
  const MOTS = dite(PHRASES.join(" ")), fin = MOTS[MOTS.length - 1].e;
  beforeAll(async () => {
    const stub = path.join(D, "remotion.js");
    fs.writeFileSync(stub, `export * from ${JSON.stringify(path.join(M, "node_modules/remotion/dist/esm/index.mjs"))}; export const useCurrentFrame = () => window.__f || 0; export const getInputProps = () => ({}); export const Audio = () => null; export const Loop = () => null; import React from 'react'; export const Img = (p) => React.createElement('img', {style: p.style, 'data-photo': 1});`);
    const js = (await R("esbuild").build({
      stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
        import {PlanAstuce, ChronoAstuce} from './formats/astuce'; import {SousTitresDv} from './formats/dessinvie'; import {SousTitresPeur} from './formats/peur';
        import {SousTitresSerie, episode} from './formats/miniserie'; import {PlanPresentateur} from './formats/presentateur'; import {PlanObjet} from './formats/objets'; import {Media} from './formats/media';
        episode({serie: 'Essai', numero: 1, total: 3, acteurs: {odette: {nom: 'Mamie Odette', couleur: '#8844cc', config: {}}}, repliques: [[0, 'odette']]});
        const F = {
          astuce: () => <PlanAstuce titre="Un œuf" carte={{etiquette: 'Attention', texte: 'Laisse-le refroidir d’abord : tu ne te brûles pas les doigts.', debut: -3}} chrono={<ChronoAstuce texte="5 s" debut={-3} />}><circle cx={540} cy={1230} r={1} data-objet="bas" /><circle cx={540} cy={470} r={1} data-objet="haut" /></PlanAstuce>,
          dessinvie: () => <SousTitresDv />, peur: () => <SousTitresPeur />, miniserie: () => <SousTitresSerie />,
          droite: () => <PlanPresentateur cote="droite" />, gauche: () => <PlanPresentateur cote="gauche" />, objets: () => <PlanObjet objet="grille_pain" />,
          avant: () => <Media src="x.jpg" />, arriere: () => <Media src="x.jpg" mouvement="arriere" />, versGauche: () => <Media src="x.jpg" mouvement="gauche" />, versDroite: () => <Media src="x.jpg" mouvement="droite" />,
        };
        let r = null, quoi = '';
        window.voir = (nom, f) => {
          window.__f = f; if (quoi !== nom) { document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); quoi = nom; }
          const X = F[nom]; flushSync(() => r.render(<X key={f} />));
          const boite = (e) => { const q = e.getBoundingClientRect(); return {x: q.left, y: q.top, x2: q.right, y2: q.bottom}; };
          const photo = document.querySelector('[data-photo]'); if (photo) return boite(photo);
          const e = document.querySelector('[data-sous-titres]'); if (!e) return null;
          const mots = [...e.querySelectorAll('span')].filter((s) => !/ODETTE/i.test(s.textContent) || nom !== 'miniserie').map((s) => ({t: s.textContent, ...boite(s), taille: parseFloat(getComputedStyle(s).fontSize)}));
          const carte = [...document.querySelectorAll('svg')].filter((d) => /Laisse/.test(d.textContent)).flatMap((d) => [...d.querySelectorAll('rect[width="820"]')])[0];   // le carton lui-même
          return {...boite(e), mots, lignes: new Set(mots.map((m) => Math.round((m.y + m.y2) / 40))).size, carte: carte && boite(carte), objets: [...document.querySelectorAll('[data-objet]')].map((o) => boite(o).y)};
        };`,
      resolveDir: path.join(M, "src"), loader: "tsx" },
      bundle: true, write: false, format: "iife", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent", nodePaths: [path.join(M, "node_modules")],
      plugins: [{ name: "clap", setup(x: any) {
        x.onResolve({ filter: /^remotion$/ }, (a: any) => a.importer === stub ? undefined : { path: stub });
        x.onResolve({ filter: /courante\// }, (a: any) => ({ path: a.path, namespace: "courante" }));
        x.onLoad({ filter: /.*/, namespace: "courante" }, (a: any) => ({ contents: /minutage/.test(a.path) ? JSON.stringify({ mots: MOTS }) : /personnage/.test(a.path) ? "null" : "{}", loader: "json" }));
      } }],
    })).outputFiles[0].text;
    b = await navigateur!.chromium.launch({ executablePath: navigateur!.f, args: ["--no-sandbox"] });
    p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    // une vraie adresse (inventée, jamais demandée au réseau) : sans elle, Remotion ne peut pas lire son `localStorage`
    await p.route("**/*", (r: any) => r.fulfill({ contentType: "text/html", body: "<!doctype html><html><style>*{box-sizing:border-box}</style><body style='margin:0'></body></html>" }));   // la remise à zéro de Remotion
    await p.goto("http://clap.test/"); await p.addScriptTag({ content: js });
  }, 60000);
  afterAll(async () => { await b?.close(); });
  const tout = async (nom: string) => { const V: any[] = []; for (let t = 0.1; t < fin; t += 0.3) { const x = await p.evaluate(([n, f]: any) => (window as any).voir(n, f), [nom, Math.round(t * 30)]); if (x) V.push(x); } return V; };
  it.each(["astuce", "dessinvie", "peur", "miniserie", "droite", "gauche", "objets"])("%s : jamais sous la légende, jamais sous les boutons, presque toujours sur une ligne", async (nom) => {
    const V = await tout(nom); expect(V.length).toBeGreaterThan(20);
    for (const x of V) {
      const dit = JSON.stringify({ nom, mots: x.mots.map((m: any) => m.t), y: x.y, y2: x.y2 });
      expect(x.y2, dit).toBeLessThanOrEqual(1522);   // 1510, et 1 % de plus pendant le petit élan d'entrée
      for (const m of x.mots) { expect(m.y, dit).toBeGreaterThan(1180); expect(m.y2, dit).toBeLessThanOrEqual(1522); expect(m.x, dit).toBeGreaterThan(30); expect(m.x2, dit).toBeLessThan(990); }
    }
    if (!["droite", "gauche"].includes(nom)) expect(V.filter((x) => x.lignes > 1).length / V.length, nom).toBeLessThan(0.2);
  }, 60000);
  it("astuce : les sous-titres ne touchent jamais la carte, et les objets se resserrent au-dessus d'elle", async () => {
    for (const x of await tout("astuce")) {
      expect(x.carte.y2 + 16).toBeLessThanOrEqual(x.y); expect(x.objets[0]).toBeLessThan(x.carte.y); expect(x.objets[1]).toBeGreaterThan(440); expect(x.carte.x2).toBeLessThanOrEqual(902);
    }
  }, 60000);
  it.each(["avant", "arriere", "versGauche", "versDroite"])("une photo qui bouge (%s) remplit l'écran jusqu'au bout, même dans un plan de 40 secondes", async (nom) => {
    const V: any[] = []; for (const t of [0, 1, 3, 5, 6, 7, 9, 12, 13, 15, 20, 30, 40]) V.push(await p.evaluate(([n, f]: any) => (window as any).voir(n, f), [nom, t * 30]));
    for (const x of V) { expect(x.x).toBeLessThanOrEqual(0); expect(x.y).toBeLessThanOrEqual(0); expect(x.x2).toBeGreaterThanOrEqual(1080); expect(x.y2).toBeGreaterThanOrEqual(1920); }
    expect(Math.abs(V[2].x - V[0].x) + Math.abs(V[2].y - V[0].y), "elle bouge quand même").toBeGreaterThan(20);
  });
});

describe("3.33 : le lent mouvement de caméra", () => {
  it("part à la même vitesse qu'avant, puis s'essouffle avant sa limite, sans jamais revenir en arrière", () => {
    expect(pousse(0, 0.01)).toBe(0); expect(pousse(-1, 0.01)).toBe(0);
    expect(pousse(1, 0.01)).toBeGreaterThan(0.009); expect(pousse(3, 0.018, 0.16)).toBeGreaterThan(0.045);
    let avant = 0; for (let t = 0.5; t < 120; t += 0.5) { const x = pousse(t, 0.018, 0.16); expect(x).toBeGreaterThanOrEqual(avant); expect(x).toBeLessThanOrEqual(0.16); avant = x; }
  });
});
