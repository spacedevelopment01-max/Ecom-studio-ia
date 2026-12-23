import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/test/route";
import { HttpError, requireAdmin } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/settings";
import { modelesDuStudio } from "@/lib/ai/modeles-du-studio";
import { PROVIDERS, PROVIDER_IDS, type ProviderId } from "@/lib/ai/config";
import { checkProviderAccess } from "@/lib/ai/provider-access";
import { SINA_AGENT_SETTING } from "@/lib/syna-agent/models";

vi.mock("@/lib/auth", async orig => ({ ...await orig<object>(), requireAdmin: vi.fn() }));

const hosts: Record<ProviderId, string> = {
  kling: "api-singapore.klingai.com", bfl: "api.eu.bfl.ai", runware: "api.runware.ai",
  byteplus: "ark.ap-southeast.bytepluses.com", vertex: "aiplatform.googleapis.com",
  anthropic: "api.anthropic.com", openai: "api.openai.com", google: "generativelanguage.googleapis.com",
  fal: "api.fal.ai", alibaba: "dashscope-intl.aliyuncs.com", pexels: "api.pexels.com", pixabay: "pixabay.com",
};
const credential = (p: ProviderId) => p === "fal" ? "test:private-fal" : "private-" + p;
const send = vi.fn<typeof fetch>();
/** La liste rendue par un compte qui a tout ce dont le Studio se sert. */
const voulus = await modelesDuStudio(), liste = (p: "anthropic" | "openai") => voulus.filter((m) => m.provider === p).map((m) => ({ id: m.model }));
const post = (provider: string, extra = {}) => POST(new Request("https://studio.test/api/admin/test", {
  method: "POST", headers: { "Content-Type": "application/json", Origin: "https://studio.test", "Accept-Language": "fr" },
  body: JSON.stringify({ provider, ...extra }),
}));

function success(p: ProviderId, init?: RequestInit) {
  const values: Record<ProviderId, object> = {
    kling: { code: 0, data: { code: 0, resource_pack_subscribe_infos: [] } },
    vertex: { totalTokens: 1 }, google: { models: [] }, bfl: { credits: 0 },
    byteplus: { items: [], total: 0 }, anthropic: { data: liste("anthropic"), has_more: false },
    openai: { data: liste("openai") }, alibaba: { data: [] },
    runware: { data: p === "runware" ? JSON.parse(String(init?.body)) : [] },
    fal: { models: [] }, pexels: { photos: [] }, pixabay: { hits: [] },
  };
  return Response.json({ ...values[p], privateDetail: credential(p) });
}

beforeEach(() => {
  vi.stubGlobal("fetch", send);
  setSetting(SINA_AGENT_SETTING, "false");
  for (const id of PROVIDER_IDS) setSetting(`provider.${id}.apiKey`, credential(id), true);
});
afterEach(() => {
  for (const id of PROVIDER_IDS) {
    setSetting(`provider.${id}.apiKey`, null);
    setSetting(`provider.${id}.disabled`, null);
  }
  for (const k of ["provider.alibaba.lastTest", "provider.vertex.project", SINA_AGENT_SETTING]) setSetting(k, null);
  send.mockReset();
  vi.unstubAllGlobals();
});

