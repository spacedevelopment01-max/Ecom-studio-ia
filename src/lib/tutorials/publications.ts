import type { TutorialDef } from "./types";

const tutorial: TutorialDef = {
  title: { fr: "Publications", en: "Posts" },
  // La vidéo montre l'ancien écran (22 décembre 2026) : le guide écrit seul, jusqu'à ce qu'elle soit refilmée.
  aRefilmer: true,
  summary: { fr: "Écrire, relire et publier vos publications, d'un geste.", en: "Write, review and publish your posts, in one tap." },
  steps: [
    { fr: "« Vue d'ensemble » montre ce qu'il y a à faire : les publications à publier, puis celles à relire.", en: "\"Overview\" shows what there is to do: the posts to publish, then those to review." },
    { fr: "« Écrire ma publication » : vos photos, vos mots, vos réseaux. C'est gratuit, sans IA.", en: "\"Write my post\": your photos, your words, your networks. It is free, without AI." },
    { fr: "Choisissez « Tout de suite », ou un jour et une heure : la publication va au calendrier.", en: "Choose \"Right now\", or a day and a time: the post goes to the calendar." },
    { fr: "Le moment venu, touchez « Publier » : enregistrez l'image, copiez le texte, ouvrez le réseau, collez.", en: "When the time comes, tap \"Publish\": save the image, copy the text, open the network, paste." },
    { fr: "Revenez et touchez « C'est publié ». Un geste de trop ? « Annuler » la remet à publier.", en: "Come back and tap \"It's posted\". One tap too many? \"Undo\" puts it back to publish." },
    { fr: "« À valider et suivre » range vos publications : à relire, à publier, prêtes, publiées. Cochez-en plusieurs pour les valider ensemble.", en: "\"Review and track\" sorts your posts: to review, to publish, ready, published. Tick several to approve them together." },
    { fr: "Ouvrez une publication pour la corriger ou la copier pour un autre réseau.", en: "Open a post to correct it or copy it for another network." },
  ],
  faq: [
    { q: { fr: "Pourquoi une publication est-elle « À corriger » ?", en: "Why is a post \"To correct\"?" }, a: { fr: "Ouvrez-la : la raison est écrite en haut, par exemple un prix qui a changé, avec le bouton pour la corriger.", en: "Open it: the reason is written at the top, for example a price that changed, with the button to correct it." } },
    { q: { fr: "J'ai supprimé une publication par erreur.", en: "I deleted a post by mistake." }, a: { fr: "Touchez « Annuler » dans la bande qui apparaît en bas de l'écran.", en: "Tap \"Undo\" in the bar that appears at the bottom of the screen." } },
    { q: { fr: "Le Studio publie-t-il à ma place ?", en: "Does the Studio publish for me?" }, a: { fr: "Non : il prépare l'image et le texte, et vous publiez dans votre réseau.", en: "No: it prepares the image and the text, and you publish in your network." } },
  ],
};
export default tutorial;
