/**
 * LES RETOUCHES DE L'ATELIER, PAR LE VRAI DEVIS ET LE VRAI ENVOI (23 décembre 2026). Trouvé en suivant l'argent : le devis de « Agrandir le
 * cadre » comptait une qualité moyenne et l'envoi demandait la haute, donc la tâche dépassait son propre plafond et n'envoyait rien ; et les
 * retouches étaient recadrées au retour (jusqu'à 30 % de la photo perdus). Ici, rien du Studio n'est remplacé : la route, l'accord signé, le
 * plafond, la réservation et la facture sont les vrais ; seul l'appel réseau est joué par la doublure des fournisseurs.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const session = vi.hoisted(() => ({ user: null as never as { id: string } }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), requireUser: async () => session.user, currentUser: async () => session.user }));

type Envoi = { chemin: string; size: string; quality: string; prompt: string; model: string; images: Buffer[]; masque: Buffer | null };

describe("les retouches de l'atelier, du devis à l'image rangée", async () => {
  process.env.OPENAI_API_KEY = "doublure"; process.env.ANTHROPIC_API_KEY = "doublure"; process.env.DOUBLURE_IMAGE_MS = "0";
  const vrai = globalThis.fetch;
  // @ts-expect-error module d'essai, sans types
  await import("../scripts/essai-client/doublure.mjs");
  const doublure = globalThis.fetch;
  const envois: Envoi[] = [];
  /** Les jetons facturés pour une image : ceux de la doublure (très peu), ou ceux d'une vraie image, posés par l'essai. */
  let facture: { input_tokens: number; output_tokens: number; total_tokens: number; input_tokens_details: { text_tokens: number; image_tokens: number } } | null = null;
  const octets = async (v: FormDataEntryValue) => Buffer.from(await (v as File).arrayBuffer());
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    if (/\/images\/(edits|generations)$/.test(url.pathname)) {
      const f = init?.body instanceof FormData ? init.body : null, c = f ? Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string")) : JSON.parse(String(init?.body));
      envois.push({ chemin: url.pathname, size: c.size, quality: c.quality, prompt: c.prompt, model: c.model, images: f ? await Promise.all([...f.entries()].filter(([k]) => /^image/.test(k)).map(([, v]) => octets(v))) : [], masque: f?.get("mask") ? await octets(f.get("mask")!) : null });
      if (facture) { const r = await doublure(input, init); return new Response((await r.text()).replace(/"usage":\{[^{}]*\{[^{}]*\}[^{}]*\}/g, `"usage":${JSON.stringify(facture)}`), { status: r.status, headers: r.headers }); }
    }
    return doublure(input, init);
  };
  afterAll(() => { globalThis.fetch = vrai; for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DOUBLURE_IMAGE_MS"]) delete process.env[k]; });
  const { createUser } = await import("@/lib/auth");
  const { all, one } = await import("@/lib/db");
  const { grantProjectPlan } = await import("@/lib/project-subscriptions");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { assetData, getAsset, saveAsset } = await import("@/lib/library");
  const { setSetting } = await import("@/lib/settings");
  const { getJob, JobContext, failJob } = await import("@/lib/jobs");
  const { runForUser } = await import("@/lib/ai/access");
  const { withTrace } = await import("@/lib/ai/trace");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { handlers } = await import("../worker/handlers");
  const { accepterConditions } = await import("@/lib/atelier/service");
  const { mesCreations } = await import("@/lib/atelier/journal");
  const { dimensionsDroites, ecartDeProportion } = await import("@/lib/image-v2/formats");
  const images = await import("@/app/api/projects/[id]/images/v2/route");
  setSetting("ai.prices.checkedAt", String(Date.now()));
  // Le contrôle local du produit (un modèle qui tourne sur la machine, gratuit) a ses propres essais : éteint ici, il prend dix secondes par image.
  setSetting("suivi.studioPhoto", "0");
  beforeEach(() => { envois.length = 0; facture = null; });

  async function client(metier: "cosmetic" | "artisan" = "cosmetic") {
    const u = await createUser(`retouches-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"); session.user = u;
    const pid = seedImageFixture(u.id, metier); grantProjectPlan(pid, "dominer"); accepterConditions(u.id);
    const poster = async (b: object) => { const r = await images.POST(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: pid }) }); return { statut: r.status, ...(await r.json()) }; };
    /** Une photo dont les quatre bords ont leur couleur : une coupe se voit aussitôt. `orientation` : celle qu'écrit un téléphone. */
    const photo = async (w: number, h: number, orientation?: number) => {
      const b = Math.round(Math.min(w, h) * 0.08), r = (x: number, y: number, l: number, t: number, c: string) => `<rect x="${x}" y="${y}" width="${l}" height="${t}" fill="${c}"/>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${r(0, 0, w, h, "#d8c8b4")}${r(w * 0.3, h * 0.3, w * 0.4, h * 0.4, "#33475b")}${r(0, 0, w, b, "#ff0000")}${r(0, h - b, w, b, "#00ff00")}${r(0, 0, b, h, "#0000ff")}${r(w - b, 0, b, h, "#ffff00")}</svg>`;
      const jpeg = await (orientation ? sharp(Buffer.from(svg)).withMetadata({ orientation }) : sharp(Buffer.from(svg))).jpeg({ quality: 95 }).toBuffer();
      return saveAsset({ userId: u.id, projectId: pid, data: jpeg, name: "flacon.jpg", mime: "image/jpeg", role: "original", origin: "upload" });
    };
    /** Comme la tâche de fond : au nom du client, sous le plafond et l'annonce écrits dans la tâche. */
    const jouer = async (jobId: string) => {
      const j = getJob(jobId)!, p = JSON.parse(j.payload);
      try { return await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(u.id, () => withTrace({ jobId, projectId: pid, costCapMicro: p.costCapMicro, annonceMicro: p.annonceMicro }, () => handlers[j.type](new JobContext(j))), "normal", pid)) as { assetId: string }; }
      catch (e) { failJob({ ...j, attempts: 9 } as never, e); throw e; }
    };
    const retoucher = async (assetId: string, geste: string, instruction = "", o: object = {}) => {
      const operationId = crypto.randomUUID(), b = { operationId, assetId, instruction, geste, mode: "ensemble", ...o };
      const q = await poster({ action: "quote_edit", ...b });
      if (q.statut !== 200) return { q, fait: null };
      const l = await poster({ action: "edit", approvalToken: q.approvalToken, confirmation: true, ...b });
      expect(l.statut, l.error).toBe(200);
      return { q, fait: await jouer(l.jobId), jobId: l.jobId as string };
    };
    return { u, pid, poster, photo, retoucher, jouer };
  }

  it("« Format vertical » : envoyé du premier coup, en haute, en vrai 9:16 ; le plafond laisse passer le premier appel et reste sous le double du coût probable", async () => {
    const c = await client();
    for (const [w, h] of [[1000, 1250], [1500, 1000], [700, 2100]] as const) {
      envois.length = 0;
      const a = await c.photo(w, h), { q, fait, jobId } = await c.retoucher(a.id, "story");
      expect(envois, `${w}×${h}`).toHaveLength(1);
      expect([envois[0].size, envois[0].quality, envois[0].chemin]).toEqual(["1152x2048", "high", "/v1/images/edits"]);
      const rendu = await dimensionsDroites(assetData(getAsset(fait!.assetId)!));
      expect(rendu.w / rendu.h).toBe(9 / 16);
      // Le prix : la borne signée est au-dessus du probable (le seul montré), et la réservation tient dans la borne. Cette borne est la
      // dépense annoncée : la tâche s'arrête donc avant le double de ce que le client a lu.
      expect(q.maximumMicro).toBeGreaterThan(q.estimateMicro); expect(q.maximumMicro).toBeLessThan(2 * q.estimateMicro);
      const p = JSON.parse(getJob(jobId!)!.payload);
      expect([p.costCapMicro, p.annonceMicro]).toEqual([q.maximumMicro, q.maximumMicro]);
      expect(one<{ m: number }>("SELECT MAX(amount) m FROM ai_reservations WHERE job_id=?", jobId!)!.m).toBeLessThanOrEqual(q.maximumMicro);
    }
  });

  it("la photo est posée entière sur la toile, au centre, jamais coupée ni plus grande qu'elle, quel que soit son format", async () => {
    const { toileAgrandie } = await import("@/lib/atelier/retouche"), c = await client();
    for (const [w, h] of [[1000, 1250], [900, 1200], [800, 1200], [1500, 1000], [700, 2100], [2100, 700], [120, 150]] as const) for (const cible of ["9:16", "1:1"] as const) {
      const t = await toileAgrandie(assetData(await c.photo(w, h)), cible), m = await sharp(t.composite).metadata(), g = await sharp(t.masque).metadata(), nom = `${w}×${h} en ${cible}`;
      expect([m.width! / m.height!, g.width, g.height], nom).toEqual([cible === "9:16" ? 9 / 16 : 1, m.width, m.height]);
      expect(t.place.left >= 0 && t.place.top >= 0 && t.place.left + t.place.w <= m.width! && t.place.top + t.place.h <= m.height!, nom).toBe(true);
      expect(ecartDeProportion(t.place.w, t.place.h, w, h), nom).toBeLessThan(0.01);
      // Au moins un des deux sens est rempli : la photo est aussi grande que la toile le permet.
      expect(Math.max(t.place.w / m.width!, t.place.h / m.height!), nom).toBeGreaterThan(0.995);
      // Les quatre bords de la photo sont encore là, à leur place.
      const { data, info } = await sharp(t.composite).raw().toBuffer({ resolveWithObject: true }), point = (x: number, y: number) => { const i = (Math.round(y) * info.width + Math.round(x)) * info.channels; return [data[i], data[i + 1], data[i + 2]].map((v) => (v > 127 ? 1 : 0)).join(""); };
      const { left, top, w: l, h: k } = t.place, e = Math.max(2, Math.min(l, k) * 0.03);
      expect([point(left + l / 2, top + e), point(left + l / 2, top + k - e), point(left + e, top + k / 2), point(left + l - e, top + k / 2)], nom).toEqual(["100", "010", "001", "110"]);
    }
  });

  it("« Version carrée » : haute, carrée, aussi fine que la photo le permet ; la consigne ne parle plus d'un produit posé dans un décor", async () => {
    const c = await client(), a = await c.photo(1500, 1000), { fait } = await c.retoucher(a.id, "carre");
    expect([envois[0].size, envois[0].quality]).toEqual(["1504x1504", "high"]);
    expect(envois[0].masque).toBeTruthy();
    expect(envois[0].prompt).toMatch(/^Prolonger le décor de la photo/);
    expect(envois[0].prompt).not.toMatch(/stands on the surface|contact shadow/);
    expect(await dimensionsDroites(assetData(getAsset(fait!.assetId)!))).toEqual({ w: 1504, h: 1504 });
    expect(mesCreations(c.pid)[0]).toMatchObject({ geste: "carre", kind: "image" });
  });

  it("une photo déjà au bon format n'est pas facturée pour rien", async () => {
    const c = await client(), verticale = await c.photo(1080, 1920), carree = await c.photo(1200, 1200);
    for (const [a, geste] of [[verticale, "story"], [carree, "carre"]] as const) { const { q } = await c.retoucher(a.id, geste); expect([q.statut, q.code]).toEqual([409, "atelier_cadre_deja"]); expect(q.error).toMatch(/rien à agrandir/); }
    expect(envois).toHaveLength(0);
  });

  it("changer le fond, retirer un objet, tout le catalogue : même qualité et même référence que SINA, et l'image revient entière au format de la photo", async () => {
    const c = await client();
    for (const [w, h, geste] of [[1500, 1200, "fond"], [1600, 1200, "retirer"], [1000, 1250, "lot"], [1500, 1000, "fond"], [900, 1200, "retirer"], [2400, 800, "fond"], [3000, 3000, "lot"]] as const) {
      envois.length = 0;
      const a = await c.photo(w, h), { q, fait } = await c.retoucher(a.id, geste, "un mur de pierre clair"), nom = `${geste} ${w}×${h}`;
      expect([envois.length, envois[0].quality], nom).toEqual([1, "high"]);
      const [tw, th] = envois[0].size.split("x").map(Number);
      expect(ecartDeProportion(tw, th, w, h), `${nom} : ${envois[0].size}`).toBeLessThan(0.01);
      const jointe = await sharp(envois[0].images[0]).metadata();
      expect(Math.max(jointe.width!, jointe.height!), nom).toBe(Math.min(1536, Math.max(w, h)));
      const rendu = getAsset(fait!.assetId)!, m = await sharp(assetData(rendu)).metadata();
      // L'image de l'outil, telle quelle : ni recadrée, ni agrandie, avec sa signature « fait par l'IA ».
      expect([m.width, m.height, rendu.mime], nom).toEqual([tw, th, "image/png"]);
      expect(q.maximumMicro, nom).toBeGreaterThan(q.estimateMicro); expect(q.maximumMicro, nom).toBeLessThan(2 * q.estimateMicro);
    }
  });

  it("une photo prise au téléphone (orientation écrite à côté) garde son vrai sens : un portrait reste un portrait", async () => {
    const c = await client(), a = await c.photo(1600, 1200, 6), { fait } = await c.retoucher(a.id, "fond", "un mur de pierre clair");
    expect(envois[0].size).toBe("1200x1600");
    const m = await sharp(envois[0].images[0]).metadata();
    expect(m.height! > m.width!).toBe(true);
    expect(await dimensionsDroites(assetData(getAsset(fait!.assetId)!))).toEqual({ w: 1200, h: 1600 });
  });

  it("SINA corrige une publication 4:5 : elle revient en 4:5, et son plafond laisse passer l'appel", async () => {
    const { demanderTool, runSinaImageJob } = await import("@/lib/syna-agent/cerveau/images-demandees"), { threadFor } = await import("@/lib/syna-agent/thread"), c = await client();
    for (const [w, h, taille] of [[1080, 1350, "1088x1360"], [900, 1200, "912x1216"]] as const) {
      envois.length = 0;
      const a = await c.photo(w, h), ctx = { user: c.u, projectId: c.pid, conversationId: threadFor(c.u as never, c.pid), runId: crypto.randomUUID(), jobId: null } as never;
      const args = { images: [a.id], demande: "mets le prix à 24 euros, rien d'autre ne change" };
      const devis = await runWithLang({ ui: "fr", content: "fr" }, () => demanderTool.estimate!(ctx, args)), { jobs } = await runWithLang({ ui: "fr", content: "fr" }, () => demanderTool.run(ctx, args)) as { jobs: string[] };
      const j = getJob(jobs[0])!;
      expect(JSON.parse(j.payload).capMicro).toBe(devis!.maxMicro);
      const fait = await runWithLang({ ui: "fr", content: "fr" }, () => runForUser(c.u.id, () => runSinaImageJob(new JobContext(j)), "normal", c.pid));
      expect([envois[0].size, envois[0].quality]).toEqual([taille, "high"]);
      const m = await dimensionsDroites(assetData(getAsset(fait.assetId)!));
      expect(ecartDeProportion(m.w, m.h, w, h)).toBeLessThan(0.01);
    }
  });

  it("une scène va jusqu'au bout : l'image payée à son vrai prix, puis sa relecture, sans jamais s'arrêter entre les deux pour demander un accord de plus", async () => {
    // Vu à l'écran : la relecture au niveau élevé, comptée à son maximum, dépassait le double du prix annoncé. L'image était payée, puis la tâche
    // s'arrêtait et demandait au client s'il voulait continuer, à chaque fois.
    facture = { input_tokens: 3500, output_tokens: 1500, total_tokens: 5000, input_tokens_details: { text_tokens: 1500, image_tokens: 2000 } };
    for (const [metier, kind] of [["cosmetic", "usage_scene"], ["artisan", "trade_photo"]] as const) {
      const c = await client(metier); if (metier === "cosmetic") await c.photo(1000, 1250);
      const operationId = crypto.randomUUID(), request = { kind, aspect: "4:5", topic: "près d'une fenêtre, lumière du matin", count: 1, allowGenerate: true, noStock: true, atelier: { mode: "ensemble" } };
      const q = await c.poster({ action: "quote", operationId, request }); expect(q.statut, q.error).toBe(200);
      const l = await c.poster({ action: "generate", operationId, request, approvalToken: q.approvalToken, confirmation: true }); expect(l.statut, l.error).toBe(200);
      await c.jouer(l.jobId);
      const appels = all<{ task: string; cost: number; status: string }>("SELECT task,cost,status FROM ai_calls WHERE job_id=? ORDER BY created_at", l.jobId);
      expect(appels.map((a) => [a.task, a.status]), metier).toEqual([["image_generation", "ok"], ["quality_control", "ok"]]);
      expect(appels[0].cost, metier).toBeGreaterThan(50_000);
      expect(mesCreations(c.pid).map((x) => x.status), metier).toEqual(["ok"]);
      // Même au pire (chaque appel à son maximum), le tout tient dans le double de ce que le client a lu : le prix montré est la dépense annoncée.
      const p = JSON.parse(getJob(l.jobId)!.payload), reserve = one<{ m: number }>("SELECT SUM(amount) m FROM ai_reservations WHERE job_id=?", l.jobId)!.m;
      expect(p.annonceMicro, metier).toBe(q.estimateMicro);
      expect(q.maximumMicro, metier).toBeLessThanOrEqual(2 * q.estimateMicro); expect(reserve, metier).toBeLessThanOrEqual(q.maximumMicro);
    }
  });

  it("le coût compté est celui des jetons rendus, sous le prix annoncé fois deux, et rien n'est relancé tout seul", async () => {
    const c = await client(), a = await c.photo(1000, 1250), { q, jobId } = await c.retoucher(a.id, "fond", "un mur de pierre clair");
    const appels = all<{ cost: number; status: string }>("SELECT cost,status FROM ai_calls WHERE job_id=?", jobId!);
    expect(appels).toHaveLength(1);
    expect(appels[0].status).toBe("ok");
    expect(appels[0].cost).toBeGreaterThan(0);
    expect(appels[0].cost).toBeLessThan(2 * q.estimateMicro);
  });
});
