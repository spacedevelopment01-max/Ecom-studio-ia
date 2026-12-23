/**
 * QUEL PRODUIT, AVEC QUELLE VRAIE PHOTO (23 décembre 2026, vu sur le Studio d'essai). Une boutique de quatre produits et treize photos : le
 * client acceptait le prix d'une scène, puis elle échouait (« il faut une photo de votre produit »). Personne ne disait lequel montrer, et une
 * photo envoyée à SINA ou au Catalogue n'était jamais prise. Pire, dès qu'un modèle vidéo était branché, l'IA inventait le produit. Ici le
 * devis, l'accord, la tâche et la relecture sont les vrais ; seuls les fournisseurs sont joués par la doublure : aucun appel, aucune dépense.
 */
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/atelier", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

const session = vi.hoisted(() => ({ user: null as never as { id: string } }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => session.user, currentUser: async () => session.user }));

process.env.OPENAI_API_KEY = "doublure"; process.env.ANTHROPIC_API_KEY = "doublure"; process.env.DOUBLURE_IMAGE_MS = "0";
const vrai = globalThis.fetch;
// @ts-expect-error module d'essai, sans types
await import("../scripts/essai-client/doublure.mjs");
const doublure = globalThis.fetch, envois: { chemin: string; prompt: string; images: Buffer[] }[] = [];
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input instanceof Request ? input.url : input)).pathname;
  if (/\/images\/(edits|generations)$/.test(url)) {
    const f = init?.body instanceof FormData ? init.body : null, c = f ? Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string")) : JSON.parse(String(init?.body));
    envois.push({ chemin: url, prompt: c.prompt, images: f ? await Promise.all([...f.entries()].filter(([k]) => /^image/.test(k)).map(async ([, v]) => Buffer.from(await (v as File).arrayBuffer()))) : [] });
  }
  return doublure(input, init);
};
afterAll(() => { globalThis.fetch = vrai; for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DOUBLURE_IMAGE_MS", "PROVIDER_VERTEX_APIKEY"]) delete process.env[k]; });

const { createUser } = await import("@/lib/auth");
const { all, run } = await import("@/lib/db");
const { grantProjectPlan } = await import("@/lib/project-subscriptions");
const { seedImageFixture } = await import("./image-v2-fixtures");
const { saveAsset } = await import("@/lib/library");
const { createProduct } = await import("@/lib/products/catalog");
const { setJsonSetting, setSetting } = await import("@/lib/settings");
const { getJob, JobContext } = await import("@/lib/jobs");
const { runForUser } = await import("@/lib/ai/access");
const { withTrace } = await import("@/lib/ai/trace");
const { runWithLang } = await import("@/lib/i18n-server");
const { handlers } = await import("../worker/handlers");
const { accepterConditions } = await import("@/lib/atelier/service");
const { mesCreations } = await import("@/lib/atelier/journal");
const { loadProject } = await import("@/lib/projects");
const { devisVideoGuidee } = await import("@/lib/video-v2/guided-quote");
const { lienVideoGuidee, modeleVideo, reglagesDuModele } = await import("@/lib/atelier/modeles-videos");
const { safeShotSource } = await import("@/lib/video-v2/three-scenes");
const { subjectOptions } = await import("@/lib/creative-subject");
const { produitsMontrables } = await import("@/lib/atelier/produits");
const images = await import("@/app/api/projects/[id]/images/v2/route"), atelier = await import("@/app/api/projects/[id]/atelier/route"), fichiers = await import("@/app/api/projects/[id]/files/route");
setSetting("ai.prices.checkedAt", String(Date.now()));
setSetting("suivi.studioPhoto", "0");
beforeEach(() => { envois.length = 0; delete process.env.PROVIDER_VERTEX_APIKEY; setJsonSetting("ai.media.models", {}); });

const fr = <T,>(f: () => T): T => runWithLang({ ui: "fr", content: "fr" }, f);
const jpeg = (couleur: string) => sharp({ create: { width: 900, height: 1100, channels: 3, background: couleur } }).jpeg().toBuffer();
/** La photo envoyée au modèle d'images : rouge, verte ou bleue, pour savoir de quel produit elle est. */
const teinte = async (b: Buffer) => { const [r, v, bl] = (await sharp(b).stats()).channels.map((c) => c.mean); return r > v && r > bl ? "rouge" : v > bl ? "verte" : "bleue"; };

async function boutique() {
  const u = await createUser(`produits-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
  const pid = seedImageFixture(u.id, "cosmetic"); grantProjectPlan(pid, "dominer"); accepterConditions(u.id);
  // La mise en place pose des photos déjà triées : on part d'un projet sans aucune image, comme un nouveau client.
  run("UPDATE assets SET deleted_at=? WHERE project_id=? AND kind='image'", Date.now(), pid);
  const ctx = { params: Promise.resolve({ id: pid }) }, lire = async (r: Response) => ({ statut: r.status, ...(await r.json()) });
  const deposer = async (couleur: string, o: { role?: string; origin?: "upload" | "import"; meta?: Record<string, unknown> } = {}) => saveAsset({ userId: u.id, projectId: pid, data: await jpeg(couleur), name: "photo.jpg", mime: "image/jpeg", role: o.role ?? "original", origin: o.origin ?? "upload", ...(o.meta ? { meta: o.meta } : {}) });
  const fiche = async (title: string, couleur: string | null) => { const a = couleur ? await deposer(couleur, { role: "catalog-original", origin: "import" }) : null; return createProduct(pid, { title, status: "active", price: 3900, images: a ? [{ assetId: a.id, alt: title }] : [] }); };
  const etat = async () => lire(await atelier.GET(new Request("http://localhost", { headers: { "accept-language": "fr" } }), ctx));
  const poster = async (b: object) => lire(await images.POST(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), ctx));
  /** Le même trajet que l'écran : devis, accord, puis la vraie tâche. */
  const scene = async (o: { topic?: string; produit?: string; horsAtelier?: true } = {}) => {
    const operationId = crypto.randomUUID(), request = { kind: "usage_scene", aspect: "4:5", ...(o.topic ? { topic: o.topic } : {}), count: 1, allowGenerate: true, noStock: true, ...(o.horsAtelier ? {} : { atelier: { mode: "ensemble", ...(o.produit ? { produit: o.produit } : {}) } }) };
    const q = await poster({ action: "quote", operationId, request });
    if (q.statut !== 200) return q;
    const l = await poster({ action: "generate", operationId, request, approvalToken: q.approvalToken, confirmation: true }); expect(l.statut, l.error).toBe(200);
    const j = getJob(l.jobId)!, p = JSON.parse(j.payload);
    await fr(() => runForUser(u.id, () => withTrace({ jobId: j.id, projectId: pid, costCapMicro: p.costCapMicro, annonceMicro: p.annonceMicro }, () => handlers[j.type](new JobContext(j))), "normal", pid));
    return q;
  };
  const taches = () => all<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=?", pid)[0].n;
  return { u, pid, ctx, deposer, fiche, etat, scene, taches };
}

describe("la scène montre le bon produit, avec sa vraie photo", () => {
  it("plusieurs produits au Catalogue : celui qu'il choisit part avec SA photo et son nom, jamais celle d'un autre", async () => {
    const magasin = async () => { const b = await boutique(), lampe = await b.fiche("Lampe Alba", "#c0392b"), vase = await b.fiche("Vase Ondine", "#27ae60"), banc = await b.fiche("Banc Tilleul", null); return { ...b, lampe, vase, banc }; };
    // Une boutique neuve à chaque fois : la doublure rend toujours la même composition, et le Studio refuse deux images trop proches.
    for (const [cle, nom, couleur, mots] of [["vase", "Vase Ondine", "verte", null], ["lampe", "Lampe Alba", "rouge", null], ["vase", "Vase Ondine", "verte", "le vase ondine sur une cheminée"]] as const) {
      const b = await magasin(), e = await b.etat(); envois.length = 0;
      // Seuls ceux qui ont leur photo se proposent, le premier d'office ; rien ne manque.
      expect(e.produits.map((x: { key: string; nom: string }) => [x.key, x.nom])).toEqual([[b.lampe.id, "Lampe Alba"], [b.vase.id, "Vase Ondine"]]);
      expect(e.photoManquante).toBeNull();
      // Choisi à l'écran ; ou nommé par ses mots, pour SINA et l'onglet Images, qui n'ont pas la liste sous les yeux.
      expect((await b.scene(mots ? { topic: mots, horsAtelier: true } : { topic: "sur une table en bois clair", produit: b[cle].id })).statut).toBe(200);
      expect(envois.map((x) => x.chemin)).toEqual(["/v1/images/edits"]);
      expect(await teinte(envois[0].images[0]), nom).toBe(couleur);
      expect(envois[0].prompt).toContain(nom);
      if (!mots) expect(mesCreations(b.pid).map((c) => c.status)).toEqual(["ok"]);
    }
    // Sans rien de clair, ou sans photo : c'est dit avant tout prix, et rien ne part.
    const b = await magasin(); envois.length = 0;
    expect(await b.scene({ topic: "sur une table en bois clair" })).toMatchObject({ statut: 409, code: "atelier_produit", error: "Quel produit montrer ? La demande doit le nommer : Lampe Alba, Vase Ondine. Rien n'est lancé." });
    expect(await b.scene({ topic: "le banc tilleul dans une entrée", horsAtelier: true })).toMatchObject({ statut: 409, error: expect.stringMatching(/« Banc Tilleul » n'a pas encore sa photo : elle s'ajoute dans sa fiche/) });
    expect(await b.scene({ produit: b.banc.id })).toMatchObject({ statut: 409, code: "atelier_produit" });
    expect([envois.length, b.taches()]).toEqual([0, 0]);
  });

  it("un seul produit : la photo envoyée à SINA sert telle quelle, sans tri ni détourage ; celle où quelqu'un se voit sans son accord, non", async () => {
    const b = await boutique();
    await b.deposer("#2c3e9e", { meta: { hasPerson: true } });
    expect((await b.etat()).photoManquante).toMatchObject({ ou: "ici" });
    await b.deposer("#c0392b");
    expect((await b.etat()).produits).toHaveLength(1);
    expect((await b.scene({ topic: "sur une ardoise, lumière du matin" })).statut).toBe(200);
    expect(await teinte(envois[0].images[0])).toBe("rouge");
    // La consigne dit de ne reprendre que le produit : sa photo peut montrer son décor à lui.
    expect(envois[0].prompt).toMatch(/ne reprendre que le produit lui-même/);
  });

  it("pendant qu'elle se crée, c'est la photo de CE produit que l'atelier montre derrière « votre création apparaît »", async () => {
    const b = await boutique(), lampe = await b.fiche("Lampe Alba", "#c0392b"), vase = await b.fiche("Vase Ondine", "#27ae60"), photo = (x: { id: string }) => `/api/files/${produitsMontrables(loadProject(b.pid)).find((p) => p.key === x.id)!.photoId}`;
    const tache = (type: string, request: object) => { const id = crypto.randomUUID(); run("INSERT INTO jobs (id,user_id,project_id,type,label,payload,status,progress,run_at,created_at,updated_at) VALUES (?,?,?,?,?,?,'queued',0,?,?,?)", id, b.u.id, b.pid, type, "essai", JSON.stringify({ request }), Date.now() + 9e9, Date.now(), Date.now()); return id; };
    const attendu: Record<string, string> = { [tache("image.v2", { atelier: { mode: "sina", produit: vase.id } })]: photo(vase), [tache("image.v2", { atelier: { mode: "sina", produit: "Lampe Alba" } })]: photo(lampe), [tache("video.scenes", { modele: "tourne", subject: { kind: "product", key: vase.id } })]: photo(vase), [tache("image.v2", { atelier: { mode: "sina" } })]: photo(lampe) };
    expect(Object.fromEntries((await b.etat()).enCours.map((x: { id: string; sourceUrl: string }) => [x.id, x.sourceUrl]))).toEqual(attendu);
  });

  it("aucune photo : l'écran le dit avant le prix, et une photo déposée sur place ouvre l'atelier", async () => {
    const b = await boutique(), e = await b.etat();
    expect(e.photoManquante).toEqual({ ou: "ici", phrase: "Il manque une photo du produit : images et vidéos partent du vrai produit, l'IA ne l'invente pas." });
    expect(await b.scene({ topic: "sur une ardoise" })).toMatchObject({ statut: 409, code: "atelier_produit", error: e.photoManquante.phrase });
    expect([envois.length, b.taches()]).toEqual([0, 0]);
    const fd = new FormData(); fd.append("files", new File([new Uint8Array(await jpeg("#27ae60"))], "ma-photo.jpg", { type: "image/jpeg" })); fd.append("role", "original");
    expect((await fichiers.POST(new Request("http://localhost", { method: "POST", body: fd }), b.ctx)).status).toBe(200);
    expect(await b.etat()).toMatchObject({ photoManquante: null, lotPhotos: 1 });
    expect((await b.scene({ topic: "sur une ardoise" })).statut).toBe(200);
    expect(await teinte(envois[0].images[0])).toBe("verte");
  });
});

describe("la vidéo montre le vrai produit, elle ne l'invente plus", () => {
  it("avec un modèle vidéo branché, un modèle de l'atelier sans photo est fermé ; avec une photo, il s'ouvre sur ce produit", async () => {
    process.env.PROVIDER_VERTEX_APIKEY = "doublure"; setJsonSetting("ai.media.models", { "vertex:veo-3.1-lite-generate-001": { enabled: true, confirmedAt: Date.now() } });
    const b = await boutique(), prix = async () => (await b.etat()).modelesVideos.filter((m: { sansIa?: boolean }) => !m.sansIa).map((m: { prix: string | null; raison: string | null }) => m.prix ? "ouvert" : m.raison);
    for (const r of await prix()) expect(r).toMatch(/Il manque une photo de ce produit/);
    const lampe = await b.fiche("Lampe Alba", null), vase = await b.fiche("Vase Ondine", "#27ae60");
    expect([...new Set(await prix())]).toEqual(["ouvert"]);
    const p = loadProject(b.pid), m = modeleVideo("tourne")!, devis = (key: string) => fr(() => devisVideoGuidee(p, { ...reglagesDuModele(m), subject: { kind: "product", key }, request: m.scene }));
    expect(devis(vase.id)).toMatchObject({ allowed: true });
    // La lampe n'a pas de photo : ni inventée, ni remplacée par celle du vase.
    expect(devis(lampe.id)).toMatchObject({ allowed: false, reason: expect.stringMatching(/Il manque une photo de ce produit/) });
    expect(safeShotSource(p, subjectOptions(p).find((s) => s.key === lampe.id)!)).toBeNull();
    // Le produit choisi dans l'atelier part avec l'adresse de la vidéo guidée.
    expect(new URL(`http://x${lienVideoGuidee(b.pid, m, "fr", vase.id)}`).searchParams.get("atelierProduit")).toBe(vase.id);
    expect(lienVideoGuidee(b.pid, m, "fr")).not.toContain("atelierProduit");
    // SINA aussi : le produit qu'il nomme, sinon le premier qui a sa photo ; celui qui n'en a pas est dit, jamais remplacé par un autre.
    const { getTool } = await import("@/lib/syna-agent/registry"), sina = (produit?: string) => fr(async () => getTool("atelier.video")!.run({ user: { ...b.u, role: "client" }, projectId: b.pid, conversationId: "c", runId: "r", jobId: null } as never, { modele: "tourne", ...(produit ? { produit } : {}) } as never) as Promise<{ data: { produit: string; lien: string } }>);
    const banc = await b.fiche("Banc Tilleul", "#c0392b");
    expect((await sina("Banc Tilleul")).data).toMatchObject({ produit: "Banc Tilleul", lien: expect.stringContaining(`atelierProduit=${banc.id}`) });
    expect((await sina()).data.produit).toBe("Vase Ondine");
    await expect(sina("Lampe Alba")).rejects.toThrow(/« Lampe Alba » n'a pas encore sa photo/);
  });
});

describe("l'écran", async () => {
  const { LangProvider } = await import("@/components/i18n"), T = await import("@/components/studio/tab-atelier");
  const rendu = (el: ReactNode, lang: "fr" | "en" = "fr") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: el })), texte = (x: string) => x.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\u00a0/g, " ").replace(/\s+/g, " ");
  const vue = (key: string, nom: string) => ({ key, nom, id: key, url: `/api/files/${key}`, thumbUrl: null });

  it("plusieurs produits : il choisit ; un seul : rien à choisir", () => {
    const deux = [vue("a", "Lampe Alba"), vue("b", "Vase Ondine")], html = rendu(h(T.ChoixProduit, { produits: deux, produit: deux[1], onChange: () => {} })).replace(/\u00a0/g, " ");
    expect(html).toContain("Avec quel produit ?"); expect(html).toContain('data-atelier-produit="b"'); expect(texte(html)).toContain("Lampe Alba Vase Ondine");
    expect(rendu(h(T.ChoixProduit, { produits: deux.slice(0, 1), produit: deux[0], onChange: () => {} }))).toBe("");
  });

  it("la photo qui manque : la phrase et le bon geste, ici ou au Catalogue", () => {
    const ici = rendu(h(T.PhotoManquante, { manque: { phrase: "Il manque une photo du produit.", ou: "ici" }, projectId: "p1", onPhoto: () => {} }));
    expect(texte(ici)).toContain("Ajouter une photo"); expect(ici).toContain('type="file"');
    const la = rendu(h(T.PhotoManquante, { manque: { phrase: "Aucun produit n'a encore sa photo.", ou: "catalogue" }, projectId: "p1", onPhoto: () => {} }), "en");
    expect(la).toContain("/studio/p1/catalogue"); expect(texte(la)).toContain("Open my Catalog");
  });

  it("« Tout mon catalogue » dit le prix de toutes ses photos, et combien ; sans photo, il dit quoi faire au lieu d'un prix", async () => {
    const b = await boutique(); await b.fiche("Lampe Alba", "#c0392b"); await b.fiche("Vase Ondine", "#27ae60");
    const e = await b.etat(), section = (etat: object) => texte(rendu(h(T.RetouchesSection, { etat: etat as never, disabled: false, onGeste: () => {}, onScene: () => {}, onAvantApres: () => {} })));
    const seul = e.gestes.find((g: { id: string }) => g.id === "fond").outils[0].prixMicro, lot = e.gestes.find((g: { id: string }) => g.id === "lot").outils[0];
    // Les photos des fiches comptent (elles manquaient toutes) ; le prix montré est leur total, dit comme tel.
    expect(e.lotPhotos).toBe(2); expect(Math.abs(lot.prixMicro - 2 * seul)).toBeLessThan(0.1 * lot.prixMicro);
    expect(section(e)).toContain(`${lot.prixCourt.replace(/\u00a0/g, " ")} pour vos 2 photos`);
    expect(section(e)).not.toMatch(/par photo/);
    const vide = section({ ...e, lotPhotos: 0 });
    expect(vide).toContain("ajoutez d'abord vos photos dans l'onglet Images"); expect(vide).not.toMatch(/pour vos 0/);
    // Une photo refusée à la vérification n'arrête plus tout le lot : elle n'en fait pas partie.
    const refusee = await b.deposer("#2c3e9e"); expect((await b.etat()).lotPhotos).toBe(3);
    run("UPDATE assets SET meta=json_set(COALESCE(meta,'{}'),'$.verification',json(?)) WHERE id=?", JSON.stringify({ etat: "refusee", at: Date.now() }), refusee.id);
    expect((await b.etat()).lotPhotos).toBe(2);
  });

  it("un métier : « Toutes mes photos » part de ses photos de travail et de lieu, jamais « ajoutez d'abord vos photos » quand il en a", async () => {
    const u = await createUser(`metier-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
    const pid = seedImageFixture(u.id, "artisan"); grantProjectPlan(pid, "dominer"); accepterConditions(u.id);
    run("UPDATE assets SET deleted_at=? WHERE project_id=? AND kind='image'", Date.now(), pid);
    const ctx = { params: Promise.resolve({ id: pid }) }, etat = async () => (await atelier.GET(new Request("http://localhost", { headers: { "accept-language": "fr" } }), ctx)).json();
    expect((await etat()).lotPhotos).toBe(0);
    const ids: string[] = []; for (const role of ["lifestyle", "realisation", "scene"]) ids.push((await saveAsset({ userId: u.id, projectId: pid, data: await jpeg("#8a6f52"), name: "chantier.jpg", mime: "image/jpeg", role, origin: "upload" })).id);
    expect((await etat()).lotPhotos).toBe(3);
    const lot = await (await atelier.POST(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "catalogue" }) }), ctx)).json();
    expect(lot.photos.sort()).toEqual(ids.sort());
  });
});
