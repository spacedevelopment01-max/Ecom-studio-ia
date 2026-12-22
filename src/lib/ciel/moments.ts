/**
 * Les grands moments de l'année dans le ciel, et l'heure du ciel. Tout est tiré de la date, par le Studio : aucun appel
 * à l'IA, aucun évènement inventé. Les dates sont celles de la France (heure de Paris).
 *
 * - décembre : le traîneau du Père Noël traverse la voie lactée (du 1er au 26), sans neige (retirée le 15 décembre 2026 à la
 *   demande du propriétaire) ;
 * - le 31 décembre au soir et la nuit du Nouvel An : le feu d'artifice d'étoiles ;
 * - la Saint-Valentin : deux étoiles dessinent un cœur ;
 * - le printemps : des fleurs de lumière ;
 * - la fête des mères et la fête des pères : une constellation en bouquet, en cravate ;
 * - le 12 août : la pluie d'étoiles filantes ;
 * - Halloween : la lune orange et les chauves-souris de poussière d'étoiles ;
 * - les soldes et le Black Friday : la comète « Soldes ».
 */
export type Moment = "noel" | "nouvelAn" | "saintValentin" | "printemps" | "feteDesMeres" | "feteDesPeres" | "perseides" | "halloween" | "soldes";

export const MOMENTS: Record<Moment, { fr: string; en: string }> = {
  noel: { fr: "Le traîneau du Père Noël traverse la voie lactée", en: "Santa's sleigh crosses the Milky Way" },
  nouvelAn: { fr: "Le feu d'artifice du Nouvel An", en: "New Year's fireworks" },
  saintValentin: { fr: "Deux étoiles dessinent un cœur", en: "Two stars draw a heart" },
  printemps: { fr: "Les fleurs de lumière du printemps", en: "Spring flowers of light" },
  feteDesMeres: { fr: "Un bouquet d'étoiles pour la fête des mères", en: "A bouquet of stars for Mother's Day" },
  feteDesPeres: { fr: "Une cravate d'étoiles pour la fête des pères", en: "A tie of stars for Father's Day" },
  perseides: { fr: "La pluie d'étoiles filantes du mois d'août", en: "The August shooting-star shower" },
  halloween: { fr: "La lune orange d'Halloween", en: "Halloween's orange moon" },
  soldes: { fr: "La comète des soldes", en: "The sales comet" },
};

/** Les chiffres de la date à Paris : année, mois (1 à 12), jour, heure, jour de la semaine (0 = dimanche). */
export function aParis(at: number): { an: number; mois: number; jour: number; heure: number; semaine: number } {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  const semaine = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { an: Number(p.year), mois: Number(p.month), jour: Number(p.day), heure: Number(p.hour), semaine };
}

/** Le jour de la semaine d'une date (0 = dimanche), calculé sans fuseau. */
const jourDeSemaine = (an: number, mois: number, jour: number) => new Date(Date.UTC(an, mois - 1, jour)).getUTCDay();
const nbJours = (an: number, mois: number) => new Date(Date.UTC(an, mois, 0)).getUTCDate();
/** Le n-ième jour `sem` d'un mois (n = -1 : le dernier). */
export function nieme(an: number, mois: number, sem: number, n: number): number {
  if (n > 0) { const premier = jourDeSemaine(an, mois, 1); return 1 + ((sem - premier + 7) % 7) + (n - 1) * 7; }
  const dernier = nbJours(an, mois), j = jourDeSemaine(an, mois, dernier);
  return dernier - ((j - sem + 7) % 7);
}
/** Le dimanche de Pâques (calendrier grégorien). */
export function paques(an: number): { mois: number; jour: number } {
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  return { mois, jour };
}
const numero = (an: number, mois: number, jour: number) => Date.UTC(an, mois - 1, jour) / 86_400_000;
/** La fête des mères en France : le dernier dimanche de mai, ou le premier de juin si c'est la Pentecôte. */
export function feteDesMeres(an: number): { mois: number; jour: number } {
  const p = paques(an), pentecote = numero(an, p.mois, p.jour) + 49, dernier = nieme(an, 5, 0, -1);
  return numero(an, 5, dernier) === pentecote ? { mois: 6, jour: nieme(an, 6, 0, 1) } : { mois: 5, jour: dernier };
}
/** La fête des pères en France : le troisième dimanche de juin. */
export const feteDesPeres = (an: number) => ({ mois: 6, jour: nieme(an, 6, 0, 3) });

