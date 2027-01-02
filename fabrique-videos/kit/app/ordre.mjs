// L'ordre du travail (3.37). Deux règles du propriétaire (2 janvier 2027), écrites ici et nulle part ailleurs :
//   1. « Clap ne doit faire que les vidéos du jour ou du lendemain au plus tard, jamais les autres avant »
//   2. « Tant qu'une vidéo n'est pas complètement finie, il n'en attaque pas d'autre »
// Le chef d'orchestre (serveur.mjs) et Pilote (auto.mjs) demandent ici avant de lancer quoi que ce soit ; la page affiche la raison
// (attente). Une vidéo est finie quand elle est montée et que le contrôleur l'a validée (ou que le client l'a acceptée).
// Ce qui ne bloque jamais les autres : une vidéo arrêtée par le client, en erreur, ou « À revoir » (elle attend sa décision), et une
// vidéo prévue plus tard (elle attend sa veille).
/** ces demandes commencent une nouvelle vidéo */
export const NEUVES = new Set(['nouvelle_video', 'traduire']);
/** ces demandes fabriquent ou refont une vidéo qui existe (le reste, choisir une accroche ou écouter une voix, se fait à côté) */
export const FABRIQUE = new Set(['payer_voix', 'monter', 'corriger', 'refaire_debut', 'message', 'autre_musique', 'rejouer_phrase']);
/** une vidéo écrite qui attend « Je fabrique la voix » retient les suivantes de sa chaîne une journée, pas plus */
export const ATTENTE_CLIENT_MAX = 24 * 3600e3;
/** rien ne travaille et la vidéo à finir n'avance pas : au bout de ce temps, elle est mise de côté (jamais toute la chaîne arrêtée) */
export const SANS_AVANCER_MAX = 15 * 60000;

const entier = (x) => (x === null || x === undefined || x === '' || !Number.isInteger(Number(x)) ? null : Number(x));
const titreDe = (e, d) => (d?.video && e.videos?.[d.video]?.titre) || d?.sujet || (e.idees || []).find((x) => x.id === d?.idee)?.titre || null;
const deVideo = (d) => NEUVES.has(d.type) || (!!d.video && FABRIQUE.has(d.type));

