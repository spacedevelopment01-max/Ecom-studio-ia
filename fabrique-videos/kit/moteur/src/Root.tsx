import React, {useEffect, useState} from 'react';
import {Composition, Still, delayRender, continueRender, staticFile} from 'remotion';
import {Film, DUREE} from './Film';
import {APERCU} from './courante/apercu';
// L'aperçu (mascotte, style) charge la même police que le film.
const Apercu: React.FC = () => {
	const [h] = useState(() => delayRender('police'));
	useEffect(() => {
		const ff = new FontFace('Lilita', `url(${staticFile('Lilita.woff2')})`);
		ff.load().then(() => { (document.fonts as any).add(ff); continueRender(h); }).catch(() => continueRender(h));
	}, [h]);
	return <APERCU />;
};
export const Root: React.FC = () => (
	<>
		<Composition id="Video" component={Film} durationInFrames={DUREE} fps={30} width={1080} height={1920} />
		<Still id="Apercu" component={Apercu} width={1080} height={1920} />
	</>
);
