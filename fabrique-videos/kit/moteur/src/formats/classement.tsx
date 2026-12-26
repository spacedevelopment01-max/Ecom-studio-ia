// Top 5 à rebours : un écran par place, le numéro 1 gardé pour la fin.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, Fond, media} from './base';
import {ACCENT, SUR_ACCENT} from '../identite';
import {Media} from './media';
import {HAUT_PHOTO, cadreur} from '../mouvement';
import {Eclat, Rayons, Reflet, TitreVivant, borne, pose, rebond, repos, secousse, useDureePlan} from '../vie';

const OR = '#ffcf3f';
/** la rangée des places, en haut : celle qu'on montre bondit, celles déjà vues s'éteignent, le numéro 1 brille en attendant son tour */
const Places: React.FC<{t: number; rang: number; total: number}> = ({t, rang, total}) => (
	<div style={{display: 'flex', gap: 14}}>
		{Array.from({length: total}, (_, i) => total - i).map((n, i) => { const vif = n === rang, k = vif ? rebond(borne((t + 0.02) / 0.4)) : 1; return (
			<div key={n} style={{position: 'relative', overflow: 'hidden', width: 74, height: 74, borderRadius: 20, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 38, background: vif ? ACCENT : n < rang ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.3)', color: vif ? SUR_ACCENT : 'rgba(255,255,255,.75)', boxShadow: vif ? `0 0 44px ${ACCENT}` : n === 1 ? `0 0 ${(16 + 12 * Math.sin(t * 4)).toFixed(1)}px ${OR}` : undefined, border: n === 1 && !vif ? `3px solid ${OR}` : undefined, boxSizing: 'border-box', transform: `translateY(${(vif ? 6 * Math.sin(t * 3) : 0).toFixed(2)}px) scale(${(vif ? 0.6 + 0.56 * k : 1 + 0.03 * Math.sin(t * 2.2 + i)).toFixed(4)})`}}>{n}</div>); })}
	</div>
);

/** l'écran d'ouverture : « Top 5 des … », déjà plein dès la première image (jamais un titre qui grandit depuis rien) ;
 * `image` = le sujet du numéro 1 en fond (assombri), sans le nommer : la vidéo commence sur son sujet */
export const IntroClassement: React.FC<{titre: string; sous?: string; palette?: string; image?: string; imageDuree?: number}> = ({titre, sous, palette = 'feu', image, imageDuree}) => {
	const t = useT(), k = ressort(t, -0.4), k2 = ressort(t, -0.3), choc = 1 + 0.16 * (1 - pose(t / 0.45));
	return (
		<AbsoluteFill>
			{image ? <Media src={image} duree={imageDuree} assombrir={0.48} /> : <Fond palette={palette} />}
			<Rayons t={t} y={880} force={image ? 0.55 : 1} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, fontFamily: INTER}}><Places t={t + 1} rang={5 - (Math.floor(t * 2.2) % 5)} total={5} /></AbsoluteFill>
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>
				<div style={{fontWeight: 900, fontSize: 300, lineHeight: 0.9, color: ACCENT, transform: `scale(${(k * choc * (1 + 0.02 * Math.sin(t * 5))).toFixed(4)}) rotate(${((1 - k) * -8 - 2).toFixed(3)}deg)`, textShadow: '0 16px 0 rgba(0,0,0,.35)'}}>TOP 5</div>
				<div style={{marginTop: 30, width: 860, fontWeight: 900, fontSize: 78, lineHeight: 1.1, color: '#fff', opacity: Math.max(0.85, k2)}}><TitreVivant texte={titre} t={t + 0.35} /></div>
				{sous && <div style={{marginTop: 24, width: 860, fontWeight: 600, fontSize: 44, color: 'rgba(255,255,255,.85)', opacity: Math.max(0.85, k2)}}>{sous}</div>}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** une place du classement : grand numéro, titre, et une image ou une vidéo (facultative) */
export const Place: React.FC<{rang: number; titre: string; sous?: string; src?: string; emoji?: string; total?: number; palette?: string}> = ({rang, titre, sous, src, emoji, total = 5, palette = 'feu'}) => {
	const t = useT(), kn = ressort(t, -0.02, 240, 13), kc = ressort(t, -0.08, 130, 14), premier = rang === 1;
	// 3.34 : la carte arrive en basculant et se pose, le numéro frappe ; le cadreur (mouvement.ts) change de cadre toutes les 2 secondes ; le numéro 1 a sa fête
	const cadre = cadreur(t, useDureePlan());
	const video = src && /\.(mp4|webm|mov)$/i.test(src);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<Rayons t={t} y={730} couleur={premier ? OR : ACCENT} force={premier ? 1 : 0.45} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 190, fontFamily: INTER, transform: secousse(t - 0.16, premier ? 1 : 0.55) || undefined}}>
				<Places t={t} rang={rang} total={total} />
				<div style={{marginTop: 34, width: 860, height: 860, borderRadius: 46, overflow: 'hidden', position: 'relative', background: 'rgba(0,0,0,.35)', boxShadow: premier ? `0 0 0 8px ${OR}, 0 0 90px ${OR}88, 0 30px 70px rgba(0,0,0,.5)` : '0 30px 70px rgba(0,0,0,.5)', transform: `perspective(1600px) ${repos(t, rang, 0.8)} translateY(${((1 - kc) * 340).toFixed(2)}px) rotateX(${((1 - kc) * 26).toFixed(3)}deg) rotateY(${(Math.sin(t * 0.7 + rang) * 2.2).toFixed(3)}deg) scale(${(0.82 + 0.18 * kc).toFixed(4)})`, opacity: Math.min(1, 0.35 + kc * 1.5)}}>
					{src ? (video ? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO, transform: `translate(${(cadre.x * 100).toFixed(3)}%, ${(cadre.y * 100).toFixed(3)}%) scale(${cadre.z.toFixed(5)})`}} />)
						: <div style={{width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: 380}}><span style={{display: 'inline-block', transform: `${repos(t, 4, 2)} scale(${(0.9 + 0.1 * cadre.z).toFixed(4)})`}}>{emoji || '⭐'}</span></div>}
					<Reflet t={t - 0.35} duree={0.9} force={0.5} />
					<div style={{position: 'absolute', left: 30, top: 10, fontWeight: 900, fontSize: 260, lineHeight: 1, textShadow: '0 10px 0 rgba(0,0,0,.45)', color: premier ? OR : '#fff', transform: `scale(${(1.9 - 0.9 * kn).toFixed(4)}) rotate(${((1 - kn) * -10).toFixed(3)}deg)`, transformOrigin: '20% 40%', opacity: borne((t + 0.02) / 0.1)}}>#{rang}</div>
				</div>
				<div style={{marginTop: 46, width: 800, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>
					<div style={{fontWeight: 900, fontSize: 72, color: '#fff', lineHeight: 1.08}}><TitreVivant texte={titre} t={t - 0.12} couleur={premier ? OR : '#fff'} /></div>
					{sous && <div style={{marginTop: 16, fontWeight: 600, fontSize: 44, color: 'rgba(255,255,255,.85)'}}><TitreVivant texte={sous} t={t - 0.38} pas={0.035} couleur="rgba(255,255,255,.88)" /></div>}
				</div>
			</AbsoluteFill>
			{premier && <Eclat t={t - 0.16} y={730} taille={1.15} couleurs={[OR, '#ffffff', ACCENT, '#ff5d73', '#3ddc97']} />}
		</AbsoluteFill>
	);
};
