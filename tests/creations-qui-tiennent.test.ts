/**
 * CE QUE LE CLIENT RÈGLE DANS SES IMAGES, SES VIDÉOS ET SES PUBLICITÉS TIENT (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre
 * de défauts »). Un défaut par essai : la règle, puis ce que le serveur garde. Aucun appel à l'IA, aucune dépense, aucun réseau.
 */
import { createCanvas } from "@napi-rs/canvas";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { createUser } from "@/lib/auth";
import { one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { grantProjectPlan } from "@/lib/project-subscriptions";
import { loadProject, saveCatalog } from "@/lib/projects";
import { produitRepere } from "@/lib/products/produit-repere";
import { buildBrief } from "@/lib/image-v2/brief";
import { runAdEngineV2 } from "@/lib/ads-v2/engine";
import { assetData, getAsset, saveAsset } from "@/lib/library";
import { ensureFonts } from "@/lib/media/fonts";
import { hexDe, recolorer } from "@/lib/ad-doc/couleurs";
import { graisses, type FontCatalog } from "@/lib/ad-doc/fonts-client";
import { localAdEdit } from "@/lib/ad-doc/local-edit";
import { applyOp } from "@/lib/ad-doc/ops";
import { layoutText, tailleChoisie, tailleDessinee } from "@/lib/ad-doc/render";
import { renderDocToBuffer, serverFont } from "@/lib/ad-doc/server";
import { AdDocumentSchema, docImages } from "@/lib/ad-doc/store";
import { applyStyle, styleGallery } from "@/lib/ads-v2/library/gallery";
import type { AdDocument, ButtonLayer, Layer, ShapeLayer, TextLayer } from "@/lib/ad-doc/types";
import { reporterSesChoix } from "@/lib/ad-doc/choix-du-client";
import { composeAd, relayoutDoc, restyleDoc } from "@/lib/ads-v2/compose";
import { adArt } from "@/lib/ads-v2/art";
import { brandTypo, palette } from "@/lib/engine/images";
import { saveManualCampaign } from "@/lib/campaigns/manual";
import { REGIE_IDS } from "@/lib/campaigns/regies";
import { NativeImageRequestSchema } from "@/lib/image-v2/native-approval";
import { activateSinaAngle } from "@/lib/marketing-strategy";
import { SINA_ANGLE_IDS, type MarketingAngle } from "@/lib/marketing-strategy/types";
import { jobStrategy, recordedContentStrategy } from "@/lib/strategy-consumption";
import { videoDelivery } from "@/lib/media/delivery-check";
import { adInsight } from "@/lib/ads-v2/insight";
import { videoIntent } from "@/lib/video-v2/intent";
import { videoStrategy } from "@/lib/video-v2/strategy";
import { localScript } from "@/lib/video-v2/script";
import { localVideoEdit } from "@/lib/video-v2/local-edit";
import { applyVideoOps } from "@/lib/video-v2/ops";
import { cuesForVoice, timeline } from "@/lib/video-v2/doc";
import type { VideoDocument } from "@/lib/video-v2/types";
import { nombrePermis, nombreRamene } from "@/components/studio/nombre-libre";
import { envoyerFichiers } from "@/components/studio/publications-commun";
import { sourceOf } from "@/components/studio/tab-images";
import { GET as pack } from "@/app/api/projects/[id]/campaigns/[cid]/pack/route";
import { POST as ficheVideo } from "@/app/api/projects/[id]/videos/v2/[docKey]/route";
import { buildSceneDoc, localScenePlan } from "@/lib/video-v2/three-scenes";
import { saveVideoVersion } from "@/lib/video-v2/store";
import { cleanCopies, mockAdDeps } from "./ads-v2-mock";
import { seedImageFixture } from "./image-v2-fixtures";
import { clientFixture } from "./mission154-fixtures";
import { videoByteFixture } from "./video-byte-fixture";

beforeEach(() => { vi.stubGlobal("fetch", vi.fn(() => { throw Error("aucun réseau"); })); });
afterEach(() => vi.unstubAllGlobals());
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);

