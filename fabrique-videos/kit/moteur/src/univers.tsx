// L'univers visuel du sujet (3.34, « je veux que tu apportes ces améliorations à tous les styles et thématiques de vidéo »).
// Chaque sujet de Clap (app/choix.js) a son décor, ses particules, sa lumière et sa façon de passer d'un plan à l'autre : une vidéo
// sur les océans ne bouge pas comme une vidéo sur les châteaux forts. Les couleurs restent celles de la chaîne (outils/identite.py) :
// le décor est dessiné dans ses tons, seule la lumière prend un peu de la couleur du sujet.
// Le sujet vient de la fiche de la vidéo (config.json, « sujet », écrit par outils/rendu.py). Rien à écrire dans plans.tsx.
import React from 'react';
import {choisi} from './absents';
import config from './courante/config.json';

export type Grains = 'poussiere' | 'braises' | 'neige' | 'bulles' | 'feuilles' | 'etoiles' | 'lucioles' | 'pluie' | 'carres' | 'etincelles' | 'papiers' | 'signes' | 'vitesse' | 'cendres' | 'vapeur';
export type PassageUnivers = 'bandes' | 'vague' | 'encre' | 'fumee' | 'carres' | 'iris' | 'vitesse' | 'feuilles' | 'page' | 'rideau' | 'etoiles' | 'lumiere' | 'paupieres';
export type Univers = {decor: string; grains: Grains; lumiere: string; passage: PassageUnivers; signe?: string};

