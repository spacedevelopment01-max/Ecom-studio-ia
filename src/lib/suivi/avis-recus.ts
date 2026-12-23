/**
 * LES AVIS QU'IL A REÇUS (23 décembre 2026, engagement 12) : ceux qu'il a collés depuis sa fiche Google, et les personnes de son carnet dont il
 * a noté « a laissé un avis ». La même personne, présente des deux côtés, ne compte qu'une fois. Google n'est pas relié au Studio : le compte
 * ne dit donc que ce qu'il a donné, et sa source l'écrit. Rien de noté depuis le début : `null`, jamais un zéro qui aurait l'air vrai.
 */
import { carnet } from "./carnet";
import { avisGardes } from "./fiche-google";

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim();
/** « Julie Martin » et « Julie M. » : le prénom, et l'initiale du nom quand les deux en donnent un. */
const memePersonne = (a: string, b: string): boolean => {
  const [p1, ...n1] = plat(a).split(" "), [p2, ...n2] = plat(b).split(" ");
  return !!p1 && p1 === p2 && (!n1.length || !n2.length || (n1.at(-1)!.length === 1 || n2.at(-1)!.length === 1 ? n1.at(-1)![0] === n2.at(-1)![0] : n1.join(" ") === n2.join(" ")));
};

export function avisRecus(projectId: string, a: number, b: number): number | null {
  const colles = avisGardes(projectId).map((x) => ({ nom: x.auteur, at: x.colle }));
  const notes = carnet(projectId).filter((x) => x.avis_recu_at).map((x) => ({ nom: x.nom, at: x.avis_recu_at! }));
  if (!colles.length && !notes.length) return null;
  const dedans = (x: { at: number }) => x.at >= a && x.at < b;
  // Collé en décembre et noté en janvier : c'est le même avis, compté au premier des deux.
  return colles.filter((c) => dedans(c) && !notes.some((n) => memePersonne(n.nom, c.nom) && n.at < c.at)).length + notes.filter((n) => dedans(n) && !colles.some((c) => memePersonne(n.nom, c.nom) && c.at <= n.at)).length;
}
