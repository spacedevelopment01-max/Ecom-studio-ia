import React from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import {versNouveau, versAncien} from './temps';
import {borne, doux, pose, siClair, useDureeFilm, useDureePlan} from './vie';
import {Argile, EnMatiere, type Matiere} from './pate';
import {
	Arbre,
	INK, BLE, KHAKI, FONT, rnd, lin, pop, sortie, Ciel, Soleil, Nuage, Collines, Sol, Ble, Buisson, Mare, Termitiere,
	Emu, Humain, Mitrailleuse, Camion, Titre, Bulle, Ampoule,
} from './dessins';

type Cam = {z: number; x?: number; y?: number; r?: number};
type PlanP = {debut: number; fin: number; cam?: (t: number) => Cam; fond?: string; matiere?: Matiere; children: (t: number, f: number) => React.ReactNode; secousse?: (t: number) => number; nuit?: boolean; sansEntree?: boolean; sansSortie?: boolean};

export const CamCtx = React.createContext<{x: number; y: number; z: number}>({x: 0, y: 0, z: 1});
/** la bande de l'écran que le plan remplit : tout l'écran, ou la moitié haute quand il est posé dans `<Haut>` (style fondhypnotique). `y` = la hauteur du dessin qui arrive en haut de la bande */
export const BandeCtx = React.createContext<{y: number; h: number}>({y: 0, h: 1920});
/* une couche du décor : d < 1 = loin (bouge moins), d > 1 = près (bouge plus) */
export const Couche: React.FC<{d: number; flou?: number; children: React.ReactNode}> = ({d, flou = 0, children}) => {
	const c = React.useContext(CamCtx);
	const k = Math.pow(c.z, d - 1);
	const fx = 540 - c.x, fy = 960 - c.y;
	return (
		<g transform={`translate(${fx} ${fy}) scale(${k}) translate(${-fx + c.x * (d - 1)} ${-fy + c.y * (d - 1)})`} filter={flou ? `url(#flou${flou})` : undefined}>
			{children}
		</g>
	);
};

export const Ecran: React.FC<{children: React.ReactNode}> = ({children}) => {
	const c = React.useContext(CamCtx) as {x: number; y: number; z: number; r?: number};
	return <g transform={`translate(${540 - c.x} ${960 - c.y}) scale(${1 / c.z}) rotate(${-(c.r || 0)}) translate(-540 -960)`}>{children}</g>;
};

