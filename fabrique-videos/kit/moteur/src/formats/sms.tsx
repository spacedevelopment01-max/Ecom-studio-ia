// Conversation SMS : les messages arrivent un par un, comme sur un téléphone (personnages toujours inventés).
// messages : [{de: 'moi' | 'lui', texte, t}] — t = seconde (dans le plan) où le message apparaît. Avant chaque message
// de « lui », trois petits points montrent qu'il écrit ; avant chaque message de « moi », on le voit taper sur le clavier.
// 3.33 : le nom du contact est sous les onglets des applications, et les bulles de droite s'arrêtent avant leurs boutons (avant,
// « Maman » et la fin de chaque message envoyé ne se lisaient pas sur un téléphone).
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : un vrai téléphone posé sur une table, son clavier, des bulles avec
// du volume, des émojis en 3D ; il vibre à chaque message reçu et saute quand quelqu'un crie. Aucune lueur.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {INTER, useT, SonJeu} from './base';
import {ACCENT, ID, SUR_ACCENT} from '../identite';
import {Emo, Piece, dedans, fichierEmo, lch, ton} from '../relief';
import {borne, doux, pose, rebond} from '../vie';
import {OBJETS, SIGNES, UNIV} from '../univers';

/** `reaction` : un emoji qui se colle au message une seconde après lui (« 😂 ») */
type Msg = {de: 'moi' | 'lui'; texte: string; t: number; reaction?: string};
// un message qui crie (deux « ! » ou « ? », ou tout en capitales) fait sauter le téléphone
const crie = (x: string) => /[!?]\s*[!?]/.test(x) || (/[A-ZÀ-Ý]{3}/.test(x) && x === x.toUpperCase());
const EMOJI = /\p{Extended_Pictographic}(?:\ufe0f|[\u{1f3fb}-\u{1f3ff}])?(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|[\u{1f3fb}-\u{1f3ff}])?)*|[\u{1f1e6}-\u{1f1ff}]{2}/gu;
/** un message coupé en morceaux : ses mots, et ses émojis (montrés en 3D) */
const morceaux = (x: string) => { const P: {e?: string; x?: string}[] = []; let i = 0; for (const m of x.matchAll(EMOJI)) { if (m.index! > i) P.push({x: x.slice(i, m.index)}); P.push({e: m[0]}); i = m.index! + m[0].length; } if (i < x.length) P.push({x: x.slice(i)}); return P; };
const Texte: React.FC<{x: string; taille: number}> = ({x, taille}) => <>{morceaux(x).map((p, i) => p.e ? <span key={i} style={{display: 'inline-block', width: taille * 1.2, height: taille * 1.2, margin: `0 ${taille * 0.05}px`, verticalAlign: '-0.27em'}}><Emo e={p.e} taille={taille * 1.2} secours={<span style={{fontSize: taille, lineHeight: 1.2}}>{p.e}</span>} /></span> : <React.Fragment key={i}>{p.x}</React.Fragment>)}</>;
const RANGS = ['azertyuiop', 'qsdfghjklm', 'wxcvbn'], simple = (c: string) => c.normalize('NFD').charAt(0).toLowerCase();

