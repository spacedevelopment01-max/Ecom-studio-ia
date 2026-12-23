/**
 * ESSAI_JOUR=2027-01-24 : le Studio d'essai vit ce jour-là (même heure qu'en vrai). Les campagnes de saison, les décors du ciel et le
 * calendrier se regardent ainsi à n'importe quelle date de l'année, sans rien changer au code du Studio.
 */
const jour = process.env.ESSAI_JOUR;
if (/^\d{4}-\d{2}-\d{2}$/.test(jour ?? "")) {
  const Vraie = Date, ecart = Vraie.parse(`${jour}T00:00:00Z`) - Vraie.parse(`${new Vraie().toISOString().slice(0, 10)}T00:00:00Z`);
  globalThis.Date = class Date extends Vraie {
    constructor(...a) { if (a.length) super(...a); else super(Vraie.now() + ecart); }
    static now() { return Vraie.now() + ecart; }
  };
  // Next recopie les propriétés propres de Date : celles qui sont héritées se perdraient.
  Object.assign(globalThis.Date, { parse: Vraie.parse, UTC: Vraie.UTC });
}
