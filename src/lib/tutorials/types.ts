/** Le guide d'un onglet du Studio. Une vidéo peut l'accompagner (`filme`) ; elle ne se montre que si elle montre l'écran d'aujourd'hui. */
export type Bi = { fr: string; en: string };
export type TutorialDef = {
  /** Le nom de l'onglet. */
  title: Bi;
  /** Une phrase : à quoi sert l'onglet. */
  summary: Bi;
  /** Les étapes, dans l'ordre où on s'en sert (une ou deux phrases chacune ; ce sont aussi les sous-titres d'une vidéo). */
  steps: Bi[];
  /** Une vidéo à jour existe dans public/tutorials. Celles qui y sont encore montrent un ancien Studio : aucune n'est proposée. */
  filme?: boolean;
  /** Ce qui bloque le plus souvent. */
  faq?: { q: Bi; a: Bi }[];
};
