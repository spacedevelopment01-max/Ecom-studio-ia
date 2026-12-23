/**
 * UNE PERSONNE DANS UNE DEMANDE DE L'ATELIER (23 décembre 2026). La règle du propriétaire : jamais de personne dans une image sans photo
 * fournie par le client ou accord écrit. L'atelier refusait toute demande qui en nommait une, même quand le client avait allumé
 * « Autoriser des personnes », et réclamait un accord qu'aucun écran ne permettait de donner ; le sac à main d'un maroquinier suffisait à
 * tout bloquer. Et même permise, la consigne d'image finissait par « sans aucune présence humaine ». Ici le devis, l'accord, la tâche et la
 * relecture sont les vrais ; seuls les fournisseurs sont joués par la doublure : aucun appel, aucune dépense.
 */
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/atelier", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { controlePersonnes, parleDUnePersonne } from "@/lib/atelier/garde-fous";

const session = vi.hoisted(() => ({ user: null as never as { id: string } }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => session.user, currentUser: async () => session.user }));

describe("ce qui montre une personne, et ce qui n'en montre pas", () => {
  it("des mots du quotidien d'une boutique ne sont pas une personne", () => {
    for (const x of [
      "mon sac à main sur un banc en pierre", "un savon fait main, sur une ardoise", "une crème pour les mains près d'un lavabo", "un bol peint à la main",
      "le flacon vu de face, lumière du matin", "au format portrait, fond beige", "une montre pour homme sur un rocher", "une chambre d'enfant au petit matin", "un cadeau pour ma mère, papier kraft",
      "retire la main à gauche", "enlève les personnes au fond", "sur une table, sans aucune main", "a handbag on a stone bench", "hand-made soap on slate", "a gift for her, for the kids",
    ]) expect(parleDUnePersonne(x), x).toBe(false);
  });
  it("une vraie demande de personne est toujours reconnue", () => {
    for (const x of ["une femme porte le sac dans la rue", "des mains qui ouvrent la boîte", "le flacon tenu à la main", "ma cliente devant le miroir", "un enfant joue avec le jouet", "a woman holding the bottle", "une vidéo face caméra avec une vendeuse"]) {
      expect(parleDUnePersonne(x), x).toBe(true);
      expect(controlePersonnes(x, true, "fr"), x).toBeNull();
      // Le refus dit où l'accord se donne : jamais une impasse.
      expect(controlePersonnes(x, false, "fr"), x).toMatch(/« Autoriser des personnes », dans l'onglet Images/);
    }
  });
});

type Envoi = { prompt: string; size: string; images: Buffer[] };

describe("l'atelier suit l'accord du projet, du devis à l'image rangée", async () => {
  process.env.OPENAI_API_KEY = "doublure"; process.env.ANTHROPIC_API_KEY = "doublure"; process.env.DOUBLURE_IMAGE_MS = "0";
  const vrai = globalThis.fetch;
  // @ts-expect-error module d'essai, sans types
  await import("../scripts/essai-client/doublure.mjs");
  const doublure = globalThis.fetch, envois: Envoi[] = [], relectures: string[] = [];
  /** Ce que voit la relecture : une personne sur l'image, ou non. */
  let personneVue = false;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input)).pathname;
    if (/\/images\/(edits|generations)$/.test(url)) {
      const f = init?.body instanceof FormData ? init.body : null, c = f ? Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string")) : JSON.parse(String(init?.body));
      envois.push({ prompt: c.prompt, size: c.size, images: f ? await Promise.all([...f.entries()].filter(([k]) => /^image/.test(k)).map(async ([, v]) => Buffer.from(await (v as File).arrayBuffer()))) : [] });
    }
    if (url.endsWith("/messages") && /personVisible/.test(String(init?.body))) {
      relectures.push(String(init?.body));
      const r = await doublure(input, init), t = await r.text();
      return new Response(personneVue ? t.replace(/(\\*"personVisible\\*":\s*)false/g, "$1true") : t, { status: r.status, headers: r.headers });
    }
    return doublure(input, init);
  };
  afterAll(() => { globalThis.fetch = vrai; for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DOUBLURE_IMAGE_MS"]) delete process.env[k]; });
  const { createUser } = await import("@/lib/auth");
  const { all, json } = await import("@/lib/db");
  const { grantProjectPlan } = await import("@/lib/project-subscriptions");
  const { seedCutout, seedImageFixture } = await import("./image-v2-fixtures");
  const { getAsset, saveAsset } = await import("@/lib/library");
  const { setSetting } = await import("@/lib/settings");
  const { getJob, JobContext } = await import("@/lib/jobs");
  const { runForUser } = await import("@/lib/ai/access");
  const { withTrace } = await import("@/lib/ai/trace");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { handlers } = await import("../worker/handlers");
  const { accepterConditions } = await import("@/lib/atelier/service");
  const { mesCreations } = await import("@/lib/atelier/journal");
  const { mentionsDe } = await import("@/lib/atelier/mentions");
  const { NO_PEOPLE_FR, PEOPLE_FR, peopleAllowed } = await import("@/lib/people-policy");
  const { poserDansPublication } = await import("@/lib/atelier/placer");
  const { poserLaMention } = await import("@/lib/social-v2/soi-meme");
  const { loadProject } = await import("@/lib/projects");
  const images = await import("@/app/api/projects/[id]/images/v2/route");
  const projet = await import("@/app/api/projects/[id]/route");
  setSetting("ai.prices.checkedAt", String(Date.now()));
  setSetting("suivi.studioPhoto", "0");
  beforeEach(() => { envois.length = 0; relectures.length = 0; personneVue = false; });

  async function client(metier: "cosmetic" | "artisan" = "cosmetic") {
    const u = await createUser(`personnes-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
    const pid = seedImageFixture(u.id, metier); grantProjectPlan(pid, "dominer"); accepterConditions(u.id);
    if (metier === "cosmetic") await seedCutout(u.id, pid);
    const photo = await saveAsset({ userId: u.id, projectId: pid, data: await sharp({ create: { width: 1200, height: 1500, channels: 3, background: "#c9b8a2" } }).jpeg().toBuffer(), name: "photo.jpg", mime: "image/jpeg", role: "original", origin: "upload" });
    const ctx = { params: Promise.resolve({ id: pid }) }, corps = (methode: string, b: object) => new Request("http://localhost", { method: methode, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    const lire = async (r: Response) => ({ statut: r.status, ...(await r.json()) });
    const poster = async (b: object) => lire(await images.POST(corps("POST", b), ctx));
    /** Le bouton du projet, par la vraie adresse que l'écran appelle. */
    const autoriser = async (v = true) => lire(await projet.PATCH(corps("PATCH", { settings: { peopleAllowed: v } }), ctx));
    const jouer = async (jobId: string) => {
      const j = getJob(jobId)!, p = JSON.parse(j.payload);
      await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(u.id, () => withTrace({ jobId, projectId: pid, costCapMicro: p.costCapMicro, annonceMicro: p.annonceMicro }, () => handlers[j.type](new JobContext(j))), "normal", pid));
    };
    const scene = async (topic: string, sansPersonne = false) => {
      const operationId = crypto.randomUUID(), request = { kind: "usage_scene", aspect: "4:5", ...(topic ? { topic } : {}), count: 1, allowGenerate: true, noStock: true, atelier: { mode: "ensemble", ...(sansPersonne ? { sansPersonne: true } : {}) } };
      const q = await poster({ action: "quote", operationId, request });
      if (q.statut !== 200) return q;
      const l = await poster({ action: "generate", operationId, request, approvalToken: q.approvalToken, confirmation: true }); expect(l.statut, l.error).toBe(200);
      await jouer(l.jobId); return q;
    };
    const retouche = async (geste: string, instruction: string, sansPersonne = false) => {
      const b = { operationId: crypto.randomUUID(), assetId: photo.id, instruction, geste, mode: "ensemble", ...(sansPersonne ? { sansPersonne: true } : {}) }, q = await poster({ action: "quote_edit", ...b });
      if (q.statut !== 200) return q;
      const l = await poster({ action: "edit", approvalToken: q.approvalToken, confirmation: true, ...b }); expect(l.statut, l.error).toBe(200);
      await jouer(l.jobId); return q;
    };
    const taches = () => all<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE project_id=?", pid)[0].n;
    return { u, pid, scene, retouche, autoriser, taches };
  }
  const DEMANDE = "une femme applique le soin devant un miroir, lumière du matin";

  it("sans accord : rien ne part, et l'écran reçoit de quoi le proposer (le code du refus) ; avec le bouton allumé, la même demande passe", async () => {
    const c = await client(), refus = await c.scene(DEMANDE);
    expect([refus.statut, refus.code]).toEqual([400, "atelier_personne"]);
    expect([envois.length, relectures.length, c.taches()]).toEqual([0, 0, 0]);
    expect((await c.autoriser()).statut).toBe(200);
    expect(peopleAllowed(c.pid)).toBe(true);
    personneVue = true;
    expect((await c.scene(DEMANDE)).statut).toBe(200);
    expect(envois).toHaveLength(1);
    const { prompt, images: jointes } = envois[0];
    // Ses mots mènent la scène, la personne est permise, et plus rien dans la consigne ne l'interdit.
    expect(prompt).toContain(DEMANDE); expect(prompt).toContain(PEOPLE_FR);
    expect(prompt).not.toMatch(/sans aucune présence humaine|aucune personne\b(?! connue)/i);
    expect(prompt).toContain("ne pas leur substituer une scène automatique");
    // La vraie photo du produit part en grand : l'étiquette se lit.
    expect(Math.max(...(await sharp(jointes[0]).metadata().then((m) => [m.width!, m.height!])))).toBe(900);
    expect(relectures[0]).toMatch(/People are allowed for this project/);
    const faite = mesCreations(c.pid)[0];
    expect(faite).toMatchObject({ geste: "scene", status: "ok", mentions: ["images_virtuelles"] });
    // La mention de la loi suit l'image jusque dans la publication.
    expect(mentionsDe(json(getAsset(faite.assetId!)!.meta, {}))).toEqual(["images_virtuelles"]);
    const p = loadProject(c.pid), { postId } = poserDansPublication(p, c.u as never, faite.id);
    poserLaMention(p, postId);
    expect(all<{ caption: string }>("SELECT caption FROM posts WHERE id=?", postId)[0].caption).toMatch(/Images virtuelles\. Personne créée par l'IA\./);
  });

  it("« Faire sans personne » : la même demande part sans accord, la consigne l'interdit, et une personne vue sur l'image la fait refuser", async () => {
    const c = await client();
    expect((await c.scene(DEMANDE, true)).statut).toBe(200);
    expect(envois[0].prompt).toContain(NO_PEOPLE_FR); expect(envois[0].prompt).not.toContain(PEOPLE_FR);
    expect(relectures[0]).toMatch(/People are NOT allowed/);
    expect(mesCreations(c.pid)[0]).toMatchObject({ status: "ok", mentions: [] });
    expect(peopleAllowed(c.pid)).toBe(false);
    // Une image refusée par la relecture n'est jamais montrée, et « Mes créations » la dit ratée avec ce qu'elle a pris (avant, elle disparaissait).
    const d = await client(); personneVue = true;
    await expect(d.scene(DEMANDE, true)).rejects.toThrow(/n'a pas passé le contrôle/);
    expect(mesCreations(d.pid)).toMatchObject([{ geste: "scene", status: "rate", assetId: null }]);
    expect(mesCreations(d.pid)[0].costMicro).toBeGreaterThan(0);
  });

  it("l'accord donné ne met personne sur une photo de produit qui n'en demande pas", async () => {
    const c = await client(); await c.autoriser();
    await c.scene("sur une tablette en pierre, lumière du matin");
    expect(envois[0].prompt).toContain(NO_PEOPLE_FR);
    expect(relectures[0]).toMatch(/People are NOT allowed/);
  });

  it("un métier de services qui a donné son accord : la consigne ne se contredit plus (elle finissait toujours par « sans aucune présence humaine »)", async () => {
    const c = await client("artisan"); await c.autoriser(); personneVue = true;
    await c.scene("");
    expect(envois[0].prompt).toContain(PEOPLE_FR); expect(envois[0].prompt).not.toMatch(/sans aucune présence humaine/i);
    expect(mesCreations(c.pid)[0]).toMatchObject({ status: "ok", mentions: ["images_virtuelles"] });
  });

  it("les retouches : la main qui dépasse se retire sans accord ; un fond avec des gens suit la même règle", async () => {
    const c = await client();
    expect((await c.retouche("retirer", "la main à gauche")).statut).toBe(200);
    const refus = await c.retouche("fond", "une terrasse où des femmes prennent un café"); expect([refus.statut, refus.code]).toEqual([400, "atelier_personne"]);
    expect((await c.retouche("fond", "une terrasse où des femmes prennent un café", true)).statut).toBe(200);
    expect(envois.at(-1)!.prompt).toContain("Aucune personne, aucune main, aucun visage n'est ajouté à la photo.");
    expect(mesCreations(c.pid)[0].mentions).toEqual([]);
    await c.autoriser();
    expect((await c.retouche("fond", "une terrasse où des femmes prennent un café")).statut).toBe(200);
    expect(envois.at(-1)!.prompt).not.toContain("Aucune personne, aucune main, aucun visage n'est ajouté");
    expect(mesCreations(c.pid)[0]).toMatchObject({ geste: "fond", mentions: ["images_virtuelles"] });
    // Retirer l'accord le retire partout.
    await c.autoriser(false);
    expect((await c.retouche("fond", "une rue avec un couple")).code).toBe("atelier_personne");
  });

  it("une image demandée à SINA avec une personne porte aussi la mention ; sans personne, ou sur la photo d'une vraie personne, non", async () => {
    const { imagesDemandeesDeps, runSinaImageJob, SINA_IMAGE_JOB } = await import("@/lib/syna-agent/cerveau/images-demandees"), { enqueue } = await import("@/lib/jobs");
    const c = await client(), png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#987" } }).png().toBuffer();
    imagesDemandeesDeps.creer = async () => png;
    const vraie = await saveAsset({ userId: c.u.id, projectId: c.pid, data: png, name: "moi.png", mime: "image/png", role: "original", origin: "upload", meta: { hasPerson: true } });
    try {
      const faire = async (demande: string, images: object[] = []) => { const j = enqueue({ userId: c.u.id, projectId: c.pid, type: SINA_IMAGE_JOB, label: "essai", payload: { projectId: c.pid, conversationId: "c", demande, images, aspect: "4:5", capMicro: 1 } }); return mentionsDe(json(getAsset((await runSinaImageJob(new JobContext(j))).assetId)!.meta, {})); };
      expect(await faire("une femme porte le sac dans la rue")).toEqual(["images_virtuelles"]);
      expect(await faire("mon sac à main sur un banc en pierre")).toEqual([]);
      expect(await faire("éclaircis le visage", [{ assetId: vraie.id, nom: "moi" }])).toEqual([]);
    } finally { delete imagesDemandeesDeps.creer; }
  });

  it("la fenêtre : deux choix clairs et une porte de retour, en français et en anglais, sans un mot technique", async () => {
    const { ChoixPersonnes } = await import("@/components/studio/tab-atelier"), { LangProvider } = await import("@/components/i18n");
    const texte = (lang: "fr" | "en") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: h(ChoixPersonnes, { busy: false, onSans: () => {}, onAutoriser: () => {}, onModifier: () => {} }) })).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    const fr = texte("fr"), en = texte("en");
    for (const x of ["Faire sans personne", "Autoriser des personnes", "ce n'est ni vous, ni un de vos clients", "la mention que la loi demande", "Vous retirez cet accord quand vous voulez", "Changer ma demande"]) expect(fr).toContain(x);
    for (const x of ["Make it without anyone", "Allow people", "Change my request"]) expect(en).toContain(x);
  });
});
