/**
 * CE QU'IL ÉCRIT NE SE DÉFAIT PAS (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »). Une fiche ouverte se
 * relit pendant qu'il la remplit : SINA la complète à côté, une autre fenêtre l'enregistre. La remettre tout entière à la valeur du Studio effaçait ce
 * qu'il écrivait ; la garder telle quelle renvoyait l'ancienne fiche, et le téléphone noté par SINA était perdu. Ici, champ par champ : ce qu'il n'a pas
 * touché suit ce qui a changé ailleurs, ce qu'il a touché reste.
 */
type Objet = Record<string, unknown>;
export const meme = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
const objet = (x: unknown): x is Objet => !!x && typeof x === "object" && !Array.isArray(x);
const cleDe = (x: unknown) => (objet(x) ? ((x.key || x.id) as string | undefined) : undefined);

/** Une liste dont chaque ligne a sa clé (des prestations, des informations) : ligne par ligne, et une ligne ajoutée ailleurs s'ajoute à la fin. */
function lignes(avant: unknown[], saisie: unknown[], neuf: unknown[]): unknown[] {
  const a = new Map(avant.map((x) => [cleDe(x), x])), n = new Map(neuf.map((x) => [cleDe(x), x]));
  return [
    ...saisie.flatMap((x) => {
      const k = cleDe(x);
      if (!k || !a.has(k)) return [x];
      // Retirée ailleurs : elle part, sauf s'il l'a changée ; elle est alors comme une ligne neuve.
      if (!n.has(k)) return meme(x, a.get(k)) ? [] : [{ ...(x as Objet), key: undefined, id: undefined }];
      return [suivre(a.get(k), x, n.get(k))];
    }),
    ...neuf.filter((x) => !a.has(cleDe(x)) && !saisie.some((y) => cleDe(y) === cleDe(x))),
  ];
}
/** `avant` : ce que le Studio disait quand il a commencé ; `saisie` : ce qu'il a sous les yeux ; `neuf` : ce que le Studio dit maintenant. */
export function suivre<T>(avant: T, saisie: T, neuf: T): T {
  if (meme(saisie, avant)) return neuf;
  if (meme(neuf, avant)) return saisie;
  if (Array.isArray(avant) && Array.isArray(saisie) && Array.isArray(neuf)) return [...avant, ...neuf].every(cleDe) ? (lignes(avant, saisie, neuf) as T) : saisie;
  if (objet(avant) && objet(saisie) && objet(neuf)) return Object.fromEntries([...new Set([...Object.keys(neuf), ...Object.keys(saisie)])].map((k) => [k, suivre((avant as Objet)[k], (saisie as Objet)[k], (neuf as Objet)[k])])) as T;
  return saisie;
}

/** Une fiche ouverte : `vu`, la dernière lecture reçue ; `base`, ce que le Studio sait ; `saisie`, ce qu'il a sous les yeux. */
export type Saisie<T> = { qui: string; vu: T; base: T; saisie: T };
export const ouvrirSaisie = <T>(qui: string, serveur: T): Saisie<T> => ({ qui, vu: serveur, base: serveur, saisie: serveur });
/** Une nouvelle lecture : une autre fiche repart de la sienne ; la même suit, champ par champ ; identique, rien ne bouge. */
export function relireSaisie<T>(e: Saisie<T>, qui: string, serveur: T): Saisie<T> {
  if (e.qui !== qui) return ouvrirSaisie(qui, serveur);
  return meme(e.vu, serveur) ? e : { qui, vu: serveur, base: serveur, saisie: suivre(e.base, e.saisie, serveur) };
}
/** Ce qu'il avait écrit sans l'enregistrer, remis sur la fiche d'aujourd'hui : ce qui a changé ailleurs entre-temps est suivi. Plus rien à remettre : null. */
export function reprendreSaisie<T>(laissee: Pick<Saisie<T>, "base" | "saisie"> | null, qui: string, serveur: T): Saisie<T> | null {
  const e = laissee && relireSaisie({ qui, vu: laissee.base, base: laissee.base, saisie: laissee.saisie }, qui, serveur);
  return e && !meme(e.saisie, e.base) ? e : null;
}
/** `envoyee` : la fiche au moment où il l'a enregistrée. Gardée, elle devient ce que le Studio sait ; ce qu'il a écrit depuis reste à enregistrer. */
export function saisieGardee<T>(e: Saisie<T>, envoyee: Saisie<T>): Saisie<T> {
  if (e.qui !== envoyee.qui) return e;
  return e.vu === envoyee.vu ? { ...e, base: envoyee.saisie } : { ...e, saisie: suivre(envoyee.saisie, e.saisie, e.base) };
}
