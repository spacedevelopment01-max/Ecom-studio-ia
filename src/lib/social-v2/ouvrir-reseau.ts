/**
 * PUBLIER D'UN GESTE, SANS BRANCHEMENT (22 décembre 2026). Le Studio prépare l'image et le texte ; le client les pose lui-même
 * sur son réseau. Ici : où ouvrir chaque réseau, et les quelques gestes qui restent une fois dedans. Module pur, sans appel.
 */
export type OuReseau = { adresse: string; /** Ce qui reste à faire là-bas, dans l'ordre. */ gestes: { fr: string[]; en: string[] } };

const TEXTE = { fr: "Collez le texte, puis publiez.", en: "Paste the text, then publish." };
/** `video` : le média est une vidéo ; `story` : une story ; `sansMedia` : un texte seul. */
export function ouPublier(network: string, o: { video?: boolean; story?: boolean; sansMedia?: boolean } = {}): OuReseau {
  switch (network) {
    case "instagram":
      return o.story
        ? { adresse: "https://www.instagram.com/", gestes: { fr: ["Touchez « + », puis « Story ».", "Choisissez le fichier enregistré, puis partagez."], en: ["Tap “+”, then “Story”.", "Pick the saved file, then share."] } }
        : { adresse: "https://www.instagram.com/", gestes: { fr: [`Touchez « + », puis « ${o.video ? "Reel" : "Publication"} ».`, "Choisissez le fichier enregistré.", TEXTE.fr], en: [`Tap “+”, then “${o.video ? "Reel" : "Post"}”.`, "Pick the saved file.", TEXTE.en] } };
    case "facebook":
      return { adresse: "https://www.facebook.com/", gestes: { fr: ["Ouvrez votre page, puis « Créer une publication ».", ...(o.sansMedia ? [] : ["Ajoutez le fichier enregistré."]), TEXTE.fr], en: ["Open your page, then “Create post”.", ...(o.sansMedia ? [] : ["Add the saved file."]), TEXTE.en] } };
    case "tiktok":
      return { adresse: "https://www.tiktok.com/upload", gestes: { fr: ["Choisissez la vidéo enregistrée.", TEXTE.fr], en: ["Pick the saved video.", TEXTE.en] } };
    case "youtube":
      return { adresse: "https://www.youtube.com/upload", gestes: { fr: ["Choisissez la vidéo enregistrée.", "Collez le texte dans la description, puis publiez."], en: ["Pick the saved video.", "Paste the text in the description, then publish."] } };
    case "pinterest":
      return { adresse: "https://www.pinterest.com/pin-creation-tool/", gestes: { fr: ["Ajoutez le fichier enregistré.", "Collez le texte, ajoutez votre lien, puis publiez."], en: ["Add the saved file.", "Paste the text, add your link, then publish."] } };
    case "linkedin":
      return { adresse: "https://www.linkedin.com/feed/?shareActive=true", gestes: { fr: [...(o.sansMedia ? [] : ["Ajoutez le fichier enregistré."]), TEXTE.fr], en: [...(o.sansMedia ? [] : ["Add the saved file."]), TEXTE.en] } };
    default:
      return { adresse: "https://www.google.com/", gestes: { fr: [TEXTE.fr], en: [TEXTE.en] } };
  }
}

/** Le texte à coller : la légende, le lien quand il n'y est pas déjà, puis les mots-clés avec leur dièse. */
export function texteAColler(p: { caption: string; hashtags: string; link?: string | null }): string {
  const mots = [...new Set(p.hashtags.split(/[\s,;]+/).map((x) => x.replace(/^#+/, "").trim()).filter(Boolean))].map((x) => `#${x}`);
  const manquent = mots.filter((m) => !p.caption.toLowerCase().includes(m.toLowerCase()));
  return [p.caption.trim(), p.link && !p.caption.includes(p.link) ? p.link : "", manquent.join(" ")].filter(Boolean).join("\n\n");
}
