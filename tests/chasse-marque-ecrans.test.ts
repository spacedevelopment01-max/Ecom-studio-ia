/**
 * Chasse aux réglages qui se défont (24 décembre 2026), les écrans de la marque, des angles, du produit, des fichiers, des demandes prêtes et des
 * imprimés : le client règle, l'écran se relit, et son réglage est toujours là. Aucun réseau, aucune IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afficher, cliquer, ecrire, geste, oublierLAppareil, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement as h } from "react";

vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/marque", useSearchParams: () => new URLSearchParams(window.location.search), useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
vi.mock("next/link", () => ({ default: ({ href, children, prefetch: _p, ...p }: Record<string, unknown>) => h("a", { href, ...p } as never, children as never) }));
vi.mock("@/components/studio/catalog-panel", () => ({ CatalogPanel: () => null }));
vi.mock("@/components/studio/content-panel", () => ({ ContentPanel: () => null }));
vi.mock("@/components/studio/cost-confirm", () => ({ useCostConfirm: () => ({ confirm: async () => true, dialog: null }) }));
/** Un projet neuf par essai : une lecture gardée une seconde et demie ne passe pas à l'essai suivant. */
let numero = 0;
const projet = { id: "p1", data: null as unknown, relire: async () => {} };
vi.mock("@/components/studio/project-context", () => ({ useProject: () => ({ id: projet.id, data: projet.data, reload: projet.relire, error: null }), useOptionalProject: () => null }));

type Demande = { url: string; methode: string; corps: Record<string, any> };
/** Le Studio tel que l'écran le voit : ce qu'il a reçu, et ses réponses après `lent` ms. */
const recu: Demande[] = [];
let repondre: (d: Demande) => unknown = () => ({}), lent = 0;
beforeEach(() => {
  projet.id = `p${++numero}`; recu.length = 0; lent = 0; repondre = () => ({}); projet.data = null; projet.relire = async () => {}; oublierLAppareil();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const d = { url: String(url), methode: init?.method ?? "GET", corps: typeof init?.body === "string" ? JSON.parse(init.body) : {} };
    recu.push(d);
    if (lent) await new Promise((r) => setTimeout(r, lent));
    const r = await repondre(d);
    return r instanceof Response ? r : Response.json(r ?? {});
  }));
});
afterEach(async () => { await toutFermer(); vi.unstubAllGlobals(); });
const refus = (error: string, status = 409) => Response.json({ error }, { status });
const envois = (url: RegExp) => recu.filter((d) => d.methode !== "GET" && url.test(d.url));

describe("les imprimés", () => {
  const PRIX = [{ nom: "Tarte", prix: "24 €" }, { nom: "Flan", prix: "18 €" }];
  /** Un atelier qui garde ce qu'il reçoit, comme le vrai : les lignes incomplètes ne reviennent jamais. */
  async function atelier() {
    const garde: Record<string, any> = { modele: "tarif", mots: { titre: "Nos prix" }, lignes: null, photo: { id: "f1", url: "/f1", centre: { x: 0.5, y: 0.5 } } };
    const vue = () => ({ id: "affiche", nom: "Affiche", dit: "", modele: garde.modele, taille: "A4", tailles: [{ id: "A4", nom: "A4" }], soucis: [], photo: garde.photo, lignes: garde.modele === "tarif" ? garde.lignes ?? PRIX : null,
      modeles: [{ id: "tarif", nom: "Liste", photo: true }, { id: "grand", nom: "Grand titre", photo: true }], champs: [{ cle: "titre", nom: "Le titre", valeur: garde.mots.titre, max: 80 }] });
    repondre = (d) => {
      if (d.methode === "GET") return { marque: true, business: "products", code: { pret: false, pourquoi: "", raison: "x", passages: { total: 0, parSupport: [] } }, supports: [vue()] };
      const { corps: c } = d;
      if (c.garder) { if (c.modele) garde.modele = c.modele; if (c.mots) garde.mots = { ...garde.mots, ...c.mots }; if (c.lignes !== undefined) garde.lignes = c.lignes?.filter((l: any) => l.nom && l.prix) ?? null; if (c.centre) garde.photo = { ...garde.photo, centre: c.centre }; }
      return { vue: vue(), pages: [] };
    };
    const { default: TabImprimes } = await import("@/components/studio/tab-imprimes"), e = await afficher(h(TabImprimes));
    await pause(20);
    await cliquer(e.un('[data-imprime="affiche"]'));
    await pause(20);
    return { e, garde };
  }

  it("« Ajouter une ligne » : la ligne reste à l'écran le temps qu'il écrive son nom et son prix", async () => {
    const { e, garde } = await atelier(), lignes = () => e.tous("[data-imprime-prix] li").length;
    expect(lignes()).toBe(2);
    await cliquer(e.bouton("Ajouter une ligne"));
    await pause(600);
    expect(lignes()).toBe(3);
    const [nom, prix] = e.tous("[data-imprime-prix] input").slice(-2);
    await ecrire(nom, "Éclair");
    await pause(600);
    expect(lignes()).toBe(3);
    expect(e.texte()).toContain("Une ligne sans nom ou sans prix ne s'imprime pas.");
    await ecrire(prix, "4 €");
    await pause(600);
    expect(garde.lignes).toEqual([...PRIX, { nom: "Éclair", prix: "4 €" }]);
    expect(e.texte()).not.toContain("ne s'imprime pas");
    // « Reprendre mes prix » rend bien ceux de sa fiche.
    await cliquer(e.bouton("Reprendre mes prix"));
    await pause(20);
    expect(lignes()).toBe(2);
  });

  it("un mot écrit juste avant de quitter l'atelier, ou de changer de mise en page, est gardé", async () => {
    const { e, garde } = await atelier();
    await ecrire(e.un('[data-champ="titre"]'), "Noël approche");
    await cliquer(e.bouton("Tous mes imprimés"));
    await pause(20);
    expect(garde.mots.titre).toBe("Noël approche");
    expect(e.tous("[data-imprime-ouvert]")).toHaveLength(0);
    await cliquer(e.un('[data-imprime="affiche"]'));
    await pause(20);
    await ecrire(e.un('[data-champ="titre"]'), "Ouvert dimanche");
    await cliquer(e.tous("[data-choix-modele]").find((x) => /Grand titre/.test(x.textContent)) ?? e.bouton(/Grand titre/));
    await pause(30);
    expect(garde).toMatchObject({ modele: "grand", mots: { titre: "Ouvert dimanche" } });
  });

  it("le point de cadrage reste où il l'a mis, même si une réponse plus ancienne arrive juste après", async () => {
    const { e, garde } = await atelier(), curseur = () => e.un('[role="slider"]').getAttribute("aria-valuetext"), viser = async (x: number, y: number) => { await geste(e.un('[role="slider"]'), "onPointerDown", { clientX: x, clientY: y, pointerId: 1 }); await geste(e.un('[role="slider"]'), "onPointerUp", { clientX: x, clientY: y, pointerId: 1 }); };
    lent = 120;
    await viser(80, 20);
    await pause(480);
    await viser(30, 70);
    for (let i = 0; i < 40; i++) { expect(curseur()).toBe("30 %, 70 %"); await pause(20); }
    expect(garde.photo.centre).toEqual({ x: 0.3, y: 0.7 });
  });
});

