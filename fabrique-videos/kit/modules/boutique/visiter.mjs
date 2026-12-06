// « Pub de ma boutique » : visite une boutique en ligne avec le navigateur de rendu de Clap (chrome-headless-shell),
// comme sur un téléphone, et range ce qu'il faut pour monter une publicité :
//   boutique.json        le nom, le titre, la description, les textes forts, les boutons, les produits, les couleurs, les polices
//   ecran-01.jpg…        l'écran du téléphone, de haut en bas (une capture par hauteur d'écran)
//   page-entiere.jpg     toute la page d'accueil, d'un seul tenant (pour la faire défiler dans un téléphone)
//   ordinateur.jpg       le haut de la page sur un écran d'ordinateur
//   produit-<n>.jpg      le haut de quelques pages produit
//   images/…             les plus grandes images du site (et son logo)
// Appelé par visiter.py : node visiter.mjs <navigateur> <adresse> <dossier> [nombre de pages produit]
// Node 22 : WebSocket et fetch sont intégrés, aucun paquet à installer.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [NAV, ADRESSE, SORTIE, NPROD = '3'] = process.argv.slice(2);
if (!NAV || !ADRESSE || !SORTIE) { console.error('usage : node visiter.mjs <navigateur> <adresse> <dossier> [pages produit]'); process.exit(2); }
fs.mkdirSync(path.join(SORTIE, 'images'), {recursive: true});
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const TEL = {width: 390, height: 844, deviceScaleFactor: 3, mobile: true};
const UA_TEL = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ——— le navigateur et sa ligne de commande (protocole DevTools) ———
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'clap-boutique-'));
const args = ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
	'--mute-audio', '--disable-gpu', '--lang=fr-FR', '--autoplay-policy=no-user-gesture-required', 'about:blank'];
if (process.platform === 'linux' && process.getuid?.() === 0) args.unshift('--no-sandbox');
const chrome = spawn(NAV, args, {stdio: ['ignore', 'ignore', 'pipe']});
const fini = (code) => { try { chrome.kill(); } catch {} setTimeout(() => { try { fs.rmSync(profil, {recursive: true, force: true}); } catch {} process.exit(code); }, 400); };
setTimeout(() => { console.error('La visite a pris trop de temps (plus de 4 minutes).'); fini(1); }, 240000).unref();
const wsUrl = await new Promise((ok, ko) => {
	let tampon = ''; const t = setTimeout(() => ko(new Error('Le navigateur ne répond pas.')), 30000);
	chrome.stderr.on('data', (b) => { tampon += b; const m = tampon.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); ok(m[1]); } });
	chrome.on('exit', (c) => ko(new Error('Le navigateur s’est arrêté (' + c + ').')));
}).catch((e) => { console.error(String(e.message || e)); fini(1); });

const ws = new WebSocket(wsUrl);
await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error('connexion au navigateur impossible')); });
let nid = 0; const enAttente = new Map(), ecoutes = [];
ws.onmessage = (e) => {
	const m = JSON.parse(e.data);
	if (m.id && enAttente.has(m.id)) { const {ok, ko} = enAttente.get(m.id); enAttente.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
	else if (m.method) for (const f of ecoutes) f(m);
};
const cmd = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++nid; enAttente.set(id, {ok, ko}); ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})})); });

