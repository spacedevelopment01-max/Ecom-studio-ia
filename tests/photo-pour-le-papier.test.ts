/**
 * LE STUDIO PHOTO, FORMATS IMPRIMÉS (engagement 8) : sa vraie photo à la forme d'une affiche ou d'une affichette d'étal, gratuitement. Le produit
 * n'est jamais coupé, un fond uni est prolongé, et une photo trop petite est refusée avec ce qu'il faut. Aucun modèle n'est chargé ici.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { id, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { assezFine, FORMATS } from "@/lib/imprimes/formats";
import { composer } from "@/lib/imprimes";
import { assetData, getAsset, saveAsset } from "@/lib/library";
import { cadreAutour, pourImprimer, recadrerPourImprimer, sujetDeps } from "@/lib/media/retouche-gratuite";
import { getTool } from "@/lib/syna-agent/registry";
import { account, project } from "./conversation209-fixtures";

const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
afterEach(() => { delete sujetDeps.trouver; });
/** Une photo : un fond, et un « produit » d'une autre couleur à cette place (de 0 à 1), que le Studio trouvera là. */
async function photo(o: { l: number; h: number; produit: [number, number, number, number]; fond?: "uni" | "scene" }) {
  const u = await account(true), pid = project(u, "products"), [x, y, w, h] = o.produit, fond = o.fond === "scene"
    ? `<defs><pattern id="p" width="90" height="70" patternUnits="userSpaceOnUse"><rect width="90" height="70" fill="#a9c7b4"/><rect width="45" height="35" fill="#2f5f6b"/><rect x="45" y="35" width="45" height="35" fill="#8fb0c4"/></pattern></defs><rect width="${o.l}" height="${o.h}" fill="url(#p)"/>` : `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#f6f1ea"/><stop offset="1" stop-color="#e9e2d8"/></linearGradient></defs><rect width="${o.l}" height="${o.h}" fill="url(#g)"/>`;
  const data = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${o.l}" height="${o.h}">${fond}<rect x="${x * o.l}" y="${y * o.h}" width="${w * o.l}" height="${h * o.h}" fill="#7a1f3d"/></svg>`)).jpeg({ quality: 96 }).toBuffer();
  const a = await saveAsset({ projectId: pid, userId: u.id, name: "photo.jpg", mime: "image/jpeg", role: "packshot", origin: "upload", data, meta: { verification: { etat: "verifiee", at: 1 } } });
  const trouver = vi.fn(async () => ({ bbox: { x: x * 900, y: y * 900, w: w * 900, h: h * 900 }, sourceW: 900, sourceH: 900 }));
  sujetDeps.trouver = trouver;
  return { u, pid, a, trouver };
}
/** La boîte du produit (rouge foncé) dans une image, en points. */
async function produitDans(data: Buffer) {
  const { data: d, info } = await sharp(data).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let a = info.width, b = info.height, c = 0, e = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) { const i = (y * info.width + x) * 3; if (d[i] > 90 && d[i] < 150 && d[i + 1] < 70 && d[i + 2] < 95) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); } }
  return { x: a, y: b, w: c - a + 1, h: e - b + 1, W: info.width, H: info.height };
}

describe("le cadre autour du produit entier", () => {
  const A4 = 210 / 297, entier = (s: { x: number; y: number; w: number; h: number }, c: { x: number; y: number; w: number; h: number }) => s.x >= c.x - 0.005 && s.y >= c.y - 0.005 && s.x + s.w <= c.x + c.w + 0.005 && s.y + s.h <= c.y + c.h + 0.005;
  it("se pose sur le produit où qu'il soit, sans sortir de la photo", () => {
    for (const x of [0, 0.1, 0.35, 0.6]) for (const y of [0, 0.3, 0.7]) {
      const s = { x, y, w: 0.35, h: 0.28 }, r = cadreAutour(3000, 2000, s, A4, false)!;
      expect(r.prolonge).toBe(false);
      expect(entier(s, r.cadre), `${x} ${y}`).toBe(true);
      expect(r.cadre.x).toBeGreaterThanOrEqual(0); expect(r.cadre.x + r.cadre.w).toBeLessThanOrEqual(1.0001);
      expect((r.cadre.w * 3000) / (r.cadre.h * 2000)).toBeCloseTo(A4, 3);
    }
  });
  it("trop large : le fond uni est prolongé ; une scène, ou un produit qui touche le bord, est refusée", () => {
    const s = { x: 0.05, y: 0.16, w: 0.92, h: 0.67 }, r = cadreAutour(1254, 1254, s, A4, true)!;
    expect(r.prolonge).toBe(true);
    expect(entier(s, r.cadre)).toBe(true);
    expect((r.cadre.w * 1254) / (r.cadre.h * 1254)).toBeCloseTo(A4, 3);
    expect(cadreAutour(1254, 1254, s, A4, false)).toBeNull();
    expect(cadreAutour(1254, 1254, { ...s, y: 0.01 }, A4, true)).toBeNull();
    expect(cadreAutour(1254, 1254, { x: 0.3, y: 0.05, w: 0.3, h: 0.9 }, 210 / 148, true)).toMatchObject({ prolonge: true, cadre: { y: 0, h: 1 } });
    expect(cadreAutour(3000, 2000, null, A4, false)!.cadre).toMatchObject({ y: 0, h: 1 });
  });
});

