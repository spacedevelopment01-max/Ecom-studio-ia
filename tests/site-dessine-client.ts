/**
 * LE CLIENT INVENTÉ ET LA TÂCHE DU SITE DESSINÉ, partagés par les essais (sans IA, sans navigateur) : un projet complet (marque, logo,
 * catalogue ou prestations, coordonnées), la vraie tâche du Studio lancée comme le fait le travailleur, un regard du navigateur imité. Chaque
 * fichier d'essai imite lui-même les images et les clés (`vi.mock`).
 */
import sharp from "sharp";
import { expect } from "vitest";
import type { repondre } from "./site-dessine-atelier";

process.env.STUDIO_SYNA_AGENT = "1";

const { runWithLang } = await import("@/lib/i18n-server"), { run, id, now, one } = await import("@/lib/db"), tr = await import("@/lib/ai/trace"), llm = await import("@/lib/ai/llm");
const J = await import("@/lib/syna-agent/dessin/job"), E = await import("@/lib/syna-agent/dessin/etat"), T = await import("@/lib/syna-agent/dessin/tools"), X = await import("@/lib/syna-agent/dessin/site"), Th = await import("@/lib/syna-agent/custom-theme/theme");
export { run, id, now, one, J, E, T, X, Th, tr, llm };
export const fr = <R,>(f: () => Promise<R>) => runWithLang({ ui: "fr", content: "fr" } as never, f);
export type Client = { pid: string; uid: string; cid: string };
export type ProduitInvente = { titre: string; prix: number; photo: boolean; famille: string; fiche?: string };
export const VAISSELLE: ProduitInvente[] = [{ titre: "Assiette plate", prix: 3200, photo: true, famille: "Table" }, { titre: "Bol du matin", prix: 2400, photo: true, famille: "Table" }, { titre: "Carafe", prix: 5800, photo: false, famille: "Service" }];

