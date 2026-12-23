/**
 * « ENVOIE UNE PHOTO, SINA FAIT LE RESTE » (engagement 2, 23 décembre 2026) : la fiche (produit, plat, chantier), une publication par réseau
 * à la bonne taille, la story ; tout en brouillon, le prix demandé s'il manque et jamais deviné ; un seul clic met tout en ligne, et ce qui
 * ne peut pas l'être est dit. Clients inventés. Aucun appel à l'IA, aucune dépense, aucun envoi.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

describe("une photo, et tout est prêt", async () => {
  const { account, emptySpend, project } = await import("./conversation209-fixtures");
  const { all, id, json, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject, saveServices } = await import("@/lib/projects");
  const { createProduct, getProduct, listProducts } = await import("@/lib/products/catalog");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { updateJourney } = await import("@/lib/syna-agent/journey");
  const { assetData, getAsset, saveAsset } = await import("@/lib/library");
  const { listCarte } = await import("@/lib/contenus/carte");
  const { listRealisations } = await import("@/lib/contenus/realisations");
  const P = await import("@/lib/suivi/photo-prete");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  async function setup(kind: "services" | "products" = "products", activite = "") {
    const user = await account(), pid = project(user, kind) as string, cid = threadFor(user, pid);
    if (activite) saveServices(pid, { ...loadProject(pid).services, services: [{ name: activite, description: activite, source: "client" }] } as never);
    // Comme dans la vraie vie : une entreprise de services a déjà dit si elle voulait un angle.
    if (kind === "services") updateJourney(cid, (x) => { x.sansAngle = { at: 1, mots: "Sans angle" }; });
    const pieces = new Map<string, unknown>(), ctx = { user, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: (x: string) => pieces.get(x) ?? null } as unknown as ToolContext;
    const outil = (args: object) => fr(async () => { const t = getTool("photo.preparer")!; return t.run(ctx, t.args.parse(args)) as Promise<any>; });
    const image = (w: number, h: number, o: object = {}) => fr(async () => saveAsset({ projectId: pid, userId: user.id, name: "photo.jpg", mime: "image/jpeg", role: "original", origin: "upload", status: "ready", meta: { verification: { etat: "verifiee", le: 1 } }, data: await sharp({ create: { width: w, height: h, channels: 3, background: "#b4552e" } }).jpeg().toBuffer(), ...o } as never));
    /** Il joint sa photo au message : SINA la nomme par sa pièce. */
    const joindre = async (w = 1200, h = 900) => { const a = await image(w, h); pieces.set("piece1", { id: "piece1", assetId: a.id }); return a; };
    const vue = (d: string) => fr(() => P.voirLaPhoto(loadProject(pid), d))!, clic = (d: string, o = {}) => fr(() => P.mettreEnLigne(pid, user.id, d, o));
    return { user, pid, cid, ctx, outil, image, joindre, pieces, vue, clic };
  }
  const taille = async (assetId: string) => { const m = await sharp(assetData(getAsset(assetId)!)).metadata(); return `${m.width}x${m.height}`; };
  const posts = (pid: string) => all<{ id: string; status: string; format: string; network: string; caption: string; media: string; brief: string }>("SELECT * FROM posts WHERE project_id=? ORDER BY id", pid);

  it("un nouveau produit sans prix : tout est en brouillon, à la taille de chaque réseau, et le prix se demande", async () => {
    const s = await setup(), avant = emptySpend(), photo = await s.joindre();
    const r = await s.outil({ photos: ["piece1"], nom: "Bol en grès bleu", texte: "Tourné à la main, émail bleu nuit.", legende: "Le bol du matin, tourné à la main.", motsDiese: "ceramique gres faitmain", reseaux: ["instagram", "facebook"], titre: "Le bol du matin", phrase: "Grès tourné à la main, émail bleu nuit." });
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true, data: { fiche: { genre: "produit", nouvelle: true, prix: null, manque: ["son prix"] } } });
    expect(r.hint).toContain("Demande-lui ce qui manque (son prix)");
    const [produit] = listProducts(s.pid);
    expect(produit).toMatchObject({ status: "draft", data: { title: "Bol en grès bleu", price: null, images: [{ assetId: photo.id }] } });
    const l = posts(s.pid);
    expect(l.map((x) => [x.network, x.format, x.status])).toEqual(expect.arrayContaining([["facebook", "image", "draft"], ["instagram", "image", "draft"], ["instagram", "story", "draft"]]));
    expect(l).toHaveLength(3);
    const media = Object.fromEntries(l.map((x) => [`${x.network}-${x.format}`, json<string[]>(x.media, [])[0]]));
    expect(await taille(media["instagram-image"])).toBe("1080x1350");
    expect(await taille(media["instagram-story"])).toBe("1080x1920");
    // La même taille sur deux réseaux : une seule image, pas deux.
    expect(media["facebook-image"]).toBe(media["instagram-image"]);
    // Sa photo entière, bord à bord : 1200 x 900 donne 1080 x 810, posée en bas.
    const px = async (assetId: string, x: number, y: number) => [...(await sharp(assetData(getAsset(assetId)!)).extract({ left: x, top: y, width: 1, height: 1 }).raw().toBuffer())].slice(0, 3);
    for (const x of [3, 1076]) expect(Math.abs((await px(media["instagram-image"], x, 1350 - 805))[0] - 0xb4)).toBeLessThan(8);
    expect(Math.abs((await px(media["instagram-image"], 3, 1350 - 818))[0] - 0xb4)).toBeGreaterThan(20);

    const d = r.data.dossier as string, v = await s.vue(d);
    expect(v).toMatchObject({ nom: "Bol en grès bleu", fait: false, fiche: { demandePrix: true, enLigne: false }, site: { enLigne: false } });
    expect(v!.publications.map((x) => x.networkLabel).sort()).toEqual(["Facebook", "Instagram", "Story Instagram"]);
    expect(v!.publications.find((x) => x.network === "facebook")!.copyText).toContain("#ceramique");

    // Son clic sans prix : les publications sont validées, la fiche attend, et c'est dit. Avec le prix : elle est en vente.
    const sans = await s.clic(d);
    expect(sans.restes).toEqual(["La fiche attend encore : son prix."]);
    expect(posts(s.pid).map((x) => x.status)).toEqual(["approved", "approved", "approved"]);
    expect(getProduct(s.pid, produit.id).status).toBe("draft");
    const avec = await s.clic(d, { prix: 38 });
    expect(avec).toEqual({ faits: ["La fiche est prête : elle sera en ligne avec ton site."], restes: [] });
    expect(getProduct(s.pid, produit.id)).toMatchObject({ status: "active", data: { price: 3800 } });
    expect(await s.vue(d)).toMatchObject({ fait: true, fiche: { enLigne: true, prix: "38 €", demandePrix: false } });
    // Le fabricant d'un artisan est le même pour tout ce qu'il fait : le produit suivant le reprend, et la carte le dit.
    const { updateProduct } = await import("@/lib/products/catalog");
    await fr(() => updateProduct(s.pid, produit.id, { securite: { fabricant: "Atelier Lune", adresse: "3 rue du Four, 26000 Valence", courriel: "bonjour@lune.test" } } as never));
    const suivant = await s.outil({ photos: ["piece1"], nom: "Assiette en grès bleu", prix: 24, legende: "L'assiette qui va avec le bol." });
    expect(suivant.data.fiche.laLoiDemande).toBeUndefined();
    expect(await s.vue(suivant.data.dossier)).toMatchObject({ fiche: { fabricant: "Atelier Lune", avantDeVendre: [] } });
    expect((await s.clic(suivant.data.dossier)).restes).toEqual([]);
    // Rien n'a coûté, rien n'est parti.
    expect(emptySpend()).toMatchObject({ calls: avant.calls, jobs: avant.jobs });
    expect(posts(s.pid).every((x) => x.status === "approved")).toBe(true);
  }, 60_000);

  it("le même dossier se reprend : un mot change sans refaire l'image, un titre la refait, jamais une deuxième fiche", async () => {
    const s = await setup(), photo = await s.joindre(900, 1600);
    const r = await s.outil({ photos: ["piece1"], nom: "Lampe Nacre", prix: 89, legende: "Une lumière douce, le soir.", titre: "Une lumière douce" });
    const d = r.data.dossier as string, un = posts(s.pid);
    expect(un.map((x) => x.network)).toEqual(["instagram", "instagram"]);
    await s.outil({ dossier: d, legende: "Une lumière douce, pour lire le soir." });
    const deux = posts(s.pid);
    expect(deux.map((x) => x.media)).toEqual(un.map((x) => x.media));
    expect(deux.find((x) => x.format === "image")!.caption).toBe("Une lumière douce, pour lire le soir.");
    // La même photo et le même nom, sans le numéro du dossier : c'est encore lui.
    await s.outil({ photos: ["piece1"], nom: "Lampe nacre", legende: "Une lumière douce, pour lire le soir.", titre: "Lire tard, sans bruit" });
    const trois = posts(s.pid);
    expect(trois).toHaveLength(2);
    expect(trois.map((x) => x.media)).not.toEqual(un.map((x) => x.media));
    expect(listProducts(s.pid)).toHaveLength(1);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM photos_pretes WHERE project_id=?", s.pid)!.n).toBe(1);
    // Une photo de campagne sert aux publications ; sa fiche garde sa vraie photo, et refuse une image créée.
    const campagne = await s.image(1024, 1280, { origin: "generated", role: "lifestyle", status: "approved" });
    expect((await s.outil({ dossier: d, visuel: campagne.id })).ok).toBe(true);
    expect(getAsset(json<string[]>(posts(s.pid)[0].media, [])[0])!.source_asset_id).toBe(campagne.id);
    expect(listProducts(s.pid)[0].data.images.map((x) => x.assetId)).toEqual([photo.id]);
    expect(await s.outil({ photos: [campagne.id], nom: "Lampe Nacre 2", legende: "x" })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("vraie photo") });
  }, 60_000);

  it("une fiche déjà en vente ne bouge qu'à son clic ; un prix qui change passe par le chemin qui le change partout", async () => {
    const s = await setup(), ancienne = await s.image(1000, 1000), fiche = await fr(() => createProduct(s.pid, { title: "Carnet Lin", description_html: "<p>Avant</p>", price: 1800, images: [{ assetId: ancienne.id, alt: "" }] } as never)), photo = await s.joindre(1000, 1000);
    expect(await s.outil({ photos: ["piece1"], nom: "Carnet lin", prix: 22, legende: "Pour écrire ce qui compte." })).toMatchObject({ ok: false, internal: true, hint: expect.stringContaining("partout.chercher") });
    const r = await s.outil({ photos: ["piece1"], nom: "Carnet lin", texte: "Couverture en lin, papier qui boit l'encre.", legende: "Pour écrire ce qui compte." }), d = r.data.dossier as string;
    expect(r.data.fiche).toMatchObject({ nouvelle: false, prix: "18 €" });
    expect(getProduct(s.pid, fiche.id)).toMatchObject({ status: "active", version: fiche.version });
    expect((await s.vue(d))!.fiche).toMatchObject({ enLigne: false, change: ["sa nouvelle photo en premier", "son nouveau texte"] });
    await s.clic(d);
    const apres = getProduct(s.pid, fiche.id);
    expect(apres.data.images.map((x) => x.assetId)).toEqual([photo.id, ancienne.id]);
    expect(apres.data).toMatchObject({ title: "Carnet Lin", price: 1800, description_html: "<p>Couverture en lin, papier qui boit l'encre.</p>" });
    expect((await s.vue(d))!.fait).toBe(true);
    // La publication suit son produit : son prix, son retrait.
    expect(json<{ items: { name: string }[] }>(posts(s.pid)[0].brief, { items: [] }).items.map((x) => x.name)).toEqual(["Carnet Lin"]);
    // Un deuxième clic ne refait rien.
    await s.clic(d);
    expect(getProduct(s.pid, fiche.id).version).toBe(apres.version);
  }, 60_000);

  it("un plat : sa rubrique, et ses allergènes demandés avant la mise en ligne", async () => {
    const s = await setup("services", "Restaurant, cuisine de saison, midi et soir");
    run("UPDATE projects SET name='Restaurant d''essai' WHERE id=?", s.pid);
    await s.joindre(1600, 1067);
    const r = await s.outil({ photos: ["piece1"], fiche: "plat", nom: "Tarte aux figues", rubrique: "Desserts", texte: "Pâte sablée, figues rôties, miel.", prix: 9, legende: "Les figues sont là, pour quelques semaines." }), d = r.data.dossier as string;
    expect(r.data.fiche).toMatchObject({ genre: "plats", prix: "9 €", manque: [expect.stringContaining("allergènes")] });
    expect((await s.clic(d)).restes[0]).toMatch(/^La fiche attend encore : ses allergènes/);
    expect(listCarte(s.pid)).toMatchObject({ categories: [{ title: "Desserts" }], items: [{ name: "Tarte aux figues", status: "draft", price: 9 }] });
    expect(await s.outil({ dossier: d, champs: { allergens: "gluten, œufs, lait" } })).toMatchObject({ ok: true });
    expect((await s.clic(d)).restes).toEqual([]);
    expect(listCarte(s.pid).items[0]).toMatchObject({ status: "published", allergens: "gluten, œufs, lait" });
    // Un champ mal rempli revient à SINA, pas au client.
    expect(await s.outil({ dossier: d, champs: { price: "neuf" } })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("price") });
    // Déjà en ligne, elle ne bouge plus toute seule : un mot changé attend son clic, et la carte le dit.
    expect(await s.outil({ dossier: d, texte: "Pâte sablée, figues rôties, miel de châtaignier." })).toMatchObject({ ok: true });
    expect(listCarte(s.pid).items[0].description).toBe("Pâte sablée, figues rôties, miel.");
    expect(await s.vue(d)).toMatchObject({ fait: false, fiche: { enLigne: false, change: expect.arrayContaining(["son nouveau texte"]) } });
    await s.clic(d);
    expect(listCarte(s.pid).items[0]).toMatchObject({ status: "published", description: "Pâte sablée, figues rôties, miel de châtaignier." });
  }, 60_000);

  it("un chantier fini, avec sa vraie photo d'avant : une preuve, pas une image créée ; un simple moment n'a pas de fiche", async () => {
    const s = await setup("services", "Rénovation de salles de bain"), avantPhoto = await s.image(1200, 900);
    await s.joindre(1200, 900);
    const r = await s.outil({ photos: ["piece1"], fiche: "chantier", nom: "Salle de bain à Villeurbanne", texte: "Dépose de la baignoire, douche à l'italienne, carrelage posé en une semaine.", champs: { location: "Villeurbanne", before: { assetId: avantPhoto.id, alt: "Avant" } }, legende: "Avant et après : la baignoire laisse place à une vraie douche.", reseaux: ["facebook"] });
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true, data: { fiche: { genre: "realisations" } } });
    expect(r.data.publications.map((x: { retenue?: string }) => x.retenue)).toEqual([undefined]);
    expect((await s.clic(r.data.dossier)).restes).toEqual([]);
    expect(listRealisations(s.pid)).toMatchObject([{ status: "published", location: "Villeurbanne", before: { assetId: avantPhoto.id } }]);
    const m = await s.outil({ photos: ["piece1"], fiche: "aucune", nom: "Mon camion ce matin", legende: "Sept heures, on part pour Bron.", reseaux: ["linkedin", "tiktok"] });
    expect(m.data.fiche).toBeUndefined();
    // LinkedIn : un carré ; TikTok ne prend que des vidéos, il n'est pas préparé.
    expect(m.data.publications).toHaveLength(1);
    expect(await taille(m.data.publications[0].image)).toBe("1200x1200");
    // Le choix de l'angle pas encore fait : SINA le demande avant son clic, et le clic le dit au lieu de se taire.
    updateJourney(s.cid, (x) => { x.sansAngle = undefined; });
    const sans = await s.outil({ photos: ["piece1"], fiche: "aucune", nom: "Une fuite réparée", legende: "Une heure, et l'eau ne coule plus." });
    expect(sans.hint).toContain("veut-il un angle marketing");
    expect((await s.clic(sans.data.dossier)).restes).toEqual([expect.stringContaining("dis à SINA si tu veux un angle marketing")]);
  }, 60_000);

  it("une vieille publication partie ou supprimée ne revient pas ; un dossier inconnu se dit", async () => {
    const s = await setup();
    await s.joindre();
    const d = (await s.outil({ photos: ["piece1"], nom: "Vase", prix: 40, legende: "Un vase, une branche." })).data.dossier as string;
    run("UPDATE posts SET status='published' WHERE project_id=? AND format='story'", s.pid);
    await s.outil({ dossier: d, titre: "Une branche suffit" });
    expect(posts(s.pid).find((x) => x.format === "story")!.status).toBe("published");
    expect(await s.outil({ dossier: "inconnu", titre: "x" })).toMatchObject({ ok: false, internal: true });
    expect(await s.outil({ photos: ["piece1"], nom: "Vase" })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("legende") });
  }, 60_000);

  it("SINA y pense toute seule quand il joint une photo, une fois son site lancé ; la carte se relit dans son état du moment", async () => {
    const { leMoment } = await import("@/lib/syna-agent/cerveau/moment"), { journeyOf } = await import("@/lib/syna-agent/journey");
    const s = await setup();
    await s.joindre();
    const moment = (photo: boolean) => leMoment({ cid: s.cid, pid: s.pid, j: journeyOf(s.cid), depuis: null, photo });
    // Au début, une photo sert à le connaître : elle n'est pas poussée à en faire une publication.
    expect(moment(true)).not.toContain("photo.preparer");
    updateJourney(s.cid, (x) => { for (const n of [0, 1, 2, 3, 4, 5]) x.steps[n] = { ...x.steps[n], status: "done" } as never; });
    expect(moment(true)).toContain("Il vient d'envoyer une photo");
    expect(moment(false)).not.toContain("photo.preparer");
    const d = (await s.outil({ photos: ["piece1"], nom: "Vase", prix: 40, legende: "Un vase, une branche." })).data;
    const fil = [{ content: { data: d } }, { content: { data: { photoPrete: { id: "perdu" } } } }, { content: null }];
    expect(await fr(() => P.photosDuFil(s.pid, fil))).toEqual({ [d.dossier]: expect.objectContaining({ nom: "Vase", fait: false }) });
    await s.clic(d.dossier);
    expect((await fr(() => P.photosDuFil(s.pid, fil)))[d.dossier].fait).toBe(true);
  }, 60_000);

  it("les images composées portent les polices de la marque : toutes celles que SINA peut choisir", async () => {
    const { FONT_FILES } = await import("@/lib/theme/render"), { CANVAS_FONTS, canvasFamily, FONT_DIR } = await import("@/lib/media/fonts");
    for (const [cle, f] of Object.entries(FONT_FILES)) {
      expect(canvasFamily(`${cle}_n4`, "aucune"), cle).toBe(f.family);
      for (const x of Object.values(CANVAS_FONTS[f.family].file)) expect(fs.existsSync(path.join(FONT_DIR, x)), x).toBe(true);
    }
  });
});
