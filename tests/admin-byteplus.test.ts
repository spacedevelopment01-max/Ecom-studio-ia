import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/test/route";
import { HttpError, requireAdmin } from "@/lib/auth";
import { setSetting } from "@/lib/settings";
import { activeProviderKey } from "@/lib/ai/config";
import { byteplusPoll } from "@/lib/ai/video-direct";

vi.mock("@/lib/auth", async orig => ({ ...await orig<object>(), requireAdmin: vi.fn() }));
vi.mock("@/lib/ai/media-providers", () => ({ pingProvider: vi.fn() }));
vi.mock("@/lib/ai/llm", () => ({ pingAnthropic: vi.fn() }));
vi.mock("@/lib/ai/openai-agents", () => ({ agentsReadable: vi.fn() }));
vi.mock("@/lib/syna-agent/models", () => ({ usesOpenAIAgents: () => false }));
vi.mock("@/lib/stock/photos", () => ({ pingStock: vi.fn() }));

const keyName = "provider.byteplus.apiKey";
const disabled = "provider.byteplus.disabled";
const fake = "modelark-test-only";
const request = (provider = "byteplus", lang = "fr") => POST(new Request("https://studio.test/api/admin/test", {
  method: "POST",
  headers: { "Content-Type": "application/json", "Accept-Language": lang, Origin: "https://studio.test" },
  body: JSON.stringify({ provider }),
}));
const send = vi.fn<typeof fetch>();

describe("Vérification BytePlus ModelArk dans l'administration", () => {
  beforeEach(() => {
    vi.stubEnv("PROVIDER_BYTEPLUS_APIKEY", "");
    vi.stubGlobal("fetch", send);
    setSetting(keyName, fake, true);
    setSetting(disabled, null);
  });
  afterEach(() => {
    setSetting(keyName, null);
    setSetting(disabled, null);
    send.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("autorise uniquement un administrateur et un identifiant connu", async () => {
    vi.mocked(requireAdmin).mockRejectedValueOnce(new HttpError(403, "Accès refusé"));
    expect((await request()).status).toBe(403);
    expect((await request("inconnu")).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("accepte un compte sans vidéos et ne demande jamais de génération", async () => {
    setSetting(keyName, `  Authorization: Bearer ${fake}  `, true);
    send.mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
    const response = await request();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, message: expect.stringContaining("Aucune vidéo n'a été créée") });
    expect(send).toHaveBeenCalledTimes(1);
    const [url, options] = send.mock.calls[0];
    expect(url).toBe("https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks?page_size=1");
    expect(options).toMatchObject({ method: "GET", headers: { Authorization: `Bearer ${fake}` }, redirect: "error", cache: "no-store" });
    expect(options?.body).toBeUndefined();
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(byteplusPoll("demo", activeProviderKey("byteplus")!).headers.Authorization).toBe(`Bearer ${fake}`);
  });

  it("ne transmet ni clé, ni détails d'une tâche au navigateur", async () => {
    send.mockResolvedValueOnce(Response.json({ items: [{ id: "private-task", content: { video_url: fake } }], total: 1 }));
    const result = await (await request("byteplus", "en")).json();
    expect(result).toMatchObject({ ok: true, message: expect.stringContaining("No video was created") });
    expect(JSON.stringify(result)).not.toMatch(/modelark-test-only|private-task/);
  });

  it("ne contacte aucun fournisseur en cas de clé absente, mal formée ou désactivée", async () => {
    setSetting(disabled, "1");
    expect((await (await request()).json()).message).toContain("désactivé");
    setSetting(disabled, null);
    setSetting(keyName, null);
    expect((await (await request()).json()).message).toContain("Enregistre");
    setSetting(keyName, "clé avec des espaces", true);
    expect((await (await request()).json()).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([401, 403, 429, 503])("explique le code %i sans afficher la réponse brute", async status => {
    send.mockResolvedValueOnce(new Response(fake, { status }));
    const result = await (await request()).json();
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining(String(status)) });
    expect(result.message).not.toContain(fake);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("refuse les faux succès et masque les erreurs réseau", async () => {
    send.mockResolvedValueOnce(new Response("<html>login</html>"))
      .mockResolvedValueOnce(Response.json({ error: { message: fake }, items: [] }))
      .mockRejectedValueOnce(new Error(fake));
    for (let n = 0; n < 3; n++) {
      const result = await (await request()).json();
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain(fake);
    }
  });
});
