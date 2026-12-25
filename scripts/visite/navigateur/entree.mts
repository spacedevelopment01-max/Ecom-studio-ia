/**
 * LE STUDIO DANS LA PAGE (24 décembre 2026). Les vraies routes du Studio et sa vraie base (SQLite) tournent à côté de l'écran, dans un fil à part : ce que l'on
 * change dans la visite s'enregistre, se relit, et se retrouve la fois d'après, comme en vrai. Rien ne part nulle part. Ce qui demande l'IA, un travail
 * d'image ou un autre site est refusé avec un mot, et rien n'en reste dans la base.
 */
import { ROUTES } from "./routes.gen.mts";
import { currentUser } from "@/lib/auth";
import { db, one } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { dashboardOf } from "@/lib/syna-agent/dashboard";
import { suiviDuProjet } from "@/lib/syna-agent/rendez-vous";
import { saisonDuProjet } from "@/lib/saison/campagnes";
import { loadProject } from "@/lib/projects";
import { nouveautesVues } from "@/lib/ciel/nouveautes-vues";
import { anniversaire, eclatDuSite, vieDuProjet } from "@/lib/ciel/vie";
import { empreintesDuSite, versionPreparee } from "@/lib/syna-agent/custom-theme/edition";
declare const globalThis: any;
const G = globalThis;

const table = ROUTES.map(([motif, r]) => { const cles: string[] = []; const re = new RegExp("^" + motif.replace(/\[\.\.\.(\w+)\]|\[(\w+)\]/g, (_, a, b) => { cles.push(a ? "..." + a : b); return a ? "(.+)" : "([^/]+)"; }) + "/?$"); return { motif, r, re, cles }; }).sort((a, b) => a.cles.length - b.cles.length || b.motif.length - a.motif.length);

export const MOTS = {
  creation: "Cette création se fait dans le vrai Studio. Ici, tout le reste s'enregistre.",
  sina: "SINA ne répond pas dans cette visite, seulement dans le vrai Studio. Tout le reste s'enregistre ici.",
};
const json = (v: unknown, status: number, h: Record<string, string> = {}) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", ...h } });

/** Une demande au vrai code. Un travail de fond lancé par elle n'aurait personne pour le finir : la demande est refusée, et tout ce qu'elle a écrit défait. */
async function demande(url: string, o: { method?: string; headers?: [string, string][]; body?: BodyInit | null }): Promise<Response> {
  const u = new URL(url), m = (o.method ?? "GET").toUpperCase(), t = table.find((x) => x.re.test(u.pathname) && x.r[m]);
  if (!t) return json({ error: "absente" }, 404, { "x-absente": "1" });
  const v = t.re.exec(u.pathname)!, params: Record<string, unknown> = {};
  t.cles.forEach((k, i) => { const x = decodeURIComponent(v[i + 1]); if (k.startsWith("...")) params[k.slice(3)] = x.split("/"); else params[k] = x; });
  const q = new Request(u.href, { method: m, headers: new Headers(o.headers), body: m === "GET" || m === "HEAD" ? undefined : o.body });
  if (m === "GET") return await t.r.GET(q, { params: Promise.resolve(params) }) as Response;
  const base = db() as any; base.debut(); const avant = one<{ n: number }>("SELECT COALESCE(MAX(rowid),0) n FROM jobs")!.n; let r: Response;
  try { r = await t.r[m](q, { params: Promise.resolve(params) }); } catch (e) { base.fin(false); throw e; }
  const lances = db().prepare("SELECT id FROM jobs WHERE rowid > ?").all(avant) as { id: string }[];
  if (lances.length) {
    const texte = await r.clone().text().catch(() => "");
    if (r.status === 202 || /"job(?:s|Id|Ids)?":/.test(texte) || lances.some((j) => texte.includes(j.id))) { base.fin(false); return json({ error: /^\/api\/syna\//.test(u.pathname) ? MOTS.sina : MOTS.creation }, 409); }
    db().prepare("DELETE FROM jobs WHERE rowid > ?").run(avant);
  }
  base.fin(r.status < 500); return r;
}

/** Le tableau de bord, comme l'écrit la page du serveur (src/app/studio/[projectId]/[tab]/page.tsx). */
async function tableau(projet: string, lang: "fr" | "en") {
  const user = await currentUser(), data = user && one("SELECT 1 FROM projects WHERE id=? AND user_id=?", projet, user.id) ? dashboardOf(projet) : null;
  if (!user || !data) return null;
  const dans = <T,>(f: () => T) => runWithLang({ ui: lang, content: lang }, f);
  const suivi = data.building ? null : await dans(() => suiviDuProjet(projet)), saison = data.building ? null : dans(() => saisonDuProjet(loadProject(projet)));
  const v = vieDuProjet(projet), a = v ? anniversaire(v.creeLe) : null;
  return { data, suivi, saison, vie: v && a ? { ...v, eclat: eclatDuSite(v.activite), annees: a.annees, anniversaireCetteSemaine: a.cetteSemaine, prochainAnniversaire: a.prochain } : null, nouveautes: nouveautesVues(user.id) };
}
/** Les valeurs telles que React les écrit dans ses réponses de page. */
const pourReact = (x: unknown): unknown => (x === undefined ? "$undefined" : typeof x === "string" ? (x.startsWith("$") ? "$" + x : x) : x instanceof Date ? "$D" + x.toJSON() : Array.isArray(x) ? x.map(pourReact) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, pourReact(y)])) : typeof x === "number" && !Number.isFinite(x) ? (Number.isNaN(x) ? "$NaN" : x > 0 ? "$Infinity" : "$-Infinity") : x);

