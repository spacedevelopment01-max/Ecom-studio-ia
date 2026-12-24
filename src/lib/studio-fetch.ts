/**
 * LES ÉCRITURES DU STUDIO (24 décembre 2026, le propriétaire devant un réglage qui se défaisait : « tu dois les trouver et les corriger tous »).
 * Une page se relit toute seule pendant que le client règle quelque chose. Une lecture partie avant son geste raconte l'état d'avant : arrivée après,
 * elle remettait l'ancien choix à l'écran. Chaque enregistrement se compte donc ici, à son départ et à sa fin ; `useApi` (ui.tsx) jette une lecture
 * qui en a croisé un, et la refait.
 */
let ecritures = 0, refus = 0;
const enVol = new Set<{ depuis: number; fin: Promise<unknown> }>();
/** Un enregistrement répond en moins d'une seconde. Au-delà, c'est une création qui dure : elle n'arrête pas les relectures de la page. */
const COURT = 3000;
export const nombreDEcritures = () => ecritures;
/** Le nombre d'enregistrements refusés ou perdus en route : le choix d'avant revient aussitôt à l'écran. */
export const nombreDeRefus = () => refus;
export const enregistrementEnCours = () => [...enVol].some((e) => Date.now() - e.depuis < COURT);
/** Attend que les enregistrements en cours aient répondu (jamais plus de `COURT`). */
export async function finDesEnregistrements() {
  while (enregistrementEnCours()) await Promise.race([Promise.allSettled([...enVol].map((e) => e.fin)), new Promise((r) => setTimeout(r, COURT / 8))]);
}
function noter(envoi: Promise<Response>): Promise<Response> {
  ecritures++;
  const e = { depuis: Date.now(), fin: Promise.resolve() as Promise<unknown> }, fini = () => { enVol.delete(e); ecritures++; };
  e.fin = envoi.then((r) => { if (!r?.ok) refus++; fini(); }, () => { refus++; fini(); });
  enVol.add(e);
  return envoi;
}

/** Réserver la preuve du relais au Studio qui a servi la page, y compris en cas de redirection. */
export function studioFetch(input: string | URL, init: RequestInit) {
  if (typeof document === "undefined" || ["GET", "HEAD", "OPTIONS"].includes((init.method ?? "GET").toUpperCase())) return fetch(input, init);
  const meta = document.head.querySelector<HTMLMetaElement>('meta[name="ecs-codespace"]');
  if (meta?.content && meta.dataset.origin === window.location.origin) {
    const url = new URL(input, window.location.href);
    if (url.origin === window.location.origin && /^\/(api|preview)\//.test(url.pathname)) {
      const headers = new Headers(init.headers);
      headers.set("x-ecs-codespace", meta.content);
      return noter(fetch(url.href, { ...init, headers, mode: "same-origin" }));
    }
  }
  return noter(fetch(input, init));
}
