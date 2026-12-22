/**
 * Le pack d'une campagne, régie par régie : quels réseaux elle sert, ses formats, son mode d'emploi pas à pas et les
 * textes prêts à copier. Module pur (écran et serveur). Le Studio n'ouvre aucun compte et n'engage aucune dépense : le
 * client dépose lui-même ses fichiers, règle son budget et lance. Les écrans des régies changent : le mode d'emploi
 * décrit le chemin, sans promettre l'intitulé exact d'un bouton.
 */
import type { Lang } from "../i18n";
import { lienAvecMarqueur } from "../ads-v2/marqueur";

export type RegieId = "meta" | "tiktok" | "google" | "pinterest" | "linkedin";
export type AnnoncePack = { angle: string; hook?: string; primary: string; headline: string; description?: string; cta: string; media: { id: string; name: string; kind?: string }[] };
export type CampagnePack = { nom: string; objectif: string; reseaux: string[]; audience?: string; kpis?: string; annonces: AnnoncePack[]; siteUrl?: string | null; lang: Lang };

type Regie = { nom: string; adresse: string; reseaux: string[]; formats: [string, string]; titre: number };
export const REGIES: Record<RegieId, Regie> = {
  meta: { nom: "Instagram et Facebook", adresse: "adsmanager.facebook.com", reseaux: ["instagram", "facebook"], formats: ["4:5 ou carré pour le fil, 9:16 pour les stories", "4:5 or square for the feed, 9:16 for stories"], titre: 27 },
  tiktok: { nom: "TikTok", adresse: "ads.tiktok.com", reseaux: ["tiktok"], formats: ["vidéo verticale 9:16", "vertical 9:16 video"], titre: 40 },
  google: { nom: "Google et YouTube", adresse: "ads.google.com", reseaux: ["youtube", "google"], formats: ["vidéo 16:9 ou 9:16, images carrées et larges", "16:9 or 9:16 video, square and wide images"], titre: 30 },
  pinterest: { nom: "Pinterest", adresse: "ads.pinterest.com", reseaux: ["pinterest"], formats: ["image verticale 2:3", "vertical 2:3 image"], titre: 100 },
  linkedin: { nom: "LinkedIn", adresse: "linkedin.com/campaignmanager", reseaux: ["linkedin"], formats: ["image carrée ou large", "square or wide image"], titre: 70 },
};
export const REGIE_IDS = Object.keys(REGIES) as RegieId[];
export const regiesDe = (reseaux: string[]): RegieId[] => REGIE_IDS.filter((r) => REGIES[r].reseaux.some((n) => reseaux.includes(n)));

const A_COMPLETER = /\[(?:À compléter|A compléter|To complete)[^\]]*\]/i;
/** Le lien d'une annonce, avec le marqueur du Studio ; sans site en ligne, un manque écrit, jamais une adresse inventée. */
export const lienDe = (c: CampagnePack, a: AnnoncePack, reseau: string): string =>
  lienAvecMarqueur(c.siteUrl, { reseau, campagne: c.nom, contenu: a.angle }) ?? (c.lang === "en" ? "[To complete: your website address, once online]" : "[À compléter : l'adresse de votre site, une fois en ligne]");

/** Ce qui manque avant de lancer : dit avant le téléchargement et rappelé dans le mode d'emploi. */
export function manquesDuPack(c: CampagnePack, lang: Lang = c.lang): string[] {
  const t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const out: string[] = [];
  if (!c.annonces.length) out.push(t("Cette campagne n'a encore aucune annonce.", "This campaign has no ad yet."));
  c.annonces.forEach((a, i) => {
    const n = t(`Annonce ${i + 1}`, `Ad ${i + 1}`);
    if (!a.media.length) out.push(t(`${n} : il manque une image ou une vidéo.`, `${n}: an image or a video is missing.`));
    if (!a.primary.trim()) out.push(t(`${n} : il manque le texte principal.`, `${n}: the main text is missing.`));
    if (!a.headline.trim()) out.push(t(`${n} : il manque le titre.`, `${n}: the headline is missing.`));
    if ([a.primary, a.headline, a.hook, a.description].some((x) => A_COMPLETER.test(x ?? ""))) out.push(t(`${n} : un passage entre crochets reste à compléter.`, `${n}: a part in square brackets still needs filling in.`));
  });
  if (!c.siteUrl) out.push(t("Votre site n'est pas encore en ligne : l'adresse à mettre sur le bouton reste à compléter.", "Your website isn't online yet: the button's address still needs filling in."));
  return out;
}

