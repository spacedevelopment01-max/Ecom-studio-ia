/**
 * LE PARCOURS ENTIER D'UN CLIENT (22 décembre 2026, le propriétaire : « je veux pouvoir utiliser le studio comme un client et que tout
 * fonctionne »). Une cliente inventée vend un fauteuil : elle fait connaissance, reçoit ses noms, ses esquisses, ses planches, sa marque
 * finie, ses angles, son activité, son site, puis vit avec le Studio. Tout passe par le vrai code et le vrai atelier de tâches ; seules
 * les réponses des intelligences artificielles sont jouées. Chaque passage d'une étape à l'autre est vérifié.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { dit, fournisseur, geste, type Script } from "./sina-cerveau-fournisseur";
import { fausseIA, fauxPlanDePublications, fauxSiteDessine, fr, projetDuFil, travailler } from "./parcours-client";
import { PAGES_FAUTEUIL, PLAN_FAUTEUIL } from "./site-dessine-marques";
import { campaignCopy, campaignVerdict } from "./publication-fixtures";
import { ongletsEnPanne, ouvrirSaSession } from "./onglets-repondent";

process.env.STUDIO_SYNA_AGENT = "1";
/** Son navigateur : sa session ouverte, pour que chaque onglet se lise comme chez lui. */
const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "ecs_session" && jeton.token ? { value: jeton.token } : undefined), set: () => undefined, delete: () => undefined }), headers: async () => new Headers({ host: "studio.test" }) }));
/** Le rédacteur de ses articles, joué (`fauxBlog`) ; tout autre appel suit son chemin ordinaire. */
const redacteur = vi.hoisted(() => ({ json: null as null | ((c: { task: string; prompt?: string }) => Promise<unknown>) }));
vi.mock("@/lib/ai/llm", async (vrai) => { const m = await vrai<{ llmConfigured: () => boolean; llmJson: (...a: unknown[]) => Promise<unknown> }>(); return { ...m, llmConfigured: () => !!redacteur.json || m.llmConfigured(), llmJson: async (c: { task: string; prompt?: string }, ...reste: unknown[]) => (await redacteur.json?.(c)) ?? m.llmJson(c, ...reste) }; });
/** Les dessins de son site et ses photos : le dessinateur et le photographe, joués. */
vi.mock("@/lib/ai/media-providers", async (vrai) => {
  const image = async (w: number, h: number, i: number) => { const sharp = (await import("sharp")).default, l = 96, k = Math.round((l * h) / w), b = Buffer.alloc(l * k * 3); for (let n = 0; n < b.length; n++) b[n] = (n * (31 + i) + ((n * n) % (241 - (i % 90)))) % 255; return sharp(b, { raw: { width: l, height: k, channels: 3 } }).resize(w, h).png().toBuffer(); };
  let n = 0;
  return { ...(await vrai<object>()), aiSitePageMockup: async () => image(256, 384, ++n), aiSitePhoto: async (_c: unknown, x: { aspect: string }) => image(x.aspect === "2:3" ? 512 : 768, x.aspect === "3:2" ? 512 : 768, ++n) };
});
/** Les images de ses publications : le photographe et son relecteur, joués ; la conception, le montage et les contrôles sont le vrai code. */
vi.mock("@/lib/social-v2/ai-post", async (vrai) => ({
  ...(await vrai<object>()),
  // Aucune clé ici : les services de création sont dits prêts, leurs réponses sont jouées.
  publicationReadiness: async () => ({ ready: true }),
  realAiPostDeps: () => ({
    copy: (...a: unknown[]) => campaignCopy(a[0], a[1], a[2]),
    generate: async () => { const sharp = (await import("sharp")).default, b = Buffer.alloc(270 * 338 * 3); for (let i = 0; i < b.length; i++) b[i] = (i * 37 + ((i * i) % 251)) % 255; return sharp(b, { raw: { width: 270, height: 338, channels: 3 } }).resize(1080, 1350).png().toBuffer(); },
    review: async (_i: unknown, _r: unknown, texts: string[]) => ({ ...campaignVerdict(), person: false, anatomyOk: true, productFaithful: true, textsExact: true, legible: true, score: 9.2, transcribed: texts, issues: [], fix: "" }),
    maxMicro: () => 100, reviewMaxMicro: () => 10, spentMicro: () => 0,
  }),
}));