// un signe par sujet, dessiné dans un carré de 100 sur 100 (jamais une image d'émoji : le même dessin sur tous les ordinateurs)
export const SIGNES: Record<string, string> = {
	plume: 'M78 8C48 14 26 38 20 74l-8 18h7l7-15c30-2 52-26 52-69zM26 70c10-22 24-38 42-50-12 18-24 34-42 50z',
	oeil: 'M4 50C20 24 36 14 50 14s30 10 46 36C80 76 64 86 50 86S20 76 4 50zm46-22a22 22 0 1 0 0 44 22 22 0 0 0 0-44zm0 12a10 10 0 1 1 0 20 10 10 0 0 1 0-20z',
	lune: 'M66 8A44 44 0 1 0 92 66 36 36 0 0 1 66 8z',
	cassette: 'M8 22h84v56H76l-6-12H30l-6 12H8zm22 14a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm40 0a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
	etoile: 'M50 4l13 31 33 3-25 22 8 33-29-18-29 18 8-33L4 38l33-3z',
	colonne: 'M16 6h68v12H74v64h12v12H14V82h12V18H16zm20 12v64h6V18zm11 0v64h6V18zm11 0v64h6V18z',
	tour: 'M18 94V40l-6-8V8h16v12h12V8h20v12h12V8h16v24l-6 8v54H60V74a10 10 0 0 0-20 0v20z',
	bouclier: 'M50 4l38 12v30c0 24-16 40-38 50C28 86 12 70 12 46V16zm-4 18v22H26v8h20v26h8V52h20v-8H54V22z',
	loupe: 'M42 8a34 34 0 1 0 20 61l22 23 9-9-23-22A34 34 0 0 0 42 8zm0 13a21 21 0 1 1 0 42 21 21 0 0 1 0-42z',
	atome: 'M50 42a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM50 30c26 0 46 9 46 20s-20 20-46 20S4 61 4 50s20-20 46-20zm0 7c-23 0-39 7-39 13s16 13 39 13 39-7 39-13-16-13-39-13zM33 40C46 17 64 4 73 9s7 28-6 51-31 36-40 31-7-28 6-51zm6 4C28 63 26 82 31 85s21-9 32-28 13-38 8-41-21 9-32 28z',
	planete: 'M50 22a28 28 0 0 1 27 20c14-3 21-2 21 3 0 8-19 19-43 26S8 80 6 73c-1-5 6-11 18-18a28 28 0 0 1 26-33z',
	patte: 'M50 48c14 0 28 16 28 30 0 10-8 14-16 12-8-2-16-2-24 0-8 2-16-2-16-12 0-14 14-30 28-30zM22 30a9 13 0 1 0 1 26 9 13 0 0 0-1-26zm56 0a9 13 0 1 0 1 26 9 13 0 0 0-1-26zM38 8a9 14 0 1 0 1 28 9 14 0 0 0-1-28zm24 0a9 14 0 1 0 1 28 9 14 0 0 0-1-28z',
	helice: 'M26 4h9c0 14 38 22 38 44S35 78 35 96h-9c0-24 38-30 38-48S26 26 26 4zm39 0h9c0 12-6 19-14 24l-7-5c7-5 12-10 12-19zM40 72l7 5c-7 5-12 10-12 19h-9c0-12 6-19 14-24z',
	flamme: 'M52 4c4 18 28 28 28 56a30 30 0 0 1-60 0c0-12 6-20 12-28 2 8 6 12 10 14 0-16 2-30 10-42z',
	poisson: 'M4 50c14-22 44-30 66-10l24-18v56L70 60C48 80 18 72 4 50zm20-6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
	fougere: 'M50 96c-2-34 0-62 8-90 4 26 0 60-2 90zM54 24C40 18 30 20 22 30c12 6 24 4 32-6zm2 0c10-10 20-12 30-6-6 10-18 14-30 6zM53 44C38 38 26 40 16 52c14 6 28 4 37-8zm2 0c12-10 24-12 36-4-8 12-22 14-36 4zM52 66c-12-6-24-4-34 6 12 6 26 4 34-6zm2 0c12-10 22-10 34-2-8 10-20 12-34 2z',
	feuille: 'M90 8C40 8 10 34 14 78l-8 14 8 3 8-12C66 88 92 58 90 8zM24 72c12-22 28-38 48-48-16 16-32 30-48 48z',
	lampion: 'M42 4h16v10c18 4 28 16 28 32S76 74 58 78v6h6v6H36v-6h6v-6C24 74 14 62 14 46s10-28 28-32zm-6 18c-6 6-8 14-8 24s2 18 8 24V22zm28 0v48c6-6 8-14 8-24s-2-18-8-24z',
	balance: 'M46 6h8v10l28 6 14 34H70l12-27-28-6v61h18v10H28V84h18V23l-28 6 12 27H4l14-34 28-6z',
	urne: 'M10 40h80v52H10zm18-8L58 6l24 26zm4 18h36v8H32z',
	lettre: 'M42 10h16l30 80H72l-7-20H35l-7 20H12zm8 20L39 58h22z',
	immeuble: 'M14 96V30l30-14v80zm36 0V6l36 18v72zM22 40v8h6v-8zm0 18v8h6v-8zm0 18v8h6v-8zM62 30v10h8V30zm0 20v10h8V50zm0 20v10h8V70z',
	boussole: 'M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zm0 9a37 37 0 1 1 0 74 37 37 0 0 1 0-74zm20 17L42 42 30 70l28-12z',
	outil: 'M70 6a24 24 0 0 0-22 32L8 78l14 14 40-40a24 24 0 0 0 32-28L80 38 66 34 62 20 76 6z',
	question: 'M50 6c18 0 30 11 30 27 0 20-22 21-22 37H42c0-24 22-24 22-37 0-8-6-13-14-13s-14 6-15 14H19C20 17 32 6 50 6zM42 78h16v16H42z',
	ampoule: 'M50 4a32 32 0 0 0-20 57c5 4 6 9 6 13h28c0-4 1-9 6-13A32 32 0 0 0 50 4zM38 80h24v6H38zm4 10h16v6H42z',
	toque: 'M30 22a22 22 0 0 1 40 0 18 18 0 0 1 8 34v22H22V56a18 18 0 0 1 8-34zM22 84h56v10H22z',
	piece: 'M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zm2 20c8 0 14 3 18 7l-6 8c-3-3-7-5-11-5-7 0-11 4-13 10h20v8H38v4h18v8H40c2 6 6 9 13 9 4 0 8-2 11-5l6 8c-4 4-10 7-18 7-14 0-22-8-25-19h-7v-8h6v-4h-6v-8h7c3-12 12-20 25-20z',
	cerveau: 'M46 10c-10-8-26-2-26 12C8 26 6 42 14 50 6 60 12 76 24 78c2 14 18 18 22 8zm8 0c10-8 26-2 26 12 12 4 14 20 6 28 8 10 2 26-10 28-2 14-18 18-22 8z',
	coeur: 'M50 90C20 66 6 50 6 32A23 23 0 0 1 50 22a23 23 0 0 1 44 10c0 18-14 34-44 58z',
	engrenage: 'M42 4h16l3 13 8 4 12-7 11 12-7 11 3 9 12 3v16l-13 3-4 8 7 12-12 11-11-7-9 4-3 12H42l-3-13-8-4-12 7L8 76l7-11-4-9-11-3V42l13-3 4-8-7-12L21 8l11 7 8-3zm8 28a18 18 0 1 0 0 36 18 18 0 0 0 0-36z',
	os: 'M20 12a14 14 0 0 1 14 14l40 40a14 14 0 1 1-8 22 14 14 0 0 1-0-12L26 36A14 14 0 1 1 20 12z',
	bobine: 'M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zm0 12a13 13 0 1 1 0 26 13 13 0 0 1 0-26zM29 44a12 12 0 1 1 0 24 12 12 0 0 1 0-24zm42 0a12 12 0 1 1 0 24 12 12 0 0 1 0-24zM50 60a12 12 0 1 1 0 24 12 12 0 0 1 0-24z',
	note: 'M36 8l50-6v64a14 12 0 1 1-10-11V24L46 28v50a14 12 0 1 1-10-11z',
	manette: 'M28 26h44c14 0 24 18 24 38 0 16-12 18-20 8l-6-8H30l-6 8c-8 10-20 8-20-8 0-20 10-38 24-38zm0 12v6h-6v7h6v6h7v-6h6v-7h-6v-6zm40 0a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm9 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
	ballon: 'M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zm0 24l20 15-8 24H38l-8-24zM46 12v10L28 36l-10-4A38 38 0 0 1 46 12zm8 0a38 38 0 0 1 28 20l-10 4-18-14zM13 46l10 7 7 21-6 9A38 38 0 0 1 13 46zm74 0a38 38 0 0 1-11 37l-6-9 7-21z',
	robe: 'M34 4l8 12h16l8-12 12 6-10 30 18 52c-24 6-48 6-72 0l18-52L22 10z',
	palette: 'M50 6C24 6 4 26 4 50s20 44 44 44c10 0 12-8 8-14-6-10 2-18 12-18h14c10 0 14-8 14-16C96 22 76 6 50 6zM28 40a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm14-20a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm24 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14z',
	livre: 'M4 16c18-6 34-4 44 6v68c-10-10-26-12-44-6zm92 0c-18-6-34-4-44 6v68c10-10 26-12 44-6z',
	trident: 'M46 96V64c-20-2-32-14-32-32V6l12 10-5 5v11c0 12 9 21 25 22V20l-8 6L50 4l12 22-8-6v34c16-1 25-10 25-22V21l-5-5L86 6v26c0 18-12 30-32 32v32z',
	baguette: 'M60 40l8 8-54 48-10-10zM74 4l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM38 10l3 8 8 3-8 3-3 8-3-8-8-3 8-3zm50 42l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
	puce: 'M26 26h48v48H26zM36 4h6v14h-6zm22 0h6v14h-6zM36 82h6v14h-6zm22 0h6v14h-6zM4 36h14v6H4zm0 22h14v6H4zm78-22h14v6H82zm0 22h14v6H82z',
	fusee: 'M50 2c16 14 22 34 18 58l14 14v18L64 82H36L18 92V74l14-14C28 36 34 16 50 2zm0 26a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
	bulle: 'M6 12h88v58H46L24 92V70H6zm22 24a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm22 0a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm22 0a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
	voiture: 'M22 24h50l14 24 10 6v22h-8a12 12 0 0 1-24 0H36a12 12 0 0 1-24 0H4V52l10-4zm6 8l-8 16h26V32zm24 0v16h24l-9-16z',
	avion: 'M44 6h12v32l40 24v10L56 60v20l12 10v6l-18-5-18 5v-6l12-10V60L4 72V62l40-24z',
	masque: 'M8 12c28 10 56 10 84 0 4 40-10 78-42 82C18 90 4 52 8 12zm18 26c4-8 14-8 18 0-6-3-12-3-18 0zm30 0c4-8 14-8 18 0-6-3-12-3-18 0zM30 58c12 6 28 6 40 0-4 14-12 20-20 20s-16-6-20-20z',
	eclair: 'M60 2L18 56h24l-6 42 46-58H56z',
	medaille: 'M26 4h18l8 22 8-22h18L64 38a28 28 0 1 1-26 0zm26 42l-6 11-12 2 9 9-2 12 11-6 11 6-2-12 9-9-12-2z',
	terre: 'M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zM40 14c4 8 14 6 14 14s-14 6-14 16 14 4 18 14-6 20-6 28C32 86 14 70 13 50c8 0 12-4 12-12S34 24 40 14zm30 8c8 6 14 14 16 24-8 4-14 0-18-6s0-12 2-18z',
	crayon: 'M70 6l24 24-58 58-30 6 6-30zM20 68l-4 16 16-4z',
};

