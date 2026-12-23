/**
 * LES VIDÉOS DE L'ATELIER, DU CLIC À « MES CRÉATIONS » (23 décembre 2026). Trouvé en suivant une vidéo jusqu'au bout : sans modèle vidéo branché,
 * « Le déballage » rendait une photo animée sans le dire sur sa carte, et la comptait dans les vidéos du mois ; avec un modèle, l'image de départ
 * partait aussi comme image de fin (la boîte devait finir fermée) ; et « L'offre du moment » partait sans offre. La route, l'accord, la tâche et le
 * montage sont les vrais ; seuls les fournisseurs sont joués par la doublure : aucun appel, aucune dépense.
 */
vi.mock("@/lib/public-download", () => import("./public-download-double"));
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/atelier", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
vi.mock("@/components/studio/project-context", () => ({ useProject: () => ({ id: "p1", data: null, reload: async () => {}, error: null }), useOptionalProject: () => null }));
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

const session = vi.hoisted(() => ({ user: null as never as { id: string } }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => session.user, currentUser: async () => session.user }));

// Le vrai montage, en petit et à peu d'images par seconde : l'essai regarde ce qui part et ce qui est compté, pas la netteté.
vi.mock("@/lib/video-v2/store", async (orig) => { const m = await orig<typeof import("@/lib/video-v2/store")>(); return { ...m, renderVideoFile: (pid: string, doc: Parameters<typeof m.renderVideoFile>[1], o: object = {}) => m.renderVideoFile(pid, doc, { ...o, scale: 0.25, fps: 6 }) }; });

const VEO = "vertex:veo-3.1-lite-generate-001";
type Corps = { instances: { prompt: string; image?: object; lastFrame?: object }[]; parameters: { aspectRatio: string; durationSeconds: number } };

