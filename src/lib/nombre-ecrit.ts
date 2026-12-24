/**
 * UN NOMBRE COMME IL S'ÉCRIT (24 décembre 2026) : « 74,90 », « ,5 », ou un prix copié ailleurs, « 1 234,50 € ». La virgule compte autant que le point ;
 * les espaces et le signe euro ne font plus refuser ce qu'il colle.
 */
/** Ce qui se montre dans la case pendant qu'il écrit, ou null si ce n'est pas un nombre avec au plus `dec` chiffres après la virgule. */
export function nombreEcrit(brut: string, dec: number): string | null {
  const s = brut.replace(/euros?|eur|[\s\u00a0\u202f'’€%]/gi, ""), dernier = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  // Deux séparateurs différents : le dernier est la virgule, les autres rangent les milliers (« 1.234,50 »).
  const net = s.includes(",") && s.includes(".") ? s.slice(0, dernier).replace(/[.,]/g, "") + s.slice(dernier) : s;
  return new RegExp(dec ? `^\\d*([.,]\\d{0,${dec}})?$` : "^\\d*$").test(net) ? net : null;
}
/** Sa valeur ; une case vide ou une virgule seule valent zéro. */
export const valeurEcrite = (s: string): number => (/\d/.test(s) ? Number(s.replace(",", ".")) : 0);
/** Un prix écrit : « 45,50 », « 45,50 € ». null : la case est vide, ou ce n'est pas un nombre. */
export const prixEcrit = (s: string): number | null => { const n = nombreEcrit(s, 2); return n && /\d/.test(n) ? valeurEcrite(n) : null; };
/** Une durée écrite, en minutes : « 50 », « 50 min », « 1 h 30 », « 1,5 h ». */
export function minutesEcrites(s: string): number | null {
  const x = s.toLowerCase().replace(/[\s\u00a0\u202f]/g, ""), h = /^(\d{1,2})h(?:eures?)?(\d{1,2})?(?:min|mn)?\.?$/.exec(x), v = /^(\d{1,2}[.,]\d{1,2})h(?:eures?)?$/.exec(x), m = /^(\d{1,3})(?:min|mn|minutes?)?\.?$/.exec(x);
  return h ? Number(h[1]) * 60 + Number(h[2] ?? 0) : v ? Math.round(Number(v[1].replace(",", ".")) * 60) : m ? Number(m[1]) : null;
}
