/**
 * CE QU'IL AVAIT DÉJÀ EST RANGÉ DE CÔTÉ, JAMAIS PERDU (22 décembre 2026, parcours entier d'une cliente). Devant ses planches, un
 * client change d'avis : « finalement je préfère Lisière », « en fait je prends les esquisses 4 et 9 », « refais-moi la B, plus
 * douce ». Avant, les nouveaux logos se finissaient puis plus rien n'arrivait (les anciennes planches étaient encore là), ou la
 * création repartait chercher un nom qu'il n'avait pas demandé. Maintenant ses planches et ses logos du moment se rangent de côté, la
 * suite se fait avec ce qu'il vient de choisir, à un prix dit avant, et « remets celles d'avant » les lui rend, gratuitement.
 */
import { json } from "../db";
import { getJob } from "../jobs";
import { chainQuote } from "./brand-chain";
import type { Journey } from "./journey";
import { devisDesPlanchesDeMarque } from "./planche-de-marque-tache";
import { memeNomQue } from "./planche-qui-suit";

/** Sa marque finie, quand il l'avait déjà choisie : elle revient avec ses planches. */
type Fin = Pick<Journey, "identityChoice" | "brandFinish" | "brandKit" | "logos" | "logoChoice" | "plancheEnVrai"> & { etapes: Journey["steps"] };
export type DeCote = { nom: string; choix: number[]; planches: boolean; at: number; graphistes?: Journey["graphistes"]; identities?: Journey["identities"]; fin?: Fin };
/** Les lots gardés : ses derniers essais, pas toute l'histoire de sa marque. */
const GARDES = 4;

/** Le nom que portent ses esquisses et ses planches du moment. */
export const nomDuMoment = (j: Journey): string => (j.graphistes?.esquisses.length ? j.graphistes.nom : "") || j.identities?.list[0]?.name || j.nomsDeLaMarque?.choisi || "";
const lotDuMoment = (j: Journey): DeCote => structuredClone({
  nom: nomDuMoment(j), choix: [...(j.graphistes?.choix ?? [])], planches: !!j.identities?.list.length, at: Date.now(),
  ...(j.graphistes ? { graphistes: j.graphistes } : {}), ...(j.identities ? { identities: j.identities } : {}),
  ...(j.identityChoice ? { fin: { identityChoice: j.identityChoice, brandFinish: j.brandFinish, brandKit: j.brandKit, logos: j.logos, logoChoice: j.logoChoice, plancheEnVrai: j.plancheEnVrai, etapes: { 1: j.steps[1], 2: j.steps[2], 3: j.steps[3] } as Journey["steps"] } } : {}),
});