/* ---- La mémoire de l'appareil : la base et les fichiers ajoutés, gardés d'une visite à l'autre. */
const RANGEMENT = "studio-visite";
const ouvrirRangement = () => new Promise<IDBDatabase>((oui, non) => { const r = indexedDB.open(RANGEMENT, 1); r.onupgradeneeded = () => r.result.createObjectStore("etat"); r.onsuccess = () => oui(r.result); r.onerror = () => non(r.error); });
const ranger = async (quoi: Record<string, unknown> | null) => { const d = await ouvrirRangement(); await new Promise<void>((oui, non) => { const t = d.transaction("etat", "readwrite"), e = t.objectStore("etat"); if (!quoi) e.clear(); else for (const [k, v] of Object.entries(quoi)) e.put(v, k); t.oncomplete = () => oui(); t.onerror = t.onabort = () => non(t.error); }).finally(() => d.close()); };
const relire = async (cle: string) => { const d = await ouvrirRangement(), v = await new Promise<any>((oui) => { const r = d.transaction("etat").objectStore("etat").get(cle); r.onsuccess = () => oui(r.result); r.onerror = () => oui(undefined); }); d.close(); return v; };

/** L'export referme les instructions préparées et oublie nos fonctions : elles se reposent. */
const exporter = (): Uint8Array => { const b = G.__baseSql.export(); G.__reposer?.(); return b; };
// Garder referme et rouvre la base : jamais au milieu d'une demande, toujours à son tour dans la file.
let version = "", attente: ReturnType<typeof setTimeout> | null = null, ecrite = false, faits: string[] = [], ranges = new Map<string, Uint8Array>();
const garder = async () => {
  if (attente) clearTimeout(attente);
  attente = null; if (!ecrite) return; ecrite = false;
  // Les photos ajoutées ne se rangent de nouveau que si l'une a changé.
  const F: Map<string, Uint8Array> = G.__fichiers, ajoutes = new Map([...F].filter(([k]) => k.startsWith("/studio/data/") && !G.__lus?.has(k))), memes = ajoutes.size === ranges.size && [...ajoutes].every(([k, v]) => ranges.get(k) === v);
  await ranger({ visite: { version, le: Date.now(), base: exporter(), faits }, ...(memes ? {} : { fichiers: [...ajoutes] }) }).then(() => { ranges = ajoutes; }, () => {});
};

