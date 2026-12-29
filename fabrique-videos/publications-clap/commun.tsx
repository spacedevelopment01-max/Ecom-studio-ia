// Ce que les publications de Clap partagent : l'adresse du site, et le vrai écran de Clap posé dans un ordinateur.
import React from 'react';
import {Img, OffthreadVideo} from 'remotion';
import {media, ressort, useT} from '../../formats/base';
import {Accessoires, PlateauJeu} from '../../formats/jeu';
import {SousTitresA} from '../../formats/trait';
import {Emo} from '../../relief';
import {borne, pose} from '../../vie';

/** l'adresse, sur une plaque jaune, toujours lisible */
export const Adresse: React.FC<{t0: number; y?: number; fin?: number}> = ({t0, y = 1165, fin = 99}) => {
	const t = useT(), k = ressort(t, t0, 190, 15); if (t < t0 || t > fin) return null;
	return (
		<div style={{position: 'absolute', left: 0, width: 1080, top: y, display: 'grid', placeItems: 'center', zIndex: 20, opacity: borne((t - t0) / 0.1), transform: `translateY(${((1 - k) * 90).toFixed(1)}px)`}}>
			<div style={{background: 'linear-gradient(180deg, #ffe067, #ffd42e 45%, #f3bd12)', borderRadius: 30, padding: '20px 46px 24px', textAlign: 'center', fontFamily: 'Inter, sans-serif', color: '#17130a', boxShadow: 'inset 0 4px 2px rgba(255,255,255,.65), inset 0 -8px 4px rgba(120,80,0,.28), 0 8px 2px #a97b00, 0 26px 34px rgba(0,0,0,.42)'}}>
				<div style={{fontWeight: 900, fontSize: 74, lineHeight: 1, letterSpacing: -2}}>clapshorts.fr</div>
				<div style={{fontWeight: 700, fontSize: 33, marginTop: 12}}>Clap se paie une seule fois · Mac et Windows</div>
			</div>
		</div>
	);
};
/** les mots de la voix, sur les plans qui n'en montrent pas (les jeux ont leurs propres textes) */
export const Dit: React.FC<{y?: number}> = ({y = 1400}) => <SousTitresA y={y} taille={86} couleur="#fff" actif="#ffd42e" contour="#17130a" grossit={1.08} />;
/** la fin d'un jeu, dans le décor du jeu : l'ordinateur, l'adresse… devant le plateau */
export const Decor: React.FC<{nom?: 'cannele' | 'arches' | 'rideau' | 'duel'; palette?: string; teintes?: string[]; objets?: string[]; children?: React.ReactNode}> = ({nom = 'cannele', palette = 'violet', teintes, objets, children}) => <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}><PlateauJeu nom={nom} palette={palette} teintes={teintes} />{objets && <Accessoires liste={objets} />}{children}</div>;
/** la scène du théâtre des émojis, sans son parquet : le bas d'un autre plateau, peint de la couleur du rideau */
export const Sol: React.FC<{teintes: [string, string, string]; objets?: string[]; tour?: number; children: React.ReactNode}> = ({teintes, objets, tour, children}) => <>{children}<div style={{position: 'absolute', left: 0, top: 1428, width: 1080, height: 492, overflow: 'hidden'}}><div style={{position: 'absolute', left: 0, top: -1428, width: 1080, height: 1920}}><PlateauJeu nom="cannele" teintes={teintes} />{objets && <Accessoires liste={objets} tour={tour} sol={1790} />}</div></div></>;
/** un vrai écran de Clap dans un ordinateur en métal ; `vues` = [moment, image, x, y, largeur vue] : la page change, le regard avance d'une vue à l'autre */
export const Ordi: React.FC<{vues: [number, string, number, number, number][]; y?: number; l?: number; t0?: number; penche?: number; pied?: number}> = ({vues, y = 330, l = 980, t0 = -0.4, penche = 5, pied}) => {
	const t = useT(), k = ressort(t, t0, 150, 16), h = Math.round(l * 0.66), n = Math.max(0, vues.reduce((a, v, i) => (t >= v[0] ? i : a), 0)), V = vues[n], u = t - V[0], e = l - 44, z = e / V[4], avance = 1 + 0.018 * Math.min(4, Math.max(0, u));
	return (
		<div style={{position: 'absolute', left: 540 - l / 2, top: y, width: l, height: h + 90, perspective: 2200, transform: `translateY(${((1 - k) * 260).toFixed(1)}px)`, opacity: Math.min(1, k * 2)}}>
			<div style={{position: 'absolute', inset: 0, transformOrigin: '50% 100%', transform: `rotateX(${(penche * (2 - k)).toFixed(2)}deg) rotateY(${(2.2 * Math.sin(t * 0.7)).toFixed(2)}deg)`}}>
				<div style={{position: 'absolute', left: 0, top: 0, width: l, height: h, borderRadius: 30, background: 'linear-gradient(180deg, #d9dde3, #a8aeb8)', boxShadow: 'inset 0 3px 1px #fff, 0 30px 44px rgba(0,0,0,.4)'}}>
					<div style={{position: 'absolute', inset: 6, borderRadius: 25, background: '#0c0d10'}} />
					<div style={{position: 'absolute', left: 22, top: 24, width: e, height: h - 48, borderRadius: 8, overflow: 'hidden', background: '#fff'}}>
						{vues.map((v, i) => i <= n && i >= n - 1 && <Img key={i} src={media(v[1])} style={{position: 'absolute', left: 0, top: 0, width: 2240 * (e / v[4]), transformOrigin: `${v[2] * (e / v[4]) + e / 2}px ${v[3] * (e / v[4]) + h / 2}px`, transform: `translate(${(-v[2] * (e / v[4])).toFixed(1)}px, ${(-v[3] * (e / v[4])).toFixed(1)}px) scale(${i === n ? avance.toFixed(4) : 1.03})`, opacity: i === n ? borne((u + 0.02) / 0.12) : 1}} />)}
					</div>
				</div>
				{pied ? <>
					<div style={{position: 'absolute', left: l / 2 - 78, top: h - 8, width: 156, height: pied - y - h - 16, background: 'linear-gradient(90deg, #8b929d, #e6e9ed 38%, #c3c8d0 62%, #767d88)', zIndex: -1}} />
					<div style={{position: 'absolute', left: l / 2 - 240, top: pied - y - 40, width: 480, height: 46, borderRadius: '50% 50% 46% 46% / 60% 60% 40% 40%', background: 'linear-gradient(180deg, #eef0f3, #b4bac4 55%, #747b86)', boxShadow: '0 16px 22px rgba(0,0,0,.42)'}} />
				</> : <div style={{position: 'absolute', left: -34, top: h - 2, width: l + 68, height: 34, borderRadius: '6px 6px 26px 26px', background: 'linear-gradient(180deg, #eef0f3, #b9bfc8 40%, #7d838d)', boxShadow: '0 26px 34px rgba(0,0,0,.45)'}}><div style={{position: 'absolute', left: l / 2 - 66, top: 0, width: 200, height: 12, borderRadius: '0 0 12px 12px', background: '#8f959f'}} /></div>}
			</div>
		</div>
	);
};
export const monte = (t: number, a: number, d = 0.5) => pose(borne((t - a) / d));
/** un petit écran vertical qui joue une vidéo, dans un cadre blanc épais */
export const Carte: React.FC<{src: string; x: number; y: number; l: number; t0?: number; depart?: number; rot?: number}> = ({src, x, y, l, t0 = 0, depart = 0, rot = 0}) => {
	const t = useT(), k = ressort(t, t0, 170, 15), h = Math.round((l * 16) / 9); if (t < t0 - 0.02) return null;
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - h / 2, width: l, height: h, borderRadius: 34, overflow: 'hidden', border: '12px solid #fff', boxShadow: '0 5px 0 #cfd3da, 0 30px 40px rgba(0,0,0,.45)', opacity: Math.min(1, k * 2), transform: `translateY(${((1 - k) * 320).toFixed(1)}px) rotate(${(rot + (1 - k) * 12 + 0.5 * Math.sin(t * 1.3)).toFixed(2)}deg)`}}>
			<OffthreadVideo src={media(src)} muted startFrom={Math.round(depart * 30)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
		</div>
	);
};
/** le fil des vidéos des autres : ça défile sans fin, coup de pouce après coup de pouce */
export const Fil: React.FC<{images: string[]; x: number; y: number; l: number; h: number; pas?: number}> = ({images, x, y, l, h, pas = 0.5}) => {
	const t = useT(), H = Math.round((l * 16) / 9), n = Math.floor(t / pas), u = borne((t / pas - n) / 0.55), d = n + pose(u);
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - h / 2, width: l, height: h, borderRadius: 40, overflow: 'hidden', background: '#0d0d12', border: '12px solid #14141a', boxShadow: '0 0 0 4px #4a4d57, 0 34px 44px rgba(0,0,0,.5)', transform: 'rotate(-3deg)'}}>
			{[-1, 0, 1, 2].map((j) => { const i = Math.floor(d) + j; return <div key={i} style={{position: 'absolute', left: 0, top: (i - d) * (H + 14), width: l - 24, height: H, overflow: 'hidden'}}><Img src={media(images[((i % images.length) + images.length) % images.length])} style={{width: '100%', height: '100%', objectFit: 'cover'}} /><div style={{position: 'absolute', right: 20, bottom: 40, display: 'grid', gap: 22}}>{['❤', '●', '➤'].map((s) => <div key={s} style={{width: 62, height: 62, borderRadius: 31, background: 'rgba(0,0,0,.42)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 34, fontFamily: 'Inter, sans-serif'}}>{s}</div>)}</div></div>; })}
		</div>
	);
};
/** des plaques blanches à coche verte, posées l'une après l'autre quand la voix les dit : [moment, texte][] */
export const Coches: React.FC<{liste: [number, string][]; x?: number; y?: number; taille?: number; pas?: number}> = ({liste, x = 540, y = 420, taille = 74, pas = 150}) => {
	const t = useT();
	return <>{liste.map(([a, s], i) => { if (t < a - 0.02) return null; const k = ressort(t, a, 210, 14), c = ressort(t, a + 0.1, 260, 12); return (
		<div key={s} style={{position: 'absolute', left: 0, width: 2 * x, top: y + i * pas, display: 'grid', placeItems: 'center', opacity: Math.min(1, k * 2), transform: `translateX(${((1 - k) * (i % 2 ? 260 : -260)).toFixed(1)}px) rotate(${(i % 2 ? 1.2 : -1.2).toFixed(1)}deg)`}}>
			<div style={{display: 'flex', alignItems: 'center', gap: 26, background: 'linear-gradient(180deg, #ffffff, #eef0f4)', borderRadius: 34, padding: '16px 44px 18px 22px', boxShadow: 'inset 0 -7px 3px rgba(40,50,70,.16), 0 7px 0 #b9bfca, 0 22px 28px rgba(0,0,0,.42)', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: taille, letterSpacing: -2, color: '#17130a', lineHeight: 1}}>
				<div style={{width: taille * 1.19, height: taille * 1.19, borderRadius: taille * 0.35, background: 'linear-gradient(180deg, #4fe08a, #17a854)', boxShadow: 'inset 0 4px 2px rgba(255,255,255,.55), inset 0 -6px 3px rgba(0,70,30,.35)', display: 'grid', placeItems: 'center', transform: `scale(${c.toFixed(3)})`}}><svg width={taille * 0.78} height={taille * 0.78} viewBox="0 0 58 58"><path d="M 12 31 L 25 43 L 47 16" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" /></svg></div>{s}
			</div>
		</div>); })}</>;
};

/** la conversation de Clap, détourée au bord du téléphone et posée sur un fond jaune uni, avec trois objets derrière */
export const SurFond: React.FC<{objets: string[]; children: React.ReactNode}> = ({objets, children}) => {
	const t = useT();
	return (
		<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(170deg, #ffdf5e, #ffd02a 40%, #f0b400)'}}>
			{objets.map((e, i) => <Emo key={e} e={e} taille={[226, 204, 222][i]} style={{position: 'absolute', left: [34, 438, 806][i], top: [6, -4, 0][i], transform: `translateY(${(5 * Math.sin(t * 1.5 + i * 2)).toFixed(2)}px) rotate(${([-12, 7, 12][i] + 2 * Math.sin(t * 1.1 + i)).toFixed(2)}deg)`, filter: 'drop-shadow(6px 12px 8px rgba(120,70,0,.4))'}} />)}
			<div style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 18px 22px rgba(110,64,0,.5))'}}>
				<div style={{position: 'absolute', inset: 0, clipPath: 'inset(135px 47px 0px 47px round 112px 112px 0px 0px)'}}>{children}</div>
			</div>
		</div>
	);
};
