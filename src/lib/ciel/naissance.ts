/**
 * Rejouer la naissance d'un projet en une trentaine de secondes : chaque étape finie s'allume à son tour, dans l'ordre
 * où elle a vraiment été finie, et à des écarts proportionnels au vrai temps passé (resserrés pour tenir dans le film).
 * Une étape pas encore finie ne s'allume pas. Rien n'est inventé : sans date, l'étape n'apparaît pas dans le film.
 */
export const DUREE_NAISSANCE = 30;
const DEBUT = 2, FIN = 26, ECART_MIN = 1.4;

/** Pour chaque étape (1 à 9), le moment (en secondes) où elle s'allume dans le film, ou null. */
export function filmDeLaNaissance(dates: (number | null)[], creeLe: number): (number | null)[] {
  const faites = dates.map((d, i) => ({ i, d })).filter((x): x is { i: number; d: number } => typeof x.d === "number" && x.d > 0).sort((a, b) => a.d - b.d || a.i - b.i);
  const out: (number | null)[] = dates.map(() => null);
  if (!faites.length) return out;
  const depart = Math.min(creeLe || faites[0].d, faites[0].d), etendue = Math.max(1, faites[faites.length - 1].d - depart);
  let precedent = -Infinity;
  for (const { i, d } of faites) {
    // La racine carrée resserre les longues attentes : un mois sans rien ne fige pas le film.
    let s = DEBUT + Math.sqrt((d - depart) / etendue) * (FIN - DEBUT);
    s = Math.max(s, precedent + ECART_MIN);
    out[i] = Math.round(s * 10) / 10;
    precedent = s;
  }
  // Trop d'étapes serrées à la fin : tout est ramené dans le film.
  const dernier = Math.max(...out.filter((x): x is number => x !== null));
  if (dernier > FIN) for (let k = 0; k < out.length; k++) if (out[k] !== null) out[k] = Math.round((DEBUT + ((out[k]! - DEBUT) * (FIN - DEBUT)) / (dernier - DEBUT)) * 10) / 10;
  return out;
}
