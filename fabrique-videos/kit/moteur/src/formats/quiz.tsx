// Quiz, « Vrai ou faux ? » et l'écran de fin. Les temps sont ceux du plan (0 = début du plan).
// 26 décembre 2026 (« une nette amélioration visuelle dans tout, pas juste un fond ») : une vraie borne de jeu. La question est sur une
// enseigne qui bascule pour montrer l'explication, ce dont on parle est en grand dans une vitrine profonde, les réponses sont de grosses
// touches qui s'enfoncent, le temps est un vrai chronomètre. Plus de rayons, plus de lueurs (formats/jeu.tsx, relief.tsx).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {INTER, useT, ressort, SonJeu, BandeauDefi, PiqueDefi, Defi} from './base';
import {POLICE_TITRE} from '../identite';
import {Media} from './media';
import {insecable} from '../insecable';
import {borne, pose, rebond, secousse} from '../vie';
import {Emo, Piece, Relief, TitreRelief, Touche, fichierEmo, ton} from '../relief';
import {Accessoires, Chrono, Claque, Confettis, Enseigne, Illustration, Jeu, Plaque, PieceLibre, PlateauJeu, ROUGE, VERT, VitrineJeu, couleursJeu} from './jeu';

// `image` : une vraie photo ou une vidéo derrière le jeu ; `illustration` : ce qu'on voit de la question, dans la vitrine : une photo ou une
// vidéo (« medias/… »), un ou plusieurs objets en 3D (« 🗼 »), ou un dessin SVG de 940 × 440 ; `illustrationApres` : ce qu'on voit une fois la
// réponse donnée. Tout tient entre y = 190 et y = 1385 : au-dessus, les onglets des applications ; dessous, les sous-titres.
type ImageFond = {image?: string; imageDuree?: number};
const FondQuiz: React.FC<{palette: string; objets?: boolean} & ImageFond> = ({palette, image, imageDuree, objets}) => image ? <Media src={image} duree={imageDuree} assombrir={0.5} /> : <PlateauJeu nom="cannele" palette={palette} objets={objets} />;
/** la page d'un jeu : le défi (ou le numéro) en haut, puis l'enseigne, la vitrine, les touches */
const PageJeu: React.FC<{J: Jeu; defi?: Defi; numero?: string; choc?: number; children: React.ReactNode}> = ({J, defi, numero, choc = -1, children}) => (
	<div style={{position: 'absolute', left: 0, width: 1080, top: 186, height: 1385 - 186, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', fontFamily: INTER, transform: secousse(choc, 0.5) || undefined}}>
		{defi ? <div style={{flex: 'none', height: 78}}><BandeauDefi defi={defi} top={4} encre={J.encre} /></div> : numero ? <Plaque J={J} contenu={{padding: '9px 34px 12px'}}><span style={{fontFamily: POLICE_TITRE, fontWeight: 900, fontSize: 38, letterSpacing: 2, color: '#fff', textTransform: 'uppercase'}}>{numero}</span></Plaque> : null}
		{children}
	</div>
);
const LETTRES = ['A', 'B', 'C', 'D'];
/** la pastille de la lettre (ou du ✓), une vraie pièce ronde vissée sur la touche */
const Pastille: React.FC<{texte: string; couleur: string; encre: string; taille: number; bat?: number}> = ({texte, couleur, encre, taille, bat = 1}) => (
	<div style={{flex: 'none', width: taille, height: taille, position: 'relative', transform: `scale(${bat.toFixed(4)})`}}><PieceLibre nom="pastille" k={taille / 100} teintes={[couleur]} /><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: taille * 0.56, lineHeight: 1, color: encre}}>{texte}</div></div>
);
/** une question à choix : les réponses arrivent, le chronomètre tourne, puis la bonne touche s'enfonce */
export const Quiz: React.FC<{question: string; choix: string[]; bonne: number; reflexion?: number; numero?: number; total?: number; explication?: string; palette?: string; debutChoix?: number; compteA?: number; defi?: Defi} & ImageFond & Illustration> = ({question, choix, bonne, reflexion = 3, numero, total, explication, palette = 'violet', debutChoix = 1.2, compteA, defi, image, imageDuree, illustration, illustrationApres, illustrationDuree}) => {
	const t = useT(), J = couleursJeu(palette);
	// compteA : la seconde (dans le plan) où commence le compte à rebours = le début de la pause de la voix
	const dc0 = defi ? Math.min(debutChoix, 0.3) : debutChoix;   // la première question (avec le défi) : les réponses arrivent tout de suite
	// 3.17 (essai « records-pieges ») : toutes les réponses sont à l'écran avant le compte à rebours
	const dc = compteA !== undefined ? Math.max(0, Math.min(dc0, compteA - choix.length * 0.25 - 0.2)) : dc0;
	const finChoix = compteA ?? dc + choix.length * 0.25, revele = finChoix + reflexion, u = t - revele, apres = u >= 0;
	const kq = ressort(t, defi ? -0.5 : 0);   // la première question est déjà nette à la première image du plan
	// 3.17 : pendant que la voix lit les réponses, chaque réponse s'allume à son tour, toutes de la même façon (rien n'indique la bonne) : seule sa pastille bat
	const lu0 = dc + choix.length * 0.25 + 0.35, lu = compteA !== undefined && t >= lu0 && t < finChoix ? Math.floor((t - lu0) / 1.1) % choix.length : -1;
	const deux = choix.length === 4 || (choix.length === 2 && choix.every((c) => c.length < 13)), seul = !illustration, l = deux ? 484 : 990, n = deux ? Math.ceil(choix.length / 2) : choix.length, h = seul ? (n > 2 ? 150 : 176) : n > 2 ? 104 : 122, ecart = seul ? 30 : 24;
	const hv = 1199 - (defi || numero ? 92 : 0) - (question.length > 62 ? 236 : 194) - n * h - (n - 1) * ecart - 78;
	const touches = choix.map((c, i) => {
		const k = ressort(t, dc + i * 0.25, 200, 15), juste = i === bonne, allume = i === lu, bat = allume ? 1 + 0.13 * Math.abs(Math.sin((t - lu0) * Math.PI / 1.1)) : 1, tour = !apres && t >= finChoix ? Math.max(0, Math.sin((t - finChoix) * Math.PI * 2 - i * (Math.PI * 2 / choix.length))) : 0;
		// à la réponse : la bonne s'enfonce d'un coup, passe au vert et remonte à moitié ; les autres rentrent dans le mur et s'éteignent
		const appui = !apres ? (allume ? 0.4 : tour > 0.82 ? 0.4 : 0) : juste ? (u < 0.16 ? 1 : 0.4) : u < 0.06 ? 0.4 : 1, couleur = !apres ? J.clair : juste ? VERT : ton(J.mur, 0.5, 0.8), encre = !apres ? J.encre : '#fff';
		const long = c.length, taille = deux ? (long > 22 ? 34 : long > 15 ? 40 : long > 11 ? 46 : 54) : long > 34 ? 42 : long > 24 ? 48 : seul ? 62 : 56;
		return (
			<Touche key={i} l={l} h={h} couleur={couleur} appui={appui} e={seul ? 1 : 0.86} style={{zIndex: apres && juste ? 2 : undefined, opacity: Math.min(1, k * 1.6), transform: `translate(${((1 - k) * (i % 2 ? 160 : -160)).toFixed(1)}px, ${(appui < 0.34 ? 0 : appui < 0.75 ? 10 : 18)}px) scale(${(apres && juste ? 1 + 0.05 * (1 - rebond(borne(u / 0.5))) : 1).toFixed(4)})`}}>
				<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: deux ? 18 : 26, padding: `0 ${deux ? 20 : 26}px`, opacity: apres && !juste ? 1 - 0.5 * pose(u / 0.3) : 1}}>
					<Pastille texte={apres && juste ? '✓' : apres ? '✕' : LETTRES[i]} couleur={apres ? (juste ? '#ffffff' : ton(J.mur, 0.4, 0.8)) : J.vif} encre={apres ? (juste ? VERT : '#fff') : J.survif} taille={h * 0.66} bat={bat} />
					<div style={{fontFamily: INTER, fontWeight: 900, fontSize: taille, lineHeight: 1.04, color: encre}}>{insecable(c)}</div>
				</div>
			</Touche>
		);
	});
	const chrono = <Chrono t={t} debut={finChoix} duree={reflexion} J={J} taille={seul ? 250 : 176} />;
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="juste" />
			<FondQuiz palette={palette} image={image} imageDuree={imageDuree} objets={seul} />
			<PageJeu J={J} defi={defi} numero={numero && !defi ? `Question ${numero}${total ? ' / ' + total : ''}` : undefined} choc={u}>
				<Enseigne texte={insecable(question) as string} verso={explication} retourne={u - 0.25} J={J} taille={question.length > 78 ? 52 : seul ? 74 : 62} arrive={kq} minH={seul ? 300 : 180} />
				{!seul && <VitrineJeu illustration={illustration} illustrationApres={illustrationApres} illustrationDuree={illustrationDuree} h={Math.max(230, hv)} J={J} t={t} revele={revele} arrive={kq}><div style={{position: 'absolute', right: 22, bottom: -18, zIndex: 3}}>{chrono}</div></VitrineJeu>}
				{seul && <div style={{height: 262, display: 'grid', placeItems: 'center'}}>{chrono}</div>}
				<div style={{flex: 'none', width: 990, display: 'grid', gridTemplateColumns: deux ? '1fr 1fr' : '1fr', gap: ecart, justifyItems: 'center', order: seul ? 1 : 3}}>{touches}</div>
			</PageJeu>
			<Confettis t={u} x={deux ? (bonne % 2 ? 790 : 290) : 540} y={1385 - (n - 1 - (deux ? Math.floor(bonne / 2) : bonne)) * (h + ecart) - h / 2 - (seul ? 290 : 0)} couleurs={[J.vif, J.second, '#ffffff', VERT]} force={0.9} />
		</AbsoluteFill>
	);
};
/** « Vrai ou faux ? » : l'affirmation sur son enseigne, deux gros boutons de borne, le chronomètre ; le bon s'enfonce et le mot claque */
export const VraiFaux: React.FC<{affirmation: string; reponse: boolean; reflexion?: number; explication?: string; numero?: number; total?: number; palette?: string; compteA?: number; defi?: Defi} & ImageFond & Illustration> = ({affirmation, reponse, reflexion = 3, explication, numero, total, palette = 'nuit', compteA = 1.4, defi, image, imageDuree, illustration, illustrationApres, illustrationDuree}) => {
	const t = useT(), J = couleursJeu(palette), revele = compteA + reflexion, u = t - revele, apres = u >= 0, ka = ressort(t, defi ? -0.5 : 0), seul = !illustration, d = seul ? 420 : 316;
	const bouton = (vrai: boolean) => {
		const juste = vrai === reponse, kb = ressort(t, (defi ? 0.02 : 0.2) + (vrai ? 0 : 0.12), 210, 14), tour = !apres && t >= compteA ? Math.sin((t - compteA) * Math.PI * 2 + (vrai ? 0 : Math.PI)) : 0;
		const nom = apres && juste ? (u < 0.22 ? 'arcade-bas' : 'arcade-mi') : tour > 0.75 ? 'arcade-mi' : 'arcade-haut', enfonce = nom === 'arcade-bas' ? 14 : nom === 'arcade-mi' ? 7 : 0, c = vrai ? VERT : ROUGE, eteint = apres && !juste ? pose(u / 0.35) : 0;
		return (
			<div style={{position: 'relative', width: d, height: d, transform: `translateY(${((1 - kb) * 220).toFixed(1)}px) scale(${(apres && juste ? 1 + 0.08 * (1 - rebond(borne(u / 0.5))) : 1 - 0.1 * eteint).toFixed(4)})`, opacity: Math.min(1, kb * 1.6)}}>
				<Piece nom={nom} l={d} h={d} teintes={[eteint ? ton(c, 0.44, 1 - 0.7 * eteint) : c, '#dfe3ea']} />
				<div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', transform: `translateY(${(enfonce * d / 360 - d * 0.045).toFixed(1)}px)`, opacity: 1 - 0.45 * eteint}}><Relief texte={vrai ? 'VRAI' : 'FAUX'} taille={Math.round(d * 0.225)} couleur="#ffffff" ep={Math.round(d * 0.02)} ombre={6} serre={2} /></div>
			</div>
		);
	};
	const hv = 1199 - (defi || numero ? 92 : 0) - (affirmation.length > 62 ? 236 : 194) - d - 70, chrono = <Chrono t={t} debut={compteA} duree={reflexion} J={J} taille={seul ? 250 : 176} />, mot = <Claque texte={reponse ? 'VRAI !' : 'FAUX !'} t={u - 0.06} couleur={reponse ? VERT : ROUGE} taille={seul ? 200 : 210} />;
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="tampon" />
			<FondQuiz palette={palette} image={image} imageDuree={imageDuree} objets={seul} />
			<PageJeu J={J} defi={defi} numero={defi ? undefined : numero ? `Vrai ou faux ? ${numero}${total ? ' / ' + total : ''}` : 'Vrai ou faux ?'} choc={u}>
				<Enseigne texte={insecable(affirmation) as string} verso={explication} retourne={u - 0.55} J={J} taille={affirmation.length > 84 ? 50 : seul ? 72 : 60} arrive={ka} minH={seul ? 330 : 180} />
				{!seul && <VitrineJeu illustration={illustration} illustrationApres={illustrationApres} illustrationDuree={illustrationDuree} h={Math.max(230, hv)} J={J} t={t} revele={revele} juste={reponse ? VERT : ROUGE} arrive={ka}><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', zIndex: 2, opacity: 1 - borne((u - 1.35) / 0.25)}}>{u < 1.6 && mot}</div><div style={{position: 'absolute', right: 22, bottom: -18, zIndex: 3}}>{chrono}</div></VitrineJeu>}
				{seul && <div style={{height: 268, position: 'relative', display: 'grid', placeItems: 'center'}}><div style={{gridArea: '1 / 1'}}>{chrono}</div><div style={{gridArea: '1 / 1'}}>{mot}</div></div>}
				<div style={{flex: 'none', width: 990, display: 'flex', justifyContent: 'space-around'}}>{bouton(true)}{bouton(false)}</div>
			</PageJeu>
			<Confettis t={u} x={reponse ? 290 : 790} y={1230} couleurs={[J.vif, J.second, '#ffffff', reponse ? VERT : ROUGE]} force={0.9} />
		</AbsoluteFill>
	);
};
/** l'ouverture obligatoire des quiz et des « Vrai ou faux » : le défi, avec le vrai nombre de questions, dès l'image 0.
 *  La voix dit la même chose dans sa première phrase (« Tu fais 5 sur 5 ? »). Dessous, ce qui pique (3.12) : `chances` (la vraie
 *  chance au hasard, calculée) ou `pique` (une phrase vraie) ; jamais de pourcentage inventé. */
