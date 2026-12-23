/**
 * LES MODÈLES DONT LE STUDIO SE SERT (23 décembre 2026) : l'administration contrôle les clés et les tarifs contre cette liste. Elle ne vaut
 * que si elle est complète : ici, chaque nom de modèle écrit dans le code doit y être, ou être dit ici pourquoi il n'y est pas. Trouvé en
 * suivant les appels : la clé d'Anthropic n'était essayée que sur un modèle qui ne sert plus, et l'alerte « Tarif manquant » ne voyait ni la
 * conversation, ni les angles, ni les logos, ni la voix. Aucun appel, aucune clé.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { modelesDuStudio, sansTarif } from "@/lib/ai/modeles-du-studio";
import { setJsonSetting, setSetting } from "@/lib/settings";

vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireAdmin: async () => ({ id: "a", role: "admin" }) }));

const cle = (m: { provider: string; model: string }) => `${m.provider}:${m.model}`;
afterEach(() => { for (const k of ["ai.prices", "ai.routes", "sina.cerveau", "sina.brand_chain", "site.copy_model", "site.code_model", "syna.mockup.image_route"]) setSetting(k, null); });

/** Écrits dans le code sans qu'aucune création ne les appelle : la raison, à relire si l'essai tombe. */
const PAS_APPELES: Record<string, string> = {
  "claude-haiku-4-5": "ancien modèle léger : encore connu pour lire et chiffrer les vieux réglages",
  "claude-sonnet-5-6": "limites connues, choisi nulle part",
  "claude-fable-5-1": "limites connues, sur choix explicite", "claude-fable-5-2": "limites connues, sur choix explicite",
  "gpt-6.2-astra": "ancien nom d'Astra, traduit à la lecture", "tts-1": "voix arrêtée", "tts-1-hd": "voix arrêtée : ses phrases déjà payées se relisent", "gpt-4o-mini-tts": "voix arrêtée",
  "gpt-image-1": "ancien tarif par taille", "gpt-image-1.5": "ancien tarif par taille",
};

describe("la liste des modèles du Studio", () => {
  it("aucun modèle écrit dans le code n'y manque", async () => {
    const connus = new Set((await modelesDuStudio()).map((m) => m.model)), oublies: string[] = [], vus = new Set<string>();
    const fichiers = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
    for (const f of [...fichiers("src"), ...fichiers("worker")].filter((x) => !/(price-catalogue|text-models|media-models)\.ts$/.test(x))) for (const [, model] of fs.readFileSync(f, "utf8").matchAll(/["'`]((?:claude-(?:opus|sonnet|haiku|fable|mythos)-|gpt-|tts-\d|omni-moderation-|chatgpt-image)[\w.-]*)["'`]/g)) {
      vus.add(model);
      if (!connus.has(model) && !PAS_APPELES[model]) oublies.push(`${f} : ${model}`);
    }
    expect([...new Set(oublies)]).toEqual([]);
    expect(vus.size).toBeGreaterThan(12);
  });

  it("les modèles par défaut, avec ce que chacun fait ; un réglage changé s'y retrouve aussitôt", async () => {
    const l = await modelesDuStudio();
    expect(l.map(cle)).toEqual(expect.arrayContaining(["anthropic:claude-opus-5-6", "anthropic:claude-opus-5-5", "anthropic:claude-sonnet-5-5", "anthropic:claude-haiku-5-5", "openai:gpt-6.2-sol", "openai:gpt-6.3-astra", "openai:gpt-image-2.6-flare", "openai:gpt-image-2.6-sunburst", "openai:gpt-image-2.5-sunburst", "openai:omni-moderation-latest", "openai:gpt-audio-1.5", "vertex:veo-3.1-lite-generate-001"]));
    expect(new Set(l.map(cle)).size).toBe(l.length);
    expect(l.every((m) => m.sert.length && m.sert.every(([fr, en]) => fr && en))).toBe(true);
    setSetting("site.copy_model", "openai:gpt-6.1-terra"); setJsonSetting("sina.cerveau", { model: "claude-fable-5-2" });
    expect((await modelesDuStudio()).find((m) => m.model === "gpt-6.1-terra")?.sert).toEqual([["les textes du site", "the website's copy"]]);
    expect((await modelesDuStudio()).find((m) => m.model === "claude-fable-5-2")?.sert[0][0]).toBe("la conversation de SINA");
  });

  it("le tarif manquant se voit pour chacun d'eux, avec ce qui s'arrête ; la vérification gratuite n'en a pas besoin", async () => {
    const l = await modelesDuStudio();
    expect(sansTarif(l)).toEqual([]);
    const { GET } = await import("@/app/api/admin/overview/route"), alerte = async () => (await (await GET()).json()).pricing.missing as { label: string; key: string }[];
    expect(await alerte()).toEqual([]);
    for (const m of l.filter((x) => !x.gratuit)) {
      setJsonSetting("ai.prices", { [cle(m)]: { unit: "tokens", inputPerM: 0, outputPerM: 0 } });
      expect(sansTarif(l).map(cle), cle(m)).toEqual([cle(m)]);
    }
    setJsonSetting("ai.prices", { "openai:gpt-image-2.6-sunburst": { unit: "tokens", inputPerM: 0, outputPerM: 0 } });
    expect(await alerte()).toEqual([{ task: "openai:gpt-image-2.6-sunburst", label: "le logo fini", key: "openai:gpt-image-2.6-sunburst" }]);
  });
});
