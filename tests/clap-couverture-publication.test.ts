// Clap 2.74 (fabrique-videos/kit) : la publication automatique envoie à Post for Me la couverture choisie par Clap (le moment
// `couverture` de config.json, celui de couverture.jpg) ; sans elle, chaque réseau prenait la première image venue
// (3 décembre 2026). Champ de Post for Me : media[].thumbnail_timestamp_ms.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/auto.mjs"), "utf8");
const bloc = s.slice(s.indexOf("function couvertureMs("), s.indexOf("/** toutes les 30 s"));
const json = (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const couvertureMs = new Function("json", bloc + "\nreturn couvertureMs;")(json);

describe("la couverture part avec la publication", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clap-couv-"));
  const cfg = (c: any) => { const f = path.join(dir, "config.json"); fs.writeFileSync(f, JSON.stringify(c)); return f; };
  it("le moment de config.json, en millisecondes", () => {
    expect(couvertureMs(cfg({ couverture: 12.4 }), 40)).toBe(12400);
  });
  it("1 s par défaut, comme le rendu, et jamais après la fin", () => {
    expect(couvertureMs(path.join(dir, "absent.json"), 40)).toBe(1000);
    expect(couvertureMs(cfg({ couverture: 60 }), 30)).toBe(29500);
  });
  it("les vidéos et la vidéo longue l'envoient à Post for Me", () => {
    expect(s).toContain("media: [{url: j.media_url, thumbnail_timestamp_ms: couv}]");
    expect(s).toContain("media: [{url: j.media_url, thumbnail_timestamp_ms: 2000}]");
    expect(s).not.toContain("media: [{url: j.media_url}]");
  });
  it("TikTok reçoit la vidéo sans moment de couverture (2.76 : TikTok manquait depuis la 2.74)", () => {
    expect(s).toContain("tiktok.media = [{url: j.media_url}];");
    const i = s.indexOf("tiktok.media = [{url: j.media_url}];");
    expect(i).toBeGreaterThan(s.indexOf("const tiktok = {")); expect(i).toBeLessThan(s.indexOf("tiktok, tiktok_business: tiktok,"));
  });
});
