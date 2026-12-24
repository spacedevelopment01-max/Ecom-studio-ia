/**
 * CE QUI S'ÉCRIT SUR SES IMPRIMÉS AU DÉPART (23 décembre 2026, engagement 14) : seulement ce que sa fiche et sa marque disent déjà. Ce qui manque
 * reste vide, et la mise en page s'en passe. Un texte trop long pour sa place n'est jamais coupé au milieu : le plus court vrai le remplace.
 * Près du code, une phrase dit ce qu'on y trouve ; elle ne donne pas d'ordre à la personne qui la lit.
 */
import { carteprice, listCarte } from "../contenus/carte";
import { one } from "../db";
import { produitsLus } from "../faits-du-projet";
import { listProducts } from "../products/catalog";
import { C } from "../i18n-server";
import { contactModesOf } from "../project-types";
import type { Project } from "../projects";
import { adresseMontree, companyOf } from "../syna-agent/activity";
import type { EtatDuCode } from "./code";
import type { Mots, SupportId } from "./modeles";

const net = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const essai = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
/** Le premier qui tient en entier. */
const tient = (max: number, ...l: (string | null | undefined)[]): string => l.map(net).find((t) => t && t.length <= max) ?? "";

/** Des lignes entières, tant qu'elles tiennent ensemble. */
const lignesQuiTiennent = (max: number, ...l: (string | null | undefined)[]): string => l.map(net).filter(Boolean).reduce((t, x) => { const suite = t ? `${t}\n${x}` : x; return suite.length <= max ? suite : t; }, "");
/** Ce qu'il vend, avec son prix : ses produits, ses prestations, ou les plats de sa carte. Rien sans prix. */
export function lignesDePrix(p: Project, max = 8): { nom: string; prix: string }[] {
  const l = p.business !== "services" ? essai(() => produitsLus(p.id), []).map((x) => ({ nom: x.nom, prix: x.prix ?? "" }))
    : [...p.services.services.map((x) => ({ nom: x.name, prix: x.price ?? "" })), ...essai(() => listCarte(p.id).items.filter((x) => x.status === "published" && x.available).map((x) => ({ nom: x.name, prix: carteprice(x) })), [])];
  return l.map((x) => ({ nom: net(x.nom), prix: net(x.prix) })).filter((x) => x.nom && x.nom.length <= 60 && /\d|gratuit|offert|free/i.test(x.prix) && x.prix.length <= 20).slice(0, max);
}
/** Ce qu'il peut montrer avec son prix : la première chose qui a SA photo. Un prix à côté de la photo d'autre chose serait faux. */
export function produitAMontrer(p: Project, /** La photo qu'il a choisie : le nom et le prix sont ceux de CE produit, ou rien si le Studio ne sait pas ce qu'elle montre. */ choisie?: string | null): { nom: string; prix: string; photos: string[] } | null {
  const l = lignesDePrix(p, 200), photos = new Map<string, string[]>(p.business === "services"
    ? essai(() => listCarte(p.id).items.filter((x) => x.photo).map((x): [string, string[]] => [net(x.name), [x.photo!]]), [])
    : essai(() => listProducts(p.id).filter((x) => x.data.images.length).map((x): [string, string[]] => [net(x.data.title), x.data.images.map((i) => i.assetId)]), []));
  // Une photo recadrée ou détourée montre toujours le produit de sa photo d'origine.
  const lignee = new Set<string>();
  for (let id: string | null | undefined = choisie; id && !lignee.has(id) && lignee.size < 8; id = one<{ s: string | null }>("SELECT source_asset_id s FROM assets WHERE id=? AND project_id=?", id, p.id)?.s) lignee.add(id);
  const x = l.find((q) => (choisie ? photos.get(q.nom)?.some((i) => lignee.has(i)) : photos.has(q.nom)));
  return x ? { ...x, photos: photos.get(x.nom)! } : null;
}
/** Son métier, écrit de sa main dans l'onglet Activité ; vide tant qu'il ne l'a pas dit. */
export const metierEcrit = (p: Project): string => net(p.product?.category).replace(/\s*\([^)]*\)$/, "");
/** Ce qu'il fait, en clair : son métier, sinon les noms de ce qu'il vend, en entier. */
export function metierDit(p: Project, max: number): string {
  const metier = metierEcrit(p);
  if (metier && metier.length <= max) return metier;
  const noms = p.business === "services" ? p.services.services.map((x) => net(x.name)) : essai(() => produitsLus(p.id), []).map((x) => x.nom);
  let dit = "";
  for (const n of noms.filter(Boolean)) { const suite = dit ? `${dit} · ${n}` : n; if (suite.length > max) break; dit = suite; }
  return dit;
}
/** Ce qu'on trouve en scannant : jamais plus que ce que l'adresse ouvre vraiment. */
function pres(p: Project, code: EtatDuCode, o: { titre?: boolean } = {}): string {
  const x = code.cible, rdv = x?.sorte === "rendez-vous" || (x?.sorte === "site" && p.business === "services" && contactModesOf(p.services).includes("booking"));
  if (!x) return "";
  if (x.sorte === "site" && p.business === "services" && essai(() => listCarte(p.id).items.some((i) => i.status === "published"), false)) return o.titre ? C("Toute la carte est ici.", "The whole menu is here.") : C("Toute la carte est ici", "The whole menu is here");
  if (o.titre) return rdv ? C("Le prochain rendez-vous se prend ici.", "The next appointment is booked here.") : p.business === "services" ? C("Tout ce que nous faisons est ici.", "Everything we do is here.") : C("Toute la boutique est ici.", "The whole shop is here.");
  return rdv ? C("Votre rendez-vous se prend ici", "Your appointment is booked here") : p.business === "services" ? C("Notre site est ici", "Our website is here") : C("Toute la boutique est ici", "The whole shop is here");
}

