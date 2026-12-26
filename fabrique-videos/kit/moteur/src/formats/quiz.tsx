// Quiz, « Vrai ou faux ? » et l'écran de fin. Les temps sont ceux du plan (0 = début du plan).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {INTER, useT, ressort, entre, Fond, Etiquette, CompteARebours, SonJeu, PiqueDefi, BandeauDefi, Defi} from './base';
import {ID, POLICE_TITRE, ACCENT, SUR_ACCENT} from '../identite';
import {Media} from './media';
import {insecable} from '../insecable';
import {Eclat, Rayons, Reflet, Tension, TitreVivant, borne, doux, pose, rebond, repos, secousse} from '../vie';

// 3.17 (essai « records-pieges », 5,5 sur 10 : « que du texte sur fond uni, la moitié basse vide ») : chaque question, et
// l'ouverture, peut avoir une vraie image en fond (`image` = medias/… de outils/medias.py, photo ou vidéo avec `imageDuree`),
// assombrie pour que le texte se lise ; jamais une image qui donne la réponse (recettes/styles.md).
type ImageFond = {image?: string; imageDuree?: number};
// un nombre ne se coupe jamais en fin de ligne (« 7 / 000 m » à l'essai) : voir insecable.tsx
const FondQuiz: React.FC<{palette: string} & ImageFond> = ({palette, image, imageDuree}) =>
	image ? <Media src={image} duree={imageDuree} assombrir={0.75} /> : <Fond palette={palette} />;   // 3.18 : le voile de Media est plus clair au milieu ; 0,75 garde les réponses aussi lisibles qu’avant

/** 3.33 : ce qu'on voit de la question, en clair, dans un cadre au milieu du jeu (avant : une photo très assombrie derrière les
 *  textes, ou rien du tout). `illustration` : une photo ou une vidéo (« medias/… », avec `illustrationDuree` pour une vidéo), ou un
 *  dessin SVG de 940 × 440 ; `illustrationApres` : ce qu'on voit une fois la réponse donnée. Tout tient entre y = 190 et y = 1385 :
 *  au-dessus, les onglets des applications ; dessous, les sous-titres. Le cadre rétrécit tout seul quand la question est longue. */
type Vue = string | React.ReactNode;
type Illustration = {illustration?: Vue; illustrationApres?: Vue; illustrationDuree?: number};
const FILM = /\.(mp4|webm|mov)$/i;
const Contenu: React.FC<{v: Vue; duree?: number}> = ({v, duree}) => typeof v === 'string'
	? <Media src={v} duree={FILM.test(v) ? duree : undefined} assombrir={0} />
	: <svg viewBox="0 0 940 440" width="100%" height="100%" style={{display: 'block'}}>{v}</svg>;
