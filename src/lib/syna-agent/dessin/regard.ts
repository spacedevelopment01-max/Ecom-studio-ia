/**
 * SINA REGARDE CE QU'ELLE A FAIT AVANT DE LE MONTRER : chaque photo créée, seule ; puis toutes ensemble sur une planche ; puis chaque page
 * du site, telle que ses visiteurs la verront, à côté des dessins que le client a validés. Celui qui regarde n'est jamais celui qui a fait. Ce fichier : les
 * planches et les montages (sans IA), et les consignes données à celui qui regarde.
 */
import sharp, { type OverlayOptions } from "sharp";
import { z } from "zod";
import type { PageAffichee } from "../custom-theme/shots";
import { NOTE_DU_PROPRIETAIRE } from "../note-du-proprietaire";

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const etiquette = (texte: string, o: { taille: number; fond: string; encre?: string }) => { const w = Math.round(texte.length * o.taille * 0.62 + o.taille * 1.2), h = Math.round(o.taille * 1.7); return { w, h, svg: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${Math.round(h / 4)}" fill="${o.fond}"/><text x="${w / 2}" y="${h * 0.7}" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${o.taille}" fill="${o.encre ?? "#fff"}" text-anchor="middle">${esc(texte)}</text></svg>`) }; };

/** Une planche de photos numérotées : chacune entière dans sa case, son nom dessus. */
export async function plancheDePhotos(photos: readonly { cle: string; data: Buffer }[], o: { cote?: number; colonnes?: number } = {}): Promise<Buffer> {
  const cote = o.cote ?? 500, bord = 12, cols = o.colonnes ?? Math.min(3, Math.max(1, Math.ceil(Math.sqrt(photos.length)))), lignes = Math.max(1, Math.ceil(photos.length / cols)), pose: OverlayOptions[] = [];
  for (const [i, p] of photos.entries()) {
    const x = bord + (i % cols) * (cote + bord), y = bord + Math.floor(i / cols) * (cote + bord), img = await sharp(p.data).rotate().resize(cote, cote, { fit: "inside", withoutEnlargement: false }).png().toBuffer({ resolveWithObject: true }), e = etiquette(p.cle, { taille: 24, fond: "#c8102e" });
    pose.push({ input: img.data, left: x + Math.round((cote - img.info.width) / 2), top: y + Math.round((cote - img.info.height) / 2) }, { input: e.svg, left: x + 6, top: y + 6 });
  }
  return sharp({ create: { width: bord + cols * (cote + bord), height: bord + lignes * (cote + bord), channels: 3, background: "#f1f1f1" } }).composite(pose).jpeg({ quality: 86 }).toBuffer();
}

/**
 * Une page entière en une image lisible : découpée en colonnes, de gauche à droite et de haut en bas, avec le numéro de chaque partie en
 * rouge à son début. L'ordinateur et le téléphone ont chacun leur image.
 */
export async function pageEnColonnes(v: PageAffichee, numero: (uid: string) => string | null, o: { largeur?: number; haut?: number } = {}): Promise<Buffer> {
  const tel = v.ecran === "téléphone", largeur = o.largeur ?? (tel ? 330 : 700), haut = o.haut ?? 1_500, meta = await sharp(v.image).metadata(), k = largeur / (meta.width ?? largeur);
  const petite = await sharp(v.image).resize({ width: largeur }).png().toBuffer({ resolveWithObject: true });
  const reperes = v.parties.flatMap((p) => { const n = numero(p.uid); if (!n) return []; const e = etiquette(n, { taille: tel ? 20 : 26, fond: "#c8102e" }); return [{ input: e.svg, left: 4, top: Math.min(Math.max(0, Math.round(p.haut * k) + 4), Math.max(0, petite.info.height - e.h)) }]; });
  const page = await sharp(petite.data).composite(reperes).png().toBuffer(), H = petite.info.height, cols = Math.min(tel ? 6 : 3, Math.max(1, Math.ceil(H / haut))), h = Math.ceil(H / cols), bord = 14;
  const pose: OverlayOptions[] = [];
  for (let i = 0; i < cols; i++) { const top = i * h, reste = Math.min(h, H - top); if (reste > 0) pose.push({ input: await sharp(page).extract({ left: 0, top, width: largeur, height: reste }).toBuffer(), left: bord + i * (largeur + bord), top: bord }); }
  return sharp({ create: { width: bord + cols * (largeur + bord), height: h + 2 * bord, channels: 3, background: "#777777" } }).composite(pose).jpeg({ quality: 82 }).toBuffer();
}

// ---------------------------------------------------------------- chaque photo, seule

/**
 * LA RELECTURE D'UNE PHOTO DU SITE : seule, en grand, par le modèle le plus fort au niveau élevé, qui n'en garde que ce qu'il note 8 sur 10
 * ou plus (règle du propriétaire, 21 et 22 novembre 2026 : « chaque image relue par le modèle le plus fort »). Le produit mis en scène y est
 * comparé à sa vraie photo, dans le même regard.
 */
export const RelecturePhotoSchema = z.object({ note: z.number().min(0).max(10), fidele: z.boolean(), grave: z.boolean(), defauts: z.array(z.string().max(300)).max(6), avis: z.string().max(400) });
export type RelecturePhoto = z.infer<typeof RelecturePhotoSchema>;
export const RELECTURE_PHOTO_SYSTEM = `Tu es la directrice artistique la plus exigeante d'une petite agence ; ce n'est pas toi qui as créé cette photo. On te montre UNE photo créée pour le site d'une marque (image 1), et ce qu'elle devait montrer. Regarde-la de près, coin par coin, puis note-la sur 10 à côté des plus belles campagnes de ce métier : à ${NOTE_DU_PROPRIETAIRE} ou plus elle est posée sur le site, en dessous elle est refaite. Ses visiteurs la verront en grand.
Ce qui la fait passer sous ${NOTE_DU_PROPRIETAIRE} :
- une personne, un visage, une main ou une silhouette, même de dos, floue ou en reflet ;
- un texte, une lettre, un chiffre, un logo ou une étiquette lisible ;
- un objet déformé, fondu, impossible, cassé ou en double sans raison ; un outil, un geste ou un montage que quelqu'un du métier trouverait faux ;
- un produit de la marque alors qu'elle ne devait en montrer aucun ;
- le sujet coupé sans que ce soit voulu, ou autre chose que ce qui était demandé ;
- une lumière plate, un décor de catalogue, une image sans vie ni profondeur ;
- quand un texte se pose dessus : aucune zone calme pour lui.
Une photo sobre, juste et belle mérite ${NOTE_DU_PROPRIETAIRE} : ne cherche pas un défaut pour en trouver un.
Quand une seconde image est jointe, c'est celle du produit que la photo met en scène : est-ce bien le MÊME (forme, proportions, couleur, matière, chaque détail visible), en UN seul exemplaire, entier ? Un autre angle, une autre lumière ou un autre décor ne comptent pas.
Réponds en JSON : note ; fidele (false si le produit mis en scène n'est pas exactement le sien ; true quand aucune seconde image n'est jointe) ; grave (true si la photo ne doit surtout pas être posée telle quelle : une personne, un texte, un objet faux, un produit qui n'est pas le sien ; false si elle est seulement moins réussie) ; defauts (chacun en une phrase, avec ce qu'il faut corriger ; liste vide à ${NOTE_DU_PROPRIETAIRE} ou plus) ; avis (une phrase).`;
export const demandeDeRelecturePhoto = (o: { page: string; partie: string; disposition: string; voulue: string; texteDessus: boolean; produit: { titre: string; essai?: boolean } | null }): string => [
  `Page « ${o.page} », partie « ${o.partie} » : ${o.disposition}.`,
  `CE QUE LA PHOTO DEVAIT MONTRER : ${o.voulue}`,
  o.texteDessus ? "Le texte de cette partie se pose SUR la photo." : "Aucun texte ne se pose dessus.",
  o.produit ? `Image 2 : ${o.produit.essai ? "l'image de référence" : "la VRAIE photo"} du produit « ${o.produit.titre} », que la photo met en scène.` : "Elle ne devait montrer aucun produit de la marque.",
].join("\n");
/** Posée sur le site telle quelle : rien de grave, le vrai produit, et la note du propriétaire. */
export const photoGardee = (v: RelecturePhoto): boolean => !v.grave && v.fidele && v.note >= NOTE_DU_PROPRIETAIRE;
/** Ce qui ne va pas, en une phrase : pour la refaire, et pour le dire. */
export const defautsDeLaPhoto = (v: RelecturePhoto): string => (v.defauts.filter((x) => x.trim()).join(" ") || (v.fidele ? v.avis : "") || "Le produit n'est pas le sien.").replace(/\s+/g, " ").trim().slice(0, 500);

// ---------------------------------------------------------------- toutes les photos ensemble

export const PlancheSchema = z.object({ refus: z.array(z.object({ photo: z.string().max(8), defaut: z.string().max(300) })).max(20), avis: z.string().max(400) });
export type VerdictPlanche = z.infer<typeof PlancheSchema>;
export const PLANCHE_SYSTEM = `Tu es la directrice artistique la plus exigeante d'une petite agence ; ce n'est pas toi qui as créé ces photos. On te montre ENSEMBLE des photos créées pour un même site, chacune avec son numéro. Chacune a déjà été relue seule, et elle est bonne. Tu cherches seulement ce qu'une photo seule ne dit pas :
- deux photos presque pareilles (le même décor ET le même cadrage, ou la même scène refaite) : refuse la moins belle des deux ;
- une photo qui jure avec les autres au point qu'on la croirait d'un autre site (une autre saison, une lumière d'une autre nature, des couleurs qui n'ont rien à voir).
Un même lieu vu autrement, de près puis de loin, n'est pas un défaut : c'est ce qui fait une série. Pour chaque refus : photo (son numéro, « P4 »), defaut (ce qu'il faut changer, en une phrase). Aucun refus : liste vide. Réponds en JSON : refus, avis (une phrase).`;
export const demandeDeLaPlanche = (l: readonly { cle: string; voulue: string }[]): string => `CE QUE CHAQUE PHOTO DEVAIT MONTRER :\n${l.map((x) => `- ${x.cle} : ${x.voulue}`).join("\n")}`;

// ---------------------------------------------------------------- chaque page, telle qu'on la verra

export const RegardSchema = z.object({
  note: z.number().min(0).max(10),
  defauts: z.array(z.object({ partie: z.number().int().min(0).max(12), ecran: z.enum(["ordinateur", "telephone", "les deux"]).catch("les deux"), quoi: z.string().max(300), corriger: z.string().max(300) })).max(12),
  avis: z.string().max(400),
});
export type Regard = z.infer<typeof RegardSchema>;
export const REGARD_SYSTEM = `Tu es le directeur de création qui signe un site avant que le client ne le voie ; ce n'est pas toi qui l'as écrit. On te montre les dessins que le client a VALIDÉS, puis la vraie page telle qu'elle s'affiche, sur ordinateur puis sur téléphone. La vraie page est découpée en colonnes qui se lisent de haut en bas, de gauche à droite ; les pastilles rouges donnent le numéro de chaque partie, elles n'y sont pas.
Tu juges avec l'œil d'un client difficile. Est-ce le site qu'on lui a promis ? Est-ce beau, clair, soigné, digne d'une campagne haut de gamme ? Tu relèves :
- ce qui s'éloigne du dessin et se voit : une disposition, une proportion, un fond, la place ou la taille d'une photo, la force d'un titre ;
- ce qui est raté : un texte illisible sur sa photo, un sujet coupé, une photo étirée ou trop recadrée, deux blocs qui se touchent, un alignement bancal, un vide ou un trou, un bouton coupé, un titre qui casse mal, une ligne avec un seul mot ;
- sur téléphone : ce qui est tassé, trop petit, trop long, côte à côte au lieu d'être empilé.
Un détail qu'un visiteur ne verrait pas ne compte pas. Les dessins ont des fautes de texte : le texte de la vraie page a raison. L'en-tête, le pied de page et la pièce qui fonctionne sont faits par le Studio : ne les juge pas. « Ta photo ici » et « À compléter » attendent le client : ce ne sont pas des défauts.
Les plus graves d'abord, dix au plus. Pour chacun : partie (le numéro rouge, ou 0 pour toute la page), ecran, quoi (ce qui ne va pas), corriger (ce qu'il faut faire, précisément). Réponds en JSON : note (sur 10), defauts, avis (une phrase).`;
export const demandeDuRegard = (o: { nom: string; idee: string; dessins: number; parties: readonly { n: number; nom: string; disposition: string; fond: string }[]; mesures: readonly string[]; /** Une partie ajoutée à une page déjà en place. */ partie?: boolean }): string => [
  `PAGE « ${o.nom} » : ${o.idee}`,
  ...(o.partie ? ["Cette page est déjà en place et le client l'aime. Une seule partie est NEUVE : celle qui porte la pastille rouge ; le dessin validé ne montre qu'elle. Tu juges cette partie et son accord avec ses deux voisines (le rythme, les fonds, l'espace) ; le reste de la page ne se juge pas."] : []),
  `IMAGES : 1${o.dessins > 1 ? ` à ${o.dessins}` : ""} = ${o.dessins > 1 ? "ses dessins validés, de haut en bas" : "son dessin validé"} ; ${o.dessins + 1} = la vraie page sur ordinateur ; ${o.dessins + 2} = la vraie page sur téléphone.`,
  `SES PARTIES :\n${o.parties.map((x) => `${x.n}. « ${x.nom} » : ${x.disposition} ; fond : ${x.fond}`).join("\n")}`,
  o.mesures.length ? `DÉJÀ MESURÉ PAR LE STUDIO (inutile de le redire) :\n${o.mesures.slice(0, 12).map((x) => `- ${x}`).join("\n")}` : "Le Studio n'a mesuré aucun défaut (rien ne sort de l'écran, rien de coupé).",
].join("\n");
