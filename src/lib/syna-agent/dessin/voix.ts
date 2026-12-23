/**
 * LES PIÈCES DU STUDIO PARLENT COMME LE SITE, ET MÈNENT À SES PAGES (23 décembre 2026). Le panier, la page introuvable, la prise de rendez-vous sont
 * écrits une fois pour toutes les marques, au tutoiement, avec les pages d'une boutique. Sur le site d'un plombier qui vouvoie, on lisait « Appelle :
 * on te répond », un lien « Boutique », et un bouton d'en-tête sans page. Avant que le rédacteur leur donne la voix de la marque, le code pose le bon
 * « vous » et les bonnes pages : même s'il en oublie, ou si son appel échoue, le site parle d'une seule voix. Sans IA.
 */
import { PAGES_DE_DEMANDE } from "./pages";

const TU = /(?<![\p{L}'’])(?:(?:tu|te|ton|ta|tes|toi)(?!\p{L})|t['’](?=\p{L}))/giu, VOUS = /(?<!\p{L})(?:vous|votre|vos|(?!(?:chez|assez|nez|rez)(?!\p{L}))\p{L}{2,}ez)(?!\p{L})/giu;
/** Le site vouvoie-t-il ? Ce que dit son accueil ; sans un « tu » ni un « vous », un métier de services vouvoie. */
export function vouvoie(textes: readonly string[], services: boolean): boolean {
  const t = textes.join(" \n "), tu = t.match(TU)?.length ?? 0, vous = t.match(VOUS)?.length ?? 0;
  return tu === vous ? services : vous > tu;
}

/** Toutes les phrases d'usage qui tutoient, et la même au vouvoiement (tests/site-dessine-voix.test.ts : aucune n'est oubliée). */
const AU_VOUS: readonly [tu: string, vous: string][] = [
  ["Ton e-mail", "Votre e-mail"], ["Ton mot de passe", "Votre mot de passe"], ["Ton prénom et ton nom", "Votre prénom et votre nom"], ["Ton téléphone", "Votre téléphone"],
  ["Ton panier.", "Votre panier."], ["Ton compte.", "Votre compte."], ["Retrouve tes commandes et tes adresses.", "Retrouvez vos commandes et vos adresses."],
  ["Les nouveautés et les coulisses, dans ta boîte. Rien d'autre.", "Les nouveautés et les coulisses, dans votre boîte. Rien d'autre."], ["Tu te désinscris quand tu veux.", "Vous vous désinscrivez quand vous voulez."],
  ["Une question, un projet ? Appelle : on te répond, et on te dit quand on vient.", "Une question, un projet ? Appelez : on vous répond, et on vous dit quand on vient."],
  ["Elle a été retirée, ou son adresse a changé. Tout le reste t'attend.", "Elle a été retirée, ou son adresse a changé. Tout le reste vous attend."],
  ["Ton rendez-vous,", "Votre rendez-vous,"], ["Choisis ta prestation, la personne et le moment. Nous te confirmons le créneau.", "Choisissez votre prestation, la personne et le moment. Nous vous confirmons le créneau."],
  ["C'est une demande : nous te rappelons pour confirmer le jour, l'heure et la personne.", "C'est une demande : nous vous rappelons pour confirmer le jour, l'heure et la personne."], ["Prends rendez-vous.", "Prenez rendez-vous."],
  ["Dis-nous ce qu'il te faut et quand tu es libre. Nous te rappelons pour fixer l'heure.", "Dites-nous ce qu'il vous faut et quand vous êtes libre. Nous vous rappelons pour fixer l'heure."],
  ["C'est une demande : nous te rappelons pour confirmer le jour et l'heure.", "C'est une demande : nous vous rappelons pour confirmer le jour et l'heure."], ["Prends ta place.", "Prenez votre place."],
  ["C'est une demande : ta place est gardée quand nous te l'avons confirmée.", "C'est une demande : votre place est gardée quand nous vous l'avons confirmée."],
  ["Ta demande est arrivée. Tu n'as plus rien à faire : on s'en occupe.", "Votre demande est arrivée. Vous n'avez plus rien à faire : on s'en occupe."], ["Ta demande est enregistrée", "Votre demande est enregistrée"], ["Tu reçois une réponse", "Vous recevez une réponse"],
];
/** Entre deux balises, quelle que soit l'espace (insécable comprise) et l'apostrophe. */
const MOTIFS = AU_VOUS.map(([tu, vous]): [RegExp, string] => [new RegExp(`(>\\s*)${tu.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "(?:\\s|&nbsp;)+").replace(/'/g, "(?:['’]|&#39;|&rsquo;)")}(?=\\s*<)`, "gu"), vous]);
export const auVous = (html: string): string => MOTIFS.reduce((h, [rx, vous]) => h.replace(rx, (_m, avant: string) => avant + vous.replace(/ ([?!:;])/g, "&nbsp;$1")), html);

type PageDuSite = { key: string; label: string };
const esc = (s: string) => s.replace(/&(?!\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const lien = (classe: string, vers: string, mots: string) => `<a${classe} href="#" onclick="return false" data-go="${vers}">${esc(mots)}</a>`;
/** La page où l'on demande un devis, un rendez-vous, une table ou une visite ; à défaut, celle où l'on écrit. Jamais rien : un bouton mène quelque part. */
export function pageDeDemande(pages: readonly PageDuSite[]): PageDuSite {
  const p = pages.find((x) => (PAGES_DE_DEMANDE as readonly string[]).includes(x.key));
  return p ?? { key: "contact", label: "Nous écrire" };
}
/** Une pièce du Studio, avec les pages de CE site : le bouton de l'en-tête et du pied d'un métier de services, les liens de la page introuvable. */
export function avecSesPagesALui(id: string, html: string, pages: readonly PageDuSite[], boutique: boolean): string {
  if (id === "tn-404") {
    const offre = boutique ? pages.find((p) => p.key === "shop") ? { key: "shop", label: "Boutique" } : pages.find((p) => /^product(?:-|$)/.test(p.key)) : pages.find((p) => ["prestations", "carte", "biens", "realisations"].includes(p.key));
    return html.replace(/(<div class="tn-liens">)[\s\S]*?(<\/div>)/, (_m, a: string, b: string) => `${a}${offre ? lien("", offre.key, offre.label) : lien("", "home", "Accueil")}${lien("", "contact", "Contact")}${b}`);
  }
  if (boutique) return html;
  const d = pageDeDemande(pages);
  return html.replace(/<a class="tn-bt"[^>]*\bdata-go="(?:reservation|devis|visite|contact)"[^>]*>[\s\S]*?<\/a>/g, lien(' class="tn-bt"', d.key, d.label));
}
