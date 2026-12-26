// Top 5 à rebours : un écran par place, le numéro 1 gardé pour la fin.
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : on monte un vrai escalier. À chaque place, la caméra grimpe d'une marche,
// le sujet se pose en haut (sa photo dans un cadre épais, ou l'objet en 3D), son numéro géant tombe devant et frappe la marche. Bronze pour le 3,
// argent pour le 2, or, couronne et confettis pour le 1. Aucun halo, aucun rayon.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo} from 'remotion';
import {INTER, useT, ressort, media} from './base';
import {Media} from './media';
import {HAUT_PHOTO, cadreur} from '../mouvement';
import {borne, pose, rebond, secousse, useDureePlan} from '../vie';
import {ACCENT} from '../identite';
import {Emo, OmbreSol, Piece, TitreRelief, Relief, Touche, fichierEmo, ton} from '../relief';
import {Accessoires, Boite3D, Confettis, Jeu, PlateauJeu, couleursJeu} from './jeu';

const OR = '#ffc42e', ARGENT = '#cfd9e8', BRONZE = '#dd8448';
/** la couleur du métal d'une place : or, argent, bronze, puis la couleur de la chaîne */
const metal = (rang: number, J: Jeu) => (rang === 1 ? OR : rang === 2 ? ARGENT : rang === 3 ? BRONZE : J.vif);
/** la rangée des places, en haut : de vraies touches ; celle qu'on montre est allumée, celles déjà vues sont enfoncées */
const Places: React.FC<{t: number; rang: number; total: number; J: Jeu}> = ({t, rang, total, J}) => {
	const c = Math.min(92, (900 - 14 * (total - 1)) / total);
	return <div style={{display: 'flex', gap: 14, alignItems: 'center'}}>{Array.from({length: total}, (_, i) => total - i).map((n) => { const vif = n === rang, vu = n > rang, k = vif ? 1 + 0.2 * (1 - rebond(borne((t + 0.02) / 0.42))) : 1; return (
		<div key={n} style={{transform: `scale(${(k * (vif ? 1.1 : 1)).toFixed(4)})`, margin: vif ? '0 6px' : 0}}><Touche l={c} h={c} e={0.5} couleur={vif ? metal(n, J) : vu ? ton(J.mur, 0.5, 0.9) : J.clair} appui={vu ? 1 : 0}><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: c * 0.54, color: vif ? '#241503' : vu ? 'rgba(255,255,255,.6)' : J.encre}}>{n}</div></Touche></div>); })}</div>;
};
const Escalier: React.FC<{palette: string; monte: number; children?: React.ReactNode}> = ({palette, monte, children}) => (
	<div style={{position: 'absolute', inset: 0, transform: `translateY(${(-190 * monte).toFixed(1)}px) scale(${(1 + 0.1 * monte).toFixed(4)})`, transformOrigin: '50% 48%'}}><PlateauJeu nom="escalier" palette={palette}>{children}</PlateauJeu></div>
);

/** l'écran d'ouverture : « Top 5 des … », déjà plein dès la première image (jamais un titre qui grandit depuis rien) ;
 * `image` = le sujet du numéro 1 en fond (assombri), sans le nommer : la vidéo commence sur son sujet */
