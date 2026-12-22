import type { TutorialDef } from "./types";

const tutorial: TutorialDef = {
  title: { fr: "Calendrier", en: "Calendar" },
  // La vidéo montre l'ancien écran (22 décembre 2026) : le guide écrit seul, jusqu'à ce qu'elle soit refilmée.
  aRefilmer: true,
  summary: { fr: "Voir vos publications jour par jour et les déplacer.", en: "See your posts day by day and move them." },
  steps: [
    { fr: "Chaque publication est à son jour, avec son heure. La couleur dit où elle en est : à relire, prête, à publier, publiée, à corriger.", en: "Each post sits on its day, with its time. The color says where it stands: to review, ready, to publish, published, to correct." },
    { fr: "Passez du mois à la semaine, au jour ou à la liste avec les boutons du haut.", en: "Switch between month, week, day and list with the buttons at the top." },
    { fr: "À la souris, glissez une publication sur un autre jour. Au doigt, tirez-la par ses six points. Elle garde son heure.", en: "With a mouse, drag a post to another day. With a finger, pull it by its six dots. It keeps its time." },
    { fr: "Un jour vide ? Touchez le + pour y écrire une publication.", en: "An empty day? Tap the + to write a post there." },
    { fr: "« Modifier le calendrier en une phrase » : par exemple « Pas le week-end ». Vous voyez le résultat avant d'accepter.", en: "\"Edit the calendar in one sentence\": for example \"No weekends\". You see the result before accepting." },
  ],
  faq: [
    { q: { fr: "Je ne peux pas déplacer une publication sur un jour.", en: "I can't move a post to a day." }, a: { fr: "Ce jour est passé, ou il a déjà le nombre de publications prévu par votre forfait. Une phrase vous dit lequel des deux.", en: "That day is past, or it already has the number of posts included in your plan. A sentence tells you which." } },
    { q: { fr: "Je me suis trompé de jour.", en: "I picked the wrong day." }, a: { fr: "Touchez « Annuler » dans la bande qui apparaît en bas : la publication reprend sa place.", en: "Tap \"Undo\" in the bar at the bottom: the post goes back to its place." } },
  ],
};
export default tutorial;
