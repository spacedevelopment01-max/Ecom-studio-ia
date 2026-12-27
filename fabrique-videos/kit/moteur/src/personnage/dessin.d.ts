// types du dessin du personnage (dessin.js est partagé avec la page de Clap, en JavaScript simple)
export const OPTIONS: Record<string, [string, string][]>;
export const PAR_DEFAUT: Record<string, string>;
export function completer(c: Record<string, string> | undefined): Record<string, string>;
/** les réglages demandés que Clap ne connaît pas : [réglage, demandé, dessiné à la place] */
export const ignores: (c: Record<string, string> | undefined) => [string, string, string][];
export function anglesPose(pose: string, cote?: number, t?: number): {gauche: any[]; droit: any[]};
export function dessinerPersonnage(config: Record<string, string> | undefined, etat?: Record<string, any>): string;
export function dessinMain(type: string, peau: string): string;
export const estClair: (hex: string) => boolean;
/** les gestes du quotidien (depuis 3.01) : une pose qui fait quelque chose, avec ses objets, ses jambes et parfois un meuble */
export type GesteQuotidien = 'cuisiner' | 'remuer' | 'couper' | 'gouter' | 'balayer' | 'aspirateur' | 'essuyer' | 'vaisselle' | 'lire' | 'ecrire' | 'telephoner' | 'smartphone' | 'ordinateur' | 'boire' | 'manger' | 'dents' | 'arroser' | 'porter' | 'conduire' | 'marcher' | 'courir' | 'assis' | 'dormir' | 'etirer' | 'saluer' | 'applaudir' | 'danser' | 'sport' | 'bricoler' | 'photo';
export const GESTES_LISTE: [GesteQuotidien, string][];
export function estGeste(pose: string): boolean;
export function etatGeste(config: Record<string, string> | undefined, geste: string, t?: number): {bras: {gauche: any[]; droit: any[]}; [cle: string]: any};
