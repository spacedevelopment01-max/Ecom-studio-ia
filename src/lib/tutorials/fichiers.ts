import type { TutorialDef } from "./types";

const tutorial: TutorialDef = {
  title: { fr: "Fichiers", en: "Files" },
  // La vidéo montre l'ancien écran (22 décembre 2026) : le guide écrit seul, jusqu'à ce qu'elle soit refilmée.
  aRefilmer: true,
  summary: { fr: "Importer, retrouver et ranger vos photos, vidéos et documents.", en: "Upload, find and organize your photos, videos and documents." },
  steps: [
    { fr: "Tous les fichiers du projet sont ici, rangés par dossier. Touchez un dossier pour l'ouvrir.", en: "All the project's files are here, sorted by folder. Tap a folder to open it." },
    { fr: "« Importer » ajoute vos photos, vidéos et documents dans le dossier ouvert. Vous pouvez aussi les glisser dans la page.", en: "\"Upload\" adds your photos, videos and documents to the open folder. You can also drag them onto the page." },
    { fr: "Un fichier trop lourd ou refusé ? Le Studio vous dit lequel, et pourquoi. Les autres sont bien importés.", en: "A file is too heavy or refused? The Studio tells you which one, and why. The others are uploaded." },
    { fr: "Touchez un fichier pour le voir en grand, le renommer, le ranger, le télécharger ou en faire une publication.", en: "Tap a file to see it large, rename it, file it, download it or turn it into a post." },
    { fr: "Cochez plusieurs fichiers pour les ranger ou les supprimer ensemble.", en: "Tick several files to file or delete them together." },
    { fr: "Un fichier supprimé attend dans la corbeille : touchez « Remettre » pour le retrouver.", en: "A deleted file waits in the trash: tap \"Put back\" to get it back." },
    { fr: "S'il sert encore dans une publication ou sur votre site, le Studio vous prévient avant.", en: "If it is still used in a post or on your site, the Studio warns you first." },
  ],
  faq: [
    { q: { fr: "Je ne retrouve pas une image.", en: "I can't find an image." }, a: { fr: "Tapez une partie de son nom dans « Chercher un fichier » : la recherche couvre tous les dossiers. Regardez aussi dans la corbeille.", en: "Type part of its name in \"Search for a file\": the search covers every folder. Also check the trash." } },
    { q: { fr: "Je n'arrive pas à supprimer un dossier.", en: "I can't delete a folder." }, a: { fr: "Un dossier doit être vide pour être supprimé. Les dossiers créés par le Studio restent.", en: "A folder must be empty to be deleted. Folders created by the Studio stay." } },
  ],
};
export default tutorial;
