/**
 * Un site dessiné puis codé, tel que le rend le modèle de code : trois pages d'une marque inventée (de la vaisselle), écrites à la
 * main pour les essais. Aucun rapport avec un client. Il sert à prouver que ce qu'écrit le modèle devient un vrai site.
 */
export const FEUILLE = `
:root{--marge:clamp(20px,5vw,72px);--espace:clamp(64px,10vw,140px)}
.partie{padding:var(--espace) var(--marge)}
.cadre{max-width:1240px;margin:0 auto}
.titre{font-size:clamp(34px,5.2vw,72px);line-height:1.02;letter-spacing:-.02em}
.sous-titre{font-size:clamp(24px,2.6vw,36px)}
.chapo{font-size:clamp(17px,1.4vw,20px);max-width:46ch;color:var(--tn-sourd)}
.bouton{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:14px 30px;background:var(--tn-encre);color:var(--tn-fond);font-weight:600}
.bouton:hover{background:color-mix(in srgb,var(--tn-encre) 86%,var(--tn-fond))}
.bouton-clair{background:var(--tn-fond);color:var(--tn-encre)}
@media (max-width:600px){.bouton{width:100%}}`;

export const OUVERTURE = { nom: "L'ouverture", html: `<section class="ouverture"><img data-photo="P1" alt="Une table dressée le soir, assiettes en grès et lumière rasante"><div class="voile"><h1 class="titre">La table du dimanche,<br>tous les jours.</h1><p>Des assiettes en grès tournées à la main, faites pour servir.</p><a class="bouton bouton-clair" data-go="shop">Voir la vaisselle</a></div></section>`,
  css: `.ouverture{min-height:min(88svh,860px);display:grid;align-items:end;color:#fff}
.ouverture>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.voile{position:relative;display:grid;gap:22px;justify-items:start;padding:0 var(--marge) clamp(36px,6vw,84px)}
.ouverture::after{content:"";position:absolute;inset:30% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.62));z-index:0}
.voile{z-index:1}` };

export const PIECES = { nom: "Les pièces du moment", html: `<section class="pieces partie"><div class="cadre"><div class="tete"><h2 class="titre">Les pièces du moment</h2><p class="chapo">Chaque pièce passe entre deux mains : celles qui la tournent, puis les tiennes.</p></div><div class="grille" data-liste="produits" data-max="4"><a data-modele class="carte"><span class="vue"><img data-champ="photo" alt=""></span><b data-champ="nom"></b><span data-champ="prix" class="prix"></span></a></div><a class="bouton" data-go="shop">Toute la vaisselle</a></div></section>`,
  css: `.tete{display:grid;gap:18px;margin-bottom:clamp(28px,4vw,56px)}
.grille{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(14px,2vw,28px);margin-bottom:clamp(28px,4vw,56px)}
.carte{display:grid;gap:6px;align-content:start}
.vue{display:block;aspect-ratio:4/5;overflow:hidden;background:var(--tn-doux);margin-bottom:8px}
.vue img{width:100%;height:100%;object-fit:cover;transition:transform .6s}
.carte:hover img{transform:scale(1.03)}
.prix{color:var(--tn-sourd)}
@media (max-width:900px){.grille{grid-template-columns:repeat(2,1fr)}}` };

export const ATELIER = { nom: "L'atelier", html: `<section class="atelier partie"><div class="cadre deux"><img data-photo="P2" alt="De la terre encore humide sur le tour"><div class="mots"><h2 class="titre">La terre, l'eau, vingt minutes.</h2><p>Le grès arrive en pains de dix kilos. Il est battu, centré, monté, puis il sèche trois jours avant sa première cuisson.</p><p>Le bord garde la trace des doigts. C'est voulu.</p><a class="lien" data-go="about">Entrer dans l'atelier</a></div></div></section>`,
  css: `.atelier{background:var(--tn-doux)}
.deux{display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(28px,6vw,96px);align-items:center}
.deux img{width:100%;aspect-ratio:4/5;object-fit:cover}
.mots{display:grid;gap:20px}
.lien{font-weight:600;border-bottom:1px solid currentColor;justify-self:start;padding-bottom:4px}
@media (max-width:820px){.deux{grid-template-columns:1fr}.deux img{aspect-ratio:1/1}}` };