export const IntroQuiz: React.FC<{total: number; defi?: string; theme?: string; reflexion?: number; palette?: string; chances?: number | number[]; pique?: string; objets?: string} & ImageFond> = ({total, defi, theme, reflexion = 3, palette = 'violet', chances, pique, image, imageDuree, objets}) => {
	// 3.12 (recettes/accroche.md) : l'image 0 est l'accroche, déjà en entier
	const t = useT(), J = couleursJeu(palette), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), L = objets ? objets.split(/\s+/).filter((e) => fichierEmo(e)) : undefined;
	const chute = (i: number) => { const v = borne((t + 0.24 - i * 0.05) / 0.5), y = -150 * (1 - v) * (1 - v), e = v < 1 ? 1 : 1 + 0.06 * Math.exp(-(t - 0.26 - i * 0.05) * 9) * Math.sin((t - 0.26 - i * 0.05) * 26); return `translateY(${y.toFixed(1)}px) scale(${(2 - e).toFixed(4)}, ${e.toFixed(4)}) rotate(${(1.5 * Math.sin(t * 1.7 + i)).toFixed(2)}deg)`; }, taille = total >= 10 ? 300 : 400;
	return (
		<AbsoluteFill>
			{image ? <Media src={image} duree={imageDuree} assombrir={0.35} /> : <PlateauJeu nom="arches" palette={palette} />}
			<Accessoires liste={L} />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 196, display: 'grid', justifyItems: 'center'}}>{theme && <Plaque J={J} teinte={J.vif} style={{transform: `scale(${k2.toFixed(3)})`}}><span style={{fontFamily: POLICE_TITRE, fontWeight: 900, fontSize: 42, letterSpacing: 2, color: J.survif, textTransform: 'uppercase'}}>{theme}</span></Plaque>}</div>
				<div style={{position: 'absolute', top: theme ? 330 : 290, transform: `scale(${(0.9 + 0.1 * k).toFixed(4)})`}}><Relief texte={defi || 'Tu fais'} taille={(defi || '').length > 12 ? 108 : 150} couleur="#ffffff" cote={ton(J.mur, 0.62, 1)} /></div>
				<div style={{position: 'absolute', top: theme ? 500 : 470, display: 'flex', alignItems: 'center'}}>{[String(total), '/', String(total), '?'].map((x, i) => <span key={i} style={{display: 'inline-block', transformOrigin: '50% 90%', transform: chute(i), margin: i === 3 ? '0 0 0 26px' : i === 1 ? '0 -22px 0 10px' : 0}}><Relief texte={x} taille={taille} couleur={i === 3 ? '#ffffff' : J.vif} cote={i === 3 ? ton(J.mur, 0.62, 1) : undefined} ep={Math.round(taille * 0.13)} ombre={46} /></span>)}</div>
				<div style={{position: 'absolute', top: 976}}><PiqueDefi total={total} chances={chances} pique={pique} regle={`${total} questions · ${reflexion} secondes pour répondre`} k={k2} fond={J.vif} encre={J.encre} police={chances ? INTER : POLICE_TITRE} /></div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** l'écran de fin des quiz : faire commenter. Avec `total` (le nombre de questions), les notes possibles sont des touches qui s'enfoncent l'une après
 *  l'autre, sans s'arrêter sur aucune ; sans lui, une bulle de commentaire s'écrit */
