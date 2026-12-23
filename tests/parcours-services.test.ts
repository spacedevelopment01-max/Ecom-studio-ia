/**
 * LE PARCOURS ENTIER D'UNE ENTREPRISE DE SERVICES (22 décembre 2026, le propriétaire : « que ce soit pour un métier de service ou produit
 * commerce »). Un plombier inventé : il fait connaissance, reçoit sa marque, se passe d'angle, donne ses prestations, voit son site se créer,
 * le met en ligne dans le Studio, reçoit sa première demande, y répond, fait un devis et change un prix. Le vrai code, le vrai atelier de
 * tâches ; seules les réponses des intelligences artificielles sont jouées.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { dit, fournisseur, geste, type Script } from "./sina-cerveau-fournisseur";
import { fausseIA, fauxSiteDessine, fr, projetDuFil, travailler } from "./parcours-client";
import { PAGES_PLOMBIER, PLAN_PLOMBIER } from "./site-dessine-marques";
import { ongletsEnPanne, ouvrirSaSession } from "./onglets-repondent";

process.env.STUDIO_SYNA_AGENT = "1";
/** Son navigateur : sa session ouverte, pour que chaque onglet se lise comme chez lui. */
const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "ecs_session" && jeton.token ? { value: jeton.token } : undefined), set: () => undefined, delete: () => undefined }), headers: async () => new Headers({ host: "studio.test" }) }));
/** Les dessins de son site et ses photos : le dessinateur et le photographe, joués. */
vi.mock("@/lib/ai/media-providers", async (vrai) => {
  const image = async (w: number, h: number, i: number) => { const sharp = (await import("sharp")).default, l = 96, k = Math.round((l * h) / w), b = Buffer.alloc(l * k * 3); for (let n = 0; n < b.length; n++) b[n] = (n * (31 + i) + ((n * n) % (241 - (i % 90)))) % 255; return sharp(b, { raw: { width: l, height: k, channels: 3 } }).resize(w, h).png().toBuffer(); };
  let n = 0;
  return { ...(await vrai<object>()), aiSitePageMockup: async () => image(256, 384, ++n), aiSitePhoto: async (_c: unknown, x: { aspect: string }) => image(x.aspect === "2:3" ? 512 : 768, x.aspect === "3:2" ? 512 : 768, ++n) };
});