export const QUESTIONS = { nom: "Avant de commander", html: `<section class="questions partie"><div class="cadre etroit"><h2 class="titre">Avant de commander</h2><details><summary>Ça passe au lave-vaisselle ?</summary><p>Oui, toutes les pièces.</p></details><details><summary>Quand vais-je recevoir ma commande ?</summary><p data-info="livraison"></p></details><details><summary>Et si une pièce arrive cassée ?</summary><p>Une photo suffit : elle est remplacée.</p></details></div></section>`,
  css: `.etroit{max-width:820px}
.titre{margin-bottom:28px}
details{border-top:1px solid color-mix(in srgb,var(--tn-encre) 20%,transparent)}
details:last-child{border-bottom:1px solid color-mix(in srgb,var(--tn-encre) 20%,transparent)}
summary{padding:22px 0;font-family:var(--f-title);font-size:clamp(19px,1.8vw,24px)}
details p{padding:0 0 24px;max-width:60ch}` };

export const FINALE = { nom: "Mettre la table", html: `<section class="finale"><img data-photo="P3" alt="Des bols empilés près d'une fenêtre"><div class="dessus"><h2 class="titre">Ce soir, on met la table ?</h2><a class="bouton bouton-clair" data-go="shop">Choisir mes assiettes</a></div></section>`,
  css: `.finale{min-height:62svh;display:grid;place-items:center;text-align:center;color:#fff}
.finale img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.62)}
.dessus{position:relative;display:grid;gap:26px;justify-items:center;padding:80px var(--marge)}` };

export const ECRIRE = { nom: "Écrire à l'atelier", html: `<section class="ecrire partie"><div class="cadre deux"><div class="mots"><h1 class="titre">Écrire à l'atelier</h1><p class="chapo">Une question sur une pièce, une envie de service entier : la réponse vient de l'atelier.</p><p><a data-info="telephone"></a></p><p><a data-info="email"></a></p></div><form data-formulaire="contact"><label>Ton nom<input name="nom" autocomplete="name" required></label><label>Ton e-mail<input type="email" name="email" autocomplete="email" required></label><label>Ton message<textarea name="message" required></textarea></label><button type="submit" class="bouton">Envoyer</button></form></div></section>`,
  css: `.deux{display:grid;grid-template-columns:1fr 1fr;gap:clamp(32px,6vw,96px)}
.mots{display:grid;gap:18px;align-content:start}
form{display:grid;gap:18px}
label{display:grid;gap:8px;font-weight:600}
@media (max-width:820px){.deux{grid-template-columns:1fr}}` };

import type { CtPage, CustomTheme } from "@/lib/syna-agent/custom-theme/theme";
type Ecrite = { nom: string; html: string; css: string };
/** Le site monté comme le fait le Studio : chaque partie rangée, son style sous son repère, l'en-tête et le pied du Studio. */
export async function siteDessineExemple(photos: string[], o: { services?: boolean } = {}): Promise<CustomTheme> {
  const D = await import("@/lib/syna-agent/custom-theme/dessinees"), T = await import("@/lib/syna-agent/custom-theme/theme");
  const cles = ["home", "shop", "product", "about", "contact", "aide", "cart", "legal", "404"], src = Object.fromEntries(photos.map((id, i) => [String(i + 1), { src: `/api/files/${id}`, width: 1536, height: 1024 }]));
  const partie = (p: Ecrite, premiere: boolean) => { const uid = T.newUid(), r = D.rangerPartie(p.html, { pages: cles, photos: src, premiere, h1: premiere, nom: p.nom }); if (r.defauts.length) throw new Error(`${p.nom} : ${r.defauts.join(" ; ")}`); return D.partieDuSite(uid, p.nom, r.html, D.rangerFeuille(p.css, D.repereDe(uid)).css); };
  const page = (key: string, label: string, l: Ecrite[]): CtPage => ({ key, label, sections: l.map((p, i) => partie(p, i === 0)) });
  let t: CustomTheme = { version: 1, methode: "dessin", dessin: { feuille: D.rangerFeuille(FEUILLE, ".dz").css, pages: {}, tache: "essai" }, family: "classique", style: "dessin", header: null, footer: null, search: null, rev: 0, at: Date.now(),
    pages: [page("home", "Accueil", [OUVERTURE, ...(o.services ? [] : [PIECES]), ATELIER, QUESTIONS, FINALE]), page("contact", "Contact", [ECRIRE])] };
  t = T.applyStructure(t, [
    { op: "page", key: "shop", label: "Boutique" }, { op: "add", page: "shop", section: "tn-catalogue" },
    { op: "page", key: "product", label: "Fiche produit" }, { op: "add", page: "product", section: "tn-achat" },
    { op: "page", key: "cart", label: "Panier" }, { op: "add", page: "cart", section: "tn-panier" },
    { op: "shell", slot: "header", section: "tn-entete-liens", construction: "classique" }, { op: "shell", slot: "footer", section: "tn-pied-complet", construction: "centre-minimal" },
    { op: "menu", menu: [{ label: "Boutique", to: "shop" }, { label: "Contact", to: "contact" }] },
  ]);
  return t;
}