const X = 44, Y = 132, L = 992, H = 2060, D = dedans('telephone', L, H, 1);   // la face du téléphone, et son écran dedans
const HAUT = 366 - Y - D.y, BAS = 1428 - Y - D.y;   // dans l'écran : la conversation va de y = 366 à y = 1428 de la vidéo
export const Conversation: React.FC<{contact: string; avatar?: string; statut?: string; messages: Msg[]; theme?: 'sombre' | 'clair'; heure?: string}> = ({contact, avatar = '🙂', statut = 'en ligne', messages, theme = 'sombre', heure = '21:47'}) => {
	const t = useT(), nuit = theme === 'sombre', bleu = ID ? ACCENT : '#2f7bf6', surBleu = ID ? SUR_ACCENT : '#ffffff';
	const S = nuit
		? {fond: '#10141b', barre: '#1a202b', texte: '#fff', doux: '#93a0b6', lui: '#2d3544', corps: '#23262d', table: '#6b4a34', clavier: '#1c222d', touche: '#3b4454', touche2: '#2a313e', trait: 'rgba(255,255,255,.07)'}
		: {fond: '#eef0f5', barre: '#ffffff', texte: '#14171f', doux: '#6b7280', lui: '#ffffff', corps: '#f1f1f4', table: '#d8b48c', clavier: '#d3d7df', touche: '#ffffff', touche2: '#b5bcc9', trait: 'rgba(0,0,0,.08)'};
	const visibles = messages.filter((m) => t >= m.t), rang = visibles.length, prochain = messages[rang], der = visibles[rang - 1], age = der ? t - der.t : 9;
	const ecrit = prochain && prochain.de === 'lui' && t >= prochain.t - 0.9;
	// « moi » tape son message avant de l'envoyer : les lettres s'écrivent dans le champ, les touches s'enfoncent
	const duree = prochain && prochain.de === 'moi' ? Math.max(0.12, Math.min(1.5, 0.3 + prochain.texte.length * 0.05, (prochain.t - (der ? der.t + 0.3 : -1)))) : 0, tape = duree ? borne((t - (prochain!.t - duree)) / (duree * 0.86)) : 0, lettres = duree ? Array.from(prochain!.texte) : [], nb = Math.floor(tape * lettres.length), saisi = lettres.slice(0, nb).join(''), touche = tape > 0 && tape < 1 ? simple(lettres[Math.min(lettres.length - 1, nb)]) : '', envoi = age < 0.28 && der?.de === 'moi' ? 1 - age / 0.28 : 0;
	// il vibre quand un message arrive, il saute quand on crie
	const vibre = der?.de === 'lui' && age < 0.5 ? 5.5 * Math.sin(age * 92) * Math.exp(-age * 6) : 0, fort = !!der && crie(der.texte), saute = fort && age < 0.4 ? 4 * 46 * (age / 0.4) * (1 - age / 0.4) : 0, penche = fort && age < 0.9 ? 1.5 * Math.exp(-age * 5) * Math.sin(age * 24) : 0;
	const pousse = der && age < 0.5 ? 0.022 * (1 - pose(age / 0.5)) : 0, G = SIGNES[UNIV.signe || 'bulle'] || SIGNES.etoile, poses = OBJETS.filter((e) => fichierEmo(e)).concat(['☕', '🎧', '🔑']).slice(0, 3);
	const volume = (c: string, moi: boolean): React.CSSProperties => ({background: `linear-gradient(180deg, ${ton(c, Math.min(0.985, lch(c)[0] + 0.05), 1)}, ${c} 34%, ${ton(c, lch(c)[0] - 0.045, 1)})`, boxShadow: `inset 0 3px 1px rgba(255,255,255,${moi ? 0.34 : nuit ? 0.13 : 0.9}), inset 0 -5px 3px rgba(0,0,0,${nuit || moi ? 0.17 : 0.07}), 0 5px 2px rgba(0,0,0,${nuit ? 0.34 : 0.13}), 0 14px 18px rgba(0,0,0,${nuit ? 0.3 : 0.12})`});
	const Bord: React.FC<{moi: boolean; c: string}> = ({moi, c}) => <svg width={40} height={36} style={{position: 'absolute', bottom: 0, [moi ? 'right' : 'left']: -20, transform: moi ? undefined : 'scaleX(-1)'} as React.CSSProperties}><path d="M0 4C5 20 15 30 36 34C24 38 8 36 0 34Z" fill={ton(c, lch(c)[0] - 0.045, 1)} /></svg>;
	return (
		<AbsoluteFill style={{background: S.table, fontFamily: INTER, overflow: 'hidden'}}>
			<Img src={staticFile('objets/decor-bois.webp')} style={{position: 'absolute', left: -21, top: -38, width: 1123, height: 1997, willChange: 'transform', filter: nuit ? 'brightness(.5) saturate(1.1)' : undefined}} />
			{messages.map((m, i) => <SonJeu key={'son' + i} t={m.t} son={m.de === 'moi' ? 'bulleMoi' : 'bulleLui'} />)}
			{/* les choses posées autour : elles tremblent avec la table */}
			{poses.map((e, i) => <Emo key={i} e={e} taille={[212, 176, 204][i]} style={{position: 'absolute', left: [26, 452, 828][i], top: [2, 6, -6][i], transform: `translateX(${(vibre * 0.35).toFixed(2)}px) rotate(${([-12, 9, 14][i] - vibre * 0.25 + penche).toFixed(2)}deg)`, filter: 'drop-shadow(8px 14px 9px rgba(16,8,2,.5))'}} />)}
			<div style={{position: 'absolute', left: X, top: Y, width: L, height: H, transformOrigin: '50% 38%', willChange: 'transform', transform: `translate(${vibre.toFixed(2)}px, ${(-saute).toFixed(2)}px) rotate(${(penche + vibre * 0.035).toFixed(3)}deg) scale(${(1 + saute / 2600 + 0.02 * (1 - pose((t + 0.12) / 0.5))).toFixed(5)})`}}>
				<Piece nom="telephone" l={L} h={H} e={1} teintes={[S.corps, S.fond]}>
					<div style={{position: 'absolute', left: D.x - 2, top: D.y - 2, width: D.l + 4, height: D.h + 4, borderRadius: 76, overflow: 'hidden', background: S.fond}}>
						{/* le papier peint de la conversation : les signes du sujet */}
						<svg viewBox={`0 0 ${D.l} 1800`} style={{position: 'absolute', left: 0, top: 0, width: D.l, height: 1800}}>{Array.from({length: 40}, (_, i) => { const y = Math.floor(i / 5), x = (i % 5) * 206 + (y % 2) * 103 - 10; return <path key={i} d={G} transform={`translate(${x} ${y * 176 + 210}) rotate(${(i * 37) % 50 - 25}) scale(0.6)`} fill={S.doux} opacity={nuit ? 0.1 : 0.13} />; })}</svg>
						{/* les messages */}
						<div style={{position: 'absolute', top: HAUT, height: BAS - HAUT, left: 0, right: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 64px 0 36px', boxSizing: 'border-box', transform: `scale(${(1 + pousse).toFixed(5)})`, transformOrigin: der?.de === 'moi' ? '88% 100%' : '8% 100%'}}>
							{/* le début de la conversation, comme sur un vrai téléphone : le contact en grand ; chaque message le pousse vers le haut */}
							<div style={{flex: 'none', height: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginRight: -28}}>
								<div style={{position: 'relative', width: 290, height: 290, borderRadius: '50%', ...volume(ton(bleu, 0.74, 0.75), true), display: 'grid', placeItems: 'center'}}><Emo e={avatar} taille={236} secours={<span style={{fontSize: 180, lineHeight: 1.2}}>{avatar}</span>} style={{transform: `translateY(${(6 * Math.sin(t * 1.6)).toFixed(2)}px) rotate(${(3 * Math.sin(t * 1.1)).toFixed(2)}deg)`}} /></div>
								<div style={{marginTop: 30, fontSize: 64, fontWeight: 800, color: S.texte}}>{contact}</div>
							</div>
							{visibles.map((m, i) => {
								const u = t - m.t, k = pose(borne(u / 0.36)), b = rebond(borne((u + 0.03) / 0.34), 2.4), moi = m.de === 'moi', loin = rang - 1 - i, r = m.reaction ? u - 0.95 : -1, P = morceaux(m.texte), seuls = P.every((p) => p.e || !p.x!.trim()) && P.filter((p) => p.e).length <= 3, taille = crie(m.texte) ? 62 : 52, c = moi ? bleu : S.lui, suite = i < rang - 1 && visibles[i + 1].de === m.de;
								const anime: React.CSSProperties = {transform: `translate(${((1 - k) * (moi ? 30 : -60)).toFixed(2)}px, ${((1 - k) * (moi ? 150 : 46)).toFixed(2)}px) scale(${(0.55 + 0.45 * b).toFixed(4)})`, transformOrigin: moi ? '100% 100%' : '0% 100%', opacity: borne((u + 0.03) / 0.1)};
								return (
									<div key={i} style={{alignSelf: moi ? 'flex-end' : 'flex-start', maxWidth: '88%', display: 'grid', gridTemplateRows: `${Math.max(0.001, k).toFixed(4)}fr`, opacity: loin > 3 ? Math.max(0.4, 1 - 0.2 * (loin - 3 - (1 - pose(borne(age / 0.4))))) : 1}}>
										<div style={{minHeight: 0, paddingTop: suite ? 14 : 24, paddingBottom: loin === 0 ? 46 : 0}}>
											<div style={{position: 'relative', ...anime}}>
												{seuls ? <div style={{display: 'flex', gap: 14, justifyContent: moi ? 'flex-end' : 'flex-start'}}>{P.filter((p) => p.e).map((p, j) => <Emo key={j} e={p.e!} taille={200} secours={<span style={{fontSize: 160, lineHeight: 1.2}}>{p.e}</span>} style={{transform: `rotate(${(7 * Math.exp(-u * 1.1) * Math.sin(u * 13 + j)).toFixed(2)}deg)`, filter: 'drop-shadow(0 12px 8px rgba(0,0,0,.35))'}} />)}</div>
													: <div style={{position: 'relative', ...volume(c, moi), color: moi ? surBleu : S.texte, fontSize: taille, fontWeight: crie(m.texte) ? 800 : 500, lineHeight: 1.25, textWrap: 'pretty', padding: '22px 34px 25px', borderRadius: 42, borderBottomRightRadius: moi && !suite ? 10 : 42, borderBottomLeftRadius: !moi && !suite ? 10 : 42} as React.CSSProperties}>{!suite && <Bord moi={moi} c={c} />}<Texte x={m.texte} taille={taille} /></div>}
												{r > 0 && <div style={{position: 'absolute', [moi ? 'left' : 'right']: -50, bottom: -40, width: 88, height: 88, borderRadius: '50%', ...volume(nuit ? '#3a4353' : '#ffffff', false), display: 'grid', placeItems: 'center', transform: `scale(${rebond(borne(r / 0.35), 3).toFixed(4)}) rotate(${(14 * (1 - pose(borne(r / 0.6)))).toFixed(2)}deg)`} as React.CSSProperties}><Emo e={m.reaction!} taille={62} secours={<span style={{fontSize: 50, lineHeight: 1.2}}>{m.reaction}</span>} /></div>}
											</div>
											{moi && i === rang - 1 && !ecrit && u > 0.55 && <div style={{textAlign: 'right', fontSize: 30, fontWeight: 600, color: S.doux, marginTop: 6, marginBottom: -42, opacity: borne((u - 0.55) / 0.2)}}>Lu</div>}
										</div>
									</div>
								);
							})}
							{ecrit && (
								<div style={{alignSelf: 'flex-start', marginTop: -4, marginBottom: 30, ...volume(S.lui, false), borderRadius: 42, borderBottomLeftRadius: 10, padding: '32px 38px', display: 'flex', gap: 16, transform: `scale(${rebond(borne((t - prochain!.t + 0.93) / 0.25)).toFixed(4)})`, transformOrigin: '0 100%', position: 'relative'}}>
									<Bord moi={false} c={S.lui} />
									{[0, 1, 2].map((i) => { const o = Math.max(0, Math.sin((t * 9 - i) % (Math.PI * 2))); return <div key={i} style={{width: 24, height: 24, borderRadius: '50%', background: `radial-gradient(circle at 38% 30%, ${ton(S.doux, 0.86, 0.6)}, ${S.doux} 62%)`, opacity: 0.55 + 0.45 * o, transform: `translateY(${(-14 * o).toFixed(2)}px)`, boxShadow: '0 4px 3px rgba(0,0,0,.25)'}} />; })}
								</div>
							)}
						</div>
						{/* la barre du haut : l'heure, puis le contact */}
						<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: HAUT, background: S.barre, boxShadow: `0 2px 0 ${S.trait}, 0 10px 18px rgba(0,0,0,${nuit ? 0.28 : 0.08})`}}>
							<div data-decor="1" style={{position: 'absolute', left: 62, right: 54, top: 12, height: 44, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 32, fontWeight: 700, color: S.texte}}>
								<span>{heure}</span><div style={{position: 'absolute', left: '50%', top: 0, width: 210, height: 46, marginLeft: -101, borderRadius: 23, background: '#000', boxShadow: 'inset 0 -1px 2px rgba(255,255,255,.2)'}} />
								<svg width={132} height={34} viewBox="0 0 132 34" fill={S.texte}>{[10, 16, 22, 28].map((h, i) => <rect key={i} x={i * 10} y={31 - h} width={7} height={h} rx={2} />)}<path d="M50 15a19 19 0 0 1 28 0l-5 5a12 12 0 0 0-18 0zM57 22a10 10 0 0 1 14 0l-7 8z" /><rect x={90} y={6} width={36} height={22} rx={7} fill="none" stroke={S.texte} strokeWidth={3} opacity={0.6} /><rect x={95} y={11} width={19} height={12} rx={3} /><rect x={128} y={13} width={4} height={8} rx={2} opacity={0.6} /></svg>
							</div>
							<div style={{position: 'absolute', left: 30, right: 40, top: 68, height: 122, display: 'flex', alignItems: 'center', gap: 24}}>
								<svg width={30} height={52} viewBox="0 0 30 52"><path d="M25 5L6 26L25 47" fill="none" stroke={ID ? S.texte : bleu} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /></svg>
								<div style={{width: 112, height: 112, borderRadius: '50%', flex: 'none', ...volume(ton(bleu, 0.74, 0.75), true), display: 'grid', placeItems: 'center', transform: `scale(${(ecrit ? 1 + 0.03 * Math.sin(t * 9) : der?.de === 'lui' ? 1 + 0.16 * (1 - pose(borne(age / 0.5))) : 1).toFixed(4)})`}}><Emo e={avatar} taille={90} secours={<span style={{fontSize: 68, lineHeight: 1.2}}>{avatar}</span>} /></div>
								<div style={{flex: 1, minWidth: 0}}><div style={{fontSize: 52, fontWeight: 800, lineHeight: 1.12, color: S.texte, whiteSpace: 'nowrap'}}>{contact}</div><div style={{marginTop: 2, fontSize: 32, fontWeight: 600, color: ecrit ? (nuit ? '#4ade80' : '#15803d') : S.doux}}>{ecrit ? 'écrit…' : statut}</div></div>
								<svg width={150} height={56} viewBox="0 0 150 56" fill="none" stroke={ID ? S.texte : bleu} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"><rect x={4} y={12} width={46} height={32} rx={8} /><path d="M50 24L66 14V42L50 32" /><path d="M108 10c-6 4-6 12 0 21s15 15 21 13l5-7-10-8-5 4c-4-2-7-6-9-11l5-4-5-10z" /></svg>
							</div>
						</div>
						{/* le champ où l'on écrit, et le clavier */}
						<div data-decor="1" style={{position: 'absolute', left: 0, right: 0, top: BAS, height: 700, background: S.barre, boxShadow: `0 -2px 0 ${S.trait}`}}>
							<div style={{position: 'absolute', left: 26, top: 15, width: D.l - 150, height: 74, borderRadius: 37, background: nuit ? '#0c1017' : '#f0f2f6', boxShadow: `inset 0 3px 5px rgba(0,0,0,${nuit ? 0.6 : 0.16})`, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', overflow: 'hidden', padding: '0 32px', boxSizing: 'border-box', fontSize: 40, whiteSpace: 'nowrap', color: saisi ? S.texte : S.doux}}><span style={{flex: 'none', transform: `translateX(${-Math.max(0, saisi.length * 21 - 690)}px)`}}>{saisi || 'Message'}{(saisi || Math.sin(t * 6) > 0) && <span style={{display: 'inline-block', width: 4, height: 42, marginLeft: 4, verticalAlign: '-8px', borderRadius: 2, background: bleu}} />}</span></div>
							<div style={{position: 'absolute', right: 26, top: 12, width: 80, height: 80, borderRadius: '50%', ...volume(bleu, true), display: 'grid', placeItems: 'center', transform: `scale(${(1 - 0.2 * envoi + (tape >= 1 ? 0.06 * Math.sin(t * 12) : 0)).toFixed(4)})`}}><svg width={44} height={44} viewBox="0 0 44 44"><path d="M22 37V8M9 20L22 7L35 20" fill="none" stroke={surBleu} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></svg></div>
							<div style={{position: 'absolute', left: 0, right: 0, top: 104, bottom: 0, background: S.clavier}}>
								{RANGS.map((r, j) => Array.from(r).map((c, i) => { const w = (D.l - 28 - 9 * 9) / 10, x = 14 + i * (w + 9) + (j === 2 ? 2 * (w + 9) : 0), a = touche === c; return <div key={c} style={{position: 'absolute', left: x, top: 16 + j * 108, width: w, height: 94, borderRadius: 13, background: a ? bleu : `linear-gradient(180deg, ${ton(S.touche, lch(S.touche)[0] + 0.03, 1)}, ${S.touche})`, boxShadow: a ? 'none' : `0 5px 0 ${S.touche2}, 0 9px 6px rgba(0,0,0,.25)`, transform: a ? 'translateY(5px)' : undefined, display: 'grid', placeItems: 'center', fontSize: 44, fontWeight: 500, color: a ? surBleu : S.texte}}>{c}</div>; }))}
								{[14, D.l - 14 - 168].map((x) => <div key={x} style={{position: 'absolute', left: x, top: 232, width: 168, height: 94, borderRadius: 13, background: S.touche2, boxShadow: '0 5px 0 rgba(0,0,0,.25)'}} />)}
							</div>
						</div>
					</div>
				</Piece>
			</div>
		</AbsoluteFill>
	);
};
