/**
 * Le client modifie lui-même le site monté par SINA (22 décembre 2026, le propriétaire : « je veux pouvoir utiliser le
 * studio comme un client et que tout fonctionne »). Chaque geste ne touche que l'élément visé, garde une version, s'annule,
 * et ne perd jamais un changement fait ailleurs. Aucune IA.
 */
import { beforeAll, describe, expect, it } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";

describe("le client modifie son site lui-même", () => {
  let E: typeof import("@/lib/syna-agent/custom-theme/edition"), S: typeof import("@/lib/syna-agent/custom-theme/theme"), R: typeof import("@/lib/syna-agent/custom-theme/render"), P: typeof import("@/lib/projects");
  let pid = "", photo = "", rev = 0;
  const etat = () => E.etatDuSite(pid)!;
  const site = () => S.loadCustomTheme(pid)!;
  const rendu = () => R.renderCustomTheme(P.loadProject(pid), site(), { embed: true });
  const geste = (g: any) => { const r = E.modifierSonSite(pid, E.GESTE.parse(g), rev); rev = r.rev; return r; };
  const accueil = () => site().pages.find((p) => p.key === "home")!;
  /** Le premier élément d'une section portant cette balise, avec son adresse comme l'aperçu l'écrit. */
  const element = (uid: string, tag: string, contient = "") => {
    const h = S.sectionHtml(S.findSection(site(), uid)!.s), top = E.arbre(h).enfants[0];
    const va = (n: any, ch: string): any => { for (const [i, x] of n.enfants.entries()) { const c = `${ch ? `${ch} > ` : ""}${x.tag}:nth-child(${i + 1})`; if (x.tag === tag && h.slice(x.debut, x.fin).includes(contient)) return { path: c, tag, brut: h.slice(x.debut, x.fin) }; const r = va(x, c); if (r) return r; } return null; };
    return va(top, "");
  };
  const attrape = (f: () => unknown) => { try { f(); } catch (e) { return e as { status: number; message: string; code?: string }; } throw new Error("aurait dû refuser"); };

  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures");
    const { run } = await import("@/lib/db");
    const { saveAsset } = await import("@/lib/library");
    E = await import("@/lib/syna-agent/custom-theme/edition"); S = await import("@/lib/syna-agent/custom-theme/theme"); R = await import("@/lib/syna-agent/custom-theme/render"); P = await import("@/lib/projects");
    const u = await account(); pid = await project(u);
    run("UPDATE projects SET business_type='services' WHERE id=?", pid);
    P.saveServices(pid, { ...P.loadProject(pid).services, phone: "04 65 71 00 12", address: "12 rue des Essais, 69003 Lyon" } as any);
    const { default: sharp } = await import("sharp");
    photo = (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 600, channels: 3, background: "#557799" } }).jpeg().toBuffer(), name: "atelier.jpg", mime: "image/jpeg", role: "original", kind: "image", origin: "upload" } as any)).id;
    let t: any = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
    t = S.applyStructure(t, [
      { op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-ouverture-metier", construction: "appel" }, { op: "add", page: "home", section: "tn-prestations", construction: "liste" }, { op: "add", page: "home", section: "tn-deroule", construction: "frise" },
      { op: "page", key: "about", label: "Notre histoire" }, { op: "add", page: "about", section: "tn-presentation" },
      { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces", construction: "horaires" },
      { op: "shell", slot: "header", section: "tn-entete" }, { op: "shell", slot: "footer", section: "tn-pied" },
    ] as any);
    t.menu = [{ label: "Notre histoire", to: "about" }, { label: "Contact", to: "contact" }];
    rev = S.saveCustomTheme(pid, t).rev;
  }, 120_000);

  it("un titre se change morceau par morceau, ses retours à la ligne restent, un code écrit reste du texte", () => {
    const u = accueil().sections[0].uid, h = element(u, "h1") ?? element(u, "h2");
    const lu: any = E.decrire(pid, site(), u, { path: h.path, tag: h.tag, text: h.brut.replace(/<[^>]+>/g, "") });
    expect(lu.champs.length).toBeGreaterThan(0);
    const c = lu.champs[0], sauts = (h.brut.match(/<br/g) ?? []).length;
    geste({ action: "textes", uid: u, path: h.path, tag: h.tag, text: h.brut.replace(/<[^>]+>/g, ""), champs: [{ i: c.i, avant: c.valeur, valeur: "L'atelier <b>& vous</b>" }] });
    expect(rendu()).toContain("L'atelier &lt;b&gt;&amp; vous&lt;/b&gt;");
    expect(((element(u, h.tag).brut as string).match(/<br/g) ?? []).length).toBe(sauts);
    // Deux fois le même envoi (double clic) : le second parle d'une version dépassée, rien n'est écrit en double.
    const e = attrape(() => E.modifierSonSite(pid, E.GESTE.parse({ action: "cacher", uid: u, cachee: true }), rev - 1));
    expect(e.status).toBe(409);
  });

  it("une photo choisie dans ses fichiers remplace celle de la section ; une image d'un autre projet est refusée", () => {
    const u = accueil().sections[0].uid, src = E.sectionVue(site(), u)!.photos[0];
    expect(src).toBeTruthy();
    geste({ action: "photo", uid: u, src, assetId: photo });
    expect(rendu()).toContain(`/api/files/${photo}`);
    expect(attrape(() => geste({ action: "photo", uid: u, src: `/api/files/${photo}`, assetId: "inconnu" })).status).toBe(404);
  });

  it("un bouton mène à une page du site ou à une adresse complète, jamais ailleurs", () => {
    const u = accueil().sections[1].uid, a = element(u, "a", "data-go") ?? element(u, "a");
    const vise = { uid: u, path: a.path, tag: "a", text: a.brut.replace(/<[^>]+>/g, "") };
    geste({ action: "lien", ...vise, vers: "contact" });
    expect(element(u, "a").brut).toContain('data-go="contact"');
    geste({ action: "lien", ...vise, vers: "https://exemple.fr/devis" });
    expect(element(u, "a").brut).toMatch(/href="https:\/\/exemple\.fr\/devis"[^>]*rel="noopener"/);
    expect(attrape(() => geste({ action: "lien", ...vise, vers: "javascript:alert(1)" })).status).toBe(400);
  });

  it("une couleur se pose et se retire sans laisser de trace ; un élément se masque et se remontre", () => {
    const u = accueil().sections[2].uid, sans = S.findSection(site(), u)!.s.css;
    geste({ action: "couleur", uid: u, fond: "#10202E" });
    expect(S.findSection(site(), u)!.s.css).toContain("background:#10202E!important");
    expect(S.findSection(site(), u)!.s.css).toContain("color:#FFFFFF!important"); // un fond sombre garde des textes lisibles
    geste({ action: "couleur", uid: u, fond: null });
    expect(S.findSection(site(), u)!.s.css).toBe(sans);
    const h = element(u, "h2");
    geste({ action: "masquer", uid: u, path: h.path });
    expect(E.sectionVue(site(), u)!.masques).toEqual([h.path]);
    geste({ action: "remontrer", uid: u, path: h.path });
    expect(E.sectionVue(site(), u)!.masques).toEqual([]);
  });

  it("déplacer, copier, cacher, retirer ; une section cachée ne se voit ni dans l'aperçu ni dans la version prête", async () => {
    const [a, b, c] = accueil().sections.map((s) => s.uid);
    geste({ action: "deplacer", uid: c, sens: -1 });
    expect(accueil().sections.map((s) => s.uid)).toEqual([a, c, b]);
    const d = geste({ action: "dupliquer", uid: c }).uid!;
    expect(accueil().sections.map((s) => s.uid)).toEqual([a, c, d, b]);
    geste({ action: "cacher", uid: d, cachee: true });
    expect(rendu()).not.toContain(`data-ct="${d}"`);
    expect(etat().pages[0].sections.find((s) => s.uid === d)!.cachee).toBe(true);
    const { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install");
    const nb = (x: any) => x.spec.templates.index?.sections?.length ?? Object.keys(x.spec.templates.index?.sections ?? x.spec.templates.index ?? {}).length;
    const cachee = nb(customThemeExport(pid));
    geste({ action: "cacher", uid: d, cachee: false });
    expect(nb(customThemeExport(pid))).toBe(cachee + 1);
    geste({ action: "retirer", uid: d });
    expect(accueil().sections.map((s) => s.uid)).toEqual([a, c, b]);
    expect(attrape(() => geste({ action: "retirer", uid: site().header!.uid })).status).toBe(409);
  });

  it("annuler rend la section, rétablir la retire de nouveau, et une version d'avant se restaure sans rien effacer", () => {
    const n = accueil().sections.length, b = accueil().sections[2].uid;
    geste({ action: "retirer", uid: b });
    geste({ action: "annuler" });
    expect(accueil().sections.length).toBe(n);
    expect(etat().retablir).toBe(true);
    geste({ action: "retablir" });
    expect(accueil().sections.length).toBe(n - 1);
    expect(etat().retablir).toBe(false);
    const v = etat().versions[0], total = etat().versions.length;
    geste({ action: "restaurer", version: v.rev });
    expect(accueil().sections.length).toBe(n);
    expect(etat().versions.length).toBeGreaterThanOrEqual(Math.min(total, 15));
  });

  it("une section ajoutée arrive avec des repères, jamais avec le texte d'un autre, et la mise en ligne attend qu'ils soient remplis", () => {
    const proposees = E.sectionsAjoutables(pid);
    expect(proposees.length).toBeGreaterThan(15);
    expect(proposees.some((s) => /panier|produit vedette/i.test(s.titre))).toBe(false); // un site de services
    for (const s of proposees) expect(E.sectionNeuve(s.id).html!.replace(/photos\/[\w-]+\.jpg/g, ""), s.id).not.toMatch(/Brindi|jasmin|rooibos|sachet|infus/i);
    const r = geste({ action: "ajouter", page: "about", section: "tn-texte-photo", apres: null });
    expect(site().pages.find((p) => p.key === "about")!.sections.at(-1)!.uid).toBe(r.uid);
    expect(rendu()).toContain('<mark class="tn-manque">À compléter : titre</mark>');
    // Le repère cliqué dans l'aperçu (écrit sans crochets) se retrouve et se remplit.
    const h = element(r.uid!, "h2");
    geste({ action: "textes", uid: r.uid, path: h.path, tag: "h2", text: "À compléter : titre", champs: [{ i: 0, avant: "[À compléter : titre]", valeur: "Trente ans d'atelier" }] });
    expect(rendu()).toContain("Trente ans d'atelier");
    expect(E.avantLaMiseEnLigne(pid).bloquants.join(" ")).toMatch(/compléter/i);
    const p: any = E.preparerLaMiseEnLigne(pid, rev);
    expect(p.ok).toBe(false);
    expect(etat().prepare).toBeNull();
  });

  it("une page s'ajoute avec son lien, se renomme partout, se retire avec son lien ; une page dont le site a besoin reste", () => {
    const k = geste({ action: "page-ajouter", label: "Nos ateliers d'été" }).page!;
    expect(k).toBe("nos-ateliers-d-ete");
    expect(site().menu!.some((m) => m.to === k)).toBe(true);
    geste({ action: "page-renommer", page: k, label: "Ateliers" });
    expect(site().menu!.find((m) => m.to === k)!.label).toBe("Ateliers");
    geste({ action: "page-retirer", page: k });
    expect(site().pages.some((p) => p.key === k) || site().menu!.some((m) => m.to === k)).toBe(false);
    expect(attrape(() => geste({ action: "page-retirer", page: "home" })).status).toBe(409);
  });

  it("le menu suit l'ordre choisi ; un lien vers rien est refusé", () => {
    geste({ action: "menu", menu: [{ label: "Nous écrire", to: "contact" }, { label: "Qui nous sommes", to: "about" }] });
    expect(site().menu!.map((m) => m.label)).toEqual(["Nous écrire", "Qui nous sommes"]);
    expect(rendu().indexOf("Nous écrire")).toBeGreaterThan(-1);
    expect(attrape(() => geste({ action: "menu", menu: [{ label: "Rien", to: "nulle-part" }] })).status).toBe(400);
  });

  it("ce qui vient de ses données se change là où il vit, et le Studio dit où", () => {
    const u = accueil().sections[0].uid;
    const o: any = E.decrire(pid, site(), u, { path: "div:nth-child(9) > a:nth-child(9)", tag: "a", text: "04 65 71 00 12" });
    expect(o.origine).toBe("coordonnees");
  });
});