describe("le parcours entier d'une entreprise de services", async () => {
  const { all, one } = await import("@/lib/db");
  const { account } = await import("./conversation209-fixtures");
  const { openThread } = await import("@/lib/syna-agent/thread");
  const { decidePending, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { withAccessScope } = await import("@/lib/access-scope");
  const { loadProject } = await import("@/lib/projects");
  const J = await import("@/lib/syna-agent/journey");
  let user: any, cid = "", ia: Awaited<ReturnType<typeof fausseIA>>, n = 0;
  const j = () => J.journeyOf(cid), pid = () => projetDuFil(cid)!;
  const vue = () => fr(() => threadView(user, cid)) as Promise<any>, laCarte = async () => { const v = await vue(); return v.pending ?? v.run?.pending; };
  const lus = (f: ReturnType<typeof fournisseur>) => f.appels.slice(1).map((a) => (a.messages.at(-1) as any).content.map((b: any) => (b.type === "tool_result" ? `\n   ← ${(typeof b.content === "string" ? b.content : JSON.stringify(b.content)).slice(0, 900)}` : b.type === "text" ? `\n   · ${b.text.slice(0, 1600)}` : "")).join("")).join("");
  const etapes = () => Object.entries(j().steps).map(([k, v]) => `${k}:${(v as any).status}`).join(" ");
  async function suite(f: ReturnType<typeof fournisseur>, runId: string, script: Script, quoi: string) {
    const faites = await travailler(f.penser), fin = getRun(runId)!;
    if (process.env.PARCOURS) console.log(`\n▶ ${quoi}\n   ${faites.map((x) => `${x.type}:${x.etat}${x.erreur ? ` (${x.erreur})` : ""}`).join(" | ")}\n   → ${fin.status} ${fin.error ?? ""} | ${etapes()}${lus(f)}`);
    expect(fin.error, quoi).toBeNull();
    expect(faites.filter((x) => x.erreur), quoi).toEqual([]);
    expect(f.appels.length, `« ${quoi} » : tous les pas de SINA ont servi`).toBe(script.length);
    return { f, faites };
  }
  const dire = async (texte: string, script: Script) => { const f = fournisseur(script), r = await fr(() => submitMessage(user, cid, { requestId: `services-${++n}`, text: texte })); return suite(f, r.id, script, texte); };
  const confirmer = async (script: Script) => { const p = await laCarte(), v = await vue(); expect(p, "une carte attend").toBeTruthy(); const f = fournisseur(script); await fr(() => decidePending(user, cid, { pendingId: p.id, approve: true })); return { ...(await suite(f, v.run.id, script, `Confirmer « ${p.tool} »`)), carte: p }; };

  /** Il ouvre tous ses onglets, l'un après l'autre : chacun répond, à cette étape de sa création. */
  const tousSesOnglets = async (quand: string) => { jeton.token ||= ouvrirSaSession(user.id); try { expect(await fr(() => ongletsEnPanne(pid(), "services")), quand).toEqual([]); } finally { jeton.token = ""; } };
  beforeAll(async () => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); ia = await fausseIA("Alcôve", { phrase: "un plombier qui répare les fuites et refait les salles de bain à domicile", court: "la plomberie", produits: ["Réparation de fuites", "rénovation de salles de bain"], appel: "devis", images: ["robinet en laiton", "carrelage clair", "caisse à outils ouverte", "tuyau de cuivre", "serviette pliée", "lumière du matin"] }); user = await account(true); cid = ((await fr(() => openThread(user, null))) as any).conversationId; });
  afterAll(() => { ia.remettre(); vi.unstubAllEnvs(); });

  it("il fait connaissance, choisit sa marque, et se passe d'angle", async () => {
    await dire("Bonjour, je suis plombier, je répare les fuites et je refais les salles de bain à domicile autour de Lyon. Je n'ai ni nom ni site.", [
      [geste("fiche_repondre", { answers: [{ field: "business", value: "services" }, { field: "offer", value: "Réparation de fuites et rénovation de salles de bain, à domicile" }, { field: "existing", status: "none", value: "ni nom ni site" }] })],
      [dit("Des fuites et des salles de bain, autour de Lyon. Qui t'appelle le plus souvent ?")],
    ]);
    expect(loadProject(pid()).business).toBe("services");
    await dire("Surtout des propriétaires de maison. Une fuite, c'est 90 € le déplacement et la première heure ; une salle de bain, sur devis.", [
      [geste("fiche_repondre", { answers: [{ field: "audience", value: "Des propriétaires de maison" }, { field: "price", value: "Fuite : 90 € ; salle de bain : sur devis" }, { field: "setup", value: "2 prestations" }, { field: "market", value: "autour de Lyon" }] })],
      [dit("Je récapitule : tu répares les fuites et tu refais les salles de bain, autour de Lyon, pour des propriétaires. On crée ta marque ?")],
    ]);
    await dire("Oui", [[geste("resume_confirmer")], [dit("Je cherche ton nom et tes logos."), geste("identity_propose")]]);
    await confirmer([[dit("C'est parti.")], [dit("Voici tes noms.")]]);
    await dire("Alcôve", [[geste("identity_nom", { nom: "Alcôve" })], [dit("Je dessine tes logos.")], [dit("Tes esquisses sont là.")]]);
    await dire("La 2 et la 7", [[geste("logo_choisir", { esquisses: [2, 7] })], [dit("Je les finis.")], [dit("Tes logos sont finis.")], [dit("Tes planches sont là.")]]);
    if (process.env.PARCOURS) console.log("PLANCHES", JSON.stringify(j().identities!.list.map((x) => [x.key, (x.board as any)?.planche, (x.board as any)?.images && Object.keys((x.board as any).images)]), null, 1).slice(0, 4000));
    await dire("La A", [[geste("identity_choose", { key: "A" })], [dit("Elle est à toi. Je termine ta marque.")], [dit("Ta marque est finie.")]]);
    await dire("Je valide ma marque", [[geste("brand_kit_validate")], [dit("Validée. Je t'explique à quoi sert un angle ?")]]);
    await dire("Non, pas d'angle marketing", [[geste("angles_passer", { mots: "Non, pas d'angle marketing" })], [dit("Entendu : ta marque et tes prestations suffisent.")]]);
    expect(j().steps[4]).toMatchObject({ status: "skipped" });
    await tousSesOnglets("sa marque choisie");
  }, 300_000);

  it("ses prestations et ses coordonnées, dites en une phrase, remplissent son activité", async () => {
    await dire("On fait mon activité. Recherche et réparation de fuite, 90 €, une heure. Rénovation de salle de bain, sur devis. Marc Delaunay, 14 rue des Tanneurs, 69007 Lyon, 04 65 71 00 12, bonjour@alcove.example, du lundi au vendredi de 8 h à 18 h. Médiateur : Médiation Conso, 10 rue des Essais, 75000 Paris, mediation.example.", [
      [geste("activity_plan")],
      [
        geste("services_profile", { services: [{ name: "Recherche et réparation de fuite", description: "On trouve la fuite, on la répare le jour même.", price: "90 €", duration: "1 heure" }, { name: "Rénovation de salle de bain", description: "Du premier plan à la dernière finition.", price: "sur devis" }], area: "Lyon et ses environs", phone: "04 65 71 00 12", email: "bonjour@alcove.example", address: "14 rue des Tanneurs, 69007 Lyon", hours: "Du lundi au vendredi, de 8 h à 18 h", contactModes: ["quote", "call"] }),
        geste("activity_company", { fields: { legalName: "Marc Delaunay", address: "14 rue des Tanneurs, 69007 Lyon", email: "bonjour@alcove.example", phone: "04 65 71 00 12", mediateur: "Médiation Conso, 10 rue des Essais, 75000 Paris, mediation.example" } }),
      ],
      [geste("activity_plan")],
      [dit("Tes deux prestations, tes horaires et tes coordonnées sont là. Je valide ?")],
    ]);
    expect((await vue()).journey.activity.gaps).toEqual([]);
    await dire("Oui, valide", [[geste("activity_validate")], [dit("C'est validé. Pour ton site : qu'est-ce qu'on doit ressentir en arrivant ? As-tu des avis, des photos de chantiers, une assurance décennale ?")]]);
    expect(j().steps[5]).toMatchObject({ status: "done" });
    await tousSesOnglets("son activité remplie");
  }, 300_000);

  it("son site : l'accueil dessiné, puis toutes ses pages, puis le vrai site ; ses informations légales données, et validé", async () => {
    const site = await fauxSiteDessine(PLAN_PLOMBIER, { pages: PAGES_PLOMBIER, mot: "Un prix dit avant." });
    try {
      await dire("Qu'on soit rassuré tout de suite. Assurance décennale MAAF, contrat 0000. Pas encore d'avis ni de photos de chantier.", [
        [geste("fiche_noter", { notes: [{ sujet: "envie du site", value: "Qu'on soit rassuré tout de suite", portee: "site" }, { sujet: "preuves", value: "Assurance décennale MAAF, contrat 0000 ; pas encore d'avis ni de photos de chantier", portee: "site" }] })],
        [dit("Rassuré tout de suite : ce sera le fil de ton site. Je dessine ton accueil."), geste("site_dessiner", { temps: "accueil", consigne: "Qu'on soit rassuré tout de suite." })],
      ]);
      await confirmer([[dit("Je dessine ton accueil.")], [dit("Ton accueil est dessiné. Il te va ?")]]);
      await dire("Oui, parfait", [[dit("Je dessine toutes tes autres pages."), geste("site_dessiner", { temps: "pages" })]]);
      await confirmer([[dit("C'est parti.")], [dit("Tes pages sont là. Elles te vont ?")]]);
      const { siteDessine } = await import("@/lib/syna-agent/dessin/etat");
      expect(siteDessine(pid())!.pages!.liste.map((x) => x.cle)).toEqual(["prestations", "devis", "about", "contact", "aide"]);
      await dire("Oui, construis-le", [[dit("Je construis ton vrai site."), geste("site_dessiner", { temps: "site" })]]);
      await confirmer([[dit("Je crée ton site.")], [dit("Ton site est là.")]]);
      if (process.env.PARCOURS) console.log(site.cles().join(" "), "\n", JSON.stringify(j().site?.report, null, 1).slice(0, 4000));
    } finally { site.remettre(); }
    expect(j().steps[6]).toMatchObject({ status: "review" });
    // La demande de devis est une pièce qui fonctionne, posée après l'ouverture dessinée de sa page.
    const S = await import("@/lib/syna-agent/custom-theme/theme"), t = S.loadCustomTheme(pid())!, devis = t.pages.find((x) => x.key === "devis")!;
    expect(t.methode).toBe("dessin");
    expect(devis.sections.map((x) => x.id)).toEqual(["dz-partie", "tn-devis"]);
    const I = await import("@/lib/syna-agent/custom-theme/install");
    if (process.env.PARCOURS) console.log("RESTE", I.resteMaintenant(pid())!.join("\n"));
    await dire("J'aime beaucoup. SIRET 912 345 678 00012, entreprise individuelle.", [
      [geste("activity_company", { fields: { siret: "912 345 678 00012", forme: "Entreprise individuelle", directeur: "Marc Delaunay" } })],
      [dit("C'est noté.")],
    ]);
    if (process.env.PARCOURS) console.log("RESTE APRÈS", I.resteMaintenant(pid())!.join("\n"));
    // Son geste suivant est la mise en ligne : l'outil arrive avec la validation, sans rouvrir le fil.
    await dire("Retire ce qui manque, et je valide", [[geste("custom_choose", { sansLesManques: true })], [dit("Ton site est validé. On le met en ligne ?")]]);
    expect(j().delivery).toBeTruthy();
    // Son accord vaut pour la suite : rien de ce qu'il a accepté de retirer ne lui est redemandé.
    expect(I.resteMaintenant(pid())).toEqual([]);
    const { checks } = await import("@/lib/syna-agent/impact");
    expect(checks(pid()).map((x) => x.zone)).not.toContain("site");
    await tousSesOnglets("son site validé");
  }, 300_000);
  const page = async (chemin = "/") => { const { studioAddress } = await import("@/lib/sites/store"), { serveSite } = await import("@/lib/sites/serve"), host = studioAddress(pid())!.hostname; return withAccessScope({ kind: "http" }, async () => (await (await serveSite(new Request(`https://${host}${chemin}`, { headers: { host } }), host, chemin)).text()).replace(/&nbsp;|[\u00a0\u202f]/g, " ")); };

  it("en ligne : ce que seul le Studio peut donner est dit comme tel ; une fois là, tout le monde voit son site", async () => {
    await dire("Mets mon site en ligne", [[geste("site_enligne", { action: "voir" })], [dit("Tout est prêt de ton côté. On publie ?")]]);
    await dire("Oui, publie", [[dit("Je le mets en ligne."), geste("site_enligne", { action: "publier" })]]);
    const refus = await confirmer([[dit("Ton site attend une information que le Studio doit ajouter. Rien à faire pour toi.")]]);
    if (process.env.PARCOURS) console.log(lus(refus.f));
    const { mettreLeSiteEnLigne } = await import("@/lib/sites/a-jour"), { livePublication } = await import("@/lib/sites/store");
    expect(livePublication(pid())).toBeFalsy();
    expect(await fr(() => mettreLeSiteEnLigne(pid(), user.id))).toEqual([expect.stringMatching(/hébergeur manquent dans vos mentions légales\. C'est au Studio de les ajouter, vous n'avez rien à faire/)]);
    const { enregistrerEntreprise } = await import("@/lib/legal-studio");
    enregistrerEntreprise({ host: "Hébergeur d'essai, 1 rue des Essais, 75000 Paris, 01 00 00 00 00" });
    await dire("Alors, mon site ?", [[dit("C'est réglé, je publie."), geste("site_enligne", { action: "publier" })]]);
    await confirmer([[dit("Ton site est en ligne.")]]);
    const html = await page();
    if (process.env.PARCOURS) console.log(html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 3000));
    expect(html).toContain("04 65 71 00 12");
    const lien = (texte: string) => new RegExp(`href="(/[^"]+)"[^>]*>(?:<[^>]+>)*${texte}`).exec(html)?.[1];
    expect(await page(lien("Mentions légales")!)).toMatch(/Hébergeur : Hébergeur d(?:'|&#39;)essai, 1 rue des Essais/);
    // Ses champs disent ce qu'ils demandent, quels que soient les mots de l'étiquette ; un téléphone suffit, aucun e-mail obligatoire n'est ajouté.
    const formulaire = /<form[\s\S]*?<\/form>/.exec(await page(lien("Demander un devis")!))![0];
    for (const c of ["prestation", "ville", "name", "phone"]) expect(formulaire, c).toContain(`name="contact[${c}]"`);
    expect(formulaire).not.toMatch(/type="email"/);
    await tousSesOnglets("son site en ligne");
  }, 300_000);

  it("sa première demande arrive : SINA la lit, prépare la réponse et le devis ; il envoie lui-même", async () => {
    const { studioAddress } = await import("@/lib/sites/store"), { serveSite } = await import("@/lib/sites/serve"), { siteRequests } = await import("@/lib/sites/requests"), host = studioAddress(pid())!.hostname;
    const r = await withAccessScope({ kind: "http" }, async () => serveSite(new Request(`https://${host}/contact`, { method: "POST", headers: { host, origin: `https://${host}`, referer: `https://${host}/pages/devis`, "content-type": "application/json", accept: "application/json", "x-forwarded-for": "198.51.100.7" }, body: JSON.stringify({ form_type: "contact", "contact[name]": "Camille Fictive", "contact[phone]": "06 00 00 00 00", "contact[prestation]": "Recherche et réparation de fuite", "contact[ville]": "Bron", "contact[body]": "Bonjour, une fuite sous l'évier depuis ce matin, vous pouvez passer ?" }) }), host, "/contact"));
    expect(r.status).toBe(200);
    const [demande] = siteRequests(pid());
    expect(demande.fields, JSON.stringify(demande.fields)).toMatchObject({ name: "Camille Fictive" });
    const vues = await dire("Quoi de neuf ?", [
      [geste("demandes_lire")],
      () => [dit("Camille a une fuite à Bron depuis ce matin. Ta réponse est prête."), geste("message_preparer", { pour: "demande", id: demande.id, objet: "Votre fuite", texte: "Bonjour Camille, je peux passer aujourd'hui. Le déplacement et la première heure sont à 90 €. Je vous appelle dans l'heure. Marc" })],
      [dit("Tu l'envoies d'un geste. Je te prépare aussi le devis ?")],
    ]);
    if (process.env.PARCOURS) console.log(lus(vues.f));
    expect(lus(vues.f)).toMatch(/"qui":"Camille Fictive".*"ou":"Bron".*"prestation":"Recherche et réparation de fuite"/);
    const { messagesPrets } = await import("@/lib/suivi/messages");
    expect(messagesPrets(pid())).toMatchObject([{ pour: "demande", nom: "Camille Fictive", telephone: "06 00 00 00 00", envoyeLe: null }]);
    await dire("Oui", [
      [geste("outils_chercher", { mots: "devis" })],
      () => [geste("gestion_preparer", { type: "devis", demande: demande.id, lignes: [{ article: "Recherche et réparation de fuite" }] })],
      [dit("Ton devis est prêt, en brouillon. Tu factures la TVA ? Et tu te fais payer quand ?")],
    ]);
    const { lecture } = await import("@/lib/gestion/store"), devis = () => lecture(pid()).documents[0];
    expect(devis().valeur).toMatchObject({ demande: demande.id, livraison: "Bron", client: { nom: "Camille Fictive" } });
    // Ce qu'il a donné pour ses mentions légales sert aussi à ses devis : jamais redemandé.
    expect(devis().valeur.entreprise).toMatchObject({ nom: "Marc Delaunay", siret: "91234567800012", forme: "Entreprise individuelle" });
    const suiteDuDevis = await dire("Pas de TVA, et on me paie à la fin du travail. Camille habite 3 rue des Essais, 69500 Bron.", [
      [geste("gestion_fiche", { factureTva: false, conditions: "Paiement à la fin du travail" })],
      () => [geste("gestion_preparer", { id: devis().id, client: { nom: "Camille Fictive", telephone: "06 00 00 00 00", adresse: "3 rue des Essais, 69500 Bron" }, lignes: [{ article: "Recherche et réparation de fuite" }] })],
      [dit("Ton devis est complet, à 90 €, sans TVA. Tu l'émets dans Gestion.")],
    ]);
    if (process.env.PARCOURS) console.log(lus(suiteDuDevis.f));
    const { suivi } = await import("@/lib/gestion/modele");
    expect(suivi(devis().valeur, devis().valeur.date).total).toBe(9000);
    expect(devis().valeur.lignes.every((l) => l.tva === 0)).toBe(true);
    await tousSesOnglets("sa première demande");
  }, 300_000);

  it("son prix change : sa prestation, son site et tout ce qui le cite ; ses visiteurs le voient dès qu'il republie", async () => {
    const services = loadProject(pid()).services.services as any[], fuite = services.find((x) => /fuite/.test(x.name)), prestation = fuite.key ?? fuite.id ?? fuite.name, fait = { quoi: "prix" as const, prestation, ancien: 90, nouveau: 110 };
    const { chercherPartout } = await import("@/lib/syna-agent/partout"), trouve = await fr(() => chercherPartout(pid(), fait));
    // La phrase de son accueil dit le montant sans nommer la prestation : montrée à SINA, qui la lit avant de la choisir.
    expect(trouve.endroits.map((x) => [x.module, x.sur])).toEqual([["site", false]]);
    const r = await dire("Le déplacement passe à 110 €", [
      [geste("partout_chercher", { prestation, prix: 110 })],
      () => [dit("Je change ta prestation et la phrase de ton accueil qui cite 90 €."), geste("studio_apply", { edits: [{ kind: "service", serviceId: prestation, price: "110 €" }, { kind: "partout", fait, endroits: trouve.endroits.map((x) => x.cle) }] })],
    ]);
    expect(JSON.stringify(r.f.appels.at(-1)!.messages.at(-1))).toMatch(/1 devis déjà fait garde l'ancien prix/);
    expect((await laCarte()).items).toMatchObject([{ label: "Recherche et réparation de fuite", detail: "Prix · 90 € → 110 €" }, { module: "site", detail: expect.stringMatching(/sont à 90\s€\. → [^→]*sont à 110\s€\./) }]);
    const c = await confirmer([[dit("C'est changé. Tes visiteurs voient encore 90 € : je mets ton site à jour ?")]]);
    if (process.env.PARCOURS) console.log(lus(c.f));
    // Ce qui est en ligne ne change jamais tout seul : SINA le sait, et le propose.
    const { siteDepasse } = await import("@/lib/syna-agent/cerveau/etat");
    expect(await page()).toContain("90 €");
    expect(await fr(() => siteDepasse(pid()))).toMatch(/ne montre pas encore ses derniers changements/);
    await dire("Oui", [[geste("site_enligne", { action: "publier" })]]);
    await confirmer([[dit("Ton site est à jour : 110 €.")]]);
    const html = await page();
    expect(html).toContain("110 €");
    expect(html).not.toContain("90 €");
    expect(await fr(() => siteDepasse(pid()))).toBe("");
    // Tous ceux qui écrivent pour lui lisent le nouveau prix, ses mots, et rien d'interne.
    const { brainContext } = await import("@/lib/ai/context"), { clientFacts } = await import("@/lib/syna-agent/brand-routes"), { journeyOf } = await import("@/lib/syna-agent/journey");
    const lu = await fr(() => ({ ...Object.fromEntries((["blog", "social", "advertising", "seo", "video"] as const).map((x) => [x, brainContext(loadProject(pid()), x)])), fiche: clientFacts(journeyOf(cid)) }) as Record<string, string>);
    if (process.env.PARCOURS) for (const [k, v] of Object.entries(lu)) console.log(`CE QUE LIT ${k}\n${v}`);
    for (const [k, v] of Object.entries(lu)) { expect(v, k).not.toMatch(/90 €|syna\.|"base":/); if (k !== "fiche") expect(v, k).toContain("110 €"); }
    await tousSesOnglets("son prix changé");
  }, 300_000);

  it("« que dois-je faire aujourd'hui ? » : elle part de ce qui est vrai", async () => {
    const r = await dire("Que dois-je faire aujourd'hui ?", [[geste("demandes_lire"), geste("gestion_lire")], [dit("Réponds à Camille, puis émets son devis.")]]);
    expect(lus(r.f)).toMatch(/1 demande à traiter[\s\S]*préparée, pas encore envoyée[\s\S]*brouillon, pas encore émis/);
  }, 120_000);

  it("il refait tout son site : ses visiteurs gardent l'ancien jusqu'à « Ce site me va », cliqué dans son onglet ; SINA le sait aussitôt", async () => {
    const S = await import("@/lib/syna-agent/custom-theme/theme"), { mettreLeSiteEnLigne, siteEnLigneAJour } = await import("@/lib/sites/a-jour"), { siteDepasse } = await import("@/lib/syna-agent/cerveau/etat");
    const avant = etapes(), enLigne = await page(), livree = j().delivery!.versionId;
    const site = await fauxSiteDessine(PLAN_PLOMBIER, { pages: PAGES_PLOMBIER, mot: "Un autre départ." });
    try {
      await dire("Mon site ne me plaît plus, il est trop froid. Refais-le entièrement.", [
        [geste("cahier_ouvrir", { etape: "site" })],
        [geste("etape_rouvrir", { partie: "site", mots: "Refais-le entièrement" }), geste("fiche_noter", { notes: [{ sujet: "Site à changer", value: "Il est trop froid", portee: "site" }] })],
        [dit("Trop froid : je repars de l'accueil."), geste("site_dessiner", { temps: "accueil", consigne: "Plus chaleureux." })],
      ]);
      await confirmer([[dit("Je redessine ton accueil.")], [dit("Voilà ton nouvel accueil. Il te plaît ?")]]);
      await dire("Oui, continue", [[dit("Je dessine les autres pages."), geste("site_dessiner", { temps: "pages" })]]);
      await confirmer([[dit("C'est parti.")], [dit("Tes pages sont là.")]]);
      await dire("Parfait, construis-le", [[dit("Je construis ton nouveau site."), geste("site_dessiner", { temps: "site" })]]);
      await confirmer([[dit("Vingt minutes.")], [dit("Ton nouveau site est là. Il te va ?")]]);
    } finally { site.remettre(); }
    expect(etapes()).toBe(avant.replace("6:done", "6:review"));
    // Un autre onglet lui propose de « mettre à jour » son site : le nouveau ne part jamais à sa place, et SINA sait qu'il attend son avis.
    expect(siteEnLigneAJour(pid())).toMatchObject({ enLigne: true, aValider: true });
    expect(await fr(() => siteDepasse(pid()))).toMatch(/nouveau site attend sa validation ; ses visiteurs voient toujours l'ancien/);
    expect(await fr(() => mettreLeSiteEnLigne(pid(), user.id))).toEqual([expect.stringMatching(/attend ton avis : tes visiteurs voient toujours l'ancien/)]);
    expect(await page()).toBe(enLigne);
    const { POST } = await import("@/app/api/projects/[id]/custom-theme/edit/route");
    const ceSiteMeVa = async () => {
      jeton.token = ouvrirSaSession(user.id);
      try { return (await fr(() => POST(new Request(`https://studio.test/api/projects/${pid()}/custom-theme/edit`, { method: "POST", headers: { "content-type": "application/json", origin: "https://studio.test" }, body: JSON.stringify({ action: "preparer", rev: S.loadCustomTheme(pid())!.rev }) }), { params: Promise.resolve({ id: pid() }) } as never))).json(); } finally { jeton.token = ""; }
    };
    // Une question de ce nouveau site n'a pas sa réponse : la liste lui est rendue, et rien n'est validé à sa place.
    expect(await ceSiteMeVa()).toMatchObject({ ok: false, bloquants: [expect.stringMatching(/Demande de devis : à compléter : gratuit ou payant, délai de réponse/)] });
    expect(S.loadCustomTheme(pid())!.chosen).toBe(false);
    expect(etapes()).toBe(avant.replace("6:done", "6:review"));
    const devis = S.loadCustomTheme(pid())!.pages.find((x) => x.key === "devis")!.sections.find((x) => x.id === "tn-devis")!.uid;
    await dire("Le devis est gratuit, et je réponds sous deux jours.", [
      [geste("custom_edit", { uid: devis, edits: [{ find: "Le devis : [À compléter : gratuit ou payant, délai de réponse]", replace: "Le devis est gratuit. Vous le recevez sous deux jours." }] })],
      [dit("C'est écrit sous ton formulaire. Ton nouveau site te va ?")],
    ]);
    // Son clic vaut son oui : son parcours, sa constellation et SINA le savent, sans qu'elle le redemande.
    const pret = await ceSiteMeVa();
    expect(pret, JSON.stringify(pret)).toMatchObject({ ok: true });
    expect(etapes()).toBe(avant);
    expect(S.loadCustomTheme(pid())!.chosen).toBe(true);
    expect(j().delivery!.versionId).not.toBe(livree);
    expect(siteEnLigneAJour(pid())).toMatchObject({ enLigne: true, aJour: false, aValider: false });
    // SINA l'apprend sans qu'il le dise : son état du moment lui parle de le mettre en ligne, plus de le valider.
    expect(await fr(() => siteDepasse(pid()))).toMatch(/ne montre pas encore ses derniers changements[\s\S]*site_enligne/);
    await dire("C'est bon ?", [[geste("outils_chercher", { mots: "site_enligne" })], [dit("Ton nouveau site est validé. Je le mets en ligne ?"), geste("site_enligne", { action: "publier" })]]);
    await confirmer([[dit("Tes visiteurs voient ton nouveau site.")]]);
    expect(await page()).not.toBe(enLigne);
    expect(siteEnLigneAJour(pid())).toMatchObject({ enLigne: true, aJour: true, aValider: false });
    await tousSesOnglets("son site entièrement refait");
  }, 300_000);
  void all; void one;
});