async function ouvrir(tel = true) {
	const {targetId} = await cmd('Target.createTarget', {url: 'about:blank'});
	const {sessionId: s} = await cmd('Target.attachToTarget', {targetId, flatten: true});
	const c = (m, p) => cmd(m, p, s);
	await c('Page.enable'); await c('Runtime.enable');
	if (tel) { await c('Emulation.setDeviceMetricsOverride', TEL); await c('Emulation.setTouchEmulationEnabled', {enabled: true}); await c('Network.setUserAgentOverride', {userAgent: UA_TEL, acceptLanguage: 'fr-FR,fr'}); }
	else { await c('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1.5, mobile: false}); await c('Network.setUserAgentOverride', {userAgent: UA_PC, acceptLanguage: 'fr-FR,fr'}); }
	return {c, s, targetId};
}
async function aller(p, url) {
	const charge = new Promise((ok) => { const f = (m) => { if (m.sessionId === p.s && m.method === 'Page.loadEventFired') { ecoutes.splice(ecoutes.indexOf(f), 1); ok(); } }; ecoutes.push(f); setTimeout(ok, 25000); });
	await p.c('Page.navigate', {url}); await charge; await attendre(2500);
}
// les polices du site : les règles @font-face lisibles dans la page, et les feuilles de style d'ailleurs (Google Fonts…) à relire
const POLICES = `(() => { const faces = [], feuilles = [];
	const abs = (u, base) => { try { return new URL(u, base || location.href).href; } catch { return null; } };
	for (const sh of document.styleSheets) {
		let regles; try { regles = sh.cssRules; } catch { if (sh.href) feuilles.push(sh.href); continue; }
		const lire = (R) => { for (const r of R || []) { if (r.cssRules && !(r instanceof CSSFontFaceRule)) lire(r.cssRules);
			if (r instanceof CSSFontFaceRule) { const st = r.style; const src = (st.getPropertyValue('src').match(/url\\(["']?([^"')]+)["']?\\)/) || [])[1];
				if (src && !/^data:/.test(src)) faces.push({famille: st.getPropertyValue('font-family').replace(/["']/g, '').trim(), poids: st.getPropertyValue('font-weight') || '400', style: st.getPropertyValue('font-style') || 'normal', src: abs(src, sh.href || location.href)}); }
			if (r.styleSheet) { try { r.styleSheet.cssRules; } catch { if (r.href) feuilles.push(abs(r.href, sh.href)); } } } };
		lire(regles);
	}
	return {faces, feuilles: [...new Set(feuilles)]}; })()`;
/** les @font-face d'une feuille de style d'un autre site (Google Fonts…) ; pour Google, seulement le jeu « latin » */
async function facesDe(url) {
	try {
		const r = await fetch(url, {headers: {'user-agent': UA_PC}, signal: AbortSignal.timeout(15000)}); if (!r.ok) return [];
		const css = await r.text(), out = [];
		for (const m of css.matchAll(/(\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*{([^}]*)}/g)) {
			if (m[2] && m[2] !== 'latin') continue; const b = m[3]; const v = (k) => (b.match(new RegExp(k + '\\s*:\\s*([^;]+);')) || [])[1]?.trim();
			const src = (b.match(/url\(["']?([^"')]+)["']?\)/) || [])[1]; if (!src) continue;
			out.push({famille: (v('font-family') || '').replace(/["']/g, ''), poids: v('font-weight') || '400', style: v('font-style') || 'normal', src: new URL(src, url).href});
		}
		return out;
	} catch { return []; }
}
const js = async (p, code) => { const r = await p.c('Runtime.evaluate', {expression: code, returnByValue: true, awaitPromise: true}); return r.result?.value; };
async function photo(p, fichier, clip) {
	const r = await p.c('Page.captureScreenshot', {format: 'jpeg', quality: 90, ...(clip ? {clip, captureBeyondViewport: true} : {})});
	fs.writeFileSync(path.join(SORTIE, fichier), Buffer.from(r.data, 'base64'));
}
// ferme les bandeaux de cookies et les fenêtres d'accueil (en cliquant « Accepter », « Fermer »…)
const FERMER = `(() => { let n = 0;
	const ok = /^(tout accepter|accepter( et fermer| tout| les cookies)?|j.accepte|accept( all)?|allow all|ok|d.accord|compris|j.ai compris|continuer|fermer|close|×|✕)$/i;
	for (const b of document.querySelectorAll('button, a, [role=button], input[type=button], input[type=submit]')) {
		const t = (b.innerText || b.value || b.getAttribute('aria-label') || '').trim();
		const r = b.getBoundingClientRect(); if (!r.width || !r.height || t.length > 40) continue;
		if (ok.test(t)) { try { b.click(); n++; } catch {} }
		if (n >= 3) break;
	}
	return n; })()`;
// descend toute la page doucement (les images qui se chargent en descendant), puis remonte
const DESCENDRE = `(async () => { document.documentElement.style.scrollBehavior = 'auto'; document.body.style.scrollBehavior = 'auto'; const h = () => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
	for (let y = 0; y < Math.min(h(), 14000); y += innerHeight * 0.7) { scrollTo({top: y, behavior: 'instant'}); await new Promise((r) => setTimeout(r, 280)); }
	scrollTo({top: 0, behavior: 'instant'}); await new Promise((r) => setTimeout(r, 600)); return h(); })()`;
// tout ce qu'on lit sur la page : textes, boutons, couleurs, polices, images, vidéos, produits
const LIRE = `(() => {
	const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
	const txt = (e) => (e.innerText || '').replace(/\\s+/g, ' ').trim();
	const meta = (n) => document.querySelector('meta[property="' + n + '"], meta[name="' + n + '"]')?.content || null;
	const abs = (u) => { try { return new URL(u, location.href).href; } catch { return null; } };
	const uniq = (a) => [...new Set(a.filter(Boolean))];
	const titres = (sel, n) => uniq([...document.querySelectorAll(sel)].filter(vis).map(txt).filter((t) => t.length > 1 && t.length < 160)).slice(0, n);
	const boutons = uniq([...document.querySelectorAll('a, button')].filter(vis).filter((b) => { const s = getComputedStyle(b); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent' || /btn|button|bouton/i.test(b.className); }).map(txt).filter((t) => t.length > 1 && t.length < 50)).slice(0, 15);
	const compte = {}; const coul = (c, poids) => { if (!c || /rgba\\(.*, 0\\)$/.test(c) || c === 'transparent') return; compte[c] = (compte[c] || 0) + poids; };
	coul(getComputedStyle(document.body).backgroundColor, 5);
	for (const e of document.querySelectorAll('header, nav, footer, section, [class*=announcement], [class*=banner]')) if (vis(e)) coul(getComputedStyle(e).backgroundColor, 2);
	const cta = {}; for (const b of document.querySelectorAll('a, button')) { if (!vis(b)) continue; const s = getComputedStyle(b); const c = s.backgroundColor; if (c && !/rgba\\(.*, 0\\)$/.test(c)) cta[c + '|' + s.color] = (cta[c + '|' + s.color] || 0) + 1; }
	const titresC = {}; for (const h of document.querySelectorAll('h1, h2, h3')) if (vis(h)) { const c = getComputedStyle(h).color; titresC[c] = (titresC[c] || 0) + 1; }
	const tri = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({valeur: k, fois: n}));
	const police = (e) => e ? getComputedStyle(e).fontFamily : null;
	const imgs = [...document.images].filter((i) => i.naturalWidth >= 300 && i.naturalHeight >= 200).map((i) => ({src: abs(i.currentSrc || i.src), l: i.naturalWidth, h: i.naturalHeight, alt: i.alt || '', y: Math.round(i.getBoundingClientRect().top + scrollY)}))
		.filter((i) => i.src && !/^data:/.test(i.src)).sort((a, b) => b.l * b.h - a.l * a.h);
	const fonds = [...document.querySelectorAll('section, div, header')].slice(0, 1500).map((e) => (getComputedStyle(e).backgroundImage.match(/url\\("?([^")]+)"?\\)/) || [])[1]).filter(Boolean).map(abs);
	const videos = uniq([...document.querySelectorAll('video')].flatMap((v) => [v.currentSrc, v.src, ...[...v.querySelectorAll('source')].map((s) => s.src)]).map(abs).filter((u) => u && !/^blob:/.test(u)));
	const logoEl = document.querySelector('header img[alt*="logo" i], img[class*="logo" i], img[src*="logo" i], header a img, .logo img, [class*=logo] img');
	const logoSvg = document.querySelector('header svg[class*=logo i], [class*=logo] svg');
	// le logo tel qu'on le voit (image, dessin ou texte) : le premier lien vers l'accueil dans l'en-tête, sinon l'élément « logo »
	const enHaut = (e) => { if (!e || !vis(e)) return false; const r = e.getBoundingClientRect(); return r.top + scrollY < 160 && r.left < 260 && r.width > 10 && r.width < 300 && r.height > 8 && r.height < 140; };
	const zoneLogo = [logoEl, ...document.querySelectorAll('header a[href="/"], a[href="/"], a[href="' + location.origin + '/"], [class*=logo i], [class*=brand i], [class*=marque i], header svg, header img, header a, nav a')].find(enHaut);
	const rl = zoneLogo ? zoneLogo.getBoundingClientRect() : null;
	const produits = [];
	for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { const d = JSON.parse(s.textContent); for (const x of [d, ...(d['@graph'] || []), ...(Array.isArray(d) ? d : [])]) if (x && /Product/.test(x['@type'])) produits.push({nom: x.name, description: (x.description || '').slice(0, 400), image: abs([].concat(x.image || [])[0]?.url || [].concat(x.image || [])[0]), prix: [].concat(x.offers || [])[0]?.price || null, devise: [].concat(x.offers || [])[0]?.priceCurrency || null}); } catch {} }
	const liensProduits = uniq([...document.querySelectorAll('a[href]')].map((a) => abs(a.getAttribute('href'))).filter((u) => u && new URL(u).host === location.host && /\\/(products?|produits?|boutique\\/[^/]+|shop\\/[^/]+|item|article)\\/[^/?#]+/.test(new URL(u).pathname))).slice(0, 20);
	return {adresse: location.href, titre: document.title, description: meta('description') || meta('og:description'), site: meta('og:site_name'), image_partage: abs(meta('og:image')),
		langue: document.documentElement.lang || null, h1: titres('h1', 4), h2: titres('h2, h3', 16), boutons, paragraphes: titres('main p, section p', 12),
		couleurs: {fonds: tri(compte).slice(0, 6), boutons: tri(cta).slice(0, 5), titres: tri(titresC).slice(0, 3), theme: meta('theme-color')},
		polices: {titres: police(document.querySelector('h1, h2')), texte: police(document.body)},
		logo: logoEl ? abs(logoEl.currentSrc || logoEl.src) : null, logo_svg: !logoEl && logoSvg ? logoSvg.outerHTML.slice(0, 20000) : null,
		icone: abs(document.querySelector('link[rel="apple-touch-icon"]')?.href || document.querySelector('link[rel~="icon"]')?.href || ''),
		images: imgs.slice(0, 30), fonds: uniq(fonds).slice(0, 10), videos, produits, liens_produits: liensProduits,
		hauteur: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
		zone_logo: rl && rl.width > 10 && rl.width < 380 && rl.height > 8 && rl.height < 200 ? {x: rl.left + scrollX, y: rl.top + scrollY, l: rl.width, h: rl.height} : null};
})()`;
// la lecture du site, partie par partie, dans l'ordre de la page : chaque titre avec ses textes, ses listes, ses boutons et ses
// images (et sa hauteur dans la page, pour la retrouver sur page-entiere.jpg). C'est ce que Clap lit pour comprendre la boutique.
const SECTIONS = `(() => {
	const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
	const txt = (e) => (e.innerText || '').replace(/\\s+/g, ' ').trim();
	const abs = (u) => { try { return new URL(u, location.href).href; } catch { return null; } };
	const parties = []; let cur = {titre: null, niveau: 0, y: 0, textes: [], listes: [], boutons: [], images: []}; const vus = new Set();
	const els = document.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, figcaption, dt, dd, td, [class*=price i], [class*=prix i], [class*=badge i], a[class*=btn i], a[class*=button i], button, img, video');
	for (const e of els) {
		if (!vis(e) || e.closest('nav, [role=dialog], [class*=cookie i]')) continue;
		const y = Math.round(e.getBoundingClientRect().top + scrollY);
		if (e.tagName === 'IMG' || e.tagName === 'VIDEO') { const src = abs(e.currentSrc || e.src || e.querySelector?.('source')?.src); if (src && !/^data:/.test(src) && (e.tagName === 'VIDEO' || e.naturalWidth >= 200)) cur.images.push({src, alt: e.alt || '', y, video: e.tagName === 'VIDEO'}); continue; }
		const t = txt(e); if (!t || t.length < 2 || vus.has(t)) continue;
		if (/^H[1-3]$/.test(e.tagName)) { if (cur.titre || cur.textes.length) parties.push(cur); vus.add(t); cur = {titre: t.slice(0, 200), niveau: Number(e.tagName[1]), y, textes: [], listes: [], boutons: [], images: []}; continue; }
		if (e.querySelector('h1, h2, h3, p, li') && e.tagName !== 'LI') continue;   // un bloc qui contient d'autres blocs : on lit ses enfants
		vus.add(t);
		if (e.tagName === 'LI' || e.tagName === 'DT' || e.tagName === 'DD' || e.tagName === 'TD') cur.listes.push(t.slice(0, 300));
		else if (e.tagName === 'BUTTON' || e.tagName === 'A') { if (t.length < 50) cur.boutons.push(t); }
		else cur.textes.push(t.slice(0, 700));
	}
	if (cur.titre || cur.textes.length) parties.push(cur);
	for (const x of parties) { x.images = x.images.slice(0, 4); if (!x.listes.length) delete x.listes; if (!x.boutons.length) delete x.boutons; if (!x.images.length) delete x.images; }
	// les pages qui aident à comprendre la boutique (à propos, questions, offres, avis, comment ça marche), sur le même site
	const cle = /propos|about|histoire|story|qui-sommes|notre|faq|question|aide|offre|tarif|prix|pricing|abonnement|fonctionne|how|avis|temoign|review|garantie|livraison/i;
	const pages = [...new Set([...document.querySelectorAll('a[href]')].map((a) => ({u: abs(a.getAttribute('href')), t: txt(a)})).filter((x) => x.u && new URL(x.u).host === location.host && !/#/.test(x.u.replace(location.href, '')) && x.u.split('#')[0] !== location.href.split('#')[0] && cle.test(x.u + ' ' + x.t)).map((x) => x.u.split('#')[0]))].slice(0, 6);
	return {parties: parties.slice(0, 80), pages};
})()`;
const PRODUIT = `(() => { const txt = (e) => (e?.innerText || '').replace(/\\s+/g, ' ').trim();
	const prix = [...document.querySelectorAll('[class*=price i], [itemprop=price], .money')].map(txt).find((t) => /\\d/.test(t) && t.length < 40) || null;
	const img = [...document.images].filter((i) => i.naturalWidth >= 300).sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0];
	const desc = [...document.querySelectorAll('[class*=description i] p, [class*=description i], .product__description, [itemprop=description]')].map(txt).find((t) => t.length > 30) || null;
	return {adresse: location.href, nom: txt(document.querySelector('h1')), prix, description: desc ? desc.slice(0, 600) : null, image: img ? (img.currentSrc || img.src) : null}; })()`;

async function telecharger(url, nom) {
	try {
		const r = await fetch(url, {headers: {'user-agent': UA_PC, referer: ADRESSE}, signal: AbortSignal.timeout(20000)});
		if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) return null; const b = Buffer.from(await r.arrayBuffer()); if (b.length < 2000 && !/svg/.test(r.headers.get('content-type') || '')) return null;
		const ext = (r.headers.get('content-type') || '').includes('png') ? '.png' : (r.headers.get('content-type') || '').includes('svg') ? '.svg' : (r.headers.get('content-type') || '').includes('webp') ? '.webp' : (r.headers.get('content-type') || '').includes('mp4') ? '.mp4' : '.jpg';
		const f = path.join('images', nom + ext); fs.writeFileSync(path.join(SORTIE, f), b); return f;
	} catch { return null; }
}

try {
	// 1. la page d'accueil, sur un téléphone
	const p = await ouvrir(true);
	await aller(p, ADRESSE);
	const fermees = await js(p, FERMER); if (fermees) await attendre(800);
	const hauteur = await js(p, DESCENDRE) || 2000; await js(p, FERMER);
	const info = await js(p, LIRE);
	const lecture = {accueil: await js(p, SECTIONS), autres: []};
	const P0 = await js(p, POLICES) || {faces: [], feuilles: []};
	const fichiersPolices = [...P0.faces]; for (const f of P0.feuilles.slice(0, 6)) fichiersPolices.push(...await facesDe(f));
	await photo(p, 'ecran-01.jpg');
	if (info.zone_logo) { const z = info.zone_logo, m = 6; const r = await p.c('Page.captureScreenshot', {format: 'png', clip: {x: Math.max(0, z.x - m), y: Math.max(0, z.y - m), width: z.l + 2 * m, height: z.h + 2 * m, scale: 3}}); fs.writeFileSync(path.join(SORTIE, 'images', 'logo-capture.png'), Buffer.from(r.data, 'base64')); }
	const H = Math.min(hauteur, 9000), ecrans = [];
	for (let y = 0, n = 1; y < H && n <= 10; y += TEL.height * 0.85, n++) {
		await js(p, `scrollTo({top: ${Math.round(y)}, behavior: 'instant'})`); await attendre(450);
		const f = `ecran-${String(n).padStart(2, '0')}.jpg`; await photo(p, f); ecrans.push(f);
	}
	await js(p, "scrollTo({top: 0, behavior: 'instant'})"); await attendre(500);
	// toute la page d'un seul tenant, en 2x (sinon l'image est trop grande pour le navigateur)
	await p.c('Emulation.setDeviceMetricsOverride', {...TEL, deviceScaleFactor: 2});
	await attendre(400);
	await photo(p, 'page-entiere.jpg', {x: 0, y: 0, width: TEL.width, height: Math.min(hauteur, 8000), scale: 1});
	// 2. le haut de la page sur un ordinateur
	const pc = await ouvrir(false);
	await aller(pc, ADRESSE); await js(pc, FERMER); await attendre(700); await photo(pc, 'ordinateur.jpg');
	await cmd('Target.closeTarget', {targetId: pc.targetId});
	// 2 bis. les pages qui aident à comprendre la boutique : on les lit aussi (et on garde le haut de chacune en capture)
	for (const [i, url] of (lecture.accueil?.pages || []).slice(0, 4).entries()) {
		try { await p.c('Emulation.setDeviceMetricsOverride', TEL); await aller(p, url); await js(p, FERMER); await js(p, DESCENDRE);
			const l = await js(p, SECTIONS); const f = `page-${i + 1}.jpg`; await photo(p, f); lecture.autres.push({adresse: url, titre: await js(p, 'document.title'), capture: f, parties: l?.parties || []}); }
		catch (e) { lecture.autres.push({adresse: url, erreur: String(e.message || e)}); }
	}
	// 3. quelques pages produit
	const produits = [];
	for (const [i, url] of (info.liens_produits || []).slice(0, Number(NPROD) || 0).entries()) {
		try {
			await p.c('Emulation.setDeviceMetricsOverride', TEL); await aller(p, url); await js(p, FERMER); await attendre(500);
			const d = await js(p, PRODUIT); const f = `produit-${i + 1}.jpg`; await photo(p, f); await js(p, DESCENDRE); if (d) d.parties = (await js(p, SECTIONS))?.parties || [];
			if (d?.image) d.image_locale = await telecharger(d.image, `produit-${i + 1}`);
			produits.push({...d, capture: f});
		} catch (e) { produits.push({adresse: url, erreur: String(e.message || e)}); }
	}
	// 4. les images du site (les plus grandes), le logo et l'image de partage
	const images = [];
	let k = 0; for (const im of info.images || []) { if (k >= 10) break; const f = await telecharger(im.src, `site-${++k}`); if (f) images.push({...im, fichier: f}); }
	const logo = info.logo ? await telecharger(info.logo, 'logo') : null;
	if (info.logo_svg && !logo) fs.writeFileSync(path.join(SORTIE, 'images', 'logo.svg'), info.logo_svg);
	const partage = info.image_partage ? await telecharger(info.image_partage, 'partage') : null;
	const icone = info.icone ? await telecharger(info.icone, 'icone') : null;
	const videos = []; let v = 0; for (const u of (info.videos || []).slice(0, 3)) { const f = await telecharger(u, `video-${++v}`); if (f) videos.push({src: u, fichier: f}); }
	const polices_fichiers = []; fs.mkdirSync(path.join(SORTIE, 'polices'), {recursive: true});
	// seulement les familles des titres et du texte du site, une fois par fichier
	const familles = [info.polices?.titres, info.polices?.texte].map((f) => (f || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase()).filter(Boolean);
	const dejaPris = new Map(); let np = 0;
	for (const f of fichiersPolices.filter((x) => familles.includes(x.famille.toLowerCase())).slice(0, 10)) {
		try { let fichier = dejaPris.get(f.src);
			if (!fichier) { const r = await fetch(f.src, {headers: {'user-agent': UA_PC, referer: ADRESSE, origin: new URL(ADRESSE).origin}, signal: AbortSignal.timeout(20000)}); if (!r.ok) continue;
				const ext = (f.src.match(/\.(woff2?|ttf|otf)(\?|$)/i) || [, 'woff2'])[1].toLowerCase(); fichier = path.join('polices', `police-${++np}.${ext}`);
				fs.writeFileSync(path.join(SORTIE, fichier), Buffer.from(await r.arrayBuffer())); dejaPris.set(f.src, fichier); }
			polices_fichiers.push({...f, fichier}); } catch {}
	}
	fs.writeFileSync(path.join(SORTIE, 'lecture.json'), JSON.stringify(lecture, null, 1));
	const sortie = {...info, ecrans, page_entiere: 'page-entiere.jpg', ordinateur: 'ordinateur.jpg', produits_pages: produits, images, videos_locales: videos,
		logo_local: logo || (info.logo_svg ? 'images/logo.svg' : null), logo_capture: info.zone_logo ? 'images/logo-capture.png' : null, image_partage_locale: partage, icone_locale: icone, polices_fichiers, lecture: 'lecture.json', pages_lues: lecture.autres.map((x) => x.capture).filter(Boolean), bandeaux_fermes: fermees, visite: new Date().toISOString()};
	delete sortie.logo_svg;
	fs.writeFileSync(path.join(SORTIE, 'boutique.json'), JSON.stringify(sortie, null, 1));
	console.log(JSON.stringify({ok: true, ecrans: ecrans.length, produits: produits.length, images: images.length, videos: videos.length, logo: !!sortie.logo_local}));
	fini(0);
} catch (e) { console.error('La visite n’a pas marché : ' + (e.message || e)); fini(1); }
