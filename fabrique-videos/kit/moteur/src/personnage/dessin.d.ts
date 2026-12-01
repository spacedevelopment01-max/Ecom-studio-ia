// types du dessin du personnage (dessin.js est partagé avec la page de Clap, en JavaScript simple)
export const OPTIONS: Record<string, [string, string][]>;
export const PAR_DEFAUT: Record<string, string>;
export function completer(c: Record<string, string> | undefined): Record<string, string>;
export function anglesPose(pose: string, cote?: number, t?: number): {gauche: any[]; droit: any[]};
export function dessinerPersonnage(config: Record<string, string> | undefined, etat?: Record<string, any>): string;
export function dessinMain(type: string, peau: string): string;
export const estClair: (hex: string) => boolean;
