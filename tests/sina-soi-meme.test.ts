/**
 * CE QUE LE CLIENT FAIT LUI-MÊME DANS SES ONGLETS, SINA LE FAIT AUSSI (22 décembre 2026) : ses publications, ses images, le dossier
 * d'une campagne, une liste entière de produits, les mentions d'une fiche, une création en pause. Les mêmes fonctions que les
 * onglets. Aucun appel à l'IA, aucune dépense, aucun envoi.
 */
import sharp from "sharp";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

/** Un tableur comme ceux d'un vrai logiciel : mots partagés, cases vides sautées, une formule, une feuille cachée. */
export function tableur(): Uint8Array {
  const mots = ["Nom", "Prix", "Stock", "Bougie figue", "Bougie « nuit d'été » ; 200 g", "Rayons"];
  const lignes = [
    `<c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>5</v></c>`,
    `<c r="A2" t="s"><v>3</v></c><c r="B2"><v>28.9</v></c><c r="D2" t="inlineStr"><is><t>Bougies</t></is></c>`,
    `<c r="A3" t="s"><v>4</v></c><c r="B3"><f>20+14.5</f><v>34.500000000000004</v></c><c r="C3"><v>12</v></c>`,
  ].map((x, i) => `<row r="${i + 1}">${x}</row>`).join("");
  return zipSync({
    "xl/workbook.xml": strToU8(`<workbook><sheets><sheet name="Notes" sheetId="2" state="hidden" r:id="rId2"/><sheet name="Produits &amp; prix" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`),
    "xl/sharedStrings.xml": strToU8(`<sst>${mots.map((m) => `<si><t>${m.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`),
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData>${lignes}</sheetData></worksheet>`),
    "xl/worksheets/sheet2.xml": strToU8(`<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>secret</t></is></c></row></sheetData></worksheet>`),
  });
}

describe("SINA fait ce que font les onglets", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { all, id, json, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject } = await import("@/lib/projects");
  const { createProduct, getProduct, listProducts } = await import("@/lib/products/catalog");
  const { getTool, isSensitive } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { saveAttachment } = await import("@/lib/syna-agent/attachments");
  const { saveCompany } = await import("@/lib/syna-agent/activity");
  const { saveAsset, getAsset, assetData } = await import("@/lib/library");
  const { enqueue, getJob } = await import("@/lib/jobs");
  const { cadreDeForme } = await import("@/lib/syna-agent/tools/soi-meme");
  const { lireXlsx } = await import("@/lib/tableur");
  const { agendaOf } = await import("@/lib/agenda");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  async function setup(kind: "services" | "products" = "products") {
    const user = await account(), pid = project(user, kind) as string, cid = threadFor(user, pid);
    const pieces = new Map<string, unknown>();
    const ctx = { user, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: (x: string) => pieces.get(x) ?? null } as unknown as ToolContext;
    const outil = (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    const photo = (name = "photo.jpg", w = 1200, h = 800, meta: object = { verification: { etat: "verifiee", le: 1 } }) => fr(async () => saveAsset({ projectId: pid, userId: user.id, name, mime: "image/jpeg", role: "original", origin: "upload", status: "approved", meta: meta as never, data: await sharp({ create: { width: w, height: h, channels: 3, background: "#cc9966" } }).jpeg().toBuffer() }));
    return { user, pid, cid, ctx, outil, photo, pieces };
  }
  const etat = (x: string) => one<{ status: string; caption: string; network: string; remote_url: string | null; media: string }>("SELECT * FROM posts WHERE id=?", x)!;

  it("« poste ça sur Facebook et Instagram avec ma photo » : ses mots tels quels, sa photo ; puis « c'est fait », « non en fait », copier, enlever, remettre", async () => {
    const s = await setup(), ph = await s.photo();
    const sans = await s.outil("publications.gerer", { action: "ecrire", texte: "Le marché de samedi" });
    expect(sans).toMatchObject({ ok: false, internal: true });
    const r = await s.outil("publications.gerer", { action: "ecrire", reseaux: ["facebook", "instagram"], titre: "Le marché", texte: "Samedi, on est place des Halles. On garde vos commandes jusqu'à midi.", photos: [ph.id], jour: new Date(now() + 3 * 86_400_000).toISOString().slice(0, 10), heure: "10:00" });
    expect(r.ok, r.summary).toBe(true);
    const ids = (r.data as { publications: { id: string }[] }).publications.map((x) => x.id);
    expect(ids).toHaveLength(2);
    expect(etat(ids[0])).toMatchObject({ caption: "Samedi, on est place des Halles. On garde vos commandes jusqu'à midi.", media: JSON.stringify([ph.id]) });
    expect(r.hint).toMatch(/Il la poste lui-même/);
    const fait = await s.outil("publications.gerer", { action: "publiee", ids: [ids[0]], lien: "https://exemple.test/p/1" });
    expect(fait.summary).toBe("Publication notée publiée.");
    expect(etat(ids[0])).toMatchObject({ status: "published", remote_url: "https://exemple.test/p/1" });
    expect((await s.outil("publications.gerer", { action: "pas_publiee", ids: [ids[0]] })).ok).toBe(true);
    expect(etat(ids[0]).status).not.toBe("published");
    const copie = await s.outil("publications.gerer", { action: "copier", ids: [ids[0]], reseaux: ["pinterest"] });
    expect(copie.ok, copie.summary).toBe(true);
    expect(etat((copie.data as { publications: { id: string }[] }).publications[0].id)).toMatchObject({ network: "pinterest" });
    const parti = await s.outil("publications.gerer", { action: "supprimer", ids: [ids[1]] });
    expect(parti.hint).toMatch(/se remet/);
    expect(etat(ids[1]).status).toBe("cancelled");
    await s.outil("publications.gerer", { action: "remettre", ids: [ids[1]] });
    expect(etat(ids[1]).status).not.toBe("cancelled");
    // Une publication déjà partie ne s'enlève pas : la raison est dite, rien n'est caché.
    await s.outil("publications.gerer", { action: "publiee", ids: [ids[1]] });
    expect(await s.outil("publications.gerer", { action: "supprimer", ids: [ids[1]] })).toMatchObject({ ok: false, summary: expect.stringContaining("reste dans votre historique") });
    expect(all("SELECT id FROM ai_calls WHERE project_id=?", s.pid)).toHaveLength(0);
  });

  it("« recadre-la en carré » : le plus grand cadre autour de ce qui compte, l'original gardé, l'image sous ses yeux et sous ceux du client", async () => {
    expect(cadreDeForme(1200, 800, 1)).toMatchObject({ x: expect.closeTo(1 / 6), y: 0, w: 2 / 3, h: 1 });
    expect(cadreDeForme(1200, 800, 1, { x: 0, y: 0.5 }).x).toBe(0);
    expect(cadreDeForme(800, 1200, 16 / 9)).toMatchObject({ x: 0, w: 1 });
    const s = await setup(), ph = await s.photo("table.jpg");
    const r = await s.outil("images.retoucher", { image: ph.id, geste: "recadrer", format: "carre", centre: { x: 0.9, y: 0.5 } });
    expect(r.ok, r.summary).toBe(true);
    const d = r.data as { assetId: string; images: { href: string }[] }, m = await sharp(assetData(getAsset(d.assetId)!)).metadata();
    expect([m.width, m.height]).toEqual([800, 800]);
    expect(r.images).toHaveLength(1);
    expect(d.images[0].href).toContain(d.assetId);
    expect(getAsset(ph.id)!.deleted_at).toBeFalsy();
    const fond = await s.outil("images.retoucher", { image: ph.id, geste: "sans_fond" }), encore = await s.outil("images.retoucher", { image: ph.id, geste: "sans_fond" });
    expect(encore.jobs).toEqual(fond.jobs);
    expect(json<{ costCapMicro: number }>(getJob(fond.jobs![0])!.payload, { costCapMicro: 1 }).costCapMicro).toBe(0);
  });

  it("son tableur, tel qu'il l'enregistre : lu, montré sur une carte, rentré d'un coup ; où sert une photo se dit aussi", async () => {
    const feuilles = lireXlsx(tableur());
    expect(feuilles).toEqual([{ nom: "Produits & prix", lignes: 3, csv: 'Nom;Prix;Stock;Rayons\nBougie figue;28.9;;Bougies\n"Bougie « nuit d\'été » ; 200 g";34.5;12' }]);
    const s = await setup(), at = await fr(() => saveAttachment(s.user, s.cid, { name: "mes produits.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data: Buffer.from(tableur()) }));
    expect(at.kind).toBe("document");
    s.pieces.set(at.id, { ...at });
    const t = getTool("catalogue.liste")!, a = t.args.parse({ piece: at.id }), avant = listProducts(s.pid).length;
    expect(isSensitive(t, a, s.ctx)).toBe(true);
    expect(isSensitive(t, {}, s.ctx)).toBe(false);
    const carte = await fr(() => t.preview!(s.ctx, a));
    expect(carte).toMatch(/Nouveau · Bougie figue : 28,90 €/);
    expect(carte).toMatch(/Rien n'est supprimé/);
    const r = await s.outil("catalogue.liste", { piece: at.id });
    expect(r.summary).toBe("2 produits ajoutés.");
    expect(listProducts(s.pid)).toHaveLength(avant + 2);
    const nuit = listProducts(s.pid).find((x) => x.data.title.includes("nuit"))!;
    expect([nuit.data.price, nuit.variants[0]?.stock]).toEqual([3450, 12]);
    // Sans rien : sa liste à télécharger, sans carte.
    expect((await s.outil("catalogue.liste", {})).data).toMatchObject({ href: `/api/projects/${s.pid}/products/liste` });
    const ph = await s.photo("figue.jpg");
    await s.outil("catalogue.photos", { product: "Bougie figue", photos: [ph.id] });
    expect(((await s.outil("files.list", { assetId: ph.id })).data as { sertA: string[] }[])[0].sertA).toEqual(["produit : Bougie figue"]);
  });

  it("« je fabrique tout moi-même » : le fabricant sur toutes ses fiches ; la contenance donne le prix au kilo ; ce qui manque est dit", async () => {
    const s = await setup();
    const savon = fr(() => createProduct(s.pid, { title: "Savon à l'olive", price: 800 })), id1 = (await savon).id;
    const seul = await s.outil("catalogue.infos", { produits: "tous", fabricant: { lui: true } });
    expect(seul.hint).toMatch(/coordonnées ne sont pas complètes/);
    await fr(() => saveCompany(s.pid, { legalName: "Atelier Olivette", address: "3 rue du Four, 13001 Marseille", email: "bonjour@olivette.test" }));
    const r = await s.outil("catalogue.infos", { produits: ["savon à l’olive".replace("’", "'")], fabricant: { lui: true, avertissements: "Éviter le contact avec les yeux." }, contenance: { quantite: 100, unite: "g" }, seMange: false });
    expect(r.ok, r.summary).toBe(true);
    expect(getProduct(s.pid, id1).data).toMatchObject({ securite: { fabricant: "Atelier Olivette", courriel: "bonjour@olivette.test", avertissements: "Éviter le contact avec les yeux." }, contenance: { quantite: 100, unite: "g" }, alimentaire: false });
    expect(r.changes![0].summary).toMatch(/80,00\s€ le kilo/);
    expect(r.data).toEqual({});
  });

  it("une création se met en pause, reprend, s'arrête ; une gratuite se relance, une payante passe par sa carte", async () => {
    const s = await setup();
    const lancer = (cout: number, label: string) => enqueue({ userId: s.user.id, projectId: s.pid, type: "video.montage", label, payload: { projectId: s.pid, costCapMicro: cout } }).id;
    const a = lancer(0, "Montage de tes photos");
    expect(await s.outil("jobs.gerer", { geste: "pause" })).toMatchObject({ ok: true, summary: "En pause : Montage de tes photos." });
    expect(getJob(a)!.status).toBe("paused");
    expect(await s.outil("jobs.gerer", { geste: "reprendre" })).toMatchObject({ ok: true, jobs: [a] });
    expect(await s.outil("jobs.gerer", { geste: "arreter" })).toMatchObject({ ok: true });
    expect(await s.outil("jobs.gerer", { geste: "relancer" })).toMatchObject({ ok: true, jobs: [a] });
    await s.outil("jobs.gerer", { geste: "arreter", jobId: a });
    const b = lancer(500_000, "Trois images"); run("UPDATE jobs SET status='failed', updated_at=? WHERE id=?", now(), b);
    expect(await s.outil("jobs.gerer", { geste: "relancer", jobId: b })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("création payante") });
    // Une dépense qui attend sa réponse ne se décide pas à sa place.
    const c = lancer(500_000, "Deux vidéos"); run("UPDATE jobs SET status='paused', payload=? WHERE id=?", JSON.stringify({ projectId: s.pid, attenteAccord: { depenseMicro: 2, annonceMicro: 1, at: 1 } }), c);
    expect(await s.outil("jobs.gerer", { geste: "reprendre", jobId: c })).toMatchObject({ ok: false, summary: expect.stringContaining("c'est à toi d'y répondre") });
    expect(getJob(c)!.status).toBe("paused");
  });

  it("le dossier d'une campagne : ce qui manque d'abord, puis le lien pour le télécharger", async () => {
    const s = await setup(), cid = id(), t = now();
    run("INSERT INTO campaigns(id,project_id,name,objective,networks,brief,plan,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)", cid, s.pid, "Fête des mères", "ventes", JSON.stringify(["instagram", "tiktok"]), "{}", JSON.stringify({ ads: [{ angle: "Douceur", primary: "Un moment rien qu'à elle.", headline: "Pour elle", cta: "Découvrir", media: [] }] }), "draft", t, t);
    const liste = await s.outil("ads.pack");
    expect((liste.data as { campagnes: { regies: string[]; manque: string[] }[] }).campagnes[0]).toMatchObject({ regies: ["meta", "tiktok"], manque: expect.arrayContaining(["Annonce 1 : il manque une image ou une vidéo."]) });
    expect(await s.outil("ads.pack", { campagne: cid })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("meta = Instagram et Facebook") });
    const r = await s.outil("ads.pack", { campagne: cid, regie: "meta" });
    expect(r.data).toMatchObject({ href: `/api/projects/${s.pid}/campaigns/${cid}/pack?regie=meta`, adresse: "adsmanager.facebook.com" });
    expect(r.hint).toMatch(/Dis-lui d'abord ce qui manque/);
  });

  it("« je veux qu'on puisse réserver » : l'agenda du Studio s'ouvre quand son site n'en a pas ; sans horaires, rien n'est ouvert au public", async () => {
    const s = await setup("services");
    expect(agendaOf(s.pid)).toBeNull();
    await expect(s.outil("bookings.online", { live: true })).rejects.toThrow(/il manque/);
    expect(agendaOf(s.pid)).toBeTruthy();
    expect(loadProject(s.pid).business).toBe("services");
  });
});