const FICHIER = (id: string, o: Record<string, unknown> = {}) => ({ id, name: `Photo ${id}`, fileName: `${id}.jpg`, kind: "image", role: "original", mime: "image/jpeg", size: 1000, width: 800, height: 600, duration: null, folderId: null, origin: "upload", status: "ready", starred: false, version: 1, versionOf: null, sourceAssetId: null, createdAt: 1, url: `/f/${id}`, thumbUrl: null, downloadUrl: `/f/${id}?d`, meta: {}, ...o });
const DOSSIERS = [{ id: "d1", name: "Photos", parentId: null, system: false, key: null, count: 0, total: 0 }];

describe("un lien vers un imprimé", () => {
  it("suivi alors que ce support est déjà ouvert, il change ce qu'il demande au lieu de ne rien faire", async () => {
    const vue = (taille: string) => ({ id: "affiche", nom: "Affiche", dit: "", modele: "grand", taille, tailles: [{ id: "A4", nom: "A4" }, { id: "A3", nom: "A3" }], soucis: [], photo: null, lignes: null, modeles: [{ id: "grand", nom: "Grand titre", photo: true }], champs: [] });
    repondre = (d) => (d.methode === "GET" ? { marque: true, business: "products", code: { pret: false, pourquoi: "", raison: "x", passages: { total: 0, parSupport: [] } }, supports: [vue("A4")] } : { vue: vue(d.corps.taille ?? "A4"), pages: [] });
    const { default: TabImprimes } = await import("@/components/studio/tab-imprimes"), e = await afficher(h(TabImprimes)), taille = () => e.un('[data-taille][aria-checked="true"]').getAttribute("data-taille");
    await pause(10);
    await cliquer(e.un('[data-imprime="affiche"]'));
    await pause(10);
    expect(taille()).toBe("A4");
    const ici = window.location as unknown as { search: string };
    ici.search = "?support=affiche&taille=A3";
    try { await e.redessiner(h(TabImprimes)); await pause(20); expect(taille()).toBe("A3"); } finally { ici.search = ""; }
  });
});

