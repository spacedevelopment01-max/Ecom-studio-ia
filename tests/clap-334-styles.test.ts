import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lueurs, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « je veux que tu apportes ses améliorations dans clap à tous les styles ». Ce que chaque style sait faire de nouveau, joué dans
// un vrai navigateur, image par image, jamais cherché dans le code.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-styles-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");
const mots = (phrase: string, s: number, pas = 0.4) => phrase.split(" ").map((w, i) => ({ w, s: +(s + i * pas).toFixed(2), e: +(s + (i + 1) * pas - 0.05).toFixed(2) }));

describe.skipIf(!navigateur)("3.34 : les styles, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion';
      import {chargerPolices} from './Film'; import {Plan} from './scene'; import {motsForts, motsColles, clarte, TitreVivant} from './vie'; import {SousTitresA, Trace, voyelleA} from './formats/trait'; import {fichierEmo} from './relief';  import {Paupieres} from './formats/media';
      import {PlanBh, Bonhomme, PictoBh, BulleBh, NoteBh, MemeReaction, MemeDeuxCases, MemeCerveau, PlanQuotidien, DessinQuotidien, Etapes, Tuiles, Chaine, LoupeQuotidien, PlanAstuce, DureesAstuce, Bocal, Oeuf, PlanEtsi, Recif, PageDv, DessinDv, SousTitresDv, Comparaison} from './formats';
      const Rond = ({id, r = 80}) => <circle data-b={id} r={r} fill="#e04" />;
      const T = "Pourquoi tes doigts se rident dans l'eau ?";
      const X = {
        lavis: () => <PlanBh titre="Un plan"><g /></PlanBh>,
        cahier: () => <PlanBh fond="cahier" titre="Un plan"><g /></PlanBh>, trait: () => <PlanBh><Trace d="M 200 900 L 800 900" couleur="#123456" debut={0} duree={0.3} /></PlanBh>, traitArdoise: () => <PlanBh fond="ardoise"><Trace d="M 200 900 L 800 900" couleur="#123456" debut={0} duree={0.3} /></PlanBh>,
        pictos: () => <PlanBh deco={false}><PictoBh nom="coeur" x={200} y={500} debut={-1} /><PictoBh nom="🦷" x={500} y={500} debut={-1} /><PictoBh nom="🐘" x={800} y={500} debut={-1} /><g data-b="horloge"><PictoBh nom="horloge" x={300} y={900} debut={-1} /></g><g data-b="inconnu"><PictoBh nom="grille-pain volant" x={700} y={900} debut={-1} /></g></PlanBh>,
        scene: () => <PlanBh fond="kraft" titre="Un plan" surligne="plan"><Bonhomme x={300} y={1300} s={1.4} pose="explique" humeur="content" /><BulleBh x={480} y={500} w={420} texte="Une bulle" debut={0} queue={[420, 760]} /><NoteBh x={700} y={900} texte="une note" debut={0} vers={[600, 1100]} /></PlanBh>,
        reaction: () => <MemeReaction haut="Quand tu montes" bas="Et qu'il en reste" humeur="ko" />,
        cases: () => <MemeDeuxCases revele={2} haut={{legende: 'ce que tu crois', texte: 'Il est à gauche'}} bas={{legende: 'la réalité', texte: 'Il est au milieu'}} />,
        cerveau: () => <MemeCerveau ecart={1.6} niveaux={['Le premier', 'Le deuxième', 'Le dernier']} />,
        titre: () => <PlanQuotidien titre={T} debut={0}><DessinQuotidien><g transform="translate(540 900)"><Rond id="a-toi" r={200} /></g></DessinQuotidien></PlanQuotidien>,
        titreCourt: () => <PlanQuotidien titre="Pourquoi ça pique ?" debut={0} />,
        etapes: () => <PlanQuotidien titre={T} debut={0}><Etapes etapes={[[0.2, 'Le froid arrive'], [1.5, 'Le nerf parle'], [3, 'La peau se serre']]} /></PlanQuotidien>,
        tuiles: () => <PlanQuotidien titre={T} debut={0}><Tuiles items={[[0.3, '💧', 'premier'], [1.6, <Rond id="tuile" />, 'second']]} /></PlanQuotidien>,
        chaine: () => <PlanQuotidien titre={T} debut={0}><Chaine etapes={[[0.3, '💧', 'premier'], [1.6, <Rond id="maillon" />, 'second'], [3, '🖐️', 'dernier']]} /></PlanQuotidien>,
        loupe: () => <PlanQuotidien titre={T} debut={0}><LoupeQuotidien x={600} y={800} r={220} legende="de près"><Rond id="loupe" r={60} /></LoupeQuotidien></PlanQuotidien>,
        course: () => <PlanAstuce titre="Sans ou avec ?" accent="avec"><DureesAstuce temps={3} lignes={[{nom: 'Sans', valeur: 6, texte: 'long', objet: <g data-b="sans"><circle r={20} /></g>}, {nom: 'Avec', valeur: 2, texte: 'fini', bon: true, objet: <g data-b="avec"><circle r={20} /></g>}]} /></PlanAstuce>,
        bocal: () => <PlanAstuce titre={'Éplucher un œuf dur\\nen quelques secondes'} etapes={['Cuire', 'Dans le bocal', 'Secouer']} etape={2} carte={{texte: 'Mets-le dans un bocal.'}}><Bocal x={540} y={890} s={1.04} eau={0.36} ouvert={1} plouf={1} entree="aucune"><Oeuf x={0} y={84} s={0.88} etat="entier" debut={0.7} entree="tombe" /></Bocal></PlanAstuce>,
        sansTable: () => <PlanAstuce titre="Pourquoi ?" table={false}><Oeuf x={540} y={850} etat="coupe" entree="aucune" /></PlanAstuce>,
        constat: () => <PlanEtsi question={'Et si la Lune\\ndisparaissait ?'} questionTaille={72} constat={{texte: 'Les coraux pondent', fort: 'après la pleine lune', y: 1330, debut: 0}}><Recif lune={1} ponte={1} /></PlanEtsi>,
        constatLong: () => <PlanEtsi question="Et si ?" constat={{texte: 'Chaque nuit serait', fort: 'noire comme une nuit sans lune', y: 1330, debut: 0}} />,
        constatHaut: () => <PlanEtsi question="Et si ?" constat={{texte: 'Des marées', fort: '2 fois plus faibles', y: 920, debut: 0}} />,
        coupe: () => <Plan debut={0} fin={2} cam={() => ({z: 1.06})}>{() => <rect data-b="fond" x={0} y={0} width={1080} height={1920} fill="#284" />}</Plan>,
        suite: () => <Plan debut={2} fin={4} cam={() => ({z: 1.06})}>{() => <rect data-b="fond" x={0} y={0} width={1080} height={1920} fill="#284" />}</Plan>,
        dernier: () => <Plan debut={26} fin={30}>{() => <rect data-b="fond" x={0} y={0} width={1080} height={1920} fill="#284" />}</Plan>,
        crie: () => <SousTitresA grossit={1.22} taille={84} contour="#000" />,
        kraft: () => <PageDv fond="kraft"><SousTitresDv /></PageDv>, creme: () => <PageDv fond="creme"><SousTitresDv /></PageDv>, nuit: () => <PageDv fond="nuit"><SousTitresDv /></PageDv>,
        plumes: () => <PageDv sousTitres={false}>{[300, 540, 780].map((x) => <DessinDv key={x} x={x} y={900} debut={0.3} duree={2} traits={['M -90 0 C -60 -120 60 -120 90 0']} />)}</PageDv>,
        yeux: () => <Paupieres clins={[2]} />,
        point: () => <Comparaison titre="À la même échelle" gauche={{nom: 'la petite', emoji: '🟢', taille: 1}} droite={{nom: 'la grande', emoji: '🔴', taille: 109}} />,
        voisins: () => <Comparaison gauche={{nom: 'une', emoji: '🟢', taille: 9}} droite={{nom: 'deux', emoji: '🔴', taille: 10}} />, quart: () => <Comparaison gauche={{nom: 'une', emoji: '🟢', taille: 1}} droite={{nom: 'quatre', emoji: '🔴', taille: 4}} />,
      };
      let r = null;
      window.montrer = (nom, t, pose = 0, duree) => { window.__f = Math.round(t * 30); if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123"></div>';
        r = createRoot(document.getElementById('r')); const E = X[nom]; flushSync(() => r.render(<Sequence from={Math.round(pose * 30)} durationInFrames={duree ? duree * 30 : undefined}><E /></Sequence>)); };
      const net = (s) => (s || '').replace(/[\\s\\u00a0\\u202f\\u2011]+/g, '').toLowerCase();   // sans les espaces : deux lignes d'un dessin se suivent sans rien entre elles
      // le dessin que le sculpteur refait est caché dans la page, mais c'est lui qu'on voit : seule compte l'opacité de ses morceaux (comme dans regard.tsx)
      const opacite = (e) => { let o = 1; for (let p = e; p && p.nodeType === 1; p = p.parentElement) o *= p.hasAttribute('data-modele') ? 1 : p.closest('[data-modele]') && !p.closest('foreignObject') ? parseFloat(p.style.opacity || p.getAttribute('opacity') || '1') : +getComputedStyle(p).opacity; return o; };
      const boite = (e) => { const q = e.getBoundingClientRect(); return {x: q.left, y: q.top, x2: q.right, y2: q.bottom, l: q.width, h: q.height, o: opacite(e), taille: parseFloat(getComputedStyle(e).fontSize)}; };
      // le plus petit élément qui contient ces mots (un titre est écrit mot par mot : on lit le texte de tout le bloc)
      window.texte = (mot) => { const m = net(mot), e = [...document.querySelectorAll('[data-film] *')].filter((e) => net(e.textContent).includes(m) && ![...e.children].some((c) => net(c.textContent).includes(m))).at(-1); if (!e) return null;
        // un titre en relief a un élément par mot : la place et la taille sont celles des mots qu'on voit, jamais celles de leur boîte
        const ecrit = (q) => [...q.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), mots = ecrit(e) ? [e] : [...e.querySelectorAll('*')].filter(ecrit); if (mots.length < 2 && mots[0] === e) return boite(e);
        const B = mots.map(boite), min = (k) => Math.min(...B.map((b) => b[k])), max = (k) => Math.max(...B.map((b) => b[k])); return B.length ? {x: min('x'), y: min('y'), x2: max('x2'), y2: max('y2'), l: max('x2') - min('x'), h: max('y2') - min('y'), o: min('o'), taille: min('taille')} : boite(e); };
      window.element = (sel) => { const e = document.querySelector(sel); return e ? boite(e) : null; }; window.combien = (sel) => document.querySelectorAll(sel).length; window.attribut = (sel, a) => [...document.querySelectorAll(sel)].map((e) => e.getAttribute(a));
      // un dessin de la taille de l'écran le couvre-t-il en entier ? (les quatre coins de l'écran, ramenés dans le dessin)
      window.couvre = () => { const M = document.querySelector('[data-b="fond"]').getScreenCTM().inverse(); return [[0, 0], [1080, 0], [0, 1920], [1080, 1920]].every(([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(M); return p.x > -1 && p.x < 1081 && p.y > -1 && p.y < 1921; }); };
      window.flou = () => { const toile = document.querySelector('[data-modele]')?.parentElement.querySelector('canvas'); if (toile && getComputedStyle(toile).filter !== 'none') return true; let e = document.querySelector('[data-b]'); while (e && e !== document.body) { if (getComputedStyle(e).filter !== 'none' || /url/.test(e.getAttribute('filter') || '')) return true; e = e.parentElement; } return false; };
      window.sousTitres = () => { const e = document.querySelector('[data-sous-titres]'); return e ? {...boite(e), haut: e.offsetHeight, mots: [...e.querySelectorAll('span')].map((s) => ({m: s.textContent, c: getComputedStyle(s).color}))} : null; };
      window.objets = () => [...document.querySelectorAll('[data-modele] text')].map((e) => e.textContent).filter((x) => fichierEmo(x));
      window.voyelles = () => ({ou: voyelleA(3.1), i: voyelleA(3.42), silence: voyelleA(20)});
      window.outils = {motsForts: (a, b) => [...motsForts(a, b)], motsColles, clarte: (rvb) => clarte('#' + rvb.match(/\\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join(''))};
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { courante: { config: { style: "bonhommes", sujet: "science" }, minutage: { mots: [...mots("Incroyable mais personne ne regarde vraiment", 0.2), ...mots("Tout disparaît brusquement", 3)] } } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const montrer = (nom: string, t: number, pose = 0, duree?: number) => o.p.evaluate(([a, b, c, d]: any) => (window as any).montrer(a, b, c, d), [nom, t, pose, duree]);
  const appel = (f: string, ...a: any[]) => o.p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a]) as Promise<any>;
  const texte = (m: string) => appel("texte", m), element = (s: string) => appel("element", s);

  it("les bonhommes : la feuille est là, entière, dès la première image, avec son bureau ; elle ne bouge plus pendant un plan, et une feuille neuve glisse au plan suivant", async () => {
    const feuilles = async (t: number, pose: number) => { await montrer("lavis", t, pose); return { feuilles: await appel("combien", 'image[href*="objets/bureau-papier"]'), glisse: (await appel("attribut", 'g[transform*="translate(-540 -900)"]', "transform"))[0] as string | undefined, objet: (await appel("objets"))[0] }; };
    const depart = await feuilles(0, 0); expect(depart.feuilles, "la feuille et son bureau, à l'image 0").toBeGreaterThan(0); expect(depart.glisse, "la première feuille est déjà posée").toBeUndefined();
    const pendant = [await feuilles(1.7, 0), await feuilles(3.9, 0)]; for (const x of pendant) { expect(x.glisse).toBeUndefined(); expect(x.objet, "l'objet posé à côté ne change pas pendant un plan").toBe(depart.objet); }
    const passage = await feuilles(4.1, 4), pose = await feuilles(6, 4); expect(passage.glisse, "la feuille neuve arrive").toMatch(/^translate\(/); expect(passage.feuilles).toBeGreaterThan(1); expect(pose.glisse, "puis elle est posée").toBeUndefined(); expect(pose.objet, "un autre objet du sujet").not.toBe(depart.objet);
  });
  it("les bonhommes : la page du cahier se tourne au plan suivant, et l'ardoise s'écrit à la craie", async () => {
    await montrer("cahier", 4.1, 4); const tourne = (await appel("attribut", 'g[transform*="scale(1 0."]', "transform")) as string[]; expect(tourne.length, "la page se replie vers la spirale").toBe(1);
    await montrer("cahier", 6, 4); expect(await appel("combien", 'g[transform*="scale(1 0."]')).toBe(0);
    await montrer("trait", 2); expect(await appel("attribut", 'path[stroke="#123456"]', "data-argile"), "au feutre sur une feuille claire").toEqual(["encre"]); await montrer("traitArdoise", 2); expect(await appel("attribut", 'path[stroke="#123456"]', "data-argile"), "à la craie sur l'ardoise").toEqual(["craie"]);
  });
  it("les bonhommes : un objet cité par son nom ou par son émoji est un vrai objet en volume ; un nom inconnu ne laisse pas un dessin cassé", async () => {
    await montrer("pictos", 2); expect(await appel("objets")).toEqual(["❤️", "🦷", "🐘"]);
    expect(await appel("combien", '[data-b="horloge"] path'), "l'horloge est modelée, avec ses deux aiguilles").toBeGreaterThanOrEqual(4); expect(await appel("combien", '[data-b="inconnu"] *')).toBe(0);
  });
  it("les bonhommes : ni rond de couleur, ni rayon, ni lueur derrière un personnage ou un objet", async () => {
    for (const nom of ["scene", "cases", "cerveau", "reaction", "pictos"]) for (const t of [0.4, 2.6]) { await montrer(nom, t); expect(await o.p.evaluate(lueurs), `${nom} à ${t} s`).toEqual([]); }
  });
  it("les bonhommes : la bouche prend la forme du son dit : ronde sur « ou », large sur « i »", async () => {
    const formes = await appel("voyelles"); expect(formes.ou, "« ou » : ronde").toBeGreaterThan(0.6); expect(formes.i, "« i » : étirée").toBeLessThan(-0.6); expect(Math.abs(formes.silence), "aucun mot : au repos").toBe(0);
  });
  it("les mèmes : la suite reste cachée jusqu'à son moment, puis elle est là, entière, dans l'écran", async () => {
    await montrer("cases", 1.4); expect((await texte("il est à gauche"))?.o).toBeGreaterThan(0.9); expect(await texte("il est au milieu"), "la chute ne se lit pas avant").toBeNull();
    await montrer("cases", 4); const c = await texte("il est au milieu"); expect(c.o).toBeGreaterThan(0.9); expect(c.x).toBeGreaterThan(40); expect(c.x2).toBeLessThan(1040);
    await montrer("cerveau", 1); expect(await texte("le premier")).not.toBeNull(); expect(await texte("le deuxième")).toBeNull(); expect(await texte("le dernier")).toBeNull();
    await montrer("cerveau", 2.6); expect(await texte("le deuxième")).not.toBeNull(); expect(await texte("le dernier")).toBeNull(); await montrer("cerveau", 5); expect(await texte("le dernier")).not.toBeNull();
  });
  it("le pourquoi du quotidien : la question du haut se lit d'un coup d'œil, sur deux lignes au plus, sans toucher les bords ; sa barre est son bord du bas", async () => {
    for (const [nom, mot, mini] of [["titre", "pourquoi tes doigts se rident dans l'eau ?", 56], ["titreCourt", "pourquoi ça pique ?", 64]] as const) {
      await montrer(nom, 1.5); const q = await texte(mot); expect(q.taille, nom).toBeGreaterThanOrEqual(mini); expect(q.h / (q.taille * 1.06), nom).toBeLessThan(2.6); expect(q.x).toBeGreaterThan(40); expect(q.x2).toBeLessThan(1040); expect(q.y).toBeGreaterThanOrEqual(186); expect(q.y2, "rien ne descend sur l'étiquette").toBeLessThan(362);
    }
    await montrer("titre", 1.5); expect((await element('[data-b="a-toi"]')).l, "un dessin à soi garde sa taille").toBeGreaterThan(390);
  });
  it("la légende d'un mécanisme : une étape à la fois, avec son numéro", async () => {
    const L = ["le froid arrive", "le nerf parle", "la peau se serre"];
    for (const [t, i] of [[1, 0], [2.3, 1], [4, 2]] as const) { await montrer("etapes", t); for (const [j, l] of L.entries()) { const b = await texte(l); if (j === i) { expect(b, l).not.toBeNull(); expect(b.o).toBeGreaterThan(0.9); expect(b.x2).toBeLessThan(955); } else expect(b === null || b.o < 0.05, `${l} à ${t} s`).toBe(true); } expect(await texte(String(i + 1))).not.toBeNull(); }
  });
  it("les tuiles et la chaîne : ce qui n'est pas encore arrivé a sa place, sans rien dévoiler ; un dessin à soi y tient comme un émoji", async () => {
    for (const [nom, id] of [["tuiles", "tuile"], ["chaine", "maillon"]] as const) {
      await montrer(nom, 1); const avant = await texte("second"); expect(avant === null || avant.o < 0.05, `${nom} : rien de lisible avant`).toBe(true); expect(await appel("combien", '[data-casier="vide"]'), `${nom} : sa place vide se voit`).toBeGreaterThan(0);
      await montrer(nom, 3.8); expect((await texte("second")).o, nom).toBeGreaterThan(0.9); const d = await element(`[data-b="${id}"]`); expect(d.o).toBeGreaterThan(0.9); expect(d.l, nom).toBeGreaterThan(80); expect(await appel("combien", '[data-casier="vide"]'), nom).toBe(0);
    }
    await montrer("loupe", 2); const l = await element('[data-b="loupe"]'); expect(Math.abs((l.x + l.x2) / 2 - 600)).toBeLessThan(20); expect(Math.abs((l.y + l.y2) / 2 - 800)).toBeLessThan(45); expect((await texte("de près")).taille).toBeGreaterThanOrEqual(40);
  });
  it("l'astuce : « sans » et « avec » avancent à la même vitesse ; la plus courte a fini, l'autre continue", async () => {
    const ou = async (t: number) => { await montrer("course", t); const a = await element('[data-b="sans"]'), b = await element('[data-b="avec"]'); return [(a.x + a.x2) / 2, (b.x + b.x2) / 2]; };
    const [s1, a1] = await ou(0.95); expect(await texte("fini"), "pas encore").toBeNull(); const [s2, a2] = await ou(1.25), [s3, a3] = await ou(2.4), [s4, a4] = await ou(4.6);
    expect(Math.abs((s2 - s1) - (a2 - a1)), "la même vitesse").toBeLessThan(16); expect(s2 - s1).toBeGreaterThan(50); expect(a4 - a3, "arrivée, elle ne bouge plus").toBeLessThan(12); expect(s4).toBeGreaterThan(s3 + 100); expect(s4).toBeGreaterThan(a4 + 300);
    await montrer("course", 2.4); expect(await texte("fini")).not.toBeNull(); expect(await texte("long")).toBeNull(); await montrer("course", 4.6); expect((await texte("long")).x2).toBeLessThan(1000);
  });
  it("l'astuce : l'eau saute quand l'œuf tombe, jamais avant ; le couvercle ouvert ne cache ni le titre ni les étapes ; la table se retire", async () => {
    const gouttes = async (t: number) => { await montrer("bocal", t); return appel("combien", 'circle[fill="#8fd6ff"]'); };
    expect(await gouttes(0.8)).toBe(0); expect(await gouttes(1.2)).toBeGreaterThan(6); expect(await gouttes(2.4)).toBe(0);
    const c = await element("[data-couvercle]"), titre = await texte("en quelques secondes"), etape = await texte("secouer"); expect(titre.y2).toBeLessThan(c.y); expect(etape.y2).toBeLessThan(c.y); expect(c.x2).toBeLessThan(1000);
    expect(await appel("combien", '[fill="url(#table-a)"]')).toBe(1); await montrer("sansTable", 1); expect(await appel("combien", '[fill="url(#table-a)"]')).toBe(0); expect((await element('circle[fill="#ffa51f"]')).l, "l'œuf coupé montre son jaune").toBeGreaterThan(100);
  });
  it("et si… : le constat remonte tout seul au-dessus des sous-titres, aussi grand que ses mots le permettent ; une hauteur voulue est gardée", async () => {
    await montrer("constat", 2.5); const c = await texte("après la pleine lune"); expect(c.y2).toBeLessThan(1400); expect(c.taille).toBeGreaterThanOrEqual(64); expect(c.x).toBeGreaterThan(110); expect(c.x2).toBeLessThan(970);
    await montrer("constatLong", 2.5); const l = await texte("noire comme une nuit sans lune"); expect(l.y2).toBeLessThan(1400); expect(l.taille).toBeGreaterThanOrEqual(50); expect(l.x2).toBeLessThan(1000);
    await montrer("constatHaut", 2.5); const h = await texte("des marées"); expect(Math.abs(h.y - 920)).toBeLessThan(24);
  });
  it("un changement de plan ne laisse jamais voir une bande vide au bord, et le dernier plan reste net jusqu'au bout", async () => {
    for (let f = 52; f < 60; f++) { await montrer("coupe", f / 30, 0, 2); expect(await appel("couvre"), `image ${f}`).toBe(true); }
    for (let f = 60; f < 76; f++) { await montrer("suite", f / 30, 2, 2); expect(await appel("couvre"), `image ${f}`).toBe(true); }
    await montrer("coupe", 59 / 30, 0, 2); expect(await appel("flou"), "un plan suivi d'un autre part en mouvement").toBe(true); await montrer("dernier", 899 / 30, 26, 4); expect(await appel("flou"), "le dernier ne part pas").toBe(false);
  });
  it("les sous-titres criés : un mot qui grossit ne fait jamais passer les autres à la ligne", async () => {
    const H: Record<string, Set<number>> = {}; for (let f = 6; f < 130; f++) { await montrer("crie", f / 30); const s = await appel("sousTitres"); if (s) (H[s.mots.map((m: any) => m.m).join(" ")] ||= new Set()).add(s.haut); }
    expect(Object.keys(H).length).toBeGreaterThan(1); for (const [g, h] of Object.entries(H)) expect(h.size, g).toBe(1);
  });
  it("le dessin qui prend vie : une seule plume à la fois sur la page, et le mot dit se lit sur tous les papiers", async () => {
    let vues = 0; for (const t of [0.6, 1, 1.5, 2]) { await montrer("plumes", t); const n = await appel("combien", 'path[fill="#1f3b2d"]'); expect(n, `${t} s`).toBeLessThanOrEqual(1); vues += n; } expect(vues).toBeGreaterThan(0);
    for (const nom of ["kraft", "creme", "nuit"]) { await montrer(nom, 0.35); const s = await appel("sousTitres"), c = await o.p.evaluate((x: string) => (window as any).outils.clarte(x), s.mots[0].c); if (nom === "nuit") expect(c, nom).toBeGreaterThan(0.5); else expect(c, `${nom} : ${s.mots[0].c}`).toBeLessThan(0.62); }
  });
  it("les paupières d'un « POV » : elles s'ouvrent au début, clignent quand on le demande, et ne laissent rien ensuite", async () => {
    const la = async (t: number) => { await montrer("yeux", t); return appel("combien", 'path[fill="#050305"]'); };
    expect(await la(0)).toBe(2); expect(await la(1)).toBe(0); expect(await la(2)).toBe(2); expect(await la(2.5)).toBe(0);
  });
  it("les mots importants d'un titre sont trouvés même avec leur ponctuation ; un nombre reste avec son unité", async () => {
    const [f, c] = await o.p.evaluate(() => { const w = window as any; return [w.outils.motsForts(["Et", "si", "la", "Lune", "disparaissait", "?"], ["disparaissait ?", "lune"]), w.outils.motsColles(["Il", "dort", "20", "heures", "par", "jour", "?"])]; });
    expect(f).toEqual(expect.arrayContaining([3, 4])); expect(f).not.toContain(1); expect(c).toEqual([false, false, false, true, false, false, true]);
  });
  it("deux tailles comparées : la proportion est la vraie, les deux sont posées au sol, un simple point est aussi montré de près, et l'image ne se fige pas", async () => {
    // ce qu'on voit vraiment : les lignes de l'écran où il y a du rouge (la grande) ou du vert vif (la petite), entre deux colonnes
    const lignes = async (rouge: boolean, x: number, l: number) => { const { data, info } = await sharp(await o.p.screenshot({ clip: { x, y: 380, width: l, height: 860 } })).raw().toBuffer({ resolveWithObject: true }); let haut = 9999, bas = 0;
      for (let y = 0; y < info.height; y++) { let n = 0; for (let c = 0; c < info.width; c++) { const i = (y * info.width + c) * info.channels, [R, G, B] = [data[i], data[i + 1], data[i + 2]]; if (rouge ? R > 170 && G < 100 && B < 110 : G > 95 && G > R + 35 && G >= B) n++; } if (n > 3) { haut = Math.min(haut, y + 380); bas = Math.max(bas, y + 380); } } return { haut, bas, h: bas - haut }; };
    const SOL = 1150, loupe = () => o.p.evaluate(() => [...document.images].some((i) => /1f50d/.test(i.src) && i.getBoundingClientRect().width > 100));
    await montrer("quart", 2.3); const G = await lignes(true, 420, 640), P = await lignes(false, 60, 330);   // 1 contre 4
    expect(Math.abs(G.bas - SOL), "la grande est posée au sol").toBeLessThan(26); expect(Math.abs(P.bas - SOL), "la petite aussi").toBeLessThan(26); expect(G.h / P.h).toBeGreaterThan(3.6); expect(G.h / P.h).toBeLessThan(4.4);
    await montrer("point", 2.3); expect(await loupe(), "un point se montre aussi de près, dans une loupe").toBe(true); expect((await lignes(false, 60, 330)).h, "en grand, dans la loupe").toBeGreaterThan(80);
    await montrer("quart", 2.3); expect(await loupe(), "ce qui se voit bien n'a pas de loupe").toBe(false);
    for (const nom of ["quart", "point"]) { const B: number[] = []; for (const t of [2.3, 2.7, 4.4, 6.1]) { await montrer(nom, t); B.push((await lignes(false, 60, 330)).haut); } for (const b of B.slice(1)) expect(B[0] - b, `${nom} : la petite saute, encore et encore (${B})`).toBeGreaterThan(15); }
    const V: number[] = []; for (const t of [2.3, 2.7, 4.4]) { await montrer("voisins", t); V.push((await lignes(false, 60, 400)).haut); } expect(Math.max(...V) - Math.min(...V), "deux objets presque aussi grands : aucun ne saute").toBeLessThan(12);
  }, 60000);
  it("aucun de ces essais n'a fait d'erreur dans la page", () => { expect(fautes).toEqual([]); });
});
