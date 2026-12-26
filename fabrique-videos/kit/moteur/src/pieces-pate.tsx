// Les choses prêtes à poser dans un dessin (3.34) : <PiecePate nom="canape" x={540} y={1330} s={0.8} c="#d9573b" t={t} />, dans un <Plan>, un <Decor…> ou un <Argile>.
// Dessinées en SVG puis sculptées comme le reste (pâte, feutrine, laine, bois, papier, vinyle) : n'importe quelle couleur, n'importe quelle taille, sans image à charger.
// (`x`, `y`) = là où la chose touche le sol ; pour ce qui pend ou s'accroche (cadre, horloge, fenetre, miroir, nuage, soleil, lune, etoile, tableau_noir, outils) : son milieu ;
// `suspension`, `hotte`, `placard`, `banniere`, `projecteur`, `rideau` : leur attache. À l'échelle 1, une personne debout fait 600 pixels.
import React from 'react';
import {PIECES_DEHORS, PIECES_NATURE, type EtatPiece, type FichePiece} from './pieces-pate-dehors';
import {PIECES_DEDANS} from './pieces-pate-dedans';

export const PIECES_PATE: Record<string, FichePiece> = {...PIECES_NATURE, ...PIECES_DEHORS, ...PIECES_DEDANS};
export type {EtatPiece};
export const PiecePate: React.FC<{nom: string; x?: number; y?: number; s?: number; miroir?: boolean; r?: number; c?: string; c2?: string; etat?: EtatPiece; t?: number}> = ({nom, x = 0, y = 0, s = 1, miroir, r = 0, c, c2, etat, t = 0}) => {
	const p = PIECES_PATE[nom]; if (!p) return null;
	return <g transform={`translate(${x} ${y})${r ? ` rotate(${r})` : ''} scale(${miroir ? -s : s} ${s})`}>{p.d({t, c: c || p.c, c2: c2 || p.c2, e: etat, id: nom})}</g>;
};