it("couvre tout le catalogue de l'administration", () => {
  expect([...PROVIDER_IDS].sort()).toEqual(Object.keys(PROVIDERS).sort());
});
it("refuse les requêtes non administrateur, inconnues ou contenant une adresse ou une clé", async () => {
  vi.mocked(requireAdmin).mockRejectedValueOnce(new HttpError(403, "Interdit"));
  expect((await post("kling")).status).toBe(403);
  expect((await post("autre")).status).toBe(400);
  expect((await post("kling", { url: "https://studio.test", key: "ignored" })).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

describe.each(PROVIDER_IDS)("Contrôle du fournisseur %s", p => {
  it("utilise sa propre clé sur le bon service sans opération de génération", async () => {
    send.mockImplementationOnce(async (_, init) => success(p, init));
    const reply = await post(p);
    expect(reply.status).toBe(200);
    const result = await reply.json();
    expect(result).toMatchObject({ ok: true, message: expect.any(String) });
    expect(JSON.stringify(result)).not.toContain("private-");
    expect(send).toHaveBeenCalledTimes(1);
    const [target, init] = send.mock.calls[0];
    const url = new URL(String(target));
    expect(url.origin).toBe("https://" + hosts[p]);
    expect(init).toMatchObject({ redirect: "error", cache: "no-store" });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const headers = new Headers(init?.headers);
    if (p === "pixabay") expect(url.searchParams.get("key")).toBe(credential(p));
    else if (p === "google" || p === "vertex") expect(headers.get("x-goog-api-key")).toBe(credential(p));
    else if (p === "anthropic" || p === "bfl") expect(headers.get(p === "bfl" ? "x-key" : "x-api-key")).toBe(credential(p));
    else expect(headers.get("authorization")).toBe((p === "fal" ? "Key " : p === "pexels" ? "" : "Bearer ") + credential(p));
    if (p === "runware") expect(JSON.parse(String(init?.body))).toEqual([{ taskType: "accountManagement", operation: "getDetails", taskUUID: expect.any(String) }]);
    else if (p === "vertex") expect(url.pathname.endsWith(":countTokens")).toBe(true);
    else expect(init?.method).toBe("GET");
    // La liste gratuite des modèles, jamais un appel à l'un d'eux.
    if (p === "anthropic" || p === "openai") expect(url.pathname).toBe("/v1/models");
    if (p === "kling") expect(url.pathname).toBe("/account/costs");
  });
  it("ne contacte pas un fournisseur coupé", async () => {
    setSetting(`provider.${p}.disabled`, "1");
    expect((await checkProviderAccess(p)).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it("rejette erreur HTTP, faux succès et délai dépassé sans révéler le secret", async () => {
    send.mockResolvedValueOnce(Response.json({ error: credential(p) }, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ message: credential(p) }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ error: credential(p) }))
      .mockResolvedValueOnce(new Response("<html>login</html>"))
      .mockRejectedValueOnce(new Error(credential(p)));
    for (let i = 0; i < 5; i++) {
      const result = await checkProviderAccess(p);
      expect(result.ok).toBe(false);
      expect(result.message).not.toContain(credential(p));
    }
    expect(send).toHaveBeenCalledTimes(5);
    expect(getSetting("provider.alibaba.lastTest") || "").not.toContain("private-");
  });
});

it("accepte un en-tête Kling collé, mais refuse les erreurs métier même sous HTTP 200", async () => {
  setSetting("provider.kling.apiKey", "Authorization: Bearer private-kling", true);
  send.mockResolvedValueOnce(Response.json({ code: 1002, message: "private-kling" }))
    .mockResolvedValueOnce(Response.json({ code: 0, data: { code: 1004, resource_pack_subscribe_infos: [] } }));
  for (let n = 0; n < 2; n++) expect(await checkProviderAccess("kling")).toMatchObject({ ok: false, message: expect.stringContaining("Kling") });
  expect(new Headers(send.mock.calls[0][1]?.headers).get("authorization")).toBe("Bearer private-kling");
});

it("emploie un jeton de projet Vertex uniquement avec le projet configuré", async () => {
  setSetting("provider.vertex.project", "test-project");
  send.mockResolvedValueOnce(Response.json({ totalTokens: 1 }));
  expect((await checkProviderAccess("vertex")).ok).toBe(true);
  const [url, init] = send.mock.calls[0];
  expect(String(url)).toContain("https://us-central1-aiplatform.googleapis.com/v1/projects/test-project/locations/us-central1/");
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer private-vertex");
});

it("refuse une erreur Runware même en présence de données", async () => {
  send.mockResolvedValueOnce(Response.json({ errors: [{ code: "invalidApiKey" }], data: [] }));
  expect((await checkProviderAccess("runware")).ok).toBe(false);
});

it("SINA par OpenAI Agents : la liste des modèles d'abord, puis le droit de lire les agents", async () => {
  setSetting(SINA_AGENT_SETTING, "true");
  send.mockResolvedValueOnce(Response.json({ data: [] })).mockResolvedValueOnce(success("openai"))
    .mockResolvedValueOnce(Response.json({ error: true }, { status: 403 }))
    .mockResolvedValueOnce(success("openai")).mockResolvedValueOnce(Response.json({ data: [] }));
  expect((await checkProviderAccess("openai")).ok).toBe(false);
  expect((await checkProviderAccess("openai")).message).toContain("api.agents.read");
  expect((await checkProviderAccess("openai")).ok).toBe(true);
  expect(send).toHaveBeenCalledTimes(5);
});

describe.each(["anthropic", "openai"] as const)("tous les modèles dont le Studio se sert, contre la liste de %s", (p) => {
  const reponse = (data: object[], o: object = {}) => Response.json({ data, has_more: false, ...o });
  it("chaque modèle qui manque est nommé avec ce qui s'arrête ; aucun n'est oublié", async () => {
    for (const m of voulus.filter((x) => x.provider === p)) {
      send.mockResolvedValueOnce(reponse(liste(p).filter((x) => x.id !== m.model)));
      const r = await checkProviderAccess(p);
      expect(r.ok, m.model).toBe(false);
      expect(r.message, m.model).toContain(`${m.sert.map((s) => s[0]).join(", ")} (${m.model})`);
      expect(r.message, m.model).toMatch(/^Clé acceptée, mais/);
    }
  });
  it("une fin de service annoncée se dit avant qu'elle arrive ; passée, le modèle est compté comme fermé", async () => {
    const champ = p === "openai" ? "shutdown_date" : "retires_at", [premier, ...reste] = liste(p), le = (jours: number) => new Date(Date.now() + jours * 86_400_000).toISOString();
    const avec = (fin: string | null) => send.mockResolvedValueOnce(reponse([{ ...premier, [champ]: fin }, ...reste]));
    avec(le(20)); const bientot = await checkProviderAccess(p); expect(bientot.ok).toBe(true); expect(bientot.message).toMatch(new RegExp(`S'arrête le \\d+.* \\d{4} : .*\\(${premier.id}\\)`));
    avec(le(-2)); expect(await checkProviderAccess(p)).toMatchObject({ ok: false, message: expect.stringContaining(premier.id) });
    avec(le(400)); expect((await checkProviderAccess(p)).message).not.toContain("S'arrête");
    avec(null); expect((await checkProviderAccess(p)).message).not.toContain("S'arrête");
  });
  it("une liste en plusieurs pages est lue jusqu'au bout ; un nom daté est le même modèle", async () => {
    const l = liste(p), moitie = Math.ceil(l.length / 2);
    send.mockResolvedValueOnce(reponse(l.slice(0, moitie), { has_more: true, last_id: "suite 1" })).mockResolvedValueOnce(reponse(l.slice(moitie).map((x) => ({ id: `${x.id}-20261001` }))));
    expect(await checkProviderAccess(p)).toMatchObject({ ok: true, message: expect.stringContaining(`Les ${l.length} modèles`) });
    expect(new URL(String(send.mock.calls[1][0])).searchParams.get(p === "anthropic" ? "after_id" : "after")).toBe("suite 1");
  });
});

it("écarte un succès si la clé change pendant la requête", async () => {
  send.mockImplementationOnce(async () => {
    setSetting("provider.kling.apiKey", "remplacement", true);
    return success("kling");
  });
  expect((await checkProviderAccess("kling")).ok).toBe(false);
});
