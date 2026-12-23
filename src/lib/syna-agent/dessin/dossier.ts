/**
 * LE DOSSIER DU CLIENT, tel que le lisent les spécialistes de son site dessiné : sa fiche, ses mots, ses produits (avec ou sans vraie
 * photo), son identité. Sans IA.
 */
import { L } from "../../i18n-server";
import type { Project } from "../../projects";
import { listProducts } from "../../products/catalog";
import type { journeyOf } from "../journey";
import { brandBrief } from "../custom-theme/brand";
import { avecLesPolicesDeLaMarque } from "../polices-du-projet";
import { faitDe, faitsDuFil, nomsDonnes } from "../faits-a-montrer";
import { produitsDessinesALEssai, type Identite, type ProduitDuDessin } from "./methode";

/** Un texte sans accents ni majuscules, pour retrouver un nom de produit dans une phrase. */
export const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").toLowerCase().trim();
/** Le dossier donné au plan et aux juges : la fiche (stratégie choisie et ses limites comprises), les photos, ses mots. */
export function dossierDuDessin(p: Project, j: ReturnType<typeof journeyOf> | null, o: { consigne?: string | null; retouches?: string | null } = {}): string {
  // L'état RÉEL des photos des produits, lu dans le catalogue (essai réel du 19 novembre 2026 : une vieille note disait les
  // photos « pas encore importées » alors qu'elles l'étaient, et l'ouverture est restée vide).
  const etatPhotos = p.business === "services" ? "" : `PHOTOS DES PRODUITS, ÉTAT ACTUEL DU CATALOGUE (fait foi, avant toute note plus ancienne) : ${listProducts(p.id).map((x) => `« ${x.data.title} » : ${x.data.images.some((im) => im.assetId) ? "a sa vraie photo (peut être mis en scène)" : "SANS photo (n'apparaît dans aucune photo ; sa carte garde « Ta photo ici »)"}`).join(" ; ")}.`;
  return [brandBrief(p, j), etatPhotos, o.consigne ? `DEMANDE DU CLIENT (ses mots, prioritaire) : « ${o.consigne} »` : "", o.retouches ? `RETOUCHES DEMANDÉES PAR LE CLIENT APRÈS LES DESSINS (ses mots, prioritaires) : « ${o.retouches} »` : ""].filter(Boolean).join("\n");
}

/**
 * Les produits de la marque pour les dessins : le catalogue (photo réelle ou non), puis les noms donnés sur sa fiche qui n'y
 * sont pas encore ; chacun avec sa fiche (mesure, teintes, matière), mot pour mot. Sans IA.
 */
export function produitsDuDessin(p: Project, conversationId: string | null | undefined): ProduitDuDessin[] {
  if (p.business === "services") return [];
  const faits = (() => { try { return conversationId ? faitsDuFil(conversationId) : []; } catch { return []; } })();
  const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const out: ProduitDuDessin[] = listProducts(p.id).map((x) => ({ titre: x.data.title, photo: x.data.images.some((im) => im.assetId) }));
  for (const n of nomsDonnes(faits)) if (!out.some((x) => plat(x.titre) === plat(n))) out.push({ titre: n, photo: false });
  const valeur = (sujet: string, titre: string) => { const f = faitDe(faits, sujet, titre); return f?.etat === "donne" && f.valeur?.trim() ? f.valeur.trim() : null; };
  return out.filter((x) => x.titre.trim()).map((x) => ({ ...x, mesure: valeur("formats", x.titre), teintes: valeur("finitions", x.titre), matiere: valeur("matieres", x.titre) }));
}

/** Le nom lisible d'une police du Studio (« archivo_black_n4 » → « Archivo Black »). */
export const nomPolice = (id: string | null | undefined) => (id ?? "").replace(/_[ni]\d$/, "").split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** L'identité donnée aux dessins et au code (marque, couleurs, polices, menu, coordonnées). `menu` : les pages de SON site. */
export function identiteDe(p0: Project, menu?: readonly string[], demande: string | null = null): Identite {
  const p = avecLesPolicesDeLaMarque(p0);
  const b = p.brand, pal = b?.palette ?? {} as Record<string, string | undefined>;
  const sv = p.business === "services" ? p.services : null;
  return {
    boutique: p.business !== "services",
    marque: b?.name ?? p.name,
    couleurs: [pal.primary && `couleur principale ${pal.primary}`, pal.dark && `sombre ${pal.dark}`, pal.accent && `touches ${pal.accent}`, pal.light && `clair ${pal.light}`, pal.secondary && `secondaire ${pal.secondary}`].filter(Boolean).join(", "),
    polices: `Titres en ${nomPolice(b?.fonts?.heading) || "une linéale grasse"}, textes en ${nomPolice(b?.fonts?.body) || "une linéale simple"}`,
    menu: menu?.length ? [...menu] : [L("Accueil", "Home"), L("À propos", "About"), L("Contact", "Contact")],
    demande, telephone: sv?.phone?.trim() || null, horaires: sv?.hours?.trim() || null, zone: sv?.area?.trim() || null,
    liensPied: [L("Mentions légales", "Legal notice"), L("Confidentialité", "Privacy"), L("Contact", "Contact")],
  };
}

/** Les produits sans photo qui auront une image d'essai : au studio d'essai seulement (`produitsDessinesALEssai`), sinon aucun. */
export function produitsDEssai(produits: readonly ProduitDuDessin[], essai: boolean = produitsDessinesALEssai()): ProduitDuDessin[] {
  return essai ? produits.filter((x) => !x.photo && x.titre.trim()) : [];
}