describe("la fiche d'un fichier", () => {
  const info = (d: Demande, o: Record<string, unknown> = {}) => ({ asset: FICHIER(/files\/(\w+)/.exec(d.url)![1], o), versions: [], derived: [], source: null });
  async function fiche() { return (await import("@/components/studio/asset-viewer")).AssetViewer; }

  it("ouverte après une autre, elle montre tout de suite le bon fichier, et c'est lui qu'elle change", async () => {
    const Fiche = await fiche(), props = { onClose: () => {}, dossiers: DOSSIERS as never };
    repondre = (d) => (d.methode === "GET" && /files/.test(d.url) ? info(d) : { connections: [] });
    const e = await afficher(h(Fiche, { asset: FICHIER("a") as never, ...props }));
    await pause(10);
    lent = 300;
    await e.redessiner(h(Fiche, { asset: FICHIER("b") as never, ...props }));
    expect(e.un('[role="dialog"]').getAttribute("aria-label")).toBe("Photo b");
    lent = 0;
    await cliquer(e.bouton("Écarter"));
    await pause(10);
    expect(envois(/files/).map((d) => [d.url, d.corps])).toEqual([["/api/files/b", { status: "rejected" }]]);
    expect(e.texte()).toContain("le Studio ne s'en sert plus");
  });

  it("à la corbeille : il s'y remet, et le ranger l'en sort", async () => {
    const Fiche = await fiche();
    let aLaCorbeille = true;
    repondre = (d) => { if (d.corps.restore) aLaCorbeille = false; return /files/.test(d.url) ? info(d, aLaCorbeille ? { corbeille: true } : {}) : { connections: [] }; };
    const e = await afficher(h(Fiche, { asset: FICHIER("a", { corbeille: true }) as never, onClose: () => {}, dossiers: DOSSIERS as never }));
    await pause(10);
    expect(e.aLeBouton("Supprimer")).toBe(false);
    await cliquer(e.bouton("Ranger"));
    await cliquer(e.bouton("Photos"));
    await pause(10);
    expect(envois(/files/)[0].corps).toEqual({ folderId: "d1", restore: true });
    aLaCorbeille = true;
    await e.redessiner(h(Fiche, { asset: FICHIER("c", { corbeille: true }) as never, onClose: () => {}, dossiers: DOSSIERS as never }));
    await pause(10);
    await cliquer(e.bouton("Remettre"));
    await pause(10);
    expect(envois(/files\/c/)[0].corps).toEqual({ restore: true });
    expect(e.aLeBouton("Supprimer")).toBe(true);
  });

  it("le retrait du fond va jusqu'au bout, une autre fiche ouverte entre-temps : raté ou réussi, il est dit, et son résultat ne prend pas la place de l'autre", async () => {
    const Fiche = await fiche(), relu = vi.fn();
    let fin: Record<string, unknown> = { status: "failed", error: "Le fond n'est pas uni." };
    repondre = (d) => (/jobs/.test(d.url) ? { job: fin } : /gratuit/.test(d.url) ? { jobId: "j1" } : /files/.test(d.url) ? info(d) : { connections: [] });
    const e = await afficher(h(Fiche, { asset: FICHIER("a") as never, onClose: () => {}, onChanged: relu }));
    await pause(10);
    await cliquer(e.bouton("Retirer le fond"));
    await e.redessiner(h(Fiche, { asset: null, onClose: () => {}, onChanged: relu }));
    await pause(1700);
    expect(e.texte()).toContain("Le fond n'est pas uni.");
    fin = { status: "done", error: null, result: { assetId: "z" } };
    await e.redessiner(h(Fiche, { asset: FICHIER("a") as never, onClose: () => {}, onChanged: relu }));
    await pause(10);
    await cliquer(e.bouton("Retirer le fond"));
    await e.redessiner(h(Fiche, { asset: FICHIER("b") as never, onClose: () => {}, onChanged: relu }));
    await pause(1700);
    expect(e.texte()).toContain("Le fond est retiré.");
    expect(e.un('[role="dialog"]').getAttribute("aria-label")).toBe("Photo b");
    expect(relu).toHaveBeenCalledTimes(1);
  });
});

describe("la fiche et Canva", () => {
  it("l'envoi fini, le lien « Ouvrir dans Canva » arrive tout seul, même s'il a duré plus de quelques secondes", async () => {
    const { AssetViewer } = await import("@/components/studio/asset-viewer");
    let pret = false;
    repondre = (d) => (/connections/.test(d.url) ? { connections: [{ provider: "canva", status: "active" }] } : { asset: FICHIER("a", pret ? { meta: { canva: { editUrl: "https://canva.test/x" } } } : {}), versions: [], derived: [], source: null });
    const e = await afficher(h(AssetViewer, { asset: FICHIER("a") as never, onClose: () => {} }));
    await pause(10);
    await cliquer(e.bouton("Envoyer vers Canva"));
    await pause(300);
    expect(e.texte()).not.toContain("Ouvrir dans Canva");
    pret = true;
    window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: "/api/projects/p/tache-finie" }));
    await pause(300);
    expect(e.texte()).toContain("Ouvrir dans Canva");
  });
});

describe("Fichiers", () => {
  async function ecran(assets: unknown[] = [FICHIER("a"), FICHIER("b")]) {
    projet.data = { active: [], business: "products" };
    const etat = { assets };
    repondre = (d) => (d.methode === "GET" ? { folders: DOSSIERS, assets: etat.assets, rootCount: 2 } : {});
    const { default: TabFichiers } = await import("@/components/studio/tab-fichiers"), e = await afficher(h(TabFichiers));
    await pause(300);
    return { e, etat };
  }
  it("« En liste » se retrouve à la visite suivante", async () => {
    const { e } = await ecran();
    expect(e.tous("[data-grille-fichiers]")).toHaveLength(1);
    await cliquer(e.bouton("En liste"));
    await e.fermer();
    const { e: apres } = await ecran();
    expect(apres.tous("[data-liste-fichiers]")).toHaveLength(1);
  });

  it("un fichier parti quitte la sélection : « Supprimer » ne le cherche plus", async () => {
    const { e, etat } = await ecran();
    for (const x of e.tous("[data-fichier] input")) await geste(x, "onChange", { target: { checked: true } });
    expect(e.texte()).toContain("2 choisis");
    etat.assets = [FICHIER("b")];
    window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: "/api/files/a" }));
    await pause(320);
    expect(e.texte()).toContain("1 choisi");
    await cliquer(e.un("[data-supprimer-choisis]"));
    expect(envois(/files/).map((d) => d.url)).toEqual(["/api/files/b?prevenir=1"]);
  });

  it("des fichiers choisis pendant un import ne disparaissent pas sans un mot", async () => {
    const { e } = await ecran(), choisir = () => geste(e.un('input[type="file"]'), "onChange", { target: { files: [new File(["x"], "un.jpg", { type: "image/jpeg" })], value: "" } });
    lent = 200;
    await choisir();
    await choisir();
    expect(e.texte()).toContain("Un import est déjà en cours.");
    await pause(300);
  });
});