// ---------------------------------------------------------------- un document d'essai, sans marque d'un vrai projet
const base = (id: string, role: Layer["role"], b: { x: number; y: number; w: number; h: number }) => ({ id, name: id, role, ...b, rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "left" as const, v: "top" as const } });
const police = { family: "Inter", weight: 700, size: 80, italic: false };
const titre = (x: Partial<TextLayer> = {}): TextLayer => ({ ...base("title", "title", { x: 60, y: 120, w: 700, h: 100 }), kind: "text", text: "Un titre assez long pour deux lignes", font: police, color: "#FFFFFF", align: "left", lineHeight: 1.1, letterSpacing: 0, uppercase: false, autoFit: { minSize: 20 }, shadow: null, balance: true, ...x });
const bouton = (x: Partial<ButtonLayer> = {}): ButtonLayer => ({ ...base("cta", "cta", { x: 60, y: 260, w: 260, h: 90 }), kind: "button", text: "Voir la collection", font: { ...police, size: 30 }, fill: "#111111", color: "#FFFFFF", radius: 45, stroke: null, shadow: null, ...x });
const logo = (x: object = {}): Layer => ({ ...base("logo", "logo", { x: 60, y: 30, w: 120, h: 60 }), kind: "image", assetId: "logo-1", fit: "contain", crop: null, radius: 0, shadow: null, ...x }) as Layer;
const creation = (layers: Layer[]): AdDocument => ({ version: 1, width: 1080, height: 1080, background: "#222222", safe: { top: 54, bottom: 54, side: 54 }, format: { platform: "meta_feed", aspect: "1:1" }, layers, brand: { palette: { primary: "#111111", accent: "#E65100", dark: "#111111", light: "#FFFFFF" }, fonts: { heading: "Inter", body: "Inter" }, name: "Essai" }, meta: { conceptId: null, source: "user", createdFrom: null } });
const ctx = () => { ensureFonts(); return createCanvas(1080, 1080).getContext("2d"); };
const de = <T extends Layer>(d: AdDocument, id: string) => d.layers.find((l) => l.id === id) as T;