type Ouvrir = { version: string; instant: number; temoin: Record<string, string>; env: Record<string, string>; fichiers: Record<string, string> };
async function ouvrir(o: Ouvrir) {
  version = o.version;
  const garde = await relire("visite").catch(() => undefined), reprise = garde?.version === version ? garde : null;
  // La même journée pour l'exemple ; une visite reprise continue là où elle s'était arrêtée.
  const D = Date, debut = D.now(), depart = Math.max(o.instant, reprise ? reprise.le + 60_000 : 0), maintenant = () => depart + D.now() - debut;
  G.Date = new Proxy(D, { construct: (t, a, n) => Reflect.construct(t, a.length ? a : [maintenant()], n === G.Date ? t : n), apply: () => new D(maintenant()).toString(), get: (t, k) => (k === "now" ? maintenant : Reflect.get(t, k)) });
  faits = reprise?.faits ?? []; const photos: [string, Uint8Array][] = reprise ? (await relire("fichiers").catch(() => undefined)) ?? [] : [];
  G.__fichiers ??= new Map(); for (const [k, v] of photos) G.__fichiers.set(k, v); ranges = new Map(photos);
  G.__fichiersDuClient = o.fichiers;
  for (const k of Object.keys(o.fichiers)) if (!G.__depot.has(k)) G.__depot.set(k, 1);
  const SQL = await G.__moteur(); G.__baseSql = reprise ? new SQL.Database(reprise.base) : await G.__baseDeDepart(SQL); G.__temoins = new Map(Object.entries(o.temoin)); Object.assign(process.env, o.env);
  G.__baseTouchee = () => { ecrite = true; attente ??= setTimeout(() => void enFile(garder), 700); };
  db();
  // La version prête du site a été préparée par un autre serveur (une autre adresse) : rien n'a changé, elle est à jour.
  if (!reprise) for (const p of db().prepare("SELECT id FROM projects").all() as { id: string }[]) { const v = versionPreparee(p.id); if (v && !v.aJour && !v.retouche) { const l = db().prepare("SELECT rowid r, value v FROM memory WHERE project_id=? AND value LIKE '%\"empreinte\"%' AND value LIKE '%\"versionId\"%'").all(p.id) as { r: number; v: string }[]; for (const x of l) db().prepare("UPDATE memory SET value=? WHERE rowid=?").run(JSON.stringify({ ...JSON.parse(x.v), ...empreintesDuSite(p.id) }), x.r); } }
  ecrite = false; if (attente) { clearTimeout(attente); attente = null; }
  return { ouvert: !!(await currentUser()), reprise: !!reprise, maintenant: Date.now() };
}

// Un dessin (SVG) ne se rend que dans la page : elle le fait, et renvoie l'image.
const aides = new Map<number, (b: ImageBitmap | null) => void>(); let nAide = 0;
G.__rasteriser = (svg: string, densite: number) => new Promise<ImageBitmap>((oui, non) => { const n = ++nAide; aides.set(n, (b) => (b ? oui(b) : non(new Error("dessin illisible")))); G.postMessage({ aide: n, svg, echelle: densite / 72 }); });

let file: Promise<unknown> = Promise.resolve();
const enFile = <T,>(f: () => Promise<T>) => { const r = file.then(f); file = r.catch(() => null); return r; };
G.onmessage = (e: MessageEvent) => {
  const { n, quoi, ...o } = e.data as { n: number; quoi: string } & Record<string, any>;
  if (quoi === "aide") { aides.get(n)?.(o.image ?? null); aides.delete(n); return; }
  const rendre = (v: unknown, t: Transferable[] = []) => G.postMessage({ n, ...(v as object) }, t);
  void enFile(async () => {
    if (quoi === "ouvrir") return rendre(await ouvrir(o as unknown as Ouvrir));
    if (quoi === "tableau") { const t = await tableau(o.projet, o.lang === "en" ? "en" : "fr"); return rendre({ props: t ? JSON.stringify(pourReact(t)) : null }); }
    if (quoi === "remettre") { if (attente) clearTimeout(attente); attente = null; ecrite = false; await ranger(null); return rendre({ fait: true }); }
    if (quoi === "garder") { await garder(); return rendre({ fait: true }); }
    if (quoi === "lus") return rendre({ lus: [...G.__lus], absents: [...(G.__fichiersAbsents ?? [])] });
    // Refait à la réouverture, alors qu'il avait eu le temps d'être rangé : une fois suffit.
    if (o.cle && faits.includes(o.cle)) return rendre({ status: 204, headers: [], corps: new ArrayBuffer(0) });
    const r = await demande(o.url, o), corps = await r.arrayBuffer();
    // « Enregistré » veut dire rangé pour de bon : la page peut se fermer aussitôt après (un réglage changé, la page rechargée tout de suite, et il était perdu).
    if (o.cle) { faits = [...faits, o.cle as string].slice(-40); await garder(); }
    rendre({ status: r.status, headers: [...r.headers], corps }, [corps]);
  }).catch((x) => rendre({ erreur: String(x?.stack ?? x).slice(0, 600) }));
};