describe("la fiche du produit", () => {
  const donnees = (o: Record<string, unknown> = {}) => ({ business: "products", active: [], ai: { llm: true }, plan: "x", settings: {}, product: { name: "Sac", price: { amount: 12000, status: "confirmed" }, facts: [{ key: "poids", label: "Poids", value: "250 g", status: "confirmed", source: "user" }], variants: [], questions: [], summary: "", claimsToAvoid: [], visual: { colors: [] }, ...o } });
  /** Un projet qui se relit en `relecture` ms, comme le vrai. */
  async function ecran(o: { photos?: unknown[]; variants?: unknown[]; relecture?: number } = {}) {
    projet.data = donnees({ variants: o.variants ?? [] });
    let garde = donnees({ variants: o.variants ?? [] });
    repondre = (d) => {
      if (d.methode === "PATCH") { const { facts, name, price, variants } = d.corps; garde = donnees({ ...garde.product, ...(facts ? { facts } : {}), ...(variants ? { variants } : {}), ...(name === undefined ? {} : { name, price: { amount: price, status: "confirmed" } }) }); return {}; }
      return /role=original/.test(d.url) ? { assets: o.photos ?? [] } : /files/.test(d.url) ? { assets: [] } : /variant-photo/.test(d.url) ? { photos: [] } : { products: [] };
    };
    const { default: TabProduit } = await import("@/components/studio/tab-produit"), e = await afficher(h(TabProduit));
    projet.relire = async () => { await new Promise((r) => setTimeout(r, o.relecture ?? 0)); projet.data = garde; await e.redessiner(h(TabProduit)); };
    await e.redessiner(h(TabProduit));
    await pause(10);
    return e;
  }

  it("après « Enregistrer », la nouvelle valeur ne laisse jamais revenir l'ancienne, et ce qu'il retape reste", async () => {
    const e = await ecran({ relecture: 60 }), valeur = () => e.tous('[aria-label="Valeur"]')[0];
    await ecrire(valeur(), "300 g");
    await cliquer(e.bouton("Enregistrer"));
    for (let i = 0; i < 12; i++) { expect(valeur().value).toBe("300 g"); await pause(10); }
    expect(e.eteint(e.bouton("Enregistrer"))).toBe(true);
    // Il enchaîne pendant que l'écran se relit.
    await ecrire(valeur(), "310 g");
    await cliquer(e.bouton("Enregistrer"));
    await ecrire(valeur(), "320 g");
    await pause(100);
    expect(valeur().value).toBe("320 g");
    expect(e.eteint(e.bouton("Enregistrer"))).toBe(false);
  });

  it("une information écrite sans son nom n'est pas jetée derrière un « Enregistré »", async () => {
    const e = await ecran();
    await cliquer(e.bouton("Ajouter une information"));
    await ecrire(e.tous('[aria-label="Valeur"]')[1], "Cuir pleine fleur");
    await cliquer(e.bouton("Enregistrer"));
    expect(envois(/product$/)).toHaveLength(0);
    expect(e.texte()).toContain("Donnez un nom à l'information « Cuir pleine fleur »");
    expect(e.tous('[aria-label="Valeur"]')[1].value).toBe("Cuir pleine fleur");
  });

  it("les tailles à virgule restent entières, et une ligne à moitié remplie le dit au lieu de disparaître", async () => {
    const e = await ecran({ variants: [{ name: "Taille", values: ["1 L"] }] });
    await ecrire(e.un('textarea[aria-label="Valeurs de la variante 1"]'), "0,5 L, 1 L");
    await cliquer(e.bouton("Ajouter une variante"));
    await ecrire(e.un('textarea[aria-label="Valeurs de la variante 2"]'), "Bleu, Vert");
    await cliquer(e.bouton("Enregistrer les variantes"));
    expect(envois(/product$/)).toHaveLength(0);
    expect(e.texte()).toContain("Donnez un nom à la ligne « Bleu, Vert »");
    await ecrire(e.un('input[aria-label="Nom de la variante 2"]'), "Coloris");
    await cliquer(e.bouton("Enregistrer les variantes"));
    expect(envois(/product$/)[0].corps).toEqual({ variants: [{ name: "Taille", values: ["0,5 L", "1 L"] }, { name: "Coloris", values: ["Bleu", "Vert"] }] });
  });

  it("une photo venue de Fichiers se détoure d'ici, et un détourage remis n'est plus « Non utilisé »", async () => {
    const e = await ecran({ photos: [FICHIER("neuve"), FICHIER("vieille", { meta: { triage: { kind: "packshot" } } }), FICHIER("coupe", { role: "cutout", sourceAssetId: "vieille", status: "ready", meta: { quality: { verdict: "user" } } })] });
    expect(e.texte()).not.toContain("Non utilisé (votre choix)");
    expect(e.texte()).toContain("Validé");
    await cliquer(e.bouton("Détourer"));
    expect(envois(/cutouts/)[0].corps).toEqual({ action: "redo", assetId: "neuve" });
  });
});

