/**
 * L'ADRESSE QUE TOUT LE MONDE PEUT VOIR (une seule règle, 24 décembre 2026) : le lieu où il reçoit, sinon l'adresse de son entreprise. « Seulement dans les
 * mentions légales » cache CETTE adresse ; un autre endroit écrit dans son activité (un salon, un atelier) se montre partout. Son site le cachait aussi, alors
 * que ses publications le donnaient.
 */
const motsDe = (x?: string | null): string[] => (x ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** « 12 rue des Lilas, 69003 Lyon » et « 12 rue des lilas, Lyon » : le même endroit. Une ville seule n'est pas une adresse. */
export function memeEndroit(a?: string | null, b?: string | null): boolean {
  const [court, long] = [motsDe(a), motsDe(b)].sort((x, y) => x.length - y.length);
  return court.length > 2 && court.every((m) => long.includes(m));
}

/** `discrete` : il n'y a rien à montrer, et c'est son choix. */
export function adresseMontree(company: { address?: string | null; addressDiscreet?: boolean }, lieu?: string | null): { adresse: string | null; discrete: boolean } {
  const ici = (lieu ?? "").trim(), sienne = (company.address ?? "").trim();
  if (company.addressDiscreet !== true) return { adresse: ici || sienne || null, discrete: false };
  const autre = ici && sienne && !memeEndroit(ici, sienne) ? ici : null;
  return { adresse: autre, discrete: !autre };
}

/**
 * Ce que fait la case « Adresse » de son activité quand il ne veut son adresse que dans ses mentions légales : `ecrite`, ce qu'il a sous les yeux ; `gardee`, ce qui
 * est enregistré. Rien de réservé : null. La réécrire ici la montre de nouveau : il faut le lui dire avant.
 */
export function ceQueFaitLAdresse(company: { address?: string | null; addressDiscreet?: boolean }, ecrite: string, gardee: string): "vide" | "ailleurs" | "reservee" | "remontree" | null {
  if (company.addressDiscreet !== true) return null;
  return !ecrite.trim() ? "vide" : !memeEndroit(ecrite, company.address) ? "ailleurs" : gardee.trim() ? "reservee" : "remontree";
}
