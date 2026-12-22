// Le coffre des recettes : les consignes de Clap (CLAUDE.md, recettes/, consignes des nouveautés) rangées chiffrées dans
// les paquets vendus, et ouvertes EN MÉMOIRE seulement, au moment où Claude en a besoin. Rien en clair n'est écrit sur le disque.
// - recettes.clap : les textes (JSON compressé), chiffrés en AES-256-GCM avec une clé tirée au hasard à chaque paquet ; cette
//   clé est elle-même enfermée une fois par offre qui a le droit de l'ouvrir (Créateur : les deux offres ; Pilote : Pilote).
// - La clé d'une offre se tire du code ET du secret de l'offre, que seul le service des licences donne à une licence active
//   (rangé scellé à cet ordinateur dans donnees/licence.json). Une copie sans licence active ne peut donc pas les ouvrir.
// - Copie personnelle du vendeur (bash emballer.sh --perso) : les recettes restent en clair, ce fichier les lit telles quelles.
// Lancé seul (par emballer.sh) : node app/coffre.mjs sceller <sortie> '<offres en JSON>' < textes.json
//                                 node app/coffre.mjs empreinte <identifiant d'offre>
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const MAGIE = Buffer.from('CLAPR2');
// le sel du code : jamais écrit d'un bloc
const SEL = () => { const a = [0x63, 0x6c, 0x61, 0x70], b = [17, 203, 88, 41, 250, 9, 133, 77, 190, 12, 61, 224], c = 'pellicule'.split('').map((x, i) => x.charCodeAt(0) ^ (i * 29 + 7));
	return crypto.createHash('sha256').update(Buffer.from(a)).update(Buffer.from(b.map((x, i) => x ^ c[i % c.length]))).update(Buffer.from(c.reverse())).digest(); };
/** la clé d'une offre (secret de l'offre ou de la nouveauté ; '' = paquet sans licence, à ne pas vendre) */
export const cleOffre = (offre) => Buffer.from(crypto.hkdfSync('sha256', SEL(), Buffer.from('bande-son'), Buffer.from('recettes|' + String(offre || '')), 32));
/** ce qui se range dans licence-config.json à la place de l'identifiant d'une offre : il permet de la reconnaître, pas de l'ouvrir */
export const empreinteOffre = (offre) => crypto.createHash('sha256').update('clap-offre|' + String(offre || '')).digest('hex');