describe("sa photo pour l'imprimeur", () => {
  it("garde le produit entier et ses proportions, prolonge le fond sans couture, et laisse l'originale", async () => {
    const { u, pid, a, trouver } = await photo({ l: 1254, h: 1254, produit: [0.06, 0.2, 0.88, 0.55] });
    await fr(async () => {
      const p = await pourImprimer(pid, a.id, "affiche");
      expect(p).toMatchObject({ prolonge: true, refus: null, points: { l: 1254, h: 1774 } });
      const n = await recadrerPourImprimer(u, pid, a.id, "affiche"), image = assetData(n), v = await produitDans(image);
      expect([n.width, n.height, n.source_asset_id]).toEqual([1254, 1774, a.id]);
      expect(Math.abs(v.w - 0.88 * 1254)).toBeLessThan(6); expect(Math.abs(v.h - 0.55 * 1254)).toBeLessThan(6);
      expect(v.y).toBeGreaterThan(100); expect(v.y + v.h).toBeLessThan(v.H - 100);
      // Le long du bord gauche, d'un bout à l'autre de la feuille : aucune marche de couleur là où le fond a été prolongé.
      const { data: d } = await sharp(image).removeAlpha().extract({ left: 20, top: 0, width: 1, height: 1774 }).raw().toBuffer({ resolveWithObject: true });
      let saut = 0;
      for (let y = 1; y < 1774; y++) saut = Math.max(saut, Math.abs(d[y * 3] - d[(y - 1) * 3]));
      expect(saut).toBeLessThanOrEqual(4);
      expect(getAsset(a.id)!.deleted_at).toBeNull();
      // Le produit n'est cherché qu'une fois : sa place est gardée avec la photo, et suit la photo recadrée.
      expect(trouver).toHaveBeenCalledTimes(1);
      const place = JSON.parse(n.meta).sujet;
      expect(place.w).toBeCloseTo(0.88, 2); expect(place.y + place.h / 2).toBeCloseTo((v.y + v.h / 2) / v.H, 1);
      expect(assezFine({ l: n.width!, h: n.height! }, FORMATS.affiche)).toBe(true);
    });
  });
  it("refuse une photo trop petite, un produit qui serait coupé, et un cadre glissé qui le couperait", async () => {
    const petite = await photo({ l: 700, h: 990, produit: [0.3, 0.3, 0.3, 0.3] });
    await fr(async () => {
      expect((await pourImprimer(petite.pid, petite.a.id, "affiche")).refus).toMatch(/^Cette photo est trop petite pour une affiche : imprimée, elle serait floue\. Dans ce cadre elle fait 700 × 990 points, il en faut 910 × 1\s290\./);
      await expect(recadrerPourImprimer(petite.u, petite.pid, petite.a.id, "affiche")).rejects.toMatchObject({ status: 409 });
      const large = await photo({ l: 3000, h: 2000, produit: [0.05, 0.3, 0.9, 0.4], fond: "scene" });
      expect(await pourImprimer(large.pid, large.a.id, "affiche")).toEqual({ cadre: null, refus: expect.stringMatching(/plus large que ce format : il serait coupé/) });
      const bon = await photo({ l: 3000, h: 2000, produit: [0.6, 0.3, 0.3, 0.4], fond: "scene" });
      await expect(recadrerPourImprimer(bon.u, bon.pid, bon.a.id, "affiche", { x: 0, y: 0 })).rejects.toMatchObject({ code: "produit_coupe" });
      const n = await recadrerPourImprimer(bon.u, bon.pid, bon.a.id, "affiche", { x: 0.52, y: 0 }), v = await produitDans(assetData(n));
      expect(Math.abs(v.w - 900)).toBeLessThan(6);
    });
  });
  it("SINA fait le même geste, et l'affiche se compose autour du produit", async () => {
    const { u, pid, a } = await photo({ l: 3000, h: 2000, produit: [0.62, 0.2, 0.3, 0.6], fond: "scene" }), outil = getTool("images.retoucher")!;
    run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Atelier Lenoir", tagline: "Le bois vit.", palette: { primary: "#1F3A34", secondary: "#E9E4D8", accent: "#E0A83C", light: "#FBF8F1", dark: "#16201D" }, fonts: { heading: "montserrat", body: "dm-sans" }, logo: {} }), pid);
    const { threadFor } = await import("@/lib/syna-agent/thread"), ctx = { user: u, projectId: pid, conversationId: threadFor(u, pid), runId: id(), natif: true, attachment: () => null } as never;
    const r = await fr(async () => outil.run(ctx, outil.args.parse({ image: a.id, geste: "recadrer", format: "affiche" }))) as any;
    expect(r).toMatchObject({ ok: true, data: { assetId: expect.any(String) } });
    expect(one<{ m: string }>("SELECT json_extract(meta,'$.impression') m FROM assets WHERE id=?", r.data.assetId)!.m).toBe("affiche");
    // Sans qu'il touche à rien, l'affiche garde son produit : le cadre se pose sur lui.
    const c = await fr(() => composer(pid, { support: "affiche", modele: "photo", photo: a.id }));
    expect(c.photo!.centre.x).toBeCloseTo(0.77, 2);
    expect(c.soucis).toEqual([]);
    // Sur une carte, la place est en hauteur : un cadre posé trop à gauche le couperait, et l'écran le dit.
    expect((await fr(() => composer(pid, { support: "carte", modele: "photo", photo: a.id, centre: { x: 0, y: 0.5 } }))).soucis).toEqual([{ bloque: false, texte: expect.stringMatching(/dépasse du cadre/) }]);
  });
});