/**
 * Les soldes en France métropolitaine, quatre semaines (arrêté du 27 mai 2019) : l'hiver, le deuxième mercredi de janvier,
 * avancé au premier quand il tombe après le 12 ; l'été, le dernier mercredi de juin, avancé d'une semaine quand il tombe
 * après le 28. En 2027 : du 6 janvier au 2 février (date officielle lue sur economie.gouv.fr le 22 décembre 2026).
 * Quelques départements et l'outre-mer ont leurs propres dates.
 */
export function soldes(an: number): { hiver: { mois: number; jour: number }; ete: { mois: number; jour: number } } {
  const h = nieme(an, 1, 3, 2), e = nieme(an, 6, 3, -1);
  return { hiver: { mois: 1, jour: h > 12 ? h - 7 : h }, ete: { mois: 6, jour: e > 28 ? e - 7 : e } };
}
/** Le vendredi noir : le lendemain du quatrième jeudi de novembre. */
export const vendrediNoir = (an: number) => ({ mois: 11, jour: nieme(an, 11, 4, 4) + 1 });

/** Les soldes d'hiver et d'été, et le vendredi noir jusqu'au lundi suivant. */
function enSoldes(an: number, mois: number, jour: number): boolean {
  const n = numero(an, mois, jour), s = soldes(an), v = vendrediNoir(an);
  const hiver = numero(an, s.hiver.mois, s.hiver.jour), ete = numero(an, s.ete.mois, s.ete.jour), bf = numero(an, v.mois, v.jour);
  return (n >= hiver && n < hiver + 28) || (n >= ete && n < ete + 28) || (n >= bf && n <= bf + 3);
}

/** Les grands moments du jour, du plus marquant au plus discret. Une semaine avant chaque fête, le ciel la prépare. */
export function momentsDuJour(at: number): Moment[] {
  const { an, mois, jour, heure } = aParis(at), n = numero(an, mois, jour), out: Moment[] = [];
  const avant = (m: { mois: number; jour: number }) => { const f = numero(an, m.mois, m.jour); return n >= f - 6 && n <= f; };
  if ((mois === 12 && jour === 31 && heure >= 18) || (mois === 1 && jour === 1 && heure < 6)) out.push("nouvelAn");
  if (mois === 12 && jour <= 26) out.push("noel");
  if (mois === 2 && jour >= 8 && jour <= 14) out.push("saintValentin");
  if (avant(feteDesMeres(an))) out.push("feteDesMeres");
  if (avant(feteDesPeres(an))) out.push("feteDesPeres");
  if (mois === 8 && jour >= 10 && jour <= 13) out.push("perseides");
  if (mois === 10 && jour >= 25) out.push("halloween");
  if ((mois === 3 && jour >= 20) || (mois === 4 && jour <= 30)) out.push("printemps");
  if (enSoldes(an, mois, jour)) out.push("soldes");
  return out;
}

/** L'heure du ciel : l'aube le matin, le jour, le crépuscule, la nuit le soir. */
export type Heure = "aube" | "jour" | "crepuscule" | "nuit";
/** Avec « ta journée est prête », l'aube dure toute la matinée : le ciel se lève avec la journée du client. */
export function heureDuCiel(at: number, journeePrete = false): Heure {
  const { heure } = aParis(at);
  if (heure >= 5 && heure < 8) return "aube";
  if (journeePrete && heure >= 8 && heure < 11) return "aube";
  if (heure >= 8 && heure < 18) return "jour";
  if (heure >= 18 && heure < 21) return "crepuscule";
  return "nuit";
}