/** Range de côté ses esquisses, ses logos et ses planches (dans `updateJourney`). `copie` : ils restent en place, à refaire. */
export function mettreDeCote(x: Journey, copie = false): void {
  if (!x.graphistes?.esquisses.length && !x.identities?.list.length) return;
  x.deCote = [...(x.deCote ?? []), lotDuMoment(x)].slice(-GARDES);
  // Leur part de l'accord de l'étape est dépensée : les prochaines planches auront la leur.
  if (x.identities?.list.length && x.accordGraphistes) x.accordGraphistes.planchesLancees ??= "avant";
  if (copie) return;
  x.graphistes = undefined; x.identities = undefined;
  if (x.identityChoice) { x.identityChoice = undefined; x.brandFinish = { prepaidMicro: 0 }; x.brandKit = undefined; x.logos = undefined; x.logoChoice = undefined; x.plancheEnVrai = undefined; }
}
/** Remet un lot en place ; ce qui y était prend sa place de côté. */
export function remettre(x: Journey, lot: DeCote): void {
  x.deCote = (x.deCote ?? []).filter((l) => l.at !== lot.at);
  // Il avait déjà choisi, et n'a rien choisi d'autre depuis : son choix et sa marque finie reviennent avec.
  const memeChoix = !!lot.fin && !x.identityChoice;
  const avant = x.graphistes;
  mettreDeCote(x);
  // Le même nom : toutes ses esquisses et tous ses logos finis restent à sa portée, y compris ceux d'après ce lot.
  const memeNom = avant && lot.graphistes && memeNomQue(avant.nom, lot.graphistes.nom), complet = memeNom && avant.esquisses.length > lot.graphistes!.esquisses.length ? avant : lot.graphistes;
  x.graphistes = memeNom ? { ...complet!, choix: lot.graphistes!.choix, phrases: lot.graphistes!.phrases, logos: [...(lot.graphistes!.logos ?? []), ...(avant.logos ?? []).filter((l) => !lot.graphistes!.logos?.some((y) => y.numero === l.numero))].sort((a, b) => a.numero - b.numero) } : lot.graphistes;
  x.identities = lot.identities;
  if (x.nomsDeLaMarque && lot.nom) x.nomsDeLaMarque.choisi = lot.nom;
  if (memeChoix) { const { etapes, ...fin } = lot.fin!; Object.assign(x, fin); Object.assign(x.steps, etapes); }
  else if (lot.planches) { x.identityChoice = undefined; x.steps[1] = { status: "review", at: Date.now() }; }
}
/** Le dernier lot de ce nom ; sans nom, ses dernières planches. */
export const lotDeCote = (j: Journey, nom?: string): DeCote | undefined => (j.deCote ?? []).findLast((l) => (nom === undefined ? l.planches : memeNomQue(l.nom, nom)));
/** Les mêmes logos, pour le même nom, dont les planches sont déjà faites. */
export const lotDesLogos = (j: Journey, nom: string, choix: readonly number[]): DeCote | undefined => (j.deCote ?? []).findLast((l) => l.planches && memeNomQue(l.nom, nom) && [...l.choix].sort((a, b) => a - b).join() === [...choix].sort((a, b) => a - b).join());

/**
 * Ce qu'il reste de l'accord de l'étape « La marque » : il couvre ses logos finis (au nombre convenu) et leurs planches, UNE fois.
 * Une fois dépensé, d'autres logos ou d'autres planches repartaient sans que leur prix lui soit dit. `null` : aucun accord noté.
 */
export function resteDeLAccord(j: Journey): { logos: number; planches: boolean } | null {
  const a = j.accordGraphistes;
  if (!a) return null;
  const dejaFaites = !!a.planchesLancees || !!j.identities?.list.length;
  return { logos: dejaFaites ? 0 : Math.max(0, a.count - (a.logosFinis ?? 0)), planches: !dejaFaites };
}

/** L'étude du marché et les idées d'une création passée resservent-elles sans être repayées ? */
export const etudeFaite = (jobId: string | undefined): boolean => { try { return !!jobId && !!json<Record<string, unknown>>(getJob(jobId)?.checkpoint ?? "{}", {})["brand:strategy"]; } catch { return false; } };
/** Le prix de planches neuves pour un nom déjà choisi : leurs textes, leur direction, et leur image, une par logo. */
export function devisDePlanchesNeuves(n: number, atelier: string | undefined): { planchesMicro: number; planchesStudioMicro: number; probableMicro: number } {
  const textes = chainQuote({ routes: n, imposed: true, images: false, done: etudeFaite(atelier) ? ["brand:study", "brand:strategy", "brand:strategy:2"] : [] }), planches = devisDesPlanchesDeMarque(n);
  return { planchesMicro: textes.maxMicro + planches.maxMicro, planchesStudioMicro: planches.studioMaxMicro, probableMicro: Math.ceil((textes.probableMicro ?? textes.maxMicro) + planches.probableMicro) };
}

/** Ce qui l'attend de côté, dit à SINA. */
export function ditDeCote(j: Journey): string {
  const lots = (j.deCote ?? []).map((l) => `${l.planches ? "ses planches" : "ses esquisses"} « ${l.nom} »${l.choix.length ? ` (logos ${l.choix.join(" et ")})` : ""}`);
  return lots.length ? `Rangé de côté, qu'il retrouve tel quel et gratuitement s'il change d'avis : ${lots.join(" ; ")}. Ses planches d'avant : identity.propose avec revenir:true ; un de ces noms : identity.nom.` : "";
}
