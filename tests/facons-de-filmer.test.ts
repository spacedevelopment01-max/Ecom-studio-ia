/**
 * NE PROPOSER QUE CE QUI MARCHE (23 décembre 2026). Vu dans « Publication vidéo » : la façon de filmer proposée d'abord (« L'IA filme
 * directement chaque plan ») répondait « pas disponible », alors que les deux autres marchaient. Aucune clé, aucun appel.
 */
import fs from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cles = vi.hoisted(() => ({ actives: new Set<string>() }));
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (cles.actives.has(p) ? "essai" : null) }));

describe("les façons de filmer proposées", async () => {
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { MEDIA_MODELS } = await import("@/lib/ai/media-models");
  const { faconsDeFilmer } = await import("@/lib/video-v2/scene-generation");
  const { runWithLang } = await import("@/lib/i18n-server");
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => { throw Error("aucun appel"); }));
    setSetting("ai.prices.checkedAt", String(Date.now()));
    setJsonSetting("ai.media.models", Object.fromEntries(MEDIA_MODELS.map((m) => [`${m.provider}:${m.model}`, { enabled: true, confirmedAt: Date.now() }])));
  });
  const facons = (...p: string[]) => { cles.actives = new Set(p); return runWithLang({ ui: "fr", content: "fr" }, () => faconsDeFilmer()); };

  it("le service vidéo part toujours d'une photo : filmer sans image de départ n'est pas proposé", () => {
    expect(facons("vertex")).toEqual({ direct: false, reference: true, staged: true });
  });

  it("aucun service vidéo : il reste l'image fixe d'abord, montée avec ses vraies photos", () => {
    expect(facons()).toEqual({ direct: false, reference: false, staged: true });
  });

  it("l'écran lit ces façons, et quitte celle qui n'est pas possible", () => {
    const ecran = fs.readFileSync("src/components/studio/guided-video.tsx", "utf8"), route = fs.readFileSync("src/app/api/projects/[id]/creative/video/route.ts", "utf8");
    expect(route).toContain("facons: faconsDeFilmer()");
    expect(ecran).toMatch(/FACONS\.filter\(\(\[x\]\)=>data\?\.facons\?\.\[x\]!==false\)/);
    expect(ecran).toMatch(/!data\.facons\[generation\]\)setGeneration\("staged"\)/);
  });
});
