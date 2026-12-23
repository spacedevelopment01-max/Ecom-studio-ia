/**
 * Ce qu'un outil répond est lu par SINA d'abord ; la conversation n'en montre au client que ce qui est écrit pour lui. Une phrase qui
 * parle DE lui (« demande-lui… », « le client… ») ou qui cite un outil (« brand.finish ») reste à elle : elle le dit avec ses mots.
 */
const OUTIL = /(?<![/.\w-])(?:start|brand|logo|identity|angles|activity|services|custom|theme|site|mockup|posts|publications|calendar|ads|studio|jobs|files|images|video|videos|catalogue|gestion|prix|partout|outils|memory|project|client|blog|google|droit|contenus|demandes|message)[._][a-z_]{3,}\b(?!\.[a-z]|[-/@])/;
/** Bords de mot écrits pour nos accents : « \b » ne voit pas de bord devant « à ». */
const DE_LUI = /(?<![\p{L}\d])(?:demande-(?:lui|le-lui|la-lui)|dis-(?:lui|le-lui)|propose-lui|explique-lui|rappelle-lui|montre-lui|avec lui|pour lui|le client|la cliente|du client|au client|à sa demande)(?![\p{L}\d])/iu;
export const pourSinaSeule = (phrase: string | null | undefined): boolean => !!phrase && (OUTIL.test(phrase) || DE_LUI.test(phrase));
