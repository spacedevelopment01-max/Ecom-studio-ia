/**
 * Retouches vidéo en langage naturel. Les demandes simples deviennent des opérations locales (gratuites) :
 * « Raccourcis l'introduction », « Change la musique », « Agrandis les sous-titres », « Fais une version plus
 * dynamique », « Supprime le troisième plan »… Une demande qui exige un nouveau plan ou une nouvelle version est
 * ANNONCÉE (choix gratuit proposé d'abord, coût affiché ensuite) : jamais exécutée, jamais toute la vidéo régénérée.
 */
import { L } from "../i18n-server";
import { timeline } from "./doc";
import { applyVideoOps, type VideoOp } from "./ops";
import type { MusicMood, VideoDocument } from "./types";

export type VideoEditResult =
  | { local: true; ops: VideoOp[]; summary: string }
  | { local: false; reason: string; choice?: { clipId: string; free: "library"; paid: "shot" }; paid?: { kind: "shot" | "regenerate"; clipId: string | null } };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ORD: [RegExp, number][] = [
  [/\b(premier|1er|first|1st)\b/, 0],
  [/\b(deuxieme|second|2e|2eme|2nd)\b/, 1],
  [/\b(troisieme|3e|3eme|third|3rd)\b/, 2],
  [/\b(quatrieme|4e|4eme|fourth|4th)\b/, 3],
  [/\b(cinquieme|5e|5eme|fifth|5th)\b/, 4],
  [/\b(sixieme|6e|6eme|sixth|6th)\b/, 5],
];

/** Plan désigné : ordinal, « dernier », « introduction », « fin », numéro (« plan 3 »). */
export function targetClip(doc: VideoDocument, t: string): string | null {
  if (/\b(intro|introduction|ouverture|accroche|debut|hook|opening)\b/.test(t)) return doc.clips.find((c) => c.part === "hook")?.id ?? doc.clips[0]?.id ?? null;
  if (/\b(dernier|derniere|last|carte de fin|end card|fin\b)/.test(t)) return doc.clips[doc.clips.length - 1]?.id ?? null;
  const n = t.match(/\bplan\s*(?:n°|no|numero)?\s*(\d{1,2})\b|\bshot\s*(\d{1,2})\b/);
  if (n) return doc.clips[Number(n[1] ?? n[2]) - 1]?.id ?? null;
  for (const [re, k] of ORD) if (re.test(t)) return doc.clips[k]?.id ?? null;
  return null;
}

const round = (v: number) => Math.round(v * 10) / 10;
const MOODS: Exclude<MusicMood, "none">[] = ["calm", "warm", "pulse"];
/** Le plus court qu'un plan raccourci à la demande puisse devenir. */
const PLUS_COURT = 1.2;

/** Toute la vidéo ramenée à une durée : chaque plan change dans la même proportion ; ce qu'un plan trop court ne peut plus donner, les autres le donnent. */
function dureesPour(doc: VideoDocument, cible: number): VideoOp[] {
  let d = doc.clips.map((c) => c.durationS);
  for (let essai = 0; essai < 8; essai++) {
    const total = d.reduce((a, b) => a + b, 0), bloques = d.map((x) => cible < total && x <= PLUS_COURT);
    const tenu = d.reduce((a, x, i) => a + (bloques[i] ? x : 0), 0), libre = total - tenu;
    if (libre <= 0 || Math.abs(total - cible) < 0.05) break;
    d = d.map((x, i) => (bloques[i] ? x : Math.max(Math.min(x, PLUS_COURT), (x * Math.max(0, cible - tenu)) / libre)));
  }
  // Les arrondis de chaque plan se rattrapent sur le plus long : « 15 secondes » en font 15.
  d = d.map(round);
  const reste = cible - d.reduce((a, b) => a + b, 0);
  if (Math.abs(reste) < 1) { const long = d.indexOf(Math.max(...d)); d[long] = round(d[long] + reste); }
  return doc.clips.map((c, i) => ({ op: "duration", clipId: c.id, durationS: d[i] }));
}