const CadreJeu: React.FC<Illustration & {revele: number; bord: string; chrono: React.ReactNode; tampon?: React.ReactNode}> = ({illustration, illustrationApres, illustrationDuree, revele, bord, chrono, tampon}) => {
	const t = useT(), apres = t >= revele, k = illustrationApres ? entre(t, revele, revele + 0.25) : 0, coup = Math.max(0, 1 - (t - revele) * 3);
	const approche = apres ? 1.02 + 0.14 * (1 - pose((t - revele) / 0.5)) + 0.03 * borne((t - revele) / 4) : 1 + 0.07 * borne(t / Math.max(1, revele));
	return (
		<div style={{flex: '0 1 452px', minHeight: 190, width: 952, display: 'flex', justifyContent: 'center', alignItems: 'center'}}>
			<div style={{position: 'relative', height: '100%', maxWidth: '100%', aspectRatio: '952 / 452', boxSizing: 'border-box', border: `6px solid ${apres ? bord : 'rgba(255,255,255,.92)'}`, borderRadius: 38, boxShadow: '0 22px 50px rgba(0,0,0,.45)', transform: `scale(${((0.9 + 0.1 * pose(borne(t + 0.05) / 0.5)) * (apres ? 1 + 0.05 * coup : 1)).toFixed(4)})`}}>
				<div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 32, background: '#0b1020'}}>
					<div style={{position: 'absolute', inset: 0, transform: `scale(${approche.toFixed(4)})`}}>
						{k < 1 && <Contenu v={illustration} duree={illustrationDuree} />}
						{k > 0 && <div style={{position: 'absolute', inset: 0, opacity: k}}><Contenu v={illustrationApres} duree={illustrationDuree} /></div>}
					</div>
					<Reflet t={apres ? t - revele - 0.08 : t - 0.5} force={apres ? 0.6 : 0.3} />
				</div>
				<div style={{position: 'absolute', right: 14, bottom: 14}}>{chrono}</div>
				{tampon && <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center'}}>{tampon}</div>}
			</div>
		</div>
	);
};
/** la page d'un jeu avec son image : l'étiquette ou le défi en haut, la question, l'image, les réponses, l'explication */
const PageJeu: React.FC<{defi?: Defi; etiquette?: React.ReactNode; choc?: number; children: React.ReactNode}> = ({defi, etiquette, choc = -1, children}) => (
	<div style={{position: 'absolute', left: 0, width: 1080, top: defi ? 292 : 190, height: 1385 - (defi ? 292 : 190), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, fontFamily: INTER, transform: secousse(choc, 0.6) || undefined}}>
		{!defi && etiquette}
		{children}
	</div>
);
const Pourquoi: React.FC<{texte?: string; a: number}> = ({texte, a}) => (
	<div style={{flex: 'none', width: 830, height: 112, display: 'grid', placeItems: 'center', textWrap: 'balance', textAlign: 'center', fontSize: (texte || '').length > 74 ? 36 : 42, fontWeight: 700, lineHeight: 1.25, color: '#fff', textShadow: '0 3px 12px rgba(0,0,0,.5)', opacity: entre(useT(), a, a + 0.4)}}>{texte}</div>
);

