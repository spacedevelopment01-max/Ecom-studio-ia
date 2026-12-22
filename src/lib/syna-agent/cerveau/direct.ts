/**
 * CE QUE SINA EST EN TRAIN D'ÉCRIRE (22 décembre 2026). Une réponse réfléchie prend de dix à trente secondes : sans rien à
 * lire, le client se demande si elle est là. Sa réponse s'affiche donc au fur et à mesure qu'elle l'écrit, comme dans une
 * vraie conversation. Le texte en cours vit à part (`syna_direct`), jamais dans le fil : il s'efface dès que la réponse
 * entière est enregistrée, et une coupure ne laisse rien derrière elle.
 */
import { one, run } from "../../db";

/** Assez souvent pour paraître fluide, assez peu pour ne pas fatiguer la base. */
export const RYTHME_MS = 250;

/** Ce qui peut déjà se lire : sans la liste des boutons, ni une balise à moitié écrite. */
export function dejaLisible(texte: string): string {
  const boutons = texte.search(/<boutons>/i), net = boutons >= 0 ? texte.slice(0, boutons) : texte.replace(/<\/?[a-z]{0,8}$/i, "");
  return net.replace(/<\/?boutons>/gi, "").trimEnd();
}

/** Garde ce qu'elle écrit, au plus une fois toutes les `RYTHME_MS`. */
export function ecrireEnDirect(runId: string, maintenant: () => number = Date.now): (texte: string) => void {
  let dernier = 0, vu = "";
  return (texte) => {
    const n = maintenant();
    if (n - dernier < RYTHME_MS) return;
    const lisible = dejaLisible(texte);
    if (!lisible || lisible === vu) return;
    dernier = n; vu = lisible;
    run("INSERT INTO syna_direct(run_id,texte,updated_at) VALUES(?,?,?) ON CONFLICT(run_id) DO UPDATE SET texte=excluded.texte, updated_at=excluded.updated_at", runId, lisible, n);
  };
}
export const finDuDirect = (runId: string): void => { run("DELETE FROM syna_direct WHERE run_id=?", runId); };
export const enDirect = (runId: string): string => one<{ texte: string }>("SELECT texte FROM syna_direct WHERE run_id=?", runId)?.texte ?? "";
