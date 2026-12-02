// Le niveau des bruitages et des sons des jeux : dans une vidéo avec voix, un quart plus bas (environ -2,5 dB), pour que la voix
// passe toujours devant (demande du propriétaire, 2 décembre 2026 : « un peu, mais pas de beaucoup »). Sans voix, inchangé.
import minutage from './courante/minutage.json';

const AVEC_VOIX = ((minutage as {mots?: unknown[]}).mots || []).length > 0;
export const NIVEAU_SONS = AVEC_VOIX ? 0.75 : 1;
