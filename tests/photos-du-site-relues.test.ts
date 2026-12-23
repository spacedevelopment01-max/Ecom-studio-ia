/**
 * CHAQUE PHOTO DU SITE EST RELUE SEULE, sans IA ni dépense (23 décembre 2026 ; règle du propriétaire, 21 et 22 novembre : « chaque image relue
 * par le modèle le plus fort », et il « ne garde que ce qu'il note 8 sur 10 ou plus »). Avant, les photos du site dessiné étaient regardées
 * par neuf sur une planche, en petit. Refusée, une photo est refaite UNE fois ; jamais une personne, un texte ou un faux produit posés.
 */
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { PLAN_BOUTIQUE, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ photos: [] as { prompt: string; roles: string[] }[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#b9a48f" } }).png().toBuffer();
  return { ...(await orig<object>()), aiSitePageMockup: async () => png(256, 384), aiSitePhoto: async (_c: unknown, x: { prompt: string; references: { role: string }[] }) => { images.photos.push({ prompt: x.prompt, roles: x.references.map((r) => r.role) }); return png(256, 256); } };
});
const { client, one, tache, Th } = await import("./site-dessine-client"), R = await import("@/lib/syna-agent/dessin/regard"), Q = await import("@/lib/syna-agent/dessin/couts"), { journeyOf } = await import("@/lib/syna-agent/journey");

const BONNE: import("@/lib/syna-agent/dessin/regard").RelecturePhoto = { note: 9, fidele: true, grave: false, defauts: [], avis: "Juste et belle." };
type Avis = Partial<typeof BONNE>;
/** Le vrai site, avec un relecteur qui donne à chaque photo ses avis dans l'ordre (puis « bonne »), et une planche qui trouve ce qu'on lui dit. */
async function site(avis: Record<string, Avis[]> = {}, o: { pareilles?: string } = {}) {
  const c = await client(false), a = repondre(PLAN_BOUTIQUE);
  await tache(c, { phase: "dessins" }, a); await tache(c, { phase: "pages" }, a);
  const reste = Object.fromEntries(Object.entries(avis).map(([k, l]) => [k, [...l]])), demandes: { cle: string; prompt: string; images: number; route: unknown }[] = [];
  images.photos.length = 0;
  const { res } = await tache(c, { phase: "site" }, { reponse: (m) => {
    const cle = m.promptKey ?? "", prompt = m.prompt ?? "";
    if (cle !== "syna-dessin-photo-relecture-1" && cle !== "syna-dessin-planche-1") return a.reponse(m);
    demandes.push({ cle, prompt, images: (m as { images?: unknown[] }).images?.length ?? 0, route: (m as { route?: unknown }).route });
    if (cle === "syna-dessin-planche-1") { const l = [...prompt.matchAll(/^- (P\d+) : (.*)$/gm)].filter(([, , t]) => o.pareilles && t.includes(o.pareilles)); return { refus: l.map(([, photo]) => ({ photo, defaut: "La même scène que l'ouverture : une autre pièce, vue de plus près." })), avis: "Une série." }; }
    const k = Object.keys(reste).find((x) => prompt.includes(x));
    return { ...BONNE, ...(k ? reste[k].shift() ?? {} : {}) };
  } });
  const parties = Th.loadCustomTheme(c.pid)!.pages.flatMap((p) => p.sections.map((s) => ({ page: p.key, nom: s.nom, html: s.html ?? "" })));
  const photosDe = (bout: string) => images.photos.filter((x) => x.prompt.includes(bout));
  // Ce que SINA garde sous les yeux pour le lui dire.
  const aDire = journeyOf(c.cid)!.site!.report!.aRevoir;
  return { c, res, aDire, demandes, photosDe, partie: (page: string, nom: string) => parties.find((x) => x.page === page && x.nom === nom)! };
}

describe("la règle", () => {
  it("gardée à 8 ou plus ; jamais sous 8, jamais grave, jamais un produit qui n'est pas le sien", () => {
    expect(R.photoGardee({ ...BONNE, note: 8 })).toBe(true);
    for (const v of [{ note: 7.5 }, { grave: true }, { fidele: false }]) expect(R.photoGardee({ ...BONNE, ...v })).toBe(false);
    expect(R.defautsDeLaPhoto({ ...BONNE, note: 6, defauts: ["Trop sombre.", " "] })).toBe("Trop sombre.");
    expect(R.defautsDeLaPhoto({ ...BONNE, fidele: false })).toBe("Le produit n'est pas le sien.");
  });
  it("le relecteur est exigeant sans chercher la petite bête ; il ne sait rien d'un client d'essai ; la planche ne juge plus que l'ensemble", () => {
    for (const x of ["une personne, un visage, une main", "un texte, une lettre, un chiffre, un logo", "que quelqu'un du métier trouverait faux", "aucune zone calme", "ne cherche pas un défaut pour en trouver un"]) expect(R.RELECTURE_PHOTO_SYSTEM).toContain(x);
    for (const t of [R.RELECTURE_PHOTO_SYSTEM, R.PLANCHE_SYSTEM]) expect(t).not.toMatch(/besace|anse|sangle|fermoir|torréf|café|infusion/i);
    expect(R.PLANCHE_SYSTEM).toMatch(/Chacune a déjà été relue seule/); expect(R.PLANCHE_SYSTEM).toMatch(/deux photos presque pareilles/);
  });
  it("le devis compte une relecture par photo, et une photo à son vrai prix", () => {
    const p = Q.coutsProbables(), un = Q.siteCodeQuote({ pages: 5, photos: 10, autresProduits: 0 }).probableMicro!, onze = Q.siteCodeQuote({ pages: 5, photos: 11, autresProduits: 0 }).probableMicro!, planche = p.planchePhotos;
    expect(onze - un).toBeCloseTo((p.image + p.relecturePhoto) * (1 + Q.PART_DES_PHOTOS_REFAITES), -2);
    expect(planche).toBeGreaterThan(0);
    // Le même modèle, la même finesse et le même nombre de pixels qu'un dessin mesuré en vrai : un prix voisin, plus jamais le double.
    expect(p.image / p.dessin).toBeGreaterThan(0.9); expect(p.image / p.dessin).toBeLessThan(1.3);
  });
});

