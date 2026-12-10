// Les contours des pays (world-atlas, 1:50 000 000), corrigés une fois pour toutes vidéos.
// 3.17 (essai « deco-noel ») : world-atlas range la Crimée avec la Russie ; l'ONU (résolution 68/262) la reconnaît
// ukrainienne. Ici, son contour passe à l'Ukraine : toute carte de Clap la montre ukrainienne, sans retouche à la main.
// Les pays se nomment en anglais comme dans world-atlas (« France », « Germany », « United States of America »).
import {feature} from 'topojson-client';
import monde from 'world-atlas/countries-50m.json';

const dansCrimee = (poly: number[][][]) => {
	const r = poly[0];
	let lo = 0, la = 0;
	r.forEach((c) => {lo += c[0]; la += c[1];});
	lo /= r.length; la /= r.length;
	return lo > 32 && lo < 37 && la > 44 && la < 46.3;
};

export const PAYS_GEO: any[] = (() => {
	const P: any[] = (feature(monde as any, (monde as any).objects.countries) as any).features;
	const ru = P.find((p) => p.properties?.name === 'Russia'), ua = P.find((p) => p.properties?.name === 'Ukraine');
	if (!ru || !ua || ru.geometry?.type !== 'MultiPolygon') return P;
	const crimee = ru.geometry.coordinates.filter(dansCrimee);
	if (!crimee.length) return P;
	const polysUa = ua.geometry.type === 'Polygon' ? [ua.geometry.coordinates] : ua.geometry.coordinates;
	return P.map((p) => p === ru ? {...ru, geometry: {type: 'MultiPolygon', coordinates: ru.geometry.coordinates.filter((x: number[][][]) => !dansCrimee(x))}}
		: p === ua ? {...ua, geometry: {type: 'MultiPolygon', coordinates: [...polysUa, ...crimee]}} : p);
})();
