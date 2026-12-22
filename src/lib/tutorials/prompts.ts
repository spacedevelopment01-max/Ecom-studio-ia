import type { TutorialDef } from "./types";

const tutorial: TutorialDef = {
  title: { fr: "Demandes prêtes", en: "Ready requests" },
  summary: {
    fr: "Trouver une demande déjà écrite pour votre métier, la compléter avec votre projet et l'écrire à SINA.",
    en: "Find a request already written for your trade, complete it with your project and write it to SINA.",
  },
  steps: [
    { fr: "Ces demandes sont des exemples prêts à l'emploi, rangés par métier et par tâche. Elles ne sont jamais obligatoires : vous pouvez toujours parler à SINA avec vos mots.", en: "These requests are ready-to-use examples, sorted by trade and task. They are never required: you can always talk to SINA in your own words." },
    { fr: "Tapez un mot dans la recherche, par exemple « accueil », ou choisissez votre secteur et la tâche.", en: "Type a word in the search box, for example \"homepage\", or choose your sector and the task." },
    { fr: "Cliquez sur une demande pour l'ouvrir. Le texte se modifie librement.", en: "Click a request to open it. You can freely edit the text." },
    { fr: "« Compléter avec mon projet » y met vos produits, votre marque et vos images.", en: "\"Complete with my project\" adds your products, brand and images." },
    { fr: "« Écrire à SINA » pose la demande dans la conversation : relisez-la, puis envoyez-la. Rien ne part tout seul.", en: "\"Write to SINA\" puts the request in the conversation: read it over, then send it. Nothing is sent by itself." },
    { fr: "Le cœur la met dans vos favorites. « Garder ma version » l'enregistre dans « Mes demandes ».", en: "The heart adds it to your favorites. \"Keep my version\" saves it to \"My requests\"." },
  ],
  faq: [
    { q: { fr: "Je ne trouve aucune demande.", en: "I can't find any request." }, a: { fr: "Remettez les filtres sur « Tous les secteurs », « Toutes les tâches » et « Toutes les demandes », puis essayez un mot plus court.", en: "Set the filters back to \"All sectors\", \"All tasks\" and \"All requests\", then try a shorter word." } },
    { q: { fr: "La demande contient des {{…}} ou des passages entre crochets.", en: "The request contains {{…}} or text in brackets." }, a: { fr: "Les {{…}} sont remplacés par « Compléter avec mon projet » (et automatiquement quand vous l'écrivez à SINA). Ce que le studio ne connaît pas reste entre crochets : écrivez-le directement dans le texte.", en: "The {{…}} are replaced by \"Complete with my project\" (and automatically when you write it to SINA). Anything the studio doesn't know stays in brackets: type it directly into the text." } },
    { q: { fr: "Où retrouver une demande que j'ai modifiée ?", en: "Where do I find a request I edited?" }, a: { fr: "Après « Garder ma version », choisissez « Mes demandes » dans le dernier filtre.", en: "After \"Keep my version\", choose \"My requests\" in the last filter." } },
  ],
};
export default tutorial;