describe("sur le vrai site d'une boutique inventée", () => {
  it("toutes bonnes : une création et une relecture par photo, seule en grand, par le modèle le plus fort au niveau élevé ; puis l'ensemble", async () => {
    const { demandes, photosDe, res, aDire } = await site();
    const seules = demandes.filter((x) => x.cle === "syna-dessin-photo-relecture-1");
    expect(seules).toHaveLength(images.photos.length); expect(new Set(seules.map((x) => x.prompt)).size).toBe(seules.length);
    expect(photosDe("CETTE PHOTO EST REFAITE")).toEqual([]);
    expect(demandes.some((x) => x.cle === "syna-dessin-planche-1")).toBe(true);
    expect(res.photos).toMatchObject({ refaites: 0, remplacees: 0 });
    expect(aDire).toEqual([]);
    // Le produit mis en scène est comparé à sa vraie photo, dans le même regard ; ailleurs, aucun produit n'est attendu.
    expect(seules.find((x) => x.prompt.includes("partie « En main »"))!.prompt).toMatch(/Image 2 : la VRAIE photo du produit « Assiette plate »/);
    expect(seules.find((x) => x.prompt.includes("partie « L'atelier »"))!.prompt).toMatch(/Aucun texte ne se pose dessus\.[\s\S]*aucun produit de la marque/);
    // Le texte se pose sur la partie calme de la photo : demandé à celui qui la crée, regardé par celui qui la relit.
    expect(photosDe("section « L'ouverture »")[0].prompt).toMatch(/LE TEXTE DE CETTE SECTION SE POSE SUR LA PHOTO, à l'endroit où la page dessinée jointe le montre : cette zone reste calme/);
    expect(seules.find((x) => x.prompt.includes("partie « L'ouverture »"))!.prompt).toContain("Le texte de cette partie se pose SUR la photo.");
    expect(photosDe("section « L'atelier »")[0].prompt).not.toContain("SE POSE SUR LA PHOTO");
  }, 120_000);

  it("sous 8 : refaite une fois avec ce qui n'allait pas ; encore sous 8, la meilleure des deux est posée et c'est dit ; jamais une troisième", async () => {
    const { photosDe, res, aDire, partie } = await site({ "partie « L'atelier »": [{ note: 6, defauts: ["La lumière est plate."] }, {}], "partie « Pour offrir »": [{ note: 7, defauts: ["Le papier est trop froissé."] }, { note: 5, defauts: ["Le bol a disparu."] }] });
    expect(photosDe("section « L'atelier »")).toHaveLength(2);
    expect(photosDe("section « L'atelier »")[1].prompt).toMatch(/^CETTE PHOTO EST REFAITE : le premier essai a été refusé \(La lumière est plate\.\)/);
    expect(photosDe("section « Pour offrir »")).toHaveLength(2);
    expect(res.photos).toMatchObject({ refaites: 2 });
    expect(aDire).toEqual(["photo à regarder (Accueil, « Pour offrir ») : Le papier est trop froissé."]);
    expect(partie("home", "Pour offrir").html).toMatch(/<img[^>]+src="/);
  }, 120_000);

  it("grave deux fois : jamais posée, la partie se compose sans elle, et c'est dit ; un produit infidèle deux fois : sa vraie photo prend la place", async () => {
    const { c, photosDe, res, aDire, partie } = await site({ "partie « Le geste du soir »": [{ note: 2, grave: true, defauts: ["Une main tient l'assiette."] }, { note: 2, grave: true, defauts: ["Un bras passe derrière."] }], "partie « En main »": [{ note: 8, fidele: false, defauts: ["Le bord n'est pas le sien."] }, { note: 8, fidele: false, defauts: ["La couleur a changé."] }] });
    expect(photosDe("section « Le geste du soir »")).toHaveLength(2); expect(photosDe("page « Fiche produit », section « En main »")).toHaveLength(2);
    expect(partie("home", "Le geste du soir").html).not.toMatch(/<img/);
    expect(aDire).toEqual(["photo retirée (Accueil, « Le geste du soir ») : Un bras passe derrière."]);
    expect(res.photos).toMatchObject({ remplacees: 1 });
    const vraie = one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND name='Assiette plate.png'", c.pid)!.id;
    expect(partie("product", "En main").html).toContain(vraie);
  }, 120_000);

  it("deux photos trop pareilles : une seule est refaite, une fois ; si la nouvelle est moins bonne, celle d'avant reste et c'est dit", async () => {
    const bien = await site({}, { pareilles: "Un four entrouvert" });
    expect(bien.photosDe("section « La main derrière »")).toHaveLength(2);
    expect(bien.photosDe("section « La main derrière »")[1].prompt).toMatch(/La même scène que l'ouverture/);
    expect(bien.aDire).toEqual([]);
    const rate = await site({ "partie « La main derrière »": [{}, { note: 4, defauts: ["Le four est flou."] }] }, { pareilles: "Un four entrouvert" });
    expect(rate.photosDe("section « La main derrière »")).toHaveLength(2);
    expect(rate.aDire).toEqual(["photo à regarder (Accueil, « La main derrière ») : La même scène que l'ouverture : une autre pièce, vue de plus près."]);
  }, 240_000);
});
