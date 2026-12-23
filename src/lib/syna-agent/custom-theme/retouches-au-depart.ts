/**
 * CE QUE LE CLIENT A CHANGÉ PART AVEC SON SITE (23 décembre 2026). Un élément masqué, une couleur changée au clic, une mise en forme
 * faite par SINA vivaient dans le style de la section, lu par l'aperçu seulement : le site publié les perdait, et le paragraphe
 * masqué réapparaissait chez ses visiteurs. Ici, sans IA, avant l'envoi : ce qui est masqué ne part plus du tout (ni ses mots, ni ce
 * qu'il y manquait), le reste du style suit la section.
 */
import { parseDocument } from "htmlparser2";

type Place = { name?: string; children?: Place[]; startIndex?: number | null; endIndex?: number | null };
const enfants = (n: Place): Place[] => (n.children ?? []).filter((x) => !!x.name);

/** L'élément à une adresse de l'aperçu (« div:nth-child(1) > p:nth-child(2) »), dans la section telle qu'elle est enregistrée. */
function aLAdresse(html: string, chemin: string): Place | null {
  let ici: Place | undefined = enfants(parseDocument(html, { decodeEntities: false, withStartIndices: true, withEndIndices: true }) as unknown as Place)[0];
  for (const pas of chemin.split(" > ")) {
    const m = /^([a-z0-9]+):nth-child\((\d{1,3})\)$/.exec(pas);
    ici = m && ici ? enfants(ici)[Number(m[2]) - 1] : undefined;
    if (!ici || ici.name !== m![1]) return null;
  }
  return ici ?? null;
}

const REGLE = /([^{}]+)\{([^{}]*)\}/g;
/**
 * Le HTML et le style d'une section prêts à partir. Un élément masqué laisse sa balise vide et cachée : la place de ses voisins, que
 * les autres règles désignent, ne bouge pas. `css` vide : rien à porter.
 */
export function retouchesAuDepart(html: string, css: string | undefined, uid: string): { html: string; css: string } {
  if (!css?.trim()) return { html, css: "" };
  const racine = `[data-ct="${uid}"]`, masques: Place[] = [];
  const reste = css.replace(REGLE, (m, sel: string, regles: string) => {
    if (regles.replace(/\s/g, "") !== "display:none!important" || !sel.trim().startsWith(`${racine} > `)) return m;
    const n = aLAdresse(html, sel.trim().slice(racine.length + 3));
    if (!n || n.startIndex == null || n.endIndex == null) return m;
    masques.push(n);
    return "";
  }).trim();
  let out = html;
  // De la fin vers le début ; un élément masqué à l'intérieur d'un autre s'en va avec lui.
  for (const n of masques.filter((x) => !masques.some((y) => y !== x && y.startIndex! <= x.startIndex! && y.endIndex! >= x.endIndex!)).sort((a, b) => b.startIndex! - a.startIndex!)) out = `${out.slice(0, n.startIndex!)}<${n.name} hidden></${n.name}>${out.slice(n.endIndex! + 1)}`;
  return { html: out, css: reste };
}
