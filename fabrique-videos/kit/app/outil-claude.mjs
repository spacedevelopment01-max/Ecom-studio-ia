// Clap — l'outil qui relie Clap au compte Claude du client, tenu à jour (3.34).
// Avant, il s'installait une fois, le jour de l'achat, et ne bougeait plus jamais : un Clap installé cet été montait encore les vidéos
// de Noël avec les modèles de l'été, alors que son abonnement donne droit aux nouveaux ; et un jour, Claude aurait refusé de
// travailler avec un outil trop vieux. Clap pose maintenant lui-même la version essayée avec lui : à côté de l'ancienne, vérifiée,
// puis échangée d'un coup quand il ne travaille pas. Jamais l'outil que le client s'est installé lui-même, jamais l'ancienne
// version retirée avant que la nouvelle ait répondu.
import fs from 'node:fs';
import path from 'node:path';

/** la version essayée avec ce Clap. À relever quand un nouveau modèle en demande une plus récente (Opus 5.6 : 2.1.354 au moins),
 *  après avoir fait une vraie vidéo avec elle */
export const VOULU = '2.1.358';
export const lireVersion = (t) => { const m = String(t || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1, 4).map(Number) : null; };
/** vrai si `a` est plus ancienne que `b` ; dans le doute (une version illisible), non : on ne télécharge jamais pour rien */
export const plusVieille = (a, b) => { const x = lireVersion(a), y = lireVersion(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
/** « It looks like your version of Claude Code (…) needs an update. A newer version (… or higher) is required to continue. » */
export const TROP_VIEUX = /version of Claude Code[^\n]{0,60}needs an update|newer version \([^)\n]{1,40}or higher\) is required/i;
const PLACE = 1.5e9, JOUR = 24 * 3600e3;   // la nouvelle version à côté de l'ancienne : environ 330 Mo, et de la marge

/** `lancer` et `tuer` : ceux du serveur ; `occupe()` : un travail se sert de l'outil en ce moment ; `pose()` : une installation des outils est en route */
export function tenirOutil({RACINE, WIN, lancer, tuer, journal, occupe, pose = () => false, maintenant = Date.now, place = null}) {
	const SYS = path.join(RACINE, 'systeme'), ICI = path.join(SYS, 'claude'), NEUF = path.join(SYS, 'claude-neuf'), AVANT = path.join(SYS, 'claude-avant'), CARNET = path.join(SYS, 'claude-essais.json');
	const prog = (d) => (WIN ? path.join(d, 'claude.cmd') : path.join(d, 'bin', 'claude')), cite = (x) => (WIN ? `"${x}"` : x);
	const la = (f) => { try { return fs.existsSync(f); } catch { return false; } };
	const oter = (d) => { try { fs.rmSync(d, {recursive: true, force: true, maxRetries: 3, retryDelay: 200}); } catch {} return !la(d); };
	const suivi = {etat: null, version: null, echange: false};
	let enRoute = null;
	const dire = (cmd, args, ms) => new Promise((ok) => { let o = '', p, t = null, fini = false; const fin = (code) => { if (fini) return; fini = true; clearTimeout(t); ok({code, dit: o}); };
		try { p = lancer(cmd, args); } catch (e) { o = String(e); return fin(-1); }
		t = setTimeout(() => { tuer(p); fin(-2); }, ms);
		try { p.stdin?.on('error', () => {}); p.stdin?.end(); } catch {}
		const lit = (b) => (o = (o + b).slice(-4000)); p.stdout?.on('data', lit); p.stderr?.on('data', lit); p.on('error', (e) => { lit(String(e)); fin(-1); }); p.on('close', fin); });
	/** la version que dit cet outil ; null s'il ne répond pas */
	const version = async (cmd) => { const r = await dire(cmd, ['--version'], 60000), v = r.code === 0 ? lireVersion(r.dit) : null; return v && v.join('.'); };
	const carnet = () => { try { return JSON.parse(fs.readFileSync(CARNET, 'utf8')) || {}; } catch { return {}; } };
	const noter = (x) => { try { fs.writeFileSync(CARNET, JSON.stringify(x)); } catch {} };
	const libre = () => { try { if (place) return place(); const s = fs.statfsSync(SYS); return s.bavail * s.bsize; } catch { return Infinity; } };
	/** un ordinateur éteint au milieu de l'échange : l'ancienne version reprend sa place ; les restes s'en vont */
	function ranger() {
		if (!la(SYS)) return;
		if (!la(ICI) && la(prog(AVANT))) { try { fs.renameSync(AVANT, ICI); journal('outil Claude : l’ancienne version a repris sa place'); } catch {} }
		if (la(prog(ICI)) && la(AVANT)) oter(AVANT);
	}
	/** met la nouvelle version à la place de l'ancienne, d'un coup ; -> 'faite', 'attend' (l'outil sert, ou Windows tient un fichier) ou 'echec' */
	async function echanger(voulue) {
		if (occupe() || pose() || suivi.echange) return 'attend';
		suivi.echange = true;   // le chef ne lance rien tant que la nouvelle version n'a pas répondu à sa place
		try {
			if (la(AVANT) && !oter(AVANT)) return 'attend';
			try { if (la(ICI)) fs.renameSync(ICI, AVANT); } catch { return 'attend'; }
			try { fs.renameSync(NEUF, ICI); } catch { try { if (la(AVANT)) fs.renameSync(AVANT, ICI); } catch {} return 'attend'; }
			const v = await version('claude');
			if (v === voulue) { suivi.version = v; noter({}); journal('outil Claude : version', v, 'en place'); oter(AVANT); return 'faite'; }
			journal('outil Claude : la nouvelle version ne répond pas à sa place (', v || 'rien', '), l’ancienne revient');
			try { if (la(AVANT)) { fs.renameSync(ICI, NEUF); fs.renameSync(AVANT, ICI); oter(NEUF); } else oter(ICI); } catch (e) { journal('outil Claude :', String(e).slice(0, 200)); }
			return 'echec';
		} finally { suivi.echange = false; }
	}
	async function faire(force) {
		if (!la(SYS)) return 'pas_ici';   // la copie de travail du vendeur : rien à tenir à jour
		if (pose()) return 'attend';
		ranger();
		// une nouvelle version déjà posée à côté et vérifiée (Clap travaillait, ou s'est fermé avant l'échange)
		const posee = la(prog(NEUF)) ? await version(cite(prog(NEUF))) : null, actuelle = await version('claude'); suivi.version = actuelle;
		if (posee && (!actuelle || plusVieille(actuelle, posee))) return echanger(posee);
		if (!actuelle) return 'absent';   // il ne répond pas du tout : c'est le travail de la réparation (reparerClaude)
		if (!force && !plusVieille(actuelle, VOULU)) { if (la(NEUF)) oter(NEUF); return 'a_jour'; }
		// un essai par jour ; après trois essais ratés, un par semaine ; après six, plus rien pour cette version-là (jamais des centaines de
		// mégaoctets téléchargés en boucle). Claude refuse l'ancienne version : toutes les 30 minutes, tant qu'il le faut
		const c = carnet(), memes = c.voulu === (force ? 'latest' : VOULU) ? c : {}, age = maintenant() - (memes.quand || 0);
		if (memes.quand && ((!force && (memes.n || 0) >= 6) || age < (force ? 30 * 60000 : (memes.n || 0) >= 3 ? 7 * JOUR : JOUR))) return 'plus_tard';
		if (libre() < PLACE) { noter({voulu: force ? 'latest' : VOULU, n: memes.n || 0, quand: maintenant()}); journal('outil Claude : pas assez de place sur le disque pour la nouvelle version'); return 'place'; }
		noter({voulu: force ? 'latest' : VOULU, n: (memes.n || 0) + 1, quand: maintenant()});
		journal('outil Claude : version', actuelle, '; je prépare la', force ? 'plus récente' : VOULU);
		if (!oter(NEUF)) return 'attend';
		const r = await dire('npm', ['install', '-g', '--loglevel=error', '--no-progress', '--no-update-notifier', '--no-fund', '--no-audit', '--include=optional', '--ignore-scripts=false', '--fetch-retries=5', '--fetch-timeout=600000', '--prefix', cite(NEUF), '@anthropic-ai/claude-code@' + (force ? 'latest' : VOULU)], 40 * 60000);
		let v = r.code === 0 ? await version(cite(prog(NEUF))) : null;
		// la réparation prévue par l'outil lui-même quand npm n'a pas lancé son programme d'installation
		if (r.code === 0 && !v) { const f = path.join(NEUF, ...(WIN ? [] : ['lib']), 'node_modules', '@anthropic-ai', 'claude-code', 'install.cjs'); if (la(f)) { await dire('node', [cite(f)], 10 * 60000); v = await version(cite(prog(NEUF))); } }
		if (!v || (!force && v !== VOULU) || (force && !plusVieille(actuelle, v))) { journal('outil Claude : la nouvelle version n’a pas pu se poser, je garde l’ancienne', r.dit.trim().slice(-300)); oter(NEUF); return 'echec'; }
		return echanger(v);
	}
	/** une seule mise à niveau à la fois ; `force` : Claude refuse la version d'aujourd'hui, la plus récente est posée tout de suite */
	function verifier({force = false} = {}) {
		if (enRoute) return enRoute;
		suivi.etat = 'en_cours';
		return (enRoute = faire(force).catch((e) => { journal('outil Claude :', String(e).slice(0, 300)); return 'echec'; }).then((r) => { suivi.etat = r; return r; }).finally(() => { enRoute = null; }));
	}
	return {verifier, ranger, suivi};
}
