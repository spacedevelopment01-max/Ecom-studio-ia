// Carte animée : la carte du monde, des pays en couleur, un trajet qui se dessine, des points nommés, un zoom qui avance.
// Les pays se nomment en anglais comme dans « world-atlas » (ex. « France », « Germany », « United States of America »).
import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {geoMercator, geoPath, geoInterpolate} from 'd3-geo';
import {feature} from 'topojson-client';
import monde from 'world-atlas/countries-50m.json';
import {INTER, useT, entre, ressort} from './base';

const PAYS: any[] = (feature(monde as any, (monde as any).objects.countries) as any).features;
type Point = {nom: string; lon: number; lat: number; t?: number};
export const Carte: React.FC<{centre: [number, number]; zoom?: number; zoomFin?: number; duree?: number; pays?: string[]; couleur?: string; trajet?: [number, number][]; trajetDebut?: number; trajetDuree?: number; points?: Point[]; titre?: string}> = ({centre, zoom = 1, zoomFin, duree = 6, pays = [], couleur = '#ffc23f', trajet, trajetDebut = 0.8, trajetDuree = 3, points = [], titre}) => {
	const t = useT();
	const z = zoomFin ? zoom + (zoomFin - zoom) * entre(t, 0, duree) : zoom;
	const proj = geoMercator().center(centre).scale(260 * z).translate([540, 1000]);
	const chemin = geoPath(proj);
	const choisis = useMemo(() => new Set(pays.map((p) => p.toLowerCase())), [pays.join('|')]);
	let trace = null;
	if (trajet && trajet.length > 1) {
		const p = entre(t, trajetDebut, trajetDebut + trajetDuree), pts: [number, number][] = [];
		for (let i = 0; i < trajet.length - 1; i++) { const f = geoInterpolate(trajet[i], trajet[i + 1]); for (let s = 0; s <= 30; s++) pts.push(f(s / 30) as [number, number]); }
		const n = Math.max(2, Math.round(pts.length * p)), ligne = pts.slice(0, n).map((q) => proj(q)).filter(Boolean) as [number, number][];
		const bout = ligne[ligne.length - 1];
		// on « lève le crayon » quand le trajet passe d'un bord de la carte à l'autre
		const d = ligne.map((q, i) => (i === 0 || Math.abs(q[0] - ligne[i - 1][0]) > 400 ? 'M' : 'L') + q.join(',')).join('');
		trace = <>
			<path d={d} fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeDasharray="2 26" opacity={0.95} />
			{p > 0 && bout && <circle cx={bout[0]} cy={bout[1]} r={20} fill={couleur} stroke="#fff" strokeWidth={6} />}
		</>;
	}
	return (
		<AbsoluteFill style={{background: 'radial-gradient(1300px 1300px at 50% 45%, #1b4f7a 0%, #0b2338 75%)'}}>
			<svg width={1080} height={1920}>
				{PAYS.map((f, i) => {
					const on = choisis.has(String(f.properties?.name || '').toLowerCase());
					return <path key={i} d={chemin(f) || ''} fill={on ? couleur : '#e9e3d4'} fillOpacity={on ? 0.35 + 0.65 * entre(t, 0.2, 1) : 0.9} stroke="#0b2338" strokeWidth={1.2} />;
				})}
				{trace}
				{points.map((pt, i) => {
					const q = proj([pt.lon, pt.lat]); if (!q) return null;
					const k = ressort(t, pt.t ?? 0.5 + i * 0.4);
					return <g key={i} transform={`translate(${q[0]} ${q[1]}) scale(${k})`}>
						<circle r={18} fill="#ff5d5d" stroke="#fff" strokeWidth={6} />
						<g transform="translate(0 -46)"><rect x={-(pt.nom.length * 15 + 30)} y={-38} width={pt.nom.length * 30 + 60} height={66} rx={20} fill="rgba(0,0,0,.75)" />
							<text textAnchor="middle" y={8} fontFamily={INTER} fontWeight={800} fontSize={40} fill="#fff">{pt.nom}</text></g>
					</g>;
				})}
			</svg>
			{titre && <AbsoluteFill style={{alignItems: 'center', paddingTop: 170}}><div style={{background: 'rgba(0,0,0,.6)', borderRadius: 28, padding: '18px 36px', fontFamily: INTER, fontWeight: 900, fontSize: 60, color: '#fff', opacity: entre(t, 0, 0.4)}}>{titre}</div></AbsoluteFill>}
		</AbsoluteFill>
	);
};