/** Le tableau de toutes les annonces, une ligne par annonce et par réseau. */
export function tableauCsv(c: CampagnePack, nomReseau: (n: string) => string, reseaux = c.reseaux): string {
  // Une cellule qui commence par un signe de calcul serait lue comme une formule par un tableur : elle est neutralisée.
  const esc = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const tete = c.lang === "en" ? ["Campaign", "Objective", "Network", "Angle", "Hook (3 s)", "Primary text", "Headline", "Description", "Button", "Link (with tracking)", "Media"] : ["Campagne", "Objectif", "Réseau", "Angle", "Accroche (3 s)", "Texte principal", "Titre", "Description", "Bouton", "Lien (avec marqueur)", "Médias"];
  const rows = [tete.map(esc).join(",")];
  for (const a of c.annonces) for (const n of reseaux) rows.push([c.nom, c.objectif, nomReseau(n), a.angle, a.hook ?? "", a.primary, a.headline, a.description ?? "", a.cta, lienDe(c, a, n), a.media.map((m) => m.name).join(" ")].map((x) => esc(String(x ?? ""))).join(","));
  return "\ufeff" + rows.join("\r\n");
}

/** Les textes de chaque annonce, à copier-coller. */
export function textesACopier(c: CampagnePack, r: RegieId): string {
  const t = (fr: string, en: string) => (c.lang === "en" ? en : fr);
  const reseau = REGIES[r].reseaux.find((n) => c.reseaux.includes(n)) ?? REGIES[r].reseaux[0];
  return c.annonces.map((a, i) => [
    `${t("ANNONCE", "AD")} ${i + 1}${a.angle ? ` · ${a.angle}` : ""}`,
    `${t("Fichiers", "Files")} : ${a.media.length ? `${t("dossier", "folder")} annonce-${i + 1}` : t("[À compléter : une image ou une vidéo]", "[To complete: an image or a video]")}`,
    "", t("TEXTE PRINCIPAL", "PRIMARY TEXT"), a.primary || t("[À compléter]", "[To complete]"),
    "", `${t("TITRE", "HEADLINE")}${a.headline.length > REGIES[r].titre ? t(` (${a.headline.length} caractères : il peut être coupé au-delà de ${REGIES[r].titre})`, ` (${a.headline.length} characters: may be cut after ${REGIES[r].titre})`) : ""}`, a.headline || t("[À compléter]", "[To complete]"),
    ...(a.description ? ["", "DESCRIPTION", a.description] : []),
    ...(a.hook ? ["", t("ACCROCHE (les 3 premières secondes d'une vidéo)", "HOOK (a video's first 3 seconds)"), a.hook] : []),
    "", t("BOUTON", "BUTTON"), a.cta,
    "", t("LIEN DU BOUTON (à coller en entier : il permet de compter les visites venues de cette annonce)", "BUTTON LINK (paste it whole: it lets you count visits from this ad)"), lienDe(c, a, reseau),
  ].join("\n")).join("\n\n----------------------------------------\n\n") + "\n";
}

const PARTICULIER: Record<RegieId, { fr: string[]; en: string[] }> = {
  meta: {
    fr: ["Il vous faut une page Facebook (et votre compte Instagram relié à elle) : c'est au nom de cette page que l'annonce s'affiche.", "Choisissez les emplacements automatiques pour commencer : vos fichiers carrés ou 4:5 vont dans le fil, les fichiers 9:16 dans les stories.", "Dans l'annonce, laissez éteintes les « améliorations » qui modifient votre image si vous voulez qu'elle reste telle quelle."],
    en: ["You need a Facebook page (with your Instagram account linked to it): the ad runs under that page's name.", "Start with automatic placements: square or 4:5 files go to the feed, 9:16 files to stories.", "In the ad, keep the “enhancements” that alter your image switched off if you want it untouched."],
  },
  tiktok: {
    fr: ["TikTok est fait pour la vidéo verticale : si votre annonce n'a qu'une image, montez-la d'abord en vidéo gratuite dans Vidéos › Monter mes images.", "Choisissez une musique autorisée pour la publicité : celle de vos montages du Studio l'est."],
    en: ["TikTok is made for vertical video: if your ad only has an image, first turn it into a free video in Videos › Edit my images.", "Use music cleared for advertising: the music in your Studio edits is."],
  },
  google: {
    fr: ["Avec des images, choisissez une campagne « Display » : elles s'affichent sur les sites partenaires de Google.", "Pour YouTube, la vidéo doit d'abord être mise en ligne sur votre chaîne (« non répertoriée » suffit) ; Google demande ensuite son adresse.", "Vérifiez le pays et la langue : ils sont réglés à part de l'audience."],
    en: ["With images, choose a “Display” campaign: they show on Google's partner websites.", "For YouTube, the video must first be uploaded to your channel (“unlisted” is enough); Google then asks for its address.", "Check country and language: they are set separately from the audience."],
  },
  pinterest: {
    fr: ["Chaque annonce est une épingle : publiez-la d'abord avec son lien, puis choisissez-la dans la campagne.", "Les gens cherchent sur Pinterest : ajoutez comme mots-clés les mots simples de votre métier."],
    en: ["Each ad is a pin: publish it with its link first, then pick it in the campaign.", "People search on Pinterest: add the plain words of your trade as keywords."],
  },
  linkedin: {
    fr: ["Il vous faut une page LinkedIn au nom de votre entreprise : c'est elle qui signe l'annonce.", "Le public se règle par métier, secteur et taille d'entreprise. Un clic y coûte souvent plus cher qu'ailleurs : LinkedIn vaut surtout pour s'adresser à des professionnels."],
    en: ["You need a LinkedIn page in your company's name: the ad runs under it.", "Set the audience by job, industry and company size. A click often costs more here than elsewhere: LinkedIn is mostly for reaching professionals."],
  },
};

