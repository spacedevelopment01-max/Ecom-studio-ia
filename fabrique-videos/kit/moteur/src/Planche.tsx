// La planche de contrôle : jusqu'à 12 images en 6 x 2 (outils/rendu.py, outils/verifier.py).
// Avec la propriété « debut », chaque image porte son temps (une image par seconde) : le relecteur sait où regarder.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
export const PLANCHE_L = 1440, PLANCHE_H = 854;
export type PlancheProps = {debut?: number | null; nombre?: number};
export const Planche: React.FC<PlancheProps> = ({debut = null, nombre = 12}) => (
	<AbsoluteFill style={{background: '#000', display: 'grid', gridTemplateColumns: 'repeat(6, 240px)', gridTemplateRows: 'repeat(2, 427px)'}}>
		{Array.from({length: Math.min(12, nombre)}, (_, i) => (
			<div key={i} style={{position: 'relative', width: 240, height: 427}}>
				<Img src={staticFile(`courante/planche/${String(i).padStart(2, '0')}.png`)} style={{width: 240, height: 427, objectFit: 'cover'}} />
				{debut !== null && <div style={{position: 'absolute', left: 6, top: 6, background: 'rgba(0,0,0,.75)', color: '#ffd23f', fontFamily: 'sans-serif', fontWeight: 700, fontSize: 22, padding: '2px 8px', borderRadius: 8}}>{debut + i} s</div>}
			</div>
		))}
	</AbsoluteFill>
);