const LETTRES = ['A', 'B', 'C', 'D'];
/** une question à choix : les réponses arrivent, le compte à rebours tourne, puis la bonne s'allume */
export const Quiz: React.FC<{question: string; choix: string[]; bonne: number; reflexion?: number; numero?: number; total?: number; explication?: string; palette?: string; debutChoix?: number; compteA?: number; defi?: Defi} & ImageFond & Illustration> = ({question, choix, bonne, reflexion = 3, numero, total, explication, palette = 'violet', debutChoix = 1.2, compteA, defi, image, imageDuree, illustration, illustrationApres, illustrationDuree}) => {
	const t = useT();
	// compteA : la seconde (dans le plan) où commence le compte à rebours = le début de la pause de la voix
	const dc0 = defi ? Math.min(debutChoix, 0.3) : debutChoix;   // la première question (avec le défi) : les réponses arrivent tout de suite
	// 3.17 (essai « records-pieges ») : toutes les réponses sont à l'écran avant le compte à rebours (avant, avec un compteA tôt,
	// la dernière arrivait pendant le « 3 » et on comptait sans elle)
	const dc = compteA !== undefined ? Math.max(0, Math.min(dc0, compteA - choix.length * 0.25 - 0.2)) : dc0;
	const finChoix = compteA ?? dc + choix.length * 0.25, revele = finChoix + reflexion;
	// la première question (avec le défi en haut) est déjà nette à la première image du plan
	const kq = ressort(t, defi ? -0.5 : 0);
	// 3.17 (« quelque chose change à l'image toutes les 1,5 à 2 s ») : pendant que la voix lit les réponses, avant le compte à
	// rebours, chaque réponse s'allume à son tour, toutes de la même façon (rien n'indique la bonne) : seule sa lettre bat, dans la
	// couleur vive de la chaîne ; jamais la réponse entière en blanc (le juge de l'essai y a lu « celle-ci est choisie »)
	const lu0 = dc + choix.length * 0.25 + 0.35, lu = compteA !== undefined && t >= lu0 && t < finChoix ? Math.floor((t - lu0) / 1.1) % choix.length : -1;
	const petit = Boolean(illustration), etiquette = numero && !defi ? <Etiquette texte={`Question ${numero}${total ? ' / ' + total : ''}`} style={{transform: `scale(${kq})`}} /> : null;
	const reponses = choix.map((c, i) => {
		const k = ressort(t, dc + i * 0.25, 200, 15), estBonne = i === bonne, apres = t >= revele;
		const allume = i === lu;
		const fond = apres ? (estBonne ? 'linear-gradient(90deg,#16a34a,#22c55e)' : 'rgba(255,255,255,.08)') : 'rgba(255,255,255,.14)';
		const bat = allume ? 1 + 0.12 * Math.abs(Math.sin((t - lu0) * Math.PI / 1.1)) : 1;
		// 3.34 : pendant le compte à rebours, toutes respirent de la même façon (rien n'indique la bonne) ; à la réponse, la bonne bondit, les autres reculent
		const u = t - revele, souffle = !apres && t >= finChoix ? 0.012 * Math.sin((t - finChoix) * Math.PI * 2 - i * 0.7) : 0, saut = apres ? (estBonne ? 0.05 + 0.09 * (1 - rebond(borne(u / 0.45))) : -0.05 * pose(u / 0.4)) : 0;
		return (
			<div key={i} style={{display: 'flex', alignItems: 'center', gap: petit ? 22 : 28, padding: petit ? '15px 22px' : '28px 34px', borderRadius: petit ? 26 : 30, background: fond, border: `3px solid ${apres && estBonne ? '#86efac' : 'rgba(255,255,255,.22)'}`, position: 'relative', zIndex: apres && estBonne ? 2 : undefined, boxShadow: apres && estBonne ? '0 0 60px rgba(34,197,94,.65)' : '0 10px 26px rgba(0,0,0,.22)', transform: `translateX(${(1 - k) * (i % 2 ? 120 : -120)}px) scale(${(1 + souffle + saut).toFixed(4)})`, opacity: Math.min(1, k * 1.5) * (apres && !estBonne ? 1 - 0.55 * pose(u / 0.4) : 1)}}>
				{apres && estBonne && <><div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 'inherit'}}><Reflet t={u - 0.05} force={0.7} /></div><Eclat t={u} ici taille={petit ? 0.42 : 0.6} /></>}
				<div style={{flex: 'none', width: petit ? 64 : 78, height: petit ? 64 : 78, borderRadius: petit ? 18 : 22, background: apres && estBonne ? '#fff' : allume ? ACCENT : 'rgba(255,255,255,.2)', color: apres && estBonne ? '#16a34a' : allume ? SUR_ACCENT : '#fff', transform: `scale(${bat})`, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: petit ? 38 : 44}}>{apres && estBonne ? '✓' : LETTRES[i]}</div>
				<div style={{fontWeight: 800, fontSize: petit ? (choix.length === 3 ? (c.length > 26 ? 40 : 46) : c.length > 14 ? 32 : c.length > 11 ? 38 : 46) : 54, lineHeight: petit ? 1.1 : undefined, color: '#fff'}}>{insecable(c)}</div>
			</div>
		);
	});
	if (illustration) return (
		<AbsoluteFill>
			<SonJeu t={revele} son="juste" />
			<Fond palette={palette} />
			<Tension t={t} debut={finChoix} duree={reflexion} />
			{defi && <BandeauDefi defi={defi} />}
			<PageJeu defi={defi} etiquette={etiquette} choc={t - revele}>
				<div style={{flex: 'none', width: 920, textAlign: 'center', fontFamily: ID ? POLICE_TITRE : INTER, fontWeight: 900, fontSize: question.length > 78 ? 52 : 62, lineHeight: 1.12, color: '#fff', textShadow: '0 6px 24px rgba(0,0,0,.35)', textWrap: 'balance' as never}}><TitreVivant texte={insecable(question)} t={defi ? t + 1 : t} pas={0.04} /></div>
				<CadreJeu illustration={illustration} illustrationApres={illustrationApres} illustrationDuree={illustrationDuree} revele={revele} bord="#22c55e" chrono={t < revele + 0.3 ? <CompteARebours debut={finChoix} duree={reflexion} taille={150} /> : null} />
				<div style={{flex: 'none', width: 920, display: 'grid', gridTemplateColumns: choix.length === 3 ? '1fr' : '1fr 1fr', gap: 16}}>{reponses}</div>
				<Pourquoi texte={explication} a={revele + 0.3} />
			</PageJeu>
		</AbsoluteFill>
	);
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="juste" />
			<FondQuiz palette={palette} image={image} imageDuree={imageDuree} />
			<Tension t={t} debut={finChoix} duree={reflexion} />
			{defi && <BandeauDefi defi={defi} />}
			<AbsoluteFill style={{alignItems: 'center', paddingTop: defi ? 260 : 190, fontFamily: INTER, transform: secousse(t - revele, 0.6) || undefined}}>
				{etiquette}
				<div style={{marginTop: 46, width: 940, textAlign: 'center', fontFamily: ID ? POLICE_TITRE : INTER, fontWeight: 900, fontSize: 74, lineHeight: 1.12, color: '#fff', textShadow: '0 6px 24px rgba(0,0,0,.35)'}}><TitreVivant texte={insecable(question)} t={defi ? t + 1 : t} pas={0.04} /></div>
				<div style={{marginTop: 60, width: 920, display: 'flex', flexDirection: 'column', gap: 26}}>
					{reponses}
				</div>
				<div style={{marginTop: 56, height: 220}}>
					{t < revele + 0.3 ? <CompteARebours debut={finChoix} duree={reflexion} /> : explication ? (
						<div style={{width: 830, textWrap: 'balance', textAlign: 'center', fontSize: 46, fontWeight: 600, lineHeight: 1.3, color: 'rgba(255,255,255,.95)', opacity: entre(t, revele + 0.3, revele + 0.7)}}>{explication}</div>
					) : null}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** « Vrai ou faux ? » : une affirmation, deux gros boutons, le compte à rebours, puis le tampon */
