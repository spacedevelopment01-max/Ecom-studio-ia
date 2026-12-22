/** La ponctuation française reste collée à son mot : jamais un « : », un « ? » ou un « € » seul au début d'une ligne. Pour l'affichage seulement. */
export const insecables = (texte: string) => (/ [;:!?»%€]|« /.test(texte) ? texte.replace(/ (?=[;:!?»%€])/g, "\u00a0").replace(/« /g, "«\u00a0") : texte);

/** L'inverse, pour ce qui revient au Studio : un clavier français pose des espaces insécables tout seul, aucune recherche de mots ne doit en dépendre. */
export const espacesSimples = (texte: string) => texte.replace(/[\u00a0\u202f]/g, " ");
