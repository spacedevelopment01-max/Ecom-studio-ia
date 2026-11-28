// La planche de contrôle : 12 images de la vidéo en 6 x 2, pour la vérifier d'un coup d'œil (outils/rendu.py).
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
export const PLANCHE_L = 1440, PLANCHE_H = 854;
export const Planche: React.FC = () => (
	<AbsoluteFill style={{background: '#000', display: 'grid', gridTemplateColumns: 'repeat(6, 240px)', gridTemplateRows: 'repeat(2, 427px)'}}>
		{Array.from({length: 12}, (_, i) => (
			<Img key={i} src={staticFile(`courante/planche/${String(i).padStart(2, '0')}.png`)} style={{width: 240, height: 427, objectFit: 'cover'}} />
		))}
	</AbsoluteFill>
);
