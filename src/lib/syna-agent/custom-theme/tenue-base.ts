/**
 * Outils communs aux sections « à tenue » du thème sur mesure (13 novembre 2026). Les sections sont rangées par
 * module (tenue.ts : le socle ; tenue-produit.ts, tenue-services.ts, tenue-recit.ts), chacun avec sa feuille
 * (public/sections/tenue.css, tenue-produit.css, tenue-services.css, tenue-recit.css). Règles d'écriture d'une section :
 * docs/sina-savoir/sections-a-tenue.md. Gratuit, sans IA.
 */
import type { LibSection, Trait } from "./library";
import type { SectionGroupId } from "./section-groups";
import type { OrdrePiece } from "./tenue-ordre";

export const TENUE_TAG = "tenue";

/**
 * La partie codée d'après un dessin (dessinees.ts) : son nom, ses mots et son style sont écrits dans la section elle-même ; la
 * bibliothèque n'en connaît que le genre. Jamais proposée dans une liste de pièces : elle naît d'un dessin validé par le client.
 */
export const PARTIE = "dz-partie";
export const PIECE_DESSINEE: LibSection = {
  id: PARTIE, title: "Partie dessinée pour la marque", kind: "Dessin · toutes les pages", role: "dessinée",
  does: "Une partie de page dessinée pour cette marque, validée par le client, puis codée d'après son dessin.", anim: "Aucune animation : la page reste calme.",
  family: "classique", style: null, tags: [TENUE_TAG, "dessinee"], demoFrame: false, html: `<section class="dz"></section>`,
};

export type Construction = { key: string; label: string };
export type TenueSection = LibSection & {
  /** Les façons de bâtir la section (attribut data-tn-c) ; vide : une seule. La première est celle par défaut. */
  constructions: Construction[];
  trait: Trait;
  /** Famille de sections dans la banque (sinon déduite du rôle). */
  group?: SectionGroupId;
  /** Photos impossibles à inventer (« ton équipe », « les photos de tes clients ») : jamais posée sans ses vraies photos. */
  authentic?: string;
  /** Section de cartes (familles, collections) : une seule section de cartes par page. */
  cards?: boolean;
  /** Réservée à un genre de produit ou à un métier, dit en clair au concepteur (« aliments pour animaux »). */
  only?: string;
  /** Pour un site de produits ou de services seulement (sinon les deux). */
  pour?: "produits" | "services";
  /** Les vraies données que la section lit (catalogue, prestations, avis du client…), dites au concepteur. */
  data?: string;
  /** Ce que la pièce apporte à l'ordre d'une page (tenue-ordre.ts) : sa disposition, ses traits, la preuve réelle qu'elle demande. */
  ordre?: OrdrePiece;
};

/**
 * Un texte de la bibliothèque qui dit ce qui s'écrit à cet endroit, et sa longueur (22 décembre 2026). Il vaut pour tous les métiers :
 * jamais les mots d'une marque d'exemple, que le rédacteur du site aurait sous les yeux et qui pèseraient sur ses phrases (règle du
 * propriétaire). Une consigne restée sur un site l'empêche de partir (`textesDExemple`, brand.ts).
 */
export const CONSIGNES = new Set<string>();
export const ici = (texte: string): string => { CONSIGNES.add(texte); return texte; };

/** Photo d'exemple de la bibliothèque (public/sections/photos), posée en fond. */
export const ph = (file: string) => `style="background-image:url(photos/${file})"`;

export const sec = (o: {
  id: string; title: string; kind: string; role: string; does: string; html: string; trait: Trait;
  constructions?: Construction[]; tags?: string[]; anim?: string;
  group?: SectionGroupId; authentic?: string; cards?: boolean; only?: string; pour?: "produits" | "services"; data?: string;
}): TenueSection => ({
  id: o.id, title: o.title, kind: o.kind, does: o.does, anim: o.anim ?? "Aucune animation : la page reste calme.", family: "classique", style: null, role: o.role,
  tags: [TENUE_TAG, ...(o.tags ?? ["shop"])], demoFrame: false, html: o.html, constructions: o.constructions ?? [], trait: o.trait,
  ...(o.group ? { group: o.group } : {}), ...(o.authentic ? { authentic: o.authentic } : {}), ...(o.cards ? { cards: true } : {}),
  ...(o.only ? { only: o.only } : {}), ...(o.pour ? { pour: o.pour } : {}), ...(o.data ? { data: o.data } : {}),
});

/** Un volet qui s'ouvre (sans script) : question ou titre, puis sa réponse. */
export const VOLET = (q: string, a: string, open = false) => `<details${open ? " open" : ""}><summary>${q}</summary><p>${a}</p></details>`;
