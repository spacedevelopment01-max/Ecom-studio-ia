/**
 * CHAQUE ONGLET RÉPOND, À CHAQUE ÉTAPE (22 décembre 2026, le propriétaire : « chaque onglet dans le studio doit fonctionner »). Tout ce que les
 * écrans du Studio vont lire en s'ouvrant est demandé pour de vrai, comme le ferait son navigateur : sa session, ses droits, son projet du moment.
 * Une réponse en erreur ici, c'est un onglet cassé chez lui. Les adresses viennent des écrans eux-mêmes : une nouvelle s'ajoute toute seule à la
 * liste de ce qui doit être couvert.
 */
import fs from "node:fs";
import path from "node:path";
import { id, now, run } from "@/lib/db";
import { sha256 } from "@/lib/secrets";

const RACINE = path.join(__dirname, "..", "src");
/** Ce que chaque onglet lit en s'ouvrant. « services » ou « produits » : l'onglet n'existe que pour eux. */
const LUES: { onglet: string; pour?: "services" | "produits"; adresses: string[] }[] = [
  { onglet: "Tableau de bord", adresses: ["", "/fiche", "/entreprise", "/messages", "/jobs", "/subscription", "/marketing-strategy", "/partout", "/plans", "/memory", "/campagne-de-saison", "/bilan-annee", "/bilan-annee?annee=1", "/declarations"] },
  { onglet: "Activité", adresses: ["/prestations", "/prestations-en-plus", "/site-publication/a-jour", "/product/variant-photo"] },
  { onglet: "Stratégie", adresses: ["/angles", "/marketing-strategy"] },
  { onglet: "Marque", adresses: ["/brand/sheet", "/brand/impact", "/brand/logo", "/files?role=lifestyle", "/wording"] },
  { onglet: "Boutique", adresses: ["/dessins", "/custom-theme/info", "/custom-theme/edit", "/custom-theme/edit?quoi=sections", "/theme", "/theme/pages", "/theme/custom", "/theme/export/status?platform=shopify&k=0", "/site-publication", "/site-publication/a-jour", "/assistante", "/relecture"] },
  { onglet: "Catalogue", pour: "produits", adresses: ["/products", "/products?archives=1", "/products/stores", "/products/liste", "/catalog"] },
  { onglet: "Contenus", adresses: ["/contenus"] },
  { onglet: "Carte", pour: "services", adresses: ["/carte", "/carte?archives=1"] },
  { onglet: "Biens", pour: "services", adresses: ["/biens", "/biens?archives=1"] },
  { onglet: "Réalisations", pour: "services", adresses: ["/realisations", "/realisations?archives=1"] },
  { onglet: "Rendez-vous", pour: "services", adresses: ["/rendez-vous?du=2027-01-04&au=2027-01-10"] },
  { onglet: "Gestion", adresses: ["/gestion", "/carnet", "/assistante"] },
  { onglet: "Imprimés", adresses: ["/imprimes"] },
  { onglet: "Atelier", adresses: ["/atelier", "/files?role=&atelier=1"] },
  { onglet: "Images", adresses: ["/images", "/images/v2", "/images/art-direction", "/jobs?type=image.ai_post"] },
  { onglet: "Vidéos", adresses: ["/videos/v2", "/videos/bank", "/videos/journal", "/videos/creative-memory", "/creative/video", "/files?role=video&latest=1"] },
  { onglet: "Publications", adresses: ["/social/v2", "/social/v2?from=0&to=4000000000000", "/social/v2/autopilot", "/social/v2/autopilot?preview=week&perDay=1&goal=convert&commercial=30&lang=fr", "/posts", "/fiche-google"] },
  { onglet: "Calendrier", adresses: ["/calendrier"] },
  { onglet: "Publicités", adresses: ["/campaigns", "/campaigns/draft", "/campaigns/v2", "/ads/docs"] },
  { onglet: "Blog", adresses: ["/blog", "/blog?trash=1", "/blog/topics", "/content/v2?lang=fr"] },
  { onglet: "Demandes prêtes", adresses: ["/demandes-pretes", "/prompt-ideas"] },
  { onglet: "Fichiers", adresses: ["/files", "/files?role=logo"] },
];
/** Hors d'un projet : la barre, les notifications, les connexions, le ciel. */
const AUTOUR = ["/api/me", "/api/projects", "/api/notifications", "/api/calls", "/api/theme-demos", "/api/ciel"];

