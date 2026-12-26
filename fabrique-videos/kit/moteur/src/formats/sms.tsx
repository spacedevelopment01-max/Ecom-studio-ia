// Conversation SMS : les messages arrivent un par un, comme sur un téléphone (personnages toujours inventés).
// messages : [{de: 'moi' | 'lui', texte, t}] — t = seconde (dans le plan) où le message apparaît. Avant chaque message
// de « lui », trois petits points montrent qu'il écrit.
// 3.33 : le nom du contact est sous les onglets des applications, et les bulles de droite s'arrêtent avant leurs boutons (avant,
// « Maman » et la fin de chaque message envoyé ne se lisaient pas sur un téléphone).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {INTER, useT, SonJeu} from './base';
import {borne, pose, rebond, secousse} from '../vie';
import {SIGNES, UNIV} from '../univers';

/** `reaction` : un emoji qui se colle au message une seconde après lui (« 😂 ») */
type Msg = {de: 'moi' | 'lui'; texte: string; t: number; reaction?: string};
// un message qui crie (deux « ! » ou « ? », ou tout en capitales) fait trembler l'écran
const crie = (x: string) => /[!?]\s*[!?]/.test(x) || (/[A-ZÀ-Ý]{3}/.test(x) && x === x.toUpperCase());
export const Conversation: React.FC<{contact: string; avatar?: string; statut?: string; messages: Msg[]; theme?: 'sombre' | 'clair'}> = ({contact, avatar = '🙂', statut = 'en ligne', messages, theme = 'sombre'}) => {
	const t = useT();
	const S = theme === 'sombre'
		? {fond: '#0b0d12', entete: '#151922', texte: '#fff', doux: '#8a93a6', lui: '#262b36', moi: 'linear-gradient(180deg,#3b82f6,#2563eb)'}
		: {fond: '#eef1f6', entete: '#ffffff', texte: '#111', doux: '#6b7280', lui: '#ffffff', moi: 'linear-gradient(180deg,#3b82f6,#2563eb)'};
	const visibles = messages.filter((m) => t >= m.t);
	const prochain = messages.find((m) => t < m.t);
	const ecrit = prochain && prochain.de === 'lui' && t >= prochain.t - 0.9;
	// 3.34 : chaque message pousse les autres vers le haut sans à-coup, l'écran se resserre un instant sur lui, les plus anciens s'effacent
	const der = visibles[visibles.length - 1], age = der ? t - der.t : 9, coup = der && age < 0.5 ? 0.02 * (1 - pose(age / 0.5)) : 0, G = SIGNES[UNIV.signe || 'bulle'] || SIGNES.etoile;
	return (
		<AbsoluteFill style={{background: S.fond, fontFamily: INTER, transform: der && crie(der.texte) ? secousse(age - 0.05, 1.1) || undefined : undefined}}>
			{/* le papier peint de la conversation : les signes du sujet, à peine visibles, qui montent lentement, et la lueur de celui qui vient de parler */}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>{Array.from({length: 35}, (_, i) => { const x = (i % 5) * 230 + ((Math.floor(i / 5) % 2) * 115) - 20, y = ((Math.floor(i / 5) * 290 - t * 22) % 2030 + 2030) % 2030 - 60; return <path key={i} d={G} transform={`translate(${x} ${y.toFixed(1)}) rotate(${(i * 37) % 50 - 25}) scale(0.72)`} fill={S.doux} opacity={0.08} />; })}</svg>
			<AbsoluteFill style={{background: `radial-gradient(70% 34% at ${der?.de === 'moi' ? '78%' : '20%'} 70%, ${der?.de === 'moi' ? 'rgba(59,130,246,' : 'rgba(167,139,250,'}${(0.1 + 0.2 * (1 - pose(borne(age / 1.4)))).toFixed(3)}), transparent)`}} />
			{messages.map((m, i) => <SonJeu key={'son' + i} t={m.t} son={m.de === 'moi' ? 'bulleMoi' : 'bulleLui'} />)}
			<div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 326, background: S.entete, display: 'flex', alignItems: 'flex-end', padding: '0 40px 22px', gap: 26, boxShadow: '0 2px 0 rgba(255,255,255,.06)', zIndex: 2}}>
				<div style={{fontSize: 58, color: '#3b82f6', fontWeight: 600}}>‹</div>
				<div style={{width: 108, height: 108, borderRadius: '50%', background: 'linear-gradient(135deg,#a78bfa,#f472b6)', display: 'grid', placeItems: 'center', fontSize: 62, boxShadow: ecrit ? `0 0 0 ${(6 + 5 * Math.sin(t * 9)).toFixed(1)}px rgba(34,197,94,.45)` : 'none', transform: `scale(${(ecrit ? 1 + 0.03 * Math.sin(t * 9) : der?.de === 'lui' ? 1 + 0.16 * (1 - pose(borne(age / 0.5))) : 1).toFixed(4)})`}}>{avatar}</div>
				<div><div style={{fontSize: 50, fontWeight: 800, color: S.texte}}>{contact}</div><div style={{fontSize: 32, color: ecrit ? '#22c55e' : S.doux}}>{ecrit ? 'écrit…' : statut}</div></div>
			</div>
			<div style={{position: 'absolute', top: 336, bottom: 420, left: 0, right: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 130px 0 34px', transform: `scale(${(1 + coup).toFixed(5)})`, transformOrigin: der?.de === 'moi' ? '85% 100%' : '10% 100%'}}>
				{/* le début de la conversation, comme sur un vrai téléphone : le contact en grand ; chaque message le pousse vers le haut */}
				<div style={{flex: 'none', height: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginRight: -96}}>
					<div style={{width: 250, height: 250, borderRadius: '50%', background: 'linear-gradient(135deg,#a78bfa,#f472b6)', display: 'grid', placeItems: 'center', fontSize: 150, boxShadow: `0 0 ${(60 + 24 * Math.sin(t * 2.2)).toFixed(0)}px rgba(167,139,250,.55)`, transform: `translateY(${(7 * Math.sin(t * 1.6)).toFixed(2)}px) rotate(${(2.5 * Math.sin(t * 1.1)).toFixed(2)}deg)`}}>{avatar}</div>
					<div style={{marginTop: 28, fontSize: 62, fontWeight: 800, color: S.texte}}>{contact}</div>
				</div>
				{visibles.map((m, i) => {
					const u = t - m.t, k = pose(borne(u / 0.36)), b = rebond(borne((u + 0.03) / 0.34), 2.4), moi = m.de === 'moi', loin = visibles.length - 1 - i, r = m.reaction ? u - 0.95 : -1;
					return (
						<div key={i} style={{alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '84%', display: 'grid', gridTemplateRows: `${Math.max(0.001, k).toFixed(4)}fr`, opacity: loin > 3 ? Math.max(0.35, 1 - 0.22 * (loin - 3 - (1 - pose(borne(age / 0.4))))) : 1}}>
							<div style={{minHeight: 0, paddingTop: 18}}>
								<div style={{position: 'relative', transform: `translate(${((1 - k) * (moi ? 60 : -60)).toFixed(2)}px, ${((1 - k) * 46).toFixed(2)}px) scale(${(0.55 + 0.45 * b).toFixed(4)})`, transformOrigin: moi ? '100% 100%' : '0% 100%', opacity: borne((u + 0.03) / 0.1), background: moi ? S.moi : S.lui, color: moi ? '#fff' : S.texte, fontSize: 50, lineHeight: 1.25, padding: '24px 32px', borderRadius: 40, borderBottomRightRadius: moi ? 12 : 40, borderBottomLeftRadius: moi ? 40 : 12, boxShadow: loin === 0 ? `0 6px 18px rgba(0,0,0,.18), 0 0 ${(50 * (1 - pose(borne(u / 1.2)))).toFixed(0)}px ${moi ? 'rgba(59,130,246,.8)' : 'rgba(167,139,250,.7)'}` : '0 6px 18px rgba(0,0,0,.18)'}}>
									{m.texte}
									{r > 0 && <div style={{position: 'absolute', [moi ? 'left' : 'right']: -26, bottom: -30, width: 74, height: 74, borderRadius: '50%', background: S.entete, boxShadow: '0 6px 18px rgba(0,0,0,.35)', display: 'grid', placeItems: 'center', fontSize: 46, lineHeight: 1, transform: `scale(${rebond(borne(r / 0.35), 3).toFixed(4)}) rotate(${(12 * (1 - pose(borne(r / 0.6)))).toFixed(2)}deg)`} as React.CSSProperties}>{m.reaction}</div>}
								</div>
								{moi && i === visibles.length - 1 && !ecrit && u > 0.55 && <div style={{textAlign: 'right', fontSize: 28, color: S.doux, marginTop: 8, opacity: borne((u - 0.55) / 0.2)}}>Lu</div>}
							</div>
						</div>
					);
				})}
				{ecrit && (
					<div style={{alignSelf: 'flex-start', marginTop: 18, background: S.lui, borderRadius: 40, padding: '28px 34px', display: 'flex', gap: 14, transform: `scale(${rebond(borne((t - prochain!.t + 0.93) / 0.25)).toFixed(4)})`, transformOrigin: '0 100%'}}>
						{[0, 1, 2].map((i) => <div key={i} style={{width: 20, height: 20, borderRadius: '50%', background: S.doux, opacity: 0.4 + 0.6 * Math.max(0, Math.sin((t * 9 - i) % (Math.PI * 2))), transform: `translateY(${(-12 * Math.max(0, Math.sin((t * 9 - i) % (Math.PI * 2)))).toFixed(2)}px)`}} />)}
					</div>
				)}
			</div>
		</AbsoluteFill>
	);
};
