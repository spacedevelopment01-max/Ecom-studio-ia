/**
 * Images et vidéos sans rien payer : recadrer, retirer le fond, monter une vidéo avec ses images, préparer une
 * publicité ; l'image de départ reste intacte, un double clic ne fait rien deux fois, aucun appel réseau ne part.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { createUser } from "@/lib/auth";
import { grantProjectPlan } from "@/lib/project-subscriptions";
import { all, one, run } from "@/lib/db";
import { seedImageFixture } from "./image-v2-fixtures";
import { getAsset, saveAsset } from "@/lib/library";
import { loadProject } from "@/lib/projects";
import { raisonPourLeClient } from "@/lib/ai/phrase-pour-le-client";
import { cutoutDeps } from "@/lib/syna-agent/custom-theme/cutout-photo";
import { runDetourerImage } from "@/lib/media/retouche-gratuite";
import { docMontageFini } from "@/lib/video-v2/montage-fini";
import { docMontage, imagesDuMontage, remplitLeCadre } from "@/lib/video-v2/montage-photos";
import { avecMentionObligatoire, needsDisclosure } from "@/lib/video-v2/ops";
import { agrandir, plusGrandCadre } from "@/components/studio/recadrer";
import { POST as gratuit } from "@/app/api/projects/[id]/images/gratuit/route";
import { POST as montage } from "@/app/api/projects/[id]/videos/montage/route";

beforeEach(() => { vi.stubGlobal("fetch", vi.fn(() => { throw Error("HTTP provider forbidden"); })); });
afterEach(() => { vi.unstubAllGlobals(); delete cutoutDeps.cut; });

async function fixture(plan: "creer" | "dominer" = "dominer") {
  const u = await createUser(`gratuit-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test");
  state.user = { ...u, role: "client" };
  const pid = seedImageFixture(u.id, "cosmetic");
  grantProjectPlan(pid, plan);
  const image = async (w = 800, h = 1000, o: { role?: string; meta?: Record<string, unknown> } = {}) =>
    saveAsset({ userId: u.id, projectId: pid, data: await sharp({ create: { width: w, height: h, channels: 3, background: "#cba" } }).jpeg().toBuffer(), name: "photo.jpg", mime: "image/jpeg", role: o.role ?? "original", origin: "generated", status: "ready", meta: { retouche: { deVous: true }, ...o.meta } });
  const ctx = { params: Promise.resolve({ id: pid }) };
  const envoyer = (route: typeof gratuit, b: unknown) => route(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), ctx);
  return { u, pid, image, envoyer };
}

describe("retouches gratuites d'une image", () => {
  it("recadre exactement la partie choisie, à côté de l'image de départ, et garde ses mentions", async () => {
    const f = await fixture(), a = await f.image(800, 1000, { meta: { mentions: ["images_virtuelles"] } });
    const r = await f.envoyer(gratuit, { action: "recadrer", assetId: a.id, cadre: { x: 0.25, y: 0.1, w: 0.5, h: 0.5 } });
    expect(r.status, await r.clone().text()).toBe(200);
    const n = getAsset((await r.json()).asset.id)!;
    expect([n.width, n.height, n.role, n.source_asset_id]).toEqual([400, 500, "detail", a.id]);
    expect(JSON.parse(n.meta!)).toMatchObject({ mentions: ["images_virtuelles"], retouche: { geste: "recadrage", deVous: true } });
    expect([getAsset(a.id)!.width, getAsset(a.id)!.deleted_at]).toEqual([800, null]);
  });

  it("refuse un cadre trop petit ou l'image d'un autre projet, avec une phrase claire", async () => {
    const f = await fixture(), a = await f.image();
    const petit = await f.envoyer(gratuit, { action: "recadrer", assetId: a.id, cadre: { x: 0, y: 0, w: 0.1, h: 0.1 } });
    expect(petit.status).toBe(400);
    expect((await petit.json()).error).toMatch(/Agrandissez le cadre/);
    const autre = await fixture();
    expect((await autre.envoyer(gratuit, { action: "recadrer", assetId: a.id, cadre: { x: 0, y: 0, w: 0.5, h: 0.5 } })).status).toBe(404);
  });

  it("une photo gardée de côté est revérifiée avant de servir ; refusée à la vérification, elle ne sert jamais et la raison est dite", async () => {
    const f = await fixture(), a = await f.image(), b = await f.image();
    const mettre = (id: string, etat: string) => run("UPDATE assets SET meta=json_set(meta,'$.verification',json(?)) WHERE id=?", JSON.stringify({ etat, at: 1, empreinte: null, sha: "x", essais: 1, familles: ["violence"] }), id);
    mettre(a.id, "a_verifier");
    mettre(b.id, "refusee");
    const cadre = { x: 0, y: 0, w: 0.5, h: 0.5 };
    expect((await f.envoyer(gratuit, { action: "recadrer", assetId: a.id, cadre })).status).toBe(200);
    expect(JSON.parse(getAsset(a.id)!.meta!).verification.etat).toBe("verifiee");
    expect((await f.envoyer(gratuit, { action: "recadrer", assetId: b.id, cadre })).status).toBe(409);
    expect((await f.envoyer(montage, { images: [{ assetId: a.id }, { assetId: b.id }], aspect: "1:1", secondes: 10, musique: null })).status).toBe(409);
    expect(all("SELECT id FROM assets WHERE source_asset_id=?", b.id)).toHaveLength(0);
  });

  it("retire le fond en une seule tâche ; impossible : la raison est dite et rien n'est enregistré", async () => {
    const f = await fixture(), a = await f.image();
    const j1 = (await (await f.envoyer(gratuit, { action: "detourer", assetId: a.id })).json()).jobId;
    const j2 = (await (await f.envoyer(gratuit, { action: "detourer", assetId: a.id })).json()).jobId;
    expect(j2).toBe(j1);
    const ctx = { job: { id: j1, user_id: f.u.id }, payload: { projectId: f.pid, assetId: a.id }, progress: () => {} } as any;
    cutoutDeps.cut = async () => { throw Error("modèle introuvable /var/x"); };
    const avant = all("SELECT id FROM assets WHERE project_id=?", f.pid).length;
    await expect(runDetourerImage(ctx)).rejects.toThrow(/Votre image est intacte/);
    expect(all("SELECT id FROM assets WHERE project_id=?", f.pid)).toHaveLength(avant);
    cutoutDeps.cut = async () => sharp({ create: { width: 300, height: 300, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 0 } } }).png().toBuffer();
    expect(getAsset((await runDetourerImage(ctx)).assetId)).toMatchObject({ role: "cutout", source_asset_id: a.id, status: "review" });
  });

  it("prépare une seule publicité par image et donne son adresse exacte ; pas sans un forfait qui les comprend", async () => {
    const f = await fixture(), a = await f.image();
    const r = await (await f.envoyer(gratuit, { action: "publicite", assetId: a.id })).json();
    expect(r.lien).toBe(`/studio/${f.pid}/publicites?campaignId=${r.campaignId}#campagnes`);
    expect(await (await f.envoyer(gratuit, { action: "publicite", assetId: a.id })).json()).toMatchObject({ campaignId: r.campaignId, deja: true });
    expect(one<{ status: string }>("SELECT status FROM campaigns WHERE id=?", r.campaignId)!.status).toBe("draft");
    const petit = await fixture("creer");
    expect((await petit.envoyer(gratuit, { action: "publicite", assetId: (await petit.image()).id })).status).toBe(402);
  });

  it("le cadre garde sa forme et ne sort jamais de l'image", () => {
    const c = plusGrandCadre(9 / 16, 1600, 900);
    expect((c.w * 1600) / (c.h * 900)).toBeCloseTo(9 / 16);
    const g = agrandir({ ...c, x: 0.5, y: 0.2, w: 0.1, h: 0.1 }, 2, 2, 9 / 16, 1600, 900);
    expect(g.x + g.w).toBeLessThanOrEqual(1.0001);
    expect(g.y + g.h).toBeLessThanOrEqual(1.0001);
    expect((g.w * 1600) / (g.h * 900)).toBeCloseTo(9 / 16);
  });
});

describe("vidéo gratuite avec ses images", () => {
  it("un produit n'est jamais coupé : une image qui ne remplit pas le format est montrée entière", async () => {
    const f = await fixture();
    const haute = await f.image(1080, 1900), large = await f.image(1600, 900);
    expect(remplitLeCadre(haute, 1080, 1920)).toBe(true);
    expect(remplitLeCadre(large, 1080, 1920)).toBe(false);
    const d = { images: [{ assetId: haute.id, titre: "Un matin calme" }, { assetId: large.id }], aspect: "9:16" as const, secondes: 12, musique: "calm" as const, fin: "À bientôt" };
    const doc = docMontage(loadProject(f.pid), d, imagesDuMontage(f.pid, d.images.map((x) => x.assetId)));
    expect(doc.clips.map((c) => c.source.kind)).toEqual(["image", "doc"]);
    const l = (doc.clips[1].source as any).doc.layers.find((x: any) => x.assetId === large.id);
    expect(l.fit).toBe("contain");
    expect(l.w / l.h).toBeCloseTo(1600 / 900, 1);
    expect(l.x).toBeGreaterThanOrEqual(0);
    expect(l.x + l.w).toBeLessThanOrEqual(1080);
    // Les mots se lisent : fond sombre sous une photo montrée entière, et jamais un mot posé sur elle ni hors de l'écran.
    expect((doc.clips[1].source as any).doc.background).toMatch(/^#[0-9a-f]{6}$/i);
    for (const aspect of ["9:16", "4:5", "1:1", "16:9"] as const) {
      const v = docMontage(loadProject(f.pid), { ...d, aspect, images: d.images.map((x) => ({ ...x, titre: "Un matin calme" })) }, imagesDuMontage(f.pid, d.images.map((x) => x.assetId)));
      for (const [k, c] of v.clips.entries()) {
        if (c.source.kind !== "doc") continue;
        const photo = (c.source as any).doc.layers.find((x: any) => x.assetId === d.images[k].assetId);
        for (const m of c.overlays) { expect(m.y).toBeGreaterThanOrEqual(photo.y + photo.h); expect(m.y + m.h).toBeLessThanOrEqual(v.height - v.safe.bottom + 2); }
      }
    }
    expect(doc.audio.music).toMatchObject({ style: "calm" });
    expect(doc.disclosure).toBeNull();
  });

  it("la finition : la phrase sur la partie calme, une photo entière sur les couleurs de ses bords, la marque à la fin", async () => {
    const f = await fixture(), p = loadProject(f.pid);
    // Un haut clair et uni, un bas chargé : la phrase va en haut, foncée, sans voile.
    const raye = await sharp({ create: { width: 1080, height: 1900, channels: 3, background: "#f2e9dc" } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="900">${Array.from({ length: 60 }, (_, i) => `<rect x="${i * 18}" width="9" height="900" fill="#222"/>`).join("")}</svg>`), top: 1000, left: 0 }]).jpeg().toBuffer();
    const scene = await saveAsset({ userId: f.u.id, projectId: f.pid, data: raye, name: "scene.jpg", mime: "image/jpeg", role: "scene", origin: "generated", status: "ready" }), carree = await f.image(1200, 1200);
    const d = { images: [{ assetId: scene.id, titre: "Un matin calme" }, { assetId: carree.id, titre: "Tout tient dans la main" }], aspect: "9:16" as const, secondes: 12, musique: "calm" as const, fin: "À bientôt" };
    const doc = await docMontageFini(p, d, imagesDuMontage(f.pid, d.images.map((x) => x.assetId)));
    expect(doc.clips.map((c) => c.id)).toEqual(["scene-1", "scene-2", "end-card"]);
    const mot = doc.clips[0].overlays.find((l) => l.kind === "text") as any;
    expect(mot.y).toBe(doc.safe.top);
    expect(mot.color).not.toBe("#FFFFFF");
    expect(doc.clips[0].overlays.some((l) => l.id === "voile-mots")).toBe(false);
    // La carrée : entière (forme gardée), la phrase au-dessus d'elle, jamais dessus.
    const photo = (doc.clips[1].source as any).doc.layers.find((l: any) => l.assetId === carree.id), phrase = doc.clips[1].overlays.find((l) => l.kind === "text") as any;
    expect(photo.w / photo.h).toBeCloseTo(1, 1);
    expect(phrase.y + phrase.h).toBeLessThanOrEqual(photo.y);
    expect((doc.clips[1].source as any).doc.background).toMatch(/^#c[a-d]b[a-c]a[9-b]$/i);
    // La durée demandée est tenue, image de fin comprise ; la phrase de fin y est.
    expect(doc.clips.reduce((n, c) => n + c.durationS, 0)).toBeCloseTo(12, 0);
    expect(JSON.stringify(doc.clips[2])).toContain("À bientôt");
  });

  it("une publication vidéo gratuite prend ses vraies images, jamais un fond uni ; sans images, elle le dit avant", async () => {
    const f = await fixture(), p = loadProject(f.pid);
    const { demandeDuMontage, imagesPourLaVideo, phrasesALEcran } = await import("@/lib/social-v2/montage-gratuit");
    const { creativeContract } = await import("@/lib/social-v2/creative-contract");
    const propre = await f.image(1000, 1700, { role: "site" }), petite = await f.image(300, 300, { role: "site" }), libre = await f.image(1000, 1700, { role: "lifestyle", meta: { stock: { license: "x" } } }), photo = await f.image(1200, 1200);
    const images = await imagesPourLaVideo(p, null, "9:16", "p1");
    expect(images[0].id).toBe(propre.id); // celle qui remplit l'écran ouvre la vidéo
    expect(images.map((a) => a.id)).toContain(photo.id);
    expect(images.map((a) => a.id)).not.toContain(libre.id); // jamais une photo libre de droits
    if (images.some((a) => a.id === petite.id)) expect(images[images.length - 1].id).toBe(petite.id);
    const texte = creativeContract({ title: "Le geste", headline: "Le geste", caption: "Le geste du matin.\nUne assise profonde, des bras qui entourent, un tissu qu'on a envie de toucher.\n#soin https://exemple.fr", network: "instagram", format: "reel", pillar: null, objective: null } as never, "organic");
    const phrases = phrasesALEcran(texte as never);
    expect(phrases.join(" ")).not.toMatch(/#|https/);
    expect(phrases.every((x) => x.length <= 60)).toBe(true);
    const d = demandeDuMontage(images, phrases, "9:16", "calm")!;
    expect(d.images.length).toBeGreaterThanOrEqual(2);
    expect(d.images[0].titre).toBe(phrases[0]);
    expect(d.secondes).toBeLessThanOrEqual(30);
    expect(demandeDuMontage(images.slice(0, 1), phrases, "9:16", null)).toBeNull();
  });

  it("une image qui montre une personne créée fait porter la mention à la vidéo ; elle ne se retire pas", async () => {
    const f = await fixture();
    const a = await f.image(), b = await f.image(800, 1000, { role: "lifestyle", meta: { mentions: ["images_virtuelles"] } });
    const d = { images: [{ assetId: a.id }, { assetId: b.id }], aspect: "4:5" as const, secondes: 10, musique: null };
    const doc = docMontage(loadProject(f.pid), d, imagesDuMontage(f.pid, [a.id, b.id]));
    expect(needsDisclosure(doc)).toBe(true);
    expect(doc.disclosure).toBe("Personne créée par IA");
    expect(avecMentionObligatoire({ ...doc, disclosure: "  " }).disclosure).toBe("Personne créée par IA");
    expect(doc.audio.music).toBeNull();
  });

  it("double clic : une seule tâche ; une image écartée ou choisie deux fois est refusée avec la raison", async () => {
    const f = await fixture(), a = await f.image(), b = await f.image();
    const demande = { images: [{ assetId: a.id }, { assetId: b.id }], aspect: "1:1", secondes: 10, musique: null };
    const j1 = await (await f.envoyer(montage, demande)).json(), j2 = await (await f.envoyer(montage, demande)).json();
    expect(j1.jobId).toBeTruthy();
    expect(j2.jobId).toBe(j1.jobId);
    expect((await f.envoyer(montage, { ...demande, images: [{ assetId: a.id }, { assetId: a.id }] })).status).toBe(400);
    run("UPDATE assets SET status='rejected' WHERE id=?", b.id);
    const r = await f.envoyer(montage, demande);
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/il faut la remettre d'abord/);
  });
});

describe("ce que le client lit quand une création n'est pas possible", () => {
  it("jamais une clé, un modèle ou un fournisseur ; l'administrateur garde le détail", () => {
    const brut = "aucun modèle d'images utilisable : clé Alibaba (Qwen-Image 3.0 Pro) absente";
    expect(raisonPourLeClient(brut, { role: "client" })).toMatch(/en pause au Studio/);
    expect(raisonPourLeClient(brut, { role: "client" })).not.toMatch(/cl[ée] |mod[èe]le|Alibaba|Qwen/i);
    expect(raisonPourLeClient(brut, { role: "admin" })).toBe(brut);
    const budget = "IA non active pour ce compte (forfait ou budget IA épuisé)";
    expect(raisonPourLeClient(budget, { role: "client" })).toBe(budget);
    expect(raisonPourLeClient(null, { role: "client" })).toBeNull();
  });
});

describe("le pack d'une campagne, régie par régie", () => {
  const campagne = async (f: Awaited<ReturnType<typeof fixture>>, ads: unknown[], networks = ["instagram", "tiktok"]) => {
    const { saveManualCampaign } = await import("@/lib/campaigns/manual");
    return saveManualCampaign(loadProject(f.pid), f.u as any, { name: "Rentrée / été", objective: "Ventes", networks, brief: { audience: "Les voisins du quartier", kpis: "", language: "fr" }, plan: { ads }, status: "draft" }).id;
  };
  const annonce = (media: { id: string; name: string }[], x: object = {}) => ({ angle: "Le matin", hook: "Encore tiède", primary: "Un pain sorti du four.", headline: "Le pain du matin", description: "", cta: "Découvrir", media, ...x });

  it("range les fichiers par annonce, écrit les textes et le mode d'emploi, dit ce qui manque, ne dépense rien", async () => {
    const { unzipSync, strFromU8 } = await import("fflate");
    const { packDeRegie } = await import("@/lib/campaigns/pack");
    const f = await fixture(), a = await f.image(), jetee = await f.image();
    run("UPDATE assets SET status='rejected' WHERE id=?", jetee.id);
    const cid = await campagne(f, [annonce([{ id: a.id, name: a.name }, { id: jetee.id, name: "ancienne.jpg" }]), annonce([], { primary: "=1+1 [À compléter : prix]" })]);
    const { zip, name } = packDeRegie(loadProject(f.pid), cid, "meta");
    expect(name).toBe("Rentrée-été-Instagram-et-Facebook.zip");
    const files = unzipSync(new Uint8Array(zip));
    expect(Object.keys(files).filter((k) => k.startsWith("annonce-"))).toEqual(["annonce-1/01-photo.jpg"]);
    const mode = strFromU8(files["1-mode-d-emploi.txt"]);
    expect(mode).toContain("rien dépensé");
    expect(mode).toContain("« ancienne.jpg » n'est plus dans votre Studio");
    expect(mode).toMatch(/Annonce 2 : il manque une image/);
    expect(mode).toMatch(/Annonce 2 : un passage entre crochets/);
    expect(mode).toContain("Les voisins du quartier");
    expect(strFromU8(files["2-textes-a-copier.txt"])).toMatch(/TITRE\nLe pain du matin[\s\S]*\[À compléter : l'adresse de votre site/);
    const csv = strFromU8(files["3-tableau-des-annonces.csv"]);
    expect(csv).toContain(`"'=1+1`);
    expect(csv).not.toContain("TikTok");
    expect(() => packDeRegie(loadProject(f.pid), cid, "pinterest")).toThrow(/n'est pas coché/);
    const autre = await fixture();
    expect(() => packDeRegie(loadProject(autre.pid), cid, "meta")).toThrow(/n'existe plus/);
  });

  it("chaque régie a son mode d'emploi, avec le lien marqué quand le site est en ligne", async () => {
    const { REGIE_IDS, modeDEmploi, regiesDe, textesACopier } = await import("@/lib/campaigns/regies");
    const c = { nom: "Rentrée", objectif: "Ventes", reseaux: ["instagram", "tiktok", "youtube", "pinterest", "linkedin"], annonces: [annonce([{ id: "x", name: "x.jpg" }])], siteUrl: "https://exemple.invalid/", lang: "fr" as const };
    expect(regiesDe(c.reseaux)).toEqual(REGIE_IDS);
    for (const r of REGIE_IDS) {
      const m = modeDEmploi(c, r, { mentionIA: true });
      expect(m.match(/^\d+\. /gm)!.length, r).toBeGreaterThanOrEqual(9);
      expect(m, r).toMatch(/personne créée par IA/);
      expect(m, r).not.toMatch(/À COMPLÉTER AVANT/);
      expect(modeDEmploi({ ...c, lang: "en" }, r), r).not.toMatch(/Ouvrez|Créez/);
    }
    expect(textesACopier(c, "tiktok")).toMatch(/utm_source=tiktok/);
  });
});