describe("les photos du produit", () => {
  it("des photos ajoutées se montrent même si leur détourage n'a pas pu partir", async () => {
    const photos: unknown[] = [];
    projet.data = { business: "products", active: [], ai: { llm: true }, plan: "x", settings: {}, product: { name: "Sac", price: { amount: 1, status: "confirmed" }, facts: [], variants: [], questions: [], summary: "", claimsToAvoid: [], visual: { colors: [] } } };
    repondre = (d) => { if (/cutouts/.test(d.url)) return refus("Trop de travaux en attente.", 429); if (d.methode === "POST") { photos.push(FICHIER("neuve")); return { assets: [] }; } return /role=original/.test(d.url) ? { assets: [...photos] } : /files/.test(d.url) ? { assets: [] } : /variant-photo/.test(d.url) ? { photos: [] } : { products: [] }; };
    const { default: TabProduit } = await import("@/components/studio/tab-produit"), e = await afficher(h(TabProduit));
    await pause(10);
    await geste(e.tous('input[type="file"]')[0], "onChange", { target: { files: [new File(["x"], "sac.jpg", { type: "image/jpeg" })], value: "" } });
    await pause(30);
    expect(e.texte()).toContain("Trop de travaux en attente.");
    expect(e.aLeBouton("Détourer")).toBe(true);
  });
});

describe("les demandes prêtes", () => {
  const D = (id: string) => ({ id, groupe: "mes", titre: `Demande ${id}`, texte: "Une demande assez longue", onglet: "marque", attend: null, mienne: true });
  async function ecran() {
    const favorites = new Set<string>();
    repondre = (d) => { if (d.methode === "PATCH") { const id = decodeURIComponent(d.url.split("/").pop()!); if (d.corps.favorite) favorites.add(id); else favorites.delete(id); return {}; } return { demandes: [D("u:1"), D("u:2")], groupes: [{ id: "mes", nom: "Mes demandes" }], favorites: [...favorites] }; };
    const { default: TabPrompts } = await import("@/components/studio/tab-prompts"), e = await afficher(h(TabPrompts));
    await pause(10);
    return { e, favorites };
  }
  it("le cœur répond tout de suite, et un second appui le retire", async () => {
    const { e, favorites } = await ecran();
    lent = 80;
    const coeur = e.bouton("Garder « Demande u:1 » dans les favorites");
    await cliquer(coeur);
    expect(coeur.getAttribute("aria-pressed")).toBe("true");
    await cliquer(coeur);
    expect(coeur.getAttribute("aria-pressed")).toBe("false");
    await pause(250);
    expect(envois(/prompts/).map((d) => d.corps.favorite)).toEqual([true, false]);
    expect([...favorites]).toEqual([]);
  });
  it("« Garder ma version » éteint dit pourquoi", async () => {
    const { e } = await ecran();
    await cliquer(e.bouton("Écrire « Demande u:1 » à ma façon"));
    const garder = () => e.bouton("Garder ma version");
    expect(garder().getAttribute("title")).toBeNull();
    await ecrire(e.un('[data-ma-version] textarea[rows="5"]'), "Court");
    expect(e.eteint(garder())).toBe(true);
    expect(garder().getAttribute("title")).toContain("en quelques mots");
  });
});

