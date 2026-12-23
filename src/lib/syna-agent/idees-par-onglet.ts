/**
 * CE QU'IL PEUT DEMANDER ICI (22 décembre 2026) : SINA suit l'onglet où il se trouve et propose ce qui s'y fait, au lieu des mêmes phrases
 * partout. Chaque phrase part telle quelle dans la conversation : elle correspond à ce qu'elle sait vraiment faire.
 */
type Deux = readonly [fr: string, en: string];
const PARTOUT: readonly Deux[] = [
  ["Qu'est-ce que tu ferais à ma place cette semaine ?", "What would you do in my place this week?"], ["Est-ce que mes prix me font vraiment gagner ma vie ?", "Do my prices really earn me a living?"],
  ["Je voudrais changer un prix", "I'd like to change a price"], ["Écris-moi une publication", "Write me a post"], ["Aide-moi à répondre à un client", "Help me reply to a customer"],
];
const IDEES: Record<string, readonly Deux[] | { produits: readonly Deux[]; services: readonly Deux[] }> = {
  gestion: {
    services: [["Prépare un devis avec moi", "Prepare a quote with me"], ["Qui me doit encore de l'argent ?", "Who still owes me money?"], ["Est-ce que mes prix me font gagner ma vie ?", "Do my prices earn me a living?"]],
    produits: [["Est-ce que mes prix me font gagner ma vie ?", "Do my prices earn me a living?"], ["Qui me doit encore de l'argent ?", "Who still owes me money?"], ["Réponds à ma dernière demande", "Reply to my latest request"]],
  },
  produit: [["Relis ma présentation et rends-la plus claire", "Review my description and make it clearer"], ["Qu'est-ce qui me rend différent, d'après toi ?", "What makes me different, in your view?"]],
  strategie: [["Explique-moi les angles simplement", "Explain angles to me simply"], ["Quel angle choisirais-tu à ma place ?", "Which angle would you pick in my place?"]],
  marque: [["Mes couleurs parlent-elles à mes clients ?", "Do my colours speak to my customers?"], ["Je voudrais changer une couleur", "I'd like to change a colour"], ["Montre-moi d'autres logos", "Show me other logos"]],
  imprimes: [["Prépare ma carte de visite", "Prepare my business card"], ["Trouve une phrase pour mon affiche", "Find a line for my poster"], ["Que mettre sur mon véhicule ?", "What should go on my vehicle?"]],
  boutique: {
    services: [["Que manque-t-il avant de mettre mon site en ligne ?", "What's missing before my site goes live?"], ["Rends la première phrase de mon site plus forte", "Make my site's first line stronger"], ["Change la photo du haut", "Change the top photo"]],
    produits: [["Que manque-t-il avant d'ouvrir ma boutique ?", "What's missing before my store opens?"], ["Rends la première phrase plus forte", "Make the first line stronger"], ["Change la photo du haut", "Change the top photo"]],
  },
  catalogue: [["Ajoute un produit avec moi", "Add a product with me"], ["Change un prix partout", "Change a price everywhere"], ["Quelle fiche faut-il améliorer d'abord ?", "Which product page should I improve first?"]],
  biens: [["Ajoute un bien avec moi", "Add a property with me"], ["Réécris l'annonce de mon dernier bien", "Rewrite my latest listing"]],
  carte: [["Ajoute un plat avec moi", "Add a dish with me"], ["Donne plus envie avec les mots de ma carte", "Make my menu's wording more tempting"], ["Quels allergènes manquent ?", "Which allergens are missing?"]],
  realisations: [["Raconte mon dernier chantier avec moi", "Tell the story of my latest project with me"], ["Quelles photos dois-je prendre sur un chantier ?", "Which photos should I take on a job?"]],
  "rendez-vous": [["Je ferme quelques jours", "I'm closing for a few days"], ["Change mes horaires", "Change my opening hours"], ["Écris un message pour rappeler un rendez-vous", "Write a message to remind someone of an appointment"]],
  atelier: [["Quelle image ferait le plus vendre en ce moment ?", "Which image would sell the most right now?"], ["Écris la demande à ma place", "Write the request for me"]],
  images: [["Mes photos sont-elles assez bonnes ?", "Are my photos good enough?"], ["Retire le fond d'une photo", "Remove the background from a photo"], ["Recadre une photo pour une story", "Crop a photo for a story"]],
  videos: [["Fais une vidéo avec mes photos", "Make a video from my photos"], ["Qu'est-ce que je filme avec mon téléphone ?", "What should I film with my phone?"]],
  publications: [["Que publier aujourd'hui ?", "What should I post today?"], ["Prépare mes publications de la semaine", "Prepare this week's posts"], ["Relis mes brouillons et dis-moi franchement", "Review my drafts and be frank"]],
  calendrier: [["Remplis mes jours vides", "Fill my empty days"], ["Décale ce que je n'ai pas eu le temps de publier", "Move what I didn't have time to post"]],
  publicites: [["Avec 5 € par jour, je commence par quoi ?", "With €5 a day, where do I start?"], ["Prépare une campagne avec moi", "Prepare a campaign with me"], ["Comment je la mets sur Facebook ?", "How do I put it on Facebook?"]],
  blog: [["Trouve trois sujets que mes clients cherchent", "Find three topics my customers look for"], ["Écris un article avec moi", "Write a post with me"]],
  prompts: [["Qu'est-ce que je peux te demander ?", "What can I ask you?"]],
  fichiers: [["Range mes fichiers", "Tidy my files"], ["Où est mon logo ?", "Where is my logo?"]],
  connexions: [["Comment relier ma boutique, pas à pas ?", "How do I link my store, step by step?"]],
};
/** Son site est déjà en ligne : on ne lui demande plus ce qui manque avant. */
const EN_LIGNE: Record<"boutique", Deux> = { boutique: ["Qu'améliorerais-tu en premier sur mon site ?", "What would you improve first on my site?"] };
export function ideesPourLOnglet(onglet: string | null | undefined, business: "products" | "services" | undefined, lang: "fr" | "en" = "fr", enLigne = false): string[] {
  const x = onglet ? IDEES[onglet] : undefined, l = !x ? PARTOUT : Array.isArray(x) ? (x as readonly Deux[]) : (x as { produits: readonly Deux[]; services: readonly Deux[] })[business === "services" ? "services" : "produits"];
  return (enLigne && onglet === "boutique" ? [EN_LIGNE.boutique, ...l.slice(1)] : l).map((d) => d[lang === "en" ? 1 : 0]);
}