describe("le parcours entier d'un client", async () => {
  const { all, one } = await import("@/lib/db");
  const { account } = await import("./conversation209-fixtures");
  const { openThread } = await import("@/lib/syna-agent/thread");
  const { decidePending, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const J = await import("@/lib/syna-agent/journey");
  const { attachmentsOf, saveAttachment } = await import("@/lib/syna-agent/attachments");
  const F = await import("./tenue-fauteuil-fixtures");
  const { listProducts } = await import("@/lib/products/catalog");
  let user: any, cid = "", ia: Awaited<ReturnType<typeof fausseIA>>, n = 0;
  const j = () => J.journeyOf(cid), etapes = () => Object.entries(j().steps).map(([k, v]) => `${k}:${(v as any).status}`).join(" ");
  const vue = () => fr(() => threadView(user, cid)) as Promise<any>;
  /** Ce que SINA lit après chacun de ses gestes (pour comprendre un essai qui échoue). */
  const resultats = (f: ReturnType<typeof fournisseur>, tout = false) => f.appels.slice(tout ? 0 : 1).map((a) => (a.messages.at(-1) as any).content.map((b: any) => (b.type === "tool_result" ? `\n   ← ${(typeof b.content === "string" ? b.content : JSON.stringify(b.content)).slice(0, 900)}` : b.type === "text" ? `\n   · ${b.text.slice(0, 500)}` : "")).join("")).join("");
  const bilan = (f: { type: string; etat: string; erreur?: string }[]) => f.map((x) => `${x.type}:${x.etat}${x.erreur ? ` (${x.erreur})` : ""}`);

  /** Le client écrit ; SINA répond avec ses vrais gestes ; l'atelier fait tout ce qui a été lancé. */
  async function dire(texte: string, script: Script, photos: { nom: string; data: Buffer }[] = []) {
    const attachmentIds: string[] = [];
    for (const x of photos) attachmentIds.push((await fr(() => saveAttachment(user, cid, { name: x.nom, type: "image/jpeg", data: x.data }))).id);
    const f = fournisseur(script), r = await fr(() => submitMessage(user, cid, { requestId: `parcours-${++n}`, text: texte, ...(photos.length ? { attachmentIds } : {}) }));
    const faites = await travailler(f.penser);
    const fin = getRun(r.id)!;
    if (process.env.PARCOURS) console.log(`\n▶ ${texte}\n   ${bilan(faites).join(" | ")}\n   → ${fin.status} ${fin.error ?? ""} | ${etapes()}\n   IA : ${ia.journal.splice(0).join(" ")}${resultats(f)}`);
    expect(fin.error, texte).toBeNull();
    expect(f.appels.length, `« ${texte} » : tous les pas de SINA ont servi`).toBe(script.length);
    return { f, r: fin, faites };
  }
  const laCarte = async () => { const v = await vue(); return v.pending ?? v.run?.pending; };
  /** Il appuie sur « Confirmer ». */
  async function confirmer(script: Script) {
    const v = await vue(), p = await laCarte();
    expect(p, "une carte attend").toBeTruthy();
    const f = fournisseur(script); await fr(() => decidePending(user, cid, { pendingId: p.id, approve: true }));
    const faites = await travailler(f.penser), fin = getRun(v.run.id)!;
    if (process.env.PARCOURS) console.log(`\n✔ Confirmer « ${String(p.text ?? p.label ?? p.tool).slice(0, 200).replace(/\n/g, " / ")} »\n   ${bilan(faites).join(" | ")}\n   → ${fin.status} ${fin.error ?? ""} | ${etapes()}\n   IA : ${ia.journal.splice(0).join(" ")}${resultats(f, true)}`);
    expect(fin.error).toBeNull();
    expect(f.appels.length, "tous les pas de SINA ont servi").toBe(script.length);
    return { f, r: fin, faites, carte: p };
  }

  /** Il clique « Télécharger pour Shopify » dans la conversation : ce que contient le fichier. */
  const sonFichier = async () => {
    const { GET } = await import("@/app/api/projects/[id]/theme/export/route"), { strFromU8, unzipSync } = await import("fflate"), pid = projetDuFil(cid)!;
    jeton.token = ouvrirSaSession(user.id);
    try {
      const r = await fr(() => GET(new Request(`https://studio.test/api/projects/${pid}/theme/export?version=du-jour&platform=shopify`), { params: Promise.resolve({ id: pid }) } as never));
      if (r.status !== 200) return `REFUSÉ ${r.status} ${(await r.text()).slice(0, 600)}`;
      const z = unzipSync(new Uint8Array(await r.arrayBuffer()));
      return Object.keys(z).filter((n) => /\.(liquid|json)$/.test(n)).map((n) => strFromU8(z[n])).join("\n");
    } finally { jeton.token = ""; }
  };
  /** Il ouvre tous ses onglets, l'un après l'autre : chacun répond, à cette étape de sa création. */
  const tousSesOnglets = async (quand: string) => { jeton.token ||= ouvrirSaSession(user.id); try { expect(await fr(() => ongletsEnPanne(projetDuFil(cid)!, "products")), quand).toEqual([]); } finally { jeton.token = ""; } };
  beforeAll(async () => { ia = await fausseIA("Alcôve"); user = await account(true); cid = ((await fr(() => openThread(user, null))) as any).conversationId; });
  afterAll(() => ia.remettre());

  it("il fait connaissance, et sa marque se lance d'une seule carte", async () => {
    await dire("Bonjour, je fabrique un fauteuil très enveloppant en tissu terracotta et je voudrais le vendre en ligne.", [
      [geste("fiche_repondre", { answers: [{ field: "business", value: "products" }, { field: "offer", value: "Je fabrique un fauteuil très enveloppant en tissu terracotta" }] })],
      [dit("Un seul fauteuil, et on sent déjà le coin lecture.\n\nQui l'imagine-t-on dedans ?")],
    ]);
    expect(projetDuFil(cid)).toBeTruthy();
    await dire("Des gens qui veulent un endroit à eux pour lire, même en appartement. Je pars de zéro : ni nom ni logo. Un seul modèle, à 690 €.", [
      [geste("fiche_repondre", { answers: [{ field: "audience", value: "Des gens qui veulent un endroit à eux pour lire, même en appartement" }, { field: "existing", status: "none", value: "ni nom ni logo" }, { field: "price", value: "690 €" }, { field: "setup", value: "Un seul modèle" }] })],
      [dit("Voilà ce que j'ai compris : un fauteuil enveloppant en tissu terracotta, 690 €, pour ceux qui veulent un coin à eux. On crée tout. C'est juste ?")],
    ]);
    await dire("Oui, c'est ça", [
      [geste("resume_confirmer")],
      [dit("On y va : je cherche l'idée et les noms, puis tes logos et tes planches. Un seul accord."), geste("identity_propose")],
    ]);
    const v = await vue();
    expect(v.run.status).toBe("waiting_confirmation");
    expect(all("SELECT id FROM jobs WHERE project_id=? AND type<>'syna.agent'", projetDuFil(cid)!)).toHaveLength(0);
    await tousSesOnglets("à peine arrivée");
  }, 300_000);

  it("ses noms, ses esquisses, ses logos finis, puis ses planches : chacun arrive tout seul, SINA reprend à chaque fois", async () => {
    // Un seul accord pour toute l'étape : les noms d'abord.
    const noms = await confirmer([[dit("C'est parti : je lis ce que les gens disent de leur fauteuil, puis je cherche tes noms.")], [dit("Voici tes noms. Je prendrais Alcôve : on voit le creux dans le mur.\n\n<boutons>\nAlcôve\nD'autres noms\n</boutons>")]]);
    expect(noms.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().nomsDeLaMarque!.list.map((x) => x.name)).toContain("Alcôve");
    // Le nom choisi : la recherche des esquisses part, comprise dans l'accord.
    const esquisses = await dire("Alcôve", [
      [geste("identity_nom", { nom: "Alcôve" })],
      [dit("Alcôve, c'est noté : je dessine tes pistes de logo. Pendant ce temps : d'où vient ton tissu ?")],
      [dit("Tes esquisses sont là. Laquelle te parle ?")],
    ]);
    expect(esquisses.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().graphistes!.esquisses.length).toBe(12);
    // Deux esquisses : leurs logos finis, puis leurs planches, sans autre carte.
    const planches = await dire("Je choisis les esquisses 2 et 7", [
      [geste("logo_choisir", { esquisses: [2, 7] })],
      [dit("Le 2 et le 7 : je les finis proprement.")],
      [dit("Tes deux logos sont finis. Je fais maintenant leurs planches de marque.")],
      [dit("Tes deux planches sont là. Je prendrais la A.\n\n<boutons>\nJe prends la A\nJe prends la B\n</boutons>")],
    ]);
    expect(planches.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().identities!.list.map((x) => [x.key, x.name, !!x.board!.planche?.image])).toEqual([["A", "Alcôve", true], ["B", "Alcôve", true]]);
    // Son nom, partagé par toutes ses planches, n'est ni « en double » ni remis en cause : rien à reprendre, rien à repayer.
    expect(j().identities!.issues).toEqual([]);
    await tousSesOnglets("devant ses planches");
  }, 300_000);

  it("devant ses planches, il change d'avis : rien ne se perd, rien ne repart de zéro, et chaque prix est dit avant", async () => {
    const [a0, b0] = j().identities!.list;
    // « Refais-moi la B, plus douce » : la même marque, le même logo, une autre planche ; la A ne bouge pas d'un pixel.
    await dire("La A me va. Refais-moi la B, en plus doux.", [[dit("Je garde ton nom et ton logo, et je refais la B plus douce."), geste("identity_propose", { redo: ["B"], guidance: "en plus doux" })]]);
    const b = await confirmer([[dit("C'est parti pour la B.")], [dit("Ta nouvelle planche B est là : Alcôve, le même logo, en plus doux.\n\n<boutons>\nJe prends la A\nJe prends la B\n</boutons>")]]);
    expect(b.carte.preview ?? b.carte.text ?? b.carte.label).toMatch(/^Refaire ta planche B avec tes mots : ton nom et son logo ne bougent pas/);
    expect(b.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().identities!.list[0]).toEqual(a0);
    expect(j().identities!.list[1]).toMatchObject({ key: "B", name: "Alcôve" });
    expect(j().identities!.list[1].board!.images!.logo!.id).toBe(b0.board!.images!.logo!.id);
    expect(j().identities!.list[1].board!.planche!.image!.id).not.toBe(b0.board!.planche!.image!.id);
    // « Finalement, l'autre nom » : ses esquisses, puis ses logos et ses planches, sur une seule carte.
    await dire("En fait je préfère Alvéole comme nom.", [[dit("Je mets tes planches de côté et je repars avec Alvéole."), geste("identity_nom", { nom: "Alvéole" })]]);
    const nom = await confirmer([[dit("Je cherche les pistes du logo d'Alvéole.")], [dit("Tes esquisses pour Alvéole sont là.")]]);
    expect(nom.carte.preview ?? nom.carte.text ?? nom.carte.label).toMatch(/« Alvéole » à la place de « Alcôve » : de nouvelles esquisses de logo, puis leurs logos finis et leurs planches/);
    expect(j()).toMatchObject({ graphistes: { nom: "Alvéole" }, deCote: [{ nom: "Alcôve", planches: true }, { nom: "Alcôve", planches: true }] });
    expect(j().identities).toBeUndefined();
    const neuves = await dire("Le 3 et le 5", [
      [geste("logo_choisir", { esquisses: [3, 5] })],
      [dit("Je les finis.")],
      [dit("Tes deux logos sont finis, je fais leurs planches.")],
      [dit("Tes planches Alvéole sont là.")],
    ]);
    expect(neuves.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().identities!.list.map((x) => [x.key, x.name, !!x.board!.planche?.image])).toEqual([["A", "Alvéole", true], ["B", "Alvéole", true]]);
    // « Non, remets Alcôve » : tout revient, tel quel, sans carte ni appel.
    const avant = j().deCote!.at(-1)!.identities!.list;
    const retour = await dire("Non, remets-moi celles d'avant, Alcôve.", [[geste("identity_nom", { nom: "Alcôve" })], [dit("Tes planches Alcôve sont revenues.\n\n<boutons>\nJe prends la A\nJe prends la B\n</boutons>")]]);
    expect(retour.faites.map((x) => x.type)).toEqual(["syna.agent"]);
    expect(j().identities!.list).toEqual(avant);
    expect(j().graphistes).toMatchObject({ nom: "Alcôve", choix: [2, 7] });
    expect(j().deCote!.at(-1)).toMatchObject({ nom: "Alvéole", planches: true });
  }, 240_000);

  it("sa marque choisie se finit toute seule, comprise dans son accord, puis il la valide", async () => {
    const fin = await dire("Je prends la A", [
      [geste("identity_choose", { key: "A" })],
      [dit("Alcôve est à toi. Je refais tout en haute définition ; pendant ce temps, as-tu des photos de ton fauteuil ?")],
      [dit("Ta marque est finie. Regarde, et dis-moi si elle te plaît.\n\n<boutons>\nJe valide ma marque\n</boutons>")],
    ]);
    expect(fin.faites.filter((x) => x.erreur)).toEqual([]);
    const { loadProject } = await import("@/lib/projects");
    expect(loadProject(projetDuFil(cid)!).brand).toMatchObject({ name: "Alcôve", logo: { assetId: expect.any(String) } });
    // Sans photo de son fauteuil, ce que la planche montre reste une image d'ambiance, et c'est la seule chose à lui dire.
    expect(j().brandFinish!.issues).toEqual([expect.stringMatching(/images d'ambiance.*Quand tu m'envoies tes photos/)]);
    expect(j().plancheEnVrai!.elements.filter((x: any) => !x.id)).toEqual([]);
    expect((await vue()).journey.brandKit).toBeTruthy();
    await dire("Je valide ma marque", [[geste("brand_kit_validate")], [dit("Ta marque est validée. Avant ton site, on peut chercher à qui parler en premier.")]]);
    expect(j().steps[3]).toMatchObject({ status: "done" });
    await tousSesOnglets("sa marque validée");
  }, 300_000);

  it("ses trois angles : expliqués avant tout prix, faits sur une carte, et celui qu'il prend devient le fil conducteur", async () => {
    const explique = await dire("Oui, dis-moi à qui parler", [
      [geste("angles_expliquer")],
      [dit("Un angle, c'est une façon de rendre ton fauteuil désirable pour des gens précis. On en cherche trois ?\n\n<boutons>\nJe veux mes trois angles\nJe ne veux pas d'angle\n</boutons>")],
    ]);
    // Il n'a qu'un fauteuil : l'explication parle de son produit, pas d'une gamme.
    expect(JSON.stringify(explique.f.appels.at(-1)!.messages)).toMatch(/la réflexion porte sur ton produit\./);
    await dire("Je veux mes trois angles", [[dit("Je cherche trois clientèles vraiment différentes."), geste("angles_propose")]]);
    const a = await confirmer([[dit("J'étudie qui achète ce genre de fauteuil, et pourquoi.")], [dit("Tes trois stratégies sont là. Je prendrais le refuge.")]]);
    expect(a.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().angles!.list.map((x: any) => x.strategie.titre.split(" — ")[0])).toEqual(["Le refuge", "La pièce maîtresse", "Le corps au repos"]);
    const { activeStrategy } = await import("@/lib/marketing-strategy");
    await dire("Je choisis le refuge", [[geste("angles_choose", { angleId: "strategie-1" })], [dit("C'est noté : un coin à soi. On prépare maintenant ton activité.")]]);
    expect(j().steps[4]).toMatchObject({ status: "done" });
    expect(JSON.stringify(activeStrategy(projetDuFil(cid)!))).toMatch(/refuge/);
    await tousSesOnglets("son angle choisi");
  }, 300_000);

  it("son activité : ses mots remplissent tout, ses photos vont sur son produit, il valide", async () => {
    await dire("D'accord, on fait mon activité", [
      [geste("activity_plan")],
      [dit("J'ai presque tout. Il me manque : 1. le nom exact du modèle, 2. ton nom et ton adresse, 3. la livraison et les retours, 4. quelques photos.")],
    ]);
    const photos = await Promise.all(F.PRODUCT_PHOTOS.slice(0, 4).map(async (x) => ({ nom: x.replace(".webp", ".jpg"), data: await F.photo(x) })));
    const fiche = await dire("Il s'appelle Alcôve terracotta, toujours 690 €. Je suis Claire Vasseur, 12 rue des Tisserands, 59100 Roubaix, bonjour@alcove.example, 03 20 00 00 00. Livraison à domicile en 3 semaines, 49 €. Retours sous 14 jours, à ma charge. Hébergé chez Shopify. Médiateur : Médiation Conso, 10 rue de la Paix, 75002 Paris, mediation.example. Je le fabrique moi-même. Voilà mes photos.", [
      [geste("activity_company", { fields: { legalName: "Claire Vasseur", address: "12 rue des Tisserands, 59100 Roubaix", email: "bonjour@alcove.example", phone: "03 20 00 00 00", shipping: "Livraison à domicile en 3 semaines, 49 €", returns: "Retours sous 14 jours, à ma charge", hebergeur: "Shopify", mediateur: "Médiation Conso, 10 rue de la Paix, 75002 Paris, mediation.example" } }), geste("catalogue_create", { title: "Alcôve terracotta", price: 690 })],
      () => [geste("catalogue_photos", { product: "Alcôve terracotta", photos: attachmentsOf(cid).slice(-4).map((a) => a.id) }), geste("catalogue_infos", { produits: "tous", fabricant: { lui: true } })],
      [geste("activity_plan")],
      [dit("Tout est là : ton fauteuil, son prix, tes quatre photos, tes coordonnées. Je peux valider ?\n\n<boutons>\nJe valide mon activité\n</boutons>")],
    ], photos);
    expect(fiche.faites.filter((x) => x.erreur)).toEqual([]);
    const [produit] = listProducts(projetDuFil(cid)!);
    expect(produit.data.title).toBe("Alcôve terracotta");
    expect(produit.data.images).toHaveLength(4);
    const v = await vue();
    expect(v.journey.activity.gaps).toEqual([]);
    await dire("Je valide mon activité", [[geste("activity_validate")], [dit("C'est validé. Pour ton site : qu'est-ce qu'on doit ressentir en arrivant ? Et as-tu des avis, des preuves à montrer ?")]]);
    expect(j().steps[5]).toMatchObject({ status: "done" });
    await tousSesOnglets("son activité remplie");
  }, 300_000);

  it("son accueil dessiné, sur une carte ; il change une phrase avec ses mots, et seul le dessin concerné est refait", async () => {
    const site = await fauxSiteDessine(PLAN_FAUTEUIL, { pages: PAGES_FAUTEUIL, retouche: { compris: "Tu veux « ta place » dans le titre du deuxième morceau : je l'écris.", changements: [{ page: "home", section: 2, nouvelle: { ...PLAN_FAUTEUIL.sections[1], textes: ["Ta place à toi, même en appartement.", PLAN_FAUTEUIL.sections[1].textes[1]] } }], dessins: [] } });
    try {
      const demande = await dire("Le calme du soir, quand on se pose enfin. Pas encore d'avis, je débute.", [
        [geste("fiche_noter", { notes: [{ sujet: "envie du site", value: "Le calme du soir, quand on se pose enfin", portee: "site" }, { sujet: "preuves", value: "Pas encore d'avis, je débute", portee: "site" }] })],
        [dit("Le calme du soir : ce sera le fil de ton site. Je dessine d'abord ton accueil."), geste("site_dessiner", { temps: "accueil", consigne: "Le calme du soir, quand on se pose enfin." })],
      ]);
      // Ce qu'elle sait faire pour un site : le dessiner. L'ancienne création en une fois ne lui est plus proposée.
      expect(JSON.stringify(demande.f.appels[0].tools)).toContain("site_dessiner");
      expect(JSON.stringify(demande.f.appels[0].tools)).not.toContain("site_create");
      expect((await laCarte()).preview).toMatch(/^Les dessins de ton accueil[\s\S]*Coût probable/);
      const c = await confirmer([[dit("Je dessine ton accueil, dix minutes à peu près. En attendant : tu livres aussi en Belgique ?")], [dit("Ton accueil est dessiné. Le reste du téléphone, je le vérifie sur le vrai site. Il te plaît ?\n\n<boutons>\nIl me plaît\nJe veux changer quelque chose\n</boutons>")]]);
      expect(c.faites.filter((x) => x.erreur)).toEqual([]);
      expect(site.cles()).toEqual(["plan", "juge", "relecture", "relecture", "relecture", "relecture"]);
      expect(j().steps[6]).toMatchObject({ status: "doing" });
      const { siteDessine } = await import("@/lib/syna-agent/dessin/etat"), avant = siteDessine(projetDuFil(cid)!)!;
      await tousSesOnglets("son accueil dessiné");
      await dire("J'aime beaucoup ! Dis plutôt « ta place à toi » dans le titre du milieu.", [[dit("Je change ce titre, et seulement ce dessin-là."), geste("site_dessiner", { retouches: "Dis plutôt « ta place à toi » dans le titre du milieu." })]]);
      expect((await laCarte()).preview).toMatch(/^Ton changement sur tes dessins : je refais seulement ceux qu'il touche/);
      const d = await confirmer([[dit("Deux minutes.")], [dit("C'est changé : « Ta place à toi ». On passe à tes autres pages ?\n\n<boutons>\nOui, mes autres pages\n</boutons>")]]);
      expect(d.faites.filter((x) => x.erreur)).toEqual([]);
      const apres = siteDessine(projetDuFil(cid)!)!;
      expect(apres.accueil.plan.sections[1].textes[0]).toBe("Ta place à toi, même en appartement.");
      expect(apres.accueil.dessins.map((x, i) => x.image === avant.accueil.dessins[i].image)).toEqual([false, true, true, true]);
      expect(apres.retouches.at(-1)).toMatchObject({ mots: "Dis plutôt « ta place à toi » dans le titre du milieu." });
    } finally { site.remettre(); }
  }, 300_000);

  it("toutes ses autres pages dessinées, puis son vrai site : une carte à chaque temps, rien sans sa réponse", async () => {
    const site = await fauxSiteDessine(PLAN_FAUTEUIL, { pages: PAGES_FAUTEUIL, mot: "Ta place, le soir." }), pid = projetDuFil(cid)!;
    const { siteDessine } = await import("@/lib/syna-agent/dessin/etat"), S = await import("@/lib/syna-agent/custom-theme/theme");
    try {
      const oui = await dire("Oui, mes autres pages", [[dit("Je les pense ensemble, puis je les dessine."), geste("site_dessiner", { temps: "pages" })]]);
      // À chaque message, elle sait où en sont ses dessins et ce qu'il a déjà fait changer.
      expect(JSON.stringify(oui.f.appels[0].messages)).toMatch(/ta place à toi/);
      const p = await confirmer([[dit("C'est parti pour toutes tes autres pages.")], [dit("Tes pages sont dessinées : la fiche de ton fauteuil, À propos, Contact et les questions. Elles te vont ?")]]);
      expect(p.faites.filter((x) => x.erreur)).toEqual([]);
      // Un seul produit : pas de page « boutique » à un seul article.
      expect(siteDessine(pid)!.pages!.liste.map((x) => x.cle)).toEqual(["product", "about", "contact", "aide"]);
      expect(S.loadCustomTheme(pid)).toBeNull();
      await tousSesOnglets("ses pages dessinées");
      await dire("Elles sont parfaites, construis-le", [[dit("Je construis ton vrai site d'après tes dessins."), geste("site_dessiner", { temps: "site" })]]);
      expect((await laCarte()).preview).toMatch(/^Ton vrai site, d'après les dessins que tu as validés[\s\S]*Personne ne le voit tant que tu ne le mets pas en ligne/);
      site.cles();
      const c = await confirmer([[dit("Vingt à trente minutes ; je reviens avec.")], [dit("Ton site est là. Regarde-le d'abord sur ton téléphone.")]]);
      if (process.env.PARCOURS) console.log(site.cles().join(" "), JSON.stringify(j().site?.report, null, 1));
      expect(c.faites.filter((x) => x.erreur)).toEqual([]);
      expect(j().steps[6]).toMatchObject({ status: "review" });
      const t = S.loadCustomTheme(pid)!;
      expect(t.methode).toBe("dessin");
      expect(t.pages.map((x) => x.key)).toEqual(expect.arrayContaining(["home", "product", "about", "contact", "aide", "cart", "compte", "legal", "404"]));
      expect(JSON.stringify(t.pages[0].sections)).toContain("Ta place à toi, même en appartement.");
      // Un seul produit : le menu dit son nom, jamais « Fiche produit ».
      expect(t.pages.find((x) => x.key === "product")!.label).toBe("Alcôve terracotta");
      // Un site dessiné est unique : le Studio n'en propose pas trois versions.
      expect((await vue()).parcours.comparison ?? null).toBeNull();
    } finally { site.remettre(); }
    await tousSesOnglets("son site devant elle");
  }, 300_000);

  it("il change une phrase de son vrai site, revient en arrière, et rien d'autre ne bouge", async () => {
    const S = await import("@/lib/syna-agent/custom-theme/theme"), pid = projetDuFil(cid)!, textes = () => S.allSections(S.loadCustomTheme(pid)!).map((x) => [x.s.uid, S.sectionHtml(x.s)] as const), avant = textes();
    const uid = avant.find(([, h]) => h.includes("Le tissu, de tout près."))![0];
    await dire("Dans « Le tissu, de tout près. », mets plutôt « Le tissu, du bout des doigts. »", [
      [geste("custom_edit", { uid, edits: [{ find: "Le tissu, de tout près.", replace: "Le tissu, du bout des doigts." }] })],
      [dit("C'est changé.")],
    ]);
    expect(textes().filter(([u, h], i) => u !== avant[i][0] || h !== avant[i][1]).map(([u]) => u)).toEqual([uid]);
    expect(textes().find(([u]) => u === uid)![1]).toContain("Le tissu, du bout des doigts.");
    await dire("Annule", [[geste("custom_undo")], [dit("L'ancienne phrase est revenue.")]]);
    expect(textes()).toEqual(avant);
  }, 120_000);

  it("devant son site, il change d'avis sur sa marque : une image, puis son logo ; ses angles, son activité et son site gardent leur place", async () => {
    const pid = projetDuFil(cid)!, { checks } = await import("@/lib/syna-agent/impact"), avant = etapes(), planche = () => Object.fromEntries(j().plancheEnVrai!.elements.map((x: any) => [x.element, x.id])), a = planche();
    // Une seule image de sa planche. Sa marque est validée : ses mots la rouvrent, dans le même tour.
    const r = await dire("Refais la grande image de ma planche, plus lumineuse", [
      [geste("cahier_ouvrir", { etape: "marque" })],
      [geste("brand_finish", { redo: ["hero"], guidance: "plus lumineuse" })],
      [dit("Je ne touche qu'à cette image."), geste("etape_rouvrir", { partie: "marque", mots: "Refais la grande image de ma planche" }), geste("brand_finish", { redo: ["hero"], guidance: "plus lumineuse" })],
    ]);
    expect(resultats(r.f)).toMatch(/verrouillée[\s\S]*etape[._]rouvrir/);
    expect((await laCarte()).preview).toMatch(/à refaire sur ta planche ; le reste ne bouge pas/);
    const c = await confirmer([[dit("Deux minutes.")], [dit("La voilà, bien plus claire. C'est ce que tu voulais ?")]]);
    expect(c.faites.filter((x) => x.erreur)).toEqual([]);
    expect(Object.keys(a).filter((k) => planche()[k] !== a[k]).sort()).toEqual(["ouverture-planche", "ouverture-site"]);
    await dire("Oui, parfait", [[geste("brand_kit_validate")], [dit("C'est gardé.")]]);
    expect(etapes()).toBe(avant);
    expect(checks(pid)).toEqual([]);

    // Son logo, un peu plus fin : l'idée gardée, un nouveau numéro, puis sa planche refaite avec lui.
    await dire("Et mon logo, je le voudrais un peu plus fin", [[dit("Je garde l'idée et j'affine le trait."), geste("logo_ameliorer", { demande: "un peu plus fin", versions: 1 })]]);
    const l = await confirmer([[dit("Je le redessine.")], [dit("Voilà ton logo affiné. Je le pose sur ta marque ?")]]);
    expect(l.faites.filter((x) => x.erreur)).toEqual([]);
    const neuf = Math.max(...j().graphistes!.esquisses.map((x: any) => x.numero)), { loadProject } = await import("@/lib/projects"), logo = () => loadProject(pid).brand!.logo.assetId, ancien = logo();
    // Rien n'est posé sans son oui : sa marque porte encore l'ancien.
    expect(etapes()).toBe(avant);
    await dire("Oui, pose-le", [[dit("Je le pose, et je refais ta planche avec lui."), geste("logo_autre", { esquisse: neuf })]]);
    const p = await confirmer([[dit("C'est parti.")], [dit("Il est posé, je refais ta planche avec lui.")], [dit("Ta planche porte ton nouveau logo. Il me reste à le mettre sur tout ce qui le porte."), geste("brand_finish")]]);
    expect(p.faites.filter((x) => x.erreur)).toEqual([]);
    // Sa marque n'est plus « validée » : le verrou ne la retient pas, et rien d'autre n'a reculé.
    expect(etapes()).toBe(avant.replace("3:done", "3:todo"));
    const fin = await confirmer([[dit("Quelques minutes.")], [dit("Ta marque est finie avec ton nouveau logo. Elle te va ?")]]);
    expect(fin.faites.filter((x) => x.erreur)).toEqual([]);
    expect(etapes()).toBe(avant.replace("3:done", "3:review"));
    expect(logo()).not.toBe(ancien);
    // Elle a donné les photos de son fauteuil depuis : sa planche montre le sien, on ne les lui redemande pas.
    expect(j().brandFinish!.issues!.join(" ")).not.toMatch(/Quand tu m'envoies tes photos/);
    // Son site attend, et c'est sa marque qui se dit d'abord ; validée, tout reprend sa place.
    const { finishSiteJourney } = await import("@/lib/syna-agent/site-delivery");
    await fr(() => expect(() => finishSiteJourney(j(), {} as never)).toThrow(/une étape attend encore : « Image de marque complète »/));
    await dire("Elle me va, je la valide", [[geste("brand_kit_validate")], [dit("C'est gardé. Ton site porte déjà ton nouveau logo.")]]);
    expect(etapes()).toBe(avant);
    const S = await import("@/lib/syna-agent/custom-theme/theme"), R = await import("@/lib/syna-agent/custom-theme/render"), page = R.renderCustomTheme(loadProject(pid), S.loadCustomTheme(pid)!);
    expect(page).toContain(logo()!);
    expect(page).not.toContain(ancien!);
    await tousSesOnglets("son logo changé après coup");
  }, 300_000);

  it("ce qui manque : demandé en une fois, posé à sa place ; la liste suit le site, et il valide", async () => {
    const I = await import("@/lib/syna-agent/custom-theme/install"), pid = projetDuFil(cid)!, reste = () => I.resteMaintenant(pid)!;
    if (process.env.PARCOURS) console.log("RESTE\n" + reste().join("\n"));
    const refus = await dire("C'est bon, je valide mon site", [
      [geste("cahier_ouvrir", { etape: "site" })],
      [geste("custom_choose")],
      [dit("Pas tout à fait : il me manque ton SIRET et la forme de ton entreprise. Tu me les donnes ?")],
    ]);
    const lu = JSON.stringify(refus.f.appels[2].messages.at(-1));
    expect(lu).toMatch(/Pas encore validé : \d+ points? à régler/);
    expect(lu).toMatch(/numéro SIRET/);
    // Ce qui manque est dans sa fiche d'entreprise : le geste qui la remplit arrive avec la liste, sans avoir à le chercher.
    expect(lu).toMatch(/activity_company/);
    expect(j().delivery).toBeUndefined();
    const avant = reste().length;
    await dire("SIRET 912 345 678 00012, entreprise individuelle. C'est moi, Claire, qui réponds.", [
      [geste("activity_company", { fields: { siret: "912 345 678 00012", forme: "Entreprise individuelle", directeur: "Claire Vasseur" } })],
      [dit("C'est posé.\n\n<boutons>\nJe valide mon site\n</boutons>")],
    ]);
    // La fiche a rempli ses mentions légales toute seule : la liste a suivi, sans rien repayer.
    expect(reste().length).toBeLessThan(avant);
    expect(reste().join("\n")).not.toMatch(/SIRET/);
    const fin = await dire("Je valide mon site, retire ce qui manque encore", [
      [geste("custom_choose", { sansLesManques: true })],
      [dit("Ton site est validé, et ton thème est prêt à télécharger. Rien n'est en ligne tant que tu ne l'as pas installé.")],
    ]);
    if (process.env.PARCOURS) console.log(reste().join("\n"));
    expect(j().delivery, JSON.stringify(fin.f.appels.at(-1)!.messages.at(-1)).slice(0, 1500)).toBeTruthy();
    const v = await vue();
    expect(v.parcours.delivery).toMatchObject({ versionId: expect.any(String) });
    expect(Object.entries(j().steps).filter(([, x]) => !["done", "skipped"].includes((x as any).status))).toEqual([]);
    await tousSesOnglets("son site validé");
  }, 300_000);

  it("son site part où il veut : un fichier complet pour Shopify, WooCommerce et PrestaShop, avec ses vraies pages et ses vrais prix", async () => {
    const { GET } = await import("@/app/api/projects/[id]/theme/export/route"), { strFromU8, unzipSync } = await import("fflate"), pid = projetDuFil(cid)!;
    const version = j().delivery!.versionId;
    jeton.token = ouvrirSaSession(user.id);
    try {
      for (const [platform, attendu] of [["shopify", /(^|\/)layout\/theme\.liquid$/], ["woocommerce", /(^|\/)style\.css$/], ["prestashop", /(^|\/)config\/theme\.yml$/]] as const) {
        const r = await fr(() => GET(new Request(`https://studio.test/api/projects/${pid}/theme/export?version=${version}&platform=${platform}`), { params: Promise.resolve({ id: pid }) } as never));
        expect(r.status, `${platform} : ${r.status >= 400 ? (await r.clone().text()).slice(0, 700) : ""}`).toBe(200);
        const files = unzipSync(new Uint8Array(await r.arrayBuffer())), noms = Object.keys(files);
        expect(noms.some((n) => attendu.test(n)), `${platform} : ${noms.slice(0, 20).join(", ")}`).toBe(true);
        const textes = noms.filter((n) => /\.(liquid|json|php|html|tpl|css|csv|xml|yml)$/.test(n)).map((n) => strFromU8(files[n])).join("\n");
        expect(textes, platform).toContain("Alcôve");
        expect(textes, `${platform} : son prix, celui de son catalogue`).toMatch(/\b690(?:[.,]00)?\b|\b69000\b/);
        // Le contrôle du Studio (dont la vérification officielle de Shopify) n'a plus rien à y reprendre ; seule une vraie boutique dira le reste.
        expect(r.headers.get("X-ES-Verdict"), `${platform} : ${one<{ f: string }>("SELECT feedback f FROM quality_checks WHERE project_id=? AND deliverable='cms_export_v2' ORDER BY rowid DESC LIMIT 1", pid)?.f.split(" ; ").filter((x) => !/réglage modifiable|non mesuré/.test(x)).join(" ; ")}`).toBe("PROVISIONAL");
      }
    } finally { jeton.token = ""; }
  }, 300_000);

  it("ce fichier ne contient que son site : aucune partie d'un thème tout fait, et chaque page s'affiche exactement pareil", async () => {
    const { currentTheme } = await import("@/lib/projects"), { compileTheme, tousLesFichiers } = await import("@/lib/theme/compile"), { renderPage } = await import("@/lib/theme/render");
    const spec = currentTheme(projetDuFil(cid)!)!.spec, entier = tousLesFichiers(spec), sien = compileTheme(spec), sections = (f: Map<string, string>) => [...f.keys()].filter((p) => /^sections\/.+\.liquid$/.test(p));
    // Ce qu'il lit dans l'éditeur de sa boutique : ses parties, celles que Shopify demande, et pas un nom d'ancien thème.
    expect(sections(entier).length).toBeGreaterThan(300);
    expect(sections(sien).filter((p) => !p.includes("/es-custom-")).map((p) => p.slice(9, -7)).sort()).toEqual(["apps", "cart-drawer", "main-article", "main-blog", "main-collection", "main-list-collections", "main-page", "main-password", "main-search"]);
    expect(sien.get("config/settings_schema.json")!).not.toMatch(/\(référence\)|FRAISE|Joaillerie|Souple|Itinéraire/);
    // Le même site, page par page.
    const produit = spec.store.product.handle, pages = ["/", `/products/${produit}`, "/collections/all", "/collections", "/cart", "/search?q=fauteuil", "/blogs/journal", ...(spec.store.pages ?? []).map((x) => `/pages/${x.handle}`), "/account/login", "/account/register", "/password", "/adresse-inconnue"];
    const lue = async (files: Map<string, string>, p: string) => { const u = new URL(p, "https://essai.test"), x = await fr(() => renderPage({ spec, base: "", files, cart: [] }, u.pathname, u.searchParams)); return `${x.status} ${x.html}`; };
    for (const p of pages) expect(await lue(sien, p) === await lue(entier, p), p).toBe(true);
    expect((await lue(sien, "/")).length).toBeGreaterThan(20_000);
  }, 300_000);

  it("ses publications : le plan, les images sur une carte, puis le calendrier", async () => {
    const plan = await fauxPlanDePublications("Alcôve terracotta", "690 €"), pid = projetDuFil(cid)!;
    try {
      await dire("Prépare-moi mes publications pour Instagram. Je tutoie mes clients.", [
        [geste("cahier_ouvrir", { etape: "communication" })],
        [dit("Trois publications : ce que tu vends, un conseil, ton atelier."), geste("posts_plan")],
      ]);
      const p = await confirmer([[dit("Ton plan est là : trois publications. On fait les images ?")]]);
      expect(p.faites.filter((x) => x.erreur)).toEqual([]);
      expect(j().posts!.groups.map((g: any) => g.title)).toHaveLength(3);
      await dire("Oui, fais les images", [[dit("Je les crée au format d'Instagram."), geste("posts_create", { networks: ["instagram"] })]]);
      const c = await confirmer([[dit("Elles arrivent.")], [dit("Tes trois publications sont là.")]]);
      expect(c.faites.filter((x) => x.erreur)).toEqual([]);
      expect(all<any>("SELECT media,status FROM posts WHERE project_id=?", pid).map((x) => [JSON.parse(x.media).length, x.status])).toEqual(Array(3).fill([1, "review"]));
    } finally { plan.remettre(); }
    await dire("Elles sont parfaites, je valide. Mets-les dans un calendrier, une par jour.", [
      [geste("posts_validate"), geste("calendar_plan", { days: 7, perDay: 1, networks: ["instagram"] })],
      [dit("C'est validé et rangé, une par jour à partir de demain. Tu les publies d'un geste.")],
    ]);
    expect(all<any>("SELECT status FROM posts WHERE project_id=?", pid).filter((x) => x.status !== "approved")).toEqual([]);
    const { readCalendar } = await import("@/lib/syna-agent/calendar"), cases = readCalendar(pid)!.entries;
    expect(cases.filter((x) => x.kind === "publication").length).toBeGreaterThanOrEqual(3);
    await tousSesOnglets("ses publications programmées");
  }, 300_000);

  it("ses publicités : une par type de client, sur une carte ; il les valide", async () => {
    const pid = projetDuFil(cid)!;
    await dire("Fais-moi aussi des publicités pour Facebook", [
      [geste("cahier_ouvrir", { etape: "publicite" })],
      [dit("Une par type de client : chacun y lira la sienne."), geste("ads_create", { platforms: ["meta_feed"] })],
    ]);
    expect((await laCarte()).preview).toMatch(/^3 publicités en image \(6 visuels\)[\s\S]*Coût probable/);
    const c = await confirmer([[dit("Je les crée, ça prend quelques minutes. En attendant : tu réponds à combien de messages par jour ?")], [dit("Tes publicités sont là.")]]);
    expect(c.faites.filter((x) => x.erreur)).toEqual([]);
    expect(j().steps[10]).toMatchObject({ status: "doing" });
    // Elle les relit : une par type de client de ses angles, réunies dans une campagne, avec leurs textes et leurs deux formats.
    const lue = await dire("Montre-les-moi", [[geste("ads_list")], [dit("Trois publicités, une par type de client.")]]);
    expect(resultats(lue.f)).toMatch(/3 publicités, 1 campagne/);
    const campagne = one<{ id: string; status: string; networks: string; plan: string }>("SELECT * FROM campaigns WHERE project_id=?", pid)!, annonces = () => JSON.parse(one<{ plan: string }>("SELECT plan FROM campaigns WHERE id=?", campagne.id)!.plan).ads;
    expect(new Set(annonces().map((a: any) => a.angle)).size).toBe(3);
    for (const a of annonces()) expect(a.media.map((m: any) => m.meta.format).sort()).toEqual(["1:1", "4:5"]);
    // Deux textes à changer, sur une seule carte ; puis il les valide : sa campagne est prête, avec son dossier.
    const avant = annonces().map((a: any) => a.headline), prix = `${annonces()[0].primary}\n\nAlcôve, 690 €.`;
    for (const t of avant) expect(t, "un titre entier, jamais le nom de l'angle").not.toMatch(/(?: —|\b(?:le|la|les|de|du|un|une|où))$|—/);
    await dire("Mets « Fabriqué pour vous » comme titre de la deuxième, et mon prix dans le texte de la première", [[dit("Voilà."), geste("studio_apply", { edits: [{ kind: "campaign", campaignId: campagne.id, annonces: [{ n: 2, mots: { titre: "Fabriqué pour vous" } }, { n: 1, mots: { texte: prix } }] }] })]]);
    expect((await laCarte()).preview).toContain(`Annonce 2, titre · ${avant[1]} → Fabriqué pour vous`);
    await confirmer([[dit("C'est changé.")]]);
    expect(annonces().map((a: any) => a.headline)).toEqual([avant[0], "Fabriqué pour vous", avant[2]]);
    const v = await dire("Elles sont bien, je valide", [[geste("ads_validate")], [geste("ads_pack", { campagne: campagne.id })], [dit("Ta campagne est prête. Voilà ton dossier.")]]);
    expect(resultats(v.f)).toMatch(/3 publicités validées : la campagne « Publicités du [^»]+ » est prête\.(?! Prochaine)/);
    expect(resultats(v.f)).toMatch(/Le dossier Instagram et Facebook/);
    expect(j().steps[10]).toMatchObject({ status: "done" });
    expect(one<{ status: string }>("SELECT status FROM campaigns WHERE id=?", campagne.id)!.status).toBe("ready");
    await tousSesOnglets("ses publicités prêtes");
  }, 300_000);

  it("un article : elle propose des sujets, il en choisit un, elle l'écrit et le montre sur son site quand il le dit", async () => {
    const pid = projetDuFil(cid)!, { fauxBlog } = await import("./parcours-client"), b = fauxBlog("Alcôve", "690 €");
    redacteur.json = b.json;
    try {
      const m = await dire("On pourrait écrire un article ?", [[geste("outils_chercher", { mots: "article de blog" })], [geste("blog_topics")], [dit("Trois idées : aménager un coin lecture dans un petit salon, choisir une assise, ou l'entretien du tissu. La première parle à ceux qui n'ont pas la place. Laquelle ?")]]);
      expect(resultats(m.f)).toMatch(/Matière prête/);
      await dire("Le coin lecture", [[dit("Je l'écris pour ceux qui n'ont pas de pièce en plus."), geste("blog_write", { topic: "Aménager un coin lecture dans un petit salon", keyword: "coin lecture petit salon", intent: "informationnelle" })]]);
      expect((await laCarte()).preview).toMatch(/un article de blog[\s\S]*Coût probable/i);
      const c = await confirmer([[dit("Je l'écris. En attendant : tu lis où, toi, le soir ?")], [dit("Ton article est dans ton onglet Blog, en brouillon.")]]);
      expect(c.faites.filter((x) => x.erreur)).toEqual([]);
      const art = () => one<{ id: string; title: string; status: string; body_html: string; verdict: string | null }>("SELECT a.*,(SELECT verdict FROM quality_checks WHERE candidate_id='blog:'||a.id) verdict FROM blog_articles a WHERE project_id=?", pid)!;
      expect(art()).toMatchObject({ title: "Aménager un coin lecture dans un petit salon", status: "draft" });
      expect(art().body_html).toContain("690 €");
      const e = await dire("Il est bien, mets-le sur mon site", [[geste("outils_chercher", { mots: "montrer un article sur son site" })], [dit("Voilà."), geste("blog_enligne", { action: "montrer", articleId: art().id })]]);
      if (process.env.PARCOURS) console.log(resultats(e.f).slice(0, 3000));
      expect((await laCarte()).preview).toContain("Aménager un coin lecture dans un petit salon");
      const d = await confirmer([[dit("Il est prêt : tu le vois sur l'aperçu de ton site.")]]);
      if (process.env.PARCOURS) console.log(resultats(d.f, true).slice(0, 3000), art().status, art().verdict);
    } finally { redacteur.json = null; }
    await tousSesOnglets("son article publié");
  }, 300_000);

  it("son prix change : sa fiche, son site et ses publications suivent, sur une seule carte", async () => {
    const pid = projetDuFil(cid)!, [produit] = listProducts(pid);
    const r = await dire("Finalement je le vends 720 €", [
      [geste("cahier_ouvrir", { etape: "commerce" })],
      [geste("partout_chercher", { produit: produit.id, prix: 720 })],
      [dit("Je change ta fiche et tout ce qui cite 690 €."), geste("studio_apply", { edits: [{ kind: "price", productId: produit.id, price: 720 }, { kind: "partout", fait: { quoi: "prix", produit: produit.id, ancien: 690, nouveau: 720 } }] })],
    ]);
    void r;
    const carte = await laCarte(), uneImage = "« Alcôve terracotta, 690 € »";
    // La carte montre chaque phrase, et dit franchement ce qu'elle ne peut pas changer d'un clic : l'image qui porte l'ancien prix.
    expect(carte.items.map((x: any) => x.module).sort()).toEqual(["", "blog", "catalogue", "publications", "publicités", "site"]);
    expect(carte.items.at(-1).detail).toMatch(/L'ancien reste dessiné dans une image : « Un fauteuil qui te garde au chaud »\. Elle se corrige juste après, à un prix dit avant\./);
    const c = await confirmer([[dit("C'est fait : 720 € sur ta fiche, ton site et ta publication. Son image porte encore l'ancien prix : je la corrige ?")]]);
    expect(c.faites.filter((x) => x.erreur)).toEqual([]);
    expect(listProducts(pid)[0].data.price).toBe(72_000);
    // Sa campagne prête suit aussi, et le reste : le texte à coller chez la régie annonce le vrai prix.
    expect(one<any>("SELECT status,plan FROM campaigns WHERE project_id=?", pid)).toMatchObject({ status: "ready", plan: expect.stringMatching(/Alcôve, 720 €\./) });
    expect(one<any>("SELECT status,body_html FROM blog_articles WHERE project_id=?", pid)).toMatchObject({ status: "ready", body_html: expect.stringMatching(/proposé à 720 €\./) });
    const post = () => one<any>("SELECT id,title,caption,status,media,json_extract(brief,'$.editorial') blocs FROM posts WHERE project_id=? AND title LIKE 'Un fauteuil%'", pid)!;
    expect(post().caption).toContain("720 €");
    expect(all<any>("SELECT caption FROM posts WHERE project_id=?", pid).map((x) => x.caption).join(" ")).not.toContain("690");
    // Ce que lisent les rédacteurs et SINA : le nouveau prix partout, l'ancien nulle part, et aucune donnée interne.
    const { brainContext } = await import("@/lib/ai/context"), { strategyContext } = await import("@/lib/marketing-strategy"), { loadProject } = await import("@/lib/projects"), { clientFacts } = await import("@/lib/syna-agent/brand-routes");
    const lus = await fr(() => ({ blog: brainContext(loadProject(pid), "blog"), publicite: brainContext(loadProject(pid), "advertising"), social: brainContext(loadProject(pid), "social"), angle: strategyContext(pid), fiche: clientFacts(j()) }));
    for (const [k, v] of Object.entries(lus)) { expect(v, k).not.toMatch(/690/); expect(v, k).not.toMatch(/syna\.|nameWhy|"base":/); }
    if (process.env.PARCOURS) for (const [k, v] of Object.entries(lus)) console.log(`CE QUE LIT ${k}\n${v}`);
    expect(lus.fiche).toContain("Prix : 720 €");
    // Tant que son image ment sur le prix, elle n'est pas « validée » ; et SINA sait quoi corriger, mot pour mot.
    expect(post().status).toBe("review");
    const [image] = JSON.parse(post().media), lu = JSON.stringify(c.f.appels[0].messages.at(-1));
    expect(lu).toContain(image);
    expect(lu).toContain("Alcôve terracotta, 720 €");

    const { imagesDemandeesDeps } = await import("@/lib/syna-agent/cerveau/images-demandees"), envoyees: any[] = [];
    imagesDemandeesDeps.creer = (async (_ctx: unknown, x: any) => { envoyees.push(x); return (await import("./parcours-client")).photoUnie("#8C4A2F", 1080, 1350); }) as never;
    try {
      await dire("Oui, corrige-la", [
        [geste("outils_chercher", { mots: "corriger un prix écrit dans une image" })],
        [dit("Je ne touche qu'au prix."), geste("images_corriger", { images: [image], textes: [{ avant: "Alcôve terracotta, 690 €", apres: "Alcôve terracotta, 720 €" }] })],
      ]);
      expect((await laCarte()).preview).toMatch(new RegExp(`${uneImage} devient « Alcôve terracotta, 720 € ». Rien d'autre ne change`));
      const d = await confirmer([[dit("La voici, à 720 €. C'est bon pour toi ?")]]);
      expect(d.faites.filter((x) => x.erreur)).toEqual([]);
      // Une seule image envoyée, la sienne, avec la seule chose qui change.
      expect(envoyees.map((x) => [x.images.length, x.aspect, /« Alcôve terracotta, 690 € » devient « Alcôve terracotta, 720 € »/.test(x.demande)])).toEqual([[1, "4:5", true]]);
    } finally { delete imagesDemandeesDeps.creer; }
    const [neuve] = JSON.parse(post().media);
    expect(neuve).not.toBe(image);
    expect(post().blocs).toContain("720 €");
    const { chercherPartout } = await import("@/lib/syna-agent/partout"), reste = await fr(() => chercherPartout(pid, { quoi: "prix", produit: produit.id, ancien: 690, nouveau: 720 }));
    expect([reste.endroits, reste.aRefaire]).toEqual([[], []]);
    await dire("Parfait, c'est bon", [[geste("outils_chercher", { mots: "valider ses publications" })], [geste("publications_gerer", { action: "valider", ids: [post().id] })], [dit("Validée. Ton calendrier porte la bonne image.")]]);
    expect(post().status).toBe("approved");
    const { readCalendar } = await import("@/lib/syna-agent/calendar");
    expect(readCalendar(pid)!.entries.find((x) => x.ref === post().id)!.assetIds).toEqual([neuve]);
    // Tout est corrigé, mot pour mot : son tableau de bord ne lui demande pas de tout relire en plus.
    expect((await import("@/lib/syna-agent/impact")).checks(pid)).toEqual([]);
    // Le fichier qu'il télécharge depuis la conversation est celui du jour : le nouveau prix, plus l'ancien.
    const fichier = await sonFichier();
    expect(fichier).not.toMatch(/^REFUSÉ/);
    expect(fichier).toMatch(/\b720(?:[.,]00)?\b|\b72000\b/);
    expect(fichier).not.toMatch(/\b690(?:[.,]00)?\s?€|\b69000\b/);
    await tousSesOnglets("son prix changé");
  }, 300_000);

  it("plus tard, il en redemande : un autre angle, un nouveau plan, d'autres publications ; ce qui était validé reste là", async () => {
    const pid = projetDuFil(cid)!, avant = etapes(), siennes = () => all<any>("SELECT id,title,status,media FROM posts WHERE project_id=? ORDER BY rowid", pid), anciennes = siennes();
    const { activeStrategy } = await import("@/lib/marketing-strategy"), { readCalendar } = await import("@/lib/syna-agent/calendar"), cases = () => readCalendar(pid)!.entries.map((x) => x.ref);
    const rangees = cases(), versionLivree = j().delivery!.versionId;
    // Son angle est validé : ses mots le rouvrent, et le nouveau devient le fil conducteur.
    const angle = await dire("Finalement je veux parler à ceux qui ont mal au dos", [
      [geste("cahier_ouvrir", { etape: "angles" })],
      [geste("etape_rouvrir", { partie: "angle", mots: "je veux parler à ceux qui ont mal au dos" }), geste("angles_choose", { angleId: "strategie-3" })],
      [dit("C'est changé : « Le corps au repos ». Tes trois publications parlent encore du refuge ; je te refais un plan pour eux ?")],
    ]);
    expect(resultats(angle.f)).toMatch(/Angle choisi : « Le corps au repos/);
    expect(JSON.stringify(activeStrategy(pid))).toMatch(/corps au repos/i);
    expect(etapes()).toBe(avant);
    const plan = await fauxPlanDePublications("Alcôve terracotta", "720 €", { autres: [
      { title: "Le dos se pose enfin", caption: "Après une journée debout, le dos réclame sa place. Alcôve terracotta le soutient du bas jusqu'aux épaules, à 720 €, et la soirée commence autrement." },
      { title: "Bien s'asseoir, ça s'apprend", caption: "Les pieds à plat, les reins contre le fond, les bras posés : trois gestes, et la nuque se relâche déjà." },
      { title: "Pourquoi l'assise est profonde", caption: "On a essayé dix hauteurs avant de garder celle-ci, parce que c'est elle qui laisse les jambes respirer." },
    ] });
    try {
      const p0 = await dire("Oui, refais-moi un plan", [
        [geste("cahier_ouvrir", { etape: "communication" })],
        [geste("etape_rouvrir", { partie: "publications", mots: "refais-moi un plan" }), dit("Trois nouvelles, pour des dos fatigués."), geste("posts_plan", { redo: "Trois nouvelles publications pour ceux qui ont mal au dos" })],
      ]);
      if (process.env.PARCOURS) console.log(resultats(p0.f).slice(0, 2500));
      const p = await confirmer([[dit("Ton nouveau plan est là. On fait les images ?")]]);
      expect(p.faites.filter((x) => x.erreur)).toEqual([]);
      await dire("Oui, fais-les", [[dit("Je les crée."), geste("posts_create", { networks: ["instagram"] })]]);
      const c = await confirmer([[dit("Elles arrivent.")], [dit("Tes trois nouvelles publications sont là.")]]);
      expect(c.faites.filter((x) => x.erreur)).toEqual([]);
    } finally { plan.remettre(); }
    // Les trois d'avant n'ont pas bougé, ni leurs jours ; les nouvelles attendent son avis.
    expect(siennes().slice(0, anciennes.length)).toEqual(anciennes);
    expect(siennes().slice(anciennes.length).map((x) => x.status)).toEqual(["review", "review", "review"]);
    expect(cases()).toEqual(rangees);
    if (process.env.PARCOURS) console.log("APRÈS", etapes());
    await dire("Parfaites, je valide", [[geste("posts_validate")], [dit("C'est validé. Je les range à la suite des autres ?")]]);
    expect(siennes().map((x) => x.status)).toEqual(Array(anciennes.length + 3).fill("approved"));
    expect(etapes()).toBe(avant);
    // Son site livré est resté le même : rien n'est reparti de zéro.
    expect(j().delivery!.versionId).toBe(versionLivree);
    await tousSesOnglets("un mois plus tard");
  }, 300_000);

  it("il veut un tout autre site, alors que le sien est livré : il dit ce qui ne va plus, tout se redessine, et l'ancien reste en service jusqu'à son oui", async () => {
    const pid = projetDuFil(cid)!, S = await import("@/lib/syna-agent/custom-theme/theme"), { siteDessine } = await import("@/lib/syna-agent/dessin/etat"), { currentTheme } = await import("@/lib/projects");
    const avant = etapes(), livree = j().delivery!.versionId, enService = () => currentTheme(pid)!.version.id, service = enService(), ancien = S.loadCustomTheme(pid)!;
    const site = await fauxSiteDessine(PLAN_FAUTEUIL, { pages: PAGES_FAUTEUIL, mot: "Un autre soir." });
    try {
      const d = await dire("Je n'aime plus mon site, il est trop sage. Refais-le entièrement, plus sombre.", [
        [geste("cahier_ouvrir", { etape: "site" })],
        [geste("etape_rouvrir", { partie: "site", mots: "Refais-le entièrement, plus sombre" }), geste("fiche_noter", { notes: [{ sujet: "Site à changer", value: "Il est trop sage, plus sombre", portee: "site" }] })],
        [dit("Trop sage : je repars de l'accueil, plus sombre."), geste("site_dessiner", { temps: "accueil", consigne: "Plus sombre, moins sage." })],
      ]);
      void d;
      const c1 = await confirmer([[dit("Je redessine ton accueil.")], [dit("Voilà ton nouvel accueil. Il te plaît ?")]]);
      expect(c1.faites.filter((x) => x.erreur)).toEqual([]);
      // Des dessins, rien que des dessins : son site d'aujourd'hui n'a pas bougé.
      expect(S.loadCustomTheme(pid)!.rev).toBe(ancien.rev);
      expect(siteDessine(pid)!.site ?? null).toBeNull();
      expect(etapes()).toBe(avant);
      await dire("Oui, continue", [[dit("Je dessine les autres pages."), geste("site_dessiner", { temps: "pages" })]]);
      const c2 = await confirmer([[dit("C'est parti.")], [dit("Tes pages sont là.")]]);
      expect(c2.faites.filter((x) => x.erreur)).toEqual([]);
      await dire("Parfait, construis-le", [[dit("Je construis ton nouveau site."), geste("site_dessiner", { temps: "site" })]]);
      const c3 = await confirmer([[dit("Vingt minutes.")], [dit("Ton nouveau site est là.")]]);
      expect(c3.faites.filter((x) => x.erreur)).toEqual([]);
      // Le nouveau attend son avis ; l'ancien reste en service, et c'est lui qui se télécharge.
      expect(etapes()).toBe(avant.replace("6:done", "6:review"));
      expect(S.loadCustomTheme(pid)!.chosen).toBeFalsy();
      expect([enService(), j().delivery!.versionId]).toEqual([service, livree]);
      expect(await sonFichier()).toMatch(/Ta place à toi, même en appartement/);
    } finally { site.remettre(); }
    const v = await dire("Il est beaucoup mieux, je le valide", [[geste("custom_choose", { sansLesManques: true })], [dit("Ton nouveau site est validé.")]]);
    expect(resultats(v.f)).toMatch(/Ton site est validé, prêt à partir dans ta boutique/);
    expect(etapes()).toBe(avant);
    // Il prend la place de l'ancien partout : la livraison, la version en service, le fichier à télécharger.
    expect(j().delivery!.versionId).not.toBe(livree);
    expect(enService()).toBe(j().delivery!.versionId);
    const fichier = await sonFichier();
    expect(fichier).not.toMatch(/^REFUSÉ|Ta place à toi, même en appartement/);
    expect((await vue()).parcours.delivery).toMatchObject({ versionId: enService() });
    await tousSesOnglets("son site entièrement refait");
  }, 300_000);

  it("il change le nom de sa marque, alors que tout est livré : ses textes, son logo, sa planche, son site et son fichier suivent", async () => {
    const pid = projetDuFil(cid)!, { loadProject } = await import("@/lib/projects"), avant = etapes(), marque = () => loadProject(pid).brand!, ancienLogo = marque().logo.assetId!, P = await import("@/lib/syna-agent/partout");
    // Son nom est validé : ses mots rouvrent sa marque, et la carte lui montre le changement. Rien ne change avant son clic.
    await dire("Finalement, ma marque va s'appeler Olivette.", [
      [geste("cahier_ouvrir", { etape: "marque" }), geste("outils_chercher", { mots: "brand_save" })],
      [geste("etape_rouvrir", { partie: "marque", mots: "ma marque va s'appeler Olivette" }), geste("brand_save", { name: "Olivette" })],
    ]);
    expect((await laCarte()).preview).toMatch(/nom — Alcôve devient Olivette/);
    expect(marque().name).toBe("Alcôve");
    // Dans la foulée : ce qui cite encore l'ancien nom, partout, sur une seule carte.
    const oui = await confirmer([
      [geste("partout_chercher")],
      () => { const x = P.aCorriger(pid)[0]; return [dit("Olivette, c'est noté. Je corrige tous les textes qui disent encore Alcôve."), geste("studio_apply", { edits: [{ kind: "partout", fait: x.fait, endroits: x.endroits.map((e) => e.cle) }] })]; },
    ]);
    expect(marque().name).toBe("Olivette");
    expect(resultats(oui.f, true)).toMatch(/Son logo est dessiné avec « Alcôve », et sa planche aussi[\s\S]*logo_ameliorer/);
    const textes = await confirmer([[dit("C'est changé partout. Ton logo porte encore Alcôve : je le redessine avec Olivette, en gardant son idée ?")]]);
    expect(textes.faites.filter((x) => x.erreur)).toEqual([]);
    // Plus un texte ne dit l'ancien nom. Il reste des images où il est gravé : SINA les connaît une par une, avec la phrase à y changer.
    expect(P.aCorriger(pid).flatMap((x) => x.endroits)).toEqual([]);
    expect(P.aCorriger(pid).flatMap((x) => x.aRefaire.map((i) => i.nom)).length).toBeGreaterThan(0);
    // Son logo : la même idée, le nouveau nom ; puis sa planche, puis tout ce qui le porte.
    await dire("Oui, vas-y", [[dit("Je garde l'idée et j'écris Olivette."), geste("logo_ameliorer", { demande: "le même avec Olivette" })]]);
    expect((await laCarte()).preview).toMatch(/refaire ton logo avec le nom « Olivette », en gardant son idée/i);
    const l = await confirmer([[dit("Je le redessine.")], [dit("Voilà ton logo Olivette. Je le pose ?")]]);
    expect(l.faites.filter((x) => x.erreur)).toEqual([]);
    await dire("Oui, pose-le", [[dit("Je le pose."), geste("logo_autre", { esquisse: Math.max(...j().graphistes!.esquisses.map((x: any) => x.numero)) })]]);
    const p = await confirmer([[dit("C'est parti.")], [dit("Il est posé, je refais ta planche avec lui.")], [dit("Ta planche dit Olivette."), geste("brand_finish")]]);
    expect(p.faites.filter((x) => x.erreur)).toEqual([]);
    expect(resultats(p.f, true)).toMatch(/Le logo de « Olivette » est fini et relu/);
    const fin = await confirmer([[dit("Quelques minutes.")], [dit("Ta marque Olivette est finie. Elle te va ?")]]);
    expect(fin.faites.filter((x) => x.erreur)).toEqual([]);
    await dire("Elle me va, je valide", [[geste("brand_kit_validate")], [dit("C'est gardé.")]]);
    expect(etapes()).toBe(avant);
    expect(marque().logo.assetId).not.toBe(ancienLogo);
    const S = await import("@/lib/syna-agent/custom-theme/theme"), R = await import("@/lib/syna-agent/custom-theme/render"), page = R.renderCustomTheme(loadProject(pid), S.loadCustomTheme(pid)!), fichier = await sonFichier();
    for (const [ou, x] of [["son site", page], ["son fichier", fichier]] as const) { expect(x, ou).toContain("Olivette"); expect((x.match(/[^<>"\n]{0,60}Alcôve[^<>"\n]{0,60}/g) ?? []).filter((y) => !/\(référence\)/.test(y)).slice(0, 6), ou).toEqual([]); }
    await tousSesOnglets("son nouveau nom");
  }, 300_000);

  it("une carte restée ouverte pendant qu'il change son prix dans l'onglet : rien n'est écrasé, et SINA sait qu'il avait dit oui", async () => {
    const pid = projetDuFil(cid)!, { updateProduct } = await import("@/lib/products/catalog"), produit = listProducts(pid)[0];
    await dire("Passe mon fauteuil à 750 €", [[dit("Je change ta fiche."), geste("studio_apply", { edits: [{ kind: "price", productId: produit.id, price: 750 }] })]]);
    await fr(() => updateProduct(pid, produit.id, { price: 71_000 }));
    const c = await confirmer([[dit("Ton prix vient de passer à 710 € dans ton onglet. Je le mets quand même à 750 € ?")]]), lu = resultats(c.f, true);
    expect(lu).toMatch(/Il a cliqué « Confirmer » sur la carte qui disait : [\s\S]*750\s€[\s\S]*Pas fait : Cette information a changé depuis ta demande/);
    expect(lu).not.toMatch(/Il a cliqué « Refuser »|« undefined »/);
    expect(listProducts(pid)[0].data.price).toBe(71_000);
  }, 120_000);
  void one;
});