describe("les vidéos de l'atelier", async () => {
  process.env.OPENAI_API_KEY = "doublure"; process.env.ANTHROPIC_API_KEY = "doublure"; process.env.DOUBLURE_IMAGE_MS = "0";
  const vrai = globalThis.fetch;
  // @ts-expect-error module d'essai, sans types
  await import("../scripts/essai-client/doublure.mjs");
  const doublure = globalThis.fetch, plans: Corps[] = [], departs: { size: string; prompt: string }[] = [];
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.endsWith(":predictLongRunning")) plans.push(JSON.parse(String(init?.body)));
    if (/\/images\/(edits|generations)$/.test(url)) { const c = init?.body instanceof FormData ? Object.fromEntries([...init.body.entries()].filter(([, v]) => typeof v === "string")) : JSON.parse(String(init?.body)); departs.push({ size: c.size, prompt: c.prompt }); }
    return doublure(input, init);
  };
  const { createUser } = await import("@/lib/auth");
  const { id: newId, now, one, run } = await import("@/lib/db");
  const { grantProjectPlan } = await import("@/lib/project-subscriptions");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { saveAsset } = await import("@/lib/library");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { mediaPoll } = await import("@/lib/ai/media-providers");
  const { claimNext, completeJob, failJob, getJob, JobContext } = await import("@/lib/jobs");
  const { runForUser } = await import("@/lib/ai/access");
  const { withTrace } = await import("@/lib/ai/trace");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { handlers } = await import("../worker/handlers");
  const { loadProject } = await import("@/lib/projects");
  const { etatAtelier } = await import("@/lib/atelier/service");
  const { inscrireCreation } = await import("@/lib/atelier/journal");
  const { videosFaitesDuMois } = await import("@/lib/videos-du-mois");
  const { modeleVideo, reglagesDuModele } = await import("@/lib/atelier/modeles-videos");
  const { projectCreations } = await import("@/lib/video-v2/journal");
  const { LangProvider } = await import("@/components/i18n");
  const { VideosSection, ModeleDialog, MurCreations } = await import("@/components/studio/tab-atelier");
  const route = await import("@/app/api/projects/[id]/creative/video/route");
  const attente = mediaPoll.directMs; mediaPoll.directMs = 1;
  afterAll(() => { globalThis.fetch = vrai; mediaPoll.directMs = attente; setSetting("provider.vertex.apiKey", null); for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DOUBLURE_IMAGE_MS"]) delete process.env[k]; });
  setSetting("ai.prices.checkedAt", String(Date.now()));
  setSetting("suivi.studioPhoto", "0");
  setJsonSetting("ai.media.models", { [VEO]: { enabled: true, confirmedAt: Date.now() } });
  const brancher = (oui: boolean) => setSetting("provider.vertex.apiKey", oui ? "doublure" : null);
  beforeEach(() => { plans.length = 0; departs.length = 0; brancher(false); });

  async function client(forfait: "vendre" | "dominer" = "dominer", metier: "cosmetic" | "artisan" = "cosmetic") {
    const u = await createUser(`videos-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
    const pid = seedImageFixture(u.id, metier); grantProjectPlan(pid, forfait);
    await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 1100, channels: 3, background: "#8a5a3c" } }).png().toBuffer(), name: "photo.png", mime: "image/png", role: "original", origin: "upload", status: "approved", meta: {} });
    const ctx = { params: Promise.resolve({ id: pid }) };
    const envoyer = async (b: object) => { const r = await route.POST(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), ctx); return { statut: r.status, ...(await r.json()) }; };
    /** Comme la tâche de fond : au nom du client, sous le plafond écrit dans la tâche. */
    const jouer = async (jid: string, type: "video.scenario" | "video.scenes") => {
      const j = claimNext([type])!; expect(j.id).toBe(jid); const p = JSON.parse(j.payload);
      try { const r = await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(u.id, () => withTrace({ jobId: j.id, projectId: pid, costCapMicro: p.costCapMicro }, () => handlers[type](new JobContext(j))), "normal", pid)); completeJob(j.id, r); } catch (e) { failJob({ ...getJob(j.id)!, attempts: 9 } as never, e); }
      return getJob(j.id)!;
    };
    const demande = (id: string, o: object = {}) => { const m = modeleVideo(id)!, r = reglagesDuModele(m); return { generation: r.generation, as: r.as, aspect: r.aspect, scenes: r.scenes, totalS: r.totalS, music: false, modele: id, request: `${m.scene}. Aucune personne, aucune main.`, ...o }; };
    /** Du prix à la vidéo rendue, comme sur l'écran : le scénario, l'accord, la création. */
    const filmer = async (d: object, changer?: (s: { scenes: { motion: string }[] }) => object) => {
      const q = await envoyer({ action: "quote", ...d }); expect(q.allowed, q.reason).toBe(true);
      const p = await envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro, ...d }); expect(p.statut, p.error).toBe(200);
      const ecrit = await jouer(p.scenarioJobId, "video.scenario"); expect(ecrit.error).toBeNull();
      const scenario = JSON.parse(ecrit.result!).scenario;
      const v = await envoyer({ action: "plan", ...d, scenarioJobId: p.scenarioJobId, draftPlan: changer ? changer(scenario) : scenario }); expect(v.statut, v.error).toBe(200);
      const l = await envoyer({ action: "create", ...d, scenarioJobId: p.scenarioJobId, approvalToken: v.approvalToken, approvedEstimateMicro: v.estimateMicro }); expect(l.statut, l.error).toBe(200);
      const fin = await jouer(l.jobId, "video.scenes"); expect(fin.error).toBeNull();
      return { q, scenario, resultat: JSON.parse(fin.result!), tache: l.jobId as string };
    };
    return { u, pid, envoyer, jouer, demande, filmer, etat: () => runWithLang({ ui: "fr", content: "fr" }, () => etatAtelier(u.id, loadProject(pid))) };
  }
  const rendu = (x: React.ReactElement) => renderToStaticMarkup(h(LangProvider, { initial: "fr", children: x }));
  const texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

  it("sans modèle vidéo : « photo animée pour l'instant » se lit sur la carte et dans la fenêtre, avant le clic", async () => {
    const c = await client(), e = c.etat() as never as React.ComponentProps<typeof VideosSection>["etat"];
    const cartes = rendu(h(VideosSection, { etat: e, onChoisir: () => {} }));
    for (const m of e.modelesVideos.filter((x) => !x.gratuit)) {
      expect(m.planSur, m.id).toBeTruthy();
      expect(cartes, m.id).toMatch(new RegExp(`data-atelier-photo-animee="${m.id}">Photo animée pour l&#x27;instant<`));
      const carte = texte(cartes.slice(cartes.indexOf(`data-atelier-modele-video="${m.id}"`), cartes.indexOf("</article>", cartes.indexOf(`data-atelier-modele-video="${m.id}"`))));
      expect(carte, m.id).toContain(m.pourLInstant![0]);
      expect(carte, m.id).not.toContain(m.quoi[0]);
      const fenetre = texte(rendu(h(ModeleDialog, { etat: e, modele: m, onClose: () => {}, projectId: c.pid, onAvantApres: () => {} })));
      expect(fenetre, m.id).toContain("Photo animée pour l'instant");
      expect(fenetre, m.id).toContain(m.pourLInstant![0]);
    }
    // Le produit ne tourne pas : ni l'aperçu ni les mots ne le laissent croire ; rien n'est « relu » quand rien n'est filmé.
    expect(e.modelesVideos.find((m) => m.id === "tourne")!.geste).toBe("rapprochement");
    expect(texte(cartes)).toContain("Pour l'instant, vos vidéos animent vos vraies photos");
    expect(texte(cartes)).toContain("Une photo animée ne compte pas dans vos 6 vidéos du mois.");
    expect(texte(cartes)).not.toMatch(/est relu|image validée/);
    // Avec un modèle vidéo, les cartes redeviennent celles des plans filmés.
    brancher(true);
    const film = c.etat() as never as React.ComponentProps<typeof VideosSection>["etat"], filmees = rendu(h(VideosSection, { etat: film, onChoisir: () => {} }));
    expect(filmees).not.toContain("data-atelier-photo-animee");
    expect(texte(filmees)).toContain("chaque plan filmé est relu avant de vous être montré");
    expect(film.modelesVideos.find((m) => m.id === "tourne")!.geste).toBe("demi-tour");
  });

  it("une photo animée montre le produit entier, et jamais un mot sur lui : ni une photo carrée agrandie jusqu'à le couper, ni un titre ou un bouton posé dessus", async () => {
    const { latestVideo, loadVideoSources } = await import("@/lib/video-v2/store"), { renderStill } = await import("@/lib/video-v2/render"), { tmpDir } = await import("@/lib/storage"), { dansUnAutreFormat, photosEntieres } = await import("@/lib/video-v2/montage-fini"), { docAvantApres } = await import("@/lib/atelier/avant-apres"), { buildSceneDoc, sceneTiming } = await import("@/lib/video-v2/three-scenes"), { buildCreativeBrief } = await import("@/lib/video-v2/creative-brief"), { SIZES } = await import("@/lib/video-v2/doc");
    const c = await client(); run("UPDATE assets SET deleted_at=? WHERE project_id=? AND kind='image'", now(), c.pid);
    /** Une photo dont les quatre bords ont leur couleur : une coupe se voit aussitôt. `matiere` : des rayures jusqu'aux bords, aucun vide autour. */
    const photo = async (w: number, haut: number, matiere = false) => { const b = Math.round(Math.min(w, haut) * 0.08), r = (x: number, y: number, l: number, t: number, f: string) => `<rect x="${x}" y="${y}" width="${l}" height="${t}" fill="${f}"/>`; return saveAsset({ projectId: c.pid, userId: c.u.id, data: await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${haut}">${r(0, 0, w, haut, "#d8c8b4")}${r(0, 0, w, b, "#ff0000")}${r(0, haut - b, w, b, "#00ff00")}${r(0, 0, b, haut, "#0000ff")}${r(w - b, 0, b, haut, "#ffff00")}${matiere ? Array.from({ length: Math.floor(haut / 40) }, (_, k) => r(0, k * 40, b, 20, "#0000b0") + r(w - b, k * 40, b, 20, "#b4b400")).join("") : ""}</svg>`)).jpeg({ quality: 95 }).toBuffer(), name: "photo.jpg", mime: "image/jpeg", role: "original", origin: "upload" }); };
    const carree = await photo(1200, 1200);
    const { q, resultat } = await c.filmer(c.demande("deballage"));
    // La phrase dite avant le prix est la vraie : cette photo n'est pas détourée.
    expect(q.planSur).toMatch(/la vraie photo du produit, entière/); expect(q.planSur).not.toMatch(/détourée/);
    const doc = latestVideo(c.pid, resultat.docKey)!.doc;
    /** Les couleurs des quatre bords trouvées dans l'image rendue, à l'instant demandé : une bande coupée n'a plus sa largeur. */
    const bords = async (d: typeof doc, k: number, instant: number) => {
      const seul = { ...d, clips: [{ ...d.clips[k], overlays: [], transitionIn: { kind: "cut" as const, durationS: 0 } }], subtitles: { ...d.subtitles, cues: [] } }, dir = tmpDir("essai-bords");
      const { data, info } = await sharp(await renderStill(seul, await loadVideoSources(c.pid, seul, dir), instant, 0.5)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const teinte = (x: number, y: number) => { const i = (Math.round(y) * info.width + Math.round(x)) * info.channels; return [data[i], data[i + 1], data[i + 2]].map((v) => (v > 127 ? 1 : 0)).join(""); };
      const milieu = Array.from({ length: info.width }, (_, x) => teinte(x, info.height * 0.52));
      return { bleu: milieu.filter((x) => x === "001").length, jaune: milieu.filter((x) => x === "110").length, dedans: milieu.filter((x) => x === "111").length, largeur: info.width };
    };
    /** Le bleu à gauche et le jaune à droite gardent toute leur largeur (`part`, comptée sur ce qu'il y a entre eux) au début, au milieu et à la fin du mouvement. */
    const entier = async (d: typeof doc, k: number, part = 96 / 1008) => { for (const t of [0.05, d.clips[k].durationS / 2, d.clips[k].durationS - 0.05]) { const b = await bords(d, k, t); for (const x of [b.bleu, b.jaune]) expect(x / b.dedans, `${k} à ${t}`).toBeGreaterThan(part * 0.92); } };
    await entier(doc, 0);
    // La caméra qui s'approche ne coupe rien non plus : ni une photo sans vide autour, ni un produit photographié de près, qui garde sa photo d'un bord à l'autre.
    const approche = async (id: string) => { const p = loadProject(c.pid); return photosEntieres(p, buildSceneDoc(p, [{ assetId: id, durationS: 6, generated: false, safe: { kind: "photo", camera: "push_in" } }], { scenes: [{ still: "x", motion: "x", title: "Le plaisir de rentrer chez soi", voice: "" }], line: "", cta: "", voiceEnd: "" } as never, "9:16", "post", sceneTiming(1, 6), true, buildCreativeBrief(p, { durationS: 6, width: 1080, height: 1920, platform: "reels" }))); };
    await entier(await approche((await photo(1200, 1200, true)).id), 0);
    const serre = await saveAsset({ projectId: c.pid, userId: c.u.id, data: await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200"><rect width="1200" height="1200" fill="#f4efe8"/><rect x="24" y="300" width="1152" height="600" fill="#8a5a3c"/><rect x="24" y="300" width="60" height="600" fill="#0000ff"/><rect x="1116" y="300" width="60" height="600" fill="#ffff00"/></svg>')).jpeg({ quality: 95 }).toBuffer(), name: "serre.jpg", mime: "image/jpeg", role: "original", origin: "upload" });
    const pres = await approche(serre.id), source = pres.clips[0].source as unknown as { ampleur?: number; doc: { width: number; layers: { id: string; w: number }[] } };
    expect(source.doc.layers.find((l) => l.id === "product")!.w).toBe(source.doc.width); expect(source.ampleur).toBeGreaterThan(0.3); expect(source.ampleur).toBeLessThan(1);
    const alaFin = await bords(pres, 0, 5.95); expect(Math.min(alaFin.bleu, alaFin.jaune) / (alaFin.largeur * 0.05)).toBeGreaterThan(0.97);
    /** Le titre, puis la marque, sa phrase et le bouton : tout reste au-dessus de la photo ou du produit détouré. */
    const horsDuProduit = (d: typeof doc, assetId: string) => { for (const x of d.clips) { const l = (x.source as unknown as { doc: { layers: { assetId?: string; y: number }[] } }).doc.layers.find((y) => y.assetId === assetId); if (!l) continue; expect(x.overlays.length).toBeGreaterThan(0); for (const m of x.overlays) expect(m.y + m.h, m.id).toBeLessThanOrEqual(l.y + 1); } };
    horsDuProduit(doc, carree.id);
    // Au moment où la marque arrive, le titre s'est effacé.
    const mots = doc.clips.at(-1)!.overlays, voile = mots.find((m) => m.id === "fin-voile")!, marque = mots.find((m) => m.id.startsWith("closing-"))!;
    expect(voile.anim!.delay).toBeLessThan(marque.anim!.delay); expect(mots.indexOf(voile)).toBeLessThan(mots.indexOf(marque));
    const detoure = await saveAsset({ projectId: c.pid, userId: c.u.id, data: await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1100"><rect x="120" y="60" width="460" height="980" rx="70" fill="#8a5a3c"/></svg>`)).png().toBuffer(), name: "produit.png", mime: "image/png", role: "cutout", origin: "generated", status: "ready" });
    for (const forme of ["9:16", "4:5", "1:1", "16:9"] as const) for (const [kind, id] of [["cutout", detoure.id], ["photo", carree.id]] as const) {
      const p = loadProject(c.pid), brut = buildSceneDoc(p, [{ assetId: id, durationS: 6, generated: false, safe: { kind, camera: "pan_right" } }], { scenes: [{ still: "x", motion: "x", title: "Le plaisir de rentrer chez soi", voice: "" }], line: "Un moment simple.", cta: "Découvrir", voiceEnd: "" } as never, forme, "post", sceneTiming(1, 6), true, buildCreativeBrief(p, { durationS: 6, width: SIZES[forme].w, height: SIZES[forme].h, platform: "reels" }));
      const pose = await photosEntieres(p, brut);
      // Déclinée dans un autre format : reposée pour lui, son fond sur tout l'écran (il restait en colonne au milieu).
      for (const autre of (["1:1", "16:9"] as const).filter((x) => x !== forme)) { const d = await dansUnAutreFormat(p, pose, autre), fond = (d.clips[0].source as unknown as { doc: { layers: { id: string; x: number; y: number; w: number; h: number }[] } }).doc.layers.find((l) => l.id === "bg")!; horsDuProduit(d, id); expect([fond.x, fond.y, fond.w, fond.h]).toEqual([0, 0, SIZES[autre].w, SIZES[autre].h]); }
      if (pose.clips[0].source.kind === "doc") horsDuProduit(pose, id); else expect([forme, kind]).toEqual(["1:1", "photo"]); // seule une photo de la même forme remplit l'écran
    }
    // L'avant et l'après : les deux photos entières, quelle que soit leur forme.
    const large = await photo(1600, 1000), montage = await photosEntieres(loadProject(c.pid), docAvantApres(loadProject(c.pid), carree.id, large.id, "9:16"));
    await entier(montage, 0); await entier(montage, 1, 80 / 1440);
    // Une photo déjà verticale remplit l'écran, comme avant.
    const haute = await photo(1080, 1900);
    expect((await photosEntieres(loadProject(c.pid), docAvantApres(loadProject(c.pid), haute.id, carree.id, "9:16"))).clips[0].source).toMatchObject({ kind: "image", assetId: haute.id });
  });

  it("les mots d'une vidéo ne se recouvrent jamais et se lisent : le titre, les sous-titres, puis la marque, sa phrase et le bouton", async () => {
    const { latestVideo } = await import("@/lib/video-v2/store"), { contrastRatio } = await import("@/lib/video-v2/creative-guide");
    const offre = { offre: "−20 % sur votre première commande", offreFin: "Jusqu'au 31 décembre" };
    for (const [film, modele, o] of [[true, "offre", offre], [false, "offre", offre], [true, "tourne", { aspect: "1:1" }], [true, "pub-15", {}]] as const) {
      const c = await client(); brancher(film);
      const { resultat } = await c.filmer(c.demande(modele, o)), doc = latestVideo(c.pid, resultat.docKey)!.doc, st = doc.subtitles.style, dernier = doc.clips.at(-1)!, nom = `${modele} ${film ? "filmée" : "animée"}`;
      const bande = (l: { y: number; h: number }[]) => ({ de: Math.min(...l.map((x) => x.y)), a: Math.max(...l.map((x) => x.y + x.h)) }), titre = bande(dernier.overlays.filter((l) => l.id === "ov-text")), fin = dernier.overlays.filter((l) => l.id.startsWith("closing-")), marque = bande(fin);
      const haut = doc.safe.top + doc.height * 0.04 + st.offsetY, sousTitres = { de: haut, a: haut + st.size * 2.5 }, separes = (x: { de: number; a: number }, y: { de: number; a: number }) => x.a <= y.de + 1 || y.a <= x.de + 1;
      expect([st.position, separes(sousTitres, titre), separes(sousTitres, marque)], nom).toEqual(["top", true, true]);
      // On lit le titre, puis les sous-titres ; tout reste dans la partie que les boutons des réseaux ne couvrent pas.
      expect(sousTitres.de, nom).toBeGreaterThan(titre.a); expect(Math.max(sousTitres.a, marque.a), nom).toBeLessThanOrEqual(doc.height - doc.safe.bottom + 1);
      // Une offre reste écrite jusqu'au bout, avec sa date ; un autre titre laisse sa place à la marque (un voile l'efface) ou reste à côté d'elle.
      if (modele === "offre") { expect(separes(titre, marque), nom).toBe(true); expect(JSON.stringify(fin), nom).toContain("Jusqu'au 31 décembre"); expect(dernier.overlays.some((l) => l.id === "fin-voile"), nom).toBe(false); }
      // La marque et sa date se lisent : en encre sombre sur le fond clair des plans filmés (elles restaient en blanc), en blanc sur une photo sombre.
      const fond = dernier.source.kind === "doc" ? dernier.source.doc.background : "#f4f1ec";
      for (const l of fin) if (l.kind === "text") expect(contrastRatio(l.color, fond), `${nom} ${l.id}`).toBeGreaterThan(3);
    }
  });

  it("sans modèle vidéo : la vidéo se fait avec la vraie photo, arrive dans « Mes créations » et ne prend aucune des vidéos du mois", async () => {
    const c = await client("vendre");
    const { resultat } = await c.filmer(c.demande("deballage"));
    expect([plans.length, departs.length]).toEqual([0, 0]);
    expect(resultat.videoAssetId).toBeTruthy();
    expect(videosFaitesDuMois(c.pid, 0)).toBe(0);
    const e = c.etat(), faite = e.creations.find((x) => x.assetId === resultat.videoAssetId)!;
    expect(faite.outil).toBe("Photo animée par le Studio");
    // Le scénario a été payé : la fiche ne dit pas « gratuit ».
    expect(faite.costMicro).toBeGreaterThan(0);
    expect(faite.cout).not.toBe("gratuit");
    expect(projectCreations(c.pid)).toEqual([]);
  }, 180_000);

  it("le même scénario validé deux fois : la vidéo déjà faite est rendue, rien ne repart ; supprimée par le client, elle se remonte sans rien racheter", async () => {
    const c = await client("vendre"), d = c.demande("deballage"), { resultat, scenario } = await c.filmer(d);
    const scenarioJobId = one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? AND type='video.scenario'", c.pid)!.id, depense = () => one<{ n: number }>("SELECT COALESCE(SUM(cost),0) n FROM ai_calls WHERE project_id=?", c.pid)!.n, avant = depense();
    const valider = async () => { const v = await c.envoyer({ action: "plan", ...d, scenarioJobId, draftPlan: scenario }); return c.envoyer({ action: "create", ...d, scenarioJobId, approvalToken: v.approvalToken, approvedEstimateMicro: v.estimateMicro }); };
    const encore = await valider();
    expect([encore.statut, encore.reused, encore.videoAssetId, encore.jobId]).toEqual([200, true, resultat.videoAssetId, undefined]);
    run("UPDATE assets SET deleted_at=? WHERE id=?", now(), resultat.videoAssetId);
    const refaite = await valider(); expect([refaite.statut, refaite.reused]).toEqual([200, undefined]);
    const fin = await c.jouer(refaite.jobId, "video.scenes"); expect(fin.error).toBeNull();
    const video = JSON.parse(fin.result!).videoAssetId; expect(video).not.toBe(resultat.videoAssetId);
    expect(c.etat().creations.some((x) => x.assetId === video)).toBe(true);
    expect(depense()).toBe(avant);
  }, 180_000);

  it("avec un modèle vidéo : la boîte part entrouverte, s'ouvre, et rien ne lui demande de se refermer ; la vidéo compte une fois", async () => {
    brancher(true);
    const c = await client("vendre");
    const { resultat } = await c.filmer(c.demande("deballage"));
    expect(departs).toHaveLength(1);
    expect(departs[0].size).toBe("1152x2048");
    expect(plans).toHaveLength(1);
    const [i] = plans[0].instances;
    expect(i.image).toBeTruthy();
    expect(i.lastFrame).toBeUndefined();
    expect(i.prompt).toMatch(/the lid of the box lifts fully open by itself/);
    expect(i.prompt).not.toMatch(/does not move|perfectly still|no orbit/i);
    expect(videosFaitesDuMois(c.pid, 0)).toBe(1);
    // Le plan est inscrit avec le modèle qui l'a vraiment filmé, dans sa fiche et au journal des créations.
    expect(projectCreations(c.pid).map((x) => `${x.provider}:${x.model}`)).toEqual([VEO]);
    expect(JSON.parse(one<{ meta: string }>("SELECT meta FROM assets WHERE project_id = ? AND role = 'clip'", c.pid)!.meta).scenes.model).toBe(VEO);
    expect(c.etat().creations.find((x) => x.assetId === resultat.videoAssetId)!.outil).toBe("Vidéo guidée du Studio");
  }, 180_000);

  it("l'image de fin part seulement quand le geste revient au départ ; un 4:5 se filme en 9:16, le produit gardé au centre", async () => {
    brancher(true);
    const c = await client();
    const d = { generation: "staged", as: "post", aspect: "4:5", scenes: 1, totalS: 6, music: false, request: "Le flacon posé sur une pierre claire." };
    const geste = (motion: string) => (s: { scenes: { motion: string }[] }) => ({ ...s, scenes: s.scenes.map((x) => ({ ...x, motion })) });
    await c.filmer(d, geste("Plan fixe qui respire"));
    await c.filmer(d, geste("Tour autour du produit"));
    expect(plans.map((p) => !!p.instances[0].lastFrame)).toEqual([true, false]);
    expect(plans[1].instances[0].prompt).toMatch(/short arc in front of the product/);
    expect(plans.map((p) => p.parameters.aspectRatio)).toEqual(["9:16", "9:16"]);
    expect(departs.map((x) => x.size)).toEqual(["1152x2048", "1152x2048"]);
    for (const x of departs) expect(x.prompt).toMatch(/cropped to 4:5 around its centre: keep the whole product inside that central area/);
    // Une vidéo guidée faite sans modèle de l'atelier compte aussi, dès que l'IA l'a filmée.
    expect(videosFaitesDuMois(c.pid, 0)).toBe(2);
    expect(c.etat().creations).toEqual([]);
  }, 240_000);

  it("les vidéos du mois faites : une vidéo à filmer s'arrête avant de payer son scénario, avec ou sans modèle ; une photo animée reste possible", async () => {
    const c = await client("vendre");
    for (let k = 0; k < 3; k++) inscrireCreation({ projectId: c.pid, userId: c.u.id, assetId: null, geste: "video:cadeau", mode: "ensemble", kind: "video", provider: "studio-video", model: "ai", costMicro: 1 });
    const sansModele = { generation: "staged", as: "post", aspect: "9:16", scenes: 1, totalS: 6, music: false, request: "Le flacon posé sur une pierre claire." };
    expect((await c.envoyer({ action: "quote", ...sansModele })).allowed).toBe(true);
    expect(c.etat().modelesVideos.find((m) => m.id === "cadeau")).toMatchObject({ raison: null });
    brancher(true);
    for (const d of [c.demande("cadeau"), sansModele]) {
      const q = await c.envoyer({ action: "quote", ...d });
      expect([q.allowed, q.estimateMicro]).toEqual([false, 0]);
      expect(q.reason).toBe("Les 3 vidéos du mois sont faites. Elles reviennent au début du mois prochain.");
      expect((await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro, ...d })).statut).toBe(402);
    }
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id = ?", c.pid)!.n).toBe(0);
    expect(c.etat().modelesVideos.find((m) => m.id === "cadeau")!.raison).toMatch(/3 vidéos du mois sont faites/);
  });

  it("« L'offre du moment » montre son prix mais ne part pas sans l'offre écrite ; écrite, elle est posée mot pour mot", async () => {
    const c = await client(), d = c.demande("offre");
    const q = await c.envoyer({ action: "quote", ...d });
    expect(q.allowed, q.reason).toBe(true);
    for (const o of [{}, { offre: "   " }]) {
      const p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro, ...d, ...o });
      expect([p.statut, p.code]).toEqual([400, "atelier_offre"]);
      expect(p.error).toMatch(/jamais inventée/);
    }
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id = ?", c.pid)!.n).toBe(0);
    const avec = { ...d, offre: "−20 % sur tout le mois", offreFin: "Jusqu'au 31 décembre" };
    const p = await c.envoyer({ action: "plan", approvedScriptMicro: q.scriptMicro, ...avec });
    const s = JSON.parse((await c.jouer(p.scenarioJobId, "video.scenario")).result!).scenario;
    expect(s.scenes[0]).toMatchObject({ title: "−20 % sur tout le mois", titleSize: "large" });
    expect(s.line).toBe("Jusqu'au 31 décembre");
    // L'accord porte sur cette offre-là : la changer après coup demande un nouveau scénario.
    expect((await c.envoyer({ action: "plan", ...avec, offre: "−50 %", scenarioJobId: p.scenarioJobId, draftPlan: s })).statut).toBe(409);
  });

  it("une vidéo de l'atelier en cours se voit dans l'atelier, son scénario aussi ; celle d'un autre écran, non", async () => {
    const c = await client();
    const tache = (type: string, progress: number, request: object) => { const jid = newId(); run("INSERT INTO jobs (id, user_id, project_id, type, label, payload, status, progress, run_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", jid, c.u.id, c.pid, type, "essai", JSON.stringify({ request }), "queued", progress, now() + 86400_000 * 365, now(), now()); return jid; };
    const film = tache("video.scenes", 0.3, { modele: "cadeau" }), ecrit = tache("video.scenario", 0, { modele: "pub-15" }), ailleurs = tache("video.scenes", 0.5, {});
    const e = c.etat() as never as React.ComponentProps<typeof MurCreations>["etat"];
    expect(e.enCours.find((x) => x.id === film)).toMatchObject({ kind: "video", progress: 0.3 });
    expect(e.enCours.find((x) => x.id === film)!.sourceUrl).toMatch(/^\/api\/files\//);
    expect(e.enCours.find((x) => x.id === ecrit)).toMatchObject({ kind: "video", scenario: true, progress: null });
    expect(e.enCours.find((x) => x.id === ailleurs)).toBeUndefined();
    const mur = texte(rendu(h(MurCreations, { etat: e, projectId: c.pid, onNouvelle: () => {} })));
    expect(mur).toContain("Votre vidéo se monte…");
    expect(mur).toContain("Le scénario de votre vidéo s'écrit…");
    run("DELETE FROM jobs WHERE id IN (?,?,?)", film, ecrit, ailleurs);
  });
});