export function localVideoEdit(doc: VideoDocument, instruction: string, /** Sa musique d'avant, quand elle est coupée. */ sienne: VideoDocument["audio"]["music"] = null): VideoEditResult {
  const t = norm(instruction);
  const clipId = targetClip(doc, t);

  // Nouvelle version, régénération, nouveaux plans : génération (annoncée, jamais lancée ici).
  if (/(nouvelle version|regenere|refai[st] (toute )?la video|autre version|new version|regenerate|avec l'ia|tourne|filme)/.test(t) && !/dynamique|rythm|calme|lent/.test(t)) return { local: false, reason: L("Une nouvelle version demande de refaire la vidéo : préparez-la dans le formulaire de création, son prix vous est dit avant.", "A new version means making the video again: prepare it in the creation form, you see its price first."), paid: { kind: "regenerate", clipId } };

  // Remplacer un plan : la bibliothèque d'abord (gratuit), la génération ensuite (payante, annoncée).
  if (/(remplace|change|replace|swap)\b.*\b(plan|image|photo|sequence|shot|clip)/.test(t)) {
    if (!clipId) return { local: false, reason: L("Dites quel plan : « le deuxième plan », « l'introduction »…", "Say which shot: “the second shot”, “the introduction”…") };
    return { local: false, reason: L("Pour remplacer un plan, dites à SINA quelle photo de votre bibliothèque mettre à sa place : c'est gratuit.", "To replace a shot, tell SINA which photo from your library to put in its place: it's free."), choice: { clipId, free: "library", paid: "shot" } };
  }

  // Version plus dynamique / plus calme : rythme, transitions, musique — en local.
  if (/(plus dynamique|plus rythm|plus nerveu|plus rapide|more dynamic|faster|punchier)/.test(t)) {
    const ops: VideoOp[] = doc.clips.flatMap((c, k) => [
      ...(c.source.kind === "doc" && c.part === "cta" ? [] : [{ op: "duration", clipId: c.id, durationS: round(Math.max(1.2, c.durationS * 0.8)) } as VideoOp]),
      ...(k > 0 ? [{ op: "transition", clipId: c.id, kind: "cut" } as VideoOp] : []),
    ]);
    ops.push({ op: "music", music: { source: "synth", mood: "pulse", gainDb: doc.audio.music?.gainDb ?? -14 } });
    return { local: true, ops, summary: L("plans raccourcis de 20 %, coupes franches, musique rythmée", "shots 20% shorter, straight cuts, rhythmic music") };
  }
  if (/(plus calme|plus lent|plus pose|slower|calmer|plus doux)/.test(t)) {
    const ops: VideoOp[] = doc.clips.flatMap((c, k) => [{ op: "duration", clipId: c.id, durationS: round(Math.min(60, c.durationS * 1.15)) } as VideoOp, ...(k > 0 ? [{ op: "transition", clipId: c.id, kind: "fade", durationS: 0.5 } as VideoOp] : [])]);
    ops.push({ op: "music", music: { source: "synth", mood: "calm", gainDb: doc.audio.music?.gainDb ?? -14 } });
    return { local: true, ops, summary: L("plans allongés de 15 %, fondus, musique calme", "shots 15% longer, fades, calm music") };
  }

  // Durée d'un plan : raccourcir / allonger (l'introduction par défaut si rien n'est précisé).
  const shorten = /(raccourci|plus court|reduis la duree|coupe|shorten|shorter|trim)/.test(t);
  const lengthen = /(allonge|plus long|prolonge|lengthen|longer|extend)/.test(t);
  if ((shorten || lengthen) && !/sous[- ]?titre|subtitle|musique|music/.test(t)) {
    const id = clipId ?? doc.clips[0]?.id;
    const c = doc.clips.find((x) => x.id === id);
    if (!c) return { local: false, reason: L("Ce plan n'existe pas dans cette vidéo.", "This shot isn't in this video.") };
    // « à 15 secondes » est la durée voulue, « de 3 secondes » ce qu'on retire ou ajoute. Sans plan nommé, c'est toute la vidéo : l'exemple écrit au-dessus
    // du champ (« raccourcis à 15 secondes ») ôtait quinze secondes au premier plan, et la vidéo finissait bien plus courte.
    const secs = t.match(/(?:\b(a|jusqu'a|to|until)\s+)?(\d+(?:[.,]\d+)?)\s*(?:s|sec|secondes?|seconds?)\b/);
    const n = secs ? Number(secs[2].replace(",", ".")) : null, voulue = (de: number) => (n === null ? de * (shorten ? 0.7 : 1.3) : secs![1] ? n : shorten ? de - n : de + n);
    const toute = !clipId && (n !== null || /\b(video|montage|film|tout|toute|whole)\b/.test(t)), avant = toute ? timeline(doc).total : c.durationS, cible = Math.max(PLUS_COURT, voulue(avant));
    if (shorten ? cible >= avant : cible <= avant) return { local: false, reason: L(`${toute ? "Cette vidéo" : "Ce plan"} dure déjà ${round(avant)} s.`, `${toute ? "This video" : "This shot"} already lasts ${round(avant)} s.`) };
    const ops: VideoOp[] = toute ? dureesPour(doc, cible) : [{ op: "duration", clipId: c.id, durationS: round(cible) }];
    const apres = applyVideoOps(doc, ops), final = toute ? timeline(apres).total : apres.clips.find((x) => x.id === c.id)!.durationS;
    if (Math.abs(final - avant) < 0.05) return { local: false, reason: toute ? L("Ces plans filmés ne peuvent pas durer plus longtemps.", "These filmed shots can't last any longer.") : L("Ce plan filmé ne peut pas durer plus longtemps.", "This filmed shot can't last any longer.") };
    // Un plan filmé ne dure pas plus que ce qui a été filmé, un plan trop court ne se lit plus : la durée dite est celle obtenue.
    const court = Math.abs(final - cible) > 0.5 ? (shorten ? L(", au plus court", ", at the shortest") : L(", au plus long", ", at the longest")) : "";
    return { local: true, ops, summary: `${toute ? L("vidéo", "video") : c.label} : ${round(avant)} s → ${round(final)} s${court}` };
  }

  // Musique.
  if (/(musique|music|son de fond|soundtrack)/.test(t)) {
    if (/(coupe|supprime|enleve|sans musique|retire|mute|remove|no music)/.test(t)) return { local: true, ops: [{ op: "music", music: null }], summary: L("musique retirée", "music removed") };
    const cur = doc.audio.music?.source === "synth" ? doc.audio.music.mood : null;
    const voulue: Exclude<MusicMood, "none"> | null = /calme|douce|calm|soft/.test(t) ? "calm" : /dynamique|rythm|energ|pulse|upbeat/.test(t) ? "pulse" : /chaleur|warm|chaud/.test(t) ? "warm" : null;
    if (!doc.audio.music && sienne && !voulue) return { local: true, ops: [{ op: "music", music: sienne }], summary: L("musique remise", "music back on") };
    const mood = voulue ?? MOODS[(MOODS.findIndex((m) => m === (cur ?? "calm")) + 1) % MOODS.length];
    if (/(moins fort|plus bas|baisse|quieter|lower)/.test(t) && doc.audio.music) return { local: true, ops: [{ op: "audio_gain", track: "music", gainDb: doc.audio.music.gainDb - 4 }], summary: L("musique baissée", "music turned down") };
    if (/(plus fort|monte|louder|raise)/.test(t) && doc.audio.music) return { local: true, ops: [{ op: "audio_gain", track: "music", gainDb: doc.audio.music.gainDb + 3 }], summary: L("musique montée", "music turned up") };
    return { local: true, ops: [{ op: "music", music: { source: "synth", mood, gainDb: doc.audio.music?.gainDb ?? -14 } }], summary: L(`musique ${{ calm: "calme", warm: "chaleureuse", pulse: "rythmée" }[mood]} (composée par le studio, droits inclus)`, `${{ calm: "calm", warm: "warm", pulse: "rhythmic" }[mood]} music (composed by the studio, rights included)`) };
  }

  // Sous-titres : taille, position, activation.
  if (/(sous[- ]?titre|subtitle|caption)/.test(t)) {
    const s = doc.subtitles.style;
    if (/(agrandi|plus grand|plus gros|bigger|larger|increase)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { size: Math.round(s.size * 1.2) } }], summary: L("sous-titres agrandis", "subtitles made bigger") };
    if (/(reduis|plus petit|smaller|decrease)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { size: Math.round(s.size * 0.85) } }], summary: L("sous-titres réduits", "subtitles made smaller") };
    if (/(en haut|top)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { position: "top", offsetY: 0 } }], summary: L("sous-titres en haut", "subtitles at the top") };
    if (/(au milieu|centre|middle)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { position: "middle", offsetY: 0 } }], summary: L("sous-titres au milieu", "subtitles in the middle") };
    if (/(en bas|bottom)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { position: "bottom", offsetY: 0 } }], summary: L("sous-titres en bas", "subtitles at the bottom") };
    if (/(monte|remonte|move up|higher)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { offsetY: s.offsetY - Math.round(doc.height * 0.05) } }], summary: L("sous-titres remontés", "subtitles moved up") };
    if (/(descend|baisse|move down|lower)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { offsetY: s.offsetY + Math.round(doc.height * 0.05) } }], summary: L("sous-titres descendus", "subtitles moved down") };
    if (/(supprime|enleve|desactive|sans|remove|off|hide)/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { enabled: false } }], summary: L("sous-titres masqués (toujours exportés en fichier)", "subtitles hidden (still exported as a file)") };
    if (/(active|affiche|show|on)\b/.test(t)) return { local: true, ops: [{ op: "subtitle_style", patch: { enabled: true } }], summary: L("sous-titres affichés", "subtitles shown") };
  }

  // Supprimer / dupliquer un plan.
  if (/(supprime|enleve|retire|delete|remove)/.test(t) && clipId) return { local: true, ops: [{ op: "remove", clipId }], summary: L(`plan supprimé (${doc.clips.find((c) => c.id === clipId)?.label})`, `shot removed (${doc.clips.find((c) => c.id === clipId)?.label})`) };

  // Transitions.
  if (/(transition|fondu|fade|coupe franche|cut)/.test(t)) {
    const kind = /fondu|fade/.test(t) ? "fade" : /glisse|slide/.test(t) ? "slide" : /zoom/.test(t) ? "zoom" : "cut";
    const targets = clipId ? [clipId] : doc.clips.slice(1).map((c) => c.id);
    return { local: true, ops: targets.map((id) => ({ op: "transition", clipId: id, kind, durationS: 0.4 }) as VideoOp), summary: L(`passages d'un plan à l'autre : ${{ fade: "fondu", slide: "glissé", zoom: "zoom", cut: "coupe franche" }[kind]}`, `transitions: ${kind}`) };
  }

  // Texte à l'écran : « Remplace le texte de l'introduction par … » / « Change le titre en … ».
  const quoted = instruction.match(/[«"“]\s*([^»"”]{2,80})\s*[»"”]/)?.[1] ?? instruction.match(/\b(?:par|en|to|with)\s+(.{2,80})$/i)?.[1];
  if (/(texte|titre|title|text|phrase)/.test(t) && quoted) {
    const id = clipId ?? doc.clips[0]?.id;
    const c = doc.clips.find((x) => x.id === id);
    const layer = c ? (c.overlays.find((l) => l.kind === "text") ?? (c.source.kind === "doc" ? c.source.doc.layers.find((l) => l.kind === "text" || l.kind === "button") : undefined)) : undefined;
    if (c && layer) return { local: true, ops: [{ op: "text", clipId: c.id, layerId: layer.id, text: quoted.trim() }], summary: L(`texte de « ${c.label} » remplacé`, `text of “${c.label}” replaced`) };
  }

  return { local: false, reason: L("Je n'ai pas compris ce changement. Dites ce qui change, par exemple « raccourcis à 15 secondes », « agrandis les sous-titres » ou « coupe la musique ».", "I didn't understand this change. Say what changes, for example “shorten to 15 seconds”, “make the subtitles bigger” or “remove the music”.") };
}
