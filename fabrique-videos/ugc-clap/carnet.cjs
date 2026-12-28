// Les pages du carnet, écrites au feutre : une image transparente par trait, que le montage fait apparaître de gauche à droite.   node carnet.cjs <police CaveatBrush> <sortie>
const { chromium } = require('playwright'); const fs = require('fs'); const [, , POLICE, S] = process.argv; const W = 1116, H = 1512; let g = 7;
const h = () => { g = (g * 16807) % 2147483647; return g / 2147483647 - .5; };   // la main tremble toujours pareil
const trait = (P, c, e, k = 1) => { const Q = P.map(([x, y]) => [x + h() * 7 * k, y + h() * 7 * k]); let d = `M${Q[0]}`; for (let i = 1; i < Q.length - 1; i++) d += ` Q${Q[i]} ${(Q[i][0] + Q[i + 1][0]) / 2},${(Q[i][1] + Q[i + 1][1]) / 2}`; return `<path d="${d} L${Q.at(-1)}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`; };
const ligne = (x0, y0, x1, y1, n = 9) => [...Array(n)].map((_, i) => [x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * i / (n - 1)]);
const NOIR = '#24253a', ROUGE = '#d8321f', VERT = '#1c8a55', mot = (t, x, y, s, c = NOIR, r = 0, a = 'start') => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" text-anchor="${a}" transform="rotate(${r} ${x} ${y})">${t}</text>`;
const caseVide = (x, y, s) => trait([[x, y], [x + s * .5, y - 2], [x + s, y], [x + s, y], [x + s + 2, y + s * .5], [x + s, y + s], [x + s, y + s], [x + s * .5, y + s + 2], [x, y + s], [x, y + s], [x - 2, y + s * .5], [x, y - 5]], NOIR, 8, .6);
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], Y = (i) => 575 + i * 132;
const rond = (cx, cy, rx, ry) => trait([...Array(21)].map((_, i) => { const a = -2.4 + i / 20 * 6.9; return [cx + rx * Math.cos(a) * (1 + i * .003), cy + ry * Math.sin(a) * (1 + i * .003)]; }), ROUGE, 13, 1.2);
const gribouille = (x0, x1, y, a, n) => trait([...Array(n)].map((_, i) => [x0 + (x1 - x0) * i / (n - 1), y + (i % 2 ? a : -a)]), ROUGE, 12, 2);
const C = {
  'a-page': mot('MA CHAÎNE', 558, 205, 210, NOIR, -2, 'middle') + mot('1 vidéo par jour !', 558, 385, 132, ROUGE, -2, 'middle') + JOURS.map((j, i) => caseVide(110, Y(i) - 76, 78) + mot(j, 250, Y(i), 118)).join(''),
  'a-souligne': trait(ligne(150, 440, 960, 418), ROUGE, 14, 1.6) + trait(ligne(210, 474, 900, 455), ROUGE, 12, 1.6),
  ...Object.fromEntries([0, 1, 2].map((i) => [`a-coche${i}`, trait([[104, Y(i) - 50], [140, Y(i) - 8], [146, Y(i) - 8], [190, Y(i) - 78], [232, Y(i) - 128]], VERT, 19, .8)])),
  'a-lache': gribouille(230, 700, Y(3) - 34, 40, 12) + gribouille(230, 770, Y(4) - 34, 40, 13) + gribouille(230, 700, Y(5) - 34, 40, 12) + gribouille(230, 800, Y(6) - 34, 40, 13), 'a-trop': mot('pas le', 800, Y(4) + 6, 122, ROUGE, -8) + mot('temps…', 785, Y(5) + 20, 118, ROUGE, -8),
  'a-rond': rond(150, Y(1) - 42, 112, 208), 'a-trois': mot('3', 800, Y(2) - 20, 330, ROUGE, -6),
  'b-page': mot('POUR 1 VIDÉO :', 558, 200, 176, NOIR, -2, 'middle') + trait(ligne(150, 246, 966, 226), NOIR, 12, 1.4), ...Object.fromEntries(['trouver l’idée', 'écrire', 'enregistrer', 'monter'].map((t, i) => [`b-${i + 1}`, mot(`${i + 1}.`, 90, 460 + i * 212, 172, ROUGE) + mot(t, 215, 460 + i * 212, 158)])),
  'b-demain': mot('et demain ?', 95, 1290, 160, ROUGE, -2), 'b-pareil': mot('pareil !!', 95, 1440, 170, ROUGE, -2) + trait([[640, 1405], [860, 1400], [1000, 1290], [1045, 1050], [1050, 800], [1040, 620], [1025, 500]], ROUGE, 17, 1) + trait([[955, 585], [1022, 492], [1082, 590]], ROUGE, 17, .6),
  'c-page': mot('ET TOI ?', 558, 330, 330, NOIR, -3, 'middle') + trait(ligne(140, 400, 980, 372), ROUGE, 18, 1.8) + mot('?', 330, 1010, 560, ROUGE, -5, 'middle') + trait(ligne(120, 1075, 560, 1068), NOIR, 14, 1.4) + mot('vidéos', 590, 1060, 190) + mot('…et puis plus rien', 558, 1330, 150, NOIR, -2, 'middle') };
(async () => { fs.mkdirSync(S, { recursive: true }); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 }), f = fs.readFileSync(POLICE).toString('base64');
  for (const [n, c] of Object.entries(C)) { await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/ttf;base64,${f})}*{margin:0}body{background:transparent}text{font-family:F}</style><svg width="${W}" height="${H}">${c}</svg>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${S}/${n}.png`, omitBackground: true }); }
  await b.close(); })();
