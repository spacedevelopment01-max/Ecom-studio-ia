// Top 5 à rebours : un écran par place, le numéro 1 gardé pour la fin.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, entre, Fond, Etiquette, media} from './base';
import {ACCENT, SUR_ACCENT} from '../identite';
import {Media} from './media';
import {pousse} from '../mouvement';

/** l'écran d'ouverture : « Top 5 des … », déjà plein dès la première image (jamais un titre qui grandit depuis rien) ;
 * `image` = le sujet du numéro 1 en fond (assombri), sans le nommer : la vidéo commence sur son sujet */
export const IntroClassement: React.FC<{titre: string; sous?: string; palette?: string; image?: string; imageDuree?: number}> = ({titre, sous, palette = 'feu', image, imageDuree}) => {
	const t = useT(), k = ressort(t, -0.4), k2 = ressort(t, 0.1);
	return (
		<AbsoluteFill>
			{image ? <Media src={image} duree={imageDuree} assombrir={0.48} /> : <Fond palette={palette} />}
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>
				<div style={{fontWeight: 900, fontSize: 300, lineHeight: 0.9, color: ACCENT, transform: `scale(${k}) rotate(${(1 - k) * -8}deg)`, textShadow: '0 16px 0 rgba(0,0,0,.35)'}}>TOP 5</div>
				<div style={{marginTop: 30, width: 860, fontWeight: 900, fontSize: 78, lineHeight: 1.1, color: '#fff', opacity: Math.max(0.85, k2), transform: `translateY(${(1 - k2) * 40}px)`}}>{titre}</div>
				{sous && <div style={{marginTop: 24, width: 860, fontWeight: 600, fontSize: 44, color: 'rgba(255,255,255,.85)', opacity: Math.max(0.85, k2)}}>{sous}</div>}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** une place du classement : grand numéro, titre, et une image ou une vidéo (facultative) */
export const Place: React.FC<{rang: number; titre: string; sous?: string; src?: string; emoji?: string; total?: number; palette?: string}> = ({rang, titre, sous, src, emoji, total = 5, palette = 'feu'}) => {
	const t = useT(), kn = ressort(t, 0, 180, 12), kc = ressort(t, 0.25), kt = ressort(t, 0.45);
	const video = src && /\.(mp4|webm|mov)$/i.test(src);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, fontFamily: INTER}}>
				<div style={{display: 'flex', gap: 14}}>
					{Array.from({length: total}, (_, i) => total - i).map((n) => (
						<div key={n} style={{width: 74, height: 74, borderRadius: 20, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 38, background: n === rang ? ACCENT : n < rang ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.3)', color: n === rang ? SUR_ACCENT : 'rgba(255,255,255,.75)'}}>{n}</div>
					))}
				</div>
				<div style={{marginTop: 34, width: 860, height: 860, borderRadius: 46, overflow: 'hidden', position: 'relative', background: 'rgba(0,0,0,.35)', boxShadow: '0 30px 70px rgba(0,0,0,.5)', transform: `scale(${0.8 + 0.2 * kc})`, opacity: Math.min(1, kc * 1.5)}}>
					{src ? (video ? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.04 + pousse(t, 0.015, 0.12)})`}} />)
						: <div style={{width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: 380}}>{emoji || '⭐'}</div>}
					<div style={{position: 'absolute', left: 30, top: 10, fontWeight: 900, fontSize: 260, color: '#fff', lineHeight: 1, textShadow: '0 10px 0 rgba(0,0,0,.45)', transform: `scale(${kn})`, transformOrigin: '0 0'}}>#{rang}</div>
				</div>
				<div style={{marginTop: 46, width: 800, textAlign: 'center', textWrap: 'balance', transform: `translateY(${(1 - kt) * 40}px)`, opacity: Math.min(1, kt * 1.4)} as React.CSSProperties}>
					<div style={{fontWeight: 900, fontSize: 72, color: '#fff', lineHeight: 1.08}}>{titre}</div>
					{sous && <div style={{marginTop: 16, fontWeight: 600, fontSize: 44, color: 'rgba(255,255,255,.85)'}}>{sous}</div>}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