function enfermer(cle, donnees) {
	const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', cle, iv);
	const x = Buffer.concat([c.update(donnees), c.final()]);
	return Buffer.concat([iv, c.getAuthTag(), x]);
}
function ouvrirBloc(cle, b) {
	const d = crypto.createDecipheriv('aes-256-gcm', cle, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
	return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}
/** textes {nom: texte} -> le fichier chiffré, ouvrable par chacune des offres */
export function sceller(textes, offres) {
	const cle = crypto.randomBytes(32), corps = enfermer(cle, zlib.gzipSync(Buffer.from(JSON.stringify(textes), 'utf8')));
	const portes = offres.map((o) => enfermer(cleOffre(o), cle));   // 12 + 16 + 32 = 60 octets chacune
	return Buffer.concat([MAGIE, Buffer.from([portes.length]), ...portes, corps]);
}
/** le fichier chiffré + la clé d'une offre -> {nom: texte}, ou null si cette clé ne l'ouvre pas */
export function ouvrir(b, cleO) {
	if (!b || b.length < 7 || !b.subarray(0, 6).equals(MAGIE) || !cleO) return null;
	const n = b[6]; let p = 7, cle = null;
	for (let i = 0; i < n; i++, p += 60) { try { cle = ouvrirBloc(cleO, b.subarray(p, p + 60)); break; } catch {} }
	if (!cle) return null;
	try { return JSON.parse(zlib.gunzipSync(ouvrirBloc(cle, b.subarray(7 + n * 60))).toString('utf8')); } catch { return null; }
}
/** l'identifiant d'une offre, scellé à un ordinateur (son empreinte) : illisible ailleurs */
const cleOrdi = (empreinte) => Buffer.from(crypto.hkdfSync('sha256', SEL(), Buffer.from(String(empreinte)), Buffer.from('sceau'), 32));
export const sceller1 = (texte, empreinte) => enfermer(cleOrdi(empreinte), Buffer.from(String(texte), 'utf8')).toString('base64');
export function desceller1(s, empreinte) { try { return ouvrirBloc(cleOrdi(empreinte), Buffer.from(String(s), 'base64')).toString('utf8'); } catch { return null; } }

/** 3.33 : « recettes/categories/<sujet>.md », la fiche d'UN sujet, tirée de recettes/categories.md : sa ligne, où chercher sa
 *  pépite, sa règle et les règles de tous les sujets. Écrire une vidéo ne demande plus de relire les 52. « libre » : les sujets
 *  que le client a écrits lui-même. Rend null pour un sujet inconnu. */
export function ficheSujet(categories, id, reperes = '') {
	const parties = String(categories || '').split(/^(?=## )/m), partie = (titre) => (parties.find((p) => p.startsWith('## ' + titre)) || '');
	const corps = (p) => p.split('\n').slice(1).join('\n').trim();
	const communes = '## Les règles pour tous les sujets\n\n' + corps(partie('Les règles pour tous les sujets'));
	if (id === 'libre') { const l = partie('Les sujets libres'); return l ? `# ${l.slice(3).trim()}\n\n${communes}\n` : null; }
	const ligne = parties.join('').split('\n').find((l) => l.startsWith(`| \`${id}\` |`));
	if (!ligne) return null;
	const [, , nom, quoi, formes, musique] = ligne.split('|').map((x) => x.trim());
	// l'entrée « - `id`, `id2` : … » du sujet, avec ses lignes en retrait
	const entree = (p) => {
		const L = p.split('\n'), i = L.findIndex((l) => { const m = l.match(/^- ((?:`[a-z]+`(?:, )?)+) : /); return !!m && m[1].includes('`' + id + '`'); });
		if (i < 0) return '';
		let j = i + 1; while (j < L.length && /^ {2}\S/.test(L[j])) j++;
		return [L[i].replace(/^- .*? : /, ''), ...L.slice(i + 1, j).map((x) => x.slice(2))].join('\n');
	};
	// ce qui a déjà cartonné sur ce sujet (recettes/reperes-thematiques.md) : la recherche de la carte de la demande part de là
	const R = String(reperes || '').split('\n').find((l) => l.startsWith(`| \`${id}\` |`))?.split(' | ').map((x) => x.replace(/^\||\|$/g, '').trim());
	const deja = R ? `## Ce qui a déjà cartonné (un point de départ pour la carte de la demande, jamais une preuve ni un chiffre à citer)\n\n${R[1]}. La forme qui marche : ${R[2]}. Demande : ${R[3]}.\n\n` : '';
	const maj = (t) => t.replace(/^(\**)(\p{L})/u, (_, g, l) => g + l.toUpperCase()), pepite = entree(partie('Où chercher la pépite')), regle = entree(partie('Les règles, sujet par sujet'));
	return `# ${nom} (\`${id}\`)\n\n${maj(quoi)}. Formes qui marchent : ${formes}. Musique composée : ${musique}.\n\n## Où chercher la pépite\n\n${maj(pepite)}\n\n`
		+ `## La règle de ce sujet\n\n${regle ? maj(regle) : 'Aucune règle à lui : celles de tous les sujets, ci-dessous.'}\n\n${deja}${communes}\n`;
}

/** Les recettes que Claude lit : en clair sur le disque (copie du vendeur), sinon dans recettes.clap (paquets vendus).
 *  cle() rend la clé de l'offre active (null sans licence active) ; modules() la liste des nouveautés actives, et
 *  cleModule(id) la clé de chacune. Les noms acceptés : « CLAUDE.md », « recettes/ecriture.md », « ecriture », « styles/peur »,
 *  « modules/3d/consignes.md », et « recettes/categories/<sujet>.md » pour la fiche d'un seul sujet. */
export function creerRecettes({RACINE, cle, modules, cleModule}) {
	const F = path.join(RACINE, 'recettes.clap');
	let cache = {cle: null, mtime: 0, textes: null};
	// en clair : CLAUDE.md ou au moins une recette .md sur le disque (un dossier recettes/ vidé par une mise à jour ne compte pas)
	// 3.29 : jamais dans une copie vendue (celle qui a app/licence-config.json), et un CLAUDE.md seul ne compte plus quand les
	// recettes chiffrées sont là : un CLAUDE.md apparu dans le dossier (écrit par Claude, ou copié par le client) faisait lire
	// les recettes sur le disque, où il n'y en a aucune, et tout le travail s'arrêtait sans un mot.
	const vendu = (() => { try { return JSON.parse(fs.readFileSync(path.join(RACINE, 'app', 'licence-config.json'), 'utf8')) !== null; } catch { return false; } })();
	const recettesSurDisque = () => { try { return fs.readdirSync(path.join(RACINE, 'recettes')).some((f) => f.endsWith('.md')); } catch { return false; } };
	const enClair = () => !vendu && (recettesSurDisque() || (fs.existsSync(path.join(RACINE, 'CLAUDE.md')) && !fs.existsSync(F)));
	function chiffrees() {
		let st; try { st = fs.statSync(F); } catch { return null; }
		const k = cle(); if (!k) return null;
		if (cache.textes && cache.mtime === st.mtimeMs && cache.cle.equals(k)) return cache.textes;
		const t = ouvrir(fs.readFileSync(F), k); cache = {cle: k, mtime: st.mtimeMs, textes: t}; return t;
	}
	const lireClair = (r) => { try { return fs.readFileSync(path.join(RACINE, ...r.split('/')), 'utf8'); } catch { return null; } };
	function consignesModule(id) {
		const dm = path.join(RACINE, 'modules', id);
		try { return fs.readFileSync(path.join(dm, 'consignes.md'), 'utf8'); } catch {}
		try { const t = ouvrir(fs.readFileSync(path.join(dm, 'consignes.clap')), cleModule(id)); return t?.[`modules/${id}/consignes.md`] ?? null; } catch { return null; }
	}
	function noms() {
		const L = [];
		if (enClair()) {
			if (fs.existsSync(path.join(RACINE, 'CLAUDE.md'))) L.push('CLAUDE.md');
			for (const d of ['recettes', 'recettes/styles']) { try { for (const f of fs.readdirSync(path.join(RACINE, ...d.split('/'))).sort()) if (f.endsWith('.md')) L.push(`${d}/${f}`); } catch {} }
		} else L.push(...Object.keys(chiffrees() || {}));
		for (const id of modules()) if (consignesModule(id) !== null) L.push(`modules/${id}/consignes.md`);
		return [...new Set(L)];
	}
	function normaliser(nom) {
		let n = String(nom || '').trim().replace(/\\/g, '/').replace(/^\.?\//, '');
		if (!n) return [];
		if (!/\.md$/i.test(n)) n += '.md';
		if (/^claude\.md$/i.test(n)) return ['CLAUDE.md'];
		if (n.startsWith('recettes/') || n.startsWith('modules/')) return [n];
		if (n.startsWith('styles/')) return ['recettes/' + n];
		return [`recettes/${n}`, `recettes/styles/${n}`];
	}
	/** le texte d'une recette, ou null */
	function texte(nom) {
		for (const n of normaliser(nom)) {
			if (/(^|\/)\.\.(\/|$)/.test(n)) return null;
			const sujet = n.match(/^recettes\/categories\/([a-z]+)(?::[^/]*)?\.md$/);   // « libre:peche » : un sujet écrit par le client
			if (sujet) { const f = ficheSujet(texte('recettes/categories.md'), sujet[1], texte('recettes/reperes-thematiques.md')); if (f) return f; continue; }
			const m = n.match(/^modules\/([a-z0-9-]{2,40})\/consignes\.md$/);
			if (m) { if (!modules().includes(m[1])) return null; const t = consignesModule(m[1]); if (t !== null) return t; continue; }
			if (enClair()) { const t = lireClair(n); if (t !== null) return t; continue; }
			const t = chiffrees()?.[n]; if (typeof t === 'string') return t;
		}
		return null;
	}
	/** 'clair' (copie du vendeur), 'ok' (ouvertes avec la licence), 'fermees' (pas de licence active, ou licence à revérifier) ou 'absentes' */
	function etat() { if (enClair()) return 'clair'; if (!fs.existsSync(F)) return 'absentes'; return chiffrees() ? 'ok' : 'fermees'; }
	/** CLAUDE.md, à passer à Claude avec chaque consigne quand il n'est pas sur le disque (sinon Claude le lit tout seul) */
	// 3.29 : hors de la copie du vendeur, les vraies consignes sont toujours passées, même si un CLAUDE.md traîne sur le disque
	const consignesClaude = () => (enClair() && fs.existsSync(path.join(RACINE, 'CLAUDE.md')) ? null : texte('CLAUDE.md'));
	return {texte, noms, etat, consignesClaude};
}

// ——— lancé seul, par emballer.sh ———
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [action, a, b] = process.argv.slice(2);
	if (action === 'empreinte') { console.log(empreinteOffre(a)); process.exit(0); }
	if (action === 'sceller') {
		const textes = JSON.parse(fs.readFileSync(0, 'utf8')), offres = JSON.parse(b);
		const f = sceller(textes, offres);
		for (const o of offres) if (!ouvrir(f, cleOffre(o))) { console.error('Le coffre ne s’ouvre pas : rien n’est écrit.'); process.exit(1); }
		fs.writeFileSync(a, f); console.log(`${Object.keys(textes).length} textes scellés pour ${offres.length} offre(s)`); process.exit(0);
	}
	console.error('Usage : node app/coffre.mjs sceller <sortie> <offres JSON> < textes.json  |  node app/coffre.mjs empreinte <offre>'); process.exit(1);
}
