// Conversation SMS : les messages arrivent un par un, comme sur un téléphone (personnages toujours inventés).
// messages : [{de: 'moi' | 'lui', texte, t}] — t = seconde (dans le plan) où le message apparaît. Avant chaque message
// de « lui », trois petits points montrent qu'il écrit.
// 3.33 : le nom du contact est sous les onglets des applications, et les bulles de droite s'arrêtent avant leurs boutons (avant,
// « Maman » et la fin de chaque message envoyé ne se lisaient pas sur un téléphone).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {INTER, useT, ressort, SonJeu} from './base';

type Msg = {de: 'moi' | 'lui'; texte: string; t: number};
export const Conversation: React.FC<{contact: string; avatar?: string; statut?: string; messages: Msg[]; theme?: 'sombre' | 'clair'}> = ({contact, avatar = '🙂', statut = 'en ligne', messages, theme = 'sombre'}) => {
	const t = useT();
	const S = theme === 'sombre'
		? {fond: '#0b0d12', entete: '#151922', texte: '#fff', doux: '#8a93a6', lui: '#262b36', moi: 'linear-gradient(180deg,#3b82f6,#2563eb)'}
		: {fond: '#eef1f6', entete: '#ffffff', texte: '#111', doux: '#6b7280', lui: '#ffffff', moi: 'linear-gradient(180deg,#3b82f6,#2563eb)'};
	const visibles = messages.filter((m) => t >= m.t);
	const prochain = messages.find((m) => t < m.t);
	const ecrit = prochain && prochain.de === 'lui' && t >= prochain.t - 0.9;
	return (
		<AbsoluteFill style={{background: S.fond, fontFamily: INTER}}>
			{messages.map((m, i) => <SonJeu key={'son' + i} t={m.t} son={m.de === 'moi' ? 'bulleMoi' : 'bulleLui'} />)}
			<div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 326, background: S.entete, display: 'flex', alignItems: 'flex-end', padding: '0 40px 22px', gap: 26, boxShadow: '0 2px 0 rgba(255,255,255,.06)', zIndex: 2}}>
				<div style={{fontSize: 58, color: '#3b82f6', fontWeight: 600}}>‹</div>
				<div style={{width: 108, height: 108, borderRadius: '50%', background: 'linear-gradient(135deg,#a78bfa,#f472b6)', display: 'grid', placeItems: 'center', fontSize: 62}}>{avatar}</div>
				<div><div style={{fontSize: 50, fontWeight: 800, color: S.texte}}>{contact}</div><div style={{fontSize: 32, color: ecrit ? '#22c55e' : S.doux}}>{ecrit ? 'écrit…' : statut}</div></div>
			</div>
			<div style={{position: 'absolute', top: 336, bottom: 420, left: 0, right: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 130px 0 34px', gap: 18}}>
				{visibles.map((m, i) => {
					const k = ressort(t, m.t, 220, 16), moi = m.de === 'moi';
					return (
						<div key={i} style={{alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '84%', transform: `scale(${0.6 + 0.4 * k}) translateY(${(1 - k) * 30}px)`, transformOrigin: moi ? '100% 100%' : '0% 100%', opacity: Math.min(1, k * 1.6)}}>
							<div style={{background: moi ? S.moi : S.lui, color: moi ? '#fff' : S.texte, fontSize: 50, lineHeight: 1.25, padding: '24px 32px', borderRadius: 40, borderBottomRightRadius: moi ? 12 : 40, borderBottomLeftRadius: moi ? 40 : 12, boxShadow: '0 6px 18px rgba(0,0,0,.18)'}}>{m.texte}</div>
							{moi && i === visibles.length - 1 && <div style={{textAlign: 'right', fontSize: 28, color: S.doux, marginTop: 8}}>Lu</div>}
						</div>
					);
				})}
				{ecrit && (
					<div style={{alignSelf: 'flex-start', background: S.lui, borderRadius: 40, padding: '28px 34px', display: 'flex', gap: 14}}>
						{[0, 1, 2].map((i) => <div key={i} style={{width: 20, height: 20, borderRadius: '50%', background: S.doux, opacity: 0.4 + 0.6 * Math.max(0, Math.sin((t * 6 - i) % (Math.PI * 2)))}} />)}
					</div>
				)}
			</div>
		</AbsoluteFill>
	);
};