/** Les mots de départ d'un support et de sa mise en page ; `code` dit si une adresse existe à montrer. */
export function motsDeDepart(p: Project, s: SupportId, modele: string, code: EtatDuCode, photo?: string | null): Mots {
  const c = companyOf(p.id), sv = p.services, services = p.business === "services", nom = net(p.brand?.name) || p.name, phrase = net(p.brand?.tagline), pret = code.pret;
  const telephone = net(c.phone) || (services ? net(sv.phone) : ""), email = net(c.email) || (services ? net(sv.email) : ""), adresse = net(adresseMontree(c, services ? sv.address : null).adresse);
  const [premier] = lignesDePrix(p, 1), montre = modele === "produit" ? produitAMontrer(p, photo) : null, question = code.cible?.assistante ? C(s === "etiquette" ? "Une question ?\nLa réponse est ici" : "Une question ? La réponse est ici", s === "etiquette" ? "A question?\nThe answer is here" : "A question? The answer is here") : pres(p, code);
  switch (s) {
    case "carte": return { personne: tient(40, c.directeur), fonction: metierDit(p, 60), telephone: tient(26, telephone), email: tient(60, email), adresse: tient(90, adresse), phrase: tient(70, phrase), appel: pret ? pres(p, code) : "" };
    // Un artisan colle son étiquette sur ce qu'il a installé : son métier et son numéro ; un commerçant, sur ce qu'il vend.
    case "etiquette": return services
      ? { produit: tient(46, metierDit(p, 46), nom), ligne: tient(60, [telephone, email].filter(Boolean).join(" · "), telephone), prix: "", phrase: tient(54, phrase, nom), appel: pret ? question : "" }
      : { produit: tient(46, premier?.nom, metierDit(p, 46)), ligne: "", prix: tient(16, premier?.prix), phrase: tient(54, phrase, nom), appel: pret ? question : "" };
    case "affiche": return { titre: tient(60, phrase, nom), phrase: [metierDit(p, 110), services ? tient(60, sv.area) : ""].filter(Boolean).join("\n"), date: "", infos: lignesQuiTiennent(150, telephone, adresse, pret ? code.lue : "", services ? tient(60, sv.hours) : ""), appel: pret ? pres(p, code) : "" };
    case "comptoir": return modele === "prix" ? { titre: C("Nos prix", "Our prices"), phrase: "", prix: "", appel: pret ? pres(p, code) : "" }
      : modele === "produit" ? { titre: tient(48, montre?.nom), phrase: tient(110, phrase), prix: tient(16, montre?.prix), appel: pret ? pres(p, code) : "" }
        : { titre: pret ? pres(p, code, { titre: true }) : tient(48, phrase, nom), phrase: pret ? tient(110, phrase) : metierDit(p, 110), prix: "", appel: pret ? question : "" };
    case "vehicule": return { metier: metierDit(p, 44), telephone: tient(26, telephone), phrase: tient(70, services ? sv.area : "", phrase), couleur: "clair" };
  }
}
