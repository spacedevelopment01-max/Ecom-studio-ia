// Quiz, « Vrai ou faux ? » et l'écran de fin. Les temps sont ceux du plan (0 = début du plan).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {INTER, useT, ressort, entre, Fond, Etiquette, CompteARebours, SonJeu} from './base';

const LETTRES = ['A', 'B', 'C', 'D'];
/** 3.12 (recettes/accroche.md) : le défi reste visible pendant tout le jeu, une pastille par question (faites, en cours, à venir) :
 *  le spectateur voit que c'est court et où il en est, et le « N/N » de l'ouverture continue de le piquer */
export const PointsDefi: React.FC<{total: number; actuelle: number}> = ({total, actuelle}) => {
	const t = useT();
	return (
		<div style={{display: 'flex', alignItems: 'center', gap: 12}}>
			{Array.from({length: total}, (_, i) => {
				const fait = i + 1 < actuelle, ici = i + 1 === actuelle, s = ici ? 1 + 0.12 * Math.sin(t * 6) : 1;
				return <div key={i} style={{width: 26, height: 26, borderRadius: 99, transform: `scale(${s})`, background: fait ? '#fff' : ici ? '#ffd23f' : 'transparent', border: `4px solid ${fait || ici ? 'transparent' : 'rgba(255,255,255,.55)'}`, boxShadow: ici ? '0 0 18px rgba(255,210,63,.8)' : 'none'}} />;
			})}
		</div>
	);
};
/** une question à choix : les réponses arrivent, le compte à rebours tourne, puis la bonne s'allume */
export const Quiz: React.FC<{question: string; choix: string[]; bonne: number; reflexion?: number; numero?: number; total?: number; explication?: string; palette?: string; debutChoix?: number; compteA?: number}> = ({question, choix, bonne, reflexion = 3, numero, total, explication, palette = 'violet', debutChoix = 1.2, compteA}) => {
	const t = useT();
	// compteA : la seconde (dans le plan) où commence le compte à rebours = le début de la pause de la voix
	const finChoix = compteA ?? debutChoix + choix.length * 0.25, revele = finChoix + reflexion;
	const kq = ressort(t, 0);
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="juste" />
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 170, fontFamily: INTER}}>
				{numero && <div style={{display: 'flex', alignItems: 'center', gap: 22, transform: `scale(${kq})`}}><Etiquette texte={`Question ${numero}${total ? ' / ' + total : ''}`} />{total ? <PointsDefi total={total} actuelle={numero} /> : null}</div>}
				<div style={{marginTop: 46, width: 940, textAlign: 'center', fontWeight: 900, fontSize: 74, lineHeight: 1.12, color: '#fff', transform: `translateY(${(1 - kq) * 40}px)`, opacity: Math.min(1, kq * 1.5), textShadow: '0 6px 24px rgba(0,0,0,.35)'}}>{question}</div>
				<div style={{marginTop: 60, width: 920, display: 'flex', flexDirection: 'column', gap: 26}}>
					{choix.map((c, i) => {
						const k = ressort(t, debutChoix + i * 0.25, 200, 15), estBonne = i === bonne, apres = t >= revele;
						const fond = apres ? (estBonne ? 'linear-gradient(90deg,#16a34a,#22c55e)' : 'rgba(255,255,255,.08)') : 'rgba(255,255,255,.14)';
						return (
							<div key={i} style={{display: 'flex', alignItems: 'center', gap: 28, padding: '28px 34px', borderRadius: 30, background: fond, border: `3px solid ${apres && estBonne ? '#86efac' : 'rgba(255,255,255,.22)'}`, transform: `translateX(${(1 - k) * (i % 2 ? 120 : -120)}px) scale(${apres && estBonne ? 1 + 0.04 * Math.max(0, 1 - (t - revele) * 3) : 1})`, opacity: Math.min(1, k * 1.5) * (apres && !estBonne ? 0.45 : 1)}}>
								<div style={{width: 78, height: 78, borderRadius: 22, background: apres && estBonne ? '#fff' : 'rgba(255,255,255,.2)', color: apres && estBonne ? '#16a34a' : '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 44}}>{apres && estBonne ? '✓' : LETTRES[i]}</div>
								<div style={{fontWeight: 800, fontSize: 54, color: '#fff'}}>{c}</div>
							</div>
						);
					})}
				</div>
				<div style={{marginTop: 56, height: 220}}>
					{t < revele + 0.3 ? <CompteARebours debut={finChoix} duree={reflexion} /> : explication ? (
						<div style={{width: 920, textAlign: 'center', fontSize: 46, fontWeight: 600, lineHeight: 1.3, color: 'rgba(255,255,255,.95)', opacity: entre(t, revele + 0.3, revele + 0.7)}}>{explication}</div>
					) : null}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** « Vrai ou faux ? » : une affirmation, deux gros boutons, le compte à rebours, puis le tampon */
export const VraiFaux: React.FC<{affirmation: string; reponse: boolean; reflexion?: number; explication?: string; numero?: number; total?: number; palette?: string; compteA?: number}> = ({affirmation, reponse, reflexion = 3, explication, numero, total, palette = 'nuit', compteA = 1.4}) => {
	const t = useT(), revele = compteA + reflexion, apres = t >= revele;
	const ka = ressort(t, 0), kb = ressort(t, 0.8), ks = ressort(t, revele, 260, 12);
	const bouton = (vrai: boolean) => {
		const juste = vrai === reponse;
		return (
			<div style={{flex: 1, height: 190, borderRadius: 36, display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 70, color: '#fff', letterSpacing: 2,
				background: vrai ? 'linear-gradient(180deg,#22c55e,#15803d)' : 'linear-gradient(180deg,#ef4444,#b91c1c)', boxShadow: '0 14px 0 rgba(0,0,0,.3)',
				opacity: apres && !juste ? 0.3 : 1, transform: `translateY(${(1 - kb) * 80}px) scale(${apres && juste ? 1 + 0.06 * ks : 1})`}}>{vrai ? 'VRAI' : 'FAUX'}</div>
		);
	};
	return (
		<AbsoluteFill>
			<SonJeu t={revele} son="tampon" />
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 170, fontFamily: INTER}}>
				<div style={{display: 'flex', alignItems: 'center', gap: 22, transform: `scale(${ka})`}}><Etiquette texte={numero ? `Vrai ou faux ? ${numero}${total ? ' / ' + total : ''}` : 'Vrai ou faux ?'} />{numero && total ? <PointsDefi total={total} actuelle={numero} /> : null}</div>
				<div style={{marginTop: 50, width: 930, minHeight: 420, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.96)', borderRadius: 40, padding: '50px 50px', boxShadow: '0 24px 60px rgba(0,0,0,.4)', transform: `rotate(${(1 - ka) * -4}deg) scale(${0.85 + 0.15 * ka})`, opacity: Math.min(1, ka * 1.5)}}>
					<div style={{fontWeight: 900, fontSize: 70, lineHeight: 1.15, color: '#111', textAlign: 'center'}}>{affirmation}</div>
				</div>
				<div style={{marginTop: 56, width: 930, display: 'flex', gap: 30}}>{bouton(true)}{bouton(false)}</div>
				<div style={{marginTop: 56, height: 230, display: 'grid', placeItems: 'center'}}>
					{!apres ? <CompteARebours debut={compteA} duree={reflexion} /> : explication ? <div style={{width: 920, textAlign: 'center', fontSize: 46, fontWeight: 600, lineHeight: 1.3, color: '#fff', opacity: entre(t, revele + 0.4, revele + 0.8)}}>{explication}</div> : null}
				</div>
			</AbsoluteFill>
			{apres && (
				<AbsoluteFill style={{alignItems: 'center', paddingTop: 800, pointerEvents: 'none'}}>
					<div style={{transform: `rotate(-12deg) scale(${2.2 - 1.2 * ks})`, opacity: Math.min(1, ks * 2), border: `14px solid ${reponse ? '#22c55e' : '#ef4444'}`, color: reponse ? '#22c55e' : '#ef4444', borderRadius: 26, padding: '6px 40px', fontFamily: INTER, fontWeight: 900, fontSize: 130, background: 'rgba(255,255,255,.9)'}}>{reponse ? 'VRAI !' : 'FAUX !'}</div>
				</AbsoluteFill>
			)}
		</AbsoluteFill>
	);
};
/** l'ouverture obligatoire des quiz et des « Vrai ou faux » : le défi, avec le vrai nombre de questions, dès l'image 0.
 *  La voix dit la même chose dans sa première phrase (« Tu fais 5 sur 5 ? »). Jamais de pourcentage inventé. */
export const IntroQuiz: React.FC<{total: number; defi?: string; theme?: string; reflexion?: number; palette?: string}> = ({total, defi, theme, reflexion = 3, palette = 'violet'}) => {
	// 3.12 (recettes/accroche.md) : l'image 0 est l'accroche, déjà en entier (avant, le « N/N » partait de rien et la première image était presque vide)
	const t = useT(), k = ressort(t, -0.4, 200, 12), k2 = ressort(t, -0.25), pulse = 1 + 0.04 * Math.sin(t * 6);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center'}}>
				{theme && <Etiquette texte={theme} style={{transform: `scale(${k2})`, marginBottom: 40}} />}
				<div style={{fontWeight: 900, fontSize: 92, color: '#fff', lineHeight: 1.05, width: 940, opacity: Math.min(1, k * 1.6)}}>{defi || 'Tu fais'}</div>
				<div style={{fontWeight: 900, fontSize: 300, lineHeight: 1, color: '#ffd23f', marginTop: 10, transform: `scale(${Math.max(0.2, k) * pulse}) rotate(${(1 - k) * -10}deg)`, textShadow: '0 16px 0 rgba(0,0,0,.35)'}}>{total}/{total}<span style={{color: '#fff'}}> ?</span></div>
				<div style={{marginTop: 34, fontWeight: 700, fontSize: 48, color: 'rgba(255,255,255,.9)', opacity: k2, transform: `translateY(${(1 - k2) * 30}px)`}}>{total} questions · {reflexion} secondes pour répondre</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
/** l'écran de fin des quiz : faire commenter */
export const FinQuiz: React.FC<{texte?: string; sous?: string; palette?: string}> = ({texte = 'Combien tu en as eu ?', sous = 'Dis-le en commentaire 👇', palette = 'violet'}) => {
	const t = useT(), k = ressort(t, 0), k2 = ressort(t, 0.5);
	return (
		<AbsoluteFill>
			<Fond palette={palette} />
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', fontFamily: INTER, textAlign: 'center'}}>
				<div style={{fontWeight: 900, fontSize: 110, color: '#fff', lineHeight: 1.05, width: 940, transform: `scale(${k})`}}>{texte}</div>
				<div style={{marginTop: 40, fontWeight: 800, fontSize: 64, color: '#ffd23f', transform: `translateY(${(1 - k2) * 40}px)`, opacity: k2}}>{sous}</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