describe("la marque", () => {
  const FEUILLE = (o: Record<string, unknown> = {}) => ({ stage: "existing", name: "Lisière", slogan: "Le cuir qui suit.", promise: null, descriptor: null, logo: "/f/logo", colors: [], fonts: { heading: null, body: null }, tone: [], houseWords: [], bannedWords: [], lines: [], toProve: [], images: { hero: null, object: null, signs: null, posts: [] }, kit: null, issues: [], vieuxLogo: null, esquisses: null, planches: [], enVrai: null, ...o });
  async function ecran(o: Record<string, unknown> = {}, autre: (d: Demande) => unknown = () => undefined) {
    let feuille = FEUILLE(o);
    repondre = (d) => {
      const a = autre(d);
      if (a !== undefined) return a;
      if (/brand$/.test(d.url) && d.methode === "PATCH") { feuille = { ...feuille, ...(d.corps.name === undefined ? {} : { name: d.corps.name }), ...(d.corps.tagline === undefined ? {} : { slogan: d.corps.tagline }) }; return {}; }
      return /sheet/.test(d.url) ? feuille : /impact/.test(d.url) ? { items: [] } : {};
    };
    const { default: TabMarque } = await import("@/components/studio/tab-marque"), e = await afficher(h(TabMarque));
    await pause(10);
    return e;
  }
  const champs = (e: Awaited<ReturnType<typeof ecran>>) => [...e.tous("[data-brand-nom] input"), ...e.tous("[data-brand-nom] textarea")];

  it("la phrase écrite pendant que le nom s'enregistre reste écrite", async () => {
    const e = await ecran();
    await ecrire(champs(e)[0], "Lisière Atelier");
    lent = 40;
    await cliquer(e.bouton("Enregistrer"));
    await ecrire(champs(e)[1], "Le cuir qui reste.");
    await pause(150);
    expect(champs(e).map((x) => x.value)).toEqual(["Lisière Atelier", "Le cuir qui reste."]);
    expect(e.eteint(e.bouton("Enregistrer"))).toBe(false);
    lent = 0;
    await cliquer(e.bouton("Enregistrer"));
    expect(envois(/brand$/).map((d) => d.corps)).toEqual([{ name: "Lisière Atelier" }, { tagline: "Le cuir qui reste." }]);
  });

  it("un nom effacé dit pourquoi « Enregistrer » est éteint", async () => {
    const e = await ecran();
    await ecrire(champs(e)[0], "  ");
    expect(e.eteint(e.bouton("Enregistrer"))).toBe(true);
    expect(e.texte()).toContain("votre marque en garde toujours un");
  });

  it("« Changer une couleur » n'efface pas ce qu'il est en train d'écrire à SINA", async () => {
    const e = await ecran(), zone = () => e.un('[id="marque-demande"]').value.replace(/[^\S\n]/g, " ");
    await cliquer(e.bouton("Changer une couleur"));
    await cliquer(e.bouton("Changer la police"));
    expect(zone()).toBe("Je voudrais une autre police pour mes titres : ");
    await ecrire(e.un('[id="marque-demande"]'), "Je voudrais une autre police pour mes titres : plus ronde.");
    await cliquer(e.bouton("Changer une couleur"));
    expect(zone()).toBe("Je voudrais une autre police pour mes titres : plus ronde.\nJe voudrais changer une couleur de ma marque : ");
    await cliquer(e.bouton("Changer une couleur"));
    expect(zone().split("couleur")).toHaveLength(2);
  });

  it("« Copier » impossible le dit ; « Demander à SINA » refusé répond à côté du bouton", async () => {
    const e = await ecran({ colors: [{ role: "primary", hex: "#A1887F" }], vieuxLogo: { ecrit: "Lisière", nom: "Orée" } }, (d) => (/syna\/open/.test(d.url) ? refus("Il vous faut un forfait.", 402) : undefined));
    await cliquer(e.un('[data-copier="#A1887F"]'));
    expect(e.texte()).toContain("sélectionnez « #A1887F » et copiez-le");
    await cliquer(e.un("[data-brand-vieux-nom] button"));
    expect(e.un("[data-brand-vieux-nom]").textContent).toContain("Il vous faut un forfait.");
  });

  it("« sans angle » est retenu par l'écran des angles, qui ne le repropose plus", async () => {
    const angles = { list: [{ id: "a1", title: "Le geste", audience: "", message: "Un sac", emotion: "", proofsToConfirm: [] }], recommendedId: null, sourceCount: 0, chosen: null };
    repondre = () => ({ angles, sansAngle: true, marquePrete: true });
    const { default: Angles } = await import("@/components/studio/tab-strategie"), e = await afficher(h(Angles));
    await pause(10);
    expect(e.texte()).toContain("Vous avancez sans angle");
    expect(e.aLeBouton("Continuer sans angle")).toBe(false);
    expect(e.aLeBouton("Choisir cet angle")).toBe(true);
  });

  it("« Votre marque a changé » : la case des créations modifiées à la main les ajoute vraiment ; rien de coché le dit", async () => {
    const C = (key: string, userEdited: boolean) => ({ key, kind: "post", label: `Création ${key}`, changes: ["name"], userEdited, updatable: true });
    repondre = (d) => (d.methode === "GET" ? { current: "", items: [C("a", false), C("b", true)] } : { updated: [], skipped: [] });
    const { BrandPropagationCard } = await import("@/components/studio/brand-propagation-card"), e = await afficher(h(BrandPropagationCard));
    await pause(10);
    const cases = () => e.tous("input"), cocher = (i: number, oui: boolean) => geste(cases()[i], "onChange", { target: { checked: oui } }), maj = () => e.un('[data-testid="brand-apply"]');
    await cocher(2, true);
    await cliquer(maj());
    expect(envois(/impact/).at(-1)!.corps).toMatchObject({ keys: ["a", "b"], includeEdited: true });
    // Cochée seule, une création modifiée à la main est une demande : elle n'est plus refusée.
    await cocher(2, false); await cocher(0, false); await cocher(1, true);
    await cliquer(maj());
    expect(envois(/impact/).at(-1)!.corps).toMatchObject({ keys: ["b"], includeEdited: true });
    await cocher(0, false); await cocher(1, false);
    expect(e.eteint(maj())).toBe(true);
    expect(maj().getAttribute("title")).toBe("Cochez au moins une création.");
  });

  it("une planche agrandie se ferme avec Échap, sans fermer ce qui est derrière", async () => {
    const { BrandBoards } = await import("@/components/studio/brand-boards"), planche = { url: "/p", download: "/p?d", w: 10, h: 10, domaine: null, statut: "a_verifier", caseDuDomaine: "à vérifier" };
    const e = await afficher(h(BrandBoards, { ids: { round: 1, issues: [], chosen: null, list: [{ key: "A", name: "Lisière", faces: { heading: null, body: null }, board: { planche } }] } as never, busy: false, onChoose: () => {} }));
    await cliquer(e.bouton("Agrandir la planche Lisière"));
    expect(e.tous("[data-planche-agrandie]")).toHaveLength(1);
    const arreter = vi.fn();
    (document as unknown as { dispatchEvent: (x: unknown) => void }).dispatchEvent({ type: "keydown", key: "Escape", stopPropagation: arreter });
    await pause(5);
    expect(e.tous("[data-planche-agrandie]")).toHaveLength(0);
    expect(arreter).toHaveBeenCalled();
  });
});

