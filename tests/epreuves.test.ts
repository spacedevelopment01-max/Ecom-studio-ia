/**
 * LE BANC D'ÉPREUVES (le socle, 21 novembre 2026) : chaque raté vu avec le propriétaire, rejoué avant chaque envoi.
 * Catalogue et règles : `tests/epreuves/catalogue.ts`. Aucun appel payant : la vraie chaîne des images de la planche
 * tourne avec un faux dessinateur et un faux relecteur ; les autres épreuves rejouent les contrôles du Studio.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { ACCORD_A_COMPLETER, ACCORD_NI_COMPACT_NI_EMPILE, ACCORD_POLICES, EPREUVES, PHRASE_D_ACCORD_PREVUE_DES_REPRISES, POLICES_DE_LA_MARQUE, REPRISES_AU_CLIENT, VERSIONS_IDENTIQUES, phraseDeLaVersionIdentique, phraseDesReprisesAuClient, versionDesReprises, type Epreuve } from "./epreuves/catalogue";
import { route } from "./sina-routes-fixtures";

process.env.STUDIO_SYNA_AGENT = "1";

const sceau = (e: Epreuve) => crypto.createHash("sha256").update(JSON.stringify([e.id, e.date, e.verdict, e.attendu, e.rejeu])).digest("hex");
const SCEAUX: Record<string, string> = JSON.parse(fs.readFileSync("tests/epreuves/sceaux.json", "utf8"));

describe("le banc d'épreuves : les verdicts du propriétaire ne se réécrivent jamais", () => {
  it("chaque épreuve scellée existe encore, à l'identique (aucune retirée, aucune réécrite)", () => {
    for (const [id, h] of Object.entries(SCEAUX)) {
      const e = EPREUVES.find((x) => x.id === id);
      expect(e, `épreuve retirée : ${id}`).toBeTruthy();
      expect(sceau(e!), `épreuve réécrite : ${id} (seul le propriétaire change un verdict)`).toBe(h);
    }
  });
  it("chaque épreuve a son sceau, sa date, sa source ; une épreuve payante dit son prix", () => {
    for (const e of EPREUVES) {
      expect(SCEAUX[e.id], `épreuve sans sceau : ${e.id}`).toBeTruthy();
      expect(e.date).toMatch(/^2026-\d\d-\d\d$/);
      expect(fs.existsSync(e.source.split(" ")[0]), e.source).toBe(true);
      if (e.rejeu === "payant") expect(e.prix, e.id).toBeTruthy();
    }
    expect(new Set(EPREUVES.map((e) => e.id)).size).toBe(EPREUVES.length);
  });
  it("une épreuve remplacée par une décision datée garde son sceau à jamais et ne se rescelle pas", () => {
    const remplacees = EPREUVES.filter((e) => e.remplaceePar);
    expect(remplacees.map((e) => e.id).sort()).toEqual(["logo-goutte-refusee", "consigne-de-sina-au-dessinateur", "logos-de-la-serie-trop-proches", "trait-sous-le-nom-repete", "ligne-la-marque-sans-idee-de-dessin", "serie-compte-les-logos-refuses", "refus-du-logo-une-seule-fois", "refus-du-client-toutes-tournures", "logo-demande-nue", "trait-pres-du-nom-un-par-serie-au-relecteur", "refus-et-consigne-apres-la-demande-nue", "serie-logo-completement-different", "trois-fois-le-meme-dessin", "logos-de-la-serie-dans-l-ordre", "pas-de-consigne-de-style-pour-un-logo", "demande-du-logo-couleurs-typo-fond", "relecteur-du-logo-qualite-seule", "planches-de-recherche-demande-exacte", "relecteur-du-logo-fini", "finalisation-ecrite-par-le-plus-fort", "relecteur-sans-refus-pour-trop-proche", "logo-refait-une-fois-avec-ses-raisons", "relecteur-juge-l-execution-pas-l-idee", "planche-refusee-deux-fois-jamais-montree", "vrai-produit-du-client-joint", "relecteur-petites-finitions-sans-refus", "planche-phrase-par-lignes-et-reprise-qui-part-toujours", "relecteur-de-planche-texte-lisible-et-promesses-mesurables", "planche-reprend-la-phrase-du-logo", "planche-en-vrai-a-l-identique", "planche-en-vrai-symbole-seul-et-bandeau-sans-marges", "planche-en-vrai-palette-mesuree-et-logos-en-hd", "accord-des-noms-compte-la-verification", "planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu", "planche-en-vrai-identique-a-l-apercu", "planche-en-vrai-pas-identique-a-l-apercu-mouture", "planche-produits-de-la-fiche-seulement", "planche-en-vrai-textes-du-logo-et-faits-inventes", "planche-de-marque-openai", "planche-signe-parasite-petite-finition", "faits-a-montrer-demandes-avant-la-marque", "planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage", "cout-probable-seul-et-arret-au-double", "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe", "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2", ...REPRISES_AU_CLIENT.map((v) => v.id)].sort());
    for (const e of remplacees) {
      const r = e.remplaceePar!;
      // Le sceau ne change pas : celui du catalogue, celui de sceaux.json et celui figé au jour du remplacement.
      expect(sceau(e), e.id).toBe(r.sceau);
      expect(SCEAUX[e.id], e.id).toBe(r.sceau);
      // Rescellée après une réécriture : le sceau figé la refuse.
      expect(sceau({ ...e, attendu: `${e.attendu} (réécrite)` })).not.toBe(r.sceau);
      // Remplacée par une épreuve qui existe et qui est scellée ; en suivant la chaîne des remplacements (sans boucle), la
      // dernière est rejouée et n'est pas remplacée. Avec la décision mot pour mot.
      const vus = new Set<string>([e.id]);
      let par = EPREUVES.find((x) => x.id === r.epreuve);
      expect(par && SCEAUX[par.id], `${e.id} → ${r.epreuve}`).toBeTruthy();
      while (par?.remplaceePar) { expect(vus.has(par.id), `boucle : ${par.id}`).toBe(false); vus.add(par.id); par = EPREUVES.find((x) => x.id === par!.remplaceePar!.epreuve); }
      expect(par && SCEAUX[par.id] && par.rejeu === "gratuit", `${e.id} → ${par?.id}`).toBeTruthy();
      // Les reprises au compte du client (30 novembre 2026) : la phrase d'accord écrite du propriétaire n'est pas encore là ;
      // `ACCORD_A_COMPLETER` tient sa place, seulement pour ces onze épreuves, chacune remplacée par sa version « -v2 ». Une
      // fois écrite, sa phrase mot pour mot remplace ce manque (et passe les contrôles ci-dessous, rejoués sur la phrase prévue).
      if (r.mots === ACCORD_A_COMPLETER) {
        expect(REPRISES_AU_CLIENT.map((v) => v.id)).toContain(e.id);
        expect(r.epreuve).toBe(versionDesReprises(REPRISES_AU_CLIENT.find((v) => v.id === e.id)!));
        expect(r.decision).toBe("30 novembre 2026");
        continue;
      }
      expect(["23 novembre 2026", "24 novembre 2026", "25 novembre 2026", "26 novembre 2026", "27 novembre 2026", "29 novembre 2026", "30 novembre 2026"]).toContain(r.decision);
      expect(r.mots).toMatch(/^« (je pense qu'il ne faut pas donner d'informations sauf fait moi un logo pour une marque de bougies|En même temps il fallait garder la règle de le premier logo est fait|Et si on enlevait mes 50 logos de démo|Oui, marque trois-fois-le-meme-dessin|Oui, marque planches-de-recherche-demande-exacte|Oui, marque finalisation-ecrite-par-le-plus-fort|Oui, marque relecteur-sans-refus-pour-trop-proche|Oui, marque logo-refait-une-fois-avec-ses-raisons|Oui, marque vrai-produit-du-client-joint|Oui, marque relecteur-petites-finitions-sans-refus|Oui, marque relecteur-de-planche-texte-lisible-et-promesses-mesurables|Oui, marque planche-phrase-par-lignes-et-reprise-qui-part-toujours|Oui, marque planche-en-vrai-a-l-identique|Oui, marque planche-en-vrai-palette-mesuree-et-logos-en-hd|Oui, marque planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu|Oui, marque planche-en-vrai-pas-identique-a-l-apercu-mouture|Oui, marque planche-produits-de-la-fiche-seulement|Oui, marque planche-de-marque-openai|Oui, marque planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2|Oui, marque erreur-de-sina-jamais-comptee)/);
      // Les accords écrits du 24 au 27 novembre 2026 nomment chaque épreuve qu'il remplace, et celle qui la remplace.
      if (r.decision === "24 novembre 2026" || r.decision === "25 novembre 2026" || r.decision === "26 novembre 2026" || r.decision === "27 novembre 2026" || r.decision === "30 novembre 2026") { expect(r.mots, e.id).toContain(e.id); expect(r.mots, r.epreuve).toContain(r.epreuve); }
    }
  });
  it("chaque épreuve gratuite est rejouée ci-dessous", () => {
    const src = fs.readFileSync("tests/epreuves.test.ts", "utf8");
    for (const e of EPREUVES.filter((x) => x.rejeu === "gratuit")) expect(src.includes(`epreuve("${e.id}"`), e.id).toBe(true);
  });
});

/** Les rejeux d'une épreuve remplacée que l'épreuve qui la remplace rejoue (remplis à la lecture des blocs, avant les tests). */
/**
 * `Retrait` : le rejeu d'une épreuve remplacée par ni-logo-compact-ni-logo-empile (27 novembre 2026). Rejouée seule (avant
 * son remplacement), elle garde ses attentes d'avant ; rejouée par l'épreuve qui la remplace (`sansCompactNiEmpile`), ce qui
 * nomme le logo compact ou le logo empilé suit le retrait, et tout le reste est rejoué tel quel.
 */
type Retrait = { sansCompactNiEmpile?: boolean; /** Les reprises de qualité comptées au client (30 novembre 2026, `AuClient`). */ auClient?: boolean };
/**
 * `AuClient` : le rejeu d'une épreuve remplacée par sa version du 30 novembre 2026 (les reprises de qualité comptées au
 * client). Rejouée seule (avant son remplacement), elle garde ses attentes d'avant ; rejouée par sa version (`auClient`),
 * seules les vérifications de la charge d'une reprise changent, et tout le reste est rejoué tel quel.
 */
type AuClient = { auClient?: boolean };
const rejeuxPartages: { finitionsEtPolice?: (o: { policeNommeeRemplacee: boolean }) => Promise<void>; identiqueALApercu?: (o: { empileDuCode: boolean } & Retrait) => Promise<void>; produitsDeLaFiche?: (o?: Retrait) => Promise<void>; textesDuLogoEtFaitsInventes?: () => Promise<void>;
  openai?: (o?: Retrait) => Promise<void>; signeParasite?: (o?: Retrait) => Promise<void>; specimen?: () => Promise<void>; coutProbable?: (o?: Retrait) => Promise<void>; repriseHd?: (o?: Retrait) => Promise<void>; faits?: (o?: Retrait) => Promise<void> } = {};

/** Une épreuve gratuite : son verdict en titre. Une épreuve remplacée reste au catalogue, mais n'est plus rejouée. */
const epreuve = (id: string, fn: () => Promise<void> | void) => {
  const e = EPREUVES.find((x) => x.id === id);
  if (!e) throw new Error(`épreuve inconnue : ${id}`);
  if (e.remplaceePar) it.skip(`${id} — remplacée le ${e.remplaceePar.decision} par ${e.remplaceePar.epreuve}`, fn);
  else it(`${id} (${e.date}) — ${e.attendu}`, fn);
};

describe("les épreuves de la planche de marque (vraie chaîne, faux dessinateur et faux relecteur)", async () => {
  const I = await import("@/lib/syna-agent/brand-images");
  const { account, project } = await import("./conversation209-fixtures");
  const imagery = { look: "calme, lumière de fin de journée", logo: "Piste écrite par SINA : un logotype sobre, un fil à plomb stylisé, vert profond.", hero: "Une salle de bain claire.", object: "Une camionnette blanche.", site: "Le haut de la page d'accueil.", signs: "", posts: ["Un.", "Deux.", "Trois."] };
  const blanc = (w = 640, h = 480) => sharp({ create: { width: w, height: h, channels: 3, background: "#FFFFFF" } });
  const carre = (c: string, w = 96, h = 96) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();
  const lettres = () => Array.from({ length: 8 }, (_v, i) => ({ input: { create: { width: 40, height: 70, channels: 3 as const, background: "#1F3D2B" } }, left: 100 + i * 55, top: 200 }));
  const logoSimple = async () => blanc().composite(lettres()).png().toBuffer();
  const logoAvecTrait = async () => blanc().composite([...lettres(), { input: { create: { width: 420, height: 4, channels: 3 as const, background: "#1F3D2B" } }, left: 100, top: 300 }]).png().toBuffer();
  const brume = async () => { const w = 96, h = 96, d = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = 40; d[i * 4 + 1] = 80; d[i * 4 + 2] = 120; d[i * 4 + 3] = i < (w * h) / 3 ? 90 : 255; } return sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(); };

  type Draw = (id: string, slot: string, n: number) => Promise<Buffer>;
  type Verdict = (slot: string, n: number) => { ok?: boolean; score?: number; why?: string; defect?: string; read?: string[] };
  /** La chaîne des images d'une planche, telle quelle, avec un dessinateur et un relecteur simulés (rien n'est payé). */
  async function planche(o: { slots: string[]; draw?: Draw; verdict?: Verdict; gouts?: string; x?: any; /** Une boutique, avec ses photos de produit envoyées (vérifiées). */ photos?: number; /** false : la planche n'a pas encore son logo (il viendra de la méthode des graphistes). */ logoFini?: boolean }) {
    const user = await account(), projectId = project(user, o.photos != null ? "products" : "services") as string;
    if (o.photos) {
      const { saveAsset } = await import("@/lib/library");
      const { run } = await import("@/lib/db");
      for (let i = 0; i < o.photos; i++) {
        const a = await saveAsset({ projectId, userId: user.id, data: await sharp({ create: { width: 640, height: 640, channels: 3, background: ["#EEE6DA", "#E8DCCB", "#F2ECE2"][i % 3] } }).png().toBuffer(), name: `bougie-${i + 1}.png`, mime: "image/png", role: "original", origin: "upload" });
        run("UPDATE assets SET meta=json_set(COALESCE(meta,'{}'),'$.verification',json(?)) WHERE id=?", JSON.stringify({ etat: "verifiee", at: Date.now() }), a.id);
      }
    }
    const x0 = o.x ?? { ...route("A"), name: "Aplomb" };
    // Le logo fini par la méthode des graphistes, posé tel quel sur la planche (jamais dessiné avec ses images).
    const { saveAsset: ranger } = await import("@/lib/library");
    const fini = o.logoFini === false || x0.board.images?.logo ? null : await ranger({ projectId, userId: user.id, data: await logoSimple(), name: "logo-fini.png", mime: "image/png", role: "brand-board", origin: "generated", status: "ready" });
    const x = fini ? await (await import("@/lib/syna-agent/brand-chain")).poserLeLogoFini(x0, fini.id) : x0;
    const texts = I.slotTexts(x);
    const timeline: { kind: "draw" | "look"; id: string; slot: string; prompt: string; avoid?: boolean; product?: boolean; labels?: string[] }[] = [];
    const drawn = new Map<string, number>(), looked = new Map<string, number>();
    const ai: any = {
      research: async () => [], ask: async () => { throw new Error("aucun appel attendu"); },
      draw: async (id: string, c: any) => {
        const slot = /-(logo|hero|object|signs|site|post\d)(:|$)/.exec(id)![1], n = (drawn.get(slot) ?? 0) + 1; drawn.set(slot, n);
        timeline.push({ kind: "draw", id, slot, prompt: c.prompt, avoid: !!c.avoid, product: !!c.product });
        return o.draw ? o.draw(id, slot, n) : slot === "logo" ? logoSimple() : carre("#224466");
      },
      look: async (id: string, c: any) => {
        const slots = (c.images as { label: string }[]).map((i) => i.label).filter((l) => (I.IMAGE_SLOTS as readonly string[]).includes(l));
        const s = slots[0], n = (looked.get(s) ?? 0) + 1; looked.set(s, n);
        timeline.push({ kind: "look", id, slot: s, prompt: c.prompt, labels: (c.images as { label: string }[]).map((i) => i.label) });
        const v = o.verdict?.(s, n) ?? { ok: true, score: 9 };
        return { images: [{ slot: s, seen: "", score: v.score ?? 9, ...(v.ok === undefined ? {} : { ok: v.ok }), read: v.read ?? texts[s as keyof typeof texts] ?? [], why: v.why ?? "", defect: v.defect ?? "autre" }] };
      },
    };
    const ctx: any = { step: async (_k: string, fn: () => unknown) => fn(), progress: () => {} };
    const r = await I.runBoardImages({ ctx, ai, who: { userId: user.id, projectId }, brief: "", kind: o.photos != null ? "produits" : "services", route: x, round: 1, slots: o.slots as never, imagery: imagery as never, gouts: o.gouts ?? null });
    return { r, timeline, x, projectId, user };
  }

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("logo-goutte-refusee", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("consigne-de-sina-au-dessinateur", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("logos-de-la-serie-trop-proches", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("trait-sous-le-nom-repete", () => {});

  epreuve("photo-a-brume-ou-taches", async () => {
    const { r, timeline } = await planche({ slots: ["hero"], draw: async (_id, slot, n) => (slot === "hero" && n === 1 ? brume() : carre("#224466")) });
    expect(timeline.filter((t) => t.slot === "hero").map((t) => t.kind)).toEqual(["draw", "draw", "look"]);
    expect(r.route.board.images?.hero).toBeTruthy();
    // Fond plein demandé à OpenAI pour toute photo (le logo seul garde un fond retirable).
    const { openaiBackground } = await import("@/lib/ai/openai-images");
    expect(openaiBackground({ transparentCap: true })).toEqual({ background: "opaque" });
  });

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("ligne-la-marque-sans-idee-de-dessin", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("serie-compte-les-logos-refuses", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("refus-du-logo-une-seule-fois", () => {});

  epreuve("logo-relu-avant-ce-qui-le-porte", async () => {
    // Méthode des graphistes : le logo fini est dessiné et relu (refait une fois s'il est refusé) AVANT d'être rendu ;
    // la planche ne reçoit que le logo relu et gardé, puis ce qui le porte est dessiné avec lui.
    const { finaliserUneEsquisse } = await import("@/lib/syna-agent/logo-finalisation");
    const ordre: string[] = [], dessins: Buffer[] = [];
    const bon = { nomLu: "Aplomb", ideeConservee: true, evolution: true, arche: false, phrase: "", phraseDitLeMetier: false, note: 9, pourquoi: "" };
    const f = await finaliserUneEsquisse({
      rediger: async () => ({ idee_centrale: "un fil à plomb", texte: "Transforme cette esquisse en véritable logo contemporain pour Aplomb, un plombier. Conserve l'idée centrale : un fil à plomb. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif" }),
      finaliser: async () => { ordre.push("dessin"); const b = await logoSimple(); dessins.push(b); return b; },
      relire: async () => { ordre.push("relecture"); return ordre.length === 2 ? { ...bon, note: 5 } : bon; },
      detourer: async (png) => ({ ok: true, png }),
    }, { nom: "Aplomb", metier: "un plombier", esquisse: await logoSimple() });
    expect(ordre).toEqual(["dessin", "relecture", "dessin", "relecture"]);
    expect(f.ok && f.logo).toBe(dessins[1]);
    // Sans logo relu et gardé, rien de ce qui le porte n'est dessiné ; avec lui, le haut du site le reçoit, seul logo joint.
    const sans = await planche({ slots: ["hero", "site", "object"], logoFini: false });
    expect(sans.timeline.filter((t) => t.kind === "draw").map((t) => t.slot)).toEqual(["hero"]);
    const avec = await planche({ slots: ["hero", "site"] });
    const order = avec.timeline.map((t) => `${t.kind}:${t.slot}`);
    expect(order.indexOf("look:hero")).toBeLessThan(order.indexOf("draw:site"));
    expect(avec.timeline.some((t) => t.slot === "logo")).toBe(false);
  });

  epreuve("planche-incomplete", async () => {
    const first = await planche({ slots: ["hero", "site"] });
    const before = first.r.route.board.images!.site!;
    expect(before).toBeTruthy();
    const again = await planche({ slots: ["site"], x: first.r.route, verdict: (s) => (s === "site" ? { ok: false, why: "écran à moitié vide" } : { ok: true, score: 9 }) });
    expect(again.r.siteGarde).toBe(true);
    expect(again.r.route.board.images!.site).toEqual(before);
  });

  epreuve("image-pas-au-niveau", async () => {
    const { timeline } = await planche({ slots: ["hero"], verdict: (_s, n) => (n === 1 ? { ok: true, score: 7, why: "lumière plate" } : { ok: true, score: 9 }) });
    expect(timeline.filter((t) => t.slot === "hero").map((t) => t.kind)).toEqual(["draw", "look", "draw", "look"]);
    expect(I.NOTE_MIN).toBe(8);
  });

  /** Le rejeu de planche-a-trou-jamais-montree, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuPlancheATrou = async (o: AuClient = {}) => {
    // La planche n'a pas encore son logo (il vient de la méthode des graphistes) : le haut du site n'est pas dessiné, et il
    // manque à la planche avec le logo.
    const { r, timeline } = await planche({ slots: ["hero", "site"], logoFini: false });
    expect(timeline.some((t) => t.kind === "draw" && (t.slot === "logo" || t.slot === "site"))).toBe(false);
    expect(r.manque).toEqual(["logo", "site"]);
    expect(I.manqueDeLaPlanche(r.route)).toEqual(["logo", "site"]);
    // Elle n'est ni affichée, ni montrée à SINA, ni choisissable ; la planche complète de la série reste montrée.
    const J = await import("@/lib/syna-agent/journey");
    const complete = { ...route("B"), board: { ...route("B").board, images: { logo: { id: "l", w: 1, h: 1 }, hero: { id: "h", w: 1, h: 1 }, site: { id: "s", w: 1, h: 1 } } } };
    const j = { ...J.emptyJourney(), identities: { list: [r.route, complete], issues: [], comparison: "", at: 1, round: 1, incompletes: [{ key: r.route.key, manque: ["logo", "site"] }] } } as any;
    J.setStep(j, 0, "done"); J.setStep(j, 1, "review");
    expect(J.planchesMontrees(j).map((x: any) => x.key)).toEqual(["B"]);
    const { journeyImages } = await import("@/lib/syna-agent/attachments");
    expect((await journeyImages(j)).some((x) => (x.label ?? "").startsWith(`Identité ${r.route.key} `))).toBe(false);
    expect(J.journeyContext(j)).toMatch(new RegExp(String.raw`gardée de côté, NON montrée[\s\S]*il manque le logo, le haut du site[\s\S]*identity\.images[\s\S]*${o.auClient ? "sur son budget : la carte d'accord dit son coût probable" : "À ma charge : 0 % de ton budget"}`));
    // SINA dit ce qui bloque et propose la suite, à la charge du Studio : la carte d'accord le dit.
    const said = I.phrasePlancheGardee(r.route, ["logo", "site"], r.issues);
    expect(said).toMatch(o.auClient ? /je ne te montre pas cette planche, il lui manque le logo et le haut du site.*\. Je ne montre jamais une planche à trou : je peux refaire ce qui manque ; je te dis d'abord ce que ça prend sur ton budget IA du mois\./ : /je ne te montre pas cette planche, il lui manque le logo et le haut du site.*\. Je ne montre jamais une planche à trou : je peux refaire ce qui manque, à ma charge, rien n'est compté sur ton budget\./);
    expect(said).not.toMatch(/nom dessiné|nom écrit seul/);
    const T = await import("@/lib/syna-agent/tools/identity");
    expect(T.finirPlanchesGardees(j, [r.route.key], ["site"])).toBe(true);
    expect(T.finirPlanchesGardees(j, [r.route.key, "B"], ["site"])).toBe(false); // une planche montrée, c'est un goût du client
    // Son logo se finit par la méthode des graphistes, à la charge du Studio (la carte le dit).
    const LT = await import("@/lib/syna-agent/tools/logo");
    expect(LT.logoAFinir(j, r.route.key)).toBe(true);
    expect(LT.logoAFinir(j, "B")).toBe(false);
    expect(LT.travailDesPistes(j, r.route.key)).toMatchObject({ neuve: true, nom: r.route.name, planche: r.route.key, [o.auClient ? "aFinir" : "studio"]: true });
    const { confirmationText } = await import("@/lib/syna-agent/loop");
    const user = await account();
    expect(await confirmationText({ name: "identity.images", description: "x" } as any, {}, {} as any, user.id, null, { label: "finir ta planche", maxMicro: 50_000, studio: true })).toMatch(o.auClient ? /^(?![\s\S]*À ma charge)[\s\S]*Coût probable : / : /À ma charge : 0 % de ton budget, rien n'est compté pour toi\./);
  };
  epreuve("planche-a-trou-jamais-montree", () => rejeuPlancheATrou());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("planche-a-trou-jamais-montree-v2", () => rejeuPlancheATrou({ auClient: true }));

  epreuve("image-sous-8-jamais-gardee", async () => {
    // Le haut du site de « Pénombre » : note 5, ok = faux, défaut « texte », tous les textes attendus présents.
    const nadia = (_s: string, n: number) => (n === 1 ? { ok: false, score: 5, defect: "texte", why: "un bandeau de mois non demandé (JAN à DÉC, avec « JUI » en double) ; le pot de bougie de la photo est coupé par le bord droit" } : { ok: true, score: 9, why: "titre net, produit entier" });
    const site = await planche({ slots: ["site"], verdict: (s, n) => (s === "site" ? nadia(s, n) : { ok: true, score: 9 }) });
    // Aucune seconde lecture ne la repêche : elle est refaite, et seule la nouvelle (9/10) est gardée.
    expect(site.timeline.filter((t) => t.slot === "site").map((t) => t.kind)).toEqual(["draw", "look", "draw", "look"]);
    expect(site.timeline.some((t) => t.id.startsWith("imagereread"))).toBe(false);
    // Sans ok du tout : la note décide seule, jamais en dessous de 8.
    const sansOk = await planche({ slots: ["hero"], verdict: (_s, n) => (n === 1 ? { score: 6 } : { score: 9 }) });
    expect(sansOk.timeline.filter((t) => t.slot === "hero").map((t) => t.kind)).toEqual(["draw", "look", "draw", "look"]);
    expect(sansOk.r.route.board.images?.hero).toBeTruthy();
    // Ce que SINA en dira : la note et les mots du relecteur, rien d'autre.
    const J = await import("@/lib/syna-agent/journey");
    const v = J.verdictDuRelecteur(site.r.route.board.images!.site!.id);
    expect(v).toEqual({ score: 9, words: "titre net, produit entier" });
    expect(J.phraseDuVerdict(v)).toBe("note 9 sur 10 : « titre net, produit entier »");
    // La planche montrée a ses trois images (une planche à trou n'est jamais montrée, lue sur son contenu) : le logo et la
    // grande scène de l'essai, le haut du site relu ci-dessus.
    const montree = { ...site.r.route, board: { ...site.r.route.board, images: { logo: { id: "logo-essai", w: 1, h: 1 }, hero: { id: "scene-essai", w: 1, h: 1 }, ...site.r.route.board.images } } };
    const j = { ...J.emptyJourney(), identities: { list: [montree], issues: [], comparison: "", at: 1, round: 1 } } as any;
    J.setStep(j, 0, "done"); J.setStep(j, 1, "review");
    expect(J.journeyContext(j)).toMatch(/Relecture des images, à reprendre telle quelle[\s\S]*jamais « soigné »[\s\S]*le haut du site : note 9 sur 10 : « titre net, produit entier »/);
    const { SYNA_SYSTEM } = await import("@/lib/syna-agent/prompt");
    expect(SYNA_SYSTEM).toContain("tu en parles avec le verdict de sa relecture (sa note et ses mots, donnés avec elle), jamais avec un éloge qu'elle n'a pas dit");
  });

  epreuve("vrai-produit-du-client-joint", async () => {
    const { timeline } = await planche({ slots: ["hero", "site"], photos: 3 });
    for (const slot of ["hero", "site"]) {
      const dessin = timeline.find((t) => t.kind === "draw" && t.slot === slot)!, relu = timeline.find((t) => t.kind === "look" && t.slot === slot)!;
      expect(dessin.product, slot).toBe(true);
      expect(dessin.prompt).toContain(I.PRODUIT_FIDELE);
      expect(relu.labels).toContain("produit");
      expect(relu.prompt).toContain(I.PRODUIT_A_COMPARER);
    }
    // Le logo ne se dessine pas avec les images de la planche (méthode des graphistes) : il ne reçoit jamais ces photos.
    expect(timeline.some((t) => t.kind === "draw" && t.slot === "logo")).toBe(false);
    // Les photos sont jointes en une seule image « product », annoncée « à reproduire fidèlement ».
    const { imageReferencePrompt } = await import("@/lib/ai/media-providers");
    expect(imageReferencePrompt("x", ["scene", "product", "logo"])).toContain("image 2: product (essential, reproduce faithfully)");
    // Sans photo de produit (une prestation), rien n'est joint.
    const sans = await planche({ slots: ["hero"] });
    expect(sans.timeline.find((t) => t.kind === "draw")!.product).toBe(false);
  });

  epreuve("bougie-cire-et-meche", async () => {
    const { r, timeline } = await planche({ slots: ["hero"], photos: 3, verdict: (_s, n) => (n === 1 ? { ok: false, score: 5, why: "ressemble à un pot de confiture (matière rouge granuleuse, aucune mèche)" } : n === 2 ? { ok: false, score: 6, why: "L'étiquette du bocal est vierge : un grand cadre vide" } : { ok: true, score: 9 }) });
    const dessins = timeline.filter((t) => t.kind === "draw" && t.slot === "hero");
    expect(dessins).toHaveLength(3);
    expect(dessins[1].prompt).toContain("ressemble à un pot de confiture (matière rouge granuleuse, aucune mèche)");
    expect(dessins[2].prompt).toMatch(/aucune mèche[\s\S]*étiquette du bocal est vierge/);
    expect(dessins.every((d) => d.product)).toBe(true);
    // Le relecteur compare au vrai produit : une partie qui le définit absente, une étiquette vierge, un autre contenant.
    expect(I.PRODUIT_A_COMPARER).toMatch(/une partie qui le définit absente, une étiquette vierge ou un contenant différent de sa photo sont un défaut/);
    expect(r.route.board.images?.hero).toBeTruthy();
  });

  epreuve("personne-sans-accord-ecrit", async () => {
    const P = await import("@/lib/syna-agent/brand-prompts");
    const { timeline } = await planche({ slots: ["hero"] });
    expect(timeline.find((t) => t.kind === "draw")!.prompt).toMatch(/Aucune personne, aucun visage, aucune main\./);
    expect(P.imageReviewSystem()).toMatch(/- une personne, un visage ou une main apparaît ;/);
    expect(fs.readFileSync("src/lib/syna-agent/tools/gallery.ts", "utf8")).toContain("if (a.people && !peopleAllowed(p.id) && !(a.accordEcrit && ditParLeClient(ctx.conversationId, a.accordEcrit)))");
  });

  epreuve("le-mot-maquette", async () => {
    // Le haut du site refusé à chaque reprise : ce qui est dit au client.
    const { r } = await planche({ slots: ["site"], verdict: (s) => (s === "site" ? { ok: false, why: "écran à moitié vide" } : { ok: true, score: 9 }) });
    const dit = r.issues.join(" ");
    expect(dit).toMatch(/le haut de ton site/);
    expect(dit).not.toMatch(/maquette/i);
  });

  epreuve("logo-sur-fond-sombre", async () => {
    const x = { ...route("A"), ground: "sombre", palette: { ...route("A").palette, dark: "#101418" } };
    const clair = await I.logoForGround(await logoSimple(), x as never);
    const { data, info } = await sharp(clair!).raw().toBuffer({ resolveWithObject: true });
    // Le centre d'une lettre du nom (foncée sur le logo d'origine) est clair sur le fond sombre.
    const px = (xx: number, yy: number) => { const i = (yy * info.width + xx) * info.channels; return (data[i] + data[i + 1] + data[i + 2]) / 3; };
    const sx = Math.round((120 / 640) * info.width), sy = Math.round((235 / 480) * info.height);
    expect(px(sx, sy)).toBeGreaterThan(200);
  });

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « serie-logo-completement-different ».
  epreuve("logo-demande-nue", () => {});

  epreuve("logo-clair-creux-des-lettres", async () => {
    const { createCanvas } = await import("@napi-rs/canvas");
    const { font } = await import("@/lib/media/fonts");
    // « Halo » et « oe » en lettres fermées, bleu foncé sur fond blanc (comme un logo rendu par le dessinateur).
    const c = createCanvas(900, 320), g = c.getContext("2d");
    g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, 900, 320);
    g.fillStyle = "#1E2A44"; g.font = font("Inter", 700, 200); g.textBaseline = "alphabetic"; g.fillText("Halo oe", 40, 240);
    const png = c.toBuffer("image/png");
    // Le centre de chaque creux, mesuré sur l'image d'origine : un point blanc entouré d'encre de tous côtés.
    const src = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const blancAt = (xx: number, yy: number) => src.data[(yy * src.info.width + xx) * src.info.channels] > 240;
    const enferme = (xx: number, yy: number) => {
      // Au cœur du creux : blanc tout autour, à 4 points près (loin du trait de la lettre).
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!blancAt(xx + dx, yy + dy)) return false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let k = 1; while (xx + dx * k >= 0 && xx + dx * k < src.info.width && yy + dy * k >= 0 && yy + dy * k < src.info.height && blancAt(xx + dx * k, yy + dy * k)) k++; if (xx + dx * k < 0 || xx + dx * k >= src.info.width || yy + dy * k < 0 || yy + dy * k >= src.info.height || k > 120) return false; }
      return true;
    };
    const creux: [number, number][] = [];
    for (let yy = 150; yy < 230; yy += 4) for (let xx = 40; xx < 860; xx += 4) if (enferme(xx, yy)) creux.push([xx, yy]);
    expect(creux.length).toBeGreaterThan(10);
    // La version claire posée sur le foncé de la marque : chaque creux prend le fond sombre, jamais du blanc.
    const x = { ...route("A"), ground: "sombre", palette: { ...route("A").palette, dark: "#101418" } };
    const clair = (await I.logoForGround(png, x as never))!;
    const out = await sharp(clair).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // Les deux images ne font pas la même taille (fond retiré, marges) : on retrouve les creux dans la version claire
    // par la position relative des lettres (le dessin rogné puis entouré d'une marge égale).
    const det = await import("@/lib/media/detourage-logo");
    const d = await det.detourerLeLogo(png);
    expect(d.ok).toBe(true);
    const meta = await sharp(png).trim({ threshold: 5 }).toBuffer({ resolveWithObject: true });
    const ox = -(meta.info.trimOffsetLeft ?? 0), oy = -(meta.info.trimOffsetTop ?? 0);
    const pad = Math.round((out.info.width - meta.info.width) / 2);
    let blancs = 0;
    for (const [xx, yy] of creux) {
      const X = xx - ox + pad, Y = yy - oy + pad, i = (Y * out.info.width + X) * out.info.channels;
      const lum = (out.data[i] + out.data[i + 1] + out.data[i + 2]) / 3;
      if (lum > 200) blancs++;
    }
    expect(blancs).toBe(0);
    // Le dessin, lui, est passé en clair.
    expect(fs.readFileSync("src/lib/syna-agent/brand-images.ts", "utf8")).toContain("return onDarkVersion(d?.ok ? d.png : png, null, light);");
  });

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « serie-logo-completement-different ».
  epreuve("trait-pres-du-nom-un-par-serie-au-relecteur", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « relecteur-du-logo-qualite-seule ».
  epreuve("refus-et-consigne-apres-la-demande-nue", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « demande-du-logo-couleurs-typo-fond ».
  epreuve("serie-logo-completement-different", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-refait-une-fois-avec-ses-raisons ».
  epreuve("trois-fois-le-meme-dessin", () => {});
});

describe("les épreuves du site et des marques (contrôles du Studio)", async () => {
  epreuve("bouton-coupe-sur-telephone", () => {
    const css = fs.readFileSync("public/sections/tenue.css", "utf8");
    expect(css).toMatch(/\.ctw\[data-tn-bouton="ombre"\] \.tn \.tn-bt\{position:relative;z-index:1\}/);
    expect(css).toMatch(/\.ctw\[data-tn-bouton="ombre"\] \.tn>\.tn-bt:last-child[^{]*\{margin-bottom:8px\}/);
  });

  epreuve("photo-en-arche", async () => {
    const { sansArche } = await import("@/lib/syna-agent/custom-theme/tenue");
    expect(sansArche("niche")).toBe("droit");
  });

  epreuve("fond-blanc-permis", async () => {
    const VM = await import("@/lib/syna-agent/variete-marques");
    const x = { ...route("A"), palette: { ...route("A").palette, light: "#FFFFFF" } };
    // Toutes les marques récentes ont un fond blanc : un fond blanc n'est jamais refusé ni remplacé.
    expect(VM.fondDeRemplacement(x as never, ["#FFFFFF", "#FFFFFF", "#FFFFFF"])).toBeNull();
  });

  epreuve("sites-trop-semblables", async () => {
    const VS = await import("@/lib/syna-agent/custom-theme/variete-sites");
    const mine = { pages: { home: ["ouverture:a", "galerie:a", "temoins:a", "etapes:a", "contact:a"] }, utiles: ["home"] };
    const autre = { pages: { home: ["ouverture:b", "galerie:b", "temoins:b", "etapes:b", "contact:b"] }, utiles: ["home"] };
    expect(VS.varieteSitesGaps(mine, [autre]).join(" ")).toMatch(/accueil : 4 pièces en commun/);
    expect(VS.ACCUEIL_COMMUNES_MAX).toBe(2);
  });
});

describe("les épreuves du socle (fiche et verrous)", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const J = await import("@/lib/syna-agent/journey");
  const F = await import("@/lib/syna-agent/fiche");
  const V = await import("@/lib/syna-agent/verrous");
  // Le symbole tiré du logo est un dessin de logo : son devis prend le tarif du modèle imposé des logos (23 novembre 2026).
  await (await import("./tarif-logo-fixture")).tarifDuModeleDesLogos();

  /** Le rejeu de marque-finie-jamais-sans-logo, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuMarqueFinieSansLogo = async (o: AuClient = {}) => {
    const T = await import("@/lib/syna-agent/tools/identity");
    const { threadView, confirmationText } = await import("@/lib/syna-agent/loop");
    const { getTool } = await import("@/lib/syna-agent/registry");
    const user = await account(), projectId = project(user, "services") as string, cid = threadFor(user, projectId);
    // La marque finie, choisie, dont le logo est resté refusé après ses reprises.
    J.updateJourney(cid, (j) => {
      const a = { ...route("A"), board: { ...route("A").board, images: { hero: { id: "hero1", w: 1, h: 1 } } } };
      j.identities = { list: [a as never], issues: [], comparison: "", at: 1, round: 1 };
      for (const n of [0, 1]) J.setStep(j, n, "done");
      j.identityChoice = { key: "A", mix: {}, at: 1 };
      j.brandFinish = { prepaidMicro: 0, images: { hero: { id: "hero1", w: 1, h: 1 } }, at: 2, issues: ["Ta marque n'est pas encore finie : son logo n'a pas passé ma relecture, même après mes reprises."], logoFrom: null, manque: ["logo"] };
    });
    const j = J.journeyOf(cid);
    // Elle n'est pas montrée comme finie ; SINA ne la présente pas et propose de refaire le logo à sa charge.
    expect(threadView(user, cid).journey.identities!.final).toMatchObject({ finished: false });
    expect(J.journeyContext(j)).toMatch(o.auClient ? /La marque — elle N'EST PAS finie[\s\S]*logo\.pistes \(planche = son identité\)[\s\S]*brand\.finish refait ce qui le porte[\s\S]*sur son budget : la carte d'accord dit son coût probable/ : /La marque — elle N'EST PAS finie[\s\S]*logo\.pistes \(planche = son identité\)[\s\S]*brand\.finish refait ce qui le porte[\s\S]*« À ma charge : 0 % de ton budget »/);
    expect(J.journeyContext(j)).not.toMatch(/sa marque complète est affichée/);
    // La carte d'accord : à la charge du Studio, jamais comptée au client. Le logo se fait par la méthode des graphistes.
    const ctx: any = { user, conversationId: cid, runId: "epreuve-logo", projectId, attachment: () => null };
    await expect(Promise.resolve().then(() => getTool("brand.finish")!.estimate!(ctx, {} as never))).rejects.toThrow(o.auClient ? /méthode des graphistes, avec une carte \(logo\.pistes/ : /méthode des graphistes, à ta charge \(logo\.pistes/);
    const est = await getTool("logo.pistes")!.estimate!(ctx, { planche: "A" } as never);
    expect(o.auClient ? { studio: est.studio, label: est.label } : est).toMatchObject(o.auClient ? { studio: undefined, label: "finir ta planche : les pistes de son logo" } : { studio: true });
    expect(await confirmationText(getTool("logo.pistes")!, { planche: "A" }, ctx, user.id, projectId, est)).toMatch(o.auClient ? /^(?![\s\S]*À ma charge)[\s\S]*Coût probable : / : /À ma charge : 0 % de ton budget/);
    // Le logo posé, ce qui le porte est refait à la charge du Studio.
    J.updateJourney(cid, (x) => { if (x.brandFinish) { delete x.brandFinish.manque; x.brandFinish.studio = true; } });
    { const fin = await getTool("brand.finish")!.estimate!(ctx, {} as never); expect(o.auClient ? { studio: fin.studio, label: fin.label } : fin).toMatchObject(o.auClient ? { studio: undefined, label: "finir ta marque : ce qui porte ton logo, refait avec lui" } : { studio: true }); }
    expect((await getTool("brand.finish")!.estimate!(ctx, { redo: ["hero"] } as never)).studio).toBeFalsy(); // un autre changement reste un goût du client
    void T;
    // Plus aucun nom dessiné en secours dans la marque finie, et la reprise part à la charge du Studio.
    const fin = fs.readFileSync("src/lib/syna-agent/brand-finish.ts", "utf8");
    expect(fin).not.toContain("savePlancheLogo(");
    expect(fin).toContain("if (!manqueLogo && loadProject(o.projectId).brand?.logo.assetId) {");
    expect(fs.readFileSync("src/lib/syna-agent/brand-chain.ts", "utf8")).toContain("return a.studio && j.brandFinish?.studio ? aLaChargeDuStudio(finir) : finir();");
  };
  epreuve("marque-finie-jamais-sans-logo", () => rejeuMarqueFinieSansLogo());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("marque-finie-jamais-sans-logo-v2", () => rejeuMarqueFinieSansLogo({ auClient: true }));

  epreuve("etape-validee-qui-bouge", async () => {
    const user = await account(), projectId = project(user, "services") as string, cid = threadFor(user, projectId);
    J.updateJourney(cid, (j) => { for (const n of [0, 1, 2, 3]) J.setStep(j, n, "done"); j.identityChoice = { key: "A", mix: {}, at: 1 }; });
    V.apresValidation(cid, "brand.kit_validate", { ok: true, summary: "ok" });
    for (const t of ["brand.finish", "identity.images", "identity.propose"]) expect(V.refusVerrou(cid, t), t).toMatchObject({ ok: false });
  });

  epreuve("creation-coupee-reprise-sans-repayer", async () => {
    const { run, id, now } = await import("@/lib/db");
    const T = await import("@/lib/syna-agent/tools/identity");
    const { SINA_BRAND_JOB } = await import("@/lib/syna-agent/brand-chain");
    const user = await account(), projectId = project(user, "services") as string, job = id(), t = now();
    // Arrêtée en route après l'étude et 2 images payées (0,40 € gardés).
    run("INSERT INTO jobs (id, user_id, project_id, type, payload, status, checkpoint, run_at, created_at, updated_at, finished_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", job, user.id, projectId, SINA_BRAND_JOB, JSON.stringify({ projectId, capMicro: 2_000_000, finish: true }), "cancelled", JSON.stringify({ "brand:study": {}, "brand:image:1:A:logo": {}, "brand:image:1:A:object": {} }), t, t, t, t);
    run("INSERT INTO ai_reservations (id, user_id, amount, status, job_id, project_id, actual, created_at, result) VALUES (?,?,?,?,?,?,?,?,?)", id(), user.id, 300_000, "settled", job, projectId, 200_000, t, "{}");
    run("INSERT INTO ai_reservations (id, user_id, amount, status, job_id, project_id, actual, created_at, result) VALUES (?,?,?,?,?,?,?,?,?)", id(), user.id, 300_000, "settled", job, projectId, 200_000, t, "{}");
    const c = T.marqueCoupee(projectId)!;
    expect(c.id).toBe(job);
    expect(T.marqueOuArretee(c.etapes)).toBe("déjà fait et gardé : l'étude de ton marché, 2 images");
    // La carte ne montre que ce qui reste : le plafond moins ce qui est payé et repris.
    expect(T.relanceMarqueQuote(c).maxMicro).toBe(1_600_000);
  });

  epreuve("questions-groupees-reponse-incomplete", async () => {
    const { addMessage } = await import("@/lib/syna-agent/store");
    const { getTool } = await import("@/lib/syna-agent/registry");
    const PR = await import("@/lib/syna-agent/custom-theme/preuves");
    const { clientNotes } = await import("@/lib/syna-agent/custom-theme/site-facts");
    const user = await account(), projectId = project(user, "services") as string, cid = threadFor(user, projectId);
    // SINA pose ensemble ses questions simples sur les preuves ; le client ne répond qu'à deux d'entre elles.
    addMessage(cid, "assistant", { message: "1) Tes avis déjà reçus ? 2) Ton assurance ? 3) Depuis quand tu exerces ? 4) Tes réalisations ?" }, null);
    addMessage(cid, "user", { text: "J'ai 23 avis Google à 4,8. Je suis assuré en décennale." }, null);
    const note = getTool("start.note")!, ctx: any = { user, conversationId: cid, runId: "epreuve", projectId, attachment: () => null };
    const r = await note.run(ctx, note.args.parse({ notes: [{ sujet: "avis", value: "23 avis Google à 4,8", portee: "site" }, { sujet: "assurance", value: "assuré en décennale", portee: "site" }] }));
    expect(r.ok).toBe(true);
    // Chaque réponse donnée est notée dans sa fiche, relue en entier par SINA.
    const fiche = F.ficheDuFil(cid, projectId);
    expect(fiche).toContain("- avis : « 23 avis Google à 4,8 »");
    expect(fiche).toContain("- assurance : « assuré en décennale »");
    // Seul ce qui manque reste à demander : ni les avis ni l'assurance ne reviennent.
    const p = PR.preuvesDe(clientNotes(projectId));
    expect(p.a.map((x) => x.id)).toEqual(expect.arrayContaining(["avis", "qualifications"]));
    expect(p.manque.map((x) => x.id)).not.toEqual(expect.arrayContaining(["avis"]));
    expect(p.manque.map((x) => x.id)).not.toContain("qualifications");
    expect(p.manque.map((x) => x.id)).toContain("anciennete");
    // Une réponse que le client n'a pas donnée n'est jamais notée à sa place.
    const faux = await note.run(ctx, note.args.parse({ notes: [{ sujet: "ancienneté", value: "depuis 2009", portee: "site" }] }));
    expect(faux.ok).toBe(false);
  });

  epreuve("fiche-relue-en-entier", async () => {
    const user = await account(), projectId = project(user, "services") as string, cid = threadFor(user, projectId);
    J.updateJourney(cid, (j) => { J.setStep(j, 0, "done"); });
    F.addNotes(cid, [{ sujet: "le style plombier", value: "surtout pas de goutte d'eau", genre: "refuse", portee: "logo" }]);
    const ctx = J.journeyContext(J.journeyOf(cid), { fiche: F.ficheDuFil(cid, projectId) });
    expect(ctx).toContain("## Ce qu'il refuse\n- le style plombier : « surtout pas de goutte d'eau » (pour le logo,");
  });
  epreuve("faire-connaissance-une-question-a-la-fois", async () => {
    const { submitMessage, runAgent } = await import("@/lib/syna-agent/loop");
    const { runWithLang } = await import("@/lib/i18n-server");
    const { defautsDuMessage } = await import("@/lib/syna-agent/controle-message");
    const regle = { etape: 0, payant: () => false, lance: false };
    // Quatre coordonnées d'un coup, puis deux questions : refusés ; une seule question : permise.
    expect(defautsDuMessage({ message: "Super !", question: { text: "Donne-moi ton nom, ton adresse, ton e-mail et ton téléphone." }, actions: [] }, regle)).toHaveLength(1);
    expect(defautsDuMessage({ message: "Tu vends en ligne ?", question: { text: "Et tu livres où ?" }, actions: [] }, regle)).toHaveLength(1);
    expect(defautsDuMessage({ message: "Des bougies, j'adore.", question: { text: "Pour qui les fais-tu ?" }, actions: [] }, regle)).toEqual([]);
    // Dans la vraie boucle : le message groupé ne part pas, SINA le réécrit avec la remarque.
    const user = await account(), cid = threadFor(user, null);
    const r = submitMessage(user, cid, { requestId: `epreuve-${Math.random()}`, text: "Je fais des bijoux." });
    const notes: string[] = [];
    await runWithLang({ ui: "fr", content: "fr" }, () => runAgent(r.id, r.job_id!, { reason: async (c) => {
      notes.push(String(c.context ?? ""));
      return notes.length === 1
        ? { message: "Top !", actions: [], question: { text: "Quel est ton nom, ton adresse e-mail et ton téléphone ?" }, done: false }
        : { message: "Top !", actions: [], question: { text: "Comment s'appelle ta marque ?" }, done: false };
    } }));
    expect(notes).toHaveLength(2);
    expect(notes[1]).toContain("c'est une question à la fois");
    const { all } = await import("@/lib/db");
    const sent = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='assistant'", cid).map((m) => JSON.parse(m.content_json));
    expect(sent.at(-1).question.text).toBe("Comment s'appelle ta marque ?");
  });

  epreuve("c-est-parti-avant-la-carte", async () => {
    const { defautsDuMessage } = await import("@/lib/syna-agent/controle-message");
    const payant = (t: string) => t === "identity.propose";
    expect(defautsDuMessage({ message: "C'est parti, je crée tes identités !", actions: [{ tool: "identity.propose" }] }, { etape: 1, payant, lance: false })).toHaveLength(1);
    // Rien de lancé pendant la demande : pas de départ annoncé non plus.
    expect(defautsDuMessage({ message: "C'est parti !", actions: [] }, { etape: 1, payant, lance: false })).toHaveLength(1);
    // Après l'accord, la création lancée : l'annonce est juste.
    expect(defautsDuMessage({ message: "C'est parti, tes identités sont en cours.", actions: [] }, { etape: 1, payant, lance: true })).toEqual([]);
    expect(defautsDuMessage({ message: "Je te propose trois identités ; la carte te montre le prix.", actions: [{ tool: "identity.propose" }] }, { etape: 1, payant, lance: false })).toEqual([]);
  });

  epreuve("carte-qui-vouvoie", async () => {
    const { confirmationText } = await import("@/lib/syna-agent/loop");
    const { tutoie } = await import("@/lib/ai/budget-pct");
    const user = await account(), projectId = project(user) as string;
    const t: any = { name: "essai.payant", description: "Essai.", estimate: () => ({ maxMicro: 2_000_000, label: "x" }) };
    const txt = await confirmationText(t, {}, {} as never, user.id, projectId, { label: "tes trois identités", probableMicro: 1_000_000, maxMicro: 2_000_000 });
    expect(txt).not.toMatch(/\b(votre|vous|vos)\b/i);
    expect(txt).toMatch(/de ton budget IA/);
    expect(tutoie("≈ 3 % de votre budget IA")).toBe("≈ 3 % de ton budget IA");
  });

  epreuve("acheteuses-inconnues-sina-propose", async () => {
    const cid = threadFor(await account(), null);
    J.updateJourney(cid, (j) => { j.start.business = { value: "products", at: Date.now() } as never; j.start.offer = { value: "Des bijoux en argent faits main.", at: Date.now() } as never; });
    const ctx = J.journeyContext(J.journeyOf(cid));
    expect(ctx).toContain("S'il ne sait pas, ne lui renvoie pas la question : propose-lui toi-même deux ou trois types d'acheteurs probables pour son offre");
  });
  epreuve("mots-corriges-relus-par-sina", async () => {
    const { submitMessage, runAgent } = await import("@/lib/syna-agent/loop");
    const { runWithLang } = await import("@/lib/i18n-server");
    const { addWordingRule } = await import("@/lib/client-wording");
    const user = await account(), projectId = project(user) as string, cid = threadFor(user, projectId);
    addWordingRule(projectId, { avoid: "boutique", use: "atelier" });
    expect(J.currentStep(J.journeyOf(cid))).toBe(0);
    const r = submitMessage(user, cid, { requestId: `epreuve-${Math.random()}`, text: "Bonjour." });
    let ctx = "";
    await runWithLang({ ui: "fr", content: "fr" }, () => runAgent(r.id, r.job_id!, { reason: async (c) => { ctx = String(c.context ?? ""); return { message: "Bonjour !", actions: [], done: true }; } }));
    expect(ctx).toContain("## Ses mots (corrigés une fois, valables pour toujours)\n- « atelier », jamais « boutique »");
  });
  epreuve("fil-ecrit-une-seule-fois", async () => {
    const { submitMessage, runAgent } = await import("@/lib/syna-agent/loop");
    const { runWithLang } = await import("@/lib/i18n-server");
    const user = await account(), cid = threadFor(user, null);
    const fils: string[][] = [], apart: string[] = [];
    const reason = async (c: any) => {
      fils.push(c.history ?? []); apart.push(String(c.context ?? ""));
      // Premier pas de chaque demande : un outil dont le résultat est long ; second pas : la réponse.
      return fils.length % 2 === 1 ? { message: "", actions: [{ tool: "start.state", args: {} }], done: false } : { message: "Merci, je note.", actions: [], done: true };
    };
    for (const text of ["Je fais des bougies.", "Je les vends en ligne.", "Et sur les marchés."]) {
      const r = submitMessage(user, cid, { requestId: `epreuve-${Math.random()}`, text });
      await runWithLang({ ui: "fr", content: "fr" }, () => runAgent(r.id, r.job_id!, { reason }));
    }
    expect(fils.length).toBe(6);
    // Chaque envoi commence par TOUT ce que le précédent avait envoyé, au caractère près.
    for (let i = 1; i < fils.length; i++) expect(fils[i].slice(0, fils[i - 1].length)).toEqual(fils[i - 1]);
    // Un résultat d'outil y est court dès son entrée (jamais plus de 300 caractères de données).
    for (const b of fils.at(-1)!.filter((x) => x.includes("[résultat "))) expect((/données : (.*)$/m.exec(b)?.[1] ?? "").length).toBeLessThanOrEqual(300);
  });
  /** Le rejeu de erreur-de-sina-jamais-comptee, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuErreurDeSina = async (o: AuClient = {}) => {
    const billing = await import("@/lib/billing");
    const { one, run } = await import("@/lib/db");
    const user = await account();
    billing.getSubscription(user.id);
    run("UPDATE subscriptions SET status='active', plan='vendre', billing='month' WHERE user_id=?", user.id);
    billing.alignPeriod(user.id, Date.now());
    billing.syncAllowance(user.id);
    run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0 WHERE user_id = ?", user.id);
    const avant = one<{ monthly_used: number }>("SELECT monthly_used FROM wallets WHERE user_id=?", user.id)!.monthly_used;
    const rid = billing.aLaChargeDuStudio(() => billing.reserve(user.id, 30_000, { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" }));
    billing.settle(rid, 25_000, "epreuve", "image refaite");
    expect(one<{ monthly_used: number }>("SELECT monthly_used FROM wallets WHERE user_id=?", user.id)!.monthly_used).toBe(avant);
    expect(one<{ amount: number }>("SELECT amount FROM ledger WHERE user_id=? AND type='studio'", user.id)!.amount).toBe(-25_000);
    const fs = await import("node:fs");
    // Une panne technique (ci-dessus, une réservation de reprise) reste à la charge du Studio ; une réponse réécrite et une
    // image refaite sont, depuis le 30 novembre 2026, comptées au client comme le premier essai.
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toMatch(o.auClient ? /out = await selonLePas\(\(\) => reason\(user, run0, jobId, step, deps, noteDeControle/ : /aLaChargeDuStudio\(\(\) => reason\(user, run0, jobId, step, deps, noteDeControle/);
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toMatch(o.auClient ? /out: await reason\(user, r, jobId, step, deps, reviewNote/ : /aLaChargeDuStudio\(\(\) => reason\(user, r, jobId, step, deps, reviewNote/);
    expect(fs.readFileSync("src/lib/syna-agent/brand-images.ts", "utf8")).toContain(o.auClient ? 'const make = async (slot: ImageSlot, refs: Refs, prompt: string, retry = ""): Promise<void> => fabrique(slot, refs, prompt, retry);' : "retry ? aLaChargeDuStudio(");
  };
  epreuve("erreur-de-sina-jamais-comptee", () => rejeuErreurDeSina());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("erreur-de-sina-jamais-comptee-v2", () => rejeuErreurDeSina({ auClient: true }));
  /** Le rejeu de reprise-du-studio-jamais-bloquee-par-la-carte, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuRepriseDuStudio = async (o: AuClient = {}) => {
    const billing = await import("@/lib/billing");
    const { one, run } = await import("@/lib/db");
    const { withTrace, CostCapReached, depensesDeLaTache } = await import("@/lib/ai/trace");
    const { borneDuStudioDe } = await import("@/lib/ai/borne-du-studio");
    const user = await account();
    billing.getSubscription(user.id);
    run("UPDATE subscriptions SET status='active', plan='vendre', billing='month' WHERE user_id=?", user.id);
    billing.alignPeriod(user.id, Date.now());
    billing.syncAllowance(user.id);
    // Depuis le 30 novembre 2026, la carte compte toutes les reprises de qualité : trois essais par logo.
    const carte = o.auClient ? 3 * 1_380_000 : 1_380_000, essai = 1_380_000 / 3, meta = { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" };
    const paye = (studio: boolean) => { const rid = studio ? billing.aLaChargeDuStudio(() => billing.reserve(user.id, essai, meta)) : billing.reserve(user.id, essai, meta); billing.settle(rid, essai, null, "logo"); };
    const jobId = `epreuve-${Math.random()}`, payload = { capMicro: carte };
    const avant = one<{ monthly_used: number }>("SELECT monthly_used FROM wallets WHERE user_id=?", user.id)!.monthly_used;
    await withTrace({ jobId, costCapMicro: carte, studioCapMicro: borneDuStudioDe(payload) }, async () => {
      // Trois logos, trois essais chacun : le premier compté au client, les deux reprises à la charge du Studio.
      // Depuis le 30 novembre 2026 : les trois essais de chaque logo sont comptés au client, sur sa carte qui les couvre.
      for (let i = 0; i < 3; i++) { paye(false); paye(!o.auClient); paye(!o.auClient); }
      expect(depensesDeLaTache(jobId)).toMatchObject(o.auClient ? { client: carte, studio: 0 } : { client: carte, studio: 2 * carte });
      // La carte est pleine : le client ne prend pas la borne du Studio.
      expect(() => paye(false)).toThrow(CostCapReached);
      // Budget du mois épuisé : une reprise du Studio n'y est pas soumise (la borne est pleine ici : elle s'arrête là).
      run("UPDATE wallets SET monthly_used = monthly_allowance WHERE user_id = ?", user.id);
      // Une panne technique, à la charge du Studio (30 novembre 2026 : sa borne n'a rien pris aux logos), passe sans le toucher.
      expect((() => { try { paye(true); return "passe"; } catch (e) { return e instanceof CostCapReached ? "refusée" : String(e); } })()).toBe(o.auClient ? "passe" : "refusée");
    });
    expect(one<{ monthly_used: number }>("SELECT monthly_used FROM wallets WHERE user_id=?", user.id)!.monthly_used - avant).toBeGreaterThanOrEqual(carte);
    await withTrace({ jobId: `${jobId}-2`, costCapMicro: carte, studioCapMicro: borneDuStudioDe(payload) }, async () => { paye(true); });
    // Les chaînes ne bloquent pas une reprise du Studio par le reste de la carte : la dépense comptée au client l'exclut.
    expect(fs.readFileSync("src/lib/syna-agent/budget.ts", "utf8")).toContain("return depensesDeLaTache(jobId).client;");
  };
  epreuve("reprise-du-studio-jamais-bloquee-par-la-carte", () => rejeuRepriseDuStudio());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("reprise-du-studio-jamais-bloquee-par-la-carte-v2", () => rejeuRepriseDuStudio({ auClient: true }));
  /** Le rejeu de charge-du-studio-jamais-au-budget-du-client, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuChargeDuStudio = async (o: AuClient = {}) => {
    const billing = await import("@/lib/billing");
    const { one, run } = await import("@/lib/db");
    const { withTrace, selonLaCharge, chargeDuStudio, depensesDeLaTache } = await import("@/lib/ai/trace");
    const { borneDuStudioDe } = await import("@/lib/ai/borne-du-studio");
    const { confirmationText } = await import("@/lib/syna-agent/loop");
    const user = await account();
    billing.getSubscription(user.id);
    run("UPDATE subscriptions SET status='active', plan='vendre', billing='month' WHERE user_id=?", user.id);
    billing.alignPeriod(user.id, Date.now());
    billing.syncAllowance(user.id);
    // La carte de Nadia : finir ses planches (les logos de Sillage et de Halo), « À ma charge : 0 % de ton budget ».
    const est = { label: "finir tes planches : 1 image qui manque", maxMicro: 765_584, studio: true };
    expect(await confirmationText({ name: "identity.images", description: "x" } as any, {}, {} as any, user.id, null, est)).toMatch(o.auClient ? /^(?![\s\S]*À ma charge)[\s\S]*Coût probable : / : /À ma charge : 0 % de ton budget, rien n'est compté pour toi\./);
    const payload = { capMicro: est.maxMicro, studioCapMicro: 2_296_752, imagesOnly: true, images: true, redo: ["A", "B"], slots: ["logo"], studio: true };
    const engage = () => one<{ m: number; r: number; t: number; rt: number }>("SELECT monthly_used m, reserved r, topup_balance t, reserved_topup rt FROM wallets WHERE user_id=?", user.id)!;
    const jobId = `epreuve-nadia-${Math.random()}`;
    // Chaque appel tel que le moteur le fait : le texte (llm.ts) ne se dit « reprise » qu'à partir de la portée ; l'image
    // (media-providers.ts) et la recherche (web-search.ts) ne disent rien : c'est la portée de la tâche qui décide.
    const appels: { task: string; provider: string; model: string; micro: number; texte?: boolean }[] = [
      { task: "strategy", provider: "anthropic", model: "claude-opus-5-5", micro: 60_000, texte: true }, // l'idée en mots simples
      { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare", micro: 170_000 }, // logo de Sillage
      { task: "quality_control", provider: "anthropic", model: "claude-opus-5-5", micro: 45_000, texte: true }, // sa relecture
      { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare", micro: 170_000 }, // logo de Halo
      { task: "quality_control", provider: "anthropic", model: "claude-opus-5-5", micro: 45_000, texte: true }, // sa relecture
      { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare", micro: 170_000 }, // Halo refait (reprise)
      { task: "quality_control", provider: "anthropic", model: "claude-opus-5-5", micro: 45_000, texte: true },
      { task: "web_research", provider: "anthropic", model: "claude-opus-5-5", micro: 20_000 },
    ];
    const depart = engage();
    // Comme le worker : la tâche entière selon sa charge, dans la trace de la tâche (worker/index.ts).
    await withTrace({ jobId, studioCapMicro: borneDuStudioDe(payload) }, () => selonLaCharge(payload, async () => {
      for (const a of appels) {
        const rid = billing.reserve(user.id, Math.ceil(a.micro * 1.25), { task: a.task, provider: a.provider, model: a.model, ...(a.texte ? { studio: chargeDuStudio() } : {}) });
        expect(engage(), `${a.task} réservé`).toEqual(depart);
        billing.settle(rid, a.micro, null, a.task);
        expect(engage(), `${a.task} réglé`).toEqual(depart);
      }
      // Un résultat incertain se retient aussi sur le Studio, jamais sur le client.
      billing.settleUncertain(billing.reserve(user.id, 90_000, { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" }), "coupure");
      expect(engage()).toEqual(depart);
    }));
    expect(depensesDeLaTache(jobId).client).toBe(0);
    // Le worker exécute toute tâche selon sa charge ; la réponse de SINA qui présente le résultat l'est aussi.
    expect(fs.readFileSync("worker/index.ts", "utf8")).toContain("selonLaCharge(ctx.payload, () => handlers[job.type](ctx))");
    const loop = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8");
    expect(loop).toContain("let pasDuStudio = waited.length > 0 && waited.every((jid) => tacheDuStudio(");
    expect(loop).toContain("out = await selonLePas(() => reason(user, ce, jobId, step, deps));");
    // Une dépense déjà comptée au client se rend par le code, une seule fois.
    const fuite = `${jobId}-fuite`;
    run("INSERT INTO jobs (id, user_id, type, label, payload, status, run_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)", fuite, user.id, "syna.brand", "marque", JSON.stringify(payload), "done", Date.now(), Date.now(), Date.now());
    await withTrace({ jobId: fuite }, async () => { const rid = billing.reserve(user.id, 50_000, { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare", studio: false }); billing.settle(rid, 40_000, null, "logo"); });
    expect(engage().m - depart.m).toBe(40_000);
    const { rendreLaChargeDuStudio } = await import("@/lib/ai/rattrapage-charge-du-studio");
    rendreLaChargeDuStudio();
    expect(engage()).toEqual(depart);
    expect(rendreLaChargeDuStudio().lignes.filter((l) => l.tache === fuite)).toEqual([]);
    expect(engage()).toEqual(depart);
  };
  epreuve("charge-du-studio-jamais-au-budget-du-client", () => rejeuChargeDuStudio());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("charge-du-studio-jamais-au-budget-du-client-v2", () => rejeuChargeDuStudio({ auClient: true }));
  epreuve("images-de-sina-toujours-openai", async () => {
    const { setJsonSetting } = await import("@/lib/settings");
    const { routeDesImagesDeSina } = await import("@/lib/ai/media-routing");
    const { boardImageRoute } = await import("@/lib/syna-agent/brand-images");
    const { mockupImageRoute } = await import("@/lib/syna-agent/mockup-code/tools");
    setJsonSetting("syna.mockup.image_route", "alibaba:qwen-image-3.0-pro");
    try { for (const r of [routeDesImagesDeSina(), boardImageRoute(), mockupImageRoute()]) expect(r.provider).toBe("openai"); }
    finally { setJsonSetting("syna.mockup.image_route", "openai:gpt-image-2.6-flare"); }
    // Le moteur commun : toute image hors d'OpenAI est refusée ou remplacée par la route de SINA, sauf l'outil du client.
    const src = fs.readFileSync("src/lib/ai/media-providers.ts", "utf8");
    expect(src).toContain('if (!d || task !== "image_generation" || d.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER || outilChoisiParLeClient()) return d;');
    expect(src).toContain("if (mediaExclude.getStore()) return null;");
    // Atelier : seul le choix du client lui-même (« ensemble », « moi ») échappe à la règle.
    expect(fs.readFileSync("src/lib/image-v2/native-edit-approval.ts", "utf8")).toContain("const parLeClient=(r.mode??'moi')!=='sina'&&!!r.outil&&r.outil!==OUTIL_DE_SINA;");
  });
  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « logo-demande-nue ».
  epreuve("refus-du-client-toutes-tournures", () => {});
  epreuve("equipe-coupee-ne-fait-pas-tomber-la-marque", async () => {
    const C = await import("@/lib/syna-agent/brand-chain");
    const P = await import("@/lib/syna-agent/brand-prompts");
    const billing = await import("@/lib/billing");
    const { ReponseInexploitable } = await import("@/lib/ai/llm");
    // La demande tient dans sa limite : réflexion prévue (environ 14 000 jetons chez Nadia) et réponse ensemble.
    for (const id of ["team", "teamShort"] as const) expect(C.BRAND_CALLS[id].max).toBeGreaterThanOrEqual(C.BRAND_CALLS[id].reflexion + C.BRAND_CALLS[id].reponse);
    expect(P.teamSystem("produits")).not.toMatch(/Entre 40 et 70 noms/);
    // L'équipe « langue » du second tour coupée : refaite une fois, plus courte, à la charge du Studio.
    const vu: string[] = [];
    const ai = (coupees: string[]) => ({ ask: async (id: string, c: any) => {
      vu.push(`${id}${billing.chargeDuStudio() ? " (Studio)" : ""}`);
      if (coupees.includes(id)) throw new ReponseInexploitable("coupée", true);
      return c.schema.parse({ names: ["Un", "Deux", "Trois", "Quatre", "Cinq"].map((name) => ({ name })) });
    } });
    const ctx = { step: async (_k: string, fn: () => Promise<unknown>) => fn() };
    const path = P.teamPathsFor("produits", 4)[0], notes: string[] = [];
    const une = (coupees: string[]) => C.equipeDeNoms({ ctx: ctx as any, ai: ai(coupees) as any, kind: "produits", path, step: "brand:team:langue:1:2", id: "team-langue-2", prompt: "", ask: P.TEAM_ASK.second, notes });
    expect(await une(["team-langue-2"])).toHaveLength(5);
    expect(vu).toEqual(["team-langue-2", "team-langue-2-court (Studio)"]);
    // Coupée encore : la création continue sans elle (les autres équipes suffisent).
    expect(await une(["team-langue-2", "team-langue-2-court"])).toBeNull();
    expect(notes.join("")).toMatch(/la création continue avec les noms des autres équipes/);
    // Seule une panne de toutes les équipes arrête la création, avec une phrase claire.
    expect(fs.readFileSync("src/lib/syna-agent/brand-chain.ts", "utf8")).toContain("if (paths.length && !teams.length) throw new UserFacingError(L(\"Mes équipes de noms n'ont rendu aucune réponse lisible");
  });

  epreuve("titre-du-projet-coupe", async () => {
    const { provisionalName, TITRE_MAX } = await import("@/lib/syna-agent/tools/start");
    expect(provisionalName("Je fais des bougies parfumées que je coule à la main chez moi, près de Lyon")).toBe("Bougies parfumées");
    for (const t of ["Je fais des bougies parfumées que je coule à la main chez moi", "des savons artisanaux saponifiés à froid au lait de chèvre et aux huiles bio", "Je fais des tabourets en chêne massif tournés main", "Je répare les crevaisons"]) {
      const n = provisionalName(t);
      expect(n, t).not.toMatch(/provisoire/i);
      expect(n.length, t).toBeLessThanOrEqual(TITRE_MAX);
      expect(n, t).not.toMatch(/\s(à|a|la|le|les|de|du|des|que|qui|et|au|aux)$/i);
      // Un mot entier : chaque mot du titre est un mot de la phrase du client.
      if (n !== "Mon projet") for (const w of n.toLowerCase().split(/\s+/)) expect(t.toLowerCase().split(/[\s,.]+/), `${t} → ${n}`).toContain(w);
    }
  });
});

describe("l'épreuve de SINA qui prend les devants (planches incomplètes, aucun appel)", async () => {
  const J = await import("@/lib/syna-agent/journey");
  const { account, project, emptySpend } = await import("./conversation209-fixtures");
  const { openThread } = await import("@/lib/syna-agent/thread");
  const { accepterLaProposition } = await import("@/lib/syna-agent/devants-actions");
  const { ligneDesPlanchesAFinir } = await import("@/lib/syna-agent/devants");
  const { plancheDuBouton, PHRASE_PLANCHE_INCOMPLETE } = await import("@/lib/syna-agent/choix-planche");
  const { all, json } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  await (await import("./tarif-logo-fixture")).tarifDuModeleDesLogos();

  /** Le rejeu de sina-propose-de-finir-les-planches, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuProposeDeFinir = async (o: AuClient = {}) => {
    const user = await account(), pid = project(user) as string;
    const cid = (await fr(() => openThread(user, pid))).conversationId;
    const noms = { A: "Sillage", B: "Halo", C: "Pénombre" } as const;
    J.updateJourney(cid, (x) => {
      x.steps[0] = { status: "done" };
      x.identities = { list: (["A", "B", "C"] as const).map((k) => { const r = route(k) as any; return { ...r, name: noms[k], board: { ...r.board, images: { hero: { id: `hero-${k}` }, site: { id: `site-${k}` } } } }; }), issues: [], comparison: "", at: 1, round: 1 } as any;
    });
    const avant = emptySpend();
    const v = await fr(() => openThread(user, pid));
    await fr(() => openThread(user, pid));
    const poses = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='assistant'", cid).map((m) => json<any>(m.content_json, {})).filter((c) => c.devants);
    expect(poses.map((c) => c.message)).toEqual([o.auClient ? "Il manque le logo de Sillage, de Halo et de Pénombre. Je peux les finir : je te dis d'abord ce que ça prend sur ton budget IA du mois. On y va ?" : "Il manque le logo de Sillage, de Halo et de Pénombre. Je les finis à ma charge, ça ne te coûte rien. On y va ?"]);
    expect(emptySpend()).toEqual(avant);
    // Les anciens boutons : grisés tant que la planche est incomplète.
    const inc = v.journey!.identities!.incompletes!;
    expect(["Je prends Sillage", "Je prends Halo"].map((c) => plancheDuBouton(c, inc))).toEqual(["A", "B"]);
    expect(PHRASE_PLANCHE_INCOMPLETE.fr).toBe(o.auClient ? "Cette planche n'est pas encore complète : je la finis d'abord, puis tu pourras la choisir." : "Cette planche n'est pas encore complète : je la finis à ma charge, puis tu pourras la choisir.");
    expect(ligneDesPlanchesAFinir(cid, pid)).toMatch(/^# À DIRE EN PREMIER/);
    // « Oui, finis-les » : la carte à 0 %, aucune dépense pour le client.
    const w = await fr(() => accepterLaProposition(user, cid, poses[0].devants.empreinte));
    expect(w.run!.pending!.preview).toMatch(o.auClient ? /^(?![\s\S]*À ma charge)[\s\S]*Coût probable : / : /À ma charge : 0 % de ton budget/);
    expect(ligneDesPlanchesAFinir(cid, pid)).toBe("");
    expect(emptySpend().calls).toBe(avant.calls);
  };
  epreuve("sina-propose-de-finir-les-planches", () => rejeuProposeDeFinir());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("sina-propose-de-finir-les-planches-v2", () => rejeuProposeDeFinir({ auClient: true }));
});

describe("les épreuves des trois ratés des logos de l'essai réel de Nadia (version 02570ae1)", async () => {
  const J = await import("@/lib/syna-agent/journey");
  const C = await import("@/lib/syna-agent/brand-chain");
  const { account, project } = await import("./conversation209-fixtures");
  const { openThread } = await import("@/lib/syna-agent/thread");
  const { runAgent, submitMessage, threadView, toolContext } = await import("@/lib/syna-agent/loop");
  const { addMessage, getRun } = await import("@/lib/syna-agent/store");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { getJob, JobContext } = await import("@/lib/jobs");
  const { saveAsset, getAsset, assetData } = await import("@/lib/library");
  const { chargeDuStudio } = await import("@/lib/billing");
  const { one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  await (await import("./tarif-logo-fixture")).tarifDuModeleDesLogos();
  const sha = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");
  const PHRASE_DE_NADIA = "Le logo de Halo ne me plaît pas trop, tu peux m'en faire un autre ?";
  const QUESTION_DE_SINA = "Qu'est-ce qui te gêne dans le logo de Halo : les lettres, le bleu, l'ellipse orange au-dessus, ou l'ensemble ?";
  const CONSIGNE = "Le client a dit : « Le logo de Halo ne me plaît pas trop, tu peux m'en faire un autre ? » Refaire les logos de Halo et de Pénombre : logo dessiné sur un fond blanc parfaitement uni ; pas de lettres bleues arrondies avec une ellipse orange.";
  const logo = (c: string) => sharp({ create: { width: 640, height: 480, channels: 3, background: "#FFFFFF" } }).composite(Array.from({ length: 6 }, (_v, i) => ({ input: { create: { width: 40, height: 90, channels: 3 as const, background: c } }, left: 140 + i * 60, top: 180 }))).png().toBuffer();

  /** Les planches de Nadia : Sillage et Halo avec un vrai logo gardé, Pénombre sans le sien (ou avec, selon l'essai). */
  async function nadia(penombreSansLogo: boolean) {
    const user = await account(), pid = project(user) as string, cid = (await fr(() => openThread(user, pid))).conversationId;
    const save = async (k: string, png: Buffer) => (await saveAsset({ projectId: pid, userId: user.id, data: png, name: `planche-${k}-logo.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { synaBoard: { key: k, slot: "logo", round: 1, name: k } } })).id;
    const sillage = await logo("#6E2A5E");
    const ids: Record<string, string> = { A: await save("A", sillage), B: await save("B", await logo("#2B4C8C")), ...(penombreSansLogo ? {} : { C: await save("C", await logo("#E9A24F")) }) };
    const noms = { A: "Sillage", B: "Halo", C: "Pénombre" } as const;
    J.updateJourney(cid, (x) => {
      x.steps[0] = { status: "done" };
      x.identities = { list: (["A", "B", "C"] as const).map((k) => { const r = route(k) as any; return { ...r, name: noms[k], board: { ...r.board, descriptor: k === "C" ? "Bougies parfumées en cire de soja, Brignais" : "Bougies parfumées coulées à la main près de Lyon", images: { ...(ids[k] ? { logo: { id: ids[k] } } : {}), hero: { id: `hero-${k}` }, site: { id: `site-${k}` } } } }; }), issues: [], comparison: "", at: 1, round: 1 } as any;
    });
    return { user, pid, cid, sillage };
  }

  /** Le rejeu de jamais-de-question-sur-le-logo, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuJamaisDeQuestion = async (o: AuClient = {}) => {
    const { defautsDuMessage, questionSurLeLogo } = await import("@/lib/syna-agent/controle-message");
    const regle = { etape: 1, payant: () => true, lance: false };
    expect(defautsDuMessage({ message: QUESTION_DE_SINA, actions: [] }, regle).join(" ")).toMatch(/On ne demande jamais au client ce qu'il veut ou non dans son logo/);
    for (const q of ["Tu préfères quelle couleur pour le logo ?", "Tu voudrais des lettres plus fines dans ton logo ?", "Qu'est-ce qui ne te plaît pas dans ce logo ?", "Quel style de logo tu imagines ?"]) expect(questionSurLeLogo({ message: q, actions: [] }), q).toBe(true);
    // Les questions permises passent.
    for (const q of ["Tu veux que je le refasse ?", "Tu veux que je refasse le logo de Halo ?", "Tu préfères Sillage, Halo ou Pénombre ?"]) expect(defautsDuMessage({ message: "Voici le logo de Halo.", question: { text: q }, actions: [] }, regle), q).toEqual([]);
    const { SYNA_SYSTEM } = await import("@/lib/syna-agent/prompt");
    expect(SYNA_SYSTEM).toContain("Quand il demande un autre logo, tu dis simplement que tu en refais un, puis tu présentes la carte d'accord");
    // Dans la conversation : la question de l'essai réel est réécrite, à la charge du Studio ; la carte s'ouvre.
    const t = await nadia(false);
    const r = submitMessage(t.user, t.cid, { requestId: `req-${Math.random()}`, text: PHRASE_DE_NADIA });
    const studio: boolean[] = [];
    await fr(() => runAgent(r.id, r.job_id!, { reason: async () => { studio.push(chargeDuStudio()); return studio.length === 1 ? { message: QUESTION_DE_SINA, actions: [], question: null, done: false } : { message: "Je t'en refais un autre pour Halo. La carte te montre le prix.", actions: [{ tool: "logo.pistes", args: { planche: "B" } }], question: null, done: false }; } }));
    expect(studio).toEqual(o.auClient ? [false, false] : [false, true]);
    const v = await fr(() => threadView(t.user, t.cid));
    expect(v.messages.filter((m: any) => m.role === "assistant").map((m: any) => m.content?.message)).not.toContain(QUESTION_DE_SINA);
    // Un ancien projet passe lui aussi par la méthode des graphistes : de nouvelles pistes pour le nom de Halo, sur son budget.
    expect(v.run!.pending).toMatchObject({ tool: "logo.pistes", reason: "cost", args: { planche: "B" } });
    // Elle choisit ensuite son esquisse ; SINA la finit pour Halo, avec la carte (jamais une question sur le logo).
    const { travailDesPistes } = await import("@/lib/syna-agent/tools/logo");
    expect(travailDesPistes(J.journeyOf(t.cid), "B")).toMatchObject({ neuve: true, nom: "Halo", planche: "B", [o.auClient ? "aFinir" : "studio"]: false });
  };
  epreuve("jamais-de-question-sur-le-logo", () => rejeuJamaisDeQuestion());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("jamais-de-question-sur-le-logo-v2", () => rejeuJamaisDeQuestion({ auClient: true }));

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « esquisses-choisies-selon-le-forfait ».
  epreuve("logos-de-la-serie-dans-l-ordre", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « finalisation-ecrite-par-le-plus-fort ».
  epreuve("pas-de-consigne-de-style-pour-un-logo", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « planches-de-recherche-demande-exacte ».
  epreuve("demande-du-logo-couleurs-typo-fond", () => {});

  // Remplacée (méthode des graphistes) : l'ancienne série de logos est retirée ; ce qui reste vrai est rejoué par « relecteur-du-logo-fini ».
  epreuve("relecteur-du-logo-qualite-seule", () => {});
});

describe("les épreuves de la méthode des graphistes (24 novembre 2026)", async () => {
  const { finaliserUneEsquisse, consigneDeFinalisation, LIGNE_D_EVOLUTION, controleDuTexte, raisonsDuRefus } = await import("@/lib/syna-agent/logo-finalisation");
  const { demandeDeRecherche, lancerLesPlanches } = await import("@/lib/syna-agent/logo-recherche");
  const { requeteDePlanche, champsDeFinalisation } = await import("@/lib/ai/media-providers");
  // Qui paie une reprise, lu sur le vrai moteur (30 novembre 2026 : les reprises de qualité sont comptées au client).
  const { chargeDuStudio } = await import("@/lib/ai/trace");
  const { basculer, messageDuChoix } = await import("@/lib/syna-agent/choix-esquisses");
  const NOM = "Halo", METIER = "une entreprise qui fabrique des bougies parfumées en cire végétale";
  const TEXTE = `Transforme cette esquisse en véritable logo contemporain pour ${NOM}, ${METIER}. Conserve l'idée centrale : un halo autour du H. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;
  const bon = { nomLu: NOM, ideeConservee: true, evolution: true, arche: false, phrase: "", phraseDitLeMetier: false, note: 9, pourquoi: "" };
  const png = () => sharp({ create: { width: 300, height: 120, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 200, height: 60, channels: 3, background: "#222222" } }, left: 50, top: 30 }]).png().toBuffer();

  epreuve("logo-refait-une-fois-avec-ses-raisons", async () => {
    const envoyes: string[] = [];
    const r = await finaliserUneEsquisse({
      rediger: async () => ({ idee_centrale: "un halo", texte: TEXTE }),
      finaliser: async (_e, t) => { envoyes.push(t); return png(); },
      relire: async () => ({ ...bon, note: 5 }),
      detourer: async (p) => ({ ok: true, png: p }),
    }, { nom: NOM, metier: METIER, esquisse: await png() });
    // Refusé deux fois : pas gardé, jamais un troisième essai ; la reprise porte les raisons du refus, en corrections au
    // début du texte (25 novembre 2026, reprise-du-logo-a-partir-du-refuse).
    expect(r.ok).toBe(false);
    expect(envoyes).toHaveLength(2);
    expect(envoyes[1]).toBe(`Corrige uniquement : il n'est pas au niveau (5/10, il faut 8) ; garde tout le reste à l'identique.\n\n${TEXTE}`);
    // L'identité n'est pas construite avec lui : SINA propose une autre esquisse.
    const { phraseDuLogoNonConstruit } = await import("@/lib/syna-agent/logo-graphistes");
    expect(phraseDuLogoNonConstruit(3, [3, 7, 11])).toMatch(/je ne construis pas cette identité avec lui\. Je te propose une autre esquisse parmi celles que tu as vues \(par exemple la 7\)/);
  });

  epreuve("esquisses-choisies-selon-le-forfait", async () => {
    const { controleDuChoix, esquissesAChoisir } = await import("@/lib/syna-agent/logo-graphistes");
    expect([esquissesAChoisir("creer"), esquissesAChoisir("vendre"), esquissesAChoisir("dominer")]).toEqual([2, 3, 4]);
    const etat = { max: 3, esquisses: [3, 7, 11, 12].map((numero) => ({ numero, assetId: "a", modele: "m", piste: "", tour: 1, recherche: 1, requestId: null })) };
    expect(controleDuChoix(etat, [3, 7, 11])).toBeNull();
    expect(controleDuChoix(etat, [7, 11])).toBeNull();
    expect(controleDuChoix(etat, [7])).toBeTruthy();
    expect(controleDuChoix(etat, [3, 7, 11, 12])).toBeTruthy();
    expect(controleDuChoix(etat, [5])).toBeTruthy();
    let sel: number[] = []; for (const n of [11, 3, 7, 12]) sel = basculer(sel, n, 3);
    expect(sel).toEqual([3, 7, 11]);
    expect(messageDuChoix(sel)).toBe("Je choisis les esquisses 3, 7 et 11");
    // Les logos finis partent dans l'ordre des numéros (la tâche les trie, quel que soit l'ordre donné).
    expect(fs.readFileSync("src/lib/syna-agent/logo-graphistes-tache.ts", "utf8")).toContain("for (const numero of [...new Set(numeros)].sort((x, y) => x - y)) {");
  });

  epreuve("finalisation-ecrite-par-le-plus-fort", async () => {
    const t = await import("@/lib/ai/text-models");
    expect(t.textModel("openai", "gpt-6.2-astra")).toMatchObject({ tier: "strong", vision: true, verified: true });
    const c = consigneDeFinalisation(NOM, METIER);
    expect(c).toContain(LIGNE_D_EVOLUTION);
    expect(c).not.toMatch(/#[0-9a-f]{6}/i);
    expect(controleDuTexte(TEXTE, NOM, METIER)).toEqual([]);
    expect(controleDuTexte("Un logo.", NOM, METIER).length).toBeGreaterThan(0);
    expect(champsDeFinalisation(TEXTE)).toEqual({ model: "gpt-image-2.6-sunburst", prompt: TEXTE, quality: "high", size: "auto", background: "opaque", output_format: "png", n: 1 });
    // Le rédacteur est GPT-6.2 Astra, route imposée (jamais un autre modèle) ; aucune consigne de SINA n'y entre.
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('const ASTRA: Modele = { provider: "openai", model: "gpt-6.2-astra", effort: "medium" };');
    expect(src).toContain('...(a === "redaction" ? { expectedRoute: { provider: m.provider, model: m.model, effort: m.effort } } : {}),');
  });

  epreuve("planches-de-recherche-demande-exacte", async () => {
    const prompt = demandeDeRecherche({ nom: NOM, metier: { metier: METIER, court: "la bougie", piste: "savoir-faire" } });
    expect(prompt).not.toMatch(/couleur|typograph|#|fond blanc uni|refus|client/i);
    const vus: string[] = [];
    await lancerLesPlanches(async (m, p) => { vus.push(`${m}|${p}`); return { png: Buffer.from(""), requestId: null, usage: null, coutMicro: null }; }, prompt);
    expect(vus.sort()).toEqual([`gpt-image-2.5-sunburst|${prompt}`, `gpt-image-2.6-flare|${prompt}`]);
    expect(requeteDePlanche("gpt-image-2.5-sunburst", prompt)).not.toHaveProperty("complexity");
    expect(requeteDePlanche("gpt-image-2.6-flare", prompt)).toMatchObject({ complexity: "medium" });
    expect(demandeDeRecherche({ nom: NOM, metier: { metier: METIER, court: "la bougie", piste: "savoir-faire" }, eviter: ["un H auréolé"] })).toBe(`${prompt} Évite ces pistes déjà présentées : un H auréolé.`);
  });

  epreuve("couleurs-variees-dans-la-recherche", async () => {
    const metier = { metier: METIER, court: "la bougie", piste: "savoir-faire" as const };
    const prompt = demandeDeRecherche({ nom: NOM, metier });
    // La demande exacte des preuves, mot pour mot, puis la phrase des couleurs ; rien d'autre.
    expect(prompt).toBe(`Crée une planche de recherche graphique pour ${NOM}, ${METIER}. Présente six esquisses de logos contemporains sur une grille de trois colonnes et deux lignes. Explore différentes manières de traduire le savoir-faire de la bougie dans le dessin des lettres et des signes graphiques. Chaque piste doit pouvoir devenir une véritable marque commerciale. Travaille sur fond blanc, sans maquette de présentation. Varie les couleurs d'une esquisse à l'autre.`);
    const sansLaPhrase = prompt.replace(" Varie les couleurs d'une esquisse à l'autre.", "");
    expect(sansLaPhrase).not.toMatch(/couleur|typograph|#|fond blanc uni|refus|client/i);
    // Les deux planches en même temps, avec le même texte et les réglages des preuves.
    const vus: string[] = [];
    await lancerLesPlanches(async (m, p) => { vus.push(`${m}|${p}`); return { png: Buffer.from(""), requestId: null, usage: null, coutMicro: null }; }, prompt);
    expect(vus.sort()).toEqual([`gpt-image-2.5-sunburst|${prompt}`, `gpt-image-2.6-flare|${prompt}`]);
    expect(requeteDePlanche("gpt-image-2.5-sunburst", prompt)).not.toHaveProperty("complexity");
    expect(requeteDePlanche("gpt-image-2.6-flare", prompt)).toMatchObject({ complexity: "medium" });
    // « Évite ces pistes déjà présentées : … » vient seulement à la toute fin, après la phrase des couleurs.
    const avec = demandeDeRecherche({ nom: NOM, metier, eviter: ["un H auréolé", "une flamme dans le O"] });
    expect(avec).toBe(`${prompt} Évite ces pistes déjà présentées : un H auréolé ; une flamme dans le O.`);
    expect(avec.indexOf("Varie les couleurs")).toBeLessThan(avec.indexOf("Évite ces pistes"));
    // Ni typographie, ni goûts, ni logos joints, ni couleurs du client : la demande ne prend que le nom, le métier et « eviter ».
    const src = fs.readFileSync("src/lib/syna-agent/logo-recherche.ts", "utf8");
    expect(src).toContain("export function demandeDeRecherche(o: { nom: string; metier: Pick<Metier, \"metier\" | \"court\" | \"piste\">; eviter?: readonly string[] }): string {");
  });

  epreuve("relecteur-sans-refus-pour-trop-proche", async () => {
    const { RELECTEUR_DU_LOGO_FINI, RelectureDuLogoSchema, demandeAuRelecteurDuLogo } = await import("@/lib/syna-agent/logo-finalisation");
    const bien = { nomLu: NOM, ideeConservee: true, arche: false, phrase: "", phraseDitLeMetier: false, note: 9, pourquoi: "" };
    expect(raisonsDuRefus(bien, NOM)).toEqual([]);
    // Un logo fidèle, « trop proche de l'esquisse », n'est plus refusé : la question n'est plus posée, une réponse d'ancien format est ignorée.
    expect(raisonsDuRefus(RelectureDuLogoSchema.parse({ ...bien, evolution: false }), NOM)).toEqual([]);
    expect(Object.keys(RelectureDuLogoSchema.shape)).not.toContain("evolution");
    expect(RELECTEUR_DU_LOGO_FINI).not.toMatch(/evolution|évolu|trop proche|copie nettoyée/i);
    expect(demandeAuRelecteurDuLogo({ nom: NOM, metier: METIER, texte: TEXTE })).not.toMatch(/écart|indice|identiques/i);
    // Restent les refus : nom mal écrit (comparé par le code), idée perdue, arche, phrase inventée, note sous 8.
    for (const v of [{ nomLu: "Hal0" }, { ideeConservee: false }, { arche: true }, { phrase: "Lumière éternelle", phraseDitLeMetier: false }, { note: 7 }]) expect(raisonsDuRefus({ ...bien, ...v }, NOM)).toHaveLength(1);
    // Un fond que le Studio ne retire pas proprement fait refaire le logo (une fois, à la charge du Studio).
    const envoyes: string[] = [];
    let detourages = 0;
    const r = await finaliserUneEsquisse({
      rediger: async () => ({ idee_centrale: "un halo", texte: TEXTE }),
      finaliser: async (_e, t) => { envoyes.push(t); return png(); },
      relire: async () => bien,
      detourer: async (p) => (++detourages === 1 ? { ok: false, why: "le fond ne se retire pas proprement" } : { ok: true, png: p }),
    }, { nom: NOM, metier: METIER, esquisse: await png() });
    expect(r.ok).toBe(true);
    expect(envoyes).toEqual([TEXTE, `Corrige uniquement : le fond ne se retire pas proprement ; garde tout le reste à l'identique.\n\n${TEXTE}`]);
    // La ligne d'évolution du texte de finalisation reste.
    expect(consigneDeFinalisation(NOM, METIER)).toContain(LIGNE_D_EVOLUTION);
    // Le relecteur est le plus fort, effort élevé, un autre modèle que le rédacteur.
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('logo: { input: 3_500, output: 1_500, max: 10_000, modele: "strong" as const, effort: "high" },');
  });

  /** Le rejeu de phrase-de-l-esquisse-au-choix-du-client, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuPhraseDeLEsquisse = async (o: AuClient = {}) => {
    const E = await import("@/lib/syna-agent/esquisses");
    const P = await import("@/lib/syna-agent/phrase-sous-le-nom");
    const F = await import("@/lib/syna-agent/logo-finalisation");
    const G = await import("@/lib/syna-agent/logo-graphistes");
    const { messageDuChoixAvecPhrases } = await import("@/lib/syna-agent/choix-esquisses");
    const { runWithLang } = await import("@/lib/i18n-server");
    const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
    const SLOGAN = "La lumière coulée à la main";
    // La demande de recherche ne change pas : la phrase des couleurs, puis rien d'autre.
    expect(demandeDeRecherche({ nom: NOM, metier: { metier: METIER, court: "la bougie", piste: "savoir-faire" } })).toMatch(/sans maquette de présentation\. Varie les couleurs d'une esquisse à l'autre\.$/);
    // 1. La lecture : la phrase relevée mot pour mot (ou « aucune »), jugée par le relecteur, puis par le code.
    expect(E.RELECTEUR_DES_ESQUISSES).toMatch(/phraseSousLeNom : la petite phrase écrite sous le nom, recopiée mot pour mot/);
    expect(E.RELECTEUR_DES_ESQUISSES).toMatch(/phraseBienEcrite/);
    const c = [0, 1, 2].map((i) => ({ modele: "m", index: i, png: Buffer.from("x"), requestId: null }));
    const lu = (i: number, phraseSousLeNom: string, phraseBienEcrite: boolean) => ({ numero: i, entiere: true, morceauDeVoisine: false, nomLu: NOM, arche: false, ok: true, pourquoi: "", piste: `p${i}`, phraseSousLeNom, phraseBienEcrite });
    const a = E.appliquerLaRelecture(NOM, c, { esquisses: [lu(1, "aucune", false), lu(2, SLOGAN, true), lu(3, "La lumière coullllée", true)] }, 1);
    expect(a.refusees).toEqual([]);
    expect(a.gardees.map((g) => g.phrase?.ok)).toEqual([undefined, true, false]);
    expect(P.fautesEvidentes("Bougies made avec amour")).toContain("un mélange de français et d'anglais");
    expect(P.phraseDeLEsquisse(SLOGAN, false)?.ok).toBe(false);
    // Gardée dans la vue des esquisses.
    const esquisses = a.gardees.map((g, i) => ({ numero: i + 1, assetId: `a${i}`, modele: "m", piste: g.piste, tour: 1, recherche: 1, requestId: null, ...(g.phrase ? { phrase: g.phrase } : {}) }));
    expect(G.vueDesEsquisses({ nom: NOM, max: 3, esquisses, refusees: 0, planches: [], recherches: 1, notes: [], at: 1 }, (id) => id)!.list[1].phrase).toEqual({ texte: SLOGAN, ok: true });
    // 2. Le choix : le logo 1 avec la phrase de la 2, le logo 3 sans phrase, ou sa phrase à lui, mot pour mot.
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 3], [{ logo: 1, de: 2 }, { logo: 3, aucune: true }], []))).toEqual({ ok: true, phrases: { 1: { de: 2, texte: SLOGAN }, 3: { aucune: true } } });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 3], [{ logo: 1, de: 3 }], []))).toMatchObject({ ok: false });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 3], [{ logo: 1, texte: "Chez nous, la cire est vivante" }], ["Le logo 1 avec ma phrase : Chez nous, la cire est vivante"]))).toMatchObject({ ok: true });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 3], [{ logo: 1, texte: "Chez nous la cire vit" }], ["Le logo 1 avec ma phrase : Chez nous, la cire est vivante"]))).toMatchObject({ ok: false });
    expect(messageDuChoixAvecPhrases([3, 7, 11], {})).toBe("Je choisis les esquisses 3, 7 et 11");
    expect(messageDuChoixAvecPhrases([1, 3], { 1: { de: 5, texte: SLOGAN } }, "en")).toBe(`I choose sketches 1 and 3. For logo 1: the line from sketch 5, “${SLOGAN}”.`);
    const T = await import("@/lib/syna-agent/logo-graphistes-tache");
    expect(T.PROPOSITION_DES_PHRASES()).not.toContain("?");
    // 3. La finalisation : sans choix, la consigne d'avant ; avec son choix, une seule ligne de plus ; contrôle mot pour mot.
    const t = await import("@/lib/ai/text-models");
    expect(t.textModel("openai", "gpt-6.2-astra")).toMatchObject({ tier: "strong", vision: true, verified: true });
    const sans = consigneDeFinalisation(NOM, METIER);
    expect(sans).toContain(LIGNE_D_EVOLUTION);
    expect(sans).toContain("- garde une ligne descriptive discrète seulement si elle dit exactement le métier du client ; toute autre phrase est retirée.\nN'ajoute aucune idée");
    expect(sans).not.toMatch(/#[0-9a-f]{6}/i);
    const voulue = { texte: SLOGAN };
    expect(consigneDeFinalisation(NOM, METIER, voulue).replace(`${F.ligneDeLaPhrase(voulue)}\n`, "")).toBe(sans);
    expect(F.ligneDeLaPhrase(voulue)).toContain(`exactement « ${SLOGAN} »`);
    const AVEC = TEXTE.replace("Fais évoluer", `Écris en petit sous le nom, exactement : « ${SLOGAN} ». Fais évoluer`);
    expect(controleDuTexte(AVEC, NOM, METIER, voulue)).toEqual([]);
    expect(controleDuTexte(TEXTE, NOM, METIER, voulue)).toHaveLength(1);
    expect(controleDuTexte(TEXTE, NOM, METIER)).toEqual([]);
    expect(champsDeFinalisation(AVEC)).toMatchObject({ model: "gpt-image-2.6-sunburst", prompt: AVEC });
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('const ASTRA: Modele = { provider: "openai", model: "gpt-6.2-astra", effort: "medium" };');
    expect(src).toContain('...(a === "redaction" ? { expectedRoute: { provider: m.provider, model: m.model, effort: m.effort } } : {}),');
    // 4. La relecture : jamais « inventée » ; lettre pour lettre, comparée par le code ; mal écrite, le logo est refusé.
    const bien = { nomLu: NOM, ideeConservee: true, arche: false, phrase: SLOGAN, phraseDitLeMetier: false, note: 9, pourquoi: "" };
    expect(raisonsDuRefus(bien, NOM, voulue)).toEqual([]);
    expect(raisonsDuRefus(bien, NOM)).toHaveLength(1); // sans choix du client : la règle d'avant
    expect(raisonsDuRefus({ ...bien, phrase: "La lumiere coulée à la main" }, NOM, voulue)).toHaveLength(1);
    expect(raisonsDuRefus({ ...bien, phrase: "" }, NOM, voulue)).toHaveLength(1);
    expect(raisonsDuRefus({ ...bien, phrase: "Bougies artisanales", phraseDitLeMetier: true }, NOM, { aucune: true })).toHaveLength(1);
    expect(F.demandeAuRelecteurDuLogo({ nom: NOM, metier: METIER, texte: AVEC, phrase: voulue })).toContain(`« ${SLOGAN} ». Elle n'est pas inventée`);
    // De bout en bout : la phrase mal écrite fait refaire le logo une fois, avec la raison.
    const envoyes: string[] = [];
    const verdicts = [{ ...bien, phrase: "La lumiere coulée à la main" }, bien];
    const r = await finaliserUneEsquisse({
      rediger: async () => ({ idee_centrale: "un halo", texte: AVEC }),
      finaliser: async (_e, x) => { envoyes.push(x); return png(); },
      relire: async () => verdicts.shift()!,
      detourer: async (p) => ({ ok: true, png: p }),
    }, { nom: NOM, metier: METIER, esquisse: await png(), phrase: voulue });
    expect(r.ok).toBe(true);
    expect(envoyes[1]).toBe(`Corrige uniquement : la phrase choisie par le client est mal écrite (« La lumiere coulée à la main » au lieu de « ${SLOGAN} ») ; garde tout le reste à l'identique.\n\n${AVEC}`);
  };
  epreuve("phrase-de-l-esquisse-au-choix-du-client", () => rejeuPhraseDeLEsquisse());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("phrase-de-l-esquisse-au-choix-du-client-v2", () => rejeuPhraseDeLEsquisse({ auClient: true }));

  epreuve("relecteur-du-logo-fini", () => {
    expect(raisonsDuRefus(bon, NOM)).toEqual([]);
    for (const v of [{ nomLu: "Hal0" }, { ideeConservee: false }, { evolution: false }, { arche: true }, { phrase: "Lumière éternelle", phraseDitLeMetier: false }, { note: 7 }]) expect(raisonsDuRefus({ ...bon, ...v }, NOM)).toHaveLength(1);
    // Le relecteur est le plus fort, effort élevé, un autre modèle que le rédacteur.
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('logo: { input: 3_500, output: 1_500, max: 10_000, modele: "strong" as const, effort: "high" },');
  });

  epreuve("relecteur-juge-l-execution-pas-l-idee", async () => {
    const F = await import("@/lib/syna-agent/logo-finalisation");
    const { NOTE_DU_PROPRIETAIRE } = await import("@/lib/syna-agent/note-du-proprietaire");
    const RACINE = "Racine", PEPINIERE = "une pépinière qui cultive et vend en ligne des plantes, des arbustes et des jeunes arbres";
    // 1. La consigne : l'exécution seule, jamais l'idée ; l'étalonnage ; les mots du propriétaire mot pour mot ; le seuil reste 8.
    expect(NOTE_DU_PROPRIETAIRE).toBe(8);
    const R = F.RELECTEUR_DU_LOGO_FINI;
    expect(R).toContain("Le client a choisi lui-même cette esquisse, et son idée, parmi celles qu'on lui a proposées. Tu ne juges jamais l'idée : ni son originalité, ni si elle est courante dans son métier, ni si elle est assez marquante.");
    expect(R).toContain("Tu juges seulement l'exécution : le nom écrit exactement, l'idée de l'esquisse bien gardée, un dessin net (raccords propres, proportions justes, lisible en petit), pas d'arche, pas de phrase inventée, un fond blanc uni qui se retire.");
    expect(R).toContain("Un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus.");
    expect(R).toContain("à la question « Ces logos finis te paraissent assez bons pour être montrés à un client ? », posée devant des logos finis propres et fidèles à leurs esquisses, le propriétaire du Studio a répondu : « Oui très bien je mettrais 9/10 »");
    expect(R).not.toMatch(/agence|evolution|évolu|trop proche|copie nettoyée|racine|feuille|bordeaux/i);
    // Aucune image d'essai : le relecteur reçoit seulement le logo fini et son esquisse ; le plus fort, effort élevé.
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('relireLogo: (logo, esquisse, demande, cle) => texte(cle, "logo", RELECTEUR_DU_LOGO_FINI, demande, RelectureDuLogoSchema, [{ data: logo, label: "logo fini" }, { data: esquisse, label: "esquisse" }]),');
    expect(src).toContain('logo: { input: 3_500, output: 1_500, max: 10_000, modele: "strong" as const, effort: "high" },');
    expect(F.demandeAuRelecteurDuLogo({ nom: NOM, metier: METIER, texte: TEXTE })).not.toMatch(/écart|indice|identiques|9\/10/i);

    // 2. Le rejeu des quatre relectures réelles de Racine (25 novembre 2026), telles qu'elles sont arrivées.
    const reels = ["04-relecture-1", "04-relecture-2", "11-relecture-1", "11-relecture-2"].map((n) => JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-racine/esquisse-${n}-verdict.json`, "utf8")));
    expect(reels.map((r) => r.verdict.note)).toEqual([6.5, 7, 7, 7]);
    expect(reels.map((r) => r.garde)).toEqual([false, false, false, false]); // ce que décidait le code d'avant
    expect(reels[0].verdict.pourquoi).toContain("un cliché courant du secteur végétal");
    const verdicts = reels.map((r) => F.RelectureDuLogoSchema.parse(r.verdict));
    for (const v of verdicts) expect(F.raisonsDuRefus(v, RACINE)).toEqual([]);
    // De bout en bout, avec la vraie finalisation : la feuille sur le i est gardée du premier coup, sans reprise.
    const TEXTE_R = `Transforme cette esquisse en véritable logo contemporain pour ${RACINE}, ${PEPINIERE}. Conserve l'idée centrale : une feuille tient lieu de point sur le i. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;
    expect(controleDuTexte(TEXTE_R, RACINE, PEPINIERE)).toEqual([]);
    const finir = async (suite: any[], detourer?: (p: Buffer) => Promise<any>) => {
      const envoyes: string[] = [], studio: boolean[] = [];
      let dansLeStudio = false;
      const r = await finaliserUneEsquisse({
        rediger: async () => ({ idee_centrale: "une feuille sur le i", texte: TEXTE_R }),
        finaliser: async (_e, t) => { envoyes.push(t); studio.push(dansLeStudio); return png(); },
        relire: async () => suite.shift(),
        detourer: detourer ?? (async (p) => ({ ok: true, png: p })),
      }, { nom: RACINE, metier: PEPINIERE, esquisse: await png() });
      return { r, envoyes, studio };
    };
    for (const v of verdicts) {
      const { r, envoyes } = await finir([v]);
      expect(r.ok).toBe(true);
      expect(envoyes).toEqual([TEXTE_R]);
      expect(r.notes.join(" ")).toMatch(/non comptée : elle jugeait l'idée choisie par le client/);
    }

    // 3. « Cliché du secteur » et toute raison qui juge l'idée ne font jamais refuser, même écrites par le modèle en défaut.
    const base = verdicts[0];
    const cliche = "L'idée reste toutefois un cliché courant du secteur végétal";
    expect(reels[0].verdict.pourquoi).toContain(cliche);
    for (const d of [cliche, "un cliché du secteur", "UNE IDÉE BANALE", "idée peu originale", "pas assez de singularité pour atteindre le niveau d'une grande agence", "une idée très répandue", "trop proche de l'esquisse, sans évolution"]) {
      expect(F.jugeLIdee(d), d).toBe(true);
      expect(F.raisonsDuRefus({ ...base, note: 5, defauts: [d] }, RACINE), d).toEqual([]);
      expect(F.raisonsDuRefus({ ...base, note: 5, defauts: [d], pourquoi: d }, RACINE), d).toEqual([]);
      expect(F.raisonsDuRefus({ ...base, note: 5, defauts: [], pourquoi: d }, RACINE), d).toEqual([]);
    }
    // Une réponse en texte plutôt qu'en liste est lue de même ; l'ancien format « evolution » reste ignoré.
    expect(F.RelectureDuLogoSchema.parse({ ...reels[0].verdict, defauts: `${cliche} ; idée banale` }).defauts).toEqual([cliche, "idée banale"]);
    expect(F.raisonsDuRefus(F.RelectureDuLogoSchema.parse({ ...reels[0].verdict, defauts: `${cliche} ; idée banale` }), RACINE)).toEqual([]);
    expect(Object.keys(F.RelectureDuLogoSchema.shape)).not.toContain("evolution");

    // 4. L'exécution reste jugée : un défaut d'exécution écrit fait refuser, avec lui dans la raison ; le cliché à côté est écarté.
    const tige = "la fine tige risque de disparaître en petit";
    expect(reels[3].verdict.pourquoi).toContain(tige);
    for (const d of [tige, "les jonctions entre la tige et le fût laissent des formes de blanc maladroites", "la feuille, un peu grosse, flotte légèrement loin du i", "le fond n'est pas blanc uni", "les lettres ne se lisent pas distinctement en petit", "la jambe du R est trop lourde"]) expect(F.jugeLIdee(d), d).toBe(false);
    expect(F.raisonsDuRefus({ ...base, note: 7, defauts: [cliche, tige] }, RACINE)).toEqual([`il n'est pas au niveau (7/10, il faut 8) : ${tige}`]);
    expect(F.raisonsDuRefus({ ...base, note: 8, defauts: [tige] }, RACINE)).toEqual([]);
    // Une note sous 8 sans aucune explication reste un refus, par prudence.
    expect(F.raisonsDuRefus({ ...base, note: 7, defauts: [], pourquoi: "" }, RACINE)).toEqual(["il n'est pas au niveau (7/10, il faut 8)"]);
    // Le nom (comparé par le code), l'idée perdue, l'arche, la phrase inventée restent des refus, chacun seul.
    for (const v of [{ nomLu: "Racines" }, { ideeConservee: false }, { arche: true }, { phrase: "Le jardin éternel", phraseDitLeMetier: false }]) expect(F.raisonsDuRefus({ ...base, note: 9, ...v }, RACINE)).toHaveLength(1);
    // Une phrase choisie par le client n'est jamais inventée : comparée lettre pour lettre ; mal écrite, le logo est refusé.
    const choisie = { texte: "PÉPINIÈRE EN LIGNE" };
    expect(F.raisonsDuRefus({ ...base, note: 9, phraseDitLeMetier: false }, RACINE, choisie)).toEqual([]);
    expect(F.raisonsDuRefus({ ...base, note: 9, phrase: "PEPINIERE EN LIGNE" }, RACINE, choisie)).toHaveLength(1);
    // Refusé pour l'exécution : refait une fois, à la charge du Studio, avec son défaut dans les raisons ; jamais un troisième essai.
    const refait = await finir([{ ...base, note: 7, defauts: [cliche, tige] }, { ...base, note: 9 }]);
    expect(refait.r.ok).toBe(true);
    expect(refait.envoyes).toEqual([TEXTE_R, `Corrige uniquement : ${tige} ; garde tout le reste à l'identique.\n\n${TEXTE_R}`]);
    expect(refait.studio).toEqual([false, true]);
    const deuxFois = await finir([{ ...base, note: 6, defauts: [tige] }, { ...base, note: 6, defauts: [tige] }]);
    expect(deuxFois.r.ok).toBe(false);
    expect(deuxFois.envoyes).toHaveLength(2);
    // Un fond que le Studio ne retire pas proprement fait refaire le logo.
    let detourages = 0;
    const fond = await finir([{ ...base, note: 9 }], async (p) => (++detourages === 1 ? { ok: false, why: "le fond ne se retire pas proprement" } : { ok: true, png: p }));
    expect(fond.r.ok).toBe(true);
    expect(fond.envoyes).toEqual([TEXTE_R, `Corrige uniquement : le fond ne se retire pas proprement ; garde tout le reste à l'identique.\n\n${TEXTE_R}`]);
    // La ligne d'évolution du texte de finalisation reste.
    expect(consigneDeFinalisation(RACINE, PEPINIERE)).toContain(LIGNE_D_EVOLUTION);
  });

  epreuve("relecteur-petites-finitions-sans-refus", async () => {
    const F = await import("@/lib/syna-agent/logo-finalisation");
    const { NOTE_DU_PROPRIETAIRE } = await import("@/lib/syna-agent/note-du-proprietaire");
    const RACINE = "Racine", PEPINIERE = "une pépinière qui cultive et vend en ligne des plantes, des arbustes et des jeunes arbres";
    // 1. La consigne : l'exécution seule ; les défauts graves et les petites finitions séparés ; les deux repères mot pour mot.
    expect(NOTE_DU_PROPRIETAIRE).toBe(8);
    const R = F.RELECTEUR_DU_LOGO_FINI;
    expect(R).toContain("Tu ne juges jamais l'idée : ni son originalité, ni si elle est courante dans son métier, ni si elle est assez marquante.");
    expect(R).toContain("Tu juges seulement l'exécution : le nom écrit exactement, l'idée de l'esquisse bien gardée, un dessin net (raccords propres, proportions justes, lisible en petit), pas d'arche, pas de phrase inventée, un fond blanc uni qui se retire.");
    expect(R).toContain("- defauts : la liste des défauts d'exécution graves, ceux qu'un client verrait comme une faute, un seul par ligne, en mots simples : une lettre fausse, manquante ou illisible ; un nom qui se lit autrement de façon évidente ; une forme cassée ; un fond qui n'est pas blanc uni ;");
    expect(R).toContain("- finitions : la liste des petits défauts de finition, ceux qu'un client ne remarquerait pas comme une faute, un seul par ligne, en mots simples ; ils sont transmis comme corrections si le logo est repris, mais ne le font jamais refuser ;");
    expect(R).toContain("Un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus. Une petite finition ne fait jamais descendre la note sous 8 ; une note sous 8 s'explique par au moins un défaut grave écrit dans defauts.");
    expect(R).toContain("à la question « Ces logos finis te paraissent assez bons pour être montrés à un client ? », posée devant des logos finis propres et fidèles à leurs esquisses, le propriétaire du Studio a répondu : « Oui très bien je mettrais 9/10 »");
    // Ses mots nomment un client d'essai : ils ne vont jamais au relecteur ; la règle y est, sans nom ni exemple d'essai.
    expect(F.SECOND_REPERE_DU_PROPRIETAIRE).toBe("Le racine du milieu est très bien aussi");
    expect(R).not.toContain(F.SECOND_REPERE_DU_PROPRIETAIRE);
    expect(R).not.toMatch(/racine|feuille|esquisse \d|« R »|\bdu i\b|sur le i|en biais/i);
    expect(R).not.toMatch(/agence|evolution|évolu|trop proche|copie nettoyée|bordeaux/i);
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('relireLogo: (logo, esquisse, demande, cle) => texte(cle, "logo", RELECTEUR_DU_LOGO_FINI, demande, RelectureDuLogoSchema, [{ data: logo, label: "logo fini" }, { data: esquisse, label: "esquisse" }]),');
    expect(src).toContain('logo: { input: 3_500, output: 1_500, max: 10_000, modele: "strong" as const, effort: "high" },');
    expect(consigneDeFinalisation(RACINE, PEPINIERE)).toContain(LIGNE_D_EVOLUTION);

    // 2. Les quatre relectures réelles du premier essai de Racine (avant les défauts écrits) : toujours « gardé ».
    const anciens = ["04-relecture-1", "04-relecture-2", "11-relecture-1", "11-relecture-2"].map((n) => F.RelectureDuLogoSchema.parse(JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-racine/esquisse-${n}-verdict.json`, "utf8")).verdict));
    for (const v of anciens) expect(F.raisonsDuRefus(v, RACINE)).toEqual([]);

    // 3. L'essai réel d'exécution (commit 06750e4), verdicts copiés tels quels dans tests/fixtures/relecteur-execution.
    const lu = (n: string) => JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-execution/esquisse-${n}-verdict.json`, "utf8"));
    // Le R bordeaux, gardé à 8 : reste gardé (une note de 8 ne fait jamais refuser).
    const r8 = lu("11-relecture-1");
    expect(r8.garde).toBe(true);
    expect(F.raisonsDuRefus(F.RelectureDuLogoSchema.parse(r8.verdict), RACINE)).toEqual([]);
    // Le second essai de la feuille sur le i (esquisse-04-logo-2), refusé à 7. Le verdict est de l'ancienne forme : il ne
    // sépare pas les finitions. Lu tel quel, ses deux reproches comptent comme graves : refusé, comme ce jour-là.
    const reel = lu("04-relecture-2");
    expect(reel.garde).toBe(false);
    const tel = F.RelectureDuLogoSchema.parse(reel.verdict);
    expect(tel.note).toBe(7);
    expect(tel.finitions).toEqual([]);
    expect(F.raisonsDuRefus(tel, RACINE)).toEqual(reel.raisons);
    // Ce qu'il reproche, mot pour mot : la feuille-point décalée et le haut du i coupé en biais, deux petits défauts de
    // finition (les exemples que le propriétaire a jugés sans gravité, « Le racine du milieu est très bien aussi »). Aucun ne relève d'un défaut grave : le nom est lu exactement (« racine », comparé par le
    // code), l'idée est gardée, pas d'arche, pas de forme cassée, le fond est uni ; le « racíne » n'est qu'un risque de
    // lecture (« peut faire lire »), pas un nom qui se lit autrement de façon évidente.
    const [feuille, coupe] = tel.defauts!;
    expect(feuille).toBe("La feuille est encore décalée vers la droite du « i » : elle se lit moins bien comme le point de la lettre.");
    expect(coupe).toBe("Le haut du « i » est toujours coupé en biais et ressemble à un accent, ce qui peut faire lire « racíne ».");
    expect(feuille).toMatch(/feuille.*décalée/);
    expect(coupe).toMatch(/coupé en biais/);
    expect(coupe).toMatch(/peut faire lire/);
    expect(F.raisonsDuRefus({ ...tel, defauts: [] }, RACINE).filter((x) => !x.startsWith("il n'est pas au niveau"))).toEqual([]);
    // Rangés en finitions, sans changer un mot ni la note : gardé, la note de 7 non comptée, les finitions écrites au compte rendu.
    const range = F.RelectureDuLogoSchema.parse({ ...reel.verdict, defauts: [], finitions: reel.verdict.defauts });
    expect(range.finitions).toEqual(reel.verdict.defauts);
    expect(range.note).toBe(7);
    expect(F.raisonsDuRefus(range, RACINE)).toEqual([]);
    expect(F.noteEcartee(range)).toMatch(/^note de 7\/10 non comptée : elle ne tenait qu'à de petites finitions/);
    expect(F.finitionsNotees(range)).toBe(`petites finitions notées, sans refus : ${feuille} ; ${coupe}`);

    // 4. De bout en bout : un logo qui n'a que des finitions est gardé du premier coup, sans reprise, finitions au compte rendu.
    const TEXTE_R = `Transforme cette esquisse en véritable logo contemporain pour ${RACINE}, ${PEPINIERE}. Conserve l'idée centrale : une feuille tient lieu de point sur le i. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;
    const finir = async (suite: any[]) => {
      const envoyes: string[] = [], studio: boolean[] = [];
      let dansLeStudio = false;
      const r = await finaliserUneEsquisse({
        rediger: async () => ({ idee_centrale: "une feuille sur le i", texte: TEXTE_R }),
        finaliser: async (_j, t) => { envoyes.push(t); studio.push(dansLeStudio); return png(); },
        relire: async () => suite.shift(),
        detourer: async (p) => ({ ok: true, png: p }),
      }, { nom: RACINE, metier: PEPINIERE, esquisse: await png() });
      return { r, envoyes, studio };
    };
    const garde = await finir([range]);
    expect(garde.r.ok).toBe(true);
    expect(garde.envoyes).toEqual([TEXTE_R]);
    expect(garde.r.notes.join(" | ")).toContain(`logo 1 : petites finitions notées, sans refus : ${feuille} ; ${coupe}`);
    // 5. Un défaut grave, avec une note sous 8, fait toujours refuser : refait une fois, à la charge du Studio, le défaut
    //    et les finitions dans les corrections ; jamais un troisième essai.
    const grave = "le « c » est mal fermé et se lit comme un « e »";
    const refait = await finir([{ ...range, note: 6, defauts: [grave], finitions: ["la feuille est un peu haute"] }, { ...range, note: 9, finitions: [] }]);
    expect(refait.r.ok).toBe(true);
    expect(refait.envoyes[1]).toBe(`Corrige uniquement : ${grave} ; la feuille est un peu haute ; garde tout le reste à l'identique.\n\n${TEXTE_R}`);
    expect(refait.studio).toEqual([false, true]);
    const deuxFois = await finir([{ ...range, note: 6, defauts: [grave] }, { ...range, note: 6, defauts: [grave] }]);
    expect(deuxFois.r.ok).toBe(false);
    expect(deuxFois.envoyes).toHaveLength(2);
    // 6. L'idée ne fait jamais refuser, même rangée en défaut ou en finition ; une note sous 8 sans rien d'écrit reste un refus.
    const cliche = "un cliché courant du secteur végétal";
    for (const v of [{ defauts: [cliche] }, { defauts: [], finitions: [cliche] }, { defauts: [], finitions: [], pourquoi: cliche }]) expect(F.raisonsDuRefus({ ...tel, note: 5, ...v }, RACINE)).toEqual([]);
    expect(F.raisonsDuRefus({ ...tel, note: 7, defauts: [], finitions: [], pourquoi: "" }, RACINE)).toEqual(["il n'est pas au niveau (7/10, il faut 8)"]);
    // Le nom (comparé par le code), l'idée perdue, l'arche, la phrase inventée restent des refus, même avec des finitions seulement.
    for (const v of [{ nomLu: "Racines" }, { ideeConservee: false }, { arche: true }, { phrase: "Le jardin éternel", phraseDitLeMetier: false }]) expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "", ...v }, RACINE)).toHaveLength(1);
    const choisie = { texte: "PÉPINIÈRE EN LIGNE" };
    expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "PEPINIERE EN LIGNE" }, RACINE, choisie)).toHaveLength(1);
    expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "PÉPINIÈRE EN LIGNE" }, RACINE, choisie)).toEqual([]);
  });

  /** Le rejeu de relecteur-du-logo-sans-arche, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuSansArche = async (o: AuClient = {}) => {
    const F = await import("@/lib/syna-agent/logo-finalisation");
    const { NOTE_DU_PROPRIETAIRE } = await import("@/lib/syna-agent/note-du-proprietaire");
    const RACINE = "Racine", PEPINIERE = "une pépinière qui cultive et vend en ligne des plantes, des arbustes et des jeunes arbres";
    // 1. La consigne : l'exécution seule ; les défauts graves et les petites finitions séparés ; les deux repères mot pour mot.
    expect(NOTE_DU_PROPRIETAIRE).toBe(8);
    const R = F.RELECTEUR_DU_LOGO_FINI;
    expect(R).toContain("Tu ne juges jamais l'idée : ni son originalité, ni si elle est courante dans son métier, ni si elle est assez marquante.");
    expect(R).toContain("Tu juges seulement l'exécution : le nom écrit exactement, l'idée de l'esquisse bien gardée, un dessin net (raccords propres, proportions justes, lisible en petit), pas de phrase inventée, un fond blanc uni qui se retire.");
    expect(R).toContain("- defauts : la liste des défauts d'exécution graves, ceux qu'un client verrait comme une faute, un seul par ligne, en mots simples : une lettre fausse, manquante ou illisible ; un nom qui se lit autrement de façon évidente ; une forme cassée ; un fond qui n'est pas blanc uni ;");
    expect(R).toContain("- finitions : la liste des petits défauts de finition, ceux qu'un client ne remarquerait pas comme une faute, un seul par ligne, en mots simples ; ils sont transmis comme corrections si le logo est repris, mais ne le font jamais refuser ;");
    expect(R).toContain("Un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus. Une petite finition ne fait jamais descendre la note sous 8 ; une note sous 8 s'explique par au moins un défaut grave écrit dans defauts.");
    expect(R).toContain("à la question « Ces logos finis te paraissent assez bons pour être montrés à un client ? », posée devant des logos finis propres et fidèles à leurs esquisses, le propriétaire du Studio a répondu : « Oui très bien je mettrais 9/10 »");
    // Ses mots nomment un client d'essai : ils ne vont jamais au relecteur ; la règle y est, sans nom ni exemple d'essai.
    expect(F.SECOND_REPERE_DU_PROPRIETAIRE).toBe("Le racine du milieu est très bien aussi");
    expect(R).not.toContain(F.SECOND_REPERE_DU_PROPRIETAIRE);
    expect(R).not.toMatch(/racine|feuille|esquisse \d|« R »|\bdu i\b|sur le i|en biais/i);
    expect(R).not.toMatch(/agence|evolution|évolu|trop proche|copie nettoyée|bordeaux/i);
    const src = fs.readFileSync("src/lib/syna-agent/logo-graphistes.ts", "utf8");
    expect(src).toContain('relireLogo: (logo, esquisse, demande, cle) => texte(cle, "logo", RELECTEUR_DU_LOGO_FINI, demande, RelectureDuLogoSchema, [{ data: logo, label: "logo fini" }, { data: esquisse, label: "esquisse" }]),');
    expect(src).toContain('logo: { input: 3_500, output: 1_500, max: 10_000, modele: "strong" as const, effort: "high" },');
    expect(consigneDeFinalisation(RACINE, PEPINIERE)).toContain(LIGNE_D_EVOLUTION);

    // 2. Les quatre relectures réelles du premier essai de Racine (avant les défauts écrits) : toujours « gardé ».
    const anciens = ["04-relecture-1", "04-relecture-2", "11-relecture-1", "11-relecture-2"].map((n) => F.RelectureDuLogoSchema.parse(JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-racine/esquisse-${n}-verdict.json`, "utf8")).verdict));
    for (const v of anciens) expect(F.raisonsDuRefus(v, RACINE)).toEqual([]);

    // 3. L'essai réel d'exécution (commit 06750e4), verdicts copiés tels quels dans tests/fixtures/relecteur-execution.
    const lu = (n: string) => JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-execution/esquisse-${n}-verdict.json`, "utf8"));
    // Le R bordeaux, gardé à 8 : reste gardé (une note de 8 ne fait jamais refuser).
    const r8 = lu("11-relecture-1");
    expect(r8.garde).toBe(true);
    expect(F.raisonsDuRefus(F.RelectureDuLogoSchema.parse(r8.verdict), RACINE)).toEqual([]);
    // Le second essai de la feuille sur le i (esquisse-04-logo-2), refusé à 7. Le verdict est de l'ancienne forme : il ne
    // sépare pas les finitions. Lu tel quel, ses deux reproches comptent comme graves : refusé, comme ce jour-là.
    const reel = lu("04-relecture-2");
    expect(reel.garde).toBe(false);
    const tel = F.RelectureDuLogoSchema.parse(reel.verdict);
    expect(tel.note).toBe(7);
    expect(tel.finitions).toEqual([]);
    expect(F.raisonsDuRefus(tel, RACINE)).toEqual(reel.raisons);
    // Ce qu'il reproche, mot pour mot : la feuille-point décalée et le haut du i coupé en biais, deux petits défauts de
    // finition (les exemples que le propriétaire a jugés sans gravité, « Le racine du milieu est très bien aussi »). Aucun ne relève d'un défaut grave : le nom est lu exactement (« racine », comparé par le
    // code), l'idée est gardée, pas d'arche, pas de forme cassée, le fond est uni ; le « racíne » n'est qu'un risque de
    // lecture (« peut faire lire »), pas un nom qui se lit autrement de façon évidente.
    const [feuille, coupe] = tel.defauts!;
    expect(feuille).toBe("La feuille est encore décalée vers la droite du « i » : elle se lit moins bien comme le point de la lettre.");
    expect(coupe).toBe("Le haut du « i » est toujours coupé en biais et ressemble à un accent, ce qui peut faire lire « racíne ».");
    expect(feuille).toMatch(/feuille.*décalée/);
    expect(coupe).toMatch(/coupé en biais/);
    expect(coupe).toMatch(/peut faire lire/);
    expect(F.raisonsDuRefus({ ...tel, defauts: [] }, RACINE).filter((x) => !x.startsWith("il n'est pas au niveau"))).toEqual([]);
    // Rangés en finitions, sans changer un mot ni la note : gardé, la note de 7 non comptée, les finitions écrites au compte rendu.
    const range = F.RelectureDuLogoSchema.parse({ ...reel.verdict, defauts: [], finitions: reel.verdict.defauts });
    expect(range.finitions).toEqual(reel.verdict.defauts);
    expect(range.note).toBe(7);
    expect(F.raisonsDuRefus(range, RACINE)).toEqual([]);
    expect(F.noteEcartee(range)).toMatch(/^note de 7\/10 non comptée : elle ne tenait qu'à de petites finitions/);
    expect(F.finitionsNotees(range)).toBe(`petites finitions notées, sans refus : ${feuille} ; ${coupe}`);

    // 4. De bout en bout : un logo qui n'a que des finitions est gardé du premier coup, sans reprise, finitions au compte rendu.
    const TEXTE_R = `Transforme cette esquisse en véritable logo contemporain pour ${RACINE}, ${PEPINIERE}. Conserve l'idée centrale : une feuille tient lieu de point sur le i. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;
    const finir = async (suite: any[]) => {
      const envoyes: string[] = [], studio: boolean[] = [];
      const r = await finaliserUneEsquisse({
        rediger: async () => ({ idee_centrale: "une feuille sur le i", texte: TEXTE_R }),
        finaliser: async (_j, t) => { envoyes.push(t); studio.push(chargeDuStudio()); return png(); },
        relire: async () => suite.shift(),
        detourer: async (p) => ({ ok: true, png: p }),
      }, { nom: RACINE, metier: PEPINIERE, esquisse: await png() });
      return { r, envoyes, studio };
    };
    const garde = await finir([range]);
    expect(garde.r.ok).toBe(true);
    expect(garde.envoyes).toEqual([TEXTE_R]);
    expect(garde.r.notes.join(" | ")).toContain(`logo 1 : petites finitions notées, sans refus : ${feuille} ; ${coupe}`);
    // 5. Un défaut grave, avec une note sous 8, fait toujours refuser : refait une fois, à la charge du Studio, le défaut
    //    et les finitions dans les corrections ; jamais un troisième essai.
    const grave = "le « c » est mal fermé et se lit comme un « e »";
    const refait = await finir([{ ...range, note: 6, defauts: [grave], finitions: ["la feuille est un peu haute"] }, { ...range, note: 9, finitions: [] }]);
    expect(refait.r.ok).toBe(true);
    expect(refait.envoyes[1]).toBe(`Corrige uniquement : ${grave} ; la feuille est un peu haute ; garde tout le reste à l'identique.\n\n${TEXTE_R}`);
    expect(refait.studio).toEqual(o.auClient ? [false, false] : [false, true]);
    const deuxFois = await finir([{ ...range, note: 6, defauts: [grave] }, { ...range, note: 6, defauts: [grave] }]);
    expect(deuxFois.r.ok).toBe(false);
    expect(deuxFois.envoyes).toHaveLength(2);
    // 6. L'idée ne fait jamais refuser, même rangée en défaut ou en finition ; une note sous 8 sans rien d'écrit reste un refus.
    const cliche = "un cliché courant du secteur végétal";
    for (const v of [{ defauts: [cliche] }, { defauts: [], finitions: [cliche] }, { defauts: [], finitions: [], pourquoi: cliche }]) expect(F.raisonsDuRefus({ ...tel, note: 5, ...v }, RACINE)).toEqual([]);
    expect(F.raisonsDuRefus({ ...tel, note: 7, defauts: [], finitions: [], pourquoi: "" }, RACINE)).toEqual(["il n'est pas au niveau (7/10, il faut 8)"]);
    // Le nom (comparé par le code), l'idée perdue, la phrase inventée restent des refus, même avec des finitions seulement.
    for (const v of [{ nomLu: "Racines" }, { ideeConservee: false }, { phrase: "Le jardin éternel", phraseDitLeMetier: false }]) expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "", ...v }, RACINE)).toHaveLength(1);
    const choisie = { texte: "PÉPINIÈRE EN LIGNE" };
    expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "PEPINIERE EN LIGNE" }, RACINE, choisie)).toHaveLength(1);
    expect(F.raisonsDuRefus({ ...range, note: 9, phrase: "PÉPINIÈRE EN LIGNE" }, RACINE, choisie)).toEqual([]);
    // 7. Une arche, un médaillon ou un badge rond sont permis (25 novembre 2026) : ni demandés aux relecteurs des logos, ni
    //    une raison d'écarter une esquisse ou de refuser un logo fini, même dans un verdict d'avant qui le dit.
    const E = await import("@/lib/syna-agent/esquisses");
    for (const consigne of [R, E.RELECTEUR_DES_ESQUISSES]) expect(consigne).not.toMatch(/arche|demi-lune|arrondi en arc/i);
    expect(F.raisonsDuRefus(F.RelectureDuLogoSchema.parse({ ...range, note: 9, arche: true }), RACINE)).toEqual([]);
    const v = E.RelectureEsquissesSchema.parse({ esquisses: [{ numero: 1, entiere: true, morceauDeVoisine: false, nomLu: RACINE, arche: true, ok: true, pourquoi: "un badge rond", piste: "un médaillon" }] });
    expect(E.appliquerLaRelecture(RACINE, [{ modele: "m", index: 0, png: Buffer.from("x"), requestId: null }], v, 1).gardees).toHaveLength(1);
    // La règle sans arche reste pour les photos du site.
    expect(fs.readFileSync("src/lib/syna-agent/custom-theme/tenue.ts", "utf8")).toMatch(/sansArche/);
  };
  epreuve("relecteur-du-logo-sans-arche", () => rejeuSansArche());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("relecteur-du-logo-sans-arche-v2", () => rejeuSansArche({ auClient: true }));

  /** Le rejeu de reprise-du-logo-a-partir-du-refuse, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuRepriseDuRefuse = async (o: AuClient = {}) => {
    const F = await import("@/lib/syna-agent/logo-finalisation");
    const RACINE = "Racine", PEPINIERE = "une pépinière qui cultive et vend en ligne des plantes, des arbustes et des jeunes arbres";
    const TEXTE_R = `Transforme cette esquisse en véritable logo contemporain pour ${RACINE}, ${PEPINIERE}. Conserve l'idée centrale : une feuille tient lieu de point sur le i. Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;
    // Les défauts du premier essai de la feuille sur le i (essai réel du 25 novembre 2026 avec le relecteur qui juge
    // l'exécution, branche claude/essais-complets, commit 06750e4), recopiés mot pour mot.
    const DEFAUTS = ["La feuille est trop haute et décalée vers la droite du « i » : on ne la lit plus aussi bien comme le point de la lettre.", "Le haut du « i » est coupé en biais et ressemble à un accent, ce qui peut faire lire « racíne »."];
    const refuse = F.RelectureDuLogoSchema.parse({ nomLu: "racine", ideeConservee: true, phrase: "", phraseDitLeMetier: false, defauts: DEFAUTS, note: 7, pourquoi: "Le logo est propre, garde bien l'esquisse et sa phrase descriptive, sur un fond blanc uni. En revanche, la feuille est trop éloignée du « i » et le haut de la lettre, coupé en biais, brouille l'idée du point." });
    const bien = { ...refuse, note: 9, defauts: [] };
    const teinte = (c: string) => sharp({ create: { width: 300, height: 120, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 200, height: 60, channels: 3, background: c } }, left: 50, top: 30 }]).png().toBuffer();
    const esquisse = await teinte("#6B4E2E");
    const finir = async (suite: any[], o: { detourer?: (p: Buffer) => Promise<any> } = {}) => {
      const envoyes: string[] = [], jointes: Buffer[] = [], dessines: Buffer[] = [], references: Buffer[] = [], studio: boolean[] = [];
      const r = await finaliserUneEsquisse({
        rediger: async () => ({ idee_centrale: "une feuille sur le i", texte: TEXTE_R }),
        finaliser: async (jointe, t) => { envoyes.push(t); jointes.push(jointe); studio.push(chargeDuStudio()); const p = await teinte(["#1F5B2E", "#2E1F5B", "#5B2E1F"][dessines.length]); dessines.push(p); return p; },
        relire: async (_l, reference) => { references.push(reference); return suite.shift(); },
        detourer: o.detourer ?? (async (p) => ({ ok: true, png: p })),
      }, { nom: RACINE, metier: PEPINIERE, esquisse });
      return { r, envoyes, jointes, dessines, references, studio };
    };
    // 1. Refusé pour l'exécution : au premier essai le texte part tel quel, l'esquisse jointe ; à la reprise, le logo refusé
    //    est joint, jamais l'esquisse ; les corrections précises d'abord, puis le texte tel qu'il était ; le relecteur
    //    reçoit toujours l'esquisse ; la reprise est à la charge du Studio.
    const a = await finir([refuse, bien]);
    expect(a.r.ok).toBe(true);
    expect(a.envoyes[0]).toBe(TEXTE_R);
    expect(a.jointes[0].equals(esquisse)).toBe(true);
    expect(a.jointes[1].equals(a.dessines[0])).toBe(true);
    expect(a.jointes[1].equals(esquisse)).toBe(false);
    expect(a.references.map((b) => b.equals(esquisse))).toEqual([true, true]);
    expect(a.envoyes[1]).toBe(`Corrige uniquement : ${DEFAUTS.map((d) => d.replace(/\.$/, "")).join(" ; ")} ; garde tout le reste à l'identique.\n\n${TEXTE_R}`);
    expect(a.envoyes[1].startsWith("Corrige uniquement : ")).toBe(true);
    expect(a.envoyes[1].endsWith(TEXTE_R)).toBe(true);
    expect(a.envoyes[1]).not.toMatch(/À corriger/);
    expect(a.studio).toEqual(o.auClient ? [false, false] : [false, true]);
    // Toutes les raisons du refus deviennent des corrections, sous la même forme stable.
    expect(F.debutDeReprise(["le nom est mal écrit (« Racines » au lieu de « Racine »)", "l'idée de l'esquisse est perdue"])).toBe("Corrige uniquement : le nom est mal écrit (« Racines » au lieu de « Racine ») ; l'idée de l'esquisse est perdue ; garde tout le reste à l'identique.");
    expect(F.debutDeReprise(["il n'est pas au niveau (7/10, il faut 8)"])).toBe("Corrige uniquement : il n'est pas au niveau (7/10, il faut 8) ; garde tout le reste à l'identique.");
    // Les petites finitions notées au premier essai s'ajoutent aux corrections d'une reprise faite pour une autre raison.
    const avecFinitions = await finir([{ ...refuse, ideeConservee: false, defauts: [], finitions: ["la feuille est un peu haute"] }, bien]);
    expect(avecFinitions.envoyes[1]).toBe(`Corrige uniquement : l'idée de l'esquisse est perdue ; la feuille est un peu haute ; garde tout le reste à l'identique.\n\n${TEXTE_R}`);
    // 2. Un fond qui ne se retire pas : refait une fois, à partir du logo refusé, la correction au début.
    let detourages = 0;
    const fond = await finir([bien], { detourer: async (p) => (++detourages === 1 ? { ok: false, why: "le fond ne se retire pas proprement" } : { ok: true, png: p }) });
    expect(fond.r.ok).toBe(true);
    expect(fond.jointes[1].equals(fond.dessines[0])).toBe(true);
    expect(fond.envoyes[1]).toBe(`Corrige uniquement : le fond ne se retire pas proprement ; garde tout le reste à l'identique.\n\n${TEXTE_R}`);
    // 3. Refusé deux fois : pas gardé, jamais un troisième essai ; SINA propose une autre esquisse.
    const deux = await finir([refuse, refuse, bien]);
    expect(deux.r.ok).toBe(false);
    expect(deux.envoyes).toHaveLength(2);
    const { phraseDuLogoNonConstruit } = await import("@/lib/syna-agent/logo-graphistes");
    expect(phraseDuLogoNonConstruit(4, [4, 11])).toMatch(/je ne construis pas cette identité avec lui\. Je te propose une autre esquisse parmi celles que tu as vues \(par exemple la 11\)/);
    // 4. La retouche des couleurs : sa reprise part de la retouche refusée, le relecteur la compare au logo d'origine.
    const origine = await teinte("#000000");
    const vus: { jointes: Buffer[]; dessines: Buffer[]; references: Buffer[]; textes: string[] } = { jointes: [], dessines: [], references: [], textes: [] };
    const suite = [{ ...refuse, defauts: ["le vert déborde sur le contour du R"] }, bien];
    const t = await F.retoucherLesCouleurs({
      rediger: async () => { throw new Error("aucun texte à écrire"); },
      finaliser: async (jointe, x) => { vus.jointes.push(jointe); vus.textes.push(x); const p = await teinte(["#1F5B2E", "#2E1F5B"][vus.dessines.length]); vus.dessines.push(p); return p; },
      relire: async (_l, reference) => { vus.references.push(reference); return suite.shift()!; },
      detourer: async (p) => ({ ok: true, png: p }),
    }, { nom: RACINE, metier: PEPINIERE, logo: origine, demande: "en vert sapin" });
    expect(t.ok).toBe(true);
    expect(vus.jointes[0].equals(origine)).toBe(true);
    expect(vus.jointes[1].equals(vus.dessines[0])).toBe(true);
    expect(vus.references.map((b) => b.equals(origine))).toEqual([true, true]);
    expect(vus.textes[1]).toBe(`Corrige uniquement : le vert déborde sur le contour du R ; garde tout le reste à l'identique.\n\n${F.texteDeRetouche("en vert sapin")}`);
    // La planche de marque garde sa propre reprise (ses raisons à la fin du texte) : rien n'y change.
    expect(fs.readFileSync("src/lib/syna-agent/planche-de-marque.ts", "utf8")).toContain("export const finDeReprise = (raisons: readonly string[]) => `À corriger : ${raisons.join(\" ; \")}.`;");
    expect(fs.readFileSync("src/lib/syna-agent/logo-finalisation.ts", "utf8")).not.toContain("À corriger");
  };
  epreuve("reprise-du-logo-a-partir-du-refuse", () => rejeuRepriseDuRefuse());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("reprise-du-logo-a-partir-du-refuse-v2", () => rejeuRepriseDuRefuse({ auClient: true }));
});

describe("les épreuves de la planche de marque par OpenAI (24 novembre 2026, faux dessinateur et faux relecteur)", async () => {
  const P = await import("@/lib/syna-agent/planche-de-marque");
  const T = await import("@/lib/syna-agent/planche-de-marque-tache");
  const J = await import("@/lib/syna-agent/journey");
  const mp = await import("@/lib/ai/media-providers");
  const { account, project } = await import("./conversation209-fixtures");
  const { saveAsset } = await import("@/lib/library");
  const { chargeDuStudio } = await import("@/lib/billing");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <X,>(fn: () => Promise<X>) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const F = "tests/fixtures/planche-de-marque";
  const TENON = { metier: "une entreprise de menuiserie qui réalise des cuisines et des dressings sur mesure", traits: ["artisanale", "chaleureuse", "précise", "haut de gamme"], emotion: "la vie dans une cuisine sur mesure", site: "marque" as const, appel: "devis" as const, images: ["famille dans sa cuisine sur mesure", "dressing rangé", "gros plan bois / assemblage", "atelier et savoir-faire", "détail de quincaillerie", "lumière naturelle intérieure"], produits: ["cuisines", "dressings", "rangements sur mesure"] };
  const RACINE = { metier: "une pépinière qui cultive et vend en ligne des plantes, des arbustes et des jeunes arbres", traits: ["vivante", "chaleureuse", "généreuse", "naturelle"], emotion: "le plaisir de voir pousser ses plantes", site: "boutique" as const, images: ["plante dans un intérieur lumineux", "jardin qui pousse", "gros plan feuillage / terre / racines", "plante seule en studio ou lifestyle", "pépinière et serres", "mise en pot"], produits: ["plantes d'intérieur", "arbustes", "jeunes arbres"] };
  const bon = (nom: string, mention: string, annee = 2026) => ({ nomLu: nom, logoFidele: true, copyrightLu: `© ${annee} ${nom}`, domaineLu: mention, fautes: [] as string[], promesses: [] as string[], personnes: false, logoFonceSurFondSombre: false, motMaquette: false, copies: [] as string[], note: 9, pourquoi: "Nette." });
  /** Une planche passée par la vraie tâche, avec un faux dessinateur et un faux relecteur (rien n'est payé). */
  async function tache(o: { verdicts: (demande: string, tour: number) => any; domaines?: any; personnes?: boolean; phrase?: string[] }) {
    const u = await account(), pid = project(u, "services") as string;
    const logo = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 256, height: 256, channels: 3, background: "#FFFFFF" } }).png().toBuffer(), name: "logo-fini.png", mime: "image/png", role: "brand-board", origin: "generated", status: "ready" });
    const appels: { texte: string; logo: Buffer; disposition: Buffer; studio: boolean }[] = [];
    const relectures: { demande: string; nbArgs: number; avecPhrase?: boolean }[] = [];
    const ai = {
      valeurs: async () => { throw new Error("aucun appel attendu"); },
      dessiner: async (l: { data: Buffer }, d: { data: Buffer }, texte: string) => { appels.push({ texte, logo: l.data, disposition: d.data, studio: chargeDuStudio() }); return { png: await sharp({ create: { width: 1536, height: 2304, channels: 3, background: "#EEE" } }).png().toBuffer(), recu: null }; },
      relire: async (...a: [Buffer[], Buffer, Buffer, string, string, boolean?]) => { relectures.push({ demande: a[3], nbArgs: a.length, avecPhrase: a[5] }); return o.verdicts(a[3], appels.length); },
    };
    T.plancheDeps.domaines = async () => o.domaines ?? { taken: [], free: ["tenon.fr"], unknown: [], at: 1 };
    T.plancheDeps.annee = () => 2026;
    try {
      const x = { ...route("A"), name: "Tenon" };
      const r = await fr(() => T.plancheDeLaRoute({ ctx: { step: async (_k: string, fn: () => Promise<any>) => fn() }, ai, who: { userId: u.id, projectId: pid }, route: x as never, round: 1, valeurs: { ok: true, valeurs: TENON }, logoAssetId: logo.id, personnes: o.personnes ?? false, ...(o.phrase ? { phrase: o.phrase } : {}) }));
      return { r, appels, logo, relectures };
    } finally { T.plancheDeps.domaines = undefined; T.plancheDeps.annee = undefined; }
  }

  const rejeuOpenAI = async (o: Retrait = {}) => {
    // Les champs exacts des requêtes de preuve, le chemin permis, sans secours.
    const preuve = JSON.parse(fs.readFileSync(`${F}/tenon-requete.json`, "utf8"));
    const { prompt: _p, n, ...reglages } = preuve.champs;
    const { prompt: _q, ...champs } = mp.champsDeLaPlanche("t");
    expect(champs).toEqual({ ...reglages, n: Number(n) });
    expect(champs).toMatchObject({ model: "gpt-image-2.5-sunburst", quality: "xhigh", size: "1536x2304" });
    expect(preuve["image[]"]).toEqual(["logo-tenon.png", "disposition-variante-2.png"]);
    // Le texte de base mot pour mot : Tenon et Racine refaits à l'identique ; seules les six parties changent.
    expect(P.texteDesPreuves("Tenon", TENON)).toBe(fs.readFileSync(`${F}/tenon-prompt.txt`, "utf8"));
    expect(P.texteDesPreuves("Racine", RACINE)).toBe(fs.readFileSync(`${F}/racine-prompt.txt`, "utf8"));
    expect(crypto.createHash("sha256").update(fs.readFileSync("assets/planche-de-marque/disposition.png")).digest("hex")).toBe(P.DISPOSITION.sha256);
    // Un produit absent de la fiche n'entre jamais dans le texte.
    expect(P.controleDesValeurs({ nom: "Tenon", traits: TENON.traits, emotion: "un repas en famille", images: TENON.images.slice(1), produits: ["cuisines", "escaliers"], appel: "devis" }, { nom: "Tenon", metier: TENON.metier, fiche: "Je fais des cuisines.", personnes: true, kind: "services" }).valeurs.produits).toEqual(["cuisines"]);
    // La vraie tâche : image[] = le logo fini, puis la disposition ; le texte des preuves suivi de la phrase des données.
    const { r, appels, logo } = await tache({ verdicts: () => bon("Tenon", "tenon.fr — disponible") });
    expect(appels).toHaveLength(1);
    const { assetData, getAsset } = await import("@/lib/library");
    expect(appels[0].logo.equals(assetData(getAsset(logo.id)!))).toBe(true);
    expect(crypto.createHash("sha256").update(appels[0].disposition).digest("hex")).toBe(P.DISPOSITION.sha256);
    // Depuis le 27 novembre 2026 (ni-logo-compact-ni-logo-empile) : sans les deux lignes du logo empilé et du logo compact.
    const tenon = fs.readFileSync(`${F}/tenon-prompt.txt`, "utf8");
    expect(appels[0].texte.startsWith(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon)).toBe(true);
    expect(r.route.board.planche!.image).toBeTruthy();
  };
  rejeuxPartages.openai = rejeuOpenAI;
  epreuve("planche-de-marque-openai", () => rejeuOpenAI());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("planche-de-marque-openai-v2", () => rejeuOpenAI({ sansCompactNiEmpile: true }));

  epreuve("planche-donnees-verifiees", async () => {
    const libre = await tache({ verdicts: () => bon("Tenon", "tenon.fr — disponible") });
    expect(libre.appels[0].texte.endsWith("écris exactement « tenon.fr — disponible » et « © 2026 Tenon » ; n'ajoute aucune promesse, aucun chiffre ni aucun avis ; aucune personne visible.")).toBe(true);
    const doute = await tache({ domaines: { taken: [], free: [], unknown: ["tenon.fr"], at: 1 }, personnes: true, verdicts: () => bon("Tenon", "tenon.fr — à vérifier") });
    expect(doute.appels[0].texte.endsWith("écris exactement « tenon.fr — à vérifier » et « © 2026 Tenon » ; n'ajoute aucune promesse, aucun chiffre ni aucun avis.")).toBe(true);
    expect(doute.r.route.board.planche).toMatchObject({ statut: "a_verifier", domaine: "tenon.fr", annee: 2026 });
    // Lettre pour lettre : une année fausse, un domaine différent ou « disponible » à la place de « à vérifier » font refaire.
    const faux = await tache({ verdicts: (_d, n) => (n === 1 ? bon("Tenon", "tenon.fr — disponible", 2025) : bon("Tenon", "tenon.com — disponible")) });
    expect(faux.appels).toHaveLength(2);
    expect(faux.appels[1].texte.endsWith("À corriger : le copyright doit être exactement « © 2026 Tenon » (lu : « © 2025 Tenon »).")).toBe(true);
    expect(faux.r.route.board.planche!.image).toBeUndefined();
    expect(P.raisonsDuRefusDeLaPlanche(bon("Tenon", "tenon.fr — disponible"), { nom: "Tenon", annee: 2026, domaine: { domaine: "tenon.fr", statut: "a_verifier" }, personnes: true, animaux: false }).join(" ")).toMatch(/« tenon.fr — à vérifier »/);
  });

  // Les rejeux des deux épreuves remplacées par planche-phrase-par-lignes-et-reprise-qui-part-toujours (essai réel d'Écume,
  // étape 3) : inchangés, rejoués par l'épreuve qui les remplace.
  const rejeuLisible = async (o: AuClient = {}) => {
    const R = P.RELECTEUR_DE_LA_PLANCHE;
    // 1. La consigne : les micro-textes à part, les promesses mesurables seules, le repère mot pour mot, sans image d'essai.
    expect(R).toContain("- fautes : chaque faute d'orthographe ou mot mal écrit dans un texte lisible à taille normale (le nom, les accroches, les titres des blocs, les mentions, le domaine, l'année), recopié ;");
    expect(R).toContain("- microTextes : les micro-textes décoratifs, illisibles à taille normale, que tu ne juges pas : les lignes d'alphabet des spécimens de polices, le petit texte circulaire d'un badge, l'heure de la barre d'état d'un téléphone ; recopiés s'ils sont déformés, jamais mis dans fautes ;");
    expect(R).toContain("un mot qualitatif ordinaire (soigné, sélectionné, conseils, qualité) n'est pas une promesse ;");
    expect(R).toContain("Une planche complète, juste dans ses textes lisibles et soignée vaut 8 ou plus ; un micro-texte décoratif ou un mot qualitatif ne fait jamais descendre la note sous 8.");
    expect(R).toContain("à la question « Ces deux planches te paraissent montrables à un client telles quelles ? », posée devant deux planches dont seuls les alphabets des spécimens, le petit texte circulaire du badge et des mots qualitatifs de réassurance étaient reprochés, le propriétaire du Studio a répondu : « C'est très bien »");
    expect(R).not.toMatch(/meilleures agences|racine|tenon/i);
    const { NOTE_DU_PROPRIETAIRE } = await import("@/lib/syna-agent/note-du-proprietaire");
    expect(NOTE_DU_PROPRIETAIRE).toBe(8);
    // 2. Le code : les micro-textes et les mots qualitatifs écartés ; un texte lisible faux, une promesse mesurable refusent.
    const a = { nom: "Tenon", annee: 2026, domaine: { domaine: "tenon.fr", statut: "disponible" as const }, personnes: false, animaux: false };
    const ok = bon("Tenon", "tenon.fr — disponible");
    for (const f of ["abcdefgljujbirimopootywxyz", "ABCDEFFGIHJLLNMMCCEWWXYZ (alphabet déformé)", "texte du badge déformé", "Texte circulaire illisible", "0-6T (heure de la barre d'état du téléphone)"]) {
      expect(P.microTexteDecoratif(f), f).toBe(true);
      expect(P.raisonsDuRefusDeLaPlanche({ ...ok, fautes: [f] }, a), f).toEqual([]);
    }
    for (const f of ["menuserie", "Tenonn", "Fabriqué a la main"]) expect(P.raisonsDuRefusDeLaPlanche({ ...ok, fautes: [f] }, a).join(" "), f).toMatch(/fautes/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, microTextes: ["abcxyz déformé"] }, a)).toEqual([]);
    for (const p of ["Livraison soignée", "Conseils pratiques", "Emballage soigné", "Plantes de qualité", "Bois sélectionné"]) {
      expect(P.promesseMesurable(p), p).toBe(false);
      expect(P.raisonsDuRefusDeLaPlanche({ ...ok, promesses: [p] }, a), p).toEqual([]);
    }
    for (const p of ["Livraison offerte", "Livraison gratuite", "Livré en 48 h", "Satisfait ou remboursé", "Garantie 10 ans", "4,9/5", "Plus de 2 000 clients", "Avis vérifiés", "Paiement sécurisé", "Le meilleur bois", "-20 % sur tout"]) {
      expect(P.promesseMesurable(p), p).toBe(true);
      expect(P.raisonsDuRefusDeLaPlanche({ ...ok, promesses: [p] }, a).join(" "), p).toMatch(/promesses ou chiffres inventés/);
    }
    // Le nom, l'année et le domaine toujours lettre pour lettre, même avec tout le reste écarté.
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, copyrightLu: "© 2025 Tenon", microTextes: ["x"] }, a).join(" ")).toMatch(/copyright/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, domaineLu: "tenon.com — disponible" }, a).join(" ")).toMatch(/bloc 10/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, nomLu: "Tenom" }, a).join(" ")).toMatch(/nom est mal écrit/);
    // La note : non comptée quand elle ne tenait qu'à ce qui est écarté ; sans rien d'écrit, toujours un refus.
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, note: 7, fautes: ["abcdefghijklmnopq"], promesses: ["Livraison soignée"] }, a)).toEqual([]);
    expect(P.lectureDeLaPlanche({ ...ok, note: 7, promesses: ["Livraison soignée"] }, a).ecartes.join(" | ")).toMatch(/note de 7\/10 non comptée/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, note: 7 }, a)).toEqual(["elle n'est pas au niveau (7/10, il faut 8)"]);
    expect(P.raisonsDuRefusDeLaPlanche({ ...ok, note: 7, promesses: ["Livraison soignée"], copies: ["le harnais"] }, a)).toHaveLength(2);

    // 3. Les verdicts réels de l'essai de Racine (planches-execution, commit 86645c7), copiés tels quels.
    const R26 = { nom: "Racine", annee: 2026, domaine: { domaine: "racine-officiel.fr", statut: "disponible" as const }, personnes: false, animaux: false };
    const reel = (n: string) => JSON.parse(fs.readFileSync(`tests/fixtures/relecteur-planche/planche-${n}-relecture-verdict.json`, "utf8"));
    const lu = (n: string) => P.lectureDeLaPlanche(P.RelectureDeLaPlancheSchema.parse(reel(n).verdict), R26);
    for (const n of ["A-1", "A-2", "B-1", "B-2"]) expect(reel(n).gardee, n).toBe(false); // ce que décidait le code d'avant
    // A-2 (note 7) et B-2 (note 7,5) : ce qu'ils reprochaient, ce sont les alphabets des spécimens, le texte circulaire du
    // badge (A-2), l'heure de la barre d'état (B-2) et des mots qualitatifs ; le nom, le copyright et le domaine sont justes,
    // le logo fidèle, aucune personne, aucune copie : « gardée », la note non comptée et écrite au compte rendu.
    for (const n of ["A-2", "B-2"]) {
      const v = reel(n).verdict;
      expect([v.copyrightLu, v.domaineLu, v.logoFidele, v.personnes, v.copies], n).toEqual(["© 2026 Racine", "racine-officiel.fr — disponible", true, false, []]);
      expect(v.fautes.every((f: string) => P.microTexteDecoratif(f)), n).toBe(true);
      expect(v.promesses.some((p: string) => P.promesseMesurable(p)), n).toBe(false);
      expect(lu(n).raisons, n).toEqual([]);
      expect(lu(n).ecartes.join(" | "), n).toMatch(/note de 7(\.5)?\/10 non comptée/);
    }
    // A-1 : des mains sont visibles sans l'accord du client : toujours « refusée » (avec aussi une faute d'un texte lisible et
    // « Paiement sécurisé », une garantie). B-1 : l'emballage recopié de la disposition : toujours « refusée ».
    expect(reel("A-1").verdict.personnes).toBe(true);
    expect(lu("A-1").raisons).toContain("une personne est visible sans l'accord du client");
    expect(lu("B-1").raisons.join(" ")).toMatch(/éléments recopiés de la disposition/);

    // 4. La reprise unique et la planche refusée deux fois ne changent pas.
    const une = await tache({ verdicts: (_d, n) => (n === 1 ? { ...bon("Tenon", "tenon.fr — disponible"), copies: ["le harnais de la disposition"] } : bon("Tenon", "tenon.fr — disponible")) });
    expect(une.appels.map((x) => x.studio)).toEqual(o.auClient ? [false, false] : [false, true]);
    expect(une.appels[1].texte.endsWith("À corriger : éléments recopiés de la disposition : le harnais de la disposition.")).toBe(true);
    expect(une.r.route.board.planche!.image).toBeTruthy();
    // Une planche aux seuls micro-textes et mots qualitatifs, notée 7 : gardée du premier coup, sans reprise.
    const garde = await tache({ verdicts: () => ({ ...bon("Tenon", "tenon.fr — disponible"), note: 7, fautes: ["abcdefghijklmnopqrstuvwxyz"], promesses: ["Livraison soignée"] }) });
    expect(garde.appels).toHaveLength(1);
    expect(garde.r.route.board.planche!.image).toBeTruthy();
    const deux = await tache({ verdicts: () => ({ ...bon("Tenon", "tenon.fr — disponible"), note: 6 }) });
    expect(deux.appels).toHaveLength(2);
    expect(deux.r.route.board.planche!.image).toBeUndefined();
    expect(deux.r.issues.join(" ")).toMatch(o.auClient ? /je ne te montre pas cette planche, elle n'a pas passé ma relecture, même refaite\. Je peux la refaire : je te dis d'abord ce que ça prend sur ton budget IA du mois\./ : /je ne te montre pas cette planche, elle n'a pas passé ma relecture, même refaite\. Je peux la refaire à ma charge : rien n'est compté sur ton budget\./);
    const j = { keep: [], identities: { list: [{ ...deux.r.route, board: { ...deux.r.route.board, images: { logo: { id: "logoabcd", w: 1, h: 1 } } } }] } };
    expect(J.planchesMontrees(j as never)).toEqual([]);
    expect(J.planchesIncompletes(j as never)).toEqual([{ key: "A", manque: ["planche"] }]);
    const I = await import("@/lib/syna-agent/tools/identity");
    expect(I.finirPlanchesGardees(j as never, ["A"], ["planche"])).toBe(true);
    // Depuis le 30 novembre 2026, finir une planche gardée de côté est compté au client, avec une carte.
    expect(I.devisDesImages(j as never, ["A"], ["planche"])).toMatchObject({ studio: !o.auClient });
  };
  epreuve("relecteur-de-planche-texte-lisible-et-promesses-mesurables", () => rejeuLisible());

  epreuve("planche-refusee-deux-fois-jamais-montree", async () => {
    const une = await tache({ verdicts: (_d, n) => (n === 1 ? { ...bon("Tenon", "tenon.fr — disponible"), copies: ["le harnais de la disposition"] } : bon("Tenon", "tenon.fr — disponible")) });
    expect(une.appels.map((a) => a.studio)).toEqual([false, true]);
    expect(une.appels[1].texte.endsWith("À corriger : éléments recopiés de la disposition : le harnais de la disposition.")).toBe(true);
    expect(une.r.route.board.planche!.image).toBeTruthy();
    const deux = await tache({ verdicts: () => ({ ...bon("Tenon", "tenon.fr — disponible"), note: 6 }) });
    expect(deux.appels).toHaveLength(2);
    expect(deux.r.route.board.planche!.image).toBeUndefined();
    expect(deux.r.issues.join(" ")).toMatch(/je ne te montre pas cette planche, elle n'a pas passé ma relecture, même refaite\. Je peux la refaire à ma charge : rien n'est compté sur ton budget\./);
    const j = { keep: [], identities: { list: [{ ...deux.r.route, board: { ...deux.r.route.board, images: { logo: { id: "logoabcd", w: 1, h: 1 } } } }] } };
    expect(J.planchesMontrees(j as never)).toEqual([]);
    expect(J.planchesIncompletes(j as never)).toEqual([{ key: "A", manque: ["planche"] }]);
    // La reprise, à la charge du Studio, passe par identity.images (images « planche ») ; le choix attend sous deux planches.
    const I = await import("@/lib/syna-agent/tools/identity");
    expect(I.finirPlanchesGardees(j as never, ["A"], ["planche"])).toBe(true);
    expect(I.devisDesImages(j as never, ["A"], ["planche"])).toMatchObject({ studio: true });
  });

  const rejeuPhrase = async (o: Retrait = {}) => {
    const DEUX = ["SAVONNERIE ARTISANALE", "SAVONS · SHAMPOINGS · BAUMES"];
    const lue = (l: string[]) => ({ phrasesLues: [l.join(" / ")] });
    // 1. Le Studio retrouve la phrase choisie pour CE logo fini (par le numéro de son esquisse) ; « aucune » : aucune.
    const g = { logos: [{ numero: 6, assetId: "logo6abcd" }, { numero: 10, assetId: "logo10abcd" }, { numero: 2, assetId: "logo2abcd" }], phrases: { "6": { de: 6, texte: DEUX.join(" / "), lignes: DEUX }, "10": { sienne: true as const, texte: "Le savon à froid" }, "2": { aucune: true as const } } };
    expect([P.phraseDuLogoFini(g, "logo6abcd"), P.phraseDuLogoFini(g, "logo10abcd"), P.phraseDuLogoFini(g, "logo2abcd")]).toEqual([DEUX, ["Le savon à froid"], undefined]);
    // 2. Le texte : la phrase, toutes ses lignes dans l'ordre, posée par le code dans la ligne de la marque ; le reste du
    // texte des preuves mot pour mot (une seule ligne diffère), la phrase des données vérifiées toujours à la toute fin.
    const avec = await tache({ phrase: DEUX, verdicts: () => ({ ...bon("Tenon", "tenon.fr — disponible"), ...lue(DEUX) }) });
    const tenon = fs.readFileSync(`${F}/tenon-prompt.txt`, "utf8"), preuve = (o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon).split("\n"), envoye = avec.appels[0].texte.split("\n");
    expect(envoye.slice(0, preuve.length).filter((l, i) => l !== preuve[i])).toEqual([`- Tenon, ${TENON.metier} : marque artisanale, chaleureuse, précise et haut de gamme. Sa phrase, choisie par le client et écrite sous le logo, en 2 lignes, dans cet ordre : « SAVONNERIE ARTISANALE » puis « SAVONS · SHAMPOINGS · BAUMES » ; c'est aussi son slogan : partout où la planche l'écrit, écris-la exactement, toutes ses lignes dans cet ordre, sans en changer une lettre ni un accent.`]);
    expect(avec.appels[0].texte.endsWith("écris exactement « tenon.fr — disponible » et « © 2026 Tenon » ; n'ajoute aucune promesse, aucun chiffre ni aucun avis ; aucune personne visible.")).toBe(true);
    // L'appel des valeurs ne la voit jamais (sa demande ne la porte pas) ; le contrôle gratuit la retrouve mot pour mot.
    expect(P.demandeDesValeurs({ nom: "Tenon", metier: TENON.metier, fiche: "Je fais des cuisines.", personnes: false, kind: "services" })).not.toMatch(/SAVONNERIE/);
    expect(P.controleDeLaPhrase(avec.appels[0].texte, DEUX)).toEqual([]);
    expect(P.controleDeLaPhrase(avec.appels[0].texte.replace("BAUMES", "BAUME"), DEUX)).toHaveLength(1);
    // 3. Le relecteur la reçoit et dit où il la lit ; juste partout : gardée du premier coup.
    expect(avec.relectures[0]).toMatchObject({ nbArgs: 6, avecPhrase: true });
    expect(avec.relectures[0].demande).toContain("Le client a choisi la phrase écrite sous son logo, en 2 lignes, dans cet ordre : « SAVONNERIE ARTISANALE » puis « SAVONS · SHAMPOINGS · BAUMES ». Elle n'est pas inventée, et ce n'est jamais un micro-texte décoratif");
    expect(avec.r.route.board.planche).toMatchObject({ phrase: DEUX, essais: 1 });
    expect(avec.r.route.board.planche!.image).toBeTruthy();
    // Mal écrite à un endroit (une lettre), ou rangée dans les micro-textes : refusée comme un nom mal écrit, refaite une
    // fois à la charge du Studio avec cette raison.
    const faute = await tache({ phrase: DEUX, verdicts: (_d, n) => ({ ...bon("Tenon", "tenon.fr — disponible"), phrasesLues: n === 1 ? [DEUX.join(" / "), "SAVONNERIE ARTISANALE / SAVONS · SHAMPOOINGS · BAUMES"] : [DEUX.join(" / ")] }) });
    expect(faute.appels.map((a) => a.studio)).toEqual(o.auClient ? [false, false] : [false, true]);
    expect(faute.appels[1].texte.endsWith("À corriger : la phrase choisie par le client est mal écrite (« SAVONNERIE ARTISANALE / SAVONS · SHAMPOOINGS · BAUMES » au lieu de « SAVONNERIE ARTISANALE » / « SAVONS · SHAMPOINGS · BAUMES »).")).toBe(true);
    const a = { nom: "Tenon", annee: 2026, domaine: { domaine: "tenon.fr", statut: "disponible" as const }, personnes: false, animaux: false, phrase: DEUX };
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Tenon", "tenon.fr — disponible"), ...lue(DEUX), microTextes: ["SAVONERIE ARTISANAL (texte circulaire du badge)"] }, a).join(" ")).toMatch(/la phrase choisie par le client est mal écrite/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Tenon", "tenon.fr — disponible"), ...lue(DEUX), fautes: ["SAVONS · SHAMPOING · BAUMES (badge)"] }, a).join(" ")).toMatch(/fautes/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Tenon", "tenon.fr — disponible"), ...lue(["SAVONNERIE ARTISANALE"]) }, a).join(" ")).toMatch(/mal écrite/);
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Tenon", "tenon.fr — disponible") }, a).join(" ")).toMatch(/n'est lue nulle part/);
    // 4. Sans phrase (« aucune » ou rien de choisi) : rien ne change (le texte des preuves, cinq paramètres au relecteur).
    const sans = await tache({ verdicts: () => bon("Tenon", "tenon.fr — disponible") });
    expect(sans.appels[0].texte.startsWith(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon)).toBe(true);
    expect(sans.relectures[0]).toMatchObject({ nbArgs: 5 });
    expect(sans.relectures[0].demande).not.toMatch(/phrase écrite sous son logo|phrasesLues/);
    expect(sans.r.route.board.planche!.phrase).toBeUndefined();
    // 5. Le script d'essai lit la phrase à côté du logo fini de l'étape 2 (esquisse-NN-phrase-du-logo.txt).
    const src = fs.readFileSync("scripts/syna-recette/essai-planches-outil.ts", "utf8");
    expect(src).toContain("`${m[1]}-phrase-du-logo.txt`");
    expect(src).toContain("...(l.phrase ? { phrase: l.phrase } : {}) });");
  };
  epreuve("planche-reprend-la-phrase-du-logo", () => rejeuPhrase());

  // Le rejeu de planche-phrase-par-lignes-et-reprise-qui-part-toujours, remplacée le 26 novembre 2026 par
  // planche-signe-parasite-petite-finition : inchangé, rejoué par l'épreuve qui la remplace.
  const rejeuLignes = async (o: Retrait = {}) => {
    // 1. Tout ce que demandaient les deux épreuves remplacées reste vrai.
    await rejeuLisible(o);
    await rejeuPhrase(o);
    const E = "tests/fixtures/ecume-planches", PH = ["SAVONNERIE ARTISANALE", "BULLES DE SOIN AU NATUREL"];
    const ECUME = { nom: "Écume", annee: 2026, domaine: { domaine: "ecumefrance.fr", statut: "disponible" as const }, personnes: false, animaux: false, phrase: PH };
    // 2. Le verdict réel de la planche A d'Écume (premier essai), copié tel quel : plus aucun des quinze refus faux.
    const brut = JSON.parse(fs.readFileSync(`${E}/planche-A-1-relecture-verdict.json`, "utf8"));
    expect(brut.raisons.filter((x: string) => x.startsWith("la phrase choisie par le client est mal écrite"))).toHaveLength(16);
    const lu = P.lectureDeLaPlanche(P.VerdictRangeDeLaPlancheSchema.parse(brut.verdict), ECUME);
    expect(lu.raisons).toEqual([
      "la phrase choisie par le client est mal écrite (« 09 Sac en tissu : [1re ligne masquée par l'étiquette] / [illisible] AU NATUREL » au lieu de « SAVONNERIE ARTISANALE » / « BULLES DE SOIN AU NATUREL »)",
      "fautes : « Dites-le nous ! (il faut « Dites-le-nous ! ») », « Sac en tissu (bloc 09) : la 2e ligne de la phrase sous le logo est déformée, « BULLES DE SOIN » illisible, la 1re ligne est masquée par l'étiquette »",
      "une personne est visible sans l'accord du client",
      "à retirer, aucune personne ni partie du corps : une main est visible dans l'image de référence « Mousse délicate » alors qu'aucune personne ne doit apparaître",
      "elle n'est pas au niveau (5/10, il faut 8)",
    ]);
    // 3. La forme structurée : seules les lignes comptent ; cachée en partie par un objet, seuls les mots visibles.
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Écume", "ecumefrance.fr — disponible"), copyrightLu: "© 2026 Écume", phrasesLues: [{ emplacement: "01 Logo principal", lignes: PH, cachee: false }, { emplacement: "09 Support", lignes: ["…", "BULLES DE SOIN AU NATUREL"], cachee: true }] }, ECUME)).toEqual([]);
    expect(P.raisonsDuRefusDeLaPlanche({ ...bon("Écume", "ecumefrance.fr — disponible"), copyrightLu: "© 2026 Écume", phrasesLues: [{ emplacement: "09 Support", lignes: ["…", "BULES DE SOIN AU NATUREL"], cachee: true }] }, ECUME).join(" ")).toMatch(/la phrase choisie par le client est mal écrite/);
    const consigne = P.demandeAuRelecteurDeLaPlanche({ ...ECUME, texte: "t" });
    expect(consigne).toContain("Une partie seulement cachée ne va jamais dans fautes.");
    expect(`${consigne}\n${P.RELECTEUR_DE_LA_PLANCHE}`).not.toMatch(/sac|étiquette|tissu|mousse délicate|Dites-le/i);
    // 4. La reprise part toujours : le texte de la reprise réelle de A, puis 30 raisons, sous la taille permise.
    const valeurs = JSON.parse(fs.readFileSync(`${E}/valeurs-du-metier.json`, "utf8")).valeurs;
    const donnees = { nom: "Écume", valeurs, annee: 2026, domaine: ECUME.domaine, personnes: false, phrase: PH };
    // Le texte réel du premier essai, mot pour mot ; depuis le 26 novembre 2026 (essai réel du torréfacteur), la partie
    // « produits » d'une boutique, l'une des six parties du métier, porte en plus la ligne des noms des produits.
    const reel = P.texteAvecLesNomsDesProduits(fs.readFileSync(`${E}/planche-A-1-texte-envoye.txt`, "utf8"), valeurs);
    expect(P.texteDeLaPlanche(donnees)).toBe(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(reel) : reel);
    expect(Buffer.byteLength(fs.readFileSync(`${E}/planche-A-2-texte-envoye.txt`, "utf8"))).toBeGreaterThan(mp.PLANCHE_TEXTE_MAX_OCTETS);
    expect(Buffer.byteLength(P.texteDeLaPlanche({ ...donnees, raisons: lu.raisons }))).toBeLessThanOrEqual(mp.PLANCHE_TEXTE_MAX_OCTETS);
    const trente = Array.from({ length: 30 }, (_x, i) => `fautes : « un long texte relevé numéro ${i} ${"encore ".repeat(20)}»`);
    expect(Buffer.byteLength(P.texteDeLaPlanche({ ...donnees, raisons: trente }))).toBeLessThanOrEqual(mp.PLANCHE_TEXTE_MAX_OCTETS);
    expect(P.TEXTE_DE_LA_PLANCHE_MAX_OCTETS).toBe(mp.PLANCHE_TEXTE_MAX_OCTETS);
    // 5. Chaque planche est indépendante : A en erreur (signalée au Studio, jamais montrée), B faite.
    const signales: string[] = [];
    T.signalement.auStudio = (x) => { signales.push(x.key); };
    try {
      let n = 0;
      const ai = {
        valeurs: async () => { throw new Error("aucun appel attendu"); },
        dessiner: async () => { n += 1; if (n === 1) throw new Error("Texte de la planche trop long : rien n'est envoyé."); return { png: await sharp({ create: { width: 1536, height: 2304, channels: 3, background: "#EEE" } }).png().toBuffer(), recu: null }; },
        relire: async () => ({ ...bon("Tenon", "tenon.fr — disponible") }),
      };
      const u = await account(), pid = project(u, "services") as string;
      const logo = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 256, height: 256, channels: 3, background: "#FFFFFF" } }).png().toBuffer(), name: "logo-fini.png", mime: "image/png", role: "brand-board", origin: "generated", status: "ready" });
      T.plancheDeps.domaines = async () => ({ taken: [], free: ["tenon.fr"], unknown: [], at: 1 });
      T.plancheDeps.annee = () => 2026;
      const faire = (key: string) => fr(() => T.plancheDeLaRoute({ ctx: { step: async (_k: string, fn: () => Promise<any>) => fn() }, ai, who: { userId: u.id, projectId: pid }, route: { ...route(key as never), name: "Tenon" } as never, round: 1, valeurs: { ok: true, valeurs: TENON }, logoAssetId: logo.id, personnes: false }));
      const a = await faire("A"), b = await faire("B");
      expect(a.route.board.planche).toMatchObject({ erreur: true });
      expect(a.route.board.planche!.image).toBeUndefined();
      expect(b.route.board.planche!.image).toBeTruthy();
      expect(signales).toEqual(["A"]);
    } finally { T.signalement.auStudio = undefined; T.plancheDeps.domaines = undefined; T.plancheDeps.annee = undefined; }
    expect(fs.readFileSync("src/lib/syna-agent/brand-chain.ts", "utf8")).toContain("if (!plafond) await T.signalerAuStudio({ userId: p.userId, projectId: p.id, key: x.key, nom: x.name, message, e });");
    // 6. Le script d'essai : planches indépendantes, reprise d'une planche déjà payée, devis de ce chemin.
    const outil = fs.readFileSync("scripts/syna-recette/essai-planches-outil.ts", "utf8"), script = fs.readFileSync("scripts/syna-recette/essai-planches.mts", "utf8");
    expect(outil).toContain("if (erreur instanceof PlafondDeLEssaiAtteint) { res.arret = raisonDeLArret(erreur, `planche ${l.key}`); break; }");
    expect(outil).toContain("reprises.set(T.clesDeLaPlanche.relecture(1, l.key, 1), rep.verdict);");
    expect(outil).toContain("if (dejaEcrites) reprises.set(T.clesDeLaPlanche.valeurs(client.nom), dejaEcrites);");
    expect(script).toContain("process.env[`REPRENDRE_${k}`]");
    const { devisDeLEssai } = await import("../scripts/syna-recette/essai-planches-outil");
    const d = await devisDeLEssai(2, { valeursFaites: true, reprises: [1] });
    expect(d.lignes.filter((l) => l.planche === 1).map((l) => l.charge)).toEqual(o.auClient ? ["client", "client"] : ["Studio", "Studio"]);
    expect(d.lignes.some((l) => l.planche == null)).toBe(false);
  };
  epreuve("planche-phrase-par-lignes-et-reprise-qui-part-toujours", () => rejeuLignes());

  const rejeuSigneParasite = async (o: Retrait = {}) => {
    // 1. Tout ce que demandait l'épreuve remplacée reste vrai.
    await rejeuLignes(o);
    const E2 = "tests/fixtures/ecume-planches-2", PH = ["SAVONNERIE ARTISANALE", "BULLES DE SOIN AU NATUREL"];
    const FAUTE = "Titre SEO (bloc 10) : « Écume – Savonnerie artisanale |´ » — accent parasite après la barre de séparation";
    const texte = fs.readFileSync(`${E2}/planche-A-2-texte-envoye.txt`, "utf8");
    const ECUME = { nom: "Écume", annee: 2026, domaine: { domaine: "ecumefrance.fr", statut: "disponible" as const }, personnes: false, animaux: false, phrase: PH, texte };
    // 2. Le verdict réel de A-2 d'Écume, copié tel quel : refusé pour ce seul accent ; aujourd'hui gardé, la finition notée.
    const brut = JSON.parse(fs.readFileSync(`${E2}/planche-A-2-relecture-verdict.json`, "utf8"));
    expect(brut.gardee).toBe(false);
    expect(brut.raisons).toEqual([`fautes : « ${FAUTE} »`]);
    const v = P.VerdictRangeDeLaPlancheSchema.parse(brut.verdict);
    expect([v.note, v.fautes]).toEqual([8, [FAUTE]]);
    expect(v.pourquoi).toMatch(/montrable/);
    const lu = P.lectureDeLaPlanche(v, ECUME);
    expect(lu.raisons).toEqual([]);
    expect(lu.finitions).toEqual([FAUTE]);
    expect(lu.ecartes).toContain(`petite finition, notée sans refus : « ${FAUTE} »`);
    // 3. Toujours des refus : un accent dans un mot ou collé à un mot, une lettre fausse, un mot mal écrit.
    for (const f of ["Titre SEO (bloc 10) : « Écume – Savonne´rie artisanale » — accent parasite dans le mot", "Titre SEO (bloc 10) : « Écume – Savonnerie artisanale´ » — accent parasite collé au mot", "Titre SEO (bloc 10) : « Écume – Savonerie artisanale |´ » — accent parasite après la barre", "Titre SEO (bloc 10) : « Écume – Savonnerie artisanale | » — lettre en trop et barre parasite"]) expect(P.lectureDeLaPlanche({ ...v, fautes: [f] }, ECUME).raisons.join(" "), f).toMatch(/^fautes : /);
    // Le nom, la phrase du logo, l'adresse et l'année : comparés lettre pour lettre, jamais rangés en finition.
    expect(P.lectureDeLaPlanche({ ...v, nomLu: "Écume´" }, ECUME).raisons.join(" ")).toMatch(/le nom est mal écrit/);
    expect(P.lectureDeLaPlanche({ ...v, copyrightLu: "© 2025 Écume" }, ECUME).raisons.join(" ")).toMatch(/copyright/);
    expect(P.lectureDeLaPlanche({ ...v, domaineLu: "ecumefrance.fr ´ — disponible" }, ECUME).raisons.join(" ")).toMatch(/bloc 10 doit dire exactement/);
    expect(P.lectureDeLaPlanche({ ...v, phrasesLues: [{ emplacement: "slogan", lignes: ["SAVONNERIE ARTISANALE ´", PH[1]], cachee: false }] }, ECUME).raisons.join(" ")).toMatch(/la phrase choisie par le client est mal écrite/);
    for (const f of ["Titre : « Écume ´ » — accent parasite", "Bloc 10 : « ecumefrance.fr ´ — disponible » — accent parasite", "Bloc 10 : « © 2026 Écume . » — point parasite", "Bloc 04 : « SAVONNERIE ARTISANALE ´ » — accent parasite"]) expect(P.signeParasiteIsole(f, ECUME), f).toBeNull();
    // 4. La note sous 8 qui ne tient qu'à des finitions ne compte pas ; avec une autre raison, elle compte.
    expect(P.lectureDeLaPlanche({ ...v, note: 7 }, ECUME).raisons).toEqual([]);
    expect(P.lectureDeLaPlanche({ ...v, note: 7, copies: ["le harnais"] }, ECUME).raisons).toHaveLength(2);
    // 5. La consigne, en termes généraux, sans nom ni exemple d'essai.
    expect(P.RELECTEUR_DE_LA_PLANCHE).toContain(P.PETITE_FINITION_DE_LA_PLANCHE);
    expect(P.PETITE_FINITION_DE_LA_PLANCHE).toMatch(/^Un signe parasite isolé, hors des mots, qui ne change aucun mot \(un accent, un trait, une barre ou un point égaré\) est une petite finition : il ne fait jamais descendre la note sous 8/);
    expect(P.RELECTEUR_DE_LA_PLANCHE).not.toMatch(/écume|savonnerie|SEO|référencement|\|´|séparation|racine|tenon/i);
    // 6. Le script des planches rejuge A-2 à partir de son image et de son verdict déjà payés, sans aucun appel.
    const os = await import("node:os"), path = await import("node:path");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "epreuve-rejuger-"));
    for (const n of ["planche-A-2-relecture-verdict.json", "planche-A-2-texte-envoye.txt", "planche-A-2-relecture-demande.txt", "planche-A-resultat.json", "valeurs-du-metier.json"]) fs.copyFileSync(`${E2}/${n}`, path.join(dir, n));
    fs.writeFileSync(path.join(dir, "planche-A-2-brute.png"), await sharp({ create: { width: 1536, height: 2304, channels: 3, background: "#F4EFE6" } }).png().toBuffer());
    const { rejugerUnePlanche } = await import("../scripts/syna-recette/essai-planches-outil");
    const { ECUME: client } = await import("./clients-d-essai");
    const r = await rejugerUnePlanche({ dossier: dir, key: "A", client });
    expect(r).toMatchObject({ gardee: true, note: 8, raisons: [], finitions: [FAUTE] });
    expect(JSON.parse(fs.readFileSync(path.join(dir, "planche-A-resultat.json"), "utf8")).planche.image).toBeTruthy();
    expect(fs.readFileSync(path.join(dir, "rapport.txt"), "utf8")).toContain("dépense de ce rejugement : 0 € (aucun appel)");
    expect(fs.readFileSync("scripts/syna-recette/essai-planches.mts", "utf8")).toContain("if (process.env.REJUGER?.trim())");
  };
  rejeuxPartages.signeParasite = rejeuSigneParasite;
  epreuve("planche-signe-parasite-petite-finition", () => rejeuSigneParasite());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("planche-signe-parasite-petite-finition-v2", () => rejeuSigneParasite({ sansCompactNiEmpile: true }));
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité des épreuves qu'elle reprend comptées au client.
  epreuve("planche-signe-parasite-petite-finition-v3", () => rejeuSigneParasite({ sansCompactNiEmpile: true, auClient: true }));
});

describe("les épreuves de la planche en vrai (25 novembre 2026, aucun appel)", async () => {
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const mp = await import("@/lib/ai/media-providers");
  const { chargeDuStudio } = await import("@/lib/billing");
  const uni = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();
  const bon = { identique: true, textesLus: [] as string[], logoPresent: false, personne: false, logoFonceSurFondSombre: false, produitFidele: null as boolean | null, texteCoupe: false, note: 9, pourquoi: "" };

  epreuve("vrai-produit-dans-la-planche-en-vrai", async () => {
    // Sa photo jointe là où l'inventaire voit le produit, en dernier, avec la phrase ; jamais ailleurs.
    const inv = (produit: boolean, logo = true) => ({ case: "produit-1", logo, textes: [], produit, personne: false, comprehensible: null, description: "" });
    const a = Buffer.from("a"), l = Buffer.from("l"), ph = Buffer.from("p");
    expect(V.jointesDeLElement({ apercu: a, logo: l, photo: ph, inventaire: inv(true) }).map((j) => j.role)).toEqual(["apercu", "logo", "produit"]);
    expect(V.jointesDeLElement({ apercu: a, logo: l, photo: ph, inventaire: inv(false) }).map((j) => j.role)).toEqual(["apercu", "logo"]);
    expect(V.texteDeLElement({ element: "produit-1", nom: "Aplomb", logo: true, photo: true, personnes: false })).toContain("remplace le produit par celui de la photo jointe, garde la mise en scène à l'identique");
    // La relecture reçoit la photo, compare, et refuse un autre produit.
    const vus: string[] = [];
    const r = await V.refaireLesElements({
      refaire: async () => uni(912, 1088, "#777777"),
      relire: async (_g, items, demande) => { vus.push(...items.flatMap((it) => (it.photo ? [`${it.element}:photo`] : [])), demande); return { images: items.map((it) => ({ case: it.element, ...bon, produitFidele: false })) }; },
    }, { nom: "Aplomb", personnes: false, logo: l, photo: await uni(64, 64, "#222222"), apercus: new Map([["produit-1", await uni(229, 272, "#666666")]]), inventaire: V.InventaireSchema.parse({ cases: [inv(true)], polices: { titres: {}, textes: {} } }), elements: ["produit-1"] });
    expect(vus).toContain("produit-1:photo");
    expect(vus.join(" ")).toMatch(/produit-1 \(photo du produit jointe\)/);
    expect(r.get("produit-1")).toMatchObject({ ok: false });
    expect(r.get("produit-1")!.essais[0].raisons.join(" ")).toMatch(/pas celui de la photo du client/);
    // Sans photo : image d'ambiance, jamais reprise par le site.
    const { photothequeDeLaPlanche } = await import("@/lib/syna-agent/custom-theme/brand");
    expect(photothequeDeLaPlanche({ plancheEnVrai: { elements: [{ element: "produit-1", id: "x", essais: 1, ambiance: true }] } } as never)).toEqual([]);
    expect(V.phraseDuProduitImagine()).toMatch(/« image d'ambiance, ce n'est pas ton produit »\) : ils ne vont jamais sur les emplacements produit de ton site, où « Ta photo ici » attend tes photos/);
    expect(T.produitsImagines({ elements: [{ element: "produit-2", id: "y", essais: 1, ambiance: true }] } as never)).toEqual(["produit-2"]);
  });

  const rejeuEnVraiALIdentique = async (rt: Retrait = {}) => {
    // Les 17 images, leurs tailles des preuves, les champs exacts.
    expect(V.NOMS_DES_ELEMENTS).toHaveLength(17);
    expect(mp.champsDElementDeLaPlanche("t", "1088x1088")).toEqual({ model: "gpt-image-2.5-sunburst", prompt: "t", quality: "high", size: "1088x1088", background: "opaque", output_format: "png", n: 1 });
    for (const n of V.NOMS_DES_ELEMENTS) expect(mp.TAILLES_DE_LA_PLANCHE_EN_VRAI as readonly string[]).toContain(V.ELEMENTS[n].taille);
    // Les cases fixes, empreinte vérifiée.
    expect(crypto.createHash("sha256").update(fs.readFileSync("assets/planche-de-marque/cases.json")).digest("hex")).toBe(V.CASES.sha256);
    // La règle des preuves mot pour mot, plus la ligne ; le logo seulement s'il y est ; les marges des formats larges. La
    // ligne de l'élément porte, depuis le 27 novembre 2026, la phrase des petits textes illisibles (épreuve
    // planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe).
    expect(V.texteDeLElement({ element: "reference-1", nom: "Aplomb", logo: true, photo: false, personnes: true })).toBe(`${V.REGLE_APERCU} ${V.regleDuLogo("Aplomb")} C'est une photo d'ambiance de la marque. ${V.MICRO_TEXTES_EN_VRAI}`);
    expect(V.jointesDeLElement({ apercu: Buffer.from("a"), logo: Buffer.from("l"), photo: null, inventaire: undefined }).map((j) => j.role)).toEqual(["apercu"]);
    expect(V.ligneDeLElement("ouverture-site", true)).toContain("Garde des marges généreuses : aucun texte ne touche les bords.");
    // Les formats : publications recadrées, ouverture réduite, jamais rognée.
    const o = await V.auFormatFinal("ouverture-site", await uni(2048, 768, "#AAAAAA"));
    expect(o.ok && [o.w, o.h]).toEqual([1920, 720]);
    expect((await V.auFormatFinal("ouverture-site", await uni(2048, 1088, "#AAAAAA"))).ok).toBe(false);
    const p = await V.auFormatFinal("publication-9x16", await uni(1088, 1936, "#AAAAAA"));
    expect(p.ok && [p.w, p.h]).toEqual([1080, 1920]);
    // Une reprise à la charge du Studio ; refusée deux fois, pas de fichier (l'aperçu garde sa case).
    const tours: boolean[] = [];
    const r = await V.refaireLesElements({ refaire: async () => { tours.push(chargeDuStudio()); return uni(1024, 912, "#777777"); }, relire: async (_g, items) => ({ images: items.map((it) => ({ case: it.element, ...bon, note: 5 })) }) },
      { nom: "Aplomb", personnes: false, logo: Buffer.alloc(0), photo: null, apercus: new Map([["reference-3", await uni(236, 211, "#555555")]]), inventaire: V.InventaireSchema.parse({ polices: { titres: {}, textes: {} } }), elements: ["reference-3"] });
    expect(tours).toEqual(rt.auClient ? [false, false] : [false, true]);
    expect(r.get("reference-3")).toMatchObject({ ok: false, png: null });
    // La palette mesurée et les polices du catalogue ; les dix versions.
    const past = V.lesCases("animaux").pastilles;
    expect(await C.mesurerLaPalette(await C.plancheDeTest(past, ["#0A4E2B", "#6B8F5A", "#A7C0A0", "#F8F6EE", "#D9B89A"]), past)).toEqual(["#0A4E2B", "#6B8F5A", "#A7C0A0", "#F8F6EE", "#D9B89A"]);
    expect(C.policeDuCatalogue({ nom: "Inter", genre: "sans" }, 400)).toMatchObject({ famille: "Inter", remplacee: false });
    // Depuis le 27 novembre 2026 : huit versions, ni compact ni empilé.
    expect(C.VERSIONS_DU_LOGO).toHaveLength(rt.sansCompactNiEmpile ? 8 : 10);
    // L'assemblage en 3072 × 4608.
    expect(V.TAILLE_EN_VRAI).toEqual({ w: 3072, h: 4608 });
    // Plus de mélange une fois la planche de marque faite.
    expect(V.phraseDuMelangeRefuse()).toMatch(/le mélange de deux identités n'est plus possible/);
    expect(fs.readFileSync("src/lib/syna-agent/tools/identity.ts", "utf8")).toContain("return { ok: false, summary: phraseDuMelangeRefuse()");
  };
  epreuve("planche-en-vrai-a-l-identique", () => rejeuEnVraiALIdentique());

  const rejeuSymboleSeulEtBandeau = async (rt: Retrait = {}) => {
    // 1. Le vrai logo de l'essai : symbole et nom séparés sur le masque d'encre ; le compact, l'icône et le favicon en symbole seul.
    const logo = fs.readFileSync("tests/fixtures/planche-en-vrai/esquisse-11-logo-garde-512.png");
    const sep = await C.separerSymbole(logo);
    expect(sep).toMatchObject({ fiable: true, sens: "dessus" });
    const police = C.policeDuCatalogue({ nom: "Montserrat", genre: "sans" }, 400);
    const bas = C.texteDuBasDuBadge({ ligneDuLogo: "", metierCourt: "les plantes d'intérieur" });
    expect(bas).toBe("plantes d'intérieur");
    expect(C.texteDuBasDuBadge({ ligneDuLogo: "Le bois bien fait", metierCourt: "la menuiserie" })).toBe("Le bois bien fait");
    const v = await C.versionsDuLogo({ logo, separation: sep, couleur: "#5D0126", sombre: "#640B29", clair: "#F7F3EC", monoClair: "#A1B89B", nom: "Aplomb", bas, police });
    expect(v.symboleComplet).toBe(false);
    const sym = await sharp(sep.symbole).metadata();
    if (rt.sansCompactNiEmpile) {
      // Ni logo compact ni logo empilé ; le symbole de la marque est le symbole séparé.
      expect(Object.keys(v.versions)).toEqual([...C.VERSIONS_DU_LOGO]);
      const s2 = await sharp(v.symbole).metadata();
      expect([s2.width, s2.height]).toEqual([sym.width, sym.height]);
    } else {
      const compact = await sharp((v.versions as Record<string, Buffer>)["logo-compact"]).metadata();
      expect([compact.width, compact.height]).toEqual([sym.width, sym.height]);
    }
    const hz = await sharp(v.versions["logo-horizontal"]).metadata();
    expect(hz.width! / hz.height!).toBeGreaterThan(3);
    const bloc = await uni(300, 300, "#0A0A0A");
    expect((await C.separerSymbole(bloc)).fiable).toBe(false);
    // 2. Le symbole seul joint là où l'inventaire ne voit que lui ; sans séparation fiable, rien ; une ancienne réponse garde la règle d'avant.
    const cas = (x: Record<string, unknown>) => V.CaseLueSchema.parse({ case: "reference-6", logo: true, textes: [], produit: false, personne: false, comprehensible: null, description: "", ...x });
    const a = Buffer.from("a"), l = Buffer.from("l"), s = Buffer.from("s");
    expect(V.jointesDeLElement({ apercu: a, logo: l, photo: null, inventaire: cas({ logoVu: "symbole" }), symbole: s }).map((j) => j.role)).toEqual(["apercu", "symbole"]);
    expect(V.jointesDeLElement({ apercu: a, logo: l, photo: null, inventaire: cas({ logoVu: "symbole" }), symbole: null }).map((j) => j.role)).toEqual(["apercu"]);
    expect(V.jointesDeLElement({ apercu: a, logo: l, photo: null, inventaire: cas({}), symbole: s }).map((j) => j.role)).toEqual(["apercu", "logo"]);
    expect(V.texteDeLElement({ element: "reference-6", nom: "Aplomb", logo: false, symbole: true, photo: false, personnes: false })).toContain(V.regleDuSymbole("Aplomb"));
    // 3. Le bandeau : marges blanches rognées avant la relecture, l'image rognée gardée.
    const photo = await sharp({ create: { width: 2304, height: 558, channels: 3, background: "#3A5A40" } }).png().toBuffer();
    const avecMarges = await sharp({ create: { width: 2304, height: 768, channels: 3, background: "#FFFFFF" } }).composite([{ input: photo, left: 0, top: 120 }]).png().toBuffer();
    const relues: number[] = [];
    const r = await V.refaireLesElements({ refaire: async () => avecMarges, relire: async (_g, items) => { for (const it of items) relues.push((await sharp(it.image).metadata()).height!); return { images: items.map((it) => ({ case: it.element, ...bon })) }; } },
      { nom: "Aplomb", personnes: false, logo: Buffer.alloc(0), photo: null, apercus: new Map([["ouverture-planche", await uni(1056, 285, "#3A5A40")]]), inventaire: V.InventaireSchema.parse({ polices: { titres: {}, textes: {} } }), elements: ["ouverture-planche"] });
    expect(relues).toEqual([558]);
    expect(r.get("ouverture-planche")).toMatchObject({ ok: true, w: 2304, h: 558 });
    // Les publications incompréhensibles restent hors du calendrier.
    expect(V.phraseDeLaPublicationIncomprehensible(1)).toMatch(/je ne la mets pas à ton calendrier/);
  };
  epreuve("planche-en-vrai-symbole-seul-et-bandeau-sans-marges", () => rejeuSymboleSeulEtBandeau());
  /**
   * Le rejeu de planche-en-vrai-identique-a-l-apercu, partagé : remplacée le 27 novembre 2026, elle n'est plus rejouée seule ;
   * planche-en-vrai-pas-identique-a-l-apercu-mouture le rejoue en entier, sauf la règle remplacée (`empileDuCode` faux : le logo empilé identique au
   * principal est repris de l'aperçu).
   */
  const rejeuIdentiqueALApercu = async (o: { empileDuCode: boolean } & Retrait) => {
    // Tout ce que demandaient les deux épreuves remplacées reste rejoué.
    await rejeuEnVraiALIdentique(o);
    await rejeuSymboleSeulEtBandeau(o);
    const Fx = "tests/fixtures/ecume-planche-en-vrai";
    const inv = V.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${Fx}/inventaire-reponse.json`, "utf8")));
    const verdictDe = (f: string, n: string) => (JSON.parse(fs.readFileSync(`${Fx}/${f}`, "utf8")) as { verdict: import("@/lib/syna-agent/planche-en-vrai").RelectureDuGroupe }).verdict.images.find((x) => x.case === n)!;
    const demo = fs.readFileSync(`${Fx}/planche-B-gardee.jpg`), cases = V.lesCases("standard").cases;
    const pol = (cle: string, famille: string, poids: number) => ({ cle, famille, fichier: "", poids, handle: `${cle}_n${String(poids)[0]}`, lue: famille, remplacee: false });
    const route = { key: "A", name: "Écume", slogan: "SAVONNERIE / ARTISANALE", palette: { dark: "#C14706" }, board: { planche: { domaine: "ecumefrance.fr", statut: "disponible", annee: 2026 } } } as never;
    // 5. La palette : les codes écrits sur l'aperçu, gardés (écarts de 0,7 à 3,2) ; un code loin de la couleur peinte : la mesure.
    const mesurees = ["#C7470C", "#E37C52", "#F2E1D1", "#AAB599", "#977450"], ecrits = ["#C44912", "#D97A52", "#F6E8DA", "#A7B89B", "#8C6F4E"];
    expect(C.codesEcritsDeLaPalette(V.caseLue(inv, "palette")!.textes)).toEqual(ecrits);
    expect(T.paletteDeLaPlanche(mesurees, inv).hex).toEqual(ecrits);
    expect(C.paletteRetenue(mesurees, ["#C44912", "#2E7D32", "#F6E8DA", "#A7B89B", "#8C6F4E"]).hex[1]).toBe("#E37C52");
    expect(C.paletteRetenue(mesurees, []).hex).toEqual(mesurees);
    expect(C.SEUIL_DU_CODE_ECRIT).toBe(10);
    expect(fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8")).toContain("const retenue = paletteDeLaPlanche(await mesurerLaPalette(demo, cases.pastilles), inventaire);");
    // 1. La police manuscrite de la marque ne sert que dans son spécimen.
    const decor = await uni(V.TAILLE_DEMO.w, V.TAILLE_DEMO.h, "#F6F2EC");
    const entree = (textes: ReturnType<typeof pol>) => ({ demo: decor, boites: new Map([["palette", cases.palette], ["typographies", cases.typographies], ["seo", cases.seo]]), pastilles: V.lesCases("standard").pastilles, images: new Map(), versions: {} as never,
      palette: [{ hex: "#C44912", nom: "Orange Écume", mots: ["Chaleur", "énergie"] }], polices: { titres: pol("poppins", "Poppins", 700), textes }, signature: [], titres: new Map(), encre: "#1C2A24",
      blocs: new Map([["seo", { lignes: ["Titre SEO", "© 2026 Écume"] }]]) as never });
    const a = await C.assemblerLaPlanche(entree(pol("sacramento", "Sacramento", 400))), b = await C.assemblerLaPlanche(entree(pol("inter", "Inter", 400)));
    const zone = async (png: Buffer, q: number[]) => sharp(png).extract({ left: q[0] * 2, top: q[1] * 2, width: (q[2] - q[0]) * 2, height: (q[3] - q[1]) * 2 }).raw().toBuffer();
    expect((await zone(a, cases.palette)).equals(await zone(b, cases.palette))).toBe(true);
    expect((await zone(a, cases.seo)).equals(await zone(b, cases.seo))).toBe(true);
    expect((await zone(a, cases.typographies)).equals(await zone(b, cases.typographies))).toBe(false);
    expect(T.phrasesDesPolices(inv)).toEqual(["Moderne, ronde, accessible.", "Chaleureuse, humaine, naturelle."]);
    // 2. Rien ne s'ajoute sous le logo du haut.
    const t = T.textesDeLaPlanche(inv, route);
    expect(t.haut).toEqual([]);
    expect(t.hautDansLeLogo).toBe(true);
    // 3. Un titre redessiné : aucune encre de l'ancien ne reste dans la bande.
    const { createCanvas } = await import("@napi-rs/canvas");
    const b8 = cases["titre-08"], cv = createCanvas(V.TAILLE_DEMO.w, V.TAILLE_DEMO.h), x = cv.getContext("2d");
    x.fillStyle = "#F6F2EC"; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = "#E00000"; x.font = "800 17px sans-serif"; x.fillText("SITE WEB", b8[0] + 2, b8[1] + 9);
    const t8 = await C.assemblerLaPlanche({ ...entree(pol("sacramento", "Sacramento", 400)), demo: await cv.encode("png"), boites: new Map([["titre-08", b8]]), titres: new Map([["titre-08", "SITE WEB"]]), blocs: new Map() as never });
    const { data, info } = await sharp(t8).extract({ left: b8[0] * 2 - 20, top: b8[1] * 2 - 30, width: (b8[2] - b8[0]) * 2 + 60, height: (b8[3] - b8[1]) * 2 + 50 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let rouges = 0; for (let i = 0; i < info.width * info.height; i++) if (data[i * 3] > 150 && data[i * 3 + 1] < 90 && data[i * 3 + 2] < 90) rouges++;
    expect(rouges).toBe(0);
    // 4. Le bloc 01 du vrai logo 10 : sans symbole séparable, les quatre cases reprises de l'aperçu ; l'horizontal avec sa phrase.
    const det = await (await import("@/lib/syna-agent/brand-images")).logoDetoure(fs.readFileSync(`${Fx}/esquisse-10-logo-garde-512.png`), "#C14706");
    const logo = det.ok ? det.png : Buffer.alloc(0), sep = await C.separerSymbole(logo);
    expect(sep.fiable).toBe(false);
    const d = await V.decouperLesApercus(demo, "standard");
    const v = await C.versionsDuLogo({ logo, separation: sep, couleur: "#C44912", sombre: "#C44912", clair: "#F6E8DA", monoClair: "#A7B89B", nom: "Écume", bas: "SAVONNERIE ARTISANALE", police: T.POLICE_DU_BADGE, tuiles: d.apercus });
    // La règle remplacée le 27 novembre 2026 : le logo empilé identique au principal est désormais repris de l'aperçu.
    // Et, depuis le 27 novembre 2026, ni logo compact ni logo empilé : l'icône, le favicon et le badge seuls.
    expect([...v.depuisLApercu].sort()).toEqual(o.sansCompactNiEmpile ? ["badge", "favicon", "icone"] : o.empileDuCode ? ["badge", "favicon", "icone", "logo-compact"] : ["badge", "favicon", "icone", "logo-compact", "logo-empile"]);
    expect(await C.separerLaPhrase(logo)).not.toBeNull();
    // 6. La zone d'une case et l'heure du téléphone, sur les verdicts réels.
    expect(d.boites.get("publication-4x5")![1]).toBeGreaterThan(V.bandesDesTitres("standard").get("titre-07")![3]);
    expect(V.raisonsDuRefusEnVrai(verdictDe("publications-1-verdict.json", "publication-9x16"), { inventaire: V.caseLue(inv, "publication-9x16"), personnes: false, photo: false, deborde: true })).toEqual([]);
    const portrait = V.raisonsDuRefusEnVrai(verdictDe("publications-2-verdict.json", "publication-4x5"), { inventaire: V.caseLue(inv, "publication-4x5"), personnes: false, photo: false, deborde: true });
    expect(portrait).toEqual(["un texte est coupé ou collé au bord", "sa fidélité n'est pas au niveau (7/10, il faut 8)"]);
    expect(V.raisonsDuRefusEnVrai(verdictDe("site-2-verdict.json", "site-telephone"), { inventaire: V.caseLue(inv, "site-telephone"), personnes: false, photo: false })).toEqual([]);
    // Le réassemblage d'un essai, par le script, sans appel ; le devis de la reprise.
    const src = fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai.mts", "utf8") + fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai-outil.ts", "utf8");
    expect(src).toContain("T.plancheEnVraiParLeCode(");
    expect(src).toContain("T.reprendreDesCasesEnVrai(");
    expect(src).toContain("process.env.REASSEMBLER");
    expect(T.devisDUneReprise(["publication-4x5", "emballage"]).maxMicro).toBeGreaterThan(0);
    // Les retouches gratuites : le recalage élargi (la story ne cache plus le sous-titre du bloc 07, le portrait n'est plus coupé).
    const story = d.boites.get("publication-9x16")!;
    expect(story[0] - cases["publication-9x16"][0]).toBeGreaterThanOrEqual(30);
    expect(d.boites.get("publication-4x5")![2]).toBeGreaterThanOrEqual(1328);
    // Le fond de l'aperçu gardé : une ombre douce n'est pas de l'encre, l'orange du logo l'est.
    expect(C.estEncre(0xC8, 0xBC, 0xAE, [0xF6, 0xEB, 0xDD], 40)).toBe(false);
    expect(C.estEncre(0xC4, 0x49, 0x12, [0xF6, 0xEB, 0xDD], 40)).toBe(true);
    // Les trois mots de chaque couleur.
    expect(C.lignesDesMots(createCanvas(10, 10).getContext("2d"), ["Chaleur", "énergie", "bienveillance"], C.fonteDeMiseEnPage(23, 400), 211).join(" ")).toBe("Chaleur, énergie, bienveillance");
    // Le site en une seule image, à la place des deux images séparées ; le rognage au contenu.
    const ev = { key: "B", demo: "d", logo: "l", laquelle: "standard", at: 1, planche: { id: "pl", w: 3072, h: 4608 }, logos: [], palette: [], symboleComplet: false, publications: [], issues: [], notes: [], siteEntier: { id: "site", w: 1698, h: 940 },
      elements: V.NOMS_DES_ELEMENTS.map((n) => ({ element: n, id: `id-${n}`, essais: 1 })) } as never;
    expect(V.imagesMontrees(ev).map((m) => m.element).filter((e) => e.startsWith("site"))).toEqual(["site"]);
    expect(Object.keys((await import("@/lib/syna-agent/brand-zip")).fichiersDeLaMarque(ev, "Écume", (id) => Buffer.from(id), () => null))).toContain("images/site-ordinateur-et-telephone.png");
    const cadre = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#F6F2EC" } }).composite([{ input: await uni(150, 120, "#30485A"), left: 100, top: 80 }]).png().toBuffer();
    expect([(await sharp(await C.rognerAuContenu(cadre, 6)).metadata()).width, (await sharp(await C.rognerAuContenu(cadre, 6)).metadata()).height]).toEqual([162, 132]);
    expect(fs.readFileSync("src/components/studio/tab-marque.tsx", "utf8")).toContain('className="columns-2 gap-3 md:columns-3 lg:columns-4" data-brand-envrai-images');
    expect(T.devisDesLogosEnHd().maxMicro).toBeGreaterThan(0);
  };
  rejeuxPartages.identiqueALApercu = rejeuIdentiqueALApercu;
  epreuve("planche-en-vrai-identique-a-l-apercu", () => rejeuIdentiqueALApercu({ empileDuCode: true }));
});

describe("les épreuves du texte sous le nom sur plusieurs lignes (essai d'Écume)", async () => {
  const E = await import("@/lib/syna-agent/esquisses");
  const P = await import("@/lib/syna-agent/phrase-sous-le-nom");
  const F = await import("@/lib/syna-agent/logo-finalisation");
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const { phrasesDites } = await import("@/lib/syna-agent/tools/logo");
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const NOM = "Écume", METIER = "une savonnerie artisanale qui vend en ligne des savons solides, des shampoings solides et des baumes";
  const L1 = "SAVONNERIE ARTISANALE", L2 = "SAVONS · SHAMPOINGS · BAUMES", DEUX = `${L1} / ${L2}`;
  const TEXTE = `Transforme cette esquisse en véritable logo contemporain pour ${NOM}, ${METIER}. Conserve l'idée centrale : un galet. Écris en petit sous le nom : « ${L1} », puis « ${L2} ». Fais évoluer cette idée vers une identité plus aboutie et plus distinctive. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif`;

  epreuve("phrase-sous-le-nom-toutes-ses-lignes", async () => {
    // 1. Le relevé : toutes les lignes, dans l'ordre ; une réponse d'avant se lit encore ; chaque ligne contrôlée.
    expect(E.RELECTEUR_DES_ESQUISSES).toContain("TOUT le texte écrit sous le nom, ligne par ligne, dans l'ordre");
    const c = [0, 1, 2].map((i) => ({ modele: "m", index: i, png: Buffer.from("x"), requestId: null }));
    const lu = (numero: number, phraseSousLeNom: unknown) => ({ numero, entiere: true, morceauDeVoisine: false, nomLu: NOM, arche: false, ok: true, pourquoi: "", piste: `p${numero}`, phraseSousLeNom, phraseBienEcrite: true });
    const a = E.appliquerLaRelecture(NOM, c, E.RelectureEsquissesSchema.parse({ esquisses: [lu(1, [L1, L2]), lu(2, L1), lu(3, [L1, "SAVONS · BAUMMMES"])] }), 1);
    expect(a.gardees.map((g) => g.phrase)).toEqual([{ texte: DEUX, lignes: [L1, L2], ok: true }, { texte: L1, ok: true }, expect.objectContaining({ ok: false })]);
    // 2. Le choix : toutes les lignes, une seule, ou la sienne avec « / », mot pour mot.
    const esquisses = [{ numero: 1, assetId: "a1", modele: "m", piste: "", tour: 1, recherche: 1, requestId: null, phrase: a.gardees[0].phrase }, { numero: 2, assetId: "a2", modele: "m", piste: "", tour: 1, recherche: 1, requestId: null }];
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 2], phrasesDites({ 2: 1 }), []))).toEqual({ ok: true, phrases: { 2: { de: 1, texte: DEUX, lignes: [L1, L2] } } });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 2], phrasesDites({ 2: "1:1" }), []))).toEqual({ ok: true, phrases: { 2: { de: 1, texte: L1 } } });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 2], [{ logo: 2, texte: DEUX }], [`Je veux ${DEUX}`]))).toMatchObject({ ok: true, phrases: { 2: { sienne: true, lignes: [L1, L2] } } });
    expect(await fr(() => G.controleDesPhrases({ esquisses }, [1, 2], [{ logo: 2, texte: DEUX }], [`Je veux ${L1}`]))).toMatchObject({ ok: false });
    // 3. La finalisation : les lignes exactes, dans l'ordre ; chacune contrôlée mot pour mot.
    const voulue = P.phraseVoulue({ de: 1, texte: DEUX, lignes: [L1, L2] })!;
    expect(F.ligneDeLaPhrase(voulue)).toContain(`dans cet ordre, chacune sur sa ligne, « ${L1} » puis « ${L2} »`);
    expect(F.controleDuTexte(TEXTE, NOM, METIER, voulue)).toEqual([]);
    expect(F.controleDuTexte(TEXTE.replace(`, puis « ${L2} »`, ""), NOM, METIER, voulue)).toHaveLength(1);
    // 4. La relecture : jamais « inventée » ; chaque ligne lettre pour lettre.
    const bien = { nomLu: NOM, ideeConservee: true, arche: false, phrase: DEUX, phraseDitLeMetier: false, note: 9, pourquoi: "" };
    expect(F.raisonsDuRefus(bien, NOM, voulue)).toEqual([]);
    for (const phrase of [L1, `${L1} / SAVONS · SHAMPOINGS`, `${DEUX} / DEPUIS 1998`, `${L2} / ${L1}`, ""]) expect(F.raisonsDuRefus({ ...bien, phrase }, NOM, voulue), phrase).toHaveLength(1);
    expect(F.raisonsDuRefus({ ...bien, phrase: L1 }, NOM, voulue).join(" ")).not.toMatch(/inventée/);
  });

});

describe("l'épreuve des 12 esquisses toujours correctes (essai d'Écume)", async () => {
  const E = await import("@/lib/syna-agent/esquisses");
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const { MODELES_DE_RECHERCHE, demandeDeRecherche } = await import("@/lib/syna-agent/logo-recherche");
  const { jetonsDeSortieGptImage } = await import("@/lib/ai/media-providers");
  const { chargeDuStudio: chargeDuStudioDesEsquisses } = await import("@/lib/ai/trace");
  const metier = { metier: "une savonnerie artisanale qui vend en ligne des savons solides", court: "la savonnerie artisanale", piste: "savoir-faire" as const };
  const dessin = (cx: number, cy: number) => [
    { input: { create: { width: 80, height: 80, channels: 3 as const, background: "#E0703A" } }, left: cx - 40, top: cy - 100 },
    ...Array.from({ length: 5 }, (_v, i) => ({ input: { create: { width: 44, height: 80, channels: 3 as const, background: "#1F3D5B" } }, left: cx - 150 + i * 62, top: cy + 10 })),
  ];
  const planche = () => sharp({ create: { width: 1536, height: 1024, channels: 3, background: "#FFFFFF" } }).composite([0, 1].flatMap((r) => [0, 1, 2].flatMap((c) => dessin(256 + c * 512, 256 + r * 512)))).png().toBuffer();
  const faux = (ecarter: (tour: number, modele: string, index: number) => boolean) => {
    const appels: { quoi: string; modele?: string; tour: number; studio: boolean; prompt?: string }[] = [];
    // Qui paie chaque appel, lu sur le vrai moteur (depuis le 30 novembre 2026, le parcours ne pose plus de charge du Studio).
    const studio = () => chargeDuStudioDesEsquisses();
    const parTour = new Map<number, string[]>();
    const d: import("@/lib/syna-agent/esquisses").RechercheDeps = {
      planche: async (modele, prompt, tour) => { appels.push({ quoi: "planche", modele, tour, studio: studio(), prompt }); parTour.set(tour, [...(parTour.get(tour) ?? []), modele]); return { png: await planche(), requestId: null, usage: null, coutMicro: 1 }; },
      relire: async (images, nom, tour) => {
        appels.push({ quoi: "relecture", tour, studio: studio() });
        const ms = [...(parTour.get(tour) ?? [])].sort((x, y) => (MODELES_DE_RECHERCHE as readonly string[]).indexOf(x) - (MODELES_DE_RECHERCHE as readonly string[]).indexOf(y));
        return { esquisses: images.map((_b, i) => ({ numero: i + 1, entiere: true, morceauDeVoisine: false, nomLu: ecarter(tour, ms[Math.floor(i / 6)], i % 6) ? "Ecum" : nom, ok: true, pourquoi: "", piste: `piste ${tour}-${i + 1}` })) };
      },
    };
    return { d, appels };
  };

  /** Le rejeu de douze-esquisses-toujours-correctes, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuDouzeEsquisses = async (o: AuClient = {}) => {
    // Deux écartées sur la planche 2.5 : une nouvelle planche 2.5 seulement, la demande exacte suivie de « Évite ces
    // pistes déjà présentées », relue, à la charge du Studio ; 12 montrées, 6 et 6.
    const t = faux((tour, modele, i) => tour === 1 && modele === "gpt-image-2.5-sunburst" && (i === 1 || i === 4));
    const r = await E.rechercheDesEsquisses(t.d, { nom: "Écume", metier });
    expect(r.complete).toBe(true);
    expect(r.esquisses).toHaveLength(E.ESQUISSES_MONTREES);
    expect(E.ESQUISSES_MONTREES).toBe(12);
    expect(r.correctesDesLesPlanches).toBe(10);
    expect(r.remplacees.map((x) => [x.modele, x.index + 1])).toEqual([["gpt-image-2.5-sunburst", 2], ["gpt-image-2.5-sunburst", 5]]);
    const remplacement = t.appels.filter((a) => a.tour === 2);
    expect(remplacement.map((a) => [a.quoi, a.modele ?? null, a.studio])).toEqual([["planche", "gpt-image-2.5-sunburst", !o.auClient], ["relecture", null, !o.auClient]]);
    expect(remplacement[0].prompt!.startsWith(`${demandeDeRecherche({ nom: "Écume", metier })} Évite ces pistes déjà présentées : `)).toBe(true);
    for (const m of MODELES_DE_RECHERCHE) expect(r.esquisses.filter((e) => e.modele === m)).toHaveLength(6);
    // La façon la moins chère : une planche de six (1536 × 1024) produit moins de jetons qu'une seule esquisse carrée.
    for (const m of MODELES_DE_RECHERCHE) expect(jetonsDeSortieGptImage(m, "1536x1024", "medium")!).toBeLessThan(jetonsDeSortieGptImage(m, "1024x1024", "medium")!);
    // La borne : au plus trois tours ; atteinte, la recherche est incomplète et rien n'est montré.
    const b = faux((_tour, modele) => modele === "gpt-image-2.6-flare");
    const rb = await E.rechercheDesEsquisses(b.d, { nom: "Écume", metier });
    expect(E.REMPLACEMENTS_MAX).toBe(3);
    expect(rb.complete).toBe(false);
    expect(rb.tours).toBe(3);
    expect(rb.esquisses).toEqual([]);
    expect(rb.contact).toBeNull();
    expect(b.appels.filter((a) => (o.auClient ? a.tour > 1 && !a.studio : a.studio))).toHaveLength(6);
    // La borne du Studio de la tâche couvre les trois tours de remplacement et la réécriture du métier.
    const d = G.devisDeLaRecherche(), sans = G.devisDeLaRecherche({ metier: false });
    // Depuis le 30 novembre 2026 : le plafond de la tâche (celui du client) les couvre, avec le premier passage.
    expect(o.auClient ? d.maxMicro : d.studioMaxMicro).toBeGreaterThanOrEqual((o.auClient ? 4 : 3) * d.repriseMicro + (d.maxMicro - sans.maxMicro) - (o.auClient ? 2 : 0));
    // La tâche du parcours s'arrête en erreur du Studio (jamais un message au client) quand la recherche est incomplète.
    const tache = fs.readFileSync("src/lib/syna-agent/logo-graphistes-tache.ts", "utf8");
    expect(tache).toContain("if (!r.complete) throw new PermanentError(");
    // Le script d'essai écrit le vrai résultat et les écartées sur la planche complète.
    const O = await import("../scripts/syna-recette/essai-esquisses-outil");
    expect(O.compteEnTexte({ voulues: 12, correctesDesLesPlanches: 10, remplacees: 2, toursDeRemplacement: 1, complete: true, lesquelles: [{ modele: "gpt-image-2.5-sunburst", case: 2, raison: "nom mal écrit : « Ecum »" }] })).toEqual([
      "Vrai résultat : 10 esquisse(s) correcte(s) sur 12 dès les deux planches.", `Remplacées : 2 (en 1 tour(s) de remplacement, ${o.auClient ? "comptés au client" : "à la charge du Studio"}).`, "- planche gpt-image-2.5-sunburst, case 2 : nom mal écrit : « Ecum »"]);
    const src = fs.readFileSync("scripts/syna-recette/essai-esquisses-outil.ts", "utf8");
    expect(src).toContain('ecrireFichier("esquisses.json", json({ nom: CLIENT.nom, metier, compte: res.compte,');
    expect(src).toContain('ecrireFichier("planche-contact-complete.png", await plancheContactComplete(cases))');
  };
  epreuve("douze-esquisses-toujours-correctes", () => rejeuDouzeEsquisses());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité comptées au client.
  epreuve("douze-esquisses-toujours-correctes-v2", () => rejeuDouzeEsquisses({ auClient: true }));
});

describe("l'épreuve de la planche en vrai identique en visuel (essai d'Écume, 26 novembre 2026, aucun appel)", async () => {
  const PM = await import("@/lib/syna-agent/planche-de-marque");
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const { BoardSchema } = await import("@/lib/syna-agent/brand-board");
  const { runWithLang } = await import("@/lib/i18n-server");
  const F2 = "tests/fixtures/ecume-planches-2";

  /**
   * Le rejeu de planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu, partagé : remplacée le 27 novembre 2026, elle n'est plus rejouée seule ;
   * planche-en-vrai-pas-identique-a-l-apercu-mouture le rejoue en entier, sauf la règle remplacée (`policeNommeeRemplacee` faux).
   */
  const rejeuFinitionsEtPolice = async (o: { policeNommeeRemplacee: boolean }) => {
    // 1. La finition de A-2, notée au verdict réel, voyage avec la planche gardée.
    const texte = fs.readFileSync(`${F2}/planche-A-2-texte-envoye.txt`, "utf8");
    const v = PM.VerdictRangeDeLaPlancheSchema.parse(JSON.parse(fs.readFileSync(`${F2}/planche-A-2-relecture-verdict.json`, "utf8")).verdict);
    const { finitions } = PM.lectureDeLaPlanche(v, { nom: "Écume", annee: 2026, domaine: { domaine: "ecumefrance.fr", statut: "disponible" }, personnes: false, animaux: false, phrase: ["SAVONNERIE ARTISANALE", "BULLES DE SOIN AU NATUREL"], texte });
    expect(finitions).toHaveLength(1);
    expect(BoardSchema.shape.planche.parse({ logo: "lg01", domaine: "ecumefrance.fr", statut: "disponible", annee: 2026, essais: 2, at: 1, finitions })!.finitions).toEqual(finitions);
    expect(fs.readFileSync("src/lib/syna-agent/planche-de-marque-tache.ts", "utf8")).toContain("...(dernier.finitions?.length ? { finitions: dernier.finitions } : {})");
    // 2. Le bloc 10 juste, avec la finition notée : redessiné par le code, l'accent « ´ » n'y est plus ; sans elle, le décor gardé.
    const route = (pl: Record<string, unknown> = {}) => ({ key: "A", name: "Écume", slogan: "", palette: {}, board: { planche: { image: { id: "pl", w: 1536, h: 2304 }, logo: "lg", domaine: "ecumefrance.fr", statut: "disponible", annee: 2026, essais: 2, at: 1, ...pl } } }) as any;
    const inv = (cases: Record<string, string[]>) => V.InventaireSchema.parse({ cases: Object.entries(cases).map(([c, textes]) => ({ case: c, textes })), polices: { titres: { nom: "Playfair Display", genre: "serif" }, textes: { nom: "Montserrat", genre: "sans" } } });
    const juste = ["Écume – Savonnerie artisanale", "ecumefrance.fr — disponible", "© 2026 Écume"];
    expect(T.textesDeLaPlanche(inv({ seo: juste }), route()).blocs.get("seo")).toBeNull();
    for (const seo of [juste, ["Écume – Savonnerie artisanale |´", ...juste.slice(1)], juste.slice(1), []]) {
      const bloc = T.textesDeLaPlanche(inv({ seo }), route({ finitions })).blocs.get("seo")!;
      expect(bloc.lignes.join(" "), seo.join(" / ")).not.toMatch(/´/);
      expect(bloc.lignes).toEqual(expect.arrayContaining(juste));
    }
    // À l'inventaire seulement, et dans les autres textes écrits par le code : nettoyés aussi ; la ponctuation reste.
    const t = T.textesDeLaPlanche(inv({ seo: ["Écume – Savonnerie artisanale |´", ...juste.slice(1)], ton: ["Douce ´"], haut: ["Planche ¨"] }), route());
    expect([t.blocs.get("seo")!.lignes, t.blocs.get("ton"), t.haut]).toEqual([juste, { lignes: ["Douce"] }, ["Planche"]]);
    expect(PM.nettoyerLesSignesIsoles("Dites-le-nous !")).toBe("Dites-le-nous !");
    expect(PM.nettoyerLesSignesIsoles("Écume | Savonnerie")).toBe("Écume | Savonnerie");
    // 3. La police suit l'aperçu : B d'Écume, « Nunito » montrée en manuscrite (verdict réel de B-2).
    expect(JSON.parse(fs.readFileSync(`${F2}/planche-B-2-relecture-verdict.json`, "utf8")).verdict.pourquoi).toContain("la police « Nunito » est présentée en écriture manuscrite");
    const p = C.policeDuCatalogue({ nom: "Nunito", genre: "manuscrite" }, 400);
    expect(p).toMatchObject({ famille: "Dancing Script", remplacee: true, pourquoi: "genre", lue: "Nunito" });
    expect(C.genreDu(p.cle)).toBe("manuscrite");
    expect(await runWithLang({ ui: "fr", content: "fr" }, async () => V.phraseDeLaPoliceRemplacee(p.lue, p.famille, p.genreLu))).toContain("la police nommée « Nunito » était montrée en écriture manuscrite");
    expect(fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8")).toContain('p.pourquoi === "genre" ? phraseDeLaPoliceRemplacee(p.lue, p.famille, p.genreLu)');
    // Le genre concorde : rien ne change ; absente du catalogue : la phrase d'avant.
    expect(C.policeDuCatalogue({ nom: "Nunito", genre: "sans" }, 400)).toMatchObject({ cle: "nunito", remplacee: false });
    expect(C.policeDuCatalogue({ nom: "Abril Fatface", genre: "serif" }, 400)).toMatchObject({ remplacee: false });
    expect(await runWithLang({ ui: "fr", content: "fr" }, async () => V.phraseDeLaPoliceRemplacee("Helvetica Neue", "Inter"))).toBe("La police « Helvetica Neue » de ta planche n'est pas dans le catalogue du Studio : j'ai pris la plus proche, « Inter ».");
    // 4. Le choix de l'inventaire, dans le même appel : la liste des polices du catalogue par genre, des noms seulement.
    const liste = C.catalogueDesPolicesParGenre();
    expect(fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8")).toContain("demandeDeLInventaire(nom, catalogueDesPolicesParGenre())");
    expect(V.INVENTAIRE_SYSTEM).toContain("procheDuCatalogue");
    expect(liste).not.toMatch(/écume|savonnerie|racine|tenon|nunito montr/i);
    // Retenu s'il est au catalogue et dans le genre lu ; sinon la règle d'avant.
    expect(C.policeDuCatalogue({ nom: "Nunito", genre: "manuscrite", procheDuCatalogue: "Caveat" }, 400)).toMatchObject({ famille: "Caveat", remplacee: true, pourquoi: "genre" });
    for (const x of ["Brush Script MT", "Inter", "Nunito"]) expect(C.policeDuCatalogue({ nom: "Nunito", genre: "manuscrite", procheDuCatalogue: x }, 400).famille, x).toBe("Dancing Script");
    // La règle remplacée le 27 novembre 2026 : la police nommée, au catalogue et de genre compatible, l'emporte désormais.
    if (o.policeNommeeRemplacee) expect(C.policeDuCatalogue({ nom: "Montserrat", genre: "sans", procheDuCatalogue: "Poppins" }, 400)).toMatchObject({ famille: "Poppins", remplacee: true, pourquoi: "apercu" });
    else expect(C.policeDuCatalogue({ nom: "Montserrat", genre: "sans", procheDuCatalogue: "Poppins" }, 400)).toMatchObject({ famille: "Montserrat", remplacee: false });
    expect(C.policeDuCatalogue({ nom: "Montserrat", genre: "sans", procheDuCatalogue: "Montserrat" }, 400)).toMatchObject({ famille: "Montserrat", remplacee: false });
    // Le devis de l'inventaire compte la liste.
    expect(T.APPELS_EN_VRAI.inventaire.input).toBe(32_000 + Math.ceil(Buffer.byteLength(liste) / 3));
  };
  rejeuxPartages.finitionsEtPolice = rejeuFinitionsEtPolice;
  epreuve("planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu", () => rejeuFinitionsEtPolice({ policeNommeeRemplacee: true }));
});

describe("l'épreuve du spécimen mesuré et de l'écran qui suit le réassemblage (essai d'Écume, 26 novembre 2026, aucun appel)", async () => {
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const Fx = "tests/fixtures/ecume-planche-en-vrai";

  const rejeuSpecimen = async () => {
    const os = await import("node:os"), path = await import("node:path");
    // 1. Le spécimen du bloc 03, sur l'aperçu réel de B : l'encre, la hauteur et le trait de l'aperçu.
    const demo = fs.readFileSync(`${Fx}/planche-B-gardee.jpg`), cases = V.lesCases("standard");
    const pol = (cle: string, famille: string, poids: number) => ({ cle, famille, fichier: "", poids, handle: `${cle}_n${String(poids)[0]}`, lue: famille, remplacee: false });
    const png = await C.assemblerLaPlanche({ demo, boites: new Map([["palette", cases.cases.palette], ["typographies", cases.cases.typographies]]), pastilles: cases.pastilles, images: new Map(), versions: {} as never,
      palette: [{ hex: "#C44912", nom: "Orange Écume", mots: [] }], polices: { titres: pol("poppins", "Poppins", 700), textes: pol("sacramento", "Sacramento", 400) }, signature: [], titres: new Map(), blocs: new Map(), encre: "#1C2A24", typos: ["Moderne, ronde, accessible.", "Chaleureuse, humaine, naturelle."] });
    const lum = (hx: string) => { const c = C.rgbDe(hx).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const contraste = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const lignes = async (p: Buffer, k: number) => {
      const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true }), b = cases.cases.typographies.map((v) => v * k) as import("@/lib/syna-agent/planche-en-vrai").Boite, fond = C.fondDe(data, info.width, b);
      return { fond, l: C.lignesDuSpecimen(data, info.width, b, fond)!.map((c) => c!) };
    };
    const a = await lignes(demo, 1), b = await lignes(png, 2);
    for (const k of [0, 1]) for (let i = 0; i < 5; i++) {
      const x = a.l[k][i], y = b.l[k][i];
      expect(contraste(y.couleur, b.fond), `${k}:${i}`).toBeGreaterThanOrEqual(contraste(x.couleur, a.fond) * 0.98);
      expect(Math.abs((y.bas - y.haut) / 2 - (x.bas - x.haut)) / (x.bas - x.haut), `${k}:${i}`).toBeLessThanOrEqual(0.15);
      expect(y.epaisseur / 2, `${k}:${i}`).toBeGreaterThanOrEqual(x.epaisseur * 0.85);
    }
    // 2. L'écran suit le réassemblage : etat.json et le parcours portent les images regagnées et la nouvelle planche.
    const { reassemblerLEssaiEnVrai } = await import("../scripts/syna-recette/essai-planche-en-vrai-outil");
    const { ECUME } = await import("./clients-d-essai");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "epreuve-ecran-")), essai = path.join(dir, "essai");
    for (const d of ["apercus", "cases", "relectures"]) fs.mkdirSync(path.join(essai, d), { recursive: true });
    fs.writeFileSync(path.join(essai, "essai.json"), JSON.stringify({ client: ECUME, donnees: { domaine: "ecumefrance.fr", statut: "disponible", annee: 2026, disposition: "standard", phrase: "SAVONNERIE / ARTISANALE" } }));
    fs.copyFileSync(`${Fx}/inventaire-reponse.json`, path.join(essai, "inventaire-reponse.json"));
    fs.copyFileSync(`${Fx}/cases-de-l-essai.json`, path.join(essai, "apercus", "cases.json"));
    for (const [f, g] of [["publications-1-verdict.json", "publications-1"], ["publications-2-verdict.json", "publications-2"], ["site-2-verdict.json", "site-2"]]) fs.copyFileSync(`${Fx}/${f}`, path.join(essai, "relectures", `${g}-verdict.json`));
    const uni = (w: number, hh: number) => sharp({ create: { width: w, height: hh, channels: 3, background: "#8899AA" } }).png().toBuffer();
    for (const [n, t, w, hh] of [["publication-1x1", 1, 1088, 1088], ["publication-4x5", 1, 1088, 1360], ["publication-4x5", 2, 1088, 1360], ["publication-9x16", 1, 1088, 1936], ["publication-9x16", 2, 1088, 1936], ["site-telephone", 2, 1024, 1536]] as const)
      fs.writeFileSync(path.join(essai, "cases", `${n}-${t}-hd.png`), await uni(w, hh));
    const planche = path.join(dir, "planche-B.png"); fs.writeFileSync(planche, await sharp(demo).png().toBuffer());
    const logo = path.join(dir, "logo-10.png"); fs.copyFileSync(`${Fx}/esquisse-10-logo-garde-512.png`, logo);
    const sansAppel = { inventaire: async () => { throw new Error("aucun appel"); }, refaire: async () => { throw new Error("aucun appel"); }, relire: async () => { throw new Error("aucun appel"); } };
    const sortie = path.join(dir, "4b"), r = await reassemblerLEssaiEnVrai({ dossier: essai, sortie, planche, logo, ai: () => sansAppel as never });
    const etat = JSON.parse(fs.readFileSync(path.join(sortie, "etat.json"), "utf8")) as import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai, el = (n: string) => etat.elements.find((e) => e.element === n)!;
    for (const n of ["publication-9x16", "site-telephone"]) expect(el(n).id, n).toBeTruthy();
    expect(el("publication-4x5").id).toBeNull();
    const { journeyOfProject } = await import("@/lib/syna-agent/construction");
    const j = journeyOfProject(r.projectId)!;
    expect(j.plancheEnVrai?.planche?.id).toBe(etat.planche!.id);
    expect(j.plancheEnVrai?.elements.map((e) => e.id)).toEqual(etat.elements.map((e) => e.id));
    const { brandSheetOf } = await import("@/lib/syna-agent/brand-sheet");
    const { runWithLang } = await import("@/lib/i18n-server");
    const s = runWithLang({ ui: "fr", content: "fr" }, () => brandSheetOf(r.projectId));
    expect(s.enVrai?.planche?.url).toContain(etat.planche!.id);
    expect(s.enVrai?.images.some((i) => i.url.includes(el("publication-9x16").id!))).toBe(true);
    // La tâche et le réassemblage rangent par les mêmes fonctions du Studio.
    const src = fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8");
    for (const f of ["rangerLesImages(", "rangerLesLogos(", "marqueRelueSurLaPlanche(", "publicationsDeLaPlanche("]) expect(src.split(f).length, f).toBeGreaterThanOrEqual(4);
  };
  rejeuxPartages.specimen = rejeuSpecimen;
  epreuve("planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage", () => rejeuSpecimen());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage-v2", () => rejeuSpecimen());
});

describe("l'épreuve de la palette mesurée et des quatre petites versions du logo en haute définition (essai d'Écume, 26 novembre 2026, aucun appel)", async () => {
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const Fx = "tests/fixtures/ecume-planche-en-vrai";

  epreuve("planche-en-vrai-palette-mesuree-et-logos-en-hd", async () => {
    const demo = fs.readFileSync(`${Fx}/planche-B-gardee.jpg`), cases = V.lesCases("standard");
    const inv = V.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${Fx}/inventaire-reponse.json`, "utf8")));
    // 1. La palette, sur l'aperçu réel de B : chaque ligne au moins aussi contrastée, à sa hauteur à ±15 %.
    const pol = (cle: string, famille: string, poids: number) => ({ cle, famille, fichier: "", poids, handle: `${cle}_n${String(poids)[0]}`, lue: famille, remplacee: false });
    const palette = ["#C44912", "#D97A52", "#F6E8DA", "#A7B89B", "#8C6F4E"].map((hex, i) => ({ hex, nom: inv.couleurs[i].nom, mots: inv.couleurs[i].mots }));
    const png = await C.assemblerLaPlanche({ demo, boites: new Map([["palette", cases.cases.palette]]), pastilles: cases.pastilles, images: new Map(), versions: {} as never, palette,
      polices: { titres: pol("poppins", "Poppins", 700), textes: pol("sacramento", "Sacramento", 400) }, signature: [], titres: new Map(), blocs: new Map(), encre: "#1C2A24", motsLus: T.lignesDesMotsLues(inv) });
    const lum = (hx: string) => { const c = C.rgbDe(hx).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const contraste = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const lignes = async (p: Buffer, k: number) => {
      const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true }), b = cases.cases.palette.map((v) => v * k) as import("@/lib/syna-agent/planche-en-vrai").Boite, fond = C.fondDe(data, info.width, b);
      return { fond, l: C.lignesSousLesPastilles(data, info.width, b, cases.pastilles.map(([x, y, r]) => [x * k, y * k, r * k] as [number, number, number]), fond) };
    };
    const a = await lignes(demo, 1), b = await lignes(png, 2);
    for (let i = 0; i < 5; i++) {
      expect(b.l[i]?.length, `pastille ${i + 1}`).toBe(a.l[i]?.length);
      for (let k = 0; k < a.l[i]!.length; k++) {
        const x = a.l[i]![k], y = b.l[i]![k];
        expect(contraste(y.couleur, b.fond), `${i}:${k}`).toBeGreaterThanOrEqual(contraste(x.couleur, a.fond) * 0.98);
        expect(Math.abs((y.bas - y.haut) / 2 - (x.bas - x.haut)) / (x.bas - x.haut), `${i}:${k}`).toBeLessThanOrEqual(0.15);
      }
    }
    // 2. Les quatre versions en haute définition : le texte, les jointes et la taille ; le relecteur ; la reprise ; le repli.
    expect(V.texteDuLogoEnHd({ version: "badge", nom: "Écume", personnes: false })).toBe(`${V.REGLE_APERCU} ${V.regleDuLogo("Écume")} C'est le badge rond. ${V.SANS_PERSONNE_EN_VRAI}`);
    expect(V.TAILLE_DES_LOGOS_EN_HD).toBe("1088x1088");
    expect(V.demandeDuLogoEnHd({ version: "icone", nom: "Écume", personnes: false, tuile: Buffer.from("t"), logo: Buffer.from("l") }).jointes.map((j) => j.role)).toEqual(["apercu", "logo"]);
    const ok = { version: "badge", memeForme: true, memesLettres: true, texteCirculaire: "illisible-sur-l-apercu" as const, textesDeLApercu: [], textesLus: [], memesCouleurs: true, ajout: false, texteCoupe: false, note: 8, pourquoi: "" };
    expect(V.raisonsDuRefusDuLogoEnHd(ok)).toEqual([]);
    expect(V.raisonsDuRefusDuLogoEnHd({ ...ok, texteCirculaire: "different" })).toEqual(["son texte circulaire n'est pas celui de l'aperçu"]);
    expect(V.raisonsDuRefusDuLogoEnHd({ ...ok, ajout: true, memesCouleurs: false })).toEqual(["ses couleurs ne sont pas celles de l'aperçu", "quelque chose a été ajouté qui n'est pas sur l'aperçu"]);
    const tuiles = (await V.decouperLesApercus(demo, "standard")).apercus, tours: number[] = [];
    const res = await V.refaireLesLogosEnHd({
      refaire: async (d, tour) => { tours.push(tour); return sharp(d.jointes[0].data).resize(1088, 1088, { fit: "contain", background: "#F8F7F2" }).png().toBuffer(); },
      relire: async (items, _d, tour) => ({ versions: items.map((it) => ({ ...ok, version: it.version, note: tour === 1 && it.version === "badge" ? 7 : 9 })) }),
      sansFond: T.sansFondDuLogoEnHd,
    }, { nom: "Écume", personnes: false, logo: Buffer.alloc(0), tuiles });
    expect(tours).toEqual([1, 1, 1, 1, 2]);
    expect([...res.values()].every((r) => r.ok)).toBe(true);
    const { runWithLang } = await import("@/lib/i18n-server");
    expect(runWithLang({ ui: "fr", content: "fr" }, () => V.phraseDesLogosEnHdRefuses(["badge"]))).toBe("J'ai refait en haute définition le badge, mais cette version n'a pas passé ma relecture, même refaite : elle n'est pas identique à ta planche choisie. Je garde donc celle de ta planche, agrandie, telle que tu l'as vue.");
    // Sur la planche : une version fidèle prend sa case.
    const { data, info } = await sharp(demo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    expect((await C.caseDuLogoEnHd(data, info.width, cases.cases["logo-5"], res.get("icone")!.png!)).garde).toBe(true);
    // Le devis : la reprise des quatre dans le plafond minimal ; le script les enchaîne et refuse sous le plafond minimal.
    const d = T.devisDesLogosEnHd();
    expect(d.maxMicro).toBe(2 * d.repriseMicro);
    const src = fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai.mts", "utf8") + fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai-outil.ts", "utf8");
    expect(src).toContain("T.refaireLesLogosEnHdDeLaPlanche(");
    expect(src).toContain("est sous le plafond minimal exact");
    expect(src.indexOf("const r = await repriseDesCases(")).toBeLessThan(src.indexOf("const r = await logosEnHdDeLEssai("));
    expect(src.indexOf("const r = await logosEnHdDeLEssai(")).toBeLessThan(src.indexOf("const code = await T.plancheEnVraiParLeCode("));
  });
});

describe("l'épreuve de l'accord de la tâche des noms (devis seul, aucun appel)", async () => {
  const C = await import("@/lib/syna-agent/brand-chain");
  const I = await import("@/lib/syna-agent/tools/identity");
  const { callCostBoundMicro, estimateCallMicro } = await import("@/lib/ai/llm");
  const { webSearchQuote } = await import("@/lib/ai/web-search");

  epreuve("accord-des-noms-compte-la-verification", () => {
    const s = C.chainSettings();
    // Chaque borne recalculée ici, sans le devis du Studio (même formule que la réservation de l'appel).
    const borne = (id: keyof typeof C.BRAND_CALLS) => {
      const c: { tier: "strong" | "craft"; effort?: string; input: number; output: number; max: number } = C.BRAND_CALLS[id], m = { ...s[c.tier], ...(c.effort ? { effort: c.effort } : {}) };
      return callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort) ?? (estimateCallMicro(m.provider, m.model, c.input, c.output) ?? 0) * 4;
    };
    const web = webSearchQuote(s.craft, { maxSearches: C.BRAND_SEARCHES }).maxMicro;
    const equipe = borne("team") + borne("teamShort");
    // Tous les appels possibles jusqu'aux noms vérifiés, chacun à son maximum ; la vérification compte sa recherche et son appel.
    const tous = 3 * web + borne("study") + 2 * borne("strategy") + s.teams * equipe + borne("judge") + s.teams * equipe + borne("judge") + web + borne("verify");
    expect(borne("verify")).toBeGreaterThan(0);
    for (const count of [2, 3, 4]) {
      const g = I.accordGraphistes(count);
      expect(g.nomsMicro, `${count} identités`).toBeGreaterThanOrEqual(Math.ceil(tous));
      expect(g.nomsMicro + g.rechercheMicro + g.finalisationsMicro + g.planchesMicro).toBeLessThanOrEqual(g.maxMicro);
    }
  });
});

describe("l'épreuve du coût probable seul et de l'arrêt au double (26 novembre 2026, aucun appel)", async () => {
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const B = await import("@/lib/syna-agent/brand-chain");
  const I = await import("@/lib/syna-agent/tools/identity");
  const { callCostBoundMicro, estimateCallMicro } = await import("@/lib/ai/llm");
  const { webSearchQuote } = await import("@/lib/ai/web-search");
  const billing = await import("@/lib/billing");
  const jobs = await import("@/lib/jobs");
  const { withTrace, CostCapReached, DepassementDeLAnnonce, arretParLAnnonce, depensesDeLaTache } = await import("@/lib/ai/trace");
  const { confirmationText, budgetInsuffisant } = await import("@/lib/syna-agent/loop");
  const { phraseDuDepassement, previewDeLaSuite } = await import("@/lib/syna-agent/depense-annoncee");
  const { coutProbableTu } = await import("@/lib/ai/budget-pct");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures");
  const { id, json, run } = await import("@/lib/db");
  const E = await import("../scripts/syna-recette/plafond-des-essais");
  const fr = <R,>(fn: () => R) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const Fx = "tests/fixtures/ecume-planche-en-vrai";
  const PIRE = /au plus|at most|jusqu'à|fourchette|pire|plafond/i;

  const rejeuCoutProbable = async (o: Retrait = {}) => {
    // 1. Ce qui reste vrai de planche-en-vrai-palette-mesuree-et-logos-en-hd (palette, versions HD, ordre du script).
    const demo = fs.readFileSync(`${Fx}/planche-B-gardee.jpg`), cases = V.lesCases("standard");
    const inv = V.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${Fx}/inventaire-reponse.json`, "utf8")));
    const pol = (cle: string, famille: string, poids: number) => ({ cle, famille, fichier: "", poids, handle: `${cle}_n${String(poids)[0]}`, lue: famille, remplacee: false });
    const palette = ["#C44912", "#D97A52", "#F6E8DA", "#A7B89B", "#8C6F4E"].map((hex, i) => ({ hex, nom: inv.couleurs[i].nom, mots: inv.couleurs[i].mots }));
    const png = await C.assemblerLaPlanche({ demo, boites: new Map([["palette", cases.cases.palette]]), pastilles: cases.pastilles, images: new Map(), versions: {} as never, palette,
      polices: { titres: pol("poppins", "Poppins", 700), textes: pol("sacramento", "Sacramento", 400) }, signature: [], titres: new Map(), blocs: new Map(), encre: "#1C2A24", motsLus: T.lignesDesMotsLues(inv) });
    const lum = (hx: string) => { const c = C.rgbDe(hx).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const contraste = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const lignes = async (p: Buffer, k: number) => {
      const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true }), b = cases.cases.palette.map((v) => v * k) as import("@/lib/syna-agent/planche-en-vrai").Boite, fond = C.fondDe(data, info.width, b);
      return { fond, l: C.lignesSousLesPastilles(data, info.width, b, cases.pastilles.map(([x, y, r]) => [x * k, y * k, r * k] as [number, number, number]), fond) };
    };
    const a = await lignes(demo, 1), b = await lignes(png, 2);
    for (let i = 0; i < 5; i++) {
      expect(b.l[i]?.length, `pastille ${i + 1}`).toBe(a.l[i]?.length);
      for (let k = 0; k < a.l[i]!.length; k++) {
        const x = a.l[i]![k], y = b.l[i]![k];
        expect(contraste(y.couleur, b.fond), `${i}:${k}`).toBeGreaterThanOrEqual(contraste(x.couleur, a.fond) * 0.98);
        expect(Math.abs((y.bas - y.haut) / 2 - (x.bas - x.haut)) / (x.bas - x.haut), `${i}:${k}`).toBeLessThanOrEqual(0.15);
      }
    }
    expect(V.texteDuLogoEnHd({ version: "badge", nom: "Écume", personnes: false })).toBe(`${V.REGLE_APERCU} ${V.regleDuLogo("Écume")} C'est le badge rond. ${V.SANS_PERSONNE_EN_VRAI}`);
    expect(V.TAILLE_DES_LOGOS_EN_HD).toBe("1088x1088");
    const ok = { version: "badge", memeForme: true, memesLettres: true, texteCirculaire: "illisible-sur-l-apercu" as const, textesDeLApercu: [], textesLus: [], memesCouleurs: true, ajout: false, texteCoupe: false, note: 8, pourquoi: "" };
    expect(V.raisonsDuRefusDuLogoEnHd(ok)).toEqual([]);
    const tuiles = (await V.decouperLesApercus(demo, "standard")).apercus, tours: number[] = [];
    const res = await V.refaireLesLogosEnHd({
      refaire: async (d, tour) => { tours.push(tour); return sharp(d.jointes[0].data).resize(1088, 1088, { fit: "contain", background: "#F8F7F2" }).png().toBuffer(); },
      relire: async (items, _d, tour) => ({ versions: items.map((it) => ({ ...ok, version: it.version, note: tour === 1 && it.version === "badge" ? 7 : 9 })) }),
      sansFond: T.sansFondDuLogoEnHd,
    }, { nom: "Écume", personnes: false, logo: Buffer.alloc(0), tuiles });
    // Depuis le 27 novembre 2026, sans le logo compact : l'icône, le favicon et le badge, puis la reprise du badge.
    expect(tours).toEqual(o.sansCompactNiEmpile ? [1, 1, 1, 2] : [1, 1, 1, 1, 2]);
    expect([...res.values()].every((r) => r.ok)).toBe(true);
    const d = T.devisDesLogosEnHd();
    expect(d.maxMicro).toBe(2 * d.repriseMicro);
    const enVrai = fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai.mts", "utf8") + fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai-outil.ts", "utf8");
    expect(enVrai).toContain("T.refaireLesLogosEnHdDeLaPlanche(");
    expect(enVrai.indexOf("const r = await repriseDesCases(")).toBeLessThan(enVrai.indexOf("const r = await logosEnHdDeLEssai("));
    expect(enVrai.indexOf("const r = await logosEnHdDeLEssai(")).toBeLessThan(enVrai.indexOf("const code = await T.plancheEnVraiParLeCode("));
    // L'exception : il ne refuse plus de partir sous la somme des maxima.
    expect(enVrai).not.toContain("est sous le plafond minimal exact");

    // 2. Ce qui reste vrai de accord-des-noms-compte-la-verification : la part des noms couvre la somme des maxima.
    const s = B.chainSettings();
    const borne = (k: keyof typeof B.BRAND_CALLS) => {
      const c: { tier: "strong" | "craft"; effort?: string; input: number; output: number; max: number } = B.BRAND_CALLS[k], m = { ...s[c.tier], ...(c.effort ? { effort: c.effort } : {}) };
      return callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort) ?? (estimateCallMicro(m.provider, m.model, c.input, c.output) ?? 0) * 4;
    };
    const web = webSearchQuote(s.craft, { maxSearches: B.BRAND_SEARCHES }).maxMicro, equipe = borne("team") + borne("teamShort");
    const tous = 3 * web + borne("study") + 2 * borne("strategy") + s.teams * equipe + borne("judge") + s.teams * equipe + borne("judge") + web + borne("verify");
    for (const count of [2, 3, 4]) {
      const g = I.accordGraphistes(count);
      expect(g.nomsMicro, `${count} identités`).toBeGreaterThanOrEqual(Math.ceil(tous));
      expect(g.nomsMicro + g.rechercheMicro + g.finalisationsMicro + g.planchesMicro).toBeLessThanOrEqual(g.maxMicro);
    }

    // 3. La carte : le coût probable seul, en tutoyant ; jamais de pire cas ; le budget qui manque, sans pire cas.
    const u = await account(), pid = project(u) as string;
    const t: any = { name: "essai.payant", description: "Essai." };
    const carte = await fr(() => confirmationText(t, {}, {} as never, u.id, pid, { label: "tes trois identités", probableMicro: 1_000_000, maxMicro: 3_000_000 }));
    expect(carte).toContain(`Coût probable : ${await fr(() => coutProbableTu(u.id, 1_000_000, pid))}.`);
    expect(carte).toMatch(/environ [\d,]+\u00a0% de ton budget IA du mois/);
    expect(carte).not.toMatch(PIRE);
    expect(await fr(() => confirmationText(t, {}, {} as never, u.id, pid, { label: "x", maxMicro: 3_000_000 }))).not.toMatch(PIRE);
    run("UPDATE wallets SET monthly_allowance = 43000000, monthly_used = 37000000, topup_balance = 0, reserved = 0, reserved_topup = 0 WHERE user_id = ?", u.id);
    const manque = await fr(() => budgetInsuffisant(u.id, null, 16_000_000, 8_000_000))!;
    expect(manque).toMatch(/^Pas lancé, rien n'est payé : il ne reste que/);
    expect(manque).toContain("(il coûte environ");
    expect(manque).not.toMatch(/peut coûter|jusqu'à/);
    for (const f of ["src/lib/syna-agent/loop.ts", "src/lib/syna-agent/prompt.ts", "src/lib/syna-agent/journey.ts", "src/lib/syna-agent/tools/gallery.ts", "src/lib/syna-agent/tools/atelier.ts", "src/components/studio/guided-video.tsx"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/; au plus \$\{|au plus \$\{budgetPctTu|ce travail peut coûter jusqu'à \$\{|le coût probable et le plafond|coût probable et plafond|et « au plus » quand il est donné|auPlusTexte\(/);
    }

    // 4. L'arrêt au double : le premier appel part toujours ; l'appel qui ferait dépasser deux fois l'annonce ne part pas.
    const meta = { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" };
    const appel = (max: number, cout = max) => { const rid = billing.reserve(u.id, max, meta); billing.settle(rid, cout, null, "image"); };
    run("UPDATE wallets SET monthly_allowance = 430000000, monthly_used = 0 WHERE user_id = ?", u.id);
    const j = jobs.avecLaDepenseAnnoncee(1_000_000, () => jobs.enqueue({ userId: u.id, projectId: pid, type: B.SINA_BRAND_JOB, payload: { projectId: pid, capMicro: 5_000_000 } }));
    expect(jobs.annonceDe(json(j.payload, {}))).toBe(1_000_000);
    const ctx = new jobs.JobContext(jobs.getJob(j.id)!);
    await withTrace({ jobId: j.id, costCapMicro: 5_000_000, annonceMicro: 1_000_000 }, async () => {
      await ctx.step("une", async () => { appel(1_200_000, 900_000); return 1; });
      await expect(ctx.step("deux", async () => { try { appel(1_200_000); } catch (e) { if (!(e instanceof CostCapReached)) throw e; } return 2; })).rejects.toBeInstanceOf(DepassementDeLAnnonce);
      expect(() => billing.aLaChargeDuStudio(() => billing.reserve(u.id, 1000, meta))).toThrow(DepassementDeLAnnonce);
    });
    expect(Object.keys(json<Record<string, unknown>>(jobs.getJob(j.id)!.checkpoint ?? "{}", {}))).toEqual(["une"]);
    expect(depensesDeLaTache(j.id).client).toBe(900_000);
    expect(arretParLAnnonce(j.id)).toBeInstanceOf(DepassementDeLAnnonce);
    jobs.mettreEnAttenteDAccord(j.id, { depenseMicro: 900_000, annonceMicro: 1_000_000 });
    expect(jobs.getJob(j.id)!.status).toBe("paused");
    const phrase = await fr(() => phraseDuDepassement(u.id, pid, { depenseMicro: 2_100_000, annonceMicro: 1_000_000 }));
    expect(phrase.split(/(?<=[.!?])\s/).length).toBe(1);
    expect(phrase).toMatch(/tu veux que je continue \?$/);
    expect(phrase).toMatch(/ce qui est fait est gardé/);
    expect(phrase).not.toMatch(/€|plafond|tâche|appel|\b(vous|votre)\b/i);
    expect(await fr(() => previewDeLaSuite())).not.toMatch(PIRE);
    // Oui (« Reprendre ») : elle reprend, l'annonce relevée à ce qui est dépensé plus l'annonce d'origine.
    jobs.resumeJob(j.id);
    expect(jobs.getJob(j.id)!.status).toBe("queued");
    expect(json<any>(jobs.getJob(j.id)!.payload, {}).annonceMicro).toBe(1_900_000);
    const loop = fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8"), worker = fs.readFileSync("worker/index.ts", "utf8");
    expect(loop).toContain("if (enAttente) return demanderDeContinuer(r, enAttente);");
    expect(loop).toContain("if (getJob(jid)) cancelJob(jid);");
    expect(worker).toContain("annonceMicro: annonceDe(ctx.payload)");
    expect(worker).toContain("if (attendreLAccord(job.id)) return;");
    void id;

    // 5. Les essais du propriétaire : sous la somme des maxima, ils partent, s'arrêtent proprement et disent la suite.
    expect(E.plafondConseilleMicro(1_450_000)).toBe(3_000_000);
    expect(E.avisDuPlafond(3_000_000, { plafondMinimalMicro: 9_850_000, probableMicro: 1_450_000 })).toMatch(/l'essai part quand même/);
    expect(E.lignesDeLArret({ depenseMicro: 1, plafondMicro: 2, plafondMinimalMicro: 3, fait: [], reprendre: "REPRENDRE=1." }).join("\n")).toMatch(/Arrêt propre[\s\S]*Ce qui est fait[\s\S]*Pour finir : au plus/);
    for (const k of ["essai-noms", "essai-esquisses", "essai-finalisation", "essai-planches", "essai-planche-en-vrai"]) {
      const src = fs.readFileSync(`scripts/syna-recette/${k}.mts`, "utf8") + fs.readFileSync(`scripts/syna-recette/${k}-outil.ts`, "utf8");
      expect(src, k).not.toMatch(/est sous le plafond minimal( exact)?[^`]*rien n'est lancé/);
      expect(src, k).toMatch(/lignesDeLArret\(|arretPropre/);
    }
    expect(fs.readFileSync("scripts/syna-recette/essai-noms-outil.ts", "utf8")).toContain("REPRENDRE=1");
    expect(fs.readFileSync("src/lib/jobs.ts", "utf8")).toContain("arreteeParLAnnonce(this.job.id) ?? arreteeParLEssai(this.job.id)");

    // 6. Les anciens écrans : le coût probable seul, dit de la même façon ; le plafond par semaine choisi par le client reste.
    const { coutProbableTexte } = await import("@/lib/budget-pct");
    expect(coutProbableTexte(18.2, "fr")).toBe("environ 18\u00a0% de ton budget IA du mois");
    expect(coutProbableTexte(0.05, "fr")).toBe("moins de 0,1\u00a0% de ton budget IA du mois");
    expect(coutProbableTexte(null, "fr")).toBe("une part de ton budget IA du mois");
    expect(coutProbableTexte(4.2, "en")).toBe("about 4.2% of your monthly AI budget");
    const pub = fs.readFileSync("src/components/studio/ad-editor/ad-editor.tsx", "utf8"), conf = fs.readFileSync("src/components/studio/cost-confirm.tsx", "utf8");
    expect(pub).toContain("Coût probable : ${coutProbableTexte(quote.estimatePct!, \"fr\")}. Continuer ?");
    expect(conf).toContain("Coût probable : ${coutProbableTexte(s.quote.estimatePct, \"fr\")}.");
    for (const [f, src] of [["ad-editor.tsx", pub], ["cost-confirm.tsx", conf]] as const) {
      // Le maximum reste dans le devis reçu (la réservation en coulisses), jamais dans le texte montré.
      expect(src, f).not.toMatch(/\(quote\.maximumPct|\$\{[^}]*maximumPct|Plafond de cette demande|plafond \$\{|Au plus \$\{|estimation \$\{|reprises restent plafonnées/);
    }
    const auto = fs.readFileSync("src/components/studio/social-autopilot.tsx", "utf8");
    expect(auto).toContain("data-paid-cap");
    expect(auto).toContain("Plafond par semaine pour ces visuels (% de ton budget IA du mois)");

    // 7. Les tâches de ces écrans emportent le coût probable montré et s'arrêtent de même ; la phrase est dans leur message.
    const campagnes = fs.readFileSync("src/app/api/projects/[id]/campaigns/v2/route.ts", "utf8"), coeur = fs.readFileSync("src/lib/atelier/coeur.ts", "utf8");
    expect(campagnes).toContain("avecLaDepenseAnnoncee(quote, () => enqueue(");
    expect(campagnes).toContain("avecLaDepenseAnnoncee(campaignPrice.estimateMicro, () => enqueue(");
    expect(coeur).toContain("avecLaDepenseAnnoncee(approval.cost.estimateMicro, () => enqueue(");
    expect(coeur).toContain("avecLaDepenseAnnoncee(approval.capMicro, () => enqueue(");
    expect(worker).toContain("attendreLAccordDeLaTache(jobId)");
    expect(pub).toContain('if (j.status === "paused") { toast("ok", `${j.message ?? ""}');
    for (const f of ["tests/depense-annoncee-ecran-images.test.ts", "tests/depense-annoncee-ecran-publicites.test.ts"]) expect(fs.existsSync(f), f).toBe(true);
  };
  rejeuxPartages.coutProbable = rejeuCoutProbable;
  epreuve("cout-probable-seul-et-arret-au-double", () => rejeuCoutProbable());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("cout-probable-seul-et-arret-au-double-v2", () => rejeuCoutProbable({ sansCompactNiEmpile: true }));
});

describe("les épreuves de l'essai réel du torréfacteur, étape 4 : les produits de la fiche seulement, le signe déclaré isolé (26 novembre 2026, aucun appel)", async () => {
  const P = await import("@/lib/syna-agent/planche-de-marque");
  const Fx = "tests/fixtures/torrefacteur-planches", PH = ["TORRÉFACTEUR PASSIONNÉ"];
  const valeurs = JSON.parse(fs.readFileSync(`${Fx}/valeurs-du-metier.json`, "utf8")).valeurs;
  const fiche = fs.readFileSync(`${Fx}/fiche-du-client.txt`, "utf8");
  const B2 = JSON.parse(fs.readFileSync(`${Fx}/planche-B-2-relecture-verdict.json`, "utf8"));
  const v = P.VerdictRangeDeLaPlancheSchema.parse(B2.verdict);
  const DOM = { domaine: "mouturefrance.fr", statut: "disponible" as const };
  const MOUTURE = { nom: "Mouture", annee: 2026, domaine: DOM, personnes: false, animaux: false, phrase: PH, texte: fs.readFileSync(`${Fx}/planche-B-2-texte-envoye.txt`, "utf8"), produits: valeurs.produits as string[] };
  const VIRGULE = "Bloc 09, boîte kraft : « Le bon café, commence ici. » : virgule fautive entre le sujet et le verbe";
  const SIGNE = "Bloc 09, boîte kraft : signe parasite sous « commence ici. », un petit crochet en forme de « ? » égaré, hors des mots";
  const ARABICA = "promesses ou chiffres inventés : « Bloc 09, sachet Éthiopie : « 100% Arabica » »";

  // Les points 1 à 4 du rejeu de planche-produits-de-la-fiche-seulement.
  const rejeuProduits = async (rt: Retrait = {}) => {
    // 1. Le texte envoyé : la ligne des noms, en positif, dans la partie « produits » ; aucune origine ni variété nommée.
    const t = P.texteDeLaPlanche({ nom: "Mouture", valeurs, annee: 2026, domaine: DOM, personnes: false, phrase: PH });
    const ligne = "Sur les étiquettes, les emballages, les fiches produits et le site, chaque produit porte seulement l'un de ces noms, ceux du client, au singulier pour un seul article : « Cafés en grains », « Cafés moulus », « Coffrets ».";
    expect(t).toContain(`Montrer clairement :\n- cafés en grains\n- cafés moulus\n- coffrets\n${ligne}\nLes visuels doivent être propres`);
    const reel = MOUTURE.texte.split("\n\nÀ corriger : ")[0];
    expect(t.replace(`${ligne}\n`, "")).toBe(rt.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(reel) : reel);
    expect(t).not.toMatch(/origine|variété|gamme|arabica|éthiopie|brésil/i);
    // Le texte des preuves refait toujours Tenon et Racine à l'identique ; un site de marque ne change pas.
    expect(P.texteAvecLesNomsDesProduits("x", { site: "marque", produits: ["cuisines"] })).toBe("x");
    // 2. Le contrôle gratuit des valeurs : les valeurs réelles passent ; une origine, une variété, une gamme absentes non.
    const ecrites = { nom: "Mouture", traits: valeurs.traits, emotion: valeurs.emotion, images: valeurs.images, produits: valeurs.produits, appel: "devis" as const };
    const o = { nom: "Mouture", metier: valeurs.metier, fiche, personnes: false, kind: "produits" as const };
    expect(P.controleDesValeurs(ecrites, o).fautes).toEqual([]);
    for (const x of [{ produits: ["cafés en grains d'éthiopie yirgacheffe", "cafés moulus", "coffrets"] }, { images: [...valeurs.images.slice(0, 5), "sachets brésil sul de minas"] }, { images: [...valeurs.images.slice(0, 5), "sachets de Guatemala Antigua"] }, { images: [...valeurs.images.slice(0, 5), "paquets de différentes origines"] }, { emotion: "le goût de nos variétés rares" }, { produits: ["cafés en grains", "cafés moulus", "coffret gamme prestige"] }]) {
      expect(P.controleDesValeurs({ ...ecrites, ...x }, o).fautes.join(" "), JSON.stringify(x)).toMatch(/rien que le client n'a pas donné/);
    }
    expect(P.controleDesValeurs({ ...ecrites, traits: ["artisanale", "chaleureuse", "haut de gamme"] }, o).fautes).toEqual([]);
    // 3. La consigne et la demande au relecteur : en termes généraux ; la liste des produits du client dans la demande.
    expect(P.RELECTEUR_DE_LA_PLANCHE).toContain("- produitsInventes : chaque nom de produit lisible qui n'est pas l'un des produits de la marque donnés dans la demande");
    expect(P.RELECTEUR_DE_LA_PLANCHE).not.toMatch(/mouture|torréf|arabica|éthiopie|brésil|yirgacheffe|guatemala|colombie|crochet|kraft|écume|racine|tenon|SEO|sac/i);
    expect(P.demandeAuRelecteurDeLaPlanche({ ...MOUTURE, texte: "t" })).toContain("Les produits que la marque vend, donnés par le client : « cafés en grains », « cafés moulus », « coffrets ».");
    // 4. Le verdict réel de B-2, plus le relecteur qui relève « Éthiopie Yirgacheffe » : refusée, la raison claire.
    const sans = { ...v, fautes: [], promesses: [] };
    expect(P.lectureDeLaPlanche({ ...sans, produitsInventes: [{ ou: "Bloc 06, sachet de café moulu", texte: "Éthiopie Yirgacheffe" }] }, MOUTURE).raisons).toEqual(["produits inventés, absents de la fiche du client : « Éthiopie Yirgacheffe » (Bloc 06, sachet de café moulu) ; sur les étiquettes, les emballages, les fiches produits et le site, seulement ses produits, avec ses noms : « Cafés en grains », « Cafés moulus », « Coffrets »"]);
    for (const x of ["Brésil Sul de Minas", "Guatemala Antigua", "Colombie"]) expect(P.lectureDeLaPlanche({ ...sans, produitsInventes: [{ ou: "Bloc 06", texte: x }] }, MOUTURE).raisons.join(" "), x).toMatch(/^produits inventés/);
    for (const x of ["Café en grains", "Cafés moulus", "Coffret"]) expect(P.lectureDeLaPlanche({ ...sans, produitsInventes: [{ ou: "Bloc 06", texte: x }] }, MOUTURE).raisons, x).toEqual([]);
    expect(P.lectureDeLaPlanche({ ...sans, produitsInventes: [{ ou: "Bloc 06", texte: "Café en grains" }] }, { ...MOUTURE, produits: undefined }).raisons.join(" ")).toMatch(/^produits inventés/);
    // « 100% Arabica » reste refusé.
    expect(P.lectureDeLaPlanche({ ...v, fautes: [] }, MOUTURE).raisons).toEqual([ARABICA]);
  };
  const ORIGINES = [
    { ou: "Bloc 06, sachet Brésil", texte: "Brésil Sul de Minas" }, { ou: "Bloc 06, sachet Éthiopie", texte: "Éthiopie Yirgacheffe" },
    { ou: "Bloc 07, publication 4:5, sachet Guatemala", texte: "Guatemala Antigua" }, { ou: "Bloc 08, site, fiche Colombie", texte: "Colombie" },
  ];
  const INTERDITS = /brésil|bresil|éthiopie|ethiopie|guatemala|colombie|yirgacheffe|sul de minas|antigua/i;

  const rejeuProduitsDeLaFiche = async (o: Retrait = {}) => {
    // 1. Le texte, le contrôle des valeurs, la consigne, la lecture du verdict réel de B-2 (points 1 à 4).
    await rejeuProduits(o);
    // 2. Le verdict réel de B-2, avec les quatre origines relevées : refusée ; le compte rendu garde les noms exacts.
    const avec = { ...v, produitsInventes: ORIGINES };
    const lu = P.lectureDeLaPlanche(avec, MOUTURE);
    for (const o of ORIGINES) expect(lu.raisons.join(" ")).toContain(`« ${o.texte} » (${o.ou})`);
    expect(lu.raisons).toContain(ARABICA);
    // 3. Le texte de la reprise ne contient aucun des noms d'origine, ni dans le texte relevé, ni dans l'emplacement, ni
    //    dans une autre raison (« sachet Éthiopie » de « 100% Arabica ») ; il rappelle les noms permis.
    const envoyees = P.raisonsPourLeDessinateur(lu.raisons, avec, MOUTURE);
    const reprise = P.texteDeLaPlanche({ nom: "Mouture", valeurs, annee: 2026, domaine: DOM, personnes: false, phrase: PH, raisons: envoyees });
    expect(reprise.slice(reprise.lastIndexOf("À corriger : "))).not.toMatch(INTERDITS);
    expect(reprise).not.toMatch(INTERDITS);
    expect(envoyees).toContain("un nom de produit absent de la fiche du client est écrit (Bloc 06, sachet ; Bloc 07, publication 4:5, sachet ; Bloc 08, site, fiche) : remplace-le ; sur les étiquettes, les emballages, les fiches produits et le site, seulement ses produits, avec ses noms : « Cafés en grains », « Cafés moulus », « Coffrets »");
    expect(envoyees).toContain("promesses ou chiffres inventés : « Bloc 09, sachet : « 100% Arabica » »");
    // 4. La vraie chaîne : la reprise part sans aucun nom inventé ; le compte rendu de la planche les garde.
    const png = await sharp({ create: { width: 1536, height: 2304, channels: 3, background: "#FFFFFF" } }).png().toBuffer();
    const textes: string[] = [];
    const r = await P.dessinerLaPlanche({ dessiner: async (_l, _d, x) => { textes.push(x); return png; }, relire: async () => avec }, { nom: "Mouture", annee: 2026, domaine: DOM, personnes: false, animaux: false, phrase: PH, valeurs, logo: png, disposition: png });
    expect(r.ok).toBe(false);
    expect(textes).toHaveLength(2);
    expect(textes[1]).not.toMatch(INTERDITS);
    expect(textes[1]).toContain("« Cafés en grains », « Cafés moulus », « Coffrets »");
    expect(r.essais[0].raisons.join(" ")).toContain("« Éthiopie Yirgacheffe » (Bloc 06, sachet Éthiopie)");
    // 5. La planche entière : le relecteur reçoit les produits ; refusée une fois, refaite sans le nom inventé, gardée.
    const bon = { nomLu: "MOUTURE", logoFidele: true, copyrightLu: "© 2026 Mouture", domaineLu: "mouturefrance.fr — disponible", fautes: [], promesses: [], personnes: false, logoFonceSurFondSombre: false, motMaquette: false, copies: [], note: 9, pourquoi: "", phrasesLues: [{ emplacement: "logo", lignes: PH, cachee: false }] };
    const textes2: string[] = [], demandes: string[] = [];
    const r2 = await P.dessinerLaPlanche({
      dessiner: async (_l, _d, x) => { textes2.push(x); return png; },
      relire: async (_b, _l, _d, d, tour) => { demandes.push(d); return tour === 1 ? { ...bon, produitsInventes: [{ ou: "Bloc 09, sachet", texte: "Éthiopie Yirgacheffe" }] } : bon; },
    }, { nom: "Mouture", annee: 2026, domaine: DOM, personnes: false, animaux: false, phrase: PH, valeurs, logo: png, disposition: png });
    expect(r2.ok).toBe(true);
    expect(demandes[0]).toContain("« cafés en grains », « cafés moulus », « coffrets »");
    expect(textes2[1]).toContain("À corriger : un nom de produit absent de la fiche du client est écrit (Bloc 09, sachet) : remplace-le ;");
    expect(textes2[1]).not.toMatch(INTERDITS);
  };
  // Remplacée le 27 novembre 2026 par faits-a-montrer-demandes-avant-la-marque, qui la rejoue en entier (sans fait donné).
  rejeuxPartages.produitsDeLaFiche = rejeuProduitsDeLaFiche;
  epreuve("planche-produits-de-la-fiche-seulement", () => rejeuProduitsDeLaFiche());

  epreuve("planche-signe-isole-declare-par-le-relecteur", () => {
    // 1. Le verdict réel de B-2, tel quel : le signe reste dans fautes (il n'est pas recopié entre deux espaces).
    expect(B2.gardee).toBe(false);
    expect(v.fautes).toEqual([VIRGULE, SIGNE]);
    expect(P.signeParasiteIsole(SIGNE, MOUTURE)).toBeNull();
    // 2. Déclaré par le relecteur dans signesIsoles, avec ses mots : une petite finition, sans guillemets ; la virgule et
    //    « 100% Arabica » font toujours refuser.
    const declare = { ...v, fautes: [VIRGULE], signesIsoles: [{ ou: "Bloc 09, boîte kraft, sous « commence ici. »", description: "un petit crochet en forme de « ? » égaré, hors des mots" }] };
    const lu = P.lectureDeLaPlanche(declare, MOUTURE);
    expect(lu.finitions).toEqual(["signe isolé hors des mots : Bloc 09, boîte kraft, sous “commence ici.” : un petit crochet en forme de “?” égaré, hors des mots"]);
    expect(lu.raisons).toEqual([`fautes : « ${VIRGULE} »`, ARABICA]);
    expect(P.texteDeLaFinition(lu.finitions[0])).toBeNull();
    expect(P.lectureDeLaPlanche({ ...declare, fautes: [], promesses: [] }, MOUTURE).raisons).toEqual([]);
    expect(P.lectureDeLaPlanche({ ...declare, fautes: [], promesses: [], note: 7 }, MOUTURE).raisons).toEqual([]);
    // 3. Toujours des fautes : une lettre, un mot, le nom, la phrase du logo, l'adresse, l'année.
    for (const s of [{ ou: "Bloc 08", description: "un accent collé au mot « caractère »" }, { ou: "Bloc 06", description: "un trait dans le mot « moulus »" }, { ou: "Ouverture, à côté du nom Mouture", description: "un point égaré" }, { ou: "Bloc 01, sous le logo", description: "un accent égaré" }, { ou: "Bloc 07, à côté de « TORRÉFACTEUR PASSIONNÉ »", description: "un trait égaré" }, { ou: "Bloc 10, après mouturefrance.fr", description: "un point égaré" }, { ou: "Bloc 10, copyright", description: "un accent égaré" }, { ou: "Bloc 10, après « 2026 »", description: "un point égaré" }]) {
      expect(P.lectureDeLaPlanche({ ...declare, fautes: [], promesses: [], signesIsoles: [s] }, MOUTURE).raisons.join(" "), s.ou).toMatch(/^fautes : « signe déclaré isolé, mais qui touche/);
    }
    // 4. La consigne, en termes généraux : dans signesIsoles, jamais dans fautes ; la règle d'avant gardée mot pour mot.
    expect(P.RELECTEUR_DE_LA_PLANCHE).toContain(P.PETITE_FINITION_DE_LA_PLANCHE);
    expect(P.PETITE_FINITION_DE_LA_PLANCHE).toMatch(/^Un signe parasite isolé, hors des mots, qui ne change aucun mot \(un accent, un trait, une barre ou un point égaré\) est une petite finition : il ne fait jamais descendre la note sous 8/);
    expect(P.PETITE_FINITION_DE_LA_PLANCHE).toContain("Mets-le dans signesIsoles, jamais dans fautes");
    expect(P.PETITE_FINITION_DE_LA_PLANCHE).toContain("Un accent ou une lettre faux dans un mot reste une faute.");
    expect(P.RELECTEUR_DE_LA_PLANCHE).toContain("- signesIsoles : chaque petit signe égaré hors des mots");
    expect(P.RELECTEUR_DE_LA_PLANCHE).not.toMatch(/crochet|commence ici|kraft|mouture|torréf/i);
  });
});

describe("l'épreuve des noms jamais dits vérifiés sans comparaison (tâche des noms, appels simulés, aucun appel payant)", async () => {
  const os = await import("node:os");
  const path = await import("node:path");
  const billing = await import("@/lib/billing");
  const { withTrace } = await import("@/lib/ai/trace");
  const J = await import("@/lib/syna-agent/journey");
  const B = await import("@/lib/syna-agent/brand-chain");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { clientDeLEssai, essaiDesNoms, FICHIER_DE_REPRISE } = await import("../scripts/syna-recette/essai-noms-outil");
  await (await import("../scripts/syna-recette/tarifs-verifies")).appliquerTarifsVerifies();
  const PHRASE = "Je n'ai rien trouvé sur Internet pour vérifier que personne n'utilise déjà ces noms dans ton métier : regarde de ton côté avant de choisir le tien.";
  const PAGE = "https://avis.example/cafe", ANNUAIRE = "https://annuaire.example/cafes";
  type Page = { url: string; title: string; category: "competitors"; excerpt: string };
  /** La tâche des noms avec des appels simulés ; `pages` dit ce que rend chaque recherche des noms gardés. */
  const essai = async (pages: (id: string) => Page[]) => {
    const appels: string[] = [], envoyes: string[] = [];
    const paye = (q: { userId: string; jobId: string }) => withTrace({ jobId: q.jobId }, async () => { const rid = billing.reserve(q.userId, 30_000, { task: "strategy", provider: "anthropic", model: "simule", jobId: q.jobId }); billing.settle(rid, 15_000, null, "strategy"); });
    const ai = (q: { userId: string; projectId: string; jobId: string }) => ({
      research: async (id: string, query: string) => { appels.push(`web:${id}`); envoyes.push(query); await paye(q); return id.startsWith("verify") ? pages(id) : [{ url: PAGE, title: "Avis sur le café", category: "customers" as const, excerpt: "« Le café frais moulu change tout le matin. »" }]; },
      ask: async (id: string, c: { kind: string; schema: { parse: (v: unknown) => unknown } }) => {
        appels.push(id); await paye(q);
        const r: Record<string, unknown> = {
          study: { quotes: [{ text: "Le café frais moulu change tout le matin.", url: PAGE }], competitors: [], mould: "des paquets kraft" },
          strategy: { job: "boire un café frais chez soi", confessions: [{ text: "je ne sais jamais quand mon café a été torréfié", quotes: [0] }], ideas: [1, 2, 3, 4].map((i) => ({ id: `i${i}`, belief: `idée ${i}`, enemy: "le café rassis", proof: "la date", cost: "torréfier chaque semaine", strong: true })) },
          team: { names: ["Fournée", "Braise", "Mouture", "Grain Franc", "Torréfie", "Cerise Rouge", "Tasse Claire"].map((name) => ({ name, detail: "le grain torréfié", second: "aucune", idea: "i1" })) },
          judge: { kept: ["Fournée", "Braise", "Mouture", "Grain Franc"].map((name) => ({ name, seen: "un grain torréfié", why: "il dit le métier" })) },
          verify: { checks: [{ name: "Braise", taken: true, url: ANNUAIRE, note: "déjà un torréfacteur" }] },
        };
        return c.schema.parse(r[c.kind]);
      },
      draw: async () => { throw new Error("interdit"); },
      look: async () => { throw new Error("interdit"); },
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "epreuve-noms-"));
    try {
      const r = await essaiDesNoms({ sortie: dir, plafondEuros: "20", client: clientDeLEssai({ CLIENT_JSON: "scripts/syna-recette/clients/torrefacteur.json" }, { sansNom: true }), ai: ai as never, lirePage: async () => "<p>« Le café frais moulu change tout le matin. »</p>", trouverLesAdresses: async () => null as never });
      const lire = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
      const cid = JSON.parse(lire(FICHIER_DE_REPRISE)).conversationId as string;
      return { r, appels, envoyes, rapport: lire("rapport.txt"), noms: JSON.parse(lire("noms.json")), cid };
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  const ANNUAIRE_DES_CAFES: Page = { url: ANNUAIRE, title: "Annuaire des cafés", category: "competitors", excerpt: "Braise, torréfacteur." };

  epreuve("nom-jamais-verifie-sans-comparaison", async () => {
    // 1. Deux recherches vides : refaite une fois, autrement formulée ; aucune vérification ; « non vérifiés », jamais « vérifiés ».
    const vide = await essai(() => []);
    expect(vide.r.arret, vide.r.arret).toBeUndefined();
    expect(vide.appels.filter((a) => /verify/.test(a))).toEqual(["web:verify-noms-1", "web:verify-noms-1-2"]);
    expect(vide.envoyes.at(-1)).not.toBe(vide.envoyes.at(-2));
    expect(vide.envoyes.at(-1)).toMatch(/entre guillemets suivi du métier du client/);
    expect(vide.envoyes.at(-1)).toMatch(/suivi du mot « marque »/);
    expect(vide.r).toMatchObject({ verifies: false, verification: "non_verifie", aDireAuClient: PHRASE });
    expect(vide.r.noms.length).toBe(4);
    expect(vide.r.noms.every((n) => n.verification === "non_verifie")).toBe(true);
    expect(vide.noms).toMatchObject({ verifies: false, verification: "non_verifie", aDireAuClient: PHRASE });
    expect(vide.rapport).toContain("Noms NON VÉRIFIÉS proposés au client : 4");
    expect(vide.rapport).not.toContain("Noms vérifiés proposés au client");
    expect(vide.rapport).toContain(`Ce que SINA dit au client : « ${PHRASE} »`);
    expect(vide.rapport).toContain("1. Fournée [non vérifié]");
    // Le parcours : l'état distinct, et ce que SINA lit de l'étape (la phrase mot pour mot, l'adresse jamais promise).
    const n = J.journeyOf(vide.cid).nomsDeLaMarque!;
    expect(n).toMatchObject({ verifies: false, verification: "non_verifie", pourquoiNonVerifie: "rien_trouve" });
    expect(n.list.every((x) => x.verification === "non_verifie")).toBe(true);
    J.updateJourney(vide.cid, (x) => { J.setStep(x, 0, "done"); J.setStep(x, 1, "doing"); });
    const contexte = await runWithLang({ ui: "fr", content: "fr" }, async () => J.journeyContext(J.journeyOf(vide.cid)));
    expect(contexte).toContain(`dis-lui, mot pour mot : « ${PHRASE} »`);
    expect(contexte).toContain("ne dis jamais que ces noms sont vérifiés ni libres");
    expect(contexte).toContain("L'adresse sur Internet n'est jamais promise");

    // 2. Une page trouvée la seconde fois : la vérification habituelle ; le nom pris est écarté ; les autres sont vérifiés.
    const seconde = await essai((id) => (id === "verify-noms-1-2" ? [ANNUAIRE_DES_CAFES] : []));
    expect(seconde.appels.filter((a) => /verify/.test(a))).toEqual(["web:verify-noms-1", "web:verify-noms-1-2", "verify-noms-1"]);
    expect(seconde.r).toMatchObject({ verifies: true, verification: "verifie", aDireAuClient: null });
    expect(seconde.r.noms.map((x) => x.nom)).toEqual(["Fournée", "Mouture", "Grain Franc"]);
    // 3. Une page trouvée dès la première fois : une seule recherche, puis la vérification habituelle.
    const premiere = await essai(() => [ANNUAIRE_DES_CAFES]);
    expect(premiere.appels.filter((a) => /verify/.test(a))).toEqual(["web:verify-noms-1", "verify-noms-1"]);
    expect(premiere.rapport).toContain("1. Fournée [vérifié]");

    // 4. Le devis de la tâche des noms compte la recherche refaite dans son maximum, pas dans le probable ; l'accord la couvre.
    const d = B.devisDesNomsVerifies();
    expect(d.lignes.find((l) => l.id === "recherche:verify:2")).toMatchObject({ appel: "web", fois: 1, toujours: false });
    expect(d.maxMicro).toBe(Math.ceil(d.lignes.reduce((t, l) => t + l.maxMicro, 0)));
    expect(d.probableMicro).toBe(Math.ceil(d.lignes.filter((l) => l.toujours).reduce((t, l) => t + l.probableMicro, 0)));
    expect((await import("@/lib/syna-agent/tools/identity")).accordGraphistes(3).nomsMicro).toBe(d.maxMicro);
    // 5. L'ancien chemin des routes suit la même règle, par la même fonction (une seule façon de faire).
    const cherchees: string[] = [];
    const faux = { research: async (id: string) => { cherchees.push(id); return []; }, ask: async () => { throw new Error("aucune vérification sans page"); } };
    expect(await B.verifierLesNoms(faux as never, "verify-1", ["Fournée"], "fiche")).toEqual({ done: true, compare: false, taken: [] });
    expect(cherchees).toEqual(["verify-1", "verify-1-2"]);
    const chaine = fs.readFileSync("src/lib/syna-agent/brand-chain.ts", "utf8");
    expect(chaine.match(/verifierLesNoms\(ai, `verify-/g)).toHaveLength(2);
    expect(chaine).not.toMatch(/ai\.research\(`verify/);
    expect(chaine).toContain('nameCheck = "non_verifie";\n      aDireDesNoms = phraseDesNomsNonVerifies(');
    const routes = B.chainQuote({ routes: 3, images: false }), verifiees = B.chainQuote({ routes: 3, images: false, done: ["brand:verify:1"] });
    expect(routes.maxMicro - verifiees.maxMicro).toBeGreaterThan(routes.probableMicro! - verifiees.probableMicro!);
    // 6. Une tâche d'avant, sans comparaison gardée, n'est jamais relue comme vérifiée.
    expect(B.etatDeLaVerification({ done: true, taken: [] }).verification).toBe("non_verifie");
    expect(J.phraseDesNomsMontres({ verifies: true })).toBeNull();
  });
});

describe("l'épreuve de la planche en vrai de Mouture, étape 5 (verdicts réels, aucun appel)", async () => {
  const P = await import("@/lib/syna-agent/planche-en-vrai");
  const F = "tests/fixtures/torrefacteur-planche-en-vrai";
  const PRODUITS = ["cafés en grains", "cafés moulus", "coffrets"], LOGO = { nom: "Mouture", phrase: ["TORRÉFACTION ARTISANALE"] };
  const inventaire = P.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${F}/inventaire-reponse.json`, "utf8")));
  const verdict = (n: string) => (JSON.parse(fs.readFileSync(`${F}/${P.def(n as never).groupe}-1-verdict.json`, "utf8")).verdict as { images: { case: string }[] }).images.find((x) => x.case === n) as never as import("@/lib/syna-agent/planche-en-vrai").ImageRelue;
  const raisons = (n: string) => P.raisonsDuRefusEnVrai(verdict(n), { inventaire: P.caseLue(inventaire, n), personnes: false, photo: false, element: n, logo: LOGO, produits: PRODUITS });

  const rejeuTextesDuLogoEtFaitsInventes = async () => {
    // Les textes du logo, jamais en trop là où est le logo ; un mot du logo mal écrit le reste.
    for (const n of ["publication-1x1", "publication-9x16", "site-ordinateur"]) expect(raisons(n), n).toEqual([]);
    for (const n of ["produit-1", "produit-2", "reference-4"]) expect(raisons(n).join(" "), n).not.toMatch(/« TORRÉFACTION »|« ARTISANALE »|« MOUTURE »/);
    expect(P.sansLesTextesDuLogo(["TORÉFACTION", "ARTISANALE", "MOUTURE"], LOGO)).toEqual(["TORÉFACTION"]);
    // La consigne de reprise en HD : la règle des preuves mot pour mot, puis la ligne des étiquettes, en positif.
    const t = P.texteDeLElement({ element: "produit-3", nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS });
    expect(t.startsWith(`${P.REGLE_APERCU} ${P.regleDuLogo("Mouture")} `)).toBe(true);
    expect(t).toContain("Les étiquettes et les emballages ne portent que les textes de l'aperçu, le nom de la marque, la phrase de son logo et les noms des produits du client : « Cafés en grains », « Cafés moulus », « Coffrets » ; aucune date, aucune origine, aucun chiffre n'y est ajouté.");
    // Le relecteur reçoit la fiche et la phrase, relève les inventions à part ; sa consigne ne nomme aucun client d'essai.
    const d = P.demandeAuRelecteurEnVrai({ nom: "Mouture", personnes: false, groupe: "produits", cases: [{ element: "produit-3", photo: false }], produits: PRODUITS, phrase: LOGO.phrase });
    expect(d).toMatch(/« cafés en grains », « cafés moulus », « coffrets »/);
    expect(P.RELECTEUR_EN_VRAI).toMatch(/- inventes : /);
    expect(P.RELECTEUR_EN_VRAI).not.toMatch(/Mouture|ARABICA|PÉROU/);
    // Les faits et les produits inventés font refuser, cités au compte rendu.
    expect(raisons("produit-3")[0]).toBe(`${P.DEBUT_FAITS_INVENTES_EN_VRAI}« L'ARABY DE PÉROU », « 100% ARABICA »`);
    expect(raisons("reference-5")[0]).toMatch(/« DEPUIS 1928 »/);
    expect(raisons("reference-6")[0]).toMatch(/« L'ARABICA PUR BRÉSIL »/);
    const base = { ...verdict("produit-2"), textesLus: ["MOUTURE", "TORRÉFACTION ARTISANALE", "CAFÉ MOULU"] };
    const o = { inventaire: P.caseLue(inventaire, "produit-2"), personnes: false, photo: false, element: "produit-2", logo: LOGO, produits: PRODUITS };
    expect(P.raisonsDuRefusEnVrai({ ...base, inventes: [{ ou: "étiquette", texte: "Café moulu" }] }, o)).toEqual([]);
    expect(P.raisonsDuRefusEnVrai({ ...base, inventes: [{ ou: "étiquette", texte: "Grand cru" }] }, o)[0]).toMatch(/^faits ou produits inventés/);
    // La reprise ne renvoie jamais un texte inventé ni un mot en trop ; elle rappelle les noms de la fiche.
    for (const n of ["produit-3", "reference-5", "reference-6"]) {
      const r = P.texteDeLElement({ element: n as never, nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS, raisons: P.raisonsPourLeDessinateurEnVrai(raisons(n), { produits: PRODUITS }) });
      const reprise = r.slice(r.indexOf("À corriger"));
      for (const x of ["PÉROU", "BRÉSIL", "100%", "ARABICA", "1928"]) expect(reprise, `${n} : ${x}`).not.toContain(x);
      expect(reprise).toContain("« Cafés en grains », « Cafés moulus », « Coffrets »");
    }
  };
  // Remplacée le 27 novembre 2026 par faits-a-montrer-demandes-avant-la-marque, qui la rejoue en entier (sans fait donné).
  rejeuxPartages.textesDuLogoEtFaitsInventes = rejeuTextesDuLogoEtFaitsInventes;
  epreuve("planche-en-vrai-textes-du-logo-et-faits-inventes", rejeuTextesDuLogoEtFaitsInventes);
});

describe("l'épreuve des erreurs techniques (une tâche au résultat incertain, sans aucun appel à l'IA)", () => {
  epreuve("erreur-technique-jamais-montree-au-client", async () => {
    const { createUser } = await import("@/lib/auth");
    const { all, one, run: sql, id: newId, now } = await import("@/lib/db");
    const { claimNext, enqueue, failJob, getJob, publicJob } = await import("@/lib/jobs");
    const { uncertainMediaError } = await import("@/lib/ai/media-providers");
    const { runWithLang } = await import("@/lib/i18n-server");
    const TECHNIQUE = /gpt-image|sunburst|openai|fournisseur|provider|Connection error|fetch failed|incertain|uncertain|Vérifiez|consommation|coût maximal/i;
    const coupure = () => uncertainMediaError(Object.assign(new Error("Connection error."), { name: "APIConnectionError", cause: new Error("fetch failed") }), { provider: "openai", model: "gpt-image-2.5-sunburst", task: "image_generation" });
    const essai = async (avant?: (jobId: string, userId: string) => void, lang: "fr" | "en" = "fr") => {
      const u = await createUser(`ep${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.fr`, "motdepasse-test", "T");
      const type = `epreuve.panne.${Math.random().toString(36).slice(2, 7)}`;
      const j = enqueue({ userId: u.id, type, label: "Planche en vrai", payload: {} });
      claimNext([type]);
      avant?.(j.id, u.id);
      runWithLang({ ui: lang }, () => failJob(getJob(j.id)!, coupure()));
      const fin = getJob(j.id)!;
      return { fin, type, u, notes: all<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE user_id = ?", u.id) };
    };
    // 1. Une image : la phrase de SINA, partout où le client lit la tâche ; rien de technique.
    const une = await essai();
    const PHRASE = "J'ai gardé tout ce qui est fait. Une image n'a pas pu être créée, à cause d'un problème de connexion : je peux la refaire quand tu veux.";
    expect(une.fin.message).toBe(PHRASE);
    expect(publicJob(une.fin).error).toBe(PHRASE);
    expect(une.notes.map((n) => n.body)).toEqual([PHRASE]);
    for (const t of [une.fin.message, publicJob(une.fin).error, ...une.notes.flatMap((n) => [n.title, n.body])]) expect(String(t)).not.toMatch(TECHNIQUE);
    // 2. Le détail reste au Studio : la tâche (page d'administration) et le journal des erreurs.
    expect(une.fin.error).toMatch(/Résultat incertain chez openai:gpt-image-2\.5-sunburst \(Connection error\.\).*fetch failed/);
    expect(one<{ message: string }>("SELECT message FROM error_log WHERE user_id = ? AND scope = ?", une.u.id, `tache:${une.type}`)?.message).toMatch(/openai:gpt-image-2\.5-sunburst/);
    // 3. Plusieurs images : au pluriel. En anglais : la même phrase, traduite.
    const deux = await essai((jid, uid) => { for (let i = 0; i < 2; i++) sql("INSERT INTO ai_reservations (id, user_id, amount, status, task, job_id, created_at, settled_at) VALUES (?,?,?,?,?,?,?,?)", newId(), uid, 1000, "uncertain", "image_generation", jid, now(), now()); });
    expect(deux.fin.message).toBe("J'ai gardé tout ce qui est fait. 2 images n'ont pas pu être créées, à cause d'un problème de connexion : je peux les refaire quand tu veux.");
    const en = await essai(undefined, "en");
    expect(en.fin.message).toBe("I kept everything that's done. One image couldn't be created because of a connection problem: I can redo it whenever you like.");
    expect(en.fin.message).not.toMatch(TECHNIQUE);
  });
});

describe("l'épreuve des textes du client alignés (tutoiement, aucun mot technique, aucun euro pour l'IA ; sans aucun appel à l'IA)", () => {
  epreuve("textes-du-client-alignes", async () => {
    const { createUser } = await import("@/lib/auth");
    const { all, id: newId, now, run: sql } = await import("@/lib/db");
    const J = await import("@/lib/jobs");
    const { operationPending } = await import("@/lib/billing");
    const { friendlyToolError } = await import("@/lib/tool-errors");
    const { runWithLang } = await import("@/lib/i18n-server");
    const { PREFIXE_ECHEC_FR, PREFIXE_ECHEC_EN, vraiEchec } = await import("@/lib/syna-agent/conversation");
    const S = await import("@/lib/syna-agent/custom-theme/site-job");
    const INTERDIT = /\b(vous|votre|vos|vôtre)\b|fournisseur|\bprovider\b|\bAPI\b|moteur local|local engine|erreur \d{3}|error \d{3}|Codespace|sudo|ffmpeg|ENOENT|\bgpt-|dall-?e|\d\s?€|€\s?\d|faites vérifier|résultat incertain|uncertain outcome|coût maximal/i;
    // 1. L'étape déjà lancée et l'outil absent : la phrase de SINA, en français et en anglais.
    for (const ui of ["fr", "en"] as const) {
      let deja: unknown; try { runWithLang({ ui, content: ui }, () => operationPending()); } catch (e) { deja = e; }
      expect((deja as InstanceType<typeof J.UserFacingError>).code).toBe(J.CODE_DEJA_LANCEE);
      expect((deja as Error).message).not.toMatch(INTERDIT);
      expect(runWithLang({ ui, content: ui }, () => friendlyToolError("spawn ffmpeg ENOENT"))).not.toMatch(INTERDIT);
    }
    // 2. Le site coupé en route, une tâche réelle : le client lit la phrase de SINA, le détail reste au Studio, et la
    // reprise reconnaît la coupure par son code (étape déjà lancée comme tâche coupée), jamais par le texte.
    const u = await createUser(`ep${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.fr`, "motdepasse-test", "T");
    const coupe = (err: unknown) => {
      const projet = `p-${newId()}`, t = now(), job = newId();
      sql("INSERT INTO jobs (id, user_id, project_id, type, payload, status, run_at, created_at, updated_at, attempts, max_attempts) VALUES (?,?,?,?,?,?,?,?,?,?,?)", job, u.id, projet, S.SINA_SITE_JOB, JSON.stringify({ projectId: projet, consigne: "Franc", capMicro: 1_000_000 }), "running", t, t, t, 1, 3);
      J.failJob(J.getJob(job)!, err, { permanent: true });
      return { projet, job, fin: J.getJob(job)! };
    };
    let deja: unknown; try { operationPending(); } catch (e) { deja = e; }
    const a = coupe(deja);
    expect(S.creationCoupee(a.projet)).toMatchObject({ id: a.job });
    const b = coupe(new J.ErreurAuDetailDuStudio("Interrompue pendant un appel IA payant ; coût maximal compté, rendu après la facture du fournisseur.", "J'ai gardé tout ce qui est fait et je ne relance rien d'office. Dis-moi quand tu veux que je reprenne.", J.CODE_TACHE_COUPEE));
    expect(S.creationCoupee(b.projet)).toMatchObject({ id: b.job });
    expect(b.fin.error).toMatch(/fournisseur/);
    for (const x of [a.fin.message, J.publicJob(a.fin).error, b.fin.message, J.publicJob(b.fin).error]) expect(String(x)).not.toMatch(INTERDIT);
    for (const n of all<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE user_id = ?", u.id)) expect(`${n.title} ${n.body}`).not.toMatch(INTERDIT);
    // Un autre refus, même avec « incertain » dans son texte : il se refait.
    expect(S.creationCoupee(coupe(new J.UserFacingError("Résultat incertain du contrôle", "COPY_FACTS_REJECTED")).projet)).toBeNull();
    // 3. Le fil de SINA : une panne se dit comme SINA la dirait ; reconnue comme panne, anciens résumés compris.
    expect(vraiEchec({ tool: "catalogue.update", summary: `${PREFIXE_ECHEC_FR}base indisponible` })).toBe(true);
    expect(vraiEchec({ tool: "catalogue.update", summary: `${PREFIXE_ECHEC_EN}base unavailable` })).toBe(true);
    expect(vraiEchec({ tool: "catalogue.update", summary: "Échec de l'outil : base indisponible" })).toBe(true);
    const fil = fs.readFileSync("src/components/studio/syna-thread.tsx", "utf8");
    expect(fil).not.toMatch(/t\("Erreur : "|L'exécution s'est arrêtée/);
    // 4. Les textes relevés : plus aucun ne vouvoie, ne parle technique ni n'affiche d'euros pour l'IA.
    const relevees: [string, RegExp][] = [
      ["src/lib/billing.ts", /faites vérifier le résultat incertain/],
      ["src/lib/ai/media-providers.ts", /conservé chez le fournisseur/],
      ["src/lib/social-v2/autopilot.ts", /recharge de 10 €|€10 top-up/],
      ["src/lib/social-v2/scheduler.ts", /vérifiez sur/],
      ["src/lib/social-v2/automations.ts", /votre (accord|validation)/],
      ["src/lib/engine/cutouts.ts", /au vôtre|Ajoutez une photo/],
      ["src/lib/engine/images.ts", /votre photo/],
      ["src/lib/engine/custom-theme.ts", /\bVotre thème/],
      ["src/lib/syna-agent/mockup-code/job.ts", /\bVotre site/],
      ["src/lib/tool-errors.ts", /redémarrez-le|tapez dans le terminal/],
      ["src/lib/http.ts", /réessayez dans un instant/],
      ["src/components/billing-client.tsx", /moteur local/],
      ["src/components/studio/cost-confirm.tsx", /moteur local du studio/],
      ["src/app/syna-fondations/vitrine.tsx", /erreur 503|Qwen-Image/],
    ];
    for (const [f, rx] of relevees) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(rx);
  });
});

describe("l'épreuve de la planche en vrai de Mouture identique à l'aperçu A (vrais fichiers, aucun appel)", async () => {
  const P = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const { logoDetoure } = await import("@/lib/syna-agent/brand-images");
  type NomElement = import("@/lib/syna-agent/planche-en-vrai").NomElement;
  const F = "tests/fixtures/torrefacteur-planche-en-vrai";
  const PRODUITS = ["cafés en grains", "cafés moulus", "coffrets"], LOGO = { nom: "Mouture", phrase: ["TORRÉFACTION ARTISANALE"] };
  const inventaire = P.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${F}/inventaire-reponse.json`, "utf8")));
  const v2 = (n: NomElement) => (JSON.parse(fs.readFileSync(`${F}/${P.def(n).groupe}-2-verdict.json`, "utf8")).verdict as import("@/lib/syna-agent/planche-en-vrai").RelectureDuGroupe).images.find((x) => x.case === n)!;
  const raisons = (n: NomElement) => P.raisonsDuRefusEnVrai(v2(n), { inventaire: P.caseLue(inventaire, n), personnes: false, photo: false, element: n, logo: LOGO, produits: PRODUITS });
  const routeMouture = { key: "A", name: "Mouture", slogan: "TORRÉFACTION ARTISANALE", palette: { dark: "#2B140E" }, board: { planche: { domaine: "mouturefrance.fr", statut: "disponible", annee: 2026 } } } as unknown as import("@/lib/syna-agent/brand-routes").Route;
  const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const rejeuMouture = async (o: Retrait = {}) => {
    // Tout ce que demandaient les deux épreuves remplacées, sauf la police nommée au catalogue de genre compatible et le
    // logo empilé identique au principal.
    expect(rejeuxPartages.finitionsEtPolice && rejeuxPartages.identiqueALApercu).toBeTruthy();
    await rejeuxPartages.finitionsEtPolice!({ policeNommeeRemplacee: false });
    await rejeuxPartages.identiqueALApercu!({ empileDuCode: false, ...o });
    const demo = await sharp(`${F}/apercu-planche-A-gardee.jpg`).resize(P.TAILLE_DEMO.w, P.TAILLE_DEMO.h, { fit: "fill" }).png().toBuffer();
    const d = await P.decouperLesApercus(demo, "standard");
    const det = await logoDetoure(fs.readFileSync(`${F}/logo-joint.png`)), logo = det.ok ? det.png : fs.readFileSync(`${F}/logo-joint.png`);
    // 1 et 2. Les monochromes lisibles, l'horizontal repris de l'aperçu ; sur la planche, ces tuiles gardent l'aperçu.
    const a = (await C.logoAAplats(logo))!;
    expect(a).toBeTruthy();
    const v = await C.versionsDuLogo({ logo, separation: await C.separerSymbole(logo), couleur: await C.couleurDuLogo(logo), sombre: "#2E1A12", clair: "#FCFAF7", monoClair: "#C89B6B", nom: "Mouture", bas: "TORRÉFACTION ARTISANALE", police: T.POLICE_DU_BADGE, tuiles: d.apercus });
    const ref = v.versions["logo-principal"];
    expect(await C.contrasteDesLettres(ref, v.versions["monochrome-fonce"], "#FCFAF7", a.seuil)).toBeGreaterThanOrEqual(C.CONTRASTE_MIN_DES_LETTRES);
    expect(await C.contrasteDesLettres(ref, v.versions["monochrome-clair"], "#222222", a.seuil)).toBeGreaterThanOrEqual(C.CONTRASTE_MIN_DES_LETTRES);
    expect(await C.contrasteDesLettres(logo, await C.monochromeAuxCreux(logo, "#FFFFFF", a.seuil, "claires"), "#2E1A12", a.seuil)).toBeGreaterThanOrEqual(C.CONTRASTE_MIN_DES_LETTRES);
    expect(v.depuisLApercu).toContain("logo-horizontal");
    if (o.sansCompactNiEmpile) expect(Object.keys(v.versions).join(" ")).not.toMatch(/compact|empile/);
    else expect(v.depuisLApercu).toContain("logo-empile");
    expect(v.versions["logo-horizontal"].equals(ref)).toBe(false);
    if (!o.sansCompactNiEmpile) expect((v.versions as Record<string, Buffer>)["logo-empile"].equals(ref)).toBe(false);
    const tu = await C.tuilesDuBloc01({ demo, boites: d.boites, versions: v.versions, depuisLApercu: v.depuisLApercu });
    for (const x of ["logo-horizontal", "monochrome-fonce", "monochrome-clair", "inverse"] as const) expect(tu.tuilesDeLApercu, x).toContain(x);
    // 3. Les polices : Montserrat en titres (à gauche), jamais remplacée ; Playfair Display en textes.
    const lues = P.policesDeLApercu(inventaire);
    expect(C.policeDuCatalogue(lues.titres, 700)).toMatchObject({ famille: "Montserrat", remplacee: false });
    expect(C.policeDuCatalogue(lues.textes, 400)).toMatchObject({ famille: "Playfair Display", remplacee: false });
    expect(C.policeDuCatalogue({ nom: "Nunito", genre: "manuscrite", procheDuCatalogue: "Caveat" }, 400)).toMatchObject({ famille: "Caveat", pourquoi: "genre" });
    // 4. Le bandeau : aucun débris écrit, aucune encre de l'ancien titre, les bandes gardent la photo.
    const t = T.textesDeLaPlanche(inventaire, routeMouture);
    expect(t.haut).toEqual([]);
    expect(t.hautDansLeLogo).toBe(true);
    const planche = await C.assemblerLaPlanche({
      demo, boites: d.boites, pastilles: P.lesCases("standard").pastilles, images: new Map([["ouverture-planche", await sharp(`${F}/ouverture-planche-gardee-hd.jpg`).png().toBuffer()]]),
      versions: Object.fromEntries(C.VERSIONS_DU_LOGO.map((x) => [x, logo])) as Record<import("@/lib/syna-agent/planche-en-vrai-code").VersionDuLogo, Buffer>, palette: [],
      polices: { titres: C.policeDuCatalogue(lues.titres, 700), textes: C.policeDuCatalogue(lues.textes, 400) }, signature: t.haut, titres: new Map(), blocs: new Map([["ton", null], ["seo", null]]), encre: "#2B140E", hautDansLeLogo: t.hautDansLeLogo,
    });
    const { data, info } = await sharp(planche).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { data: a0, info: ai } = await sharp(demo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const haut = d.boites.get("haut")!, ob = d.boites.get("ouverture-planche")!, e = C.encresDuHaut(a0, ai.width, haut, C.fondDe(a0, ai.width, haut));
    let encre = 0;
    for (let y = 20; y < (ob[3] - 10) * 2; y++) for (let x = (e.logo![2] + 8) * 2; x < (ob[0] + 40) * 2; x++) { const i = (y * info.width + x) * 3; if (lum(data[i], data[i + 1], data[i + 2]) < 110) encre++; }
    expect(encre).toBe(0);
    const droite: number[] = [];
    for (let y = ob[1] * 2 + 40; y < ob[3] * 2 - 40; y += 3) for (let x = ob[2] * 2 - 60; x < ob[2] * 2 - 10; x += 3) { const i = (y * info.width + x) * 3; droite.push(lum(data[i], data[i + 1], data[i + 2])); }
    expect(droite.sort((p, q) => p - q)[droite.length >> 1]).toBeLessThan(170);
    // 5. Les faux refus : noms des produits et texte de l'aperçu répété jamais en trop ; ce qui reste à refaire.
    for (const n of ["publication-4x5", "produit-3", "emballage", "reference-6"] as const) expect(raisons(n), n).toEqual([]);
    expect(raisons("site-telephone").join(" ")).not.toMatch(/« Cafés »|« Coffrets »/);
    expect(raisons("produit-2").join(" ")).toMatch(/« EXCELLENCE »/);
    expect(raisons("reference-5").join(" ")).toMatch(/« Qualité »/);
    expect(P.RELECTEUR_EN_VRAI).toContain("aussiSurLApercu");
  };
  epreuve("planche-en-vrai-pas-identique-a-l-apercu-mouture", () => rejeuMouture());

  const rejeuRepriseHd = async (o: Retrait = {}) => {
    // Tout ce que demandait l'épreuve remplacée (son rejeu ne juge pas la coupe de reference-4).
    await rejeuMouture(o);
    const R = `${F}/reprise-trois-images`;
    const reprise = [
      ...P.RelectureDuGroupeSchema.parse(JSON.parse(fs.readFileSync(`${R}/relecture-produits-reprise-verdict.json`, "utf8"))).images,
      ...P.RelectureDuGroupeSchema.parse(JSON.parse(fs.readFileSync(`${R}/relecture-references-reprise-verdict.json`, "utf8"))).images,
    ];
    const vr = (n: NomElement) => reprise.find((x) => x.case === n)!;
    const juge = (n: NomElement, v = vr(n)) => P.raisonsDuRefusEnVrai(v, { inventaire: P.caseLue(inventaire, n), personnes: false, photo: false, element: n, logo: LOGO, produits: PRODUITS });
    // reference-4, essai 2 : sa coupe, « comme dans l'aperçu », n'est plus reprochée ; elle reste à refaire pour ses étiquettes.
    expect(raisons("reference-4").join(" ")).not.toMatch(/coupé ou collé au bord/);
    expect(raisons("reference-4").join(" ")).toMatch(/manquent : « CAFÉ »/);
    // 1. La ligne des petits textes, en positif, dans la ligne de l'élément, pour toute image ; la règle des preuves intacte.
    expect(P.MICRO_TEXTES_EN_VRAI).toBe("Les petits textes illisibles de l'aperçu restent de simples traits ou une texture, sans aucun mot lisible ; seuls les mots déjà lisibles sur l'aperçu sont écrits.");
    for (const n of P.NOMS_DES_ELEMENTS) {
      const t = P.texteDeLElement({ element: n, nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS });
      expect(t.startsWith(`${P.REGLE_APERCU} ${P.regleDuLogo("Mouture")} `), n).toBe(true);
      expect(t, n).toContain(P.MICRO_TEXTES_EN_VRAI);
    }
    expect(P.texteSansLaLigneDesTextes(P.texteDeLElement({ element: "produit-1", nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS }), PRODUITS)).toBe(fs.readFileSync(`${F}/produit-1-1-texte-envoye.txt`, "utf8"));
    for (const c of [P.MICRO_TEXTES_EN_VRAI, P.RELECTEUR_EN_VRAI]) expect(c).not.toMatch(/Mouture|ARABICA|ÉTIOPIE|Paris|FRANCE|PÉROU|1928|Écume|Racine/);
    expect(P.RELECTEUR_EN_VRAI).toContain("un mot lisible écrit à sa place est un texte inventé");
    // 2. Le nom et la phrase du logo, exacts, jamais une faute là où le logo est ; la reprise du réassemblage les reçoit.
    for (const n of ["produit-2", "reference-4"] as const) expect(juge(n).join(" "), n).not.toMatch(/« TORRÉFACTION »|« ARTISANALE »|« MOUTURE »/);
    expect(P.RELECTEUR_EN_VRAI).toContain("Le nom de la marque et la phrase de son logo, écrits exactement, ne sont jamais une faute, où que le logo soit posé");
    const outil = fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai-outil.ts", "utf8");
    const appel = outil.slice(outil.indexOf("T.reprendreDesCasesEnVrai("), outil.indexOf("T.reprendreDesCasesEnVrai(") + 600);
    expect(appel).toContain("produits: o.client.produits");
    expect(appel).toContain("phrase: o.phrase");
    // 3. La coupe fidèle à l'aperçu : jamais reprochée, ses mots tronqués non plus ; une coupe qui n'est pas dite fidèle, si.
    expect(juge("reference-4")).toEqual([`${P.DEBUT_FAITS_INVENTES_EN_VRAI}« 100% ARABICA », « TORRÉFIÉ EN FRANCE », « 100% »`]);
    const sansFait = { ...vr("reference-4"), inventes: [], textesLus: ["MOUTURE", "CAFÉ EN GRAINS"], note: 9 };
    expect(juge("reference-4", { ...sansFait, pourquoi: "La composition est fidèle à l'aperçu, mais « GRAINS » touche le bord droit." })).toEqual(["un texte est coupé ou collé au bord"]);
    expect(juge("reference-4", { ...sansFait, pourquoi: "", coupeCommeSurLApercu: true })).toEqual([]);
    expect(P.RELECTEUR_EN_VRAI).toContain("- coupeCommeSurLApercu : ");
    // Les trois images, rejugées : aucune gardée, chacune pour un mot lisible écrit à la place d'un petit texte de l'aperçu.
    expect(juge("produit-2")[0]).toBe(`${P.DEBUT_FAITS_INVENTES_EN_VRAI}« ÉTIOPIENNE »`);
    expect(juge("reference-5")[0]).toBe(`${P.DEBUT_FAITS_INVENTES_EN_VRAI}« Café de Paris »`);
    for (const n of ["produit-2", "reference-4", "reference-5"] as const) {
      const t = P.texteDeLElement({ element: n, nom: "Mouture", logo: n !== "reference-5", photo: false, personnes: false, produits: PRODUITS, raisons: P.raisonsPourLeDessinateurEnVrai(juge(n), { produits: PRODUITS }) });
      expect(t, n).not.toMatch(/ÉTIOPIENNE|ARABICA|100%|FRANCE|Paris/);
      expect(t, n).toContain(P.MICRO_TEXTES_EN_VRAI);
      expect(t, n).toContain(P.ligneDesTextesEnVrai(PRODUITS));
    }
    // 4. La palette du bloc 02 : codes et légendes à l'encre pleine de l'aperçu, nets.
    const demo = await sharp(fs.readFileSync(`${F}/apercu-planche-A-gardee.jpg`)).resize(P.TAILLE_DEMO.w, P.TAILLE_DEMO.h, { fit: "fill" }).png().toBuffer();
    const cases = P.lesCases("standard"), b0 = cases.cases.palette;
    const palette = ["#2E1A12", "#A86B3A", "#C89B6B", "#F6E9D7", "#7B8470"].map((hex, i) => ({ hex, nom: inventaire.couleurs[i].nom, mots: inventaire.couleurs[i].mots }));
    const pol = (cle: string, famille: string, poids: number) => ({ cle, famille, fichier: "", poids, handle: `${cle}_n${String(poids)[0]}`, lue: famille, remplacee: false });
    const png = await C.assemblerLaPlanche({ demo, boites: new Map([["palette", b0]]), pastilles: cases.pastilles, images: new Map(), versions: {} as never, palette,
      polices: { titres: pol("montserrat", "Montserrat", 700), textes: pol("playfair_display", "Playfair Display", 400) }, signature: [], titres: new Map(), blocs: new Map(), encre: "#2E1A12", motsLus: T.lignesDesMotsLues(inventaire) });
    const lumW = (hx: string) => { const c = C.rgbDe(hx).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const contraste = (a: string, b: string) => (Math.max(lumW(a), lumW(b)) + 0.05) / (Math.min(lumW(a), lumW(b)) + 0.05);
    const lignes = async (p: Buffer, k: number) => {
      const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true }), b = b0.map((v) => v * k) as import("@/lib/syna-agent/planche-en-vrai").Boite, fond = C.fondDe(data, info.width, b);
      return { fond, l: C.lignesSousLesPastilles(data, info.width, b, cases.pastilles.map(([x, y, r]) => [x * k, y * k, r * k] as [number, number, number]), fond) };
    };
    const a = await lignes(demo, 1), z = await lignes(png, 2);
    for (let i = 0; i < 5; i++) {
      expect(z.l[i]?.length, `pastille ${i + 1}`).toBe(a.l[i]?.length);
      for (let k = 1; k < a.l[i]!.length; k++) {
        expect(contraste(z.l[i]![k].couleur, z.fond), `${i}:${k}`).toBeGreaterThanOrEqual(contraste(a.l[i]![k].plein!, a.fond) * 0.97);
        expect(contraste(z.l[i]![k].couleur, z.fond), `${i}:${k}`).toBeGreaterThan(contraste(a.l[i]![k].couleur, a.fond));
      }
    }
  };
  rejeuxPartages.repriseHd = rejeuRepriseHd;
  epreuve("planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe", () => rejeuRepriseHd());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2", () => rejeuRepriseHd({ sansCompactNiEmpile: true }));
  /**
   * Sa version du 29 novembre 2026 : le même rejeu en entier, puis la règle des rôles des polices de la marque, sur les vrais
   * inventaires de Havane et de Mouture (le spécimen garde son ordre ; la marque prend Playfair Display pour ses titres).
   */
  /** Le rejeu de planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuPolicesDeLaMarque = async (o: AuClient = {}) => {
    await rejeuRepriseHd({ sansCompactNiEmpile: true, ...(o.auClient ? { auClient: true } : {}) });
    const P = await import("@/lib/syna-agent/planche-en-vrai"), C = await import("@/lib/syna-agent/planche-en-vrai-code"), S = await import("@/lib/syna-agent/brand-sheet");
    const { runWithLang } = await import("@/lib/i18n-server");
    const lire = (f: string) => P.InventaireSchema.parse(JSON.parse(fs.readFileSync(f, "utf8")));
    for (const f of ["tests/fixtures/maroquinerie-planche-en-vrai/inventaire-reponse.json", "tests/fixtures/torrefacteur-planche-en-vrai/inventaire-reponse.json"]) {
      const inv = lire(f);
      expect(P.policesDeLApercu(inv).titres.nom, f).toBe("Montserrat");
      const m = P.policesDeLaMarque(inv);
      expect([m.titres.nom, m.textes.nom], f).toEqual(["Playfair Display", "Montserrat"]);
      const specimen = { titres: C.policeDuCatalogue(P.policesDeLApercu(inv).titres, 700), textes: C.policeDuCatalogue(P.policesDeLApercu(inv).textes, 400) };
      const marque = C.policesChoisiesDeLaMarque(specimen, inv);
      expect([marque.titres.handle, marque.textes.handle], f).toEqual(["playfair_display_n7", "montserrat_n4"]);
      const ev = { planche: { id: "p", w: 3072, h: 4608 }, logos: [], palette: [], polices: specimen, inventaire: inv, elements: [] } as never as import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai;
      expect(runWithLang({ ui: "fr", content: "fr" }, () => S.vueEnVrai(ev, "pid", (id) => `/f/${id}`))!.polices.map((p) => p.famille), f).toEqual(["Playfair Display", "Montserrat"]);
    }
    // Le genre des grandes phrases relevé par l'inventaire décide ; un mot « titre » sur l'aperçu fait foi.
    const havane = lire("tests/fixtures/maroquinerie-planche-en-vrai/inventaire-reponse.json");
    expect(P.INVENTAIRE_SYSTEM).toContain("grandsTitres : le genre");
    expect(P.policesDeLaMarque({ ...havane, grandsTitres: "sans" }).titres.nom).toBe("Montserrat");
    expect(P.policesDeLaMarque({ ...havane, cases: havane.cases.map((c) => (c.case === "typographies" ? { ...c, textes: ["Titres : Montserrat", "Textes : Playfair Display"] } : c)) }).titres.nom).toBe("Montserrat");
    // La marque du projet (site, charte) relue sur la planche prend les mêmes rôles, dans la tâche comme au réassemblage.
    const src = fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8");
    expect(src).toContain("fonts: { heading: m.titres.handle, body: m.textes.handle }");
    expect(src.match(/marqueRelueSurLaPlanche\([^)]*inventaire\)/g)).toHaveLength(2);
  };
  epreuve("planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3", () => rejeuPolicesDeLaMarque());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité des épreuves qu'elle reprend comptées au client.
  epreuve("planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v4", () => rejeuPolicesDeLaMarque({ auClient: true }));
  it("l'accord écrit du propriétaire pour les polices de la marque (29 novembre 2026) nomme l'épreuve remplacée et celle qui la remplace", () => {
    expect(ACCORD_POLICES).toMatch(/^« Oui, marque planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2 comme remplacée par ma décision du 29 novembre/);
    expect(ACCORD_POLICES).toContain(POLICES_DE_LA_MARQUE.remplacee);
    expect(ACCORD_POLICES).toContain(POLICES_DE_LA_MARQUE.par);
    expect(EPREUVES.find((x) => x.id === POLICES_DE_LA_MARQUE.remplacee)!.remplaceePar).toMatchObject({ mots: ACCORD_POLICES, epreuve: POLICES_DE_LA_MARQUE.par });
  });
});

describe("l'épreuve des faits à montrer, demandés avant la marque (27 novembre 2026, aucun appel)", async () => {
  const F = await import("@/lib/syna-agent/faits-a-montrer");
  const J = await import("@/lib/syna-agent/journey");
  const P = await import("@/lib/syna-agent/planche-de-marque");
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const { lintClaims } = await import("@/lib/ai/tasks");

  const rejeuFaits = async (rt: Retrait = {}) => {
    // Tout ce que demandaient les deux épreuves remplacées, rejoué sans fait donné.
    expect(rejeuxPartages.produitsDeLaFiche && rejeuxPartages.textesDuLogoEtFaitsInventes).toBeTruthy();
    await rejeuxPartages.produitsDeLaFiche!(rt);
    await rejeuxPartages.textesDuLogoEtFaitsInventes!();
    // 1. Le cahier, lu par le code ; ses parties choisies d'après l'activité et l'offre ; aucune question sur le logo.
    const j = { start: { business: { value: "products", status: "answered", source: "client", at: 1 }, offer: { value: "Je torréfie et je vends en ligne des cafés en grains et moulus.", status: "answered", source: "client", at: 1 } } } as never;
    expect(F.sujetsDuParcours(j).map((s) => s.sujet)).toEqual(["noms", "formats", "origine", "mentions", "fabrication", "torrefaction", "notes_de_gout", "annee", "ville"]);
    expect(F.cahierDesFaits().flatMap((p) => p.sujets.map((s) => s.question)).join(" ")).not.toMatch(/logo|Mouture|Écume|Racine|Tenon/i);
    // 2. Le résumé attend : les noms, l'année et la ville restent à demander ; la consigne dit les deux réponses permises.
    expect(F.faitsAAborder(j, []).map((x) => x.sujet)).toEqual(["noms", "annee", "ville"]);
    const jj = J.emptyJourney(); jj.start = (j as { start: typeof jj.start }).start;
    expect(J.guideDeLEtape(jj)).toMatch(/« je ne sais pas » ou « je préfère ne pas le montrer »/);
    expect(fs.readFileSync("src/lib/syna-agent/tools/start.ts", "utf8")).toContain("Faits à montrer pas encore demandés");
    // 3. Un fait déjà répondu ne se redemande jamais ; les deux boutons sous la question d'un fait.
    const connus: import("@/lib/syna-agent/faits-a-montrer").FaitAMontrer[] = [{ sujet: "annee", etat: "ne_sait_pas", at: 1 }];
    expect(F.faitsRedemandes({ message: "", question: { text: "Depuis quand existe ton entreprise ?" } }, j, connus)).toEqual(["annee"]);
    expect(F.avecLesChoixDesFaits({ question: { text: "Ta ville ?" }, askField: "fait:ville" }).question!.choices).toEqual(["Je ne sais pas", "Je préfère ne pas le montrer"]);
    // 5 et 6. Les mentions vraies : écrites, jamais inventées ; tout le reste refusé ; ce qu'il ne veut pas montrer, jamais.
    const faits = F.faitsPermis([
      { sujet: "noms", etat: "donne", noms: ["Café des collines"], at: 1 }, { sujet: "formats", etat: "donne", valeur: "250 g", at: 1 },
      { sujet: "origine", etat: "donne", valeur: "Éthiopie", at: 1 }, { sujet: "annee", etat: "donne", valeur: "2019", at: 1 }, { sujet: "ville", etat: "ne_montre_pas", valeur: "Nantes", at: 1 },
    ]);
    const o = { nom: "Brûlerie", annee: 2026, domaine: { domaine: "brulerie.fr", statut: "disponible" as const }, personnes: false, animaux: false, produits: ["cafés en grains"], faits };
    const v = { nomLu: "Brûlerie", logoFidele: true, copyrightLu: "© 2026 Brûlerie", domaineLu: "brulerie.fr — disponible", fautes: [], microTextes: [], promesses: [] as string[], personnes: false, personnesVues: [], logoFonceSurFondSombre: false, motMaquette: false, copies: [], signesIsoles: [], produitsInventes: [] as { ou: string; texte: string }[], note: 9, pourquoi: "" } as never as import("@/lib/syna-agent/planche-de-marque").RelectureDeLaPlanche;
    expect(P.lectureDeLaPlanche({ ...v, promesses: ["250 g", "Depuis 2019"], produitsInventes: [{ ou: "sachet", texte: "Origine Éthiopie" }] }, o).raisons).toEqual([]);
    expect(P.lectureDeLaPlanche({ ...v, promesses: ["1 kg"], produitsInventes: [{ ou: "sachet", texte: "Origine Brésil" }] }, o).raisons.join(" ")).toMatch(/« 1 kg ».*« Origine Brésil »/);
    expect(P.lectureDeLaPlanche({ ...v, produitsInventes: [{ ou: "site", texte: "Nantes" }] }, o).raisons).toContain(F.RAISON_FAIT_NON_MONTRE);
    expect(P.demandeAuRelecteurDeLaPlanche({ ...o, texte: "t" })).not.toContain("Nantes");
    const inv = { case: "produit-1", textes: ["Brûlerie"], logo: true } as never;
    const lue = { case: "produit-1", identique: true, textesLus: ["Brûlerie", "250 g", "Origine Éthiopie", "Depuis 2019"], logoPresent: true, personne: false, logoFonceSurFondSombre: false, produitFidele: null, texteCoupe: false, note: 9, pourquoi: "" } as never as import("@/lib/syna-agent/planche-en-vrai").ImageRelue;
    const ov = { inventaire: inv, personnes: false, photo: false, element: "produit-1", logo: { nom: "Brûlerie" }, produits: ["cafés en grains"], faits };
    expect(V.raisonsDuRefusEnVrai(lue, ov)).toEqual([]);
    expect(V.raisonsDuRefusEnVrai({ ...lue, textesLus: [...lue.textesLus, "1 kg"] }, ov).join(" ")).toMatch(/« 1 kg »/);
    expect(V.raisonsDuRefusEnVrai({ ...lue, textesLus: [...lue.textesLus, "Nantes"] }, ov)).toContain(F.RAISON_FAIT_NON_MONTRE);
    const t = V.texteDeLElement({ element: "produit-1", nom: "Brûlerie", logo: true, photo: false, personnes: false, produits: ["cafés en grains"], faits });
    expect(t).toContain(V.MICRO_TEXTES_EN_VRAI);
    expect(t).toContain("et ces mentions vraies, données par le client, écrites exactement");
    expect(t).not.toContain("Nantes");
    // 7. Une image déjà reçue n'est jamais payée deux fois : le texte d'avant les mentions est reconnu.
    expect(V.texteSansLesMentionsVraies(t, ["cafés en grains"], faits)).toBe(V.texteDeLElement({ element: "produit-1", nom: "Brûlerie", logo: true, photo: false, personnes: false, produits: ["cafés en grains"] }));
    // Les publications : ses mentions sont confirmées ; ce qu'il ne veut pas montrer, signalé.
    const p = { business: "products", product: { facts: [], questions: [] }, settings: {} } as never;
    expect(lintClaims("Torréfié depuis 2019.", p, { facts: F.faitsPourLeControle(faits), interdits: faits.interdits })).toEqual([]);
    expect(lintClaims("À Nantes.", p, { facts: F.faitsPourLeControle(faits), interdits: faits.interdits }).map((c) => c.term)).toEqual(["Nantes"]);
  };
  rejeuxPartages.faits = rejeuFaits;
  epreuve("faits-a-montrer-demandes-avant-la-marque", () => rejeuFaits());
  // Sa version identique sans logo compact ni logo empilé : le même rejeu, sans eux.
  epreuve("faits-a-montrer-demandes-avant-la-marque-v2", () => rejeuFaits({ sansCompactNiEmpile: true }));
});

describe("l'épreuve des noms de produits comparés aux noms exacts du client (27 novembre 2026, aucun appel)", async () => {
  const F = await import("@/lib/syna-agent/faits-a-montrer");
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const X = "tests/fixtures/torrefacteur-planche-en-vrai", R = `${X}/reprise-vrais-faits`;
  epreuve("planche-en-vrai-noms-de-produits-exacts", () => {
    const client = JSON.parse(fs.readFileSync(`${R}/client-avec-faits.json`, "utf8")) as { produits: string[]; faits: import("@/lib/syna-agent/faits-a-montrer").FaitAMontrer[] };
    const PRODUITS = client.produits, FAITS = F.faitsPermis(client.faits), LOGO = { nom: "Mouture", phrase: ["TORRÉFACTION ARTISANALE"] };
    const inventaire = V.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${X}/inventaire-reponse.json`, "utf8")));
    const verdicts = [...V.RelectureDuGroupeSchema.parse(JSON.parse(fs.readFileSync(`${R}/relecture-produits-reprise-verdict.json`, "utf8"))).images, ...V.RelectureDuGroupeSchema.parse(JSON.parse(fs.readFileSync(`${R}/relecture-references-reprise-verdict.json`, "utf8"))).images];
    const raisons = (n: "reference-4" | "produit-2", faits?: typeof FAITS) => V.raisonsDuRefusEnVrai(verdicts.find((v) => v.case === n), { inventaire: V.caseLue(inventaire, n), personnes: false, photo: false, element: n, logo: LOGO, produits: PRODUITS, ...(faits ? { faits } : {}) });
    // Rejoué sur le verdict réel de reference-4 : refusée pour « CAFÉ MOULUS » et « COFFRETS », et pour eux seuls ; sans ses faits, gardée.
    expect(raisons("reference-4", FAITS)).toEqual([`${V.DEBUT_NOMS_DE_PRODUITS_EN_VRAI}« CAFÉ MOULUS », « COFFRETS » (noms donnés : « Café en grains », « Café moulu », « Coffret découverte »)`]);
    expect(raisons("reference-4")).toEqual([]);
    expect(raisons("produit-2", FAITS)).toEqual([]);
    // La reprise ne recopie jamais un nom mal écrit ; elle rappelle ses noms exacts.
    const t = V.texteDeLElement({ element: "reference-4", nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS, faits: FAITS, raisons: V.raisonsPourLeDessinateurEnVrai(raisons("reference-4", FAITS), { produits: PRODUITS, faits: FAITS }) });
    expect(t).not.toMatch(/MOULUS|COFFRETS/);
    for (const n of ["« Café en grains »", "« Café moulu »", "« Coffret découverte »"]) expect(t).toContain(n);
    // 1. Pour tout client : la casse ne compte pas, chaque accent compte ; un texte déjà lisible sur l'aperçu reste permis.
    const faits = F.faitsPermis([{ sujet: "noms", etat: "donne", noms: ["Brioche tressée"], at: 1 }]);
    const inv = { case: "produit-1", textes: ["FOURNIL", "BRIOCHES"], logo: true } as never as import("@/lib/syna-agent/planche-en-vrai").CaseLue;
    const lue = (textesLus: string[]) => ({ case: "produit-1", identique: true, textesLus, logoPresent: true, personne: false, logoFonceSurFondSombre: false, produitFidele: null, texteCoupe: false, note: 9, pourquoi: "" }) as never as import("@/lib/syna-agent/planche-en-vrai").ImageRelue;
    const r = (l: string[], f: typeof faits | null = faits) => V.raisonsDuRefusEnVrai(lue(l), { inventaire: inv, personnes: false, photo: false, element: "produit-1", logo: { nom: "Fournil" }, produits: ["brioches"], ...(f ? { faits: f } : {}) });
    expect(r(["FOURNIL", "BRIOCHES", "BRIOCHE TRESSÉE"])).toEqual([]);
    expect(r(["FOURNIL", "BRIOCHES", "BRIOCHE TRESSEE"])[0]).toMatch(/^noms de produits qui ne sont pas ceux donnés par le client.*« BRIOCHE TRESSEE »/);
    expect(r(["FOURNIL", "BRIOCHES", "BRIOCHES TRESSÉES"])[0]).toMatch(/« BRIOCHES TRESSÉES »/);
    // 2. Le relecteur recopie à part les noms lisibles, seulement quand le client a donné ses noms ; sans nom ni exemple d'essai.
    const o = { nom: "Fournil", personnes: false, groupe: "produits" as const, cases: [{ element: "produit-1" as const, photo: false }], produits: ["brioches"] };
    expect(V.demandeAuRelecteurEnVrai({ ...o, faits })).toContain("nomsDeProduits");
    for (const c of V.demandeDesNomsDonnes(["X"])) expect(c).not.toMatch(/Mouture|café|coffret|Écume|Racine|Tenon/i);
    // 3 et 4. Sans noms donnés, rien ne change ; une image reçue avec un texte plus ancien est reconnue.
    expect(r(["FOURNIL", "BRIOCHES", "BRIOCHE TRESSEE"], null).join(" ")).not.toMatch(/noms de produits/);
    expect(V.demandeAuRelecteurEnVrai({ ...o, faits: F.AUCUN_FAIT })).toBe(V.demandeAuRelecteurEnVrai(o));
    const reel = fs.readFileSync(`${R}/reference-4-texte-envoye.txt`, "utf8"), envoyees = ["ses textes ne sont pas ceux de l'aperçu, lettre pour lettre (manquent : « CAFÉ »)"];
    expect(V.texteSansLesMentionsVraies(V.texteDeLElement({ element: "reference-4", nom: "Mouture", logo: true, photo: false, personnes: false, produits: PRODUITS, faits: FAITS, raisons: envoyees }), PRODUITS, FAITS)).toBe(reel);
  });
});

describe("l'épreuve du retrait du logo compact et du logo empilé (27 novembre 2026, aucun appel)", async () => {
  const P = await import("@/lib/syna-agent/planche-de-marque");
  const V = await import("@/lib/syna-agent/planche-en-vrai");
  const C = await import("@/lib/syna-agent/planche-en-vrai-code");
  const T = await import("@/lib/syna-agent/planche-en-vrai-tache");
  const S = await import("@/lib/syna-agent/brand-sheet");
  const Z = await import("@/lib/syna-agent/brand-zip");
  const { runWithLang } = await import("@/lib/i18n-server");
  const Fx = "tests/fixtures/ecume-planche-en-vrai";

  /** Le rejeu de ni-logo-compact-ni-logo-empile, partagé avec sa version du 30 novembre 2026 (`auClient` : les reprises de qualité comptées au client). */
  const rejeuNiCompactNiEmpile = async (o: AuClient = {}) => {
    // Tout ce que demandaient les six épreuves remplacées, sauf ce qui nomme le logo compact ou le logo empilé.
    const r = rejeuxPartages;
    expect(r.openai && r.signeParasite && r.faits && r.specimen && r.coutProbable && r.repriseHd).toBeTruthy();
    const retrait = { sansCompactNiEmpile: true, ...(o.auClient ? { auClient: true } : {}) };
    await r.openai!(retrait);
    await r.signeParasite!(retrait);
    await r.faits!(retrait);
    await r.specimen!();
    await r.coutProbable!(retrait);
    await r.repriseHd!(retrait);
    // 1. Le texte envoyé : les deux lignes, et elles seules, retirées ; le texte des preuves ne change pas.
    const tenon = fs.readFileSync("tests/fixtures/planche-de-marque/tenon-prompt.txt", "utf8");
    const sans = P.sansLeCompactNiLEmpile(tenon);
    expect(sans).not.toMatch(/logo empilé|logo compact/i);
    expect(tenon.split("\n").filter((l) => !sans.split("\n").includes(l))).toEqual(["- logo empilé", "- logo compact"]);
    expect(() => P.sansLeCompactNiLEmpile("autre texte")).toThrow(/Texte de base inattendu/);
    // 2. Huit versions ; sur une planche à dix cases, les huit cases gardées couvrent la rangée, sans vide.
    expect([...C.VERSIONS_DU_LOGO]).toEqual(["logo-principal", "logo-horizontal", "icone", "favicon", "monochrome-fonce", "monochrome-clair", "inverse", "badge"]);
    const cases = V.lesCases("standard").cases, boites = new Map(Object.entries(cases).filter(([n]) => n.startsWith("logo-")) as [string, import("@/lib/syna-agent/planche-en-vrai").Boite][]);
    const rg = C.rangeeDuBloc01(boites);
    expect(rg.refaite).toBe(true);
    expect([rg.lignes[0].cible[0], rg.lignes.at(-1)!.cible[2]]).toEqual([cases["logo-1"][0], cases["logo-10"][2]]);
    for (const [i, l] of rg.lignes.entries()) if (i) expect(l.cible[0] - rg.lignes[i - 1].cible[2]).toBeLessThanOrEqual(15);
    // Les versions d'Écume (sans symbole séparable) : l'icône, le favicon et le badge repris de l'aperçu ; le symbole est l'icône.
    const det = await (await import("@/lib/syna-agent/brand-images")).logoDetoure(fs.readFileSync(`${Fx}/esquisse-10-logo-garde-512.png`), "#C14706");
    const logo = det.ok ? det.png : Buffer.alloc(0), d = await V.decouperLesApercus(fs.readFileSync(`${Fx}/planche-B-gardee.jpg`), "standard");
    const v = await C.versionsDuLogo({ logo, separation: await C.separerSymbole(logo), couleur: "#C44912", sombre: "#C44912", clair: "#F6E8DA", monoClair: "#A7B89B", nom: "Écume", bas: "SAVONNERIE ARTISANALE", police: T.POLICE_DU_BADGE, tuiles: d.apercus });
    expect(Object.keys(v.versions)).toEqual([...C.VERSIONS_DU_LOGO]);
    expect([...v.depuisLApercu].sort()).toEqual(["badge", "favicon", "icone"]);
    expect(v.symbole.equals(v.versions.icone)).toBe(true);
    // 3. L'onglet Marque et le zip : un ancien projet qui a encore le compact et l'empilé ne les montre plus.
    const ev = { key: "A", demo: "d", logo: "l", laquelle: "standard", at: 1, planche: { id: "p", w: 3072, h: 4608 }, elements: [], palette: [], symboleComplet: true, publications: [], issues: [], notes: [],
      logos: [{ version: "logo-principal", id: "l1" }, { version: "logo-compact", id: "l2" }, { version: "logo-empile", id: "l3" }, { version: "icone", id: "l4" }] } as never as import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai;
    const vue = runWithLang({ ui: "fr", content: "fr" }, () => S.vueEnVrai(ev, "pid", (id) => `/f/${id}`))!;
    expect(vue.logos.map((l) => l.version)).toEqual(["logo-principal", "icone"]);
    expect(Object.keys(Z.fichiersDeLaMarque(ev, "Nom", (id) => Buffer.from(id), () => null)).filter((k) => k.startsWith("logos/"))).toEqual(["logos/logo-principal.png", "logos/icone.png"]);
    // 4. Seules l'icône, le favicon et le badge se refont en haute définition.
    expect([...V.VERSIONS_EN_HD]).toEqual(["icone", "favicon", "badge"]);
    expect(T.devisDesLogosEnHd().images).toBe(3);
  };
  epreuve("ni-logo-compact-ni-logo-empile", () => rejeuNiCompactNiEmpile());
  // Sa version du 30 novembre 2026 : le même rejeu, les reprises de qualité des épreuves qu'elle reprend comptées au client.
  epreuve("ni-logo-compact-ni-logo-empile-v2", () => rejeuNiCompactNiEmpile({ auClient: true }));
});

describe("les versions identiques sans logo compact ni logo empilé : aucune autre vérification des six épreuves ne se perd (27 novembre 2026)", () => {
  const src = fs.readFileSync("tests/epreuves.test.ts", "utf8");
  const corps = (nom: string) => { const i = src.indexOf(`  const ${nom} = async`); expect(i, nom).toBeGreaterThan(0); return src.slice(i, src.indexOf("\n  };", i)); };
  /**
   * Pour chaque épreuve : la fonction de son rejeu, les fonctions qu'elle rejoue (son arbre), le nombre de vérifications
   * (`expect(`) de chacune, et les seules lignes qui dépendent du retrait : celles qui nomment le compact, l'empilé, le texte
   * envoyé avec leurs deux lignes, ou le nombre de versions.
   */
  const ARBRES: Record<string, { rejeu: string; arbre: [string, number][]; enCause: string[] }> = {
    "planche-de-marque-openai": { rejeu: "rejeuOpenAI", arbre: [["rejeuOpenAI", 12]],
      enCause: ["expect(appels[0].texte.startsWith(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon)).toBe(true);"] },
    "planche-signe-parasite-petite-finition": { rejeu: "rejeuSigneParasite", arbre: [["rejeuSigneParasite", 22], ["rejeuLignes", 22], ["rejeuPhrase", 22], ["rejeuLisible", 43]],
      enCause: ["expect(P.texteDeLaPlanche(donnees)).toBe(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(reel) : reel);",
        "const tenon = fs.readFileSync(`${F}/tenon-prompt.txt`, \"utf8\"), preuve = (o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon).split(\"\\n\"), envoye = avec.appels[0].texte.split(\"\\n\");",
        "expect(sans.appels[0].texte.startsWith(o.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(tenon) : tenon)).toBe(true);"] },
    "faits-a-montrer-demandes-avant-la-marque": { rejeu: "rejeuFaits", arbre: [["rejeuFaits", 21], ["rejeuProduitsDeLaFiche", 15], ["rejeuProduits", 15], ["rejeuTextesDuLogoEtFaitsInventes", 15]],
      enCause: ["expect(t.replace(`${ligne}\\n`, \"\")).toBe(rt.sansCompactNiEmpile ? P.sansLeCompactNiLEmpile(reel) : reel);"] },
    "planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage": { rejeu: "rejeuSpecimen", arbre: [["rejeuSpecimen", 10]], enCause: [] },
    "cout-probable-seul-et-arret-au-double": { rejeu: "rejeuCoutProbable", arbre: [["rejeuCoutProbable", 64]],
      enCause: ["expect(tours).toEqual(o.sansCompactNiEmpile ? [1, 1, 1, 2] : [1, 1, 1, 1, 2]);"] },
    "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe": { rejeu: "rejeuRepriseHd",
      arbre: [["rejeuRepriseHd", 24], ["rejeuMouture", 23], ["rejeuFinitionsEtPolice", 26], ["rejeuIdentiqueALApercu", 34], ["rejeuEnVraiALIdentique", 18], ["rejeuSymboleSeulEtBandeau", 16]],
      enCause: ["if (o.sansCompactNiEmpile) expect(Object.keys(v.versions).join(\" \")).not.toMatch(/compact|empile/);",
        "if (!o.sansCompactNiEmpile) expect((v.versions as Record<string, Buffer>)[\"logo-empile\"].equals(ref)).toBe(false);",
        "expect([...v.depuisLApercu].sort()).toEqual(o.sansCompactNiEmpile ? [\"badge\", \"favicon\", \"icone\"] : o.empileDuCode ? [\"badge\", \"favicon\", \"icone\", \"logo-compact\"] : [\"badge\", \"favicon\", \"icone\", \"logo-compact\", \"logo-empile\"]);",
        "expect(C.VERSIONS_DU_LOGO).toHaveLength(rt.sansCompactNiEmpile ? 8 : 10);",
        "if (rt.sansCompactNiEmpile) {"] },
  };

  it("chaque version identique : la même source et le même verdict, mot pour mot ; l'attendu d'origine mot pour mot, sauf la partie qui nomme le compact ou l'empilé, suivi de la phrase qui le dit ; son épreuve d'origine est remplacée par elle", () => {
    expect(VERSIONS_IDENTIQUES.map((v) => v.id).sort()).toEqual(Object.keys(ARBRES).sort());
    for (const v of VERSIONS_IDENTIQUES) {
      const o = EPREUVES.find((e) => e.id === v.id)!, n = EPREUVES.find((e) => e.id === `${v.id}-v2`)!;
      expect(n, v.id).toBeTruthy();
      expect([n.source, n.verdict, n.rejeu, n.date]).toEqual([o.source, o.verdict, o.rejeu, "2026-11-27"]);
      const phrase = ` ${phraseDeLaVersionIdentique(v.change)}`;
      expect(n.attendu.endsWith(phrase), v.id).toBe(true);
      const avant = n.attendu.slice(0, -phrase.length);
      if (v.remplace) {
        expect(avant, v.id).toBe(o.attendu.replace(v.remplace[0], v.remplace[1]));
        expect(o.attendu.split(v.remplace[0]).length, v.id).toBe(2);
        expect(`${v.remplace[0]} ${v.remplace[1]}`, v.id).toMatch(/compact|empil|dix versions|huit versions/);
      } else expect(avant, v.id).toBe(o.attendu);
      expect(o.remplaceePar?.epreuve, v.id).toBe(`${v.id}-v2`);
      // Seule la version de la reprise en haute définition est remplacée, par sa version du 29 novembre (les polices de la marque).
      if (n.id === POLICES_DE_LA_MARQUE.remplacee) expect(n.remplaceePar?.epreuve, v.id).toBe(POLICES_DE_LA_MARQUE.par);
      // Celles que les reprises au compte du client (30 novembre 2026) remplacent, par leur version suivante.
      else if (REPRISES_AU_CLIENT.some((x) => x.id === n.id)) expect(n.remplaceePar?.epreuve, v.id).toBe(versionDesReprises(REPRISES_AU_CLIENT.find((x) => x.id === n.id)!));
      else expect(n.remplaceePar, v.id).toBeUndefined();
    }
  });

  it("chaque version rejoue la même fonction que son épreuve d'origine, avec le même nombre de vérifications ; seules les lignes listées dépendent du retrait", () => {
    for (const [id, a] of Object.entries(ARBRES)) {
      expect(src, id).toContain(`epreuve("${id}", () => ${a.rejeu}());`);
      expect(src, id).toContain(`epreuve("${id}-v2", () => ${a.rejeu}(${a.rejeu === "rejeuSpecimen" ? "" : "{ sansCompactNiEmpile: true }"}));`);
      const enCause: string[] = [];
      for (const [f, n] of a.arbre) {
        const b = corps(f);
        expect((b.match(/expect\(/g) ?? []).length, `${id} · ${f}`).toBe(n);
        for (const l of b.split("\n")) if (l.includes("sansCompactNiEmpile")) enCause.push(l.trim());
      }
      expect(enCause, id).toEqual(a.enCause);
      // Chaque ligne en cause nomme le retrait : le texte sans ses deux lignes, les versions, ou les appels en haute définition.
      for (const l of enCause) expect(l, id).toMatch(/sansCompactNiEmpile/);
    }
    // L'arbre est bien celui que chaque rejeu appelle.
    expect(corps("rejeuSigneParasite")).toContain("await rejeuLignes(o);");
    expect(corps("rejeuLignes")).toContain("await rejeuLisible(o);");
    expect(corps("rejeuLignes")).toContain("await rejeuPhrase(o);");
    expect(corps("rejeuFaits")).toContain("await rejeuxPartages.produitsDeLaFiche!(rt);");
    expect(corps("rejeuFaits")).toContain("await rejeuxPartages.textesDuLogoEtFaitsInventes!();");
    expect(corps("rejeuProduitsDeLaFiche")).toContain("await rejeuProduits(o);");
    expect(corps("rejeuRepriseHd")).toContain("await rejeuMouture(o);");
    expect(corps("rejeuMouture")).toContain("await rejeuxPartages.finitionsEtPolice!({ policeNommeeRemplacee: false });");
    expect(corps("rejeuMouture")).toContain("await rejeuxPartages.identiqueALApercu!({ empileDuCode: false, ...o });");
    expect(corps("rejeuIdentiqueALApercu")).toContain("await rejeuEnVraiALIdentique(o);");
    expect(corps("rejeuIdentiqueALApercu")).toContain("await rejeuSymboleSeulEtBandeau(o);");
  });

  it("l'accord écrit du propriétaire (27 novembre 2026) : son début est reconnu ; il nomme chaque épreuve remplacée, sa version identique et ni-logo-compact-ni-logo-empile", () => {
    expect(ACCORD_NI_COMPACT_NI_EMPILE).toMatch(/^« (Oui, marque planche-de-marque-openai)/);
    expect(src).toContain("|Oui, marque planche-de-marque-openai)/);");
    for (const v of VERSIONS_IDENTIQUES) {
      expect(ACCORD_NI_COMPACT_NI_EMPILE, v.id).toContain(`${v.id},`.replace(/,$/, ""));
      expect(ACCORD_NI_COMPACT_NI_EMPILE, v.id).toContain(`${v.id}-v2`);
    }
    expect(ACCORD_NI_COMPACT_NI_EMPILE).toContain("ni-logo-compact-ni-logo-empile");
    expect(ACCORD_NI_COMPACT_NI_EMPILE).toContain("comme remplacées par ma décision du 27 novembre, chacune par sa version identique sans logo compact ni logo empilé");
    // Les six épreuves sont remplacées avec cet accord, mot pour mot.
    const six = EPREUVES.filter((x) => x.remplaceePar?.mots === ACCORD_NI_COMPACT_NI_EMPILE);
    expect(six.map((x) => x.id).sort()).toEqual(VERSIONS_IDENTIQUES.map((v) => v.id).sort());
    for (const e of six) {
      const r = e.remplaceePar!;
      expect(r.mots, e.id).toContain(e.id);
      expect(r.mots, r.epreuve).toContain(r.epreuve);
      expect(r.mots).toMatch(/^« (Oui, marque planche-de-marque-openai)/);
    }
  });
});

describe("l'épreuve du nom écrit en entier, exactement, sur les esquisses (27 novembre 2026, aucun appel)", async () => {
  const E = await import("@/lib/syna-agent/esquisses");
  const O = await import("../scripts/syna-recette/essai-esquisses-outil");
  const X = "tests/fixtures/maroquinerie-esquisses";
  epreuve("esquisse-sans-le-nom-en-entier-jamais-gardee", async () => {
    const lire = (f: string) => E.RelectureEsquissesSchema.parse(JSON.parse(fs.readFileSync(`${X}/${f}`, "utf8")));
    const V1 = lire("relecture-1-verdict.json"), V2 = lire("relecture-2-verdict.json");
    const essai = JSON.parse(fs.readFileSync(`${X}/esquisses.json`, "utf8")) as { nom: string; metier: { metier: string; court: string; piste: "savoir-faire" | "univers" }; gardees: { numero: number; modele: string; tour: number; case: number; piste: string }[] };
    const nom = essai.nom;
    // Le code compare, pour tout client : seul le nom exact passe.
    expect(E.raisonDuNomLu("Écume", "Écume")).toBeNull();
    expect(E.raisonDuNomLu("écume", "Écume")).toBeNull();
    for (const lu of ["", "aucun", "—", "É", "Ecume", "Écum", "Écumes", "Écume savonnerie"]) expect(E.raisonDuNomLu(lu, "Écume"), lu).not.toBeNull();
    expect(E.RELECTEUR_DES_ESQUISSES).toContain("une initiale ou un monogramme seul n'est pas le nom");
    // Les verdicts réels, rejoués par la recherche du Studio (planches synthétiques, relecteur rejoué).
    const dessin = (cx: number, cy: number) => [{ input: { create: { width: 80, height: 80, channels: 3 as const, background: "#E0703A" } }, left: cx - 40, top: cy - 100 }, ...Array.from({ length: 5 }, (_v, i) => ({ input: { create: { width: 44, height: 80, channels: 3 as const, background: "#1F3D5B" } }, left: cx - 150 + i * 62, top: cy + 10 }))];
    const planche = () => sharp({ create: { width: 1536, height: 1024, channels: 3, background: "#FFFFFF" } }).composite([0, 1].flatMap((r) => [0, 1, 2].flatMap((c) => dessin(256 + c * 512, 256 + r * 512)))).png().toBuffer();
    const rejouer = (v: Record<number, typeof V1>) => E.rechercheDesEsquisses({ planche: async () => ({ png: await planche(), requestId: null, usage: null, coutMicro: 1 }), relire: async (_i, _n, tour) => v[tour] }, { nom, metier: essai.metier });
    const r = await rejouer({ 1: V1, 2: V2 });
    expect(r.correctesDesLesPlanches).toBe(11);
    expect(r.remplacees.map((x) => x.raison)).toEqual(["nom mal écrit : « HAANE »"]);
    expect(r.esquisses.map((e) => [e.numero, e.modele, e.tour, e.index + 1])).toEqual(essai.gardees.map((g) => [g.numero, g.modele, g.tour, g.case]));
    expect(r.refusees.filter((x) => x.tour === 2 && (x.index === 3 || x.index === 5)).map((x) => !!x.enPlus)).toEqual([true, true]);
    // Au remplacement, une esquisse qui ne montre que son initiale n'est jamais gardée.
    const mono = { esquisses: V2.esquisses.map((e) => (e.numero === 2 ? { ...e, nomLu: "H" } : e)) };
    const m = await rejouer({ 1: V1, 2: mono });
    expect(m.esquisses.some((e) => e.tour === 2 && e.index === 1)).toBe(false);
    expect(m.refusees.find((x) => x.tour === 2 && x.index === 1)?.raison).toMatch(/^le nom n'est pas écrit en entier/);
    // La planche-contact complète : le bandeau sous l'esquisse, jamais sur elle.
    const png = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 300, height: 40, channels: 3, background: "#111111" } }, left: 106, top: 440 }]).png().toBuffer();
    const c = await O.plancheContactComplete([{ tour: 2, modele: "gpt-image-2.6-flare", index: 3, png, raison: "écartée" }], 1);
    const { data, info } = await sharp(c).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(data[((16 + Math.round((460 / 512) * 256)) * info.width + 16 + 128) * 3]).toBeLessThan(140);
  });
});

describe("l'épreuve de la méthode des angles retenue (appels simulés, aucun appel réel)", async () => {
  const { getJsonSetting, setJsonSetting, setSetting } = await import("@/lib/settings");
  const { one } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { claimNext, completeJob, JobContext } = await import("@/lib/jobs");
  const { account } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const F = await import("@/lib/syna-agent/faits-a-montrer");
  const M = await import("@/lib/syna-agent/models");
  const D = await import("@/lib/ai/reponse-differee");
  const C = await import("@/lib/syna-agent/angles-v2/chaine");
  const K = await import("@/lib/syna-agent/angles-v2/consignes");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const VE = await import("@/lib/syna-agent/angles-v2/verification-etude");
  const { series } = await import("./sina-routes-fixtures");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const call = async (name: string, ctx: any, args: unknown) => { ctx.projectId = one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id ?? null; const t = getTool(name)!; return fr(() => t.run(ctx, t.args.parse(args))); };

  epreuve("angles-methode-retenue", async () => {
    const avant = { v2: getJsonSetting<unknown>("sina.angles.v2", false), prix: getJsonSetting<Record<string, unknown>>("ai.prices", {}), modeles: getJsonSetting<Record<string, unknown>>("ai.textModels", {}) };
    setJsonSetting("sina.angles.v2", true);
    setSetting("provider.openai.apiKey", "sk-faux-pour-les-tests", true);
    setJsonSetting("ai.prices", { ...avant.prix, "openai:gpt-6.2-sol": { unit: "tokens", inputPerM: 2, cachedInputPerM: 0.2, outputPerM: 10 }, "openai:web_search": { unit: "call", perCall: 0.01 } });
    setJsonSetting("ai.textModels", { ...avant.modeles, "openai:gpt-6.2-sol": { confirmedAt: Date.now() } });
    try {
      const fil = async () => {
        const user = await account();
        const cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `r-${Math.random()}`, projectId: null, attachment: () => null };
        await call("start.answer", ctx, { answers: [{ field: "business", value: "products" }, { field: "offer", value: "Des bougies coulées à la main." }] });
        await call("start.answer", ctx, { answers: [{ field: "existing", value: "Rien." }, { field: "audience", value: "Des gens qui aiment les soirées calmes." }, { field: "image", value: "Doux." }, { field: "setup", value: "3 produits" }, { field: "market", value: "En ligne, France." }, { field: "price", value: "24 € la bougie" }, { field: "difference", value: "Cire coulée à la main." }, { field: "taste", status: "none" }, { field: "photos", value: "Aucune." }, { field: "language", value: "Français" }, { field: "contact", status: "later" }, { field: "platform", value: "shopify" }] });
        await (await import("./faits-fixtures")).avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}));
        F.enregistrerLesFaits(cid, [{ sujet: "annee", etat: "donne", valeur: "2020" }, { sujet: "ville", etat: "ne_montre_pas", valeur: "Saint-Quidec" }]);
        J.updateJourney(cid, (x) => { x.identities = { list: series(3), issues: [], comparison: "", at: Date.now(), round: 1 } as never; x.identityChoice = { key: "A", mix: {}, at: Date.now() }; for (const n of [1, 2, 3]) J.setStep(x, n, "done"); J.setStep(x, 4, "todo"); });
        return { cid, ctx };
      };
      // 1. L'explication avant toute dépense, puis le choix de ne pas en faire : SINA continue avec la marque seule.
      const a = await fil();
      expect((await call("angles.propose", a.ctx, {})).ok).toBe(false);
      const e = await call("angles.expliquer", a.ctx, {});
      expect(e.summary).toMatch(/Un angle marketing, c'est une façon de donner envie[\s\S]*Tu peux aussi ne pas en faire/);
      expect(e.summary).toMatch(/environ [\d,.]+\s%\sde ton budget IA du mois/u);
      expect((await call("angles.passer", a.ctx, { mots: "Je ne veux pas d'angle" })).ok).toBe(true);
      expect(J.journeyOf(a.cid).steps[4].status).toBe("skipped");
      expect(J.etapeDesAnglesPassee(J.journeyOf(a.cid))).toBe(true);
      // 2. Ses angles : la recherche reçoit sa fiche et ses faits ; la création, la demande créative mot pour mot et rien d'autre.
      const b = await fil();
      await call("angles.expliquer", b.ctx, {});
      const deposes: any[] = [];
      const partie = (n: number) => [`## ${n}. Stratégie ${n}`, `**Clientèle recherchée.** Clientèle ${n}.`, "**Psychologie et motivation profonde.** P.", "**Pourquoi elle choisirait la marque.** Q.", "**Émotion à provoquer.** E.", "**Positionnement global.** G.", `**Signature :** « S${n}. »`, `**Accroche :** « A${n}. »`, "**Campagne — « C ».** Une affiche."].join("\n\n");
      const texte = [1, 2, 3].map(partie).join("\n\n");
      const rep = (t: string) => ({ id: "resp_x", status: "completed", model: M.ANGLES_V2_MODELS.creation.model, usage: { input: 1, cachedInput: 0, output: 1, reasoning: 0 }, texte: t, citations: [], recherches: [], incomplet: null });
      C.anglesV2Deps.ai = (() => ({
        deposer: async (d: any) => { deposes.push(d); return rep(d.etape === "recherche" ? "# Étude\n\nUn constat." : texte); },
        juger: async (d: any) => d.schema.parse(d.etape === "etude" ? { lignes: [] } : { strategies: [0, 1, 2].map(() => ({ controles: Object.fromEntries(Object.keys(VS.REGLES).map((r) => [r, { ok: true, detail: "" }])), conditions: [] })) }),
      })) as never;
      VE.pagesDeps.lire = async () => ({ texte: null, pourquoi: "illisible" as const });
      const lancer = async (args: unknown) => { expect((await call("angles.propose", b.ctx, args)).ok).toBe(true); const job = claimNext([C.SINA_ANGLES_V2_JOB])!; completeJob(job.id, await fr(() => C.runSinaAnglesV2Job(new JobContext(job)))); };
      await lancer({});
      const [recherche, creation] = deposes;
      expect(recherche.etape).toBe("recherche");
      expect(recherche.corps.model).toBe(M.ANGLES_V2_MODELS.creation.model);
      for (const x of ["Des bougies coulées à la main.", "24 € la bougie", "« 2020 »", "Des gens qui aiment les soirées calmes."]) expect(recherche.corps.input).toContain(x);
      for (const d of deposes) expect(d.corps.input).not.toContain("Saint-Quidec");
      const creative = K.demandesDuProprietaire().creative;
      expect(creation.corps.input.startsWith(`${creative}\n\n=== CE QUE L'ON SAIT DE `)).toBe(true);
      // Après la demande du propriétaire : seulement les faits, l'étude et sa vérification, aucune autre consigne.
      expect(creation.corps.input.slice(creative.length)).toMatch(/^\n\n=== CE QUE L'ON SAIT DE [^\n]+ ===\n\n[^\n]+\n\n=== DOSSIER DOCUMENTAIRE ===\n\n--- ÉTUDE DE MARCHÉ ---\n\n# Étude\n\nUn constat\.\n\n--- VÉRIFICATION DE L'ÉTUDE ---\n\n# Vérification de l'étude\n\n[^\n]+\n$/);
      expect(Object.keys(creation.corps).sort()).toEqual(["input", "max_output_tokens", "model", "reasoning"]);
      // 3. Une nouvelle proposition ne refait jamais la recherche.
      await lancer({ redo: "D'autres clientèles, s'il te plaît." });
      expect(deposes.map((d) => d.etape)).toEqual(["recherche", "creation", "creation"]);
      // 4. Jamais de renvoi : après une coupure, la même réponse est relue.
      let posts = 0, etat = "in_progress";
      const sauve = { ...D.depotDeps };
      Object.assign(D.depotDeps, { attendre: async () => {}, patienceMs: 0, fetch: async (_u: string, init: any) => { if (init?.method === "POST") { posts++; return new Response(JSON.stringify({ id: "resp_y", status: "queued" })); } return new Response(JSON.stringify({ id: "resp_y", status: etat, model: M.ANGLES_V2_MODELS.creation.model, usage: { input_tokens: 10, output_tokens: 10 }, output: [] })); } });
      try {
        const user = await account();
        const d = { userId: user.id, projectId: null, task: "strategy" as const, usageKey: "epreuve-angles", promptKey: "x", corps: { model: M.ANGLES_V2_MODELS.creation.model, input: "x" }, maxMicro: 100_000 };
        await expect(D.demandeDeposee(d)).rejects.toBeInstanceOf(D.ReponseEncoreEnCours);
        etat = "completed"; D.depotDeps.patienceMs = 60_000;
        await D.demandeDeposee(d);
        expect(posts).toBe(1);
      } finally { Object.assign(D.depotDeps, sauve); }
    } finally {
      C.anglesV2Deps.ai = undefined; VE.pagesDeps.lire = undefined;
      setJsonSetting("sina.angles.v2", avant.v2); setJsonSetting("ai.prices", avant.prix); setJsonSetting("ai.textModels", avant.modeles);
    }
  });
});

describe("les reprises au compte du client : aucune autre vérification des épreuves remplacées ne se perd (30 novembre 2026)", () => {
  const src = fs.readFileSync("tests/epreuves.test.ts", "utf8");
  const corps = (nom: string) => { const i = src.indexOf(`  const ${nom} = async`); expect(i, nom).toBeGreaterThan(0); return src.slice(i, src.indexOf("\n  };", i)); };
  /**
   * Pour chaque épreuve remplacée : la fonction de son rejeu, l'appel de sa version, et le nombre de vérifications
   * (`expect(`) de la fonction, celui de son corps au commit b329a805 (avant la décision) : seules les vérifications de la
   * charge d'une reprise changent, par `o.auClient` (ou `rt.auClient`), jamais leur nombre.
   */
  const REJEUX: Record<string, { rejeu: string; appel: string; expects: number }> = {
    "erreur-de-sina-jamais-comptee": { rejeu: "rejeuErreurDeSina", appel: "rejeuErreurDeSina({ auClient: true })", expects: 5 },
    "reprise-du-studio-jamais-bloquee-par-la-carte": { rejeu: "rejeuRepriseDuStudio", appel: "rejeuRepriseDuStudio({ auClient: true })", expects: 5 },
    "charge-du-studio-jamais-au-budget-du-client": { rejeu: "rejeuChargeDuStudio", appel: "rejeuChargeDuStudio({ auClient: true })", expects: 12 },
    "planche-a-trou-jamais-montree": { rejeu: "rejeuPlancheATrou", appel: "rejeuPlancheATrou({ auClient: true })", expects: 14 },
    "marque-finie-jamais-sans-logo": { rejeu: "rejeuMarqueFinieSansLogo", appel: "rejeuMarqueFinieSansLogo({ auClient: true })", expects: 11 },
    "sina-propose-de-finir-les-planches": { rejeu: "rejeuProposeDeFinir", appel: "rejeuProposeDeFinir({ auClient: true })", expects: 8 },
    "jamais-de-question-sur-le-logo": { rejeu: "rejeuJamaisDeQuestion", appel: "rejeuJamaisDeQuestion({ auClient: true })", expects: 8 },
    "phrase-de-l-esquisse-au-choix-du-client": { rejeu: "rejeuPhraseDeLEsquisse", appel: "rejeuPhraseDeLEsquisse({ auClient: true })", expects: 35 },
    "reprise-du-logo-a-partir-du-refuse": { rejeu: "rejeuRepriseDuRefuse", appel: "rejeuRepriseDuRefuse({ auClient: true })", expects: 27 },
    "relecteur-du-logo-sans-arche": { rejeu: "rejeuSansArche", appel: "rejeuSansArche({ auClient: true })", expects: 49 },
    "douze-esquisses-toujours-correctes": { rejeu: "rejeuDouzeEsquisses", appel: "rejeuDouzeEsquisses({ auClient: true })", expects: 20 },
    "planche-signe-parasite-petite-finition-v2": { rejeu: "rejeuSigneParasite", appel: "rejeuSigneParasite({ sansCompactNiEmpile: true, auClient: true })", expects: 22 },
    "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3": { rejeu: "rejeuPolicesDeLaMarque", appel: "rejeuPolicesDeLaMarque({ auClient: true })", expects: 9 },
    "ni-logo-compact-ni-logo-empile": { rejeu: "rejeuNiCompactNiEmpile", appel: "rejeuNiCompactNiEmpile({ auClient: true })", expects: 15 },
  };

  it("chaque version du 30 novembre 2026 : la même source, le même verdict et le même rejeu, mot pour mot ; l'attendu d'origine mot pour mot, sauf la partie qui mettait une reprise de qualité à la charge du Studio, suivi de la phrase qui le dit ; son épreuve d'origine est remplacée par elle", () => {
    expect(REPRISES_AU_CLIENT.map((v) => v.id).sort()).toEqual(Object.keys(REJEUX).sort());
    for (const v of REPRISES_AU_CLIENT) {
      const o = EPREUVES.find((e) => e.id === v.id)!, n = EPREUVES.find((e) => e.id === versionDesReprises(v))!;
      expect(n, v.id).toBeTruthy();
      expect([n.source, n.verdict, n.rejeu, n.date]).toEqual([o.source, o.verdict, o.rejeu, "2026-11-30"]);
      const phrase = ` ${phraseDesReprisesAuClient(v.change)}`;
      expect(n.attendu.endsWith(phrase), v.id).toBe(true);
      let attendu = o.attendu;
      for (const [a, b] of v.remplace) {
        expect(o.attendu.split(a).length, `${v.id} : ${a}`).toBe(2);
        attendu = attendu.replace(a, b);
      }
      // Seule la charge d'une reprise change : les parties remplacées la nomment (une épreuve en version, qui reprend en
      // entier des épreuves qui la nommaient, n'a aucune partie remplacée : seule la phrase s'ajoute).
      if (v.remplace.length) expect(v.remplace.map(([a]) => a).join(" "), v.id).toMatch(/charge du Studio|à ma charge|à sa charge|à ta charge|0 % de ton budget|ne prennent rien/);
      expect(n.attendu.slice(0, -phrase.length), v.id).toBe(attendu);
      expect(o.remplaceePar, v.id).toMatchObject({ decision: "30 novembre 2026", epreuve: versionDesReprises(v), sceau: SCEAUX[v.id] });
      expect(n.remplaceePar, v.id).toBeUndefined();
      expect(SCEAUX[n.id], n.id).toBeTruthy();
    }
    // La décision, mot pour mot, telle que relayée.
    expect(phraseDesReprisesAuClient("")).toContain("« Tu veux que toutes les reprises, partout dans le Studio, soient payées par le client ? », sa réponse : « Oui »");
    expect(phraseDesReprisesAuClient("")).toContain("« J'ai dit que j'allais le studio prenais en charge les erreurs, c'est sur le compte des clients »");
  });

  it("chaque version rejoue la même fonction que son épreuve d'origine, avec le même nombre de vérifications qu'avant la décision", () => {
    for (const [id, a] of Object.entries(REJEUX)) {
      const v = REPRISES_AU_CLIENT.find((x) => x.id === id)!;
      expect(src, id).toContain(`epreuve("${versionDesReprises(v)}", () => ${a.appel});`);
      expect((corps(a.rejeu).match(/expect\(/g) ?? []).length, `${id} · ${a.rejeu}`).toBe(a.expects);
    }
    // Les rejeux partagés que reprennent les trois épreuves en version suivent la charge de bout en bout.
    expect(corps("rejeuLignes")).toContain("await rejeuLisible(o);");
    expect(corps("rejeuPolicesDeLaMarque")).toContain("await rejeuRepriseHd({ sansCompactNiEmpile: true, ...(o.auClient ? { auClient: true } : {}) });");
    expect(corps("rejeuNiCompactNiEmpile")).toContain("const retrait = { sansCompactNiEmpile: true, ...(o.auClient ? { auClient: true } : {}) };");
  });

  it("la phrase d'accord prévue passe le banc : son début est reconnu, la date du 30 novembre 2026 est permise ; elle nomme chaque épreuve remplacée et chaque version qui la remplace", () => {
    expect(PHRASE_D_ACCORD_PREVUE_DES_REPRISES).toMatch(/^« (Oui, marque erreur-de-sina-jamais-comptee)/);
    expect(src).toContain("|Oui, marque erreur-de-sina-jamais-comptee)/);");
    expect(src).toContain('"29 novembre 2026", "30 novembre 2026"]).toContain(r.decision);');
    expect(PHRASE_D_ACCORD_PREVUE_DES_REPRISES).toContain("comme remplacées par ma décision du 30 novembre 2026, ajoute et scelle ");
    expect(PHRASE_D_ACCORD_PREVUE_DES_REPRISES).toMatch(/, et mets à jour les parties Logo et Identité de CLAUDE\.md\. »$/);
    for (const e of EPREUVES.filter((x) => x.remplaceePar?.mots === ACCORD_A_COMPLETER)) {
      const r = { ...e.remplaceePar!, mots: PHRASE_D_ACCORD_PREVUE_DES_REPRISES };
      expect(r.mots, e.id).toContain(e.id);
      expect(r.mots, r.epreuve).toContain(r.epreuve);
    }
  });
});

describe("l'accord du 30 novembre 2026 sur les reprises au compte du client", () => {
  it("ses mots sont la phrase prévue, écrite par lui mot pour mot", () => {
    const e = EPREUVES.find((x) => x.id === REPRISES_AU_CLIENT[0].id)!;
    expect(e.remplaceePar?.mots).toBe(PHRASE_D_ACCORD_PREVUE_DES_REPRISES);
    expect(EPREUVES.some((x) => x.remplaceePar?.mots === ACCORD_A_COMPLETER)).toBe(false);
  });
});