/** Le mode d'emploi pas à pas de la régie, pour quelqu'un qui ne l'a jamais ouverte. */
export function modeDEmploi(c: CampagnePack, r: RegieId, o: { mentionIA?: boolean; absents?: string[] } = {}): string {
  const en = c.lang === "en", t = (fr: string, e: string) => (en ? e : fr), R = REGIES[r];
  const aCompleter = manquesDuPack(c);
  const etapes = [
    t(`Ouvrez ${R.adresse} et connectez-vous. La première fois, la régie vous demande de créer un compte publicitaire et d'ajouter votre moyen de paiement.`, `Open ${R.adresse} and sign in. The first time, you'll be asked to create an ad account and add a payment method.`),
    t(`Créez une nouvelle campagne. Choisissez l'objectif le plus proche de « ${c.objectif} » et donnez-lui le nom « ${c.nom} ».`, `Create a new campaign. Choose the goal closest to “${c.objectif}” and name it “${c.nom}”.`),
    t("Fixez vous-même le budget et une date de fin. Commencez petit : une somme par jour que vous acceptez de dépenser pour apprendre. Avec une date de fin, rien ne continue sans vous.", "Set the budget and an end date yourself. Start small: a daily amount you're willing to spend to learn. With an end date, nothing keeps running without you."),
    t(`Réglez le public : ${c.audience?.trim() || "[À compléter : à qui vous vendez, et où]"}`, `Set the audience: ${c.audience?.trim() || "[To complete: who you sell to, and where]"}`),
    ...PARTICULIER[r][en ? "en" : "fr"],
    t(`Créez une annonce par dossier « annonce-1 », « annonce-2 »… Ajoutez les fichiers du dossier (formats conseillés : ${R.formats[0]}).`, `Create one ad per folder “annonce-1”, “annonce-2”… Add the files in the folder (recommended formats: ${R.formats[1]}).`),
    t("Copiez le texte, le titre, le bouton et le lien depuis « 2-textes-a-copier.txt ».", "Copy the text, headline, button and link from “2-textes-a-copier.txt”."),
    ...(o.mentionIA ? [t("Une de vos créations montre une personne créée par IA. La mention est déjà écrite dessus : laissez-la, et cochez la case « contenu créé par IA » si la régie la propose.", "One of your creatives shows an AI-created person. The notice is already on it: leave it, and tick the “AI-generated content” box if the platform offers one.")] : []),
    t("Relisez l'aperçu, puis lancez. La régie vérifie l'annonce avant de la montrer ; si elle la refuse, elle dit pourquoi.", "Check the preview, then launch. The platform reviews the ad before showing it; if it's refused, you'll be told why."),
    t(`Laissez passer quelques jours avant de juger, puis regardez : ${c.kpis?.trim() || "les visites et les demandes ou ventes reçues"}. Coupez l'annonce la moins bonne, gardez l'autre.`, `Give it a few days before judging, then look at: ${c.kpis?.trim() || "visits and enquiries or sales received"}. Stop the weaker ad, keep the other.`),
  ];
  return [
    `${t("MODE D'EMPLOI", "STEP BY STEP")} · ${R.nom}`, c.nom, "",
    t("Le Studio a préparé vos fichiers et vos textes. Il n'a rien lancé et rien dépensé : c'est vous qui décidez du budget et du départ.", "The Studio prepared your files and copy. It launched nothing and spent nothing: you decide the budget and the start."), "",
    ...(aCompleter.length || o.absents?.length ? [t("À COMPLÉTER AVANT DE LANCER", "TO COMPLETE BEFORE LAUNCHING"), ...aCompleter.map((x) => `- ${x}`), ...(o.absents ?? []).map((x) => t(`- Le fichier « ${x} » n'est plus dans votre Studio : choisissez-en un autre.`, `- The file “${x}” is no longer in your Studio: pick another one.`)), ""] : []),
    ...etapes.map((x, i) => `${i + 1}. ${x}`), "",
    t("Les écrans des régies changent de temps en temps : si un bouton porte un autre nom, l'ordre des étapes reste le même.", "Ad platforms change their screens from time to time: if a button has another name, the order of the steps stays the same."), "",
  ].join("\n");
}
