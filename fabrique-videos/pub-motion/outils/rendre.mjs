// node rendre.mjs images <t,t,…> <dossier> [échelle]      |  node rendre.mjs film <i0> <i1> <sortie standard> <sous-images>
import {createRequire} from 'module'; import fs from 'fs'; const require = createRequire('/usr/local/lib/node_modules/x.js'); let pw; try { pw = require('playwright'); } catch { pw = createRequire(process.cwd() + '/x.js')('playwright'); }
const S = '/tmp/claude-0/s/262362439077/scratchpad/motion/', [mode, ...a] = process.argv.slice(2);
const nav = await pw.chromium.launch({args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none']}), page = await nav.newPage({viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1}); const err = [];
page.on('pageerror', (e) => { err.push(String(e)); }); page.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
const lit = (f, d) => { try { return JSON.parse(fs.readFileSync(S + f)); } catch { return d; } };
await page.addInitScript(({env, th, co}) => { window.ENV = env; window.THEMES = th; window.COINS = co; }, {env: lit('env.json', []), th: lit('themes.json', []), co: lit('coins.json', [])});
await page.goto('file://' + S + 'page/pub.html?fixe'); const cdp = await page.context().newCDPSession(page);
const prend = async (t, q = 96) => { await page.evaluate((t) => window.va(t), t); const r = await cdp.send('Page.captureScreenshot', {format: 'jpeg', quality: q, optimizeForSpeed: true}); return Buffer.from(r.data, 'base64'); };
if (mode === 'images') { fs.mkdirSync(a[1], {recursive: true}); for (const t of a[0].split(',').map(Number)) fs.writeFileSync(`${a[1]}/${t.toFixed(3).padStart(7, '0')}.jpg`, await prend(t, 90)); }
else { // flux : pour chaque image, un octet n (nombre de sous-images), puis n × (longueur, jpeg)
	const [i0, i1] = a.slice(0, 2).map(Number), N = Number(a[2] || 5), FPS = 30; const w = (b) => new Promise((r) => process.stdout.write(b, r)); const VITE = lit('vite.json', []);
	for (let i = i0; i < i1; i++) { const n = N > 1 && VITE.some(([x, y]) => i / FPS >= x - .04 && i / FPS <= y) ? 14 : N; await w(Buffer.from([n])); for (let k = 0; k < n; k++) { const j = await prend((i + (n > 1 ? .55 * k / n : 0)) / FPS); const h = Buffer.alloc(4); h.writeUInt32LE(j.length); await w(h); await w(j); } } }
if (err.length) console.error([...new Set(err)].slice(0, 6).join('\n').slice(0, 1500)); await nav.close();