export const FinQuiz: React.FC<{texte?: string; sous?: string; palette?: string; total?: number}> = ({texte = 'Combien tu en as eu ?', sous = 'Dis-le en commentaire 👇', palette = 'violet', total}) => {
	const t = useT(), J = couleursJeu(palette), k = ressort(t, -0.4), k2 = ressort(t, 0.25), notes = total && total <= 10 ? Array.from({length: total + 1}, (_, i) => i) : null, cote = notes ? Math.min(158, (930 - 26 * (notes.length - 1)) / notes.length) : 0, tour = notes ? (t * 5) % (2 * notes.length - 2 || 1) : 0, ou = notes ? (tour < notes.length ? Math.floor(tour) : 2 * notes.length - 2 - Math.floor(tour)) : 0;
	return (
		<AbsoluteFill>
			<PlateauJeu nom="arches" palette={palette} objets />
			<AbsoluteFill style={{alignItems: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{position: 'absolute', top: 330, width: 960, height: 330, display: 'grid', placeItems: 'center', transform: `scale(${k.toFixed(4)})`, textWrap: 'balance' as never}}><TitreRelief texte={texte} t={t + 0.6} taille={texte.length > 24 ? 112 : 132} cote={ton(J.mur, 0.62, 1)} /></div>
				<div style={{position: 'absolute', top: 730, height: 190, display: 'flex', alignItems: 'center', gap: 26}}>
					{notes ? notes.map((n) => { const kn = ressort(t, -0.12 + n * 0.05, 210, 13), vif = n === ou; return <div key={n} style={{transform: `scale(${Math.max(0, kn).toFixed(4)})`}}><Touche l={cote} h={cote} e={Math.min(0.9, cote / 150)} couleur={vif ? J.vif : J.clair} appui={vif ? 1 : 0}><div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: cote * 0.56, color: vif ? J.survif : J.encre}}>{n}</div></Touche></div>; })
						: <Emo e="💬" taille={230} style={{transform: `rotate(${(5 * Math.sin(t * 3)).toFixed(2)}deg) scale(${k.toFixed(4)})`}} />}
				</div>
				<div style={{position: 'absolute', top: 1010, opacity: k2, transform: `translateY(${((1 - k2) * 40).toFixed(1)}px)`}}><Plaque J={J} teinte={J.vif} contenu={{padding: '16px 48px 20px', display: 'flex', alignItems: 'center', gap: 18}}><span style={{fontWeight: 900, fontSize: 54, color: J.survif}}>{sous.replace(/\s*👇\s*$/u, '')}</span>{/👇/u.test(sous) && <div style={{width: 96, height: 96, borderRadius: '50%', background: J.survif, display: 'grid', placeItems: 'center', margin: '-6px -22px -6px 4px'}}><Emo e="👇" taille={72} style={{transform: `translateY(${(6 * Math.sin(t * 7)).toFixed(1)}px)`}} /></div>}</Plaque></div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