describe("l'éditeur de publicité", () => {
  it("un nombre se vide et se retape : « 36 » devient « 48 », jamais « 648 »", () => {
    expect([nombrePermis("", 6, 600), nombrePermis("4", 6, 600), nombrePermis("48", 6, 600), nombrePermis("9999", 6, 600), nombrePermis("-", undefined, undefined)]).toEqual([null, null, 48, null, null]);
    expect(nombrePermis("0,5", 0.1, 3)).toBe(0.5);
    expect(nombrePermis("-20")).toBe(-20);
    // En quittant le champ : ramené entre ses bornes ; rien d'écrit, rien à garder.
    expect([nombreRamene("4", 6, 600), nombreRamene("9999", 6, 600), nombreRamene("", 6, 600)]).toEqual([6, 600, null]);
  });

  it("la taille choisie est celle qui se voit : le cadre d'un titre suit ses lignes, un bouton s'élargit autour de son libellé", () => {
    const c = ctx(), env = { font: serverFont }, l = titre();
    expect(tailleDessinee(c, l, env)).toBeLessThan(80); // réduit pour tenir dans son cadre : c'est ce nombre-là que le champ montre
    for (const voulue of [40, 90, 150]) {
      const n = { ...l, ...tailleChoisie(c, l, voulue, env) } as TextLayer;
      expect(tailleDessinee(c, n, env)).toBe(voulue);
      expect(n.h).toBeCloseTo(layoutText(c, n, env).lines.length * voulue * 1.1, 1);
    }
    const b = bouton(), grand = { ...b, ...tailleChoisie(c, b, 60, env) } as ButtonLayer;
    expect(tailleDessinee(c, grand, env)).toBe(60);
    expect(grand.w).toBeGreaterThan(b.w);
    expect(grand.x + grand.w / 2).toBeCloseTo(b.x + b.w / 2, 5); // il reste centré au même endroit
    expect(tailleChoisie(c, b, 20, env)).toEqual({ font: { ...b.font, size: 20 } });
  });

  it("après un changement de police, la graisse montrée est celle qui est dessinée", () => {
    const cat = { Inter: { kind: "sans", weights: [400, 600, 700].map((weight) => ({ weight, alias: `Inter@${weight}`, file: "x" })), italic: null }, Anton: { kind: "display", weights: [{ weight: 400, alias: "Anton@400", file: "x" }], italic: null } } as unknown as FontCatalog;
    expect(graisses(cat, "Inter", 800)).toEqual({ choix: [400, 600, 700], dessinee: 700 });
    expect(graisses(cat, "Anton", 800)).toEqual({ choix: [400], dessinee: 400 });
    expect(graisses(cat, "Disparue", 610).dessinee).toBe(600);
  });

  it("un voile montre sa vraie couleur, et en changer ne cache pas la photo", () => {
    const voile: ShapeLayer["fill"] = { type: "linear", angle: 90, stops: [{ offset: 0, color: "rgba(36,22,18,0.7)" }, { offset: 0.55, color: "rgba(36,22,18,0.42)" }, { offset: 1, color: "rgba(36,22,18,0)" }] };
    expect(hexDe("rgba(36,22,18,0.7)")).toBe("#241612");
    expect(recolorer(voile, "#FF0000")).toEqual({ ...voile, stops: [{ offset: 0, color: "rgba(255,0,0,0.7)" }, { offset: 0.55, color: "rgba(255,0,0,0.42)" }, { offset: 1, color: "rgba(255,0,0,0)" }] });
    expect(recolorer("#FFFFFFCC", "#0000FF")).toBe("#0000FFCC");
    expect(recolorer("#123456", "#0000FF")).toBe("#0000FF");
    // « Dégradé vers le transparent » posé par le client : seule sa couleur change.
    expect(recolorer({ type: "linear", angle: 0, stops: [{ offset: 0, color: "#112233" }, { offset: 1, color: "rgba(0,0,0,0)" }] }, "#FFFFFF")).toMatchObject({ stops: [{ color: "#FFFFFF" }, { color: "rgba(0,0,0,0)" }] });
  });

  it("enregistrer ne perd plus l'équilibre des lignes du titre, et une copie de copie s'enregistre toujours", () => {
    const d = creation([titre(), logo(), bouton()]);
    expect((AdDocumentSchema.parse(d).layers[0] as TextLayer).balance).toBe(true);
    let copie = d;
    for (let i = 0; i < 12; i++) copie = applyOp(copie, { op: "duplicate", id: i ? `copie-${i - 1}` : "title", newId: `copie-${i}` });
    expect(AdDocumentSchema.safeParse(copie).success).toBe(true);
  });

  it("un élément verrouillé se dit, dans les deux langues, et n'empêche pas de changer les autres", () => {
    const ferme = creation([titre(), logo(), bouton({ locked: true, y: 225 })]);
    expect(localAdEdit(ferme, "Change la couleur du bouton en vert")).toMatchObject({ local: false, verrouille: true, reason: "Le bouton est verrouillé : déverrouillez-le dans les calques." });
    expect(localAdEdit(ferme, "Make the button green", true)).toMatchObject({ local: false, verrouille: true, reason: "The button is locked: unlock it in the layers." });
    // Le titre grandit ; le bouton verrouillé, juste dessous, ne bouge pas (toute la demande échouait).
    const r = localAdEdit(ferme, "Agrandis le titre");
    expect(r.local && [de<TextLayer>(r.doc, "title").font.size, de<ButtonLayer>(r.doc, "cta").y]).toEqual([96, 225]);
    expect(localAdEdit(creation([titre(), logo({ locked: true }), bouton()]), "Cache le logo")).toMatchObject({ local: true });
    expect(localAdEdit(creation([titre()]), "Blabla", true)).toMatchObject({ local: false, reason: expect.stringMatching(/^I didn't understand/) });
  });
});

describe("une création retouchée garde ses retouches dans un autre format", () => {
  it("seuls ses choix se reportent : couleur, police, élément masqué ou retiré, image remplacée ; le reste suit la nouvelle mise en page", () => {
    const refaite = creation([titre(), logo(), bouton()]);
    const sienne = creation([titre({ color: "#FF00AA", font: { ...police, family: "Lora" } }), logo({ visible: false, assetId: "logo-2" })]);
    const neuve = creation([titre({ x: 90, y: 700, color: "#000000", font: { ...police, size: 120 } }), logo({ x: 800 }), bouton({ text: "OK" })]);
    const r = reporterSesChoix(refaite, sienne, neuve, { style: true });
    expect(r.layers.map((l) => l.id)).toEqual(["title", "logo"]);
    expect(de<TextLayer>(r, "title")).toMatchObject({ x: 90, y: 700, color: "#FF00AA", font: { family: "Lora", size: 120, weight: 700 } });
    expect(de(r, "logo")).toMatchObject({ x: 800, visible: false, assetId: "logo-2" });
    // Un autre modèle apporte ses couleurs ; ce qu'il a masqué ou retiré reste masqué ou retiré.
    const m = reporterSesChoix(refaite, sienne, neuve, { style: false });
    expect(de<TextLayer>(m, "title").color).toBe("#000000");
    expect(m.layers.map((l) => [l.id, l.visible])).toEqual([["title", true], ["logo", false]]);
  });

  it("titre rose, logo masqué, bouton retiré : la copie en 9:16 les garde, sans bouton « OK »", async () => {
    const u = await createUser(`formats-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test");
    const p = loadProject(seedImageFixture(u.id, "cosmetic")), photo = await sharp({ create: { width: 1600, height: 1600, channels: 3, background: "#8a7" } }).jpeg().toBuffer();
    const marque = await sharp({ create: { width: 400, height: 120, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } } }).png().toBuffer();
    const lire = (id: string) => (id === "photo-1" ? photo : id === "logo-1" ? marque : null);
    const carre = { platform: "meta_feed", aspect: "1:1", width: 1080, height: 1080, label: "1:1", safe: { top: 0.05, bottom: 0.06, side: 0.05 } } as never;
    const story = { platform: "meta_story", aspect: "9:16", width: 1080, height: 1920, label: "9:16", safe: { top: 0.14, bottom: 0.2, side: 0.06 } } as never;
    const { doc } = await fr(() => composeAd({ format: carre, layout: "editorial", palette: palette(p), typo: brandTypo(p), art: adArt(p, brandTypo(p)), brand: p.name, headline: "Le matin commence ici.", subline: "Une ligne", cta: "Découvrir", background: photo, product: null, logo: marque, ids: { background: "photo-1", product: null, logo: "logo-1", logoLight: null } } as never));
    const sienne: AdDocument = { ...doc, meta: { ...doc.meta, source: "user" }, layers: doc.layers.filter((l) => l.role !== "cta" && !l.id.startsWith("cta")).map((l) => (l.id === "title" ? { ...l, color: "#FF00AA", userEdited: true } as Layer : l.id === "logo" ? { ...l, visible: false, userEdited: true } : l)) };
    for (const neuve of [await fr(() => relayoutDoc(sienne, story, lire)), await fr(() => restyleDoc(sienne, { layout: "split" }, lire))]) {
      expect(neuve).not.toBeNull();
      expect(neuve!.layers.filter((l) => l.role === "cta")).toEqual([]);
      expect(neuve!.layers.find((l) => l.id === "logo")?.visible ?? false).toBe(false);
    }
    expect(de<TextLayer>((await fr(() => relayoutDoc(sienne, story, lire)))!, "title").color).toBe("#FF00AA");
  }, 120_000);
});

describe("la bibliothèque de modèles", () => {
  it("l'aperçu d'un modèle est ce que le client obtient en le choisissant : sa photo passée en noir et blanc le reste dans les deux", async () => {
    const u = await createUser(`modeles-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test"), pid = seedImageFixture(u.id, "cosmetic"), p = loadProject(pid);
    const image = async (hex: string, w: number, h: number, role: string) => (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: w, height: h, channels: 3, background: hex } }).png().toBuffer(), name: `${role}.png`, mime: "image/png", role, origin: "upload" })).id;
    const photo = await image("#d2451e", 1400, 1400, "lifestyle"), marque = await image("#141414", 400, 120, "logo"), lire = (id: string) => assetData(getAsset(id)!);
    const carre = { platform: "meta_feed", aspect: "1:1", width: 1080, height: 1080, label: "1:1", safe: { top: 0.05, bottom: 0.06, side: 0.05 } } as never;
    const { doc } = await fr(() => composeAd({ format: carre, layout: "editorial", palette: palette(p), typo: brandTypo(p), art: adArt(p, brandTypo(p)), brand: p.name, headline: "Le matin commence ici.", subline: "Une ligne", cta: "Découvrir", background: lire(photo), product: null, logo: lire(marque), ids: { background: photo, product: null, logo: marque, logoLight: null }, conceptId: "c1" } as never));
    const grise = (await fr(() => applyStyle(pid, doc, { layout: "poster", variant: { treatment: "mono" } })))!;
    const vu = (await fr(() => styleGallery(pid, grise, "studio"))).find((x) => x.layout === "detail")!, obtenu = (await fr(() => applyStyle(pid, grise, { layout: "detail" })))!;
    const couleur = async (b: Buffer) => { const { data, info } = await sharp(b).resize(60, 60, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let i = 0; i < data.length; i += info.channels) n += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]); return n / (data.length / info.channels); };
    const apercu = await couleur(Buffer.from(vu.preview!.split(",")[1], "base64")), rendu = await couleur(await renderDocToBuffer(obtenu, await docImages(pid, obtenu), "png"));
    expect(Math.abs(apercu - rendu), `aperçu ${apercu.toFixed(1)}, obtenu ${rendu.toFixed(1)}`).toBeLessThan(6);
  }, 120_000);
});

