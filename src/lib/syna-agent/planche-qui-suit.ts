/**
 * SA PLANCHE SUIT SON LOGO, SON LOGO SUIT SON NOM (22 décembre 2026). Une planche de marque est une image : un autre logo posé dessus, ou
 * une marque rebaptisée, la laissait telle quelle. Refaite, elle l'était avec l'ANCIEN logo, et la marque ne pouvait plus se finir ; un
 * nouveau logo demandé après un changement de nom était cherché pour l'ancien nom. Ici se lit ce qui n'est plus à jour ; les outils du
 * logo, la planche refaite et la fin de la marque s'en servent.
 */
import { all, one } from "../db";
import type { Brand } from "../project-types";
import type { Route } from "./brand-routes";
import { journeyOf, updateJourney, type Journey } from "./journey";
import type { EtatGraphistes } from "./logo-graphistes";
import { chosenRoute } from "./logos";

const plat = (t: string | null | undefined) => (t ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
export const memeNomQue = (a: string | null | undefined, b: string | null | undefined): boolean => plat(a) === plat(b);

/** Le logo que porte une planche aujourd'hui (le dernier posé), qui n'est pas toujours celui avec lequel son image a été faite. */
export const logoDeLaPlanche = (x: Route): string | undefined => x.board.images?.logo?.id ?? x.board.planche?.logo;
/** Son image montre encore un logo qu'il a changé depuis : elle se refait avec le nouveau. */
export const plancheAuVieuxLogo = (x: Route | null | undefined): boolean => !!x?.board?.planche?.image && !!x.board.planche.logo && logoDeLaPlanche(x) !== x.board.planche.logo;

/** La planche de l'identité choisie (celle dont il a pris le logo, s'il en a mélangé deux). */
const cleChoisie = (j: Journey): string | undefined => (j.identityChoice ? j.identityChoice.mix?.logo ?? j.identityChoice.key : undefined);
/** Le nom à écrire pour une planche : celui de sa marque aujourd'hui pour la planche choisie, le sien pour les autres. */
export function nomPourLaPlanche(j: Journey, key: string): string | undefined {
  return (key === cleChoisie(j) ? chosenRoute(j)?.name : undefined) ?? j.identities?.list.find((x) => x.key === key)?.name;
}

/** Le nom dessiné sur une esquisse ou un logo fini (un logo refait après un changement de nom porte le nouveau). */
export const nomDessine = (g: EtatGraphistes, numero: number): string => g.logos?.find((l) => l.numero === numero)?.nom ?? g.esquisses.find((e) => e.numero === numero)?.nom ?? g.nomDuDepart ?? g.nom;
/** Le numéro du logo que porte sa marque, s'il vient de ses esquisses. */
export function numeroDeSonLogo(j: Journey): number | undefined {
  const id = chosenRoute(j)?.board.images?.logo?.id;
  return id ? j.graphistes?.logos?.find((l) => l.assetId === id || l.detoureAssetId === id)?.numero : undefined;
}

/** La planche qui porte ce logo fini (son numéro), s'il a déjà été posé sur l'une d'elles. */
export function plancheDuLogo(j: Journey, numero: number): string | undefined {
  const l = j.graphistes?.logos?.find((x) => x.numero === numero && x.ok), ids = [l?.assetId, l?.detoureAssetId].filter(Boolean);
  return ids.length ? j.identities?.list.find((x) => ids.includes(x.board?.images?.logo?.id))?.key : undefined;
}

/**
 * Son logo est-il encore dessiné avec un autre nom que celui de sa marque ? Lu sur ses esquisses, sur sa planche, ou, pour un logo fait
 * hors de cette méthode, au journal des changements : le nom que la marque portait quand il a été créé. Un logo qu'il a voulu garder
 * tel quel n'est jamais montré du doigt.
 */
export function logoAuVieuxNom(projectId: string, j: Journey | null, b: Pick<Brand, "name" | "logo"> | null | undefined): { ecrit: string; nom: string; numero?: number } | null {
  const nom = b?.name?.trim();
  if (!nom || j?.keep.includes("logo")) return null;
  const route = j ? chosenRoute(j) : null, id = route?.board.images?.logo?.id;
  if (j && id) {
    const g = j.graphistes, numero = numeroDeSonLogo(j), ecrit = g && numero !== undefined ? nomDessine(g, numero) : j.identities?.list.find((x) => x.key === cleChoisie(j))?.name;
    return ecrit && !memeNomQue(ecrit, nom) ? { ecrit, nom, ...(numero !== undefined ? { numero } : {}) } : null;
  }
  const a = b?.logo?.assetId ? one<{ created_at: number }>("SELECT created_at FROM assets WHERE id=? AND project_id=?", b.logo.assetId, projectId) : undefined;
  const f = a ? one<{ ancien: string }>("SELECT ancien FROM faits_changes WHERE project_id=? AND quoi='marque' AND changed_at>? ORDER BY changed_at ASC LIMIT 1", projectId, a.created_at) : undefined;
  return f && !memeNomQue(f.ancien, nom) ? { ecrit: f.ancien, nom } : null;
}

/** Sa marque vient de changer de nom, avec SINA ou dans son onglet : l'identité choisie prend le nouveau, pour tout ce qui se créera ensuite. */
export function suivreLeNom(projectId: string, nouveau: string): void {
  for (const { id } of all<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=?", projectId)) {
    const j = journeyOf(id), c = j.identityChoice;
    if (!c || memeNomQue(chosenRoute(j)?.name, nouveau)) continue;
    const dOrigine = j.identities?.list.find((x) => x.key === (c.mix?.name ?? c.key))?.name;
    updateJourney(id, (x) => {
      const { name: _avant, ...edits } = x.identityChoice!.edits ?? {}, suite = memeNomQue(dOrigine, nouveau) ? edits : { ...edits, name: nouveau.trim() };
      const { edits: _e, ...choix } = x.identityChoice!;
      x.identityChoice = { ...choix, ...(Object.keys(suite).length ? { edits: suite } : {}) };
    });
  }
}

/** Ce que SINA doit savoir quand la marque change de nom : ce qui porte encore l'ancien, et comment le refaire. */
export const DIRE_LE_VIEUX_LOGO = (v: { ecrit: string; nom: string; numero?: number }): string =>
  `Son logo est dessiné avec « ${v.ecrit} », et sa planche aussi : ce sont des images, elles ne changent pas toutes seules. Dis-le-lui et propose de les refaire avec « ${v.nom} » en gardant l'idée de son logo (${v.numero !== undefined ? `logo.ameliorer, son logo est le ${v.numero}` : "logo.ameliorer si son logo vient de ses esquisses, sinon logo.pistes"}) ; la carte donne le prix.`;