export const VraiFaux: React.FC<{affirmation: string; reponse: boolean; reflexion?: number; explication?: string; numero?: number; total?: number; palette?: string; compteA?: number; defi?: Defi} & ImageFond & Illustration> = ({affirmation, reponse, reflexion = 3, explication, numero, total, palette = 'nuit', compteA = 1.4, defi, image, imageDuree, illustration, illustrationApres, illustrationDuree}) => {
	const t = useT(), revele = compteA + reflexion, apres = t >= revele;
	const ka = ressort(t, defi ? -0.5 : 0), kb = ressort(t, defi ? 0.05 : 0.25), ks = ressort(t, revele, 260, 12), u = t - revele;
	const bouton = (vrai: boolean) => {
		const juste = vrai === reponse;
		// 3.34 : pendant le compte à rebours, un bouton puis l'autre, chacun son tour ; à la réponse, le bon s'enfonce et rebondit, l'autre recule
		const tour = !apres && t >= compteA ? 0.045 * Math.max(0, Math.sin((t - compteA) * Math.PI * 2 + (vrai ? 0 : Math.PI))) : 0;
		return (
			<div style={{flex: 1, position: 'relative', height: illustration ? 128 : 190, borderRadius: 36, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: illustration ? 58 : 70, color: '#fff', letterSpacing: 2,
				background: vrai ? 'linear-gradient(180deg,#22c55e,#15803d)' : 'linear-gradient(180deg,#ef4444,#b91c1c)', boxShadow: apres && juste ? `0 0 70px ${vrai ? 'rgba(34,197,94,.75)' : 'rgba(239,68,68,.75)'}` : '0 14px 0 rgba(0,0,0,.3)', zIndex: apres && juste ? 2 : undefined,
				opacity: apres && !juste ? (illustration ? 1 - 0.7 * pose(u / 0.35) : u > 0.75 ? 0 : 1) : 1, transform: `translateY(${((1 - kb) * 80 + (apres && juste ? 16 * Math.max(0, 1 - u * 6) : 0) + (apres && !juste && !illustration ? 2600 * u * u - 260 * Math.min(u, 0.3) : 0)).toFixed(2)}px) rotate(${(apres && !juste && !illustration ? (vrai ? -70 : 70) * Math.min(u, 1) : 0).toFixed(2)}deg) scale(${(apres ? (juste ? 1 + 0.06 * ks : 1 - 0.06 * pose(u / 0.35)) : 1 + tour).toFixed(4)})`}}>
				{apres && juste && <><div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 'inherit'}}><Reflet t={u - 0.1} force={0.7} /></div><Eclat t={u} ici taille={0.42} /></>}{vrai ? 'VRAI' : 'FAUX'}</div>
		);
	};
	const etiquette = <Etiquette texte={numero ? `Vrai ou faux ? ${numero}${total ? ' / ' + total : ''}` : 'Vrai ou faux ?'} style={{transform: `scale(${ka})`}} />;
	const tampon = <div style={{transform: `rotate(${(-12 + 5 * (1 - ks)).toFixed(2)}deg) scale(${(2.4 - 1.4 * ks + 0.02 * Math.sin(u * 5)).toFixed(4)})`, boxShadow: '0 24px 60px rgba(0,0,0,.45)', opacity: Math.min(1, ks * 2), border: `14px solid ${reponse ? '#22c55e' : '#ef4444'}`, color: reponse ? '#22c55e' : '#ef4444', borderRadius: 26, padding: '6px 40px', fontFamily: INTER, fontWeight: 900, fontSize: illustration ? 130 : 104, whiteSpace: 'nowrap', background: 'rgba(255,255,255,.94)'}}>{reponse ? 'VRAI !' : 'FAUX !'}</div>;
	if (illustration) return (
		<AbsoluteFill>
			<SonJeu t={revele} son="tampon" />
			<Fond palette={palette} />
			<Tension t={t} debut={compteA} duree={reflexion} />
			{defi && <BandeauDefi defi={defi} />}
			<PageJeu defi={defi} etiquette={etiquette} choc={u}>
				<div style={{flex: 'none', boxSizing: 'border-box', width: 940, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.96)', borderRadius: 36, padding: '26px 40px', boxShadow: '0 20px 50px rgba(0,0,0,.4)', transform: `${repos(t, 2, 0.5)} rotate(${((1 - ka) * -4).toFixed(3)}deg) scale(${(0.85 + 0.15 * ka).toFixed(4)})`, opacity: Math.min(1, ka * 1.5)}}>
					<div style={{fontWeight: 900, fontSize: affirmation.length > 84 ? 50 : 60, lineHeight: 1.14, color: '#111', textAlign: 'center', textWrap: 'balance' as never}}>{insecable(affirmation)}</div>
				</div>
				<CadreJeu illustration={illustration} illustrationApres={illustrationApres} illustrationDuree={illustrationDuree} revele={revele} bord={reponse ? '#22c55e' : '#ef4444'} chrono={!apres ? <CompteARebours debut={compteA} duree={reflexion} taille={150} /> : null}
					tampon={apres && t < revele + 1.5 ? <div style={{opacity: 1 - entre(t, revele + 1.2, revele + 1.5)}}>{tampon}</div> : null} />
				<div style={{flex: 'none', width: 940, display: 'flex', gap: 26}}>{bouton(true)}{bouton(false)}</div>
				<Pourquoi texte={explication} a={revele + 0.4} />
			</PageJeu>
		</AbsoluteFill>
	);
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="tampon" />
			<FondQuiz palette={palette} image={image} imageDuree={imageDuree} />
			<Tension t={t} debut={compteA} duree={reflexion} />
			{defi && <BandeauDefi defi={defi} />}
			<AbsoluteFill style={{alignItems: 'center', paddingTop: defi ? 260 : 190, fontFamily: INTER, transform: secousse(u, 0.8) || undefined}}>
				{!defi && etiquette}
				<div style={{marginTop: 50, width: 930, minHeight: 420, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.96)', borderRadius: 40, padding: '50px 50px', boxShadow: '0 24px 60px rgba(0,0,0,.4)', transform: `${repos(t, 2, 0.5)} rotate(${((1 - ka) * -4).toFixed(3)}deg) scale(${(0.85 + 0.15 * ka).toFixed(4)})`, opacity: Math.min(1, ka * 1.5)}}>
					<div style={{fontWeight: 900, fontSize: 70, lineHeight: 1.15, color: '#111', textAlign: 'center'}}>{insecable(affirmation)}</div>
				</div>
				{/* 3.34 : le mauvais bouton tombe, et le tampon claque à sa place (avant, le bon bouton cachait la moitié du tampon) */}
				<div style={{position: 'relative', marginTop: 56, width: 930, display: 'flex', gap: 30}}>{bouton(true)}{bouton(false)}
					{apres && <div style={{position: 'absolute', top: 0, height: 190, width: 450, [reponse ? 'right' : 'left']: 0, display: 'grid', placeItems: 'center', zIndex: 3}}>{tampon}</div>}
				</div>
				<div style={{marginTop: 56, height: 230, display: 'grid', placeItems: 'center'}}>
					{!apres ? <CompteARebours debut={compteA} duree={reflexion} /> : explication ? <div style={{width: 830, textWrap: 'balance', textAlign: 'center', fontSize: 46, fontWeight: 600, lineHeight: 1.3, color: '#fff', opacity: entre(t, revele + 0.4, revele + 0.8)}}>{explication}</div> : null}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** l'ouverture obligatoire des quiz et des « Vrai ou faux » : le défi, avec le vrai nombre de questions, dès l'image 0.
 *  La voix dit la même chose dans sa première phrase (« Tu fais 5 sur 5 ? »). Dessous, ce qui pique (3.12) : `chances` (la vraie
 *  chance au hasard, calculée) ou `pique` (une phrase vraie) ; jamais de pourcentage inventé. */
export const IntroQuiz: React.FC<{total: number; defi?: string; theme?: string; reflexion?: number; palette?: string; chances?: number | number[]; pique?: string} & ImageFond> = ({total, defi, theme, reflexion = 3, palette = 'violet', chances, pique, image, imageDuree}) => {
	// 3.12 (recettes/accroche.md) : l'image 0 est l'accroche, déjà en entier (avant, le « N/N » partait de rien et la première image était presque vide)
	const t = useT(), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), pulse = (1 + 0.03 * Math.sin(t * 6)) * (1 + 0.14 * (1 - pose(t / 0.45)));
	return (
		<AbsoluteFill>
			<FondQuiz palette={palette} image={image} imageDuree={imageDuree} />
			<Rayons t={t} y={theme ? 930 : 890} force={image ? 0.6 : 1} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center'}}>
				{theme && <Etiquette texte={theme} style={{transform: `scale(${k2})`, marginBottom: 40}} />}
				<div style={{fontWeight: 900, fontSize: 92, color: '#fff', lineHeight: 1.05, width: 940, opacity: Math.min(1, k * 1.6)}}>{defi || 'Tu fais'}</div>
				<div style={{fontWeight: 900, fontSize: total >= 10 ? 220 : 300, lineHeight: 1, color: '#ffd23f', marginTop: 10, transform: `scale(${Math.max(0.2, k) * pulse}) rotate(${(1 - k) * -10}deg)`, textShadow: '0 16px 0 rgba(0,0,0,.35)'}}>{total}/{total}<span style={{color: '#fff'}}> ?</span></div>
				<PiqueDefi total={total} chances={chances} pique={pique} regle={`${total} questions · ${reflexion} secondes pour répondre`} k={k2} />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** l'écran de fin des quiz : faire commenter. 3.34 : avec `total` (le nombre de questions), les notes possibles s'allument l'une après
 *  l'autre et la lumière ne s'arrête sur aucune ; sans lui, une bulle de commentaire s'écrit */
export const FinQuiz: React.FC<{texte?: string; sous?: string; palette?: string; total?: number}> = ({texte = 'Combien tu en as eu ?', sous = 'Dis-le en commentaire 👇', palette = 'violet', total}) => {
	// 3.17 (essai « records-pieges ») : déjà là à sa première image (avant, il partait de rien : une image vide à la fin)
	const t = useT(), k = ressort(t, -0.4), k2 = ressort(t, 0.25), notes = total && total <= 10 ? Array.from({length: total + 1}, (_, i) => i) : null;
	const cote = notes ? Math.min(150, (900 - 18 * (notes.length - 1)) / notes.length) : 0, tour = notes ? (t * 5) % (2 * notes.length - 2 || 1) : 0, ou = notes ? (tour < notes.length ? Math.floor(tour) : 2 * notes.length - 2 - Math.floor(tour)) : 0;
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<Rayons t={t} y={760} force={0.8} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center', paddingBottom: 260}}>
				<div style={{height: 210, marginBottom: 46, display: 'flex', alignItems: 'center', gap: 18}}>
					{notes ? notes.map((n) => { const kn = ressort(t, -0.12 + n * 0.05, 210, 13), vif = n === ou; return (
						<div key={n} style={{width: cote, height: cote, borderRadius: cote * 0.26, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: cote * 0.54, background: vif ? ACCENT : 'rgba(255,255,255,.14)', color: vif ? SUR_ACCENT : '#fff', border: `4px solid ${vif ? '#fff' : 'rgba(255,255,255,.3)'}`, boxShadow: vif ? `0 0 60px ${ACCENT}` : '0 12px 30px rgba(0,0,0,.3)', transform: `translateY(${((1 - kn) * 120 + Math.sin(t * 3 + n * 0.8) * 7 - (vif ? 16 : 0)).toFixed(2)}px) scale(${(Math.max(0, kn) * (vif ? 1.12 : 1)).toFixed(4)})`}}>{n}</div>); }) : (
						<svg width={330} height={210} viewBox="0 0 330 210" style={{overflow: 'visible', transform: `${repos(t, 1, 1.6)} scale(${k.toFixed(4)})`}}>
							<path d="M56 6H274a50 50 0 0 1 50 50v62a50 50 0 0 1-50 50H152l-52 40v-40H56A50 50 0 0 1 6 118V56A50 50 0 0 1 56 6Z" fill={ACCENT} />
							{[0, 1, 2].map((i) => <circle key={i} cx={97 + i * 68} cy={88 - 24 * Math.max(0, Math.sin(t * 7 - i * 0.8))} r={21} fill={SUR_ACCENT} />)}
						</svg>)}
				</div>
				<div style={{fontWeight: 900, fontSize: 110, color: '#fff', lineHeight: 1.05, width: 940, transform: `scale(${(k * (1 + 0.012 * Math.sin(t * 2.4))).toFixed(4)})`, textShadow: '0 10px 40px rgba(0,0,0,.4)'}}><TitreVivant texte={texte} t={t + 0.3} /></div>
				<div style={{marginTop: 40, fontWeight: 800, fontSize: 64, color: '#ffd23f', transform: `translateY(${((1 - k2) * 40 + 6 * Math.sin(t * 5) * doux((t - 0.8) / 0.4)).toFixed(2)}px)`, opacity: k2}}>{sous}</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
