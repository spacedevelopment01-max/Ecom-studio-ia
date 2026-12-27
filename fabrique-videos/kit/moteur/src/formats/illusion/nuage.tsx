// Clap, style « illusion » (illusions d'optique) : un vrai petit mobile suspendu devant un décor, qui tourne sur lui-même. Rien ne dit
// dans quel sens : c'est le défi. Tout vient de medias/scene.json et medias/illusion.bin (outils/illusions/fabriquer.py), et plans.tsx
// n'a qu'une ligne : <Illusion />.
import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {IPS, useDonnees, useOctets} from '../physique';
import {Mots, Toile} from '../../toile';
import {imageDe, toileDe, useImages, usePolice} from '../../relief';
import {POLICE_TITRE} from '../../identite';
import {BRICOLAGE, usePolicesA} from '../trait';
import {pose} from '../../vie';
import {adresseMonde, corde, mettre, mondeDe, ombrePanneau, panneau, peindreTitre, OEIL} from './decor';
import {lireAncienne, lireSujet, type Scene} from './donnees';
import {cerceau, dessinerSujet, etabli, zoneDe, type Etabli} from './matieres';

const LARGE = 980, TOURNE = 0.42, TOMBE = 0.26;   // la feuille du défi se soulève en 0,42 s ; la pancarte tombe en 0,26 s
/** la pancarte tombe du plafond, ses cordes l'arrêtent net, elle remonte un rien et se pose (jamais plus de 15 points trop bas) */
const chute = (age: number, haut: number) => (age < TOMBE ? -haut * (1 - (age / TOMBE) ** 2) : age < 1.1 ? 24 * Math.sin(((age - TOMBE) * Math.PI) / 0.15) * Math.exp((TOMBE - age) * 6.5) : 0);

const Scene3: React.FC<{S0: any; pret: () => void}> = ({S0, pret}) => {
	const f = useCurrentFrame(), t = f / IPS, neuve = S0.version >= 3, o = useOctets(neuve ? 'illusion.bin' : 'nuage.bin'), D = useMemo(() => (o ? (neuve ? lireSujet(S0 as Scene, o) : lireAncienne(S0, o)) : null), [o, S0, neuve]);
	const S: Scene = D ? D.S : S0, M = mondeDe(S.monde), adresse = adresseMonde(S.monde), la = useImages([adresse]), lettres = usePolicesA(), venue = usePolice(POLICE_TITRE), prete = !!D && la && lettres, dit = useRef(false);
	const garde = useRef(new Map<string, HTMLCanvasElement>()), scene = useRef<CanvasRenderingContext2D | null>(null), table = useRef<Etabli | null>(null);
	useLayoutEffect(() => { if (prete && !dit.current) { dit.current = true; pret(); } });
	if (!D || !prete) return <AbsoluteFill style={{background: '#efe6d6'}} />;
	const {titre: [yt, ht, nt], defi: [yd, hd, nd]} = S.textes, taille = (p: string, l: number) => mettre(p, BRICOLAGE, 800, l - 84, hd - 34, nd, 64, 1.12), mise = mettre(S.accroche, POLICE_TITRE, 400, 940, ht, nt, 116, 1.0), l = 2 * Math.round(Math.min(LARGE, Math.max(600, ...S.defi.map(([, , p]) => taille(p, LARGE).largeur + 104))) / 2), x = 540 - l / 2, Z = zoneDe(S);
	const une = (cle: string, faire: () => HTMLCanvasElement) => { const deja = garde.current.get(cle); if (deja) return deja; const c = faire(); garde.current.set(cle, c); return c; }, toile = (cle: string, h: number, peindre: (c: CanvasRenderingContext2D) => void) => une(cle, () => { const c = toileDe(1080, h); peindre(c.getContext('2d')!); return c; });
	const n = S.defi.filter(([a]) => t >= a - 1e-6).length - 1, age = n < 0 ? 0 : t - S.defi[n][0], carte = (i: number) => une(S.defi[i][2], () => panneau(S.defi[i][2], BRICOLAGE, l, hd, nd, M.panneau));
	// la première phrase tombe au bout de ses cordes, derrière l'accroche ; les suivantes sont dessous : la feuille du dessus se soulève
	const y = n < 0 ? 0 : Math.round(yd + (n === 0 ? chute(age, yd + hd + 60) : 0)), leve = n > 0 && age < TOURNE ? pose(age / TOURNE) : 1, cle = `${adresse}|${venue}|${n}|${y}|${leve < 1 ? leve.toFixed(4) : 1}`, dite = n < 0 ? null : taille(S.defi[n][2], l);
	return (
		<AbsoluteFill>
			<Toile x={0} y={0} l={1080} h={1920} opaque cle={cle} peindre={(c) => {
				scene.current = c; c.drawImage(toile('decor', 1920, (g) => { g.drawImage(imageDe(adresse)!, -40, -71); if (S.attache) corde(g, S.attache[0], -10, S.attache[0], S.attache[1] + 2, M.corde, 62, 2.6); cerceau(g, S, M.cerceau); }), 0, 0);
				if (n >= 0) {
					for (const q of [x + OEIL, x + l - OEIL]) corde(c, q, -10, q, y + 21, M.corde, 26); c.drawImage(toile('ombre', hd + 90, (g) => ombrePanneau(g, x, 20, l, hd)), 0, y - 20); c.drawImage(carte(n), x, y);
					if (leve < 1) { const k = Math.max(0.01, Math.cos((leve * Math.PI) / 2)); c.save(); c.translate(x, y + 21); c.scale(1, k); c.drawImage(carte(n - 1), 0, -21); c.globalAlpha = 0.5 * (1 - k); c.fillStyle = '#1a0f0a'; c.beginPath(); c.roundRect(0, -21, l, hd, 24); c.fill(); c.restore(); }
				}
				c.drawImage(toile(`titre|${venue}`, ht + 140, (g) => { g.translate(0, 60 - yt); peindreTitre(g, mise, POLICE_TITRE, M.lettres, yt, ht); }), 0, yt - 60);
			}} />
			<Toile {...Z} opaque cle={`${f}|${cle}`} peindre={(c) => {
				const e = (table.current = table.current || etabli(Z.l, Z.h)); if (e.cle !== cle) { e.cle = cle; e.fond.set(new Uint32Array(scene.current!.getImageData(Z.x, Z.y, Z.l, Z.h).data.buffer)); }
				c.putImageData(dessinerSujet(e, D, Math.min(f, S.images - 1), Z.x, Z.y), 0, 0);
			}} />
			{mise.lignes.map((s, i) => <Mots key={i} x={540} y={yt + ht / 2 + (i - (mise.lignes.length - 1) / 2) * mise.taille} texte={s} police={POLICE_TITRE} taille={mise.taille} pas={1} />)}
			{dite && y > 0 && <Mots x={540} y={y + hd / 2 + 4} texte={dite.lignes.join(String.fromCharCode(10))} police={BRICOLAGE} graisse={800} taille={dite.taille} pas={1.12} />}
		</AbsoluteFill>
	);
};

export const Illusion: React.FC = () => {
	const S = useDonnees<any>('scene.json'), [h] = useState(() => delayRender('illusion'));
	return S ? <Scene3 S0={S} pret={() => continueRender(h)} /> : <AbsoluteFill style={{background: '#efe6d6'}} />;
};
