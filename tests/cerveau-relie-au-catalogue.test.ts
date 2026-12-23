/**
 * TOUS CEUX QUI ÉCRIVENT LISENT LA MÊME VÉRITÉ (22 décembre 2026). Le catalogue et la fiche étaient pleins, et le rédacteur lisait « Produit :
 * inconnu, prix : inconnu » ; l'angle gardait l'ancien prix ; une identité entière partait en données brutes. Aucun appel à l'IA.
 */
import { describe, expect, it, vi } from "vitest";

const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jeton.token ? { value: jeton.token } : undefined) }) }));

describe("le cerveau du projet, relié à son catalogue et à sa fiche", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject, remember, saveServices } = await import("@/lib/projects");
  const { archiveProduct, createProduct, updateProduct } = await import("@/lib/products/catalog");
  const { addNotes } = await import("@/lib/syna-agent/fiche");
  const { enregistrerLesFaits } = await import("@/lib/syna-agent/faits-a-montrer");
  const { saveCompany } = await import("@/lib/syna-agent/activity");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { brainContext } = await import("@/lib/ai/context");
  const { adInsight } = await import("@/lib/ads-v2/insight");
  const { verifiedFacts } = await import("@/lib/seo-v2/facts");
  const { lintClaims } = await import("@/lib/ai/tasks");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  type Portee = Parameters<typeof brainContext>[1];

  async function boutique() {
    const user = await account(), pid = project(user, "products") as string, cid = threadFor(user, pid);
    const lit = (scope: Portee) => fr(() => brainContext(loadProject(pid), scope));
    return { user, pid, cid, lit };
  }

  it("ses produits en vente, leurs versions et leurs prix du jour ; un produit retiré n'existe plus", async () => {
    const s = await boutique();
    const bougie = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active", description_html: "<p>Cire de colza, mèche de coton.</p>", options: [{ name: "Format", values: ["Petit", "Grand"] }], variants: [{ options: ["Petit"], price: 2400 }, { options: ["Grand"], price: 3900 }] } as never);
    const cedre = createProduct(s.pid, { title: "Diffuseur Cèdre", price: 1890, status: "active" });
    for (const scope of ["blog", "social", "advertising", "seo", "video"] as const) {
      const lu = await s.lit(scope);
      expect(lu, scope).toContain("« Bougie Figue » — 24 € — Format : Petit, Grand ; Grand 39 € — Cire de colza, mèche de coton.");
      expect(lu, scope).toContain("« Diffuseur Cèdre » — 18,90 €");
      expect(lu, scope).not.toMatch(/Prix : inconnu|Produit : inconnu/);
    }
    updateProduct(s.pid, bougie.id, { price: 2900 });
    archiveProduct(s.pid, cedre.id);
    const apres = await s.lit("blog");
    expect(apres).toContain("« Bougie Figue » — 29 €");
    expect(apres).not.toMatch(/24 €|Diffuseur Cèdre/);
    // Un seul produit : les publicités et le référencement parlent de lui, avec son prix.
    expect((await fr(() => adInsight(loadProject(s.pid)))).offerName).toBe("Bougie Figue");
    expect(await fr(() => verifiedFacts(loadProject(s.pid)))).toMatchObject({ offerName: "Bougie Figue", price: "29 €" });
  });

  it("ce qu'il a confirmé et ce qu'il refuse arrivent à qui ça concerne ; ses chiffres de gestion, à personne", async () => {
    const s = await boutique();
    createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" });
    saveCompany(s.pid, { shipping: "Colissimo, 4,90 €, offerte dès 60 €", returns: "30 jours, à ma charge" });
    enregistrerLesFaits(s.cid, [{ sujet: "matieres", produit: "Bougie Figue", valeur: "cire de colza et coton", etat: "donne" }, { sujet: "origine", valeur: "Drôme", etat: "ne_montre_pas" }]);
    addNotes(s.cid, [
      { sujet: "fabrication", value: "Tout est coulé à la main dans mon atelier", genre: "fait", portee: "tout" }, { sujet: "marge", value: "Je gagne 9 € par bougie", genre: "fait", portee: "tout" },
      { sujet: "mains", value: "Pas mon visage sur les photos", genre: "refuse", portee: "images" }, { sujet: "mots", value: "Jamais le mot cocooning", genre: "refuse", portee: "publications" },
    ]);
    const [blog, social, image, pub] = [await s.lit("blog"), await s.lit("social"), await s.lit("image"), await s.lit("advertising")];
    expect(blog).toContain("Fait CONFIRMÉ par le client — Matières (Bougie Figue) : cire de colza et coton");
    expect(blog).toContain("Dit par le client — fabrication : Tout est coulé à la main dans mon atelier");
    expect(blog).toContain("Livraison (donnée par le client) : Colissimo, 4,90 €, offerte dès 60 €");
    expect(blog).toContain("Retours (donnés par le client) : 30 jours, à notre charge"); // « à ma charge », lu par l'acheteur, dirait le contraire
    expect(social).toContain("REFUS du client — mots : Jamais le mot cocooning");
    expect(blog).not.toContain("cocooning");
    expect(image).toContain("REFUS du client — mains : Pas mon visage sur les photos");
    for (const [ou, t] of Object.entries({ blog, social, image, pub })) { expect(t, ou).not.toMatch(/9 €|marge/i); expect(t, ou).not.toContain("Drôme"); }
    // Ce qu'il a dit se dit ; ce qu'il n'a pas dit ne passe pas.
    const p = loadProject(s.pid);
    expect(await fr(() => lintClaims({ t: "Coulée à la main, 24 €, livraison offerte dès 60 €." }, p))).toEqual([]);
    expect((await fr(() => lintClaims({ t: "Certifiée bio, à 19 €." }, p))).length).toBeGreaterThan(0);
    expect((await fr(() => adInsight(p))).facts).toContainEqual({ label: "Matières (Bougie Figue)", value: "cire de colza et coton" });
  });

  it("une confidence reste entre lui et SINA : elle la lit, aucun rédacteur, aucun dessinateur, aucun chercheur d'angle ne la voit", async () => {
    const { ficheDuFil, goutsPour, notesDuProjet, notesPourCreation } = await import("@/lib/syna-agent/fiche");
    const { estPrive } = await import("@/lib/syna-agent/prive");
    const { angleFacts } = await import("@/lib/syna-agent/angles");
    const { journeyOf } = await import("@/lib/syna-agent/journey");
    const { clientNotesBrief } = await import("@/lib/syna-agent/custom-theme/site-facts");
    const s = await boutique();
    addNotes(s.cid, [
      { sujet: "rythme", value: "Je dois ralentir, mon dos me lâche", genre: "prive", portee: "tout" }, { sujet: "objectif", value: "trente commandes par mois", genre: "fait", portee: "tout" },
      { sujet: "atelier", value: "Mon atelier est ouvert aux curieux le samedi", genre: "fait", portee: "tout" }, { sujet: "budget", value: "Jamais le mot budget dans mes textes", genre: "refuse", portee: "tout" },
    ]);
    const sina = ficheDuFil(s.cid, s.pid);
    for (const x of ["mon dos me lâche", "trente commandes", "ouvert aux curieux"]) expect(sina).toContain(x);
    const lus = [await s.lit("blog"), await s.lit("advertising"), angleFacts(journeyOf(s.cid), s.pid), clientNotesBrief(s.pid), JSON.stringify(notesPourCreation(s.pid, "publicites")), goutsPour(notesDuProjet(s.pid), ["images"]).join("\n")];
    for (const t of lus) expect(t).not.toMatch(/dos me lâche|trente commandes/);
    expect(lus[0]).toContain("ouvert aux curieux");
    // Un refus se lit toujours, même quand il parle d'argent.
    expect(lus[0]).toContain("Jamais le mot budget");
    // Ce qui se vend n'est pas une confidence.
    for (const [sujet, dit] of [["aide", "Crédit d'impôt de 50 % pour les particuliers"], ["public", "J'aide les personnes au chômage à reprendre confiance"], ["public", "Des bijoux pour les petits budgets"], ["méthode", "Atteindre tes objectifs en douceur"], ["métier", "Avocate en divorce et garde d'enfants"], ["filière", "Mes fournisseurs sont tous à moins de 50 km"], ["règlement", "Paiement par la banque en ligne"], ["yoga", "Les bénéfices du souffle"]]) expect(estPrive(sujet, dit), dit).toBe(false);
    for (const [sujet, dit] of [["marge", "9 € par bougie"], ["ventes", "Mon chiffre d'affaires est de 2 000 €"], ["achat", "Mon prix d'achat est de 4 €"], ["matière", "Mon fournisseur est la maison Durand"], ["vie", "Je suis au RSA depuis un an"], ["but", "Mon objectif c'est 30 ventes par mois"], ["accès", "Le mot de passe du wifi"]]) expect(estPrive(sujet, dit), dit).toBe(true);
  });

  it("ses décisions se lisent avec des mots ; ni données internes, ni nom d'avant", async () => {
    const s = await boutique();
    remember(s.pid, { kind: "decision", key: "syna.identite", value: JSON.stringify({ base: "A", identite: { name: "Lune" } }), source: "user" } as never);
    remember(s.pid, { kind: "decision", key: "syna.nom", value: "Ancien Nom", source: "user" } as never);
    remember(s.pid, { kind: "decision", key: "syna.depart", value: "Étape 0 validée par le client. Création complète.", source: "user" } as never);
    remember(s.pid, { kind: "decision", key: "syna.langues", value: "Site voulu en français ET en anglais (étape 0).", source: "user" } as never);
    const lu = await s.lit("blog");
    expect(lu).toContain("Décision — langues du site : Site voulu en français ET en anglais");
    expect(lu).not.toMatch(/syna\.|"base"|Ancien Nom|Étape 0 validée/);
  });

  it("dans les écrans de création, ses vrais produits et eux seuls ; une publication garde celui dont elle parle", async () => {
    const { subjectOptions, resolveSubject, sujetDesArticles, MAIN_PRODUCT } = await import("@/lib/creative-subject");
    const { plannedPages } = await import("@/lib/seo-v2/pages");
    const { photoSetPlan } = await import("@/lib/engine/images");
    const { promptVars } = await import("@/lib/prompt-vars");
    const { priceLabel } = await import("@/lib/video-v2/promo");
    const { ceQuIlVend } = await import("@/lib/faits-du-projet");
    const s = await boutique(), lire = () => loadProject(s.pid);
    // Rien au catalogue : une seule entrée, pour ne jamais bloquer.
    expect(subjectOptions(lire())).toHaveLength(1);
    const figue = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" });
    expect(await fr(() => [ceQuIlVend(lire()), priceLabel(lire()), photoSetPlan(lire())[0].headline, photoSetPlan(lire())[0].subline])).toEqual(["Bougie Figue", "24 €", "Bougie Figue", "24 €"]);
    const cedre = createProduct(s.pid, { title: "Diffuseur Cèdre", price: 1890, status: "active" }), p = lire();
    expect(subjectOptions(p).map((x) => x.name)).toEqual(["Bougie Figue", "Diffuseur Cèdre"]);
    expect(resolveSubject(p, null)?.name).toBe("Bougie Figue");
    expect(plannedPages(p).filter((x) => x.kind === "product").map((x) => x.title)).toEqual(["Bougie Figue", "Diffuseur Cèdre"]);
    expect(sujetDesArticles(p, [{ key: cedre.id }])).toEqual({ kind: "product", key: cedre.id });
    expect(sujetDesArticles(p, [{ key: figue.id }, { key: cedre.id }])).toBeNull();
    expect(sujetDesArticles(p, [{ key: "parti" }])).toBeNull();
    // Une création d'avant, enregistrée sur « le produit principal », se rouvre toujours.
    expect(resolveSubject(p, { kind: "product", key: MAIN_PRODUCT })?.key).toBe(MAIN_PRODUCT);
    // Plusieurs produits : aucun prix n'est choisi à sa place, et ses demandes prêtes les nomment.
    expect(await fr(() => priceLabel(lire()))).toBeNull();
    expect(await fr(() => promptVars(lire()))).toMatchObject({ produit: "Bougie Figue, Diffuseur Cèdre", faits: expect.stringContaining("« Diffuseur Cèdre » — 18,90 €") });
  });

  it("un restaurant : sa carte et ses prix ; ses prestations gardent leur place", async () => {
    const user = await account(), pid = project(user, "services") as string, C = await import("@/lib/contenus/carte");
    const p = loadProject(pid);
    saveServices(pid, { ...p.services, services: [{ key: "menu", name: "Menu du midi", description: "", price: "19 €", duration: "", source: "client" }] } as never, p.servicesVersion);
    const plat = C.createItem(pid, { categoryId: C.addCategory(pid, "Plats").id, name: "Risotto d'épeautre", price: 18, allergens: "gluten, lait" });
    C.createItem(pid, { categoryId: plat.categoryId, name: "Plat à l'essai", price: 22 });
    C.setItemStatus(pid, plat.id, "published");
    const lu = await fr(() => brainContext(loadProject(pid), "social"));
    expect(lu).toContain("Sa carte, avec ses prix : Risotto d'épeautre (18 €)");
    expect(lu).toContain("Menu du midi");
    expect(lu).not.toContain("Plat à l'essai");
    expect(lu).not.toMatch(/Ce qu'il vend \(son catalogue/);
  });
});
