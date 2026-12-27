import React, {useEffect, useState} from 'react';
import {Composition, Still, delayRender, continueRender, staticFile} from 'remotion';
import {Film, DUREE, chargerPolices} from './Film';
import {Insecables} from './insecable';
import {APERCU} from './courante/apercu';
import {Planche, PLANCHE_L, PLANCHE_H, PlancheProps} from './Planche';
import {Compilation, calculerCompil, CompilProps} from './Compilation';
// L'aperçu (mascotte, style, images des réseaux) charge les polices du film, et en plus celles d'une identité de chaîne
// (2.42 : photo de profil et bannière) : Bricolage Grotesque, Baloo 2, Caladea (sérif, droit et italique), Instrument Sans.
const POLICES_MARQUE: [string, string, string, string?][] = [['Bricolage Grotesque', 'polices/Bricolage-600.ttf', '600'], ['Bricolage Grotesque', 'polices/Bricolage-800.ttf', '800'],
	['Baloo 2', 'polices/Baloo2-800.ttf', '800'], ['Caladea', 'polices/Caladea-700.ttf', '700'], ['Caladea', 'polices/Caladea-700-italique.ttf', '700', 'italic'],
	['Instrument Sans', 'polices/Instrument-400.ttf', '400'], ['Instrument Sans', 'polices/Instrument-700.ttf', '700']];
const chargerPolicesMarque = () => Promise.all(POLICES_MARQUE.map(([nom, f, w, s]) => new FontFace(nom, `url(${staticFile(f)})`, {weight: w, style: s || 'normal'}).load()
	.then((ff) => { (document.fonts as any).add(ff); }).catch(() => {})));
export const Apercu: React.FC = () => {
	// 3.34 : redessiné une fois les polices là, puis seulement photographié (avant, un mot modelé dans un dessin pouvait garder une police de secours)
	const [h] = useState(() => delayRender('police')), [pret, setPret] = useState(false);
	useEffect(() => { Promise.all([chargerPolices(), chargerPolicesMarque()]).then(() => setPret(true)); }, []);
	useEffect(() => { if (pret) continueRender(h); }, [pret, h]);
	return <><APERCU /><Insecables /></>;
};
// 3.33 : plusieurs aperçus d'un coup, un par image (outils/apercu.py) : le moteur ne se prépare qu'une fois
type TailleApercus = {l: number; h: number; n: number};
const Apercus: React.FC<TailleApercus> = () => <Apercu />;
const compilVide: CompilProps = {videos: [], format: 'horizontal'};
export const Root: React.FC = () => (
	<>
		<Composition id="Video" component={Film} durationInFrames={DUREE} fps={30} width={1080} height={1920} />
		<Still id="Apercu" component={Apercu} width={1080} height={1920} />
		<Composition id="Apercus" component={Apercus} defaultProps={{l: 1080, h: 1920, n: 1} as TailleApercus} calculateMetadata={({props}) => ({width: props.l, height: props.h, durationInFrames: props.n})} durationInFrames={1} fps={30} width={1080} height={1920} />
		{/* les images des réseaux (2.42) : photo de profil (carrée) et bannière YouTube (zone toujours visible : 1546 × 423 au centre) */}
		<Still id="Profil" component={Apercu} width={800} height={800} />
		<Still id="Banniere" component={Apercu} width={2560} height={1440} />
		<Still id="Planche" component={Planche} defaultProps={{debut: null, nombre: 12} as PlancheProps} width={PLANCHE_L} height={PLANCHE_H} />
		<Composition id="Compilation" component={Compilation} defaultProps={compilVide} calculateMetadata={calculerCompil} durationInFrames={1} fps={30} width={1920} height={1080} />
	</>
);