// ce que chaque sujet a à lui. Un sujet libre, ou une vidéo sans sujet, prend l'univers neutre
const U = (decor: string, grains: Grains, lumiere: string, passage: PassageUnivers, signe: string): Univers => ({decor, grains, lumiere, passage, signe});
export const UNIVERS: Record<string, Univers> = {
	// histoire et passé
	histoire: U('parchemin', 'poussiere', '#e8b86a', 'page', 'plume'), mysteres: U('brume', 'poussiere', '#7fa4c9', 'encre', 'oeil'), peur: U('foret_noire', 'cendres', '#6f86b8', 'encre', 'lune'),
	nostalgie: U('retro', 'signes', '#ff9f6b', 'bandes', 'cassette'), vies: U('projecteur', 'poussiere', '#ffd58a', 'lumiere', 'etoile'), antiquite: U('colonnes', 'poussiere', '#f0c27a', 'page', 'colonne'),
	moyenage: U('chateau', 'braises', '#ff9d4d', 'fumee', 'tour'), batailles: U('etendards', 'cendres', '#ff7a45', 'fumee', 'bouclier'), crimes: U('stores', 'pluie', '#8fb0d8', 'encre', 'loupe'),
	// sciences et nature
	science: U('molecules', 'etincelles', '#6fe3d6', 'iris', 'atome'), espace: U('planetes', 'etoiles', '#9a8cff', 'etoiles', 'planete'), animaux: U('savane', 'lucioles', '#ffc46b', 'feuilles', 'patte'),
	corps: U('cellules', 'bulles', '#ff8f8f', 'iris', 'helice'), volcans: U('volcan', 'braises', '#ff6a3d', 'fumee', 'flamme'), oceans: U('fonds_marins', 'bulles', '#4fd8ff', 'vague', 'poisson'),
	dinos: U('jungle', 'cendres', '#b9d46a', 'feuilles', 'fougere'), plantes: U('jungle', 'lucioles', '#8be08a', 'feuilles', 'feuille'),
	// le monde
	pays: U('monuments', 'signes', '#ffb46b', 'bandes', 'lampion'), lois: U('colonnes', 'papiers', '#d9c59a', 'page', 'balance'), politique: U('hemicycle', 'papiers', '#a9c0ff', 'bandes', 'urne'),
	langues: U('meridiens', 'signes', '#ffcf6b', 'page', 'lettre'), villes: U('immeubles', 'lucioles', '#8fc2ff', 'bandes', 'immeuble'), lieux: U('montagnes', 'neige', '#9fd8e8', 'fumee', 'boussole'), metiers: U('atelier', 'etincelles', '#ffb35c', 'bandes', 'outil'),
	// vie quotidienne
	pourquoi: U('rayons', 'signes', '#ffd76b', 'iris', 'question'), astuces: U('salon', 'poussiere', '#ffd98a', 'lumiere', 'ampoule'), cuisine: U('cuisine', 'vapeur', '#ffb56b', 'fumee', 'toque'), argent: U('courbe', 'signes', '#ffd75c', 'bandes', 'piece'),
	psycho: U('ondes', 'etincelles', '#d79bff', 'iris', 'cerveau'), couple: U('fenetres', 'signes', '#ff8fb0', 'lumiere', 'coeur'), fabrique: U('usine', 'etincelles', '#ffb04d', 'bandes', 'engrenage'), compagnie: U('salon', 'signes', '#ffc79a', 'lumiere', 'patte'),
	// culture et loisirs
	cinema: U('pellicule', 'poussiere', '#ffe0a3', 'iris', 'bobine'), musique: U('egaliseur', 'signes', '#c58bff', 'rideau', 'note'), jeuxvideo: U('pixels', 'carres', '#6bf0c0', 'carres', 'manette'), sport: U('stade', 'papiers', '#a7ffb0', 'vitesse', 'ballon'),
	mode: U('soie', 'etincelles', '#ffb0d6', 'rideau', 'robe'), art: U('cadres', 'poussiere', '#ffcf9a', 'encre', 'palette'), livres: U('bibliotheque', 'poussiere', '#ffc987', 'page', 'livre'), mythes: U('olympe', 'etincelles', '#ffe38a', 'lumiere', 'trident'), contes: U('foret_magique', 'lucioles', '#b8a4ff', 'etoiles', 'baguette'),
	// technologie et business
	techno: U('circuit', 'carres', '#63d2ff', 'carres', 'puce'), marques: U('immeubles', 'signes', '#ffd35c', 'bandes', 'fusee'), internet: U('reseau', 'signes', '#7fb2ff', 'carres', 'bulle'), voitures: U('route', 'vitesse', '#ff8a5c', 'vitesse', 'voiture'), aviation: U('nuages', 'vitesse', '#a5dcff', 'fumee', 'avion'),
	// pour rire et s'étonner
	humour: U('rayons', 'signes', '#ffe14d', 'rideau', 'masque'), sketchs: U('scene', 'poussiere', '#ffd08a', 'rideau', 'masque'), savais: U('rayons', 'signes', '#ffe066', 'bandes', 'eclair'), records: U('podium', 'papiers', '#ffd75c', 'vitesse', 'medaille'), etsi: U('planetes', 'etoiles', '#8fd6ff', 'iris', 'terre'), explique: U('cahier', 'signes', '#ffdf80', 'page', 'crayon'),
};
// 26 décembre 2026 : les vrais objets de chaque sujet (en 3D, public/objets/emo), posés sur les plateaux, du plus parlant au moins parlant
export const OBJETS_DU_SUJET: Record<string, string> = {
	histoire: '📜 🪶 ⌛ 🗝️ 👑 🏺 🕯️ 🗡️',
	mysteres: '🔮 🗝️ 🕯️ 🧩 👁️ 🕰️ 🔍 🌫️',
	peur: '🎃 🕸️ 🕯️ 🦇 ⚰️ 👻 🪦 🕷️',
	nostalgie: '📺 🕹️ 📻 ☎️ 🧸 📷 📼 🎈',
	vies: '🎩 🎤 📸 🏆 🎬 ⭐ 🥇 🎭',
	antiquite: '🏺 🏛️ 🗿 🪙 🐪 ⚱️ 📜 🛡️',
	moyenage: '🏰 ⚔️ 🛡️ 👑 🐎 🐉 🗡️ 🏹',
	batailles: '🛡️ ⚔️ 🪖 🚩 🎖️ 🥁 🏹 💣',
	crimes: '🔍 🚨 👮 🗝️ 📁 ⚖️ 🔦 🚔',
	science: '🧪 🔬 🧬 🧲 🔭 ⚗️ 💡 🥼',
	espace: '🚀 🪐 🌍 🌕 🛰️ 👨‍🚀 ☄️ 🔭',
	animaux: '🦁 🐘 🦒 🐧 🦊 🐢 🦜 🐨',
	corps: '🧠 🫀 🦴 👁️ 🦷 🫁 👂 🩸',
	volcans: '🌋 🔥 🪨 💥 🌍 🏔️ ☄️ 🧯',
	oceans: '🐋 🐙 🐠 🦈 🐚 🪸 ⚓ 🐢',
	dinos: '🦖 🦕 🥚 🦴 🌋 🌿 🪨 🌴',
	plantes: '🌵 🌻 🍄 🌳 🪴 🌷 🍀 🌱',
	pays: '🗼 🗽 🧳 🗺️ 🏯 🎎 🕌 🛶',
	lois: '⚖️ 📜 👮 🏛️ 🔨 🪪 🚫 📁',
	politique: '🏛️ 🗳️ 📰 🎤 ⚖️ 📜 🌍 🤝',
	langues: '📖 💬 🗣️ ✏️ 🌍 📚 🔤 🗨️',
	villes: '🏙️ 🚕 🏢 🗼 🚇 🌉 🚦 🌆',
	lieux: '🏔️ 🧭 🏜️ 🏝️ 🗿 🏕️ 🌋 🧳',
	metiers: '🔧 👷 👨‍🍳 🔨 🚜 🧑‍🚒 📐 🧰',
	pourquoi: '❓ 💡 🤔 🔍 ❄️ ⏰ 🍞 🥱',
	astuces: '🧼 💡 🍋 🧽 🧺 🔑 🪣 🧂',
	cuisine: '🍳 🥐 🧀 🍅 🧄 🍕 🔪 🍰',
	argent: '💰 🪙 💎 🐖 💳 📈 🏦 🧾',
	psycho: '🧠 💭 🎭 🪞 💡 🧩 ❤️ 😵‍💫',
	couple: '💍 🌹 ❤️ 💌 🥂 🍷 💑 💋',
	fabrique: '🏭 ⚙️ 📦 🔩 🚚 🤖 🧱 🪚',
	compagnie: '🐶 🐱 🦴 🐹 🐰 🧶 🐾 🦜',
	cinema: '🎬 🍿 🎥 🎞️ 🎟️ 📽️ 🌟 🎭',
	musique: '🎸 🎹 🥁 🎧 🎤 🎷 🎺 🎻',
	jeuxvideo: '🎮 🕹️ 👾 🏆 💎 🗡️ 🍄 🚀',
	sport: '⚽ 🏀 🏆 🎾 🥊 🏅 🏈 🚴',
	mode: '👗 👠 👜 🕶️ 💄 🧥 🎩 💍',
	art: '🎨 🖼️ 🖌️ 🗿 🏺 🎭 ✏️ 🏛️',
	livres: '📚 📖 🪶 🕯️ 👓 🔖 ☕ 📜',
	mythes: '🔱 ⚡ 🏛️ 🐉 🦄 🏺 🦅 🐍',
	contes: '🏰 🍎 🧚 🐺 👸 🪄 🐸 🌙',
	techno: '🤖 💻 📱 🔋 🛰️ 🕹️ ⚙️ 📡',
	marques: '🛍️ 👟 🥤 📦 🏷️ 💼 📈 🚀',
	internet: '📱 💬 🌐 💻 🔔 📶 👍 🔒',
	voitures: '🏎️ 🚗 ⛽ 🛞 🔧 🚦 🏁 🔑',
	aviation: '✈️ 🚁 🧳 🎈 🛫 🗺️ ☁️ 🛩️',
	humour: '🤡 🎈 🍌 🦆 🥳 🐔 🎉 🤣',
	sketchs: '🎭 🎤 🛋️ 📞 🎬 🍕 🤡 🎩',
	savais: '💡 🧠 🔍 🌍 📚 🤯 ⚡ ❗',
	records: '🏆 🥇 📏 ⏱️ 💪 🎖️ 🏅 🚀',
	etsi: '🌍 🌕 ☄️ 🌊 ❄️ ☀️ 🦖 🛸',
	explique: '✏️ 📐 📚 💡 🧮 🎓 🔍 🗂️',
};
export const NEUTRE: Univers = {decor: 'collines', grains: 'poussiere', lumiere: '#ffe2a8', passage: 'bandes', signe: 'etoile'};

