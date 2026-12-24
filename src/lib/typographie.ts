/** La ponctuation française reste collée à son mot : jamais un « : », un « ? » ou un « € » seul au début d'une ligne. Pour l'affichage seulement. */
export const insecables = (texte: string) => (/ [;:!?»%€]|« /.test(texte) ? texte.replace(/ (?=[;:!?»%€])/g, "\u00a0").replace(/« /g, "«\u00a0") : texte);

/** L'inverse, pour ce qui revient au Studio : un clavier français pose des espaces insécables tout seul, aucune recherche de mots ne doit en dépendre. */
export const espacesSimples = (texte: string) => texte.replace(/[\u00a0\u202f]/g, " ");

/** Un nom repris au milieu d'une phrase : sa première lettre passe en minuscule, jamais celles qui suivent (« café torréfié à Nantes », pas « à nantes »). Un sigle ou un nom en capitales reste tel quel. */
export const enPhrase = (texte: string) => (/^\p{Lu}[\p{Lu}\d]/u.test(texte) ? texte : texte.charAt(0).toLowerCase() + texte.slice(1));