describe("les connexions", () => {
  it("les droits Shopify impossibles à copier : c'est dit, au lieu d'un bouton sans effet", async () => {
    repondre = (d) => (/stores/.test(d.url) ? { stores: [], acheteurs: {} } : { providers: [], connections: [], publicUrl: true });
    projet.data = { business: "products" };
    const { default: TabConnexions } = await import("@/components/studio/tab-connexions"), e = await afficher(h(TabConnexions));
    await pause(10);
    await cliquer(e.un('[data-relier="shopify"]'));
    await cliquer(e.bouton("Copier"));
    expect(e.texte()).toContain("sélectionnez les droits et copiez-les");
  });
});

describe("le site, l'export et ce qui part ailleurs", () => {
  const ETAT = { platform: "shopify", label: "Shopify", delivery: "theme", target: "", capabilities: [], limits: [], missing: [], exports: [] };
  const fenetre = async () => { const { ExportModal } = await import("@/components/studio/export-modal"); return afficher(h(ExportModal, { open: true, onClose: () => {}, projectId: projet.id, versionId: null, fingerprint: "", platform: "shopify", business: "products", hasProductTemplates: false } as never)); };

  it("un export refusé ne coche pas « Télécharger », et la liste des produits refusée le dit au lieu d'ouvrir une page de code", async () => {
    let refuse = true;
    repondre = (d) => (/export\/status/.test(d.url) ? ETAT : /export\?/.test(d.url) ? (refuse ? refus("Il manque un prix à « Sac ».", 422) : new Response("zip", { headers: { "Content-Disposition": "attachment; filename*=UTF-8''site.zip", "X-ES-Verdict": "FINAL" } })) : { connections: [] });
    const e = await fenetre(), etape = () => e.tous('[aria-current="step"]').map((x) => x.textContent);
    await pause(10);
    const avant = etape();
    await cliquer(e.bouton("Télécharger mon site pour Shopify"));
    await pause(10);
    expect(e.texte()).toContain("Il manque un prix à « Sac ».");
    expect(etape()).toEqual(avant);
    await cliquer(e.bouton("La liste de vos produits"));
    await pause(10);
    expect(recu.some((d) => /platform=shopify-csv/.test(d.url))).toBe(true);
    refuse = false;
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
    await cliquer(e.bouton("Télécharger mon site pour Shopify"));
    await pause(10);
    expect(etape()).not.toEqual(avant);
  });

  it("une connexion coupée pendant un téléchargement se dit en français", async () => {
    repondre = (d) => { if (/export\?/.test(d.url)) throw new TypeError("Failed to fetch"); return /export\/status/.test(d.url) ? ETAT : { connections: [] }; };
    const e = await fenetre();
    await pause(10);
    await cliquer(e.bouton("Télécharger mon site pour Shopify"));
    await pause(10);
    expect(e.texte()).toContain("La connexion a coupé.");
    expect(e.texte()).not.toContain("Failed to fetch");
  });

  it("une lecture ratée ne laisse pas « Un instant… » ou « Chargement… » pour toujours", async () => {
    repondre = (d) => (/status|ideas/.test(d.url) ? refus("Le Studio redémarre.", 503) : { connections: [] });
    const e = await fenetre();
    await pause(10);
    expect(e.texte()).toContain("Le Studio redémarre.");
    expect(e.texte()).not.toContain("Un instant…");
    const { PromptIdeas } = await import("@/components/studio/subject-picker"), i = await afficher(h(PromptIdeas, { subjectKey: "x", surface: "post_image", onPick: () => {} }));
    await cliquer(i.bouton("Idées de demandes"));
    await pause(10);
    expect(i.un("[data-prompt-ideas]").textContent).toContain("Réessayer");
  });

  it("choisir Shopify marche aussi pour un projet venu d'une plateforme que le Studio ne livre pas", async () => {
    const { PlatformPill } = await import("@/components/studio/platform-picker"), e = await afficher(h(PlatformPill, { projectId: projet.id, platform: "webflow", business: "products" }));
    await cliquer(e.bouton(/Plateforme/));
    await cliquer(e.tous('[role="option"]').find((x) => /^Shopify/.test(x.textContent))!);
    expect(envois(/projects\/p\d+$/)[0].corps).toEqual({ platform: "shopify" });
  });

  it("un nouveau site refusé ne fait pas disparaître la carte de son site actuel", async () => {
    projet.data = { business: "products", brand: {}, settings: {} };
    repondre = (d) => (/theme\/build/.test(d.url) ? refus("Votre budget d'IA du mois est utilisé.", 402) : {});
    const { KeptSiteCard } = await import("@/components/studio/existing-site"), e = await afficher(h(KeptSiteCard, { site: { status: "read", url: "https://a.fr", platform: "wix", platformLabel: "Wix", business: "products" } as never, onChanged: () => {} }));
    await cliquer(e.bouton("Faire créer un nouveau site par le studio"));
    await cliquer(e.bouton("Oui, créer un nouveau site"));
    await pause(10);
    expect(envois(/projects\/p\d+$/).map((d) => d.corps.existingSite.newSiteRequested)).toEqual([true, false]);
    expect(e.texte()).toContain("Votre budget d'IA du mois est utilisé.");
  });

  it("toutes les publications confirmées, la liste ne se rouvre pas toute seule au prochain changement", async () => {
    const { AngleAConfirmer } = await import("@/components/studio/publications-angle"), P = (id: string) => ({ id, network: "instagram", media: [], title: "", caption: "Un texte", scheduledAt: null, horsAngle: { depuis: "", angleARevoir: false } });
    const vue = (posts: unknown[]) => h(AngleAConfirmer, { data: { posts, timezone: "Europe/Paris" } as never, reload: () => {}, onOpen: () => {} }), e = await afficher(vue([P("a")]));
    await cliquer(e.bouton("La revoir"));
    expect(e.tous("[data-liste-angle]")).toHaveLength(1);
    await e.redessiner(vue([]));
    await e.redessiner(vue([P("b")]));
    expect(e.tous("[data-liste-angle]")).toHaveLength(0);
  });

  it("un texte corrigé garde ce qu'il retape pendant l'enregistrement, sans dire « enregistrée » trop tôt", async () => {
    let edits = { headline: "Un titre", subline: "", cta: "Voir" };
    repondre = (d) => { if (d.methode === "POST" && /copy-review/.test(d.url)) { edits = d.corps.edits; return {}; } return /copy-review/.test(d.url) ? { available: true, review: { key: "k", version: "v", original: edits, proposal: edits, issues: [], edits, correctionVersion: null } } : {}; };
    const { CopyCorrection } = await import("@/components/studio/copy-correction"), e = await afficher(h(CopyCorrection, { projectId: projet.id, jobId: "j", quote: null, onResumed: () => {} })), titre = () => e.un('[data-copy-field="headline"]');
    await pause(10);
    await ecrire(titre(), "Un titre corrigé");
    lent = 30;
    await cliquer(e.un("[data-copy-save]"));
    await ecrire(titre(), "Un titre corrigé encore");
    await pause(120);
    expect(titre().value).toBe("Un titre corrigé encore");
    expect(e.tous("[data-copy-saved]")).toHaveLength(0);
    lent = 0;
    await cliquer(e.un("[data-copy-save]"));
    await pause(20);
    expect(e.tous("[data-copy-saved]")).toHaveLength(1);
    expect(e.un("[data-copy-resume]").getAttribute("title")).toContain("Le prix n'a pas pu être lu");
  });

  it("une photo prête sans son prix dit ce qui manque au bouton", async () => {
    const { PhotoPreteCarte } = await import("@/components/studio/photo-prete");
    const e = await afficher(h(PhotoPreteCarte, { projectId: projet.id, d: { id: "d", nom: "Sac", photo: "/f", conseil: null, fait: false, publications: [], site: { enLigne: true, retouches: false, boutiques: [] }, fiche: { genre: "produit", nom: "Sac", nouvelle: true, enLigne: false, texte: "", prix: null, change: [], manque: ["son prix"], demandePrix: true, avantDeVendre: [], fabricant: null, onglet: "catalogue" } } as never }));
    expect(e.un("[data-photo-en-ligne]").getAttribute("title")).toBe("Écris d'abord son prix.");
    await ecrire(e.un("[data-photo-prix]"), "12,50");
    expect(e.un("[data-photo-en-ligne]").getAttribute("title")).toBeNull();
  });
});