describe("la retouche écrite d'une vidéo", () => {
  const plan = (id: string, durationS: number, source: object = { kind: "image", assetId: "img", motion: "push_in", crop: null }) => ({ id, shotId: id, label: `plan ${id}`, part: id === "a" ? "hook" : "demonstration", durationS, source, overlays: [], transitionIn: { kind: "cut", durationS: 0 } });
  const video = (durees: number[], filme = false) => ({ version: 1, width: 1080, height: 1920, fps: 30, aspect: "9:16", platform: "reels", safe: { top: 0, bottom: 0, side: 0 }, clips: durees.map((d, i) => plan("abcdef"[i], d, filme ? { kind: "video", assetId: "vid", inS: 0, outS: d, muted: true } : undefined)), subtitles: { style: { enabled: true, size: 56, offsetY: 0, position: "bottom" }, cues: [] }, audio: { voice: [], voiceId: null, music: { source: "synth", mood: "calm", gainDb: -14 }, sfx: [], duckingDb: -10, loudnessLufs: -14 }, brand: { palette: {}, fonts: { heading: "Inter", body: "Inter" }, name: "B" }, disclosure: null, meta: { intent: "video_ad", source: "engine", createdFrom: null, runId: null } }) as unknown as VideoDocument;
  const faire = (d: VideoDocument, mots: string) => { const r = fr(() => localVideoEdit(d, mots)); return r.local ? { duree: Math.round(timeline(fr(() => applyVideoOps(d, r.ops))).total * 10) / 10, plans: fr(() => applyVideoOps(d, r.ops)).clips.map((c) => c.durationS), dit: r.summary } : { dit: r.reason }; };

  it("« raccourcis à 15 secondes », l'exemple écrit à l'écran, donne une vidéo de 15 secondes", () => {
    expect(faire(video([6, 8, 8]), "raccourcis à 15 secondes")).toMatchObject({ duree: 15, dit: "vidéo : 22 s → 15 s" });
    expect(faire(video([6, 8, 8]), "Shorten to 15 seconds").duree).toBe(15);
    expect(faire(video([1, 8, 8]), "raccourcis à 9 secondes").plans).toEqual([1, 4, 4]); // un plan déjà court n'est pas réduit à rien
    expect(faire(video([4, 6]), "raccourcis à 15 secondes")).toEqual({ dit: "Cette vidéo dure déjà 10 s." });
    expect(faire(video([4, 6]), "allonge à 20 secondes").duree).toBe(20);
  });

  it("un plan nommé change seul ; « de 3 secondes » retire trois secondes ; un plan filmé ne dure pas plus que ce qui a été filmé", () => {
    expect(faire(video([6, 8, 8]), "raccourcis l'introduction à 2 secondes").plans).toEqual([2, 8, 8]);
    expect(faire(video([6, 8, 8]), "raccourcis de 3 secondes").duree).toBe(19);
    expect(faire(video([6, 8, 8]), "raccourcis l'introduction").plans).toEqual([4.2, 8, 8]);
    expect(faire(video([4, 6], true), "allonge à 20 secondes")).toEqual({ dit: "Ces plans filmés ne peuvent pas durer plus longtemps." });
  });

  it("couper la musique puis la remettre rend le même morceau, d'un bouton ou par écrit", async () => {
    const f = await clientFixture({ services: false, strategy: null, copySource: "ai" });
    grantProjectPlan(f.pid, "dominer"); state.user = { ...f.user, role: "client" };
    const p = loadProject(f.pid), cle = "vid:essai-musique", png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#8a7" } }).png().toBuffer();
    const a = await saveAsset({ projectId: f.pid, userId: f.user.id, data: png, name: "plan.png", mime: "image/png", role: "lifestyle", origin: "upload" });
    const doc = fr(() => buildSceneDoc(p, [0, 1, 2].map(() => ({ assetId: a.id, durationS: 4, generated: false })), localScenePlan(p, null, { as: "ad" }), "9:16", "ad")), morceau = { ...doc.audio.music!, style: "bistro", mood: "calm" };
    saveVideoVersion(f.pid, cle, { ...doc, audio: { ...doc.audio, music: morceau } } as VideoDocument);
    const geste = async (body: object) => { const r = await ficheVideo(new Request("http://localhost/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: f.pid, docKey: cle }) } as never); return { statut: r.status, ...(await r.json()) }; };
    const coupee = await geste({ action: "ops", ops: [{ op: "music", music: null }] });
    expect([coupee.statut, coupee.doc.audio.music, coupee.musique]).toEqual([200, null, morceau]);
    expect((await geste({ action: "ops", ops: [{ op: "music", music: coupee.musique }] })).doc.audio.music).toEqual(morceau);
    expect((await geste({ action: "edit", instruction: "coupe la musique" })).doc.audio.music).toBeNull();
    expect(await geste({ action: "edit", instruction: "remets la musique" })).toMatchObject({ edit: { local: true, summary: "musique remise" }, doc: { audio: { music: morceau } } });
    expect((await geste({ action: "edit", instruction: "mets une musique rythmée" })).doc.audio.music.mood).toBe("pulse");
  }, 120_000);

  it("répond dans la langue de l'écran", () => {
    const en = runWithLang({ ui: "en", content: "fr" }, () => localVideoEdit(video([6, 8]), "remove the music"));
    expect(en).toMatchObject({ local: true, summary: "music removed" });
  });
});

describe("une vidéo courte", () => {
  it("un nom un peu long tient dans 10 secondes : le texte se lit, et le contrôle de la vidéo ne la refuse plus", async () => {
    const u = await createUser(`courte-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test");
    // L'accroche change d'un projet à l'autre : plusieurs projets, pour les voir toutes.
    const projets = Array.from({ length: 6 }, () => loadProject(seedImageFixture(u.id, "cosmetic"))).map((p) => ({ ...p, product: { ...p.product, name: "Sérum hydratant à l'eau de rose de Damas" } }));
    for (const p of projets) for (const text of ["10 secondes", "12 secondes", "15 secondes", ""]) for (const purpose of ["video_ad", "social_content"]) {
      const intent = fr(() => videoIntent(p, { text, kind: purpose, platform: "reels" } as never)), st = fr(() => videoStrategy(p, intent)), s = fr(() => localScript(adInsight(p), st, intent)), cas = `${purpose} « ${text} »`;
      expect(s.issues, cas).toEqual([]);
      expect(Math.round(s.sections.reduce((n, x) => n + x.durationS, 0) * 10) / 10, cas).toBe(st.durationS);
      // La limite du contrôle final : 22 signes par seconde.
      for (const x of s.sections) for (const q of cuesForVoice("c", x.voice, x.durationS, 28, "q")) expect(q.text.length / (q.toS - q.fromS), `${cas} · ${q.text}`).toBeLessThanOrEqual(22);
    }
  });

  it("refusée par son contrôle, elle dit pourquoi, au lieu d'envoyer chercher une photo qui est là", async () => {
    const u = await createUser(`refusee-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test"), pid = seedImageFixture(u.id, "cosmetic");
    const film = (gate: object | undefined) => saveAsset({ projectId: pid, userId: u.id, data: videoByteFixture(), name: "essai.mp4", mime: "video/mp4", role: "video", origin: "generated", status: "rejected", meta: { gate } });
    const dit = async (gate: object | undefined, ui: "fr" | "en" = "fr") => { const a = await film(gate); return runWithLang({ ui, content: "fr" }, () => videoDelivery(pid, a.id)).then(() => "", (e) => e.message as string); };
    expect(await dit({ verdict: "REJECTED", reason: "à corriger : texte illisible" })).toBe("La vidéo n'a pas passé son contrôle : texte illisible. Ce qui est fait est gardé ; rien ne se relance tout seul.");
    expect(await dit({ verdict: "REJECTED", fatal: true, reason: "not to be kept: the product was altered" }, "en")).toMatch(/^The video didn't pass its check: the product was altered\./);
    expect(await dit(undefined)).toMatch(/il manque sa photo de départ, son fichier ou sa vérification/);
  });
});

describe("les campagnes", () => {
  const angle = (n: number): MarketingAngle => ({ id: SINA_ANGLE_IDS[n], title: `Angle ${n + 1}`, audience: "Des gens pressés", situation: "", notPriority: "", tension: "", motivation: "Gagner du temps", benefit: "Du calme", promise: "", rationale: "", proofs: [], objections: [], tone: "", vocabulary: [], visualDirection: "", emotions: [], callsToAction: [], contentIdeas: [], examples: { publication: "", advertisement: "", video: "", hero: "" }, recommended: false }) as unknown as MarketingAngle;
  const client = async () => { const f = await clientFixture({ services: false, strategy: null, copySource: "ai" }); grantProjectPlan(f.pid, "dominer"); state.user = { ...f.user, role: "client" }; return f; };
  const campagne = { name: "Rentrée", objective: "Ventes", networks: ["instagram", "facebook", "tiktok", "youtube", "pinterest", "linkedin", "google"], brief: { language: "fr" as const }, plan: { ads: [{ angle: "", primary: "Un texte.", headline: "Un titre", cta: "Découvrir", media: [] }] } };

  it("les sept réseaux proposés s'enregistrent tous", async () => {
    const f = await client(), { id } = fr(() => saveManualCampaign(loadProject(f.pid), f.user as never, campagne));
    expect(JSON.parse(one<{ networks: string }>("SELECT networks FROM campaigns WHERE id=?", id)!.networks)).toEqual(campagne.networks);
  });

  it("chaque réseau proposé donne son pack, LinkedIn compris", async () => {
    const f = await client(), { id } = fr(() => saveManualCampaign(loadProject(f.pid), f.user as never, campagne));
    for (const r of REGIE_IDS) {
      const rep = await pack(new Request(`http://localhost/x?regie=${r}`), { params: Promise.resolve({ id: f.pid, cid: id }) } as never);
      expect([r, rep.status, rep.headers.get("content-type")]).toEqual([r, 200, "application/zip"]);
    }
  });

  it("la ranger ou la corriger ne la fait pas passer sous un autre angle", async () => {
    const f = await client(), p = () => loadProject(f.pid), premier = activateSinaAngle(f.pid, angle(0), crypto.randomUUID());
    const { id } = fr(() => saveManualCampaign(p(), f.user as never, campagne));
    expect(recordedContentStrategy(f.pid, "campaign", id)?.angleId).toBe(premier.angleId);
    activateSinaAngle(f.pid, angle(1), crypto.randomUUID());
    fr(() => saveManualCampaign(p(), f.user as never, { ...campagne, id, status: "archived" }));
    fr(() => saveManualCampaign(p(), f.user as never, { ...campagne, id, name: "Rentrée douce", status: "draft" }));
    expect(recordedContentStrategy(f.pid, "campaign", id)?.angleId).toBe(premier.angleId);
  });
});

describe("« Proposer les annonces »", () => {
  it("chaque clic est une nouvelle demande : changer le public ne fait plus tomber sur la version simplifiée", async () => {
    const u = await createUser(`annonces-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test"), pid = seedImageFixture(u.id, "cosmetic"), cles: string[] = [];
    grantProjectPlan(pid, "dominer");
    const { deps } = mockAdDeps({ userId: u.id, projectId: pid });
    deps.writeCopy = async (_consigne, demande, cle) => { cles.push(cle); return cleanCopies(demande); };
    for (const audience of ["Les voisins du quartier", "Les parents pressés"]) expect((await fr(() => runAdEngineV2(null, pid, { count: 2, audience, copyOnly: true }, deps))).concepts.every((c) => c.copyBy === "ai")).toBe(true);
    expect(cles).toHaveLength(2);
    expect(new Set(cles).size).toBe(2);
  });
});

describe("une boutique montée avec SINA (tout au Catalogue, aucun produit à part)", () => {
  it("cherche et crée des images de son univers : la demande par défaut s'arrêtait sur une erreur", async () => {
    const u = await createUser(`univers-${crypto.randomUUID()}@example.invalid`, "synthetic-test-only", "Test"), pid = seedImageFixture(u.id, "cosmetic");
    run("UPDATE projects SET product_json='{}', catalog_json='[]' WHERE id=?", pid);
    // Rien au Catalogue non plus : aucun mot à chercher, mais aucune erreur.
    expect(buildBrief(loadProject(pid), { kind: "ambiance", topic: "une lumière douce" }).queries).toEqual([]);
    saveCatalog(pid, [{ key: "k1", name: "Café d'Éthiopie en grains", category: "Café", price: 1450, compareAt: null, description: "Un café doux, torréfié chaque mardi.", features: [], originalAssetId: null }]);
    const p = loadProject(pid), b = buildBrief(p, { kind: "ambiance" });
    expect(produitRepere(p)).toMatchObject({ name: "Café d'Éthiopie en grains", category: "Café" });
    expect(b.understanding.id).not.toBe("generic");
    expect(b.queries.length).toBeGreaterThan(0);
    expect(b.queries.every((q) => typeof q === "string" && q.split(" ").length >= 2)).toBe(true);
    // Un projet qui a son produit garde le sien.
    expect(produitRepere({ product: { ...p.product, name: "Tisane du soir" }, catalog: p.catalog }).name).toBe("Tisane du soir");
  });
});

describe("les images et les vidéos", () => {
  it("une entreprise de services sans angle monte ses images et cherche des plans ; une vidéo qui parle à quelqu'un le demande toujours", async () => {
    const f = await clientFixture({ services: true, strategy: null, copySource: "ai" });
    grantProjectPlan(f.pid, "dominer");
    for (const type of ["video.montage", "video.bank.stock", "video.bank.ai"]) expect(jobStrategy(f.pid, type, {}), type).toBeNull();
    expect(() => jobStrategy(f.pid, "video.scenes", { request: { as: "post" } })).toThrowError(expect.objectContaining({ code: "strategy_communication_choice_required" }));
  });

  it("« Produit en situation », payé à l'IA, porte le badge « IA » et se trouve sous « Créées par l'IA »", () => {
    const cree = (role: string, origin: string) => sourceOf({ origin: "generated", role, meta: { imageV2: { origin } } } as never);
    expect([cree("scene", "generated"), cree("ambiance", "generated"), cree("packshot", "edited")]).toEqual(["ai", "ai", "ai"]);
    expect(cree("scene", "stock")).toBe("studio");
    expect(sourceOf({ origin: "generated", role: "cutout", meta: { retouche: { deVous: true } } } as never)).toBe("mine");
  });

  it("la demande et tout ce que SINA y ajoute partent entiers : 600 signes, plus 200", () => {
    expect(NativeImageRequestSchema.safeParse({ kind: "usage_scene", topic: "x".repeat(600) }).success).toBe(true);
    expect(NativeImageRequestSchema.safeParse({ kind: "usage_scene", topic: "x".repeat(601) }).success).toBe(false);
  });

  it("douze fichiers choisis, douze envoyés, chacun à sa place ; un mauvais ne fait pas perdre les autres", async () => {
    const envois: { nom: string; role: unknown }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { const f = init.body as FormData, x = f.get("files") as File; envois.push({ nom: x.name, role: f.get("role") }); return x.name === "7.mp4" ? Response.json({ error: "Fichier illisible." }, { status: 415 }) : Response.json({ assets: [{ id: x.name }] }); }));
    const r = await envoyerFichiers("p", Array.from({ length: 12 }, (_, i) => new File(["x"], `${i + 1}.mp4`, { type: "video/mp4" })), { role: "original", medias: true, t: (f) => f });
    expect(envois).toHaveLength(12);
    expect(envois.every((e) => e.role === "original")).toBe(true);
    expect(r.filter((x) => !x.ok)).toEqual([{ nom: "7.mp4", ok: false, raison: "Fichier illisible." }]);
  });
});
