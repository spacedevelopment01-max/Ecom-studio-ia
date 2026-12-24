/**
 * LES TEXTES OBLIGATOIRES D'UN SITE, écrits par le code avec la fiche de l'entreprise (22 décembre 2026, étude des règles,
 * `docs/studio/recherches-2026-12-22/regles.md`, écarts 4, 5, 10, 23, 26, 27). Un seul endroit pour les deux sortes de sites
 * (site monté par SINA, thèmes du Studio) : une coordonnée changée dans la fiche change partout. Ce qui manque s'écrit
 * « [À compléter : …] » et bloque la mise en ligne ; rien n'est inventé. Un texte rédigé par le client garde ses mots : le code
 * n'y ajoute que ce que la loi impose et qui n'y est pas déjà.
 */
import type { ThemeSpec } from "../theme/spec";

export type FicheLegale = {
  legalName?: string | null; email?: string | null; phone?: string | null; address?: string | null; siret?: string | null; forme?: string | null; capital?: string | null; registre?: string | null;
  tva?: string | null; directeur?: string | null; mediateur?: string | null; hebergeur?: string | null; shipping?: string | null; returns?: string | null; identifiantUnique?: string | null;
};
export type ContexteLegal = FicheLegale & { services: boolean; /** Page de rétractation en ligne, quand un achat ou un contrat se conclut sur le site. */ retractation?: string | null; alcool?: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const v = (s?: string | null) => (s ?? "").trim().replace(/\s*\.$/, "");
const ou = (s: string | null | undefined, quoi: string) => (v(s) ? esc(v(s)) : `[À compléter : ${quoi}]`);
/** Une société a un capital à écrire ; un entrepreneur individuel est son propre directeur de la publication. */
const individuel = (forme: string) => /individuel|\bei\b|micro|auto-?entrepreneur/i.test(forme);
/** « SARL au capital de 5 000 €, RCS de Lyon », sur une seule ligne dans Gestion : le capital y est déjà, il ne manque pas. */
const aCapital = (forme: string) => /\b(sarl|eurl|sas|sasu|sa|snc|sca|scs|selarl|selas)\b/i.test(forme.replace(/\./g, "")) && !/capital/i.test(forme);
/** La seule mention que le client ne peut pas donner : l'hébergeur de son site, c'est le Studio (Administration › Votre entreprise). */
export const HEBERGEUR_DU_STUDIO = "hébergeur du site, le Studio s'en charge";
export const sirenDe = (siret?: string | null) => { const n = v(siret).replace(/\D/g, ""); return n.length >= 9 ? n.slice(0, 9).replace(/(\d{3})(?=\d)/g, "$1 ") : ""; };

export function mentionsLegales(c: ContexteLegal): string[] {
  const forme = v(c.forme), ei = individuel(forme), siren = sirenDe(c.siret);
  const qui = !forme ? `${ou(c.legalName, "nom de l'entreprise")}, [À compléter : forme de l'entreprise]` : ei ? `${ou(c.legalName, "nom et prénom")}, entrepreneur individuel (EI)`
    : `${ou(c.legalName, "nom de l'entreprise")}, ${esc(forme)}${aCapital(forme) ? `, au capital de ${ou(c.capital, "capital de la société")}` : ""}`;
  return [
    `Ce site est édité par ${qui}, ${ou(c.address, "adresse de l'entreprise")}.`,
    `Courriel : ${ou(c.email, "courriel de l'entreprise")}. Téléphone : ${ou(c.phone, "téléphone de l'entreprise")}.`,
    `Immatriculation : ${v(c.registre) ? `${esc(v(c.registre))}, ` : ""}SIREN ${siren || "[À compléter : numéro SIRET]"}.${v(c.tva) ? ` N° de TVA : ${esc(v(c.tva))}.` : ""}`,
    `Directeur de la publication : ${v(c.directeur) ? esc(v(c.directeur)) : ei ? ou(c.legalName, "nom et prénom") : "[À compléter : directeur de la publication]"}.`,
    `Hébergeur : ${ou(c.hebergeur, c.services ? HEBERGEUR_DU_STUDIO : "hébergeur du site, son adresse et son téléphone")}.`,
    `Médiateur de la consommation : ${ou(c.mediateur, "médiateur de la consommation, son adresse et son site")}.`,
    ...(v(c.identifiantUnique) ? [`Identifiant unique : ${esc(v(c.identifiantUnique))}.`] : []),
  ];
}

/** Écart 10 : les garanties que la loi donne à tout acheteur, avec le lien vers la page officielle européenne. */
export const GARANTIES_LEGALES = "Garantie légale de conformité : 2 ans à compter de la délivrance du bien (articles L. 217-1 et suivants du code de la consommation). Garantie des vices cachés : 2 ans à compter de la découverte du défaut (articles 1641 et suivants du code civil).";
export const LIEN_GARANTIES = `<a href="https://europa.eu/youreurope/garanties" target="_blank" rel="noopener">Vos garanties légales</a>`;
export const ALCOOL = "La vente d'alcool aux mineurs de moins de 18 ans est interdite.";
const renoncer = (c: ContexteLegal) => (c.retractation ? `Pour renoncer à votre achat : <a href="${esc(c.retractation)}" rel="nofollow">Renoncer au contrat ici</a>, en bas de chaque page.` : "");
/** Le formulaire type de rétractation (annexe à l'article R. 221-1 du code de la consommation). */
export function formulaireType(c: ContexteLegal): string {
  return `Formulaire type de rétractation (à renvoyer seulement si vous souhaitez renoncer à votre achat). À l'attention de ${ou(c.legalName, "nom de l'entreprise")}, ${ou(c.address, "adresse de l'entreprise")}, ${ou(c.email, "courriel de l'entreprise")} : je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ou la prestation de services ci-dessous. Commandé le / reçu le : … Nom : … Adresse : … Signature (seulement si le formulaire est envoyé sur papier) : … Date : …`;
}

export function conditionsDeVente(c: ContexteLegal): string[] {
  const qui = ou(c.legalName, "nom de l'entreprise");
  return c.services ? [
    `Ces conditions s'appliquent aux prestations proposées par ${qui}.`,
    "Chaque prestation est décrite, avec son prix toutes taxes comprises ou un devis, avant votre accord. Rien ne commence sans cet accord.",
    `Une question ou une réclamation : ${ou(c.email, "courriel de l'entreprise")}, ${ou(c.phone, "téléphone de l'entreprise")}.`,
    `En cas de désaccord, vous pouvez saisir gratuitement le médiateur de la consommation : ${ou(c.mediateur, "médiateur de la consommation, son adresse et son site")}.`,
  ] : [
    `Ces conditions s'appliquent à toutes les commandes passées sur ce site auprès de ${qui}.`,
    "Les prix sont en euros, toutes taxes comprises. Les frais de livraison sont indiqués avant le paiement. La commande est confirmée par courriel une fois le paiement accepté.",
    `Livraison : ${ou(c.shipping, "livraison, délais et prix")}.`,
    `Une question ou une réclamation : ${ou(c.email, "courriel de l'entreprise")}, ${ou(c.phone, "téléphone de l'entreprise")}.`,
    `En cas de désaccord, vous pouvez saisir gratuitement le médiateur de la consommation : ${ou(c.mediateur, "médiateur de la consommation, son adresse et son site")}.`,
  ];
}
const complementsDeVente = (c: ContexteLegal, deja: string): string[] => [
  ...(!c.services && !/L\.\s*217-/.test(deja) ? [`${GARANTIES_LEGALES} ${LIEN_GARANTIES}.`] : []),
  ...(c.retractation && !/Renoncer au contrat ici/i.test(deja) ? [renoncer(c)] : []),
  ...(c.alcool && !/alcool aux mineurs/i.test(deja) ? [ALCOOL] : []),
  ...(v(c.identifiantUnique) && !deja.includes(esc(v(c.identifiantUnique))) ? [`Identifiant unique : ${esc(v(c.identifiantUnique))}.`] : []),
];
export const retours = (c: ContexteLegal): string[] => [`${ou(c.returns, "délai de retour et frais de renvoi")}.`, "La loi vous donne au moins 14 jours après la réception pour renoncer à un achat fait à distance, sans donner de raison, sauf pour les produits qu'elle exclut (sur mesure, très périssables, ou descellés et non repris pour des raisons d'hygiène). Le remboursement arrive au plus tard 14 jours après votre décision, une fois le produit renvoyé ou la preuve de son envoi donnée."];
const complementsDeRetour = (c: ContexteLegal, deja: string): string[] => (c.services && !c.retractation ? [] : [
  ...(c.retractation && !/Renoncer au contrat ici/i.test(deja) ? [renoncer(c)] : []),
  ...(!/formulaire type/i.test(deja) ? [formulaireType(c)] : []),
]);
/** Écart 23 : la phrase sous chaque formulaire qui recueille des coordonnées. */
export const phraseDuFormulaire = (c: Pick<FicheLegale, "legalName" | "email">, nom?: string | null) => `${v(c.legalName) || v(nom) ? esc(v(c.legalName) || v(nom)) : "L'entreprise"} utilise ces informations pour répondre à votre demande et les garde 12 mois. Pour les consulter, les corriger ou les effacer : ${ou(c.email, "courriel de l'entreprise")}.`;
export const confidentialite = (c: ContexteLegal): string[] => [
  `${ou(c.legalName, "nom de l'entreprise")} est responsable des informations que vous donnez sur ce site.`,
  `${c.services ? "Elles servent à répondre à vos demandes et à préparer votre prestation." : "Elles servent à répondre à vos demandes, à préparer vos commandes et à les livrer."} Les demandes envoyées par les formulaires sont gardées 12 mois. Elles ne sont pas vendues.`,
  `Vous pouvez demander à les consulter, les corriger ou les effacer : ${ou(c.email, "courriel de l'entreprise")}. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).`,
];
export const cookies = (): string[] => ["Les cookies nécessaires font fonctionner le site. Aucun cookie de mesure ou de publicité n'est déposé sans votre accord, et vous pouvez changer d'avis à tout moment."];

const TITRES: [RegExp, "mentions" | "vente" | "donnees" | "retours" | "cookies"][] = [[/mentions/i, "mentions"], [/confidentialit|données|privacy/i, "donnees"], [/retour|rembours|rétractation|refund/i, "retours"], [/cookie/i, "cookies"], [/conditions|cgv|cgu|terms/i, "vente"]];
const sorte = (titre: string) => TITRES.find(([r]) => r.test(titre))?.[1] ?? null;
/** Le titre d'un volet légal se lit au premier regard : celui-ci revient quand le rédacteur en a mis un autre (le volet se reconnaît à ce qu'il attend). */
const TITRE_CLAIR = { mentions: "Mentions légales", vente: "Conditions générales de vente", donnees: "Confidentialité", retours: "Retours et remboursements", cookies: "Cookies" } as const;
const attendu = (corps: string) => { const m = /\[À compléter\s*:\s*([^\]<]+)\]|tn-manque">À compléter\s*:\s*([^<]+)</.exec(corps); return m ? (/raison sociale|immatriculation/i.test(m[1] ?? m[2]) ? "mentions" as const : sorte(m[1] ?? m[2])) : null; };
/** Le texte final d'une partie légale : ce qui n'est pas rédigé est écrit par le code, ce qui l'est reçoit seulement ce qui manque. */
export function partieLegale(titre: string, ecrit: string, c: ContexteLegal): string[] | null {
  const vide = !ecrit.replace(/<[^>]+>/g, "").trim() || /\[(?:À compléter|To complete)|tn-manque/.test(ecrit), s = sorte(titre);
  if (s === "mentions") return mentionsLegales(c);
  if (s === "vente") { const base = vide ? conditionsDeVente(c) : [ecrit]; return [...base, ...complementsDeVente(c, base.join(" "))]; }
  if (s === "retours") { const base = vide ? retours(c) : [ecrit]; return [...base, ...complementsDeRetour(c, base.join(" "))]; }
  if (s === "donnees") return vide ? confidentialite(c) : null;
  if (s === "cookies") return vide ? cookies() : null;
  return null;
}

/** Site monté par SINA : les volets de « Informations légales ». Une partie obligatoire absente est ajoutée. */
export function avecTextesLegauxCt(html: string, c: ContexteLegal): string {
  if (!/class="tn tn-legal/.test(html)) return html;
  const vues = new Set<string>();
  const out = html.replace(/(<details[^>]*><summary>)([\s\S]*?)(<\/summary>)([\s\S]*?)(<\/details>)/g, (m, a: string, titre: string, b: string, corps: string, z: string) => {
    const dedans = /^\s*<p>([\s\S]*)<\/p>\s*$/.exec(corps)?.[1] ?? corps, dit = sorte(titre.replace(/<[^>]+>/g, "")), s = dit ?? attendu(dedans); if (s) vues.add(s);
    if (s && !dit) titre = TITRE_CLAIR[s];
    const p = partieLegale(titre.replace(/<[^>]+>/g, ""), dedans, c);
    // Un métier de services ne reprend pas de colis : un volet « Retours » que le client n'a pas écrit s'en va.
    if (s === "retours" && c.services && p?.some((x) => x.includes("[À compléter"))) return "";
    return p ? `${a}${titre}${b}${p.map((x) => (/^\s*<(p|ul|ol|div)\b/.test(x) ? x : `<p>${x}</p>`)).join("")}${z}` : m;
  });
  if (vues.has("mentions")) return out;
  return out.replace(/(<div class="tn-liste">)/, (m) => `${m}<details open><summary>Mentions légales</summary>${mentionsLegales(c).map((x) => `<p>${x}</p>`).join("")}</details>`);
}

/** Écart 23, site monté par SINA : la phrase au bas de chaque formulaire de demande (ni inscription à une lettre, ni recherche, ni compte). */
export function avecPhraseDesFormulaires(html: string, c: ContexteLegal, nom?: string | null): string {
  if (/tn-(compte|recherche|resultats|infolettre|fermee|panier)|data-tn-donnees/.test(html)) return html;
  return html.replace(/(<form\b[^>]*>)([\s\S]*?)(<\/form>)/g, (m, a: string, corps: string, z: string) => (/téléphone|numéro|\bnom\b|prénom|message|demande/i.test(corps.replace(/<[^>]+>/g, " ") + corps) && !/type="search"|tn-lettre|tn-fo-/.test(a + corps) ? `${a}${corps}<p class="tn-donnees" data-tn-donnees style="font-size:.8rem;line-height:1.5;opacity:.75;margin:.4rem 0 0;grid-column:1/-1;flex-basis:100%">${phraseDuFormulaire(c, nom)}</p>${z}` : m));
}

/** Marque des textes écrits par le Studio : ils se recalculent avec la fiche ; un texte rédigé par le client ne l'a pas. */
const MARQUE = "<!--textes-du-studio-->";
/** Thèmes du Studio : les pages légales encore vides reçoivent leurs textes, celles déjà rédigées gardent les leurs. */
export function avecTextesLegaux(spec: ThemeSpec, c: ContexteLegal): ThemeSpec {
  if (spec.language === "en" || !spec.store?.policies) return spec;
  return { ...spec, store: { ...spec.store, policies: spec.store.policies.map((p) => {
    const duStudio = p.body_html.startsWith(MARQUE), vide = duStudio || !p.body_html.replace(/<[^>]+>/g, "").trim() || /À compléter dans Shopify/.test(p.body_html);
    const deja = vide ? "" : p.body_html;
    if (!vide && sorte(p.title) === "mentions") return p;
    const t = partieLegale(p.title, deja, c);
    return t ? { ...p, body_html: `${vide ? MARQUE : ""}${t.map((x) => (/^\s*<(p|h\d|ul|ol|div)\b/.test(x) ? x : `<p>${x}</p>`)).join("\n")}` } : p;
  }) } };
}