describe("les dessins de son site", () => {
  it("« C'est envoyé à SINA » ne lui prend pas ses deux réponses : elles reviennent d'un geste, ou quand il regarde une autre page", async () => {
    const images = [{ href: "/d/1", label: "Accueil", page: "Accueil" }, { href: "/d/2", label: "Contact", page: "Contact" }], dits: string[] = [];
    repondre = (d) => { if (/\/dessins$/.test(d.url)) return { temps: "pages", at: 1, images, changements: [] }; if (/syna\/open/.test(d.url)) return { conversationId: "c1" }; if (d.methode === "POST") dits.push(String(d.corps.text).replace(/[\u00a0\u202f]/g, " ")); return {}; };
    const { SiteEnDessins } = await import("@/components/studio/dessins-du-site"), e = await afficher(h(SiteEnDessins, {}));
    await pause(20);
    const changer = async (mots: string) => { await cliquer(e.un("[data-dessins-changer]")); await ecrire(e.un('[id="dessins-mots"]'), mots); await cliquer(e.bouton("Envoyer à SINA")); await pause(20); };
    await changer("Un titre plus court");
    expect(e.texte()).toContain("C'est envoyé à SINA"); expect(e.tous("[data-dessins-valider]")).toHaveLength(0);
    await cliquer(e.un("[data-dessins-encore]"));
    expect(e.tous("[data-dessins-valider]")).toHaveLength(1);
    await changer("Une photo plus claire");
    await cliquer(e.un('[data-dessins-page="Contact"]')); await pause(10);
    expect(e.texte()).not.toContain("C'est envoyé à SINA");
    await changer("Le plan plus grand");
    expect(dits).toEqual(["Sur les dessins, page « Accueil » : Un titre plus court", "Sur les dessins, page « Accueil » : Une photo plus claire", "Sur les dessins, page « Contact » : Le plan plus grand"]);
  });
});
