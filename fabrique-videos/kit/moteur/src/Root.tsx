import React, {useEffect, useState} from 'react';
import {Composition, Still, delayRender, continueRender, staticFile} from 'remotion';
import {Film, DUREE, chargerPolices} from './Film';
import {APERCU} from './courante/apercu';
import {Planche, PLANCHE_L, PLANCHE_H, PlancheProps} from './Planche';
import {Compilation, calculerCompil, CompilProps} from './Compilation';
// L'aperçu (mascotte, style) charge la même police que le film.
const Apercu: React.FC = () => {
	const [h] = useState(() => delayRender('police'));
	useEffect(() => {
		chargerPolices().then(() => continueRender(h));
	}, [h]);
	return <APERCU />;
};
const compilVide: CompilProps = {videos: [], format: 'horizontal'};
export const Root: React.FC = () => (
	<>
		<Composition id="Video" component={Film} durationInFrames={DUREE} fps={30} width={1080} height={1920} />
		<Still id="Apercu" component={Apercu} width={1080} height={1920} />
		<Still id="Planche" component={Planche} defaultProps={{debut: null, nombre: 12} as PlancheProps} width={PLANCHE_L} height={PLANCHE_H} />
		<Composition id="Compilation" component={Compilation} defaultProps={compilVide} calculateMetadata={calculerCompil} durationInFrames={1} fps={30} width={1920} height={1080} />
	</>
);