/** Un projet inventé, prêt pour son site : une boutique de vaisselle, ou une élagueuse. */
export async function client(services: boolean, produits: readonly ProduitInvente[] = VAISSELLE): Promise<Client> {
  const { account, project } = await import("./conversation209-fixtures"), { saveAsset } = await import("@/lib/library"), C = await import("@/lib/products/catalog"), { saveServices } = await import("@/lib/projects"), { setStep, updateJourney } = await import("@/lib/syna-agent/journey");
  const u = await account(), pid = await project(u, services ? "services" : "products"), image = async (nom: string, fond: string, role: string, origin = "upload") => (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 900, channels: 3, background: fond } }).png().toBuffer(), name: nom, mime: "image/png", role, origin } as never)).id;
  const logo = await image("logo.png", "#1b1a17", "logo", "generated");
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: services ? "Cimes" : "Tablée", tagline: "", positioning: "", palette: { primary: "#6B4A35", secondary: "#E9E1D6", accent: "#A4572F", light: "#FAF7F2", dark: "#221C18" }, fonts: { heading: "playfair_display_n4", body: "work_sans_n4" }, logo: { status: "generated", assetId: logo } }), pid);
  if (services) saveServices(pid, { services: [{ name: "Taille douce", description: "Une coupe légère, dans la forme de l'arbre.", duration: "2 h", price: "180 €" }, { name: "Abattage", description: "Démontage à la corde, par morceaux.", duration: "1 jour", price: "" }], area: "Tours, Amboise, Bléré", address: "", phone: "02 00 00 00 00", email: "bonjour@essai.test", hours: "Lundi au vendredi, 8 h - 18 h", bookingUrl: "", contactMode: "form" } as never);
  else for (const x of produits) C.createProduct(pid, { title: x.titre, price: x.prix, status: "active", images: x.photo ? [{ assetId: await image(`${x.titre}.png`, "#99aabb", "original", "generated"), alt: "" }] : [], categories: [x.famille], description_html: `<p>${x.fiche ?? "Tournée à la main, une par une."}</p>` } as never);
  run("UPDATE projects SET settings_json=json_set(COALESCE(settings_json,'{}'),'$.company',json(?)) WHERE id=?", JSON.stringify({ email: "bonjour@essai.test", shipping: "Expédié sous 48 h", returns: "Retour possible pendant 14 jours", legalName: "Essai", address: "1 rue de l'Essai, 37000 Tours", siret: "00000000000000", hebergeur: "Hébergeur d'essai, 1 rue du Serveur, 75000 Paris" }), pid);
  const cid = id();
  run("INSERT INTO agent_conversations(id,user_id,project_id,revision,state_json,created_at,updated_at) VALUES(?,?,?,0,'{}',?,?)", cid, u.id, pid, now(), now());
  updateJourney(cid, (x) => { x.siteFirst = true; for (const k of [0, 1, 2, 3, 4, 5]) setStep(x, k, "done"); });
  return { pid, uid: u.id, cid };
}
/** Une tâche du Studio, lancée comme le fait le travailleur ; ses appels sont faits par l'atelier d'essai. */
export async function tache<R = Record<string, any>>(c: Client, a: { phase: "dessins" | "pages" | "site" | "ajout"; change?: boolean; retouches?: string; ajout?: unknown; ajoutSeul?: boolean; enPlus?: unknown; fiches?: string[] }, atelier: Pick<ReturnType<typeof repondre>, "reponse">, o: { checkpoint?: Record<string, unknown>; capMicro?: number; annonceMicro?: number; compter?: (d: unknown) => number; jobId?: string; /** À chaque étape faite (pour couper en route). */ etape?: (k: string) => void } = {}): Promise<{ res: R; cp: Record<string, unknown>; jobId: string }> {
  const jobId = o.jobId ?? id(), payload = { projectId: c.pid, userId: c.uid, conversationId: c.cid, runId: `run-${jobId}`, capMicro: o.capMicro ?? 40_000_000, ...(o.annonceMicro ? { annonceMicro: o.annonceMicro } : {}), ...a };
  run("INSERT OR REPLACE INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)", jobId, c.uid, c.pid, J.SINA_DESSIN_JOB, "Essai", JSON.stringify(payload), "running", now(), now(), now());
  let cp: Record<string, unknown> = { ...o.checkpoint };
  const ctx = { job: { id: jobId, project_id: c.pid }, payload, get checkpoint() { return cp; }, save(k: string, v: unknown) { cp = { ...cp, [k]: v }; }, progress() {}, async step(k: string, f: () => Promise<unknown>) { if (k in cp) return cp[k]; const v = await tr.withTrace({ jobId, projectId: c.pid, step: k }, f); cp = { ...cp, [k]: v === undefined ? null : JSON.parse(JSON.stringify(v)) }; o.etape?.(k); return cp[k]; } } as never;
  llm.mesureDesAppels.compter = o.compter ?? (() => 4_000); llm.mesureDesAppels.repondre = atelier.reponse;
  try { const res = await fr(() => tr.withTrace({ jobId, projectId: c.pid, costCapMicro: payload.capMicro, ...(o.annonceMicro ? { annonceMicro: o.annonceMicro } : {}) }, () => J.runDessinJob(ctx))) as R; run("UPDATE jobs SET status='done', result=?, finished_at=?, checkpoint=? WHERE id=?", JSON.stringify(res), now(), JSON.stringify(cp), jobId); return { res, cp, jobId }; }
  catch (e) { run("UPDATE jobs SET status='failed', error=?, finished_at=?, checkpoint=? WHERE id=?", String((e as Error).message).slice(0, 400), now(), JSON.stringify(cp), jobId); throw e; }
  finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; }
}
/** Une page entière dans un message d'erreur est illisible : on vérifie seulement ce qui y est. */
export const contient = (html: string, l: string[]) => expect(l.filter((x) => !html.replace(/[\u00a0\u202f]/g, " ").includes(x))).toEqual([]);
export const outil = (c: Client) => ({ user: one("SELECT * FROM users WHERE id=?", c.uid), projectId: c.pid, conversationId: c.cid, runId: `run-${id()}`, attachment: () => null }) as never;
export const page = async (haut: number) => sharp({ create: { width: 390, height: haut, channels: 3, background: "#ddd" } }).jpeg().toBuffer();
/** Le regard du navigateur, imité : aucun défaut mesuré, une vue de chaque page. */
export const sansDefaut = async (html: string, pages: readonly string[]) => ({ defauts: [], vues: (await Promise.all(pages.flatMap((p) => (["téléphone", "ordinateur"] as const).map(async (ecran) => ({ page: p, ecran, image: await page(1200), parties: [...html.matchAll(new RegExp(`data-ct="(s[0-9a-f]{8})"`, "g"))].slice(0, 2).map((m, i) => ({ uid: m[1], haut: i * 300, hauteur: 300 })) }))))) });
X.siteDessineDeps.controler = sansDefaut as never;
X.siteDessineDeps.image = (async () => ({ statut: "passe", avant: null, note: null, seuil: 70, compares: 0, nonCompares: 0, changements: [] })) as never;