/** ctx = {P, lire, liste, controleOk, jourAujourdhui, creneauDe, postes: () => les postes ouverts, maintenant?} */
export function installerOrdre(ctx) {
	const {P, lire, liste, controleOk, jourAujourdhui, creneauDe, postes} = ctx;
	const maintenant = () => (ctx.maintenant ? ctx.maintenant() : Date.now());
	const calees = new Map();   // les vidéos mises de côté parce qu'elles n'avançaient plus
	let guet = null;

	// ——— le jour ———
	/** le jour (du programme) où sort cette vidéo, ou null si elle n'en a pas */
	function jourVideo(e, v) {
		const j = entier(v?.publier?.jour) ?? entier((e.plan || []).find((x) => x && x.faite === v?.id && !x.supprimee)?.jour);
		if (j !== null || !v?.serie?.id || !(Number(v.serie.partie) > 1)) return j;
		return jourPartie(e, v);   // une série écrite en entier par un Clap d'avant 3.37 : ses parties n'ont pas encore leur jour
	}
	/** la partie d'une série écrite à la main : le lendemain de la précédente */
	function jourPartie(e, d) {
		const avant = Object.values(e.videos || {}).find((w) => w.serie?.id === d.serie.id && Number(w.serie.partie) === Number(d.serie.partie) - 1);
		const j = avant ? jourVideo(e, avant) : null;
		return j === null ? null : j + 1;
	}
	/** le jour d'une demande : celui de sa case du programme (même déplacée depuis), sinon le sien ; null = demandée par le client, pour maintenant */
	function jourDemande(e, d) {
		if (d.type === 'nouvelle_video') {
			const i = entier(d.plan), x = i === null ? null : e.plan?.[i];
			if (x && !x.supprimee && entier(x.jour) !== null) return entier(x.jour);
			if (entier(d.jour) !== null) return entier(d.jour);
			if (d.source === 'serie' && d.serie?.id) return jourPartie(e, d);
			// les premières vidéos d'une chaîne, lancées d'un coup : chacune attend la veille de sa première heure libre
			if (d.source === 'bande_annonce' && e.plan_debut) { try { return creneauDe(JSON.parse(JSON.stringify(e)), {}).jour; } catch { return null; } }
			return null;
		}
		if (!d.video || !FABRIQUE.has(d.type)) return null;
		const v = e.videos?.[d.video];
		return !v || P.clapMontee(v) ? null : jourVideo(e, v);   // une vidéo déjà montée se corrige et se finit, quel que soit son jour
	}
	/** plus loin que demain */
	const loin = (e, j) => j !== null && !!e.plan_debut && j > jourAujourdhui(e) + 1;
	/** trop tôt pour cette demande (une écriture déjà commencée, puis coupée, se termine : elle n'est pas laissée en plan) */
	const tropTot = (e, d) => !(NEUVES.has(d.type) && d.lancements > 0) && loin(e, jourDemande(e, d));
	/** l'ordre des jours : aujourd'hui (en retard), demain, un jour passé, puis sans jour */
	const rangJour = (e, j) => { if (j === null || !e.plan_debut) return 3; const k = j - jourAujourdhui(e); return k === 0 ? 0 : k === 1 ? 1 : k < 0 ? 2 : 4; };

	// ——— la suite d'une série attend que la partie d'avant soit finie ———
	function partieAvant(c, e, d) {
		if (!(d.type === 'nouvelle_video' && d.source === 'serie' && d.serie?.id && Number(d.serie.partie) > 1)) return null;
		const w = Object.values(e.videos || {}).find((x) => x.serie?.id === d.serie.id && Number(x.serie.partie) === Number(d.serie.partie) - 1);
		if (!w) return {titre: null};
		// (arrêtée, en erreur ou « À revoir » : c'est au client de décider, la page le dit)
		return finie(c, w) ? null : {titre: w.titre || null, id: w.id, ...(w.arretee || ['bloquee', 'erreur'].includes(w.controle?.statut) ? {decide: true} : {})};
	}

	// ——— où en est une vidéo ———
	const finie = (c, v) => !!(v.publiee || v.diffusion || (v.publication_auto && v.publication_auto.statut !== 'erreur') || (P.clapMontee(v) && controleOk(c, v)));
	const dernierTravail = (e, id) => Math.max(0, ...(e.demandes || []).filter((d) => d.video === id).map((d) => Date.parse(d.lancee || d.quand || '') || 0));
	/** 'clap' : Clap a encore du travail dessus ; 'toi' : sa voix attend d'être lancée ; null : finie, mise de côté, ou pas pour tout de suite */
	function etatVideo(c, e, v) {
		const D = P.clapDemandesVideo(e, v.id).filter((d) => deVideo(d) && d.type !== 'traduire');   // une traduction fabrique une autre vidéo : celle-ci n'en dépend pas
		if (D.length) return D.some((d) => d.statut === 'en_cours' || !tropTot(e, d)) ? 'clap' : null;
		if (finie(c, v) || v.arretee) return null;
		if (P.clapMontee(v)) return ['bloquee', 'erreur'].includes(v.controle?.statut) ? null : 'clap';
		if (loin(e, jourVideo(e, v))) return null;
		// écrite : sa voix reste à lancer (ou son prix se calcule, ou le client en choisit encore l'accroche)
		if (P.clapCase(v, false) !== 1 || P.clapSansVoix(v)) return null;
		const der = (e.demandes || []).filter((d) => d.video === v.id && deVideo(d) && d.type !== 'traduire').pop();
		if (der && ['erreur', 'annulee', 'arretee'].includes(der.statut)) return null;
		return maintenant() - dernierTravail(e, v.id) < ATTENTE_CLIENT_MAX ? 'toi' : null;
	}

	/** la photo du moment : la vidéo à finir d'abord (`tete`, ou null), et par chaîne celle qui attend sa voix (`toi`) */
	function photo() {
		const L = [], toi = new Map(), vus = new Set(), E = new Map(), ouverts = [...postes()].map((p) => p.travail).filter(Boolean);
		for (const c of liste().comptes) E.set(c.id, lire(c.id));
		const mettre = (c, e, {d, v, marche}) => {
			const cle = `${c}/${v ? v.id : 'demande ' + d.id}`; if (vus.has(cle)) return; vus.add(cle);
			const depuis = v ? dernierTravail(e, v.id) : Date.parse(d.lancee || d.quand || '') || 0;
			L.push({cle: `${cle}@${depuis}`, compte: c, demande: d?.id || null, video: v?.id || null, titre: v?.titre || titreDe(e, d),
				marche: !!marche, avance: v ? (P.clapMontee(v) ? 3 : P.clapCase(v, false)) : 0, rang: rangJour(e, v ? jourVideo(e, v) : jourDemande(e, d)), depuis});
		};
		// 1. ce sur quoi Clap travaille en ce moment (une demande qui démarre n'est pas encore « en cours » dans l'état)
		for (const t of ouverts) { const e = E.get(t.compte); if (!e) continue;
			if (t.type !== 'controle' && !deVideo(t)) continue;
			const d = (e.demandes || []).find((x) => x.id === t.id), v = NEUVES.has(t.type) && t.type !== 'nouvelle_video' ? null : e.videos?.[t.video || d?.video];
			if (v || d) mettre(t.compte, e, {d, v, marche: true}); }
		for (const [c, e] of E) {
			// 2. une vidéo commencée puis coupée avant d'être créée (Clap fermé, limite du forfait) : elle passe avant une nouvelle
			for (const d of e.demandes || []) if (NEUVES.has(d.type) && P.clapPendante(d) && (d.statut === 'en_cours' || d.lancements > 0) && !(d.type === 'nouvelle_video' && d.video) && (d.statut === 'en_cours' || !tropTot(e, d))) mettre(c, e, {d});
			// 3. les vidéos pas finies
			for (const v of Object.values(e.videos || {})) { if (!v || typeof v !== 'object' || !v.id) continue;
				const q = etatVideo(c, e, v); if (q === 'clap') mettre(c, e, {v}); else if (q === 'toi' && !toi.has(c)) toi.set(c, {video: v.id, titre: v.titre || null}); }
		}
		L.sort((a, b) => b.marche - a.marche || b.avance - a.avance || a.rang - b.rang || a.depuis - b.depuis);
		return {tete: L.find((x) => x.marche || !calees.has(x.cle)) || null, toi, marche: L.filter((x) => x.marche)};
	}

	const estLaTete = (t, d) => t.compte === d.compte && (t.demande === d.id || (!!d.video && t.video === d.video && d.type !== 'traduire'));
	/** ce qui retient une demande : null (elle peut partir), {quoi: 'veille', jour}, {quoi: 'partie', titre}, {quoi: 'finir', titre, video, compte}
	 *  (Clap finit d'abord celle-là) ou {quoi: 'toi', titre, video} (celle-là attend que le client lance sa voix) */
	function retient(d, f = photo(), e = lire(d.compte)) {
		if (!deVideo(d)) return null;
		if (tropTot(e, d)) return {quoi: 'veille', jour: jourDemande(e, d)};
		const p = partieAvant(d.compte, e, d); if (p) return {quoi: 'partie', ...p};
		if (f.tete && !estLaTete(f.tete, d)) return {quoi: 'finir', titre: f.tete.titre, video: f.tete.video, compte: f.tete.compte};
		if (!f.tete && NEUVES.has(d.type) && f.toi.has(d.compte)) return {quoi: 'toi', ...f.toi.get(d.compte)};
		return null;
	}
	/** la prochaine demande à lancer parmi celles qui peuvent partir : l'ordre d'arrivée, et entre plusieurs nouvelles vidéos, celle du jour d'abord */
	function prochaine(L) {
		const d = L[0]; if (!d || !NEUVES.has(d.type)) return d || null;
		const rang = (x) => { const e = lire(x.compte), j = jourDemande(e, x); return j === null ? 0 : rangJour(e, j); };
		return L.filter((x) => NEUVES.has(x.type)).map((x, i) => ({x, i, r: rang(x)})).sort((a, b) => a.r - b.r || a.i - b.i)[0].x;
	}
	/** ce que la page affiche : ce qui la retient, ou la vidéo de la file qui passera avant elle (elle n'a pas encore démarré) */
	function attente(d, f = photo(), e = lire(d.compte)) {
		const r = retient(d, f, e); if (r || !NEUVES.has(d.type) || d.statut !== 'en_attente') return r;
		const L = []; for (const c of liste().comptes) { const x = c.id === d.compte ? e : lire(c.id); for (const y of x.demandes || []) if (y.statut === 'en_attente' && deVideo(y)) L.push({...y, compte: c.id}); }
		const p = prochaine(L.filter((y) => !retient(y, f)).sort((x, y) => String(x.quand || '').localeCompare(String(y.quand || ''))));
		return p && p.id !== d.id ? {quoi: 'finir', titre: titreDe(lire(p.compte), p), video: p.video || null, compte: p.compte} : null;
	}
	/** Pilote peut-il lancer la voix de cette vidéo maintenant ? */
	function peutContinuer(c, v) {
		const e = lire(c); if (loin(e, jourVideo(e, v))) return false;
		const f = photo(); return !f.tete || (f.tete.compte === c && f.tete.video === v.id);
	}
	/** le contrôleur peut-il relire cette vidéo ? Jamais pendant que Clap en fabrique une autre */
	const peutControler = (c, id, f = photo()) => !f.marche.some((x) => !(x.compte === c && x.video === id));
	/** jamais toute une chaîne arrêtée par une vidéo qui n'avance plus : libre = Clap pourrait travailler, et rien ne tourne */
	function veiller(libre, f = photo()) {
		if (!libre || !f.tete || f.tete.marche) { guet = null; return null; }
		// le temps où Clap ne pouvait pas travailler (limite du forfait, compte à relier, ordinateur en veille) ne compte pas
		if (guet?.cle !== f.tete.cle || maintenant() - guet.vu > 60000) { guet = {cle: f.tete.cle, depuis: maintenant(), vu: maintenant()}; return null; }
		guet.vu = maintenant();
		if (guet.vu - guet.depuis < SANS_AVANCER_MAX) return null;
		calees.set(f.tete.cle, maintenant()); guet = null; return f.tete;
	}
	return {photo, retient, attente, prochaine, peutContinuer, peutControler, veiller, tropTot, jourDemande, jourVideo, rangJour, loin};
}