export const IntroClassement: React.FC<{titre: string; sous?: string; palette?: string; image?: string; imageDuree?: number}> = ({titre, sous, palette = 'feu', image, imageDuree}) => {
	const t = useT(), J = couleursJeu(palette), k2 = ressort(t, -0.3), long = titre.length, taille = long > 44 ? 84 : long > 28 ? 98 : 116;
	const chute = (i: number) => { const u = borne((t + 0.26 - i * 0.05) / 0.5), e = u < 1 ? 0 : 0.07 * Math.exp(-(t - 0.24 - i * 0.05) * 9) * Math.sin((t - 0.24 - i * 0.05) * 26); return `translateY(${(-170 * (1 - u) ** 2).toFixed(1)}px) scale(${(1 + e).toFixed(4)}, ${(1 - e).toFixed(4)}) rotate(${(1.2 * Math.sin(t * 1.6 + i)).toFixed(2)}deg)`; };
	return (
		<AbsoluteFill>
			{image ? <Media src={image} duree={imageDuree} assombrir={0.36} /> : <PlateauJeu nom="escalier" palette={palette} />}
			<Accessoires />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 250, transformOrigin: '50% 90%', transform: chute(0)}}><Relief texte="TOP" taille={250} couleur="#ffffff" cote={ton(J.mur, 0.62, 1)} ep={30} ombre={34} /></div>
				<div style={{position: 'absolute', top: 440, transformOrigin: '50% 90%', transform: chute(1)}}><Relief texte="5" taille={480} couleur={OR} matiere="metal" ep={54} ombre={50} /></div>
				<div style={{position: 'absolute', top: 985, height: 280, display: 'grid', placeItems: 'center'}}><TitreRelief texte={titre} t={t + 0.55} taille={taille} l={980} cote={ton(J.mur, 0.62, 1)} /></div>
				{sous && <div style={{position: 'absolute', top: 1296, opacity: Math.max(0.85, k2)}}><Boite3D nom="enseigne" l={Math.round(Math.min(960, 130 + sous.length * 27))} e={0.62} teintes={[J.vif, J.clair]} contenu={{padding: '16px 34px 22px'}}><span style={{fontWeight: 900, fontSize: sous.length > 34 ? 40 : 46, lineHeight: 1.1, color: J.encre}}>{sous}</span></Boite3D></div>}
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** une place du classement : le sujet en haut des marches (une photo, une vidéo, ou un objet en 3D), son numéro géant, son titre */
export const Place: React.FC<{rang: number; titre: string; sous?: string; src?: string; emoji?: string; total?: number; palette?: string}> = ({rang, titre, sous, src, emoji, total = 5, palette = 'feu'}) => {
	const t = useT(), J = couleursJeu(palette), premier = rang === 1, M = metal(rang, J), cadre = cadreur(t, useDureePlan()), video = src && /\.(mp4|webm|mov)$/i.test(src);
	const monte = 1 - pose((t + 0.1) / 0.62);                                  // la caméra grimpe d'une marche
	const tombe = (de: number, d: number, h: number) => { const u = borne((t - de) / d), c = t - de - d, e = u < 1 ? 0 : Math.exp(-c * 9) * Math.sin(c * 27); return {y: -h * (1 - u * u), e, pose: u >= 1, u}; }, n = tombe(-0.02, 0.24, 620), s = tombe(-0.16, 0.3, 300);
	const long = titre.length, taille = long > 40 ? 70 : long > 26 ? 82 : long > 15 ? 98 : 116, objet = !src && fichierEmo(emoji || '⭐'), h = 640;
	return (
		<AbsoluteFill>
			<div style={{position: 'absolute', inset: 0, transform: secousse(t - 0.22, premier ? 1 : 0.6) || undefined}}>
				<Escalier palette={palette} monte={monte}>
					{src ? <div style={{position: 'absolute', left: 110, top: 936 - h, transformOrigin: '50% 100%', transform: `translateY(${s.y.toFixed(1)}px) rotate(${(-1.4 * (1 - s.u) + 0.5 * s.e).toFixed(3)}deg) scale(${(1 + 0.02 * s.e).toFixed(4)}, ${(1 - 0.03 * s.e).toFixed(4)})`}}>
						<Piece nom="vitrine" l={860} h={h} e={0.92} teintes={[M, J.fond]} fond={<div style={{position: 'absolute', inset: 0, background: '#120d1c'}}>{video ? <OffthreadVideo src={media(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Img src={media(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: HAUT_PHOTO, transform: `translate(${(cadre.x * 100).toFixed(3)}%, ${(cadre.y * 100).toFixed(3)}%) scale(${cadre.z.toFixed(5)})`}} />}</div>} />
					</div> : <div style={{position: 'absolute', left: 590, top: 944, width: 0, height: 0}}><OmbreSol l={430 + 0.2 * s.y} h={70} force={0.5 * s.u} />{objet ? <Emo e={emoji || '⭐'} taille={600} style={{position: 'absolute', left: -300, top: -578 + s.y, transformOrigin: '50% 96%', transform: `perspective(1200px) rotateY(${(13 * Math.sin(t * 1.3)).toFixed(2)}deg) scale(${(1 + 0.09 * s.e).toFixed(4)}, ${(1 - 0.12 * s.e).toFixed(4)})`}} /> : <span style={{position: 'absolute', left: -210, top: -440 + s.y, fontSize: 380, lineHeight: 1}}>{emoji}</span>}</div>}
					{premier && src && <Emo e="👑" taille={230} style={{position: 'absolute', left: 806, top: 936 - h - 128 - 520 * (1 - borne((t - 0.3) / 0.28)) ** 2, transform: `rotate(${(17 + 5 * Math.exp(-Math.max(0, t - 0.58) * 6) * Math.sin(t * 24)).toFixed(2)}deg)`, opacity: borne((t - 0.3) / 0.06)}} />}
					{/* les places déjà gravies restent en bas, là d'où l'on vient */}
					{Array.from({length: total - rang}, (_, i) => total - i).slice(-4).map((v, i, L) => { const k = L.length - 1 - i, x = [196, 884, 400, 690][k]; return <div key={v} data-decor style={{position: 'absolute', left: x, top: [1700, 1694, 1628, 1624][k], width: 0, height: 0}}><OmbreSol l={[190, 180, 130, 130][k]} h={30} force={0.5} /><div style={{position: 'absolute', left: 0, bottom: -10, transform: `translateX(-50%) rotate(${[-5, 6, 3, -4][k]}deg)`}}><Relief texte={String(v)} taille={[230, 220, 160, 160][k]} couleur={metal(v, J)} matiere={v <= 3 ? 'metal' : 'email'} ep={24} ombre={18} /></div></div>; })}
				</Escalier>
				{/* le numéro : il tombe devant et frappe la marche */}
				<div style={{position: 'absolute', left: 58, top: 1106, width: 0, height: 0}}><OmbreSol l={300} h={54} force={0.6 * n.u} style={{left: 140}} /><div style={{position: 'absolute', left: 0, bottom: -58, whiteSpace: 'nowrap', transformOrigin: '50% 84%', transform: `translateY(${n.y.toFixed(1)}px) rotate(${(-4 - 10 * (1 - n.u)).toFixed(2)}deg) scale(${(1 + 0.1 * n.e).toFixed(4)}, ${(1 - 0.14 * n.e).toFixed(4)})`}}><Relief texte={String(rang)} taille={rang > 9 ? 330 : 430} couleur={M} matiere={rang <= 3 ? 'metal' : 'email'} ep={48} ombre={40} /></div></div>
			</div>
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER}}>
				<div style={{position: 'absolute', top: 190, height: 104, display: 'grid', placeItems: 'center'}}><Places t={t} rang={rang} total={total} J={J} /></div>
				<div style={{position: 'absolute', top: 1090, height: 1392 - 1090, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18}}>
					<TitreRelief texte={titre} t={t - 0.1} taille={sous ? taille : taille * 1.08} l={1000} couleur={premier ? ACCENT : '#ffffff'} cote={premier ? undefined : ton(J.mur, 0.62, 1)} />
					{sous && <div style={{opacity: borne((t - 0.34) / 0.12), transform: `translateY(${(60 * (1 - rebond(borne((t - 0.34) / 0.45)))).toFixed(1)}px)`}}><Boite3D nom="enseigne" l={Math.round(Math.min(940, 130 + sous.length * 29))} e={0.62} teintes={[M, J.clair]} minH={92} contenu={{padding: '16px 34px 22px'}}><span style={{fontWeight: 900, fontSize: sous.length > 62 ? 40 : 50, lineHeight: 1.12, color: J.encre, textAlign: 'center', textWrap: 'balance'} as React.CSSProperties}>{sous}</span></Boite3D></div>}
				</div>
			</AbsoluteFill>
			{premier && <><Confettis t={t - 0.2} x={120} y={1080} n={60} couleurs={[OR, '#ffffff', J.second, '#ff5d73', '#3ddc97']} /><Confettis t={t - 0.32} x={960} y={1080} n={60} couleurs={[OR, '#ffffff', J.second, '#ff5d73', '#3ddc97']} /></>}
		</AbsoluteFill>
	);
};