/** Ce qui n'existe pas encore se dit ainsi, et l'écran ne le demande qu'une fois que ça existe : ce n'est pas une panne. */
const PAS_ENCORE = [/\/prestations : 404 .*no_booking/, /\/theme\/pages : 409 .*Aucune boutique/, /\/theme\/export\/status\?.* : 404 .*Aucune boutique/, /\/calendrier : 404 .*Aucun calendrier/];

const routeDe = (adresse: string): string => { const d = path.join(RACINE, "app/api", adresse.replace(/^\/api\//, "").replace(/\?.*$/, "")); return path.join(d, "route.ts"); };
async function lire(adresse: string, fichier: string, params: Record<string, string>): Promise<string | null> {
  if (!fs.existsSync(fichier)) return `${adresse} : cette adresse n'existe pas`;
  const { GET } = (await import(/* @vite-ignore */ fichier)) as { GET?: (r: Request, c: { params: Promise<Record<string, string>> }) => Promise<Response> };
  if (!GET) return `${adresse} : cette adresse ne se lit pas`;
  const r = await GET(new Request(`https://studio.test${adresse}`, { headers: { host: "studio.test" } }), { params: Promise.resolve(params) });
  if (r.status < 400) { if (/json/.test(r.headers.get("content-type") ?? "")) JSON.parse(await r.text()); return null; }
  return `${adresse} : ${r.status} ${(await r.text()).slice(0, 220)}`;
}

/** Sa session, comme après sa connexion. Le jeton est rendu : l'essai le pose dans ses « cookies ». */
export function ouvrirSaSession(userId: string): string {
  const jeton = id();
  run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jeton), userId, now() + 3_600_000, now());
  return jeton;
}
/** Ouvre tous ses onglets. Rend ce qui n'a pas répondu ; vide : tout marche. */
export async function ongletsEnPanne(projectId: string, business: "services" | "products"): Promise<string[]> {
  const pannes: string[] = [];
  for (const o of LUES) {
    if (o.pour && o.pour !== (business === "services" ? "services" : "produits")) continue;
    for (const a of new Set(o.adresses)) {
      const p = await lire(`/api/projects/${projectId}${a}`, routeDe(`/api/projects/[id]${a}`), { id: projectId }).catch((e) => `${a} : ${String((e as Error)?.stack ?? e).slice(0, 400)}`);
      if (p && !PAS_ENCORE.some((x) => x.test(p))) pannes.push(`${o.onglet} › ${p}`);
    }
  }
  for (const a of [...AUTOUR, `/api/connections?project=${projectId}`, `/api/ciel/projet?projet=${projectId}`]) { const p = await lire(a, routeDe(a), {}).catch((e) => `${a} : ${String((e as Error)?.stack ?? e).slice(0, 400)}`); if (p) pannes.push(`Autour › ${p}`); }
  return pannes;
}

/** Les adresses que les écrans lisent d'eux-mêmes et que la liste ci-dessus oublierait. */
export function adressesOubliees(): string[] {
  const dossier = path.join(RACINE, "components/studio"), lues = new Set([...LUES.flatMap((o) => o.adresses.map((a) => a.replace(/\?.*$/, ""))), ...AUTOUR.map((a) => a.replace(/^\/api/, "@"))]);
  const vues = new Set<string>();
  const visiter = (d: string) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) visiter(p); else if (/\.tsx?$/.test(f.name)) for (const m of fs.readFileSync(p, "utf8").matchAll(/useApi(?:<[^;]*?>)?\(\s*(?:[^`"'\n]*\?\s*)?[`"]\/api\/([^`"?]*)/g)) vues.add(m[1]); } };
  visiter(dossier);
  return [...vues].map((a) => (/^projects\/\$\{[^}]+\}/.test(a) ? a.replace(/^projects\/\$\{[^}]+\}/, "") : `@/${a}`)).filter((a) => !a.includes("${") && !lues.has(a) && !["@/connections", "@/ciel/projet"].includes(a)).sort();
}
