/**
 * Un nom que Clap ne connaît pas ne passe plus jamais sous silence (3.34).
 *
 * Une pièce du décor, un lieu, un émoji sans objet en relief : quand un plan demandait un nom qui n'existe pas, l'image gardait un trou, ou
 * montrait autre chose, et personne ne le disait. Chaque composant qui cherche un nom dans une liste le signale ici ; pendant un rendu,
 * outils/rendu.py lit ces lignes et les redit en français, avec les noms les plus proches (outils/objets.py). Hors d'un rendu, rien.
 */
import type React from 'react';
import {getInputProps, getRemotionEnvironment, useCurrentFrame} from 'remotion';

export const MARQUE_ABSENT = '[clap-absents]';
let film = 0;
const DITS = new Set<string>();

/** à poser avant tout le reste du film : la seconde que l'on dessine, pour dire à quel moment un nom manque */
export const Instant: React.FC = () => { film = useCurrentFrame() / 30; return null; };

/** `quoi` : le composant qui cherche ; `nom` : ce qu'on lui a demandé ; `mis` : ce qu'il montre à la place (sans lui, rien n'est dessiné) ; `parmi` : les noms permis */
export const signaler = (quoi: string, nom: unknown, mis?: string, parmi?: string[]) => {
	const cle = `${quoi}|${String(nom)}`; if (DITS.has(cle)) return; DITS.add(cle);
	// la couverture se refait après la vidéo, qui a déjà tout dit
	try { if (getRemotionEnvironment().isRendering && !(getInputProps() as {couverture?: boolean}).couverture) console.error(`${MARQUE_ABSENT} ${JSON.stringify({q: quoi, n: String(nom).slice(0, 80), t: Math.round(film * 10) / 10, ...(mis === undefined ? {} : {m: mis}), ...(parmi && parmi.length <= 80 ? {l: parmi} : {})})}`); } catch { /* jamais une panne du rendu à cause de cette ligne */ }
};

/** ce que la liste range sous ce nom ; un nom inconnu est signalé, et `defaut` prend sa place */
export const choisi = <T,>(quoi: string, liste: Record<string, T>, nom: string | null | undefined, defaut: string): T => {
	if (nom !== undefined && nom !== null && !liste[nom]) signaler(quoi, nom, defaut, Object.keys(liste));
	return liste[nom || defaut] || liste[defaut];
};
