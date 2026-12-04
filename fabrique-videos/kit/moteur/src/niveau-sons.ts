// Le niveau des sons sous la voix.
// - Les bruitages et les sons des jeux : dans une vidéo avec voix, un quart plus bas (environ -2,5 dB), pour que la voix passe
//   toujours devant (demande du propriétaire, 2 décembre 2026 : « un peu, mais pas de beaucoup »). Sans voix, inchangé.
// - L'ambiance des histoires qui font peur (vent, vagues : en boucle, tout le plan) : avec une voix, environ 18 dB sous elle
//   dans les blancs et 24 dB quand elle parle (4 décembre 2026 : mesurée à 4 ou 5 dB seulement sous la voix, on l'entendait
//   presque autant qu'elle, « la musique et les sons passent presque au-dessus de la voix »).
// - Le réglage du client (salle de montage, « Musique » et « Bruitages » : 1 = normal, 0 = coupé, 1,5 au plus).
import minutage from './courante/minutage.json';
import config from './courante/config.json';

type Mot = {s: number; e: number};
const MOTS = ((minutage as {mots?: Mot[]}).mots || []);
const AVEC_VOIX = MOTS.length > 0;
export const NIVEAU_SONS = AVEC_VOIX ? 0.75 : 1;
export const NIVEAU_AMBIANCE = AVEC_VOIX ? 0.14 : 1;
const N = ((config as {niveaux?: {musique?: number; bruitages?: number}}).niveaux) || {};
const borne = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1.5, x)) : 1);
export const REGLAGE_MUSIQUE = borne(N.musique);
export const REGLAGE_BRUITAGES = borne(N.bruitages);

// les moments où la voix parle (mots réunis quand le blanc entre eux fait moins de 0,35 s)
const PAROLE: [number, number][] = [];
MOTS.forEach((m) => { const p = PAROLE[PAROLE.length - 1]; if (p && m.s - p[1] < 0.35) p[1] = Math.max(p[1], m.e); else PAROLE.push([m.s, m.e]); });
/** le facteur d'un son de fond à l'instant t (secondes) : 1 dans les blancs, `bas` pendant la parole, avec des pentes de 0,25 s */
export const sousLaVoix = (t: number, bas: number) => {
	let k = 1;
	for (const [a, b] of PAROLE) {
		const deb = a - 0.1, fin = b + 0.15;
		if (t >= deb - 0.25 && t <= fin + 0.25) {
			const x = t < deb ? (deb - t) / 0.25 : t > fin ? (t - fin) / 0.25 : 0;
			k = Math.min(k, bas + (1 - bas) * Math.min(1, x));
		}
	}
	return k;
};
