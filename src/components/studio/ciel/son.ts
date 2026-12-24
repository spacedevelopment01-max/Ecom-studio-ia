/**
 * Le son du ciel, fabriqué par le navigateur (aucun fichier acheté, aucun envoi) :
 * - la musique d'espace douce : de longues nappes qui respirent, à allumer d'un bouton, jamais au démarrage ;
 * - le ciel qui chante : une note douce par constellation (tirée de son nom, toujours la même), quand on choisit une
 *   étoile ou qu'une étoile s'allume, seulement si le client a allumé le son.
 * Le son ne démarre jamais tout seul : même allumé la dernière fois, il attend un geste du client.
 *
 * La musique continue d'un ciel à l'autre, et se tait ailleurs : chaque bouton suit donc la musique elle-même (`useMusique`), jamais ce qu'il
 * a fait lui. Il disait « Musique du ciel » sur la page suivante alors qu'elle jouait, et le premier appui ne faisait rien.
 */
import { useSyncExternalStore } from "react";
import { graine } from "@/lib/ciel/forme";

// Une gamme pentatonique : deux notes ne sonnent jamais faux ensemble.
const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const frequence = (demiTons: number, base = 220) => base * Math.pow(2, demiTons / 12);

type Etat = { ctx: AudioContext; sortie: GainNode; nappe: { stop(): void } | null };
let etat: Etat | null = null;
const suiveurs = new Set<() => void>();
const dire = () => suiveurs.forEach((f) => f());

function contexte(): Etat | null {
  if (typeof window === "undefined") return null;
  if (etat) return etat;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC(), sortie = ctx.createGain();
  sortie.gain.value = 0.5; sortie.connect(ctx.destination);
  etat = { ctx, sortie, nappe: null };
  // Le navigateur peut couper le son de lui-même (un appel, un casque retiré) : le bouton le dit aussi.
  ctx.onstatechange = dire;
  return etat;
}

/** La note d'une constellation (ou d'une étoile : n de 1 à 9), jouée doucement. */
export function chanter(nom: string, n = 0) {
  const e = contexte();
  if (!e || e.ctx.state !== "running") return;
  const r = graine(`note:${nom}`), base = GAMME[Math.floor(r() * 5)], note = GAMME[(GAMME.indexOf(base) + n) % GAMME.length] + (n > 4 ? 12 : 0);
  const t = e.ctx.currentTime, o = e.ctx.createOscillator(), o2 = e.ctx.createOscillator(), g = e.ctx.createGain();
  o.type = "sine"; o2.type = "triangle";
  o.frequency.value = frequence(note, 440); o2.frequency.value = frequence(note + 12, 440);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  const g2 = e.ctx.createGain(); g2.gain.value = 0.25;
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(e.sortie);
  o.start(t); o2.start(t); o.stop(t + 2.5); o2.stop(t + 2.5);
}

/** La musique d'espace : trois voix lentes qui changent d'accord toutes les douze secondes, et un souffle filtré. */
function nappe(e: Etat) {
  const { ctx } = e, bus = ctx.createGain(), filtre = ctx.createBiquadFilter();
  filtre.type = "lowpass"; filtre.frequency.value = 900; filtre.Q.value = 0.4;
  bus.gain.value = 0; bus.connect(filtre); filtre.connect(e.sortie);
  bus.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 4);
  const ACCORDS = [[0, 7, 16], [-3, 4, 12], [2, 9, 14], [-5, 7, 11]];
  const voix = [0, 1, 2].map(() => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; g.gain.value = 0.33; o.connect(g); g.connect(bus); o.start(); return o; });
  // Un lent mouvement d'air : du bruit très filtré.
  const bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), canal = bruit.getChannelData(0);
  for (let i = 0; i < canal.length; i++) canal[i] = (Math.random() * 2 - 1) * 0.5;
  const souffle = ctx.createBufferSource(), fs = ctx.createBiquadFilter(), gs = ctx.createGain();
  souffle.buffer = bruit; souffle.loop = true; fs.type = "bandpass"; fs.frequency.value = 400; fs.Q.value = 0.7; gs.gain.value = 0.05;
  souffle.connect(fs); fs.connect(gs); gs.connect(bus); souffle.start();
  let i = 0;
  const changer = () => { const a = ACCORDS[i++ % ACCORDS.length]; voix.forEach((o, k) => o.frequency.setTargetAtTime(frequence(a[k], 110), ctx.currentTime, 2.5)); };
  changer();
  const h = window.setInterval(changer, 12_000);
  return {
    stop() {
      window.clearInterval(h);
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.8);
      window.setTimeout(() => { voix.forEach((o) => o.stop()); souffle.stop(); bus.disconnect(); }, 3000);
    },
  };
}

/** Allume ou éteint la musique d'espace. Toujours appelé par un geste du client (sinon le navigateur refuse). */
export async function musique(allumer: boolean): Promise<boolean> {
  const e = contexte();
  if (!e) return false;
  if (allumer) {
    if (e.ctx.state !== "running") await e.ctx.resume();
    if (!e.nappe) e.nappe = nappe(e);
    dire();
    return true;
  }
  e.nappe?.stop(); e.nappe = null;
  dire();
  return false;
}
/** La musique joue-t-elle en ce moment, d'où qu'on l'ait allumée ? */
export const musiqueAllumee = () => !!etat?.nappe && etat.ctx.state === "running";
/** Là où la musique joue, un bouton la coupe : quitter la dernière page qui en a un la fait taire. Quatre secondes, le temps de passer d'un ciel à l'autre. */
export const suivreLaMusique = (f: () => void) => {
  suiveurs.add(f);
  return () => { suiveurs.delete(f); setTimeout(() => { if (!suiveurs.size && etat?.nappe) void endormir(); }, 4000); };
};
export const useMusique = () => useSyncExternalStore(suivreLaMusique, musiqueAllumee, () => false);

/** Le son est-il allumé pour les notes du ciel (contexte réveillé par un geste) ? */
export const sonActif = () => !!etat && etat.ctx.state === "running";
/** Réveille le son pour les notes seules (sans musique), au premier geste du client qui l'a demandé. */
export async function reveiller(): Promise<boolean> {
  const e = contexte();
  if (!e) return false;
  if (e.ctx.state !== "running") await e.ctx.resume();
  return e.ctx.state === "running";
}
export async function endormir() {
  if (etat) { etat.nappe?.stop(); etat.nappe = null; dire(); await etat.ctx.suspend(); }
}