const ease = Easing.inOut(Easing.cubic);
export const Plan: React.FC<PlanP> = ({debut, fin, cam, fond = '#000', matiere, children, secousse, nuit, sansEntree, sansSortie}) => {
	const f = useCurrentFrame(), bande = React.useContext(BandeCtx), H = bande.h, YC = bande.y + H / 2, demi = H < 1920;
	const t = versAncien(versNouveau(debut) + f / 30);
	const dir = Math.floor(debut * 7) % 2 ? 1 : -1;
	// 3.34 : sans caméra donnée, le plan se recadre tout seul comme un monteur : large, puis d'un coup plus près toutes les 1,9 s environ,
	// avec une lente avancée entre deux. Avec une caméra donnée, elle est suivie telle quelle.
	const dureeP = fin - debut, coups = Math.max(1, Math.round(dureeP / 1.9)), pas = dureeP / coups, n = Math.min(coups - 1, Math.max(0, Math.floor((t - debut) / pas))), u = t - debut - n * pas;
	// dans la moitié haute, du plan large (un adulte en pied) au plan serré, le haut de sa tête (y = 730) reste juste sous le titre
	const CADRES = demi ? [0.8, 1.04, 0.9, 1.14].map((z, i) => [z, [0, 0.14, -0.11, -0.05][i], YC - 730 - (H / 2 - 268) / z]) : [[1.14, 0, -170], [1.42, 0.16, -250], [1.24, -0.13, -200], [1.5, -0.05, -290]], cadreDe = (i: number) => { const q = CADRES[(i + (coups > 1 ? 0 : dir > 0 ? 0 : 2)) % 4]; return {z: q[0], x: q[1] * 540 * dir, y: q[2]}; };
	const q0 = cadreDe(Math.max(0, n - 1)), q1 = cadreDe(n), kq = n ? pose((u + 0.03) / 0.5) : 1, av = 1 + 0.075 * (1 - Math.exp(-Math.max(0, u) * 0.5));
	const base = cam ? cam(t) : {z: (q0.z + (q1.z - q0.z) * kq) * av, x: q0.x + (q1.x - q0.x) * kq, y: q0.y + (q1.y - q0.y) * kq};
	// caméra tenue à la main : elle respire, au même souffle d'un plan à l'autre (3.34 : chaque plan avait le sien, et un sujet qui garde sa
	// place d'un plan au suivant sautait de 10 à 20 pixels à la coupe)
	const c = {
		z: base.z,
		x: (base.x || 0) + Math.sin(t * 0.9) * 14 + Math.sin(t * 2.1) * 4,
		y: (base.y || 0) + Math.cos(t * 0.7) * 10,
		r: (base.r || 0) + Math.sin(t * 0.55) * 0.6,
	};
	const sk = secousse ? secousse(t) : 0;
	const sx = sk ? (rnd(f) - 0.5) * sk : 0;
	const sy = sk ? (rnd(f + 99) - 0.5) * sk : 0;
	// 3.34 : le passage d'un plan à l'autre. Le geste (à gauche, à droite, vers le haut, vers le bas, ou en plongeant dedans) est celui de la coupe :
	// le plan qui part et celui qui arrive vont dans le même sens. L'image s'agrandit pendant qu'elle file : elle remplit toujours l'écran
	// (avant, un décor de la taille de l'écran laissait passer une bande noire). Le dernier plan, que rien ne suit, reste net jusqu'au bout.
	// Deux plans qui se raccordent image sur image : `sansSortie` sur le premier, `sansEntree` sur le second.
	const film = useDureeFilm(), reste = useDureePlan() * 30, nb = Math.round((versNouveau(fin) - versNouveau(debut)) * 30);
	const geste = (coupe: number) => { const g = Math.floor(rnd(Math.round(coupe * 30) + 7) * 6); return g < 2 ? [-1, 0, 0] : g < 4 ? [1, 0, 0] : g === 4 ? [0, rnd(coupe) > 0.5 ? 1 : -1, 0] : [0, 0, 1]; };
	// la toute première image de la vidéo est déjà nette et posée (c'est elle qu'on voit avant de lancer la lecture)
	const eIn = sansEntree || versNouveau(debut) < 0.05 ? 1 : pose((f + 0.6) / 13), eOut = sansSortie || versNouveau(fin) > film - 0.12 || reste > nb + 3 ? 0 : borne((f - nb + 5) / 5) ** 2.4;
	const [ax, ay, az] = geste(debut), [bx, by, bz] = geste(fin), e1 = 1 - eIn;
	const glisse = [330 * (-ax * e1 + bx * eOut), (demi ? 270 : 520) * (-ay * e1 + by * eOut)], gros = 1 + (az ? 0.9 : 0.62) * e1 + (bz ? 0.7 : 0.62) * eOut;
	const vite = Math.max(e1, eOut), flou = vite < 0.02 ? 0 : Math.round(46 * vite), vertical = (e1 > eOut ? ay : by) !== 0, dedans = (e1 > eOut ? az : bz) !== 0;
	return (
		<AbsoluteFill {...siClair(fond)} style={{background: fond}}>
			<svg width={0} height={0} style={{position: 'absolute'}}><defs>
				<filter id="mvt" filterUnits="userSpaceOnUse" x={0} y={0} width={1080} height={H}><feGaussianBlur stdDeviation={dedans ? `${flou * 0.2} ${flou * 0.2}` : vertical ? `${flou * 0.08} ${flou}` : `${flou} ${flou * 0.08}`} result="file" />{/* au bord de l'écran, le flou est à demi transparent : l'image nette est dessous, jamais du noir */}<feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="file" /></feMerge></filter>
			</defs></svg>
			<EnMatiere m={matiere}><Argile viewBox={`0 ${bande.y} 1080 ${H}`} largeur={1080} hauteur={H} fixe fond={fond} elan={vite > 0.001 ? [gros, 540 + glisse[0] - 540 * gros, H / 2 + glisse[1] - (H / 2) * gros] : null} styleToile={flou > 0 ? {filter: 'url(#mvt)'} : undefined}>
				<defs>
					{[2, 3, 5, 8].map((k) => (
						<filter key={k} id={`flou${k}`} filterUnits="userSpaceOnUse" x={-1500} y={-1500} width={4200} height={5000}><feGaussianBlur stdDeviation={k} /></filter>
					))}
				</defs>
				<g transform={vite > 0.001 ? `translate(${(540 + glisse[0]).toFixed(1)} ${(YC + glisse[1]).toFixed(1)}) scale(${gros.toFixed(4)}) translate(-540 ${-YC})` : undefined}>
					<CamCtx.Provider value={{x: c.x, y: 960 - YC + c.y, z: c.z, r: c.r} as any}>
						<g transform={`translate(${540 + sx} ${YC + sy}) rotate(${c.r}) scale(${c.z}) translate(${-540 + c.x} ${-YC + c.y})`}>{children(t, f)}</g>
					</CamCtx.Provider>
				</g>
			</Argile></EnMatiere>
		</AbsoluteFill>
	);
};

