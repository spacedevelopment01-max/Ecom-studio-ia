/**
 * RECONNAÎTRE UN MOT, PAS UN MORCEAU DE MOT (23 décembre 2026). Un fauteuil « enveloppant » était classé au rayon sport (« vélo »), un guide qui
 * fait « découvrir » sa région devenait couvreur, un chapeau partait au rayon beauté (« peau »). Une seule règle pour toutes les listes.
 */
/** Minuscules, sans accents, apostrophes droites. */
export const motsNus = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’`]/g, "'");
/** La même liste, reconnue seulement au début d'un mot (accents compris). La fin se borne dans la liste, mot par mot. */
export const auDebut = (re: RegExp) => new RegExp(`(?<![\\p{L}\\d])(?:${re.source})`, `${re.flags.replace("u", "")}u`);