/** où est le sujet d'une photo détachée de son décor (outils/profondeur.py) : sa boîte (part de l'image) et la carte de ce qu'il cache (27 x 48 cases) */
export type FichePhoto = {b: [number, number, number, number]; m: string};
type Reglage = {sujet?: string | null; style?: string | null; passages?: string; univers?: Partial<Univers> | null; profondeur?: Record<string, FichePhoto> | null};
export const REGLAGE = config as unknown as Reglage;
/** l'univers de la vidéo en cours */
export const UNIV: Univers = {...(UNIVERS[String(REGLAGE.sujet || '')] || NEUTRE), ...(REGLAGE.univers || {})};
/** les objets du sujet de la vidéo en cours */
export const OBJETS: string[] = (OBJETS_DU_SUJET[String(REGLAGE.sujet || '')] || '💡 🌍 ⭐ 📚 🔍 🎈').split(' ');
export const Signe: React.FC<{nom?: string; taille?: number; couleur?: string; style?: React.CSSProperties}> = ({nom = UNIV.signe || 'etoile', taille = 100, couleur = '#fff', style}) => (
	<svg width={taille} height={taille} viewBox="0 0 100 100" style={{display: 'block', overflow: 'visible', ...style}}><path d={choisi('univers', SIGNES, nom, 'etoile')} fill={couleur} fillRule="evenodd" /></svg>
);