export const Exterieur0: React.FC<{id: string; f: number; sol?: number; dx?: number; nuages?: boolean; soleil?: boolean}> = ({id, f, sol = 1250, dx = 0, nuages = true, soleil = true}) => (
	<>
		<Couche d={0.05}><Ciel id={id} /></Couche>
		<Couche d={0.15}>{soleil && <Soleil x={850} y={330} f={f} />}</Couche>
		<Couche d={0.3}>{nuages && (<><Nuage x={((200 - dx * 0.2 + f * 0.4) % 1500 + 1500) % 1500 - 200} y={260} s={1.1} /><Nuage x={((900 - dx * 0.2 + f * 0.25) % 1500 + 1500) % 1500 - 200} y={520} s={0.8} /></>)}</Couche>
		<Couche d={0.55} flou={2}><Collines y={sol - 120} dx={dx} /></Couche>
		<Sol y={sol} dx={dx} />
	</>
);


export const Exterieur: React.FC<{id: string; f: number; sol?: number; dx?: number; nuages?: boolean; soleil?: boolean; arbres?: boolean}> = ({id, f, sol = 1250, dx = 0, nuages = true, soleil = true, arbres = true}) => (
	<>
		<Couche d={0.05}><Ciel id={id} haut="#74c4f0" bas="#e8f6d8" /></Couche>
		<Couche d={0.15}>{soleil && <Soleil x={850} y={330} f={f} />}</Couche>
		<Couche d={0.3}>{nuages && (<><Nuage x={((200 - dx * 0.2 + f * 0.4) % 1500 + 1500) % 1500 - 200} y={260} s={1.1} /><Nuage x={((900 - dx * 0.2 + f * 0.25) % 1500 + 1500) % 1500 - 200} y={520} s={0.8} /></>)}</Couche>
		<Couche d={0.5} flou={2}><Collines y={sol - 120} dx={dx} c="#9ccc6a" c2="#7fb24a" />{arbres && [-250, 80, 420, 760, 1100, 1400].map((x, i) => <Arbre key={i} x={((x - dx * 0.5) % 1800 + 1800) % 1800 - 300} y={sol - 70 - (i % 2) * 30} s={0.75 + (i % 3) * 0.12} f={f} />)}</Couche>
		<Sol y={sol} dx={dx} c="#7db24a" cail="#5f9437" />
	</>
);
