/**
 * Les écrans du site, du catalogue, des biens, de la carte et des réalisations (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout
 * ce genre de défauts »). Un geste fait avant la réponse du précédent n'est ni avalé ni calculé sur l'état d'avant ; ce qui est écrit se garde, ou le refus
 * se dit ; ce qui est choisi se retrouve. Les règles sorties des écrans se vérifient ici ; ce qui ne peut pas s'exécuter sans navigateur se relit dans le code.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { creerGestes, dansLOrdre, deplace } from "@/components/studio/gestes";
import { apresLesGestes, cheminSeul, pageToujoursLa } from "@/components/studio/structure-du-site";
import { apresGeste, texteMontre, valeurEcrite, valeurMontree, type SectionData } from "@/components/studio/section-settings";
import { lesLieux, lesLignes, lireEntier } from "@/components/studio/tab-biens";
import { prixACopier } from "@/components/studio/fiche-google";
import { previewTools } from "@/lib/theme/preview-tools";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ecran = (f: string) => readFileSync(new URL(`../src/components/studio/${f}`, import.meta.url), "utf8");

describe("deux gestes de suite", () => {
  it("attendent leur tour, aucun ne se perd, et l'écran se relit une fois, après le dernier", async () => {
    const suite: string[] = [], occupe: (string | null)[] = [], faire = creerGestes(async () => { suite.push("relu"); }, (c) => occupe.push(c));
    const geste = (nom: string, ms: number) => faire(nom, async () => { suite.push(`${nom} part`); await pause(ms); suite.push(`${nom} répond`); return nom; });
    // Le premier est le plus lent : lancés ensemble, le second aurait répondu avant lui.
    expect(await Promise.all([geste("un", 40), geste("deux", 5), geste("trois", 1)])).toEqual(["un", "deux", "trois"]);
    await pause(5);
    expect(suite).toEqual(["un part", "un répond", "deux part", "deux répond", "trois part", "trois répond", "relu"]);
    expect(occupe).toEqual(["un", "deux", "trois", null]);
  });

  it("un refus revient à celui qui a fait le geste, et n'arrête pas les suivants", async () => {
    const relire = vi.fn(), faire = creerGestes(relire), refuse = faire("un", async () => { throw new Error("prix illisible"); }), suivant = faire("deux", async () => "gardé");
    await expect(refuse).rejects.toThrow("prix illisible");
    expect(await suivant).toBe("gardé");
    await pause(1);
    expect(relire).toHaveBeenCalledTimes(1);
  });

  it("déplacer deux fois la même ligne la déplace de deux places ; au bout, rien ne bouge", () => {
    const l = [{ id: "a" }, { id: "b" }, { id: "c" }], ids = l.map((x) => x.id);
    const une = deplace(ids, 0, 1)!, deux = deplace(une, une.indexOf("a"), 1)!;
    expect(deux).toEqual(["b", "c", "a"]);
    expect(dansLOrdre(l, deux).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(deplace(ids, 0, -1)).toBeNull();
    expect(deplace(ids, 2, 1)).toBeNull();
    // Une ligne arrivée entre-temps garde sa place, à la suite.
    expect(dansLOrdre([...l, { id: "neuve" }], deux).map((x) => x.id)).toEqual(["b", "c", "a", "neuve"]);
  });
});

describe("les parties de la page", () => {
  const vue = () => ({ structure: [{ template: "index", sections: ["ouverture", "produits", "journal", "faq"].map((id) => ({ id, disabled: false, locked: false, layout: [{ key: "sens", value: "gauche" }] })) }, { template: "product", sections: [{ id: "fiche", disabled: false, locked: false }] }], motion: { enabled: true, intensity: "normal", parallax: true } });
  const ordre = (v: ReturnType<typeof vue>) => v.structure[0].sections.map((s) => s.id);
  it("montrent un geste tout de suite, et le suivant part de là", () => {
    const depart = vue(), une = apresLesGestes(depart, [{ op: "move_section", template: "index", section: "ouverture", position: { index: 1 } }]);
    expect(ordre(une)).toEqual(["produits", "ouverture", "journal", "faq"]);
    expect(ordre(apresLesGestes(une, [{ op: "move_section", template: "index", section: "ouverture", position: { index: 2 } }]))).toEqual(["produits", "journal", "ouverture", "faq"]);
    expect(ordre(depart)).toEqual(["ouverture", "produits", "journal", "faq"]);
  });
  it("masquer, valider, retirer, changer la disposition et les animations se voient aussi", () => {
    const v = apresLesGestes(vue(), [{ op: "toggle_section", template: "index", section: "journal", disabled: true }, { op: "lock", template: "index", section: "faq", locked: true }, { op: "remove_section", template: "index", section: "produits" }, { op: "set_setting", template: "index", section: "ouverture", key: "sens", value: "droite" }, { op: "set_global", key: "motion_intensity", value: "expressive" }]);
    expect(v.structure[0].sections.map((s) => [s.id, s.disabled, s.locked])).toEqual([["ouverture", false, false], ["journal", true, false], ["faq", false, true]]);
    expect((v.structure[0].sections[0] as { layout?: unknown }).layout).toEqual([{ key: "sens", value: "droite" }]);
    expect(v.motion).toEqual({ enabled: true, intensity: "expressive", parallax: true });
    expect(v.structure[1]).toEqual(vue().structure[1]);
  });
  it("la page regardée ne se retrouve que si elle existe toujours", () => {
    const site = { pages: [{ handle: "contact" }], products: [{ handle: "tapis" }] };
    expect(["/pages/contact", "/products/tapis", "/search?q=tapis", "/collections/all"].map((x) => pageToujoursLa(x, site))).toEqual([true, true, true, true]);
    expect(["/pages/partie", "/products/parti", "/ailleurs"].map((x) => pageToujoursLa(x, site))).toEqual([false, false, false]);
    expect(cheminSeul("/search?q=")).toBe("/search");
  });
  it("Échap quitte le plein écran même après un clic dans le site affiché ; pendant qu'on désigne un élément, elle annule seulement ce choix", () => {
    const ecoute: Record<string, ((e: unknown) => void)[]> = {}, dits: string[] = [], cible = { addEventListener: (t: string, f: (e: unknown) => void) => (ecoute[t] ??= []).push(f) };
    new Function("window", "document", "parent", "cancelAnimationFrame", /<script>([\s\S]*)<\/script>/.exec(previewTools("fr"))![1])(cible, { ...cible, querySelectorAll: () => [], documentElement: { classList: { add: () => {} } } }, { postMessage: (m: { type: string }) => dits.push(m.type) }, () => {});
    const touche = (key: string) => { dits.length = 0; ecoute.keydown.forEach((f) => f({ key })); return [...dits]; };
    expect([touche("Escape"), touche("Enter")]).toEqual([["echap"], []]);
    ecoute.message.forEach((f) => f({ data: { source: "es-studio", type: "pick", on: true } }));
    expect([touche("Escape"), touche("Escape")]).toEqual([["pick-cancel"], ["echap"]]);
    expect(ecran("tab-boutique.tsx")).toContain('if (d.type === "echap") setFull(false);');
  });
});

describe("le réglage d'une section", () => {
  const nombre = { type: "number", id: "n", default: 4 }, couleur = { type: "color", id: "c" }, produit = { type: "product", id: "p" }, texte = { type: "text", id: "t", default: "Nos essentiels" };
  const choix = [{ value: "tapis-liege", label: "Tapis en liège" }, { value: "brique", label: "Brique" }];
  it("montre la valeur que le site montre, celle d'origine comprise, dans les mots du client", () => {
    expect(valeurMontree(texte, undefined)).toBe("Nos essentiels");
    expect(valeurMontree(texte, "")).toBe("");
    expect(texteMontre({ type: "number" }, 1.5)).toBe("1,5");
    expect(texteMontre({ type: "number" }, 1.5, undefined, ".")).toBe("1.5");
    expect(texteMontre(produit, "tapis-liege", choix)).toBe("Tapis en liège");
  });
  it("vidé, un nombre reprend sa valeur d'origine au lieu de devenir zéro ; un nombre à virgule se lit", () => {
    expect(valeurEcrite(nombre, "")).toEqual({ valeur: null });
    expect(valeurEcrite(nombre, "1,5")).toEqual({ valeur: 1.5 });
    expect(valeurEcrite(nombre, "1 200")).toEqual({ valeur: 1200 });
    expect(valeurEcrite(nombre, "beaucoup")).toEqual({ refus: "nombre" });
  });
  it("une couleur s'écrit comme on la connaît, et une couleur impossible se refuse", () => {
    expect(["#a1b2c3", "a1b2c3", "#abc"].map((x) => valeurEcrite(couleur, x))).toEqual([{ valeur: "#A1B2C3" }, { valeur: "#A1B2C3" }, { valeur: "#AABBCC" }]);
    expect(valeurEcrite(couleur, "vert")).toEqual({ refus: "couleur" });
    expect(valeurEcrite(couleur, "")).toEqual({ valeur: null });
  });
  it("un produit se choisit par son nom, sans se soucier des accents ; un nom inconnu se dit", () => {
    expect(valeurEcrite(produit, "tapis en liege", choix)).toEqual({ valeur: "tapis-liege" });
    expect(valeurEcrite(produit, "brique", choix)).toEqual({ valeur: "brique" });
    expect(valeurEcrite(produit, "Coussin", choix)).toEqual({ refus: "inconnu" });
    expect(valeurEcrite(produit, "", choix)).toEqual({ valeur: "" });
  });
  it("le geste se voit tout de suite, et le suivant repart de lui", () => {
    const d = { disabled: false, settings: { heading: "Avant", n: 4 }, blocks: [{ id: "a", type: "x", name: "x", settings: { t: "1" } }, { id: "b", type: "x", name: "x", settings: {} }, { id: "c", type: "x", name: "x", settings: {} }] } as unknown as SectionData;
    const v = [{ op: "set_setting", key: "heading", value: "Après" }, { op: "set_setting", block: "a", key: "t", value: "2" }, { op: "move_block", block: "a", position: { index: 1 } }, { op: "move_block", block: "a", position: { index: 2 } }, { op: "remove_block", block: "b" }, { op: "toggle_section", disabled: true }].reduce(apresGeste, d);
    expect([v.settings, v.blocks.map((b) => b.id), v.blocks[1].settings, v.disabled]).toEqual([{ heading: "Après", n: 4 }, ["c", "a"], { t: "2" }, true]);
    expect(d.settings.heading).toBe("Avant");
  });
});

describe("la fiche d'un bien", () => {
  it("les équipements et les lieux s'écrivent librement, et ne se rangent qu'à l'enregistrement", () => {
    expect(lesLignes("Four à pain\n\n  Cave voûtée \n")).toEqual(["Four à pain", "Cave voûtée"]);
    expect(lesLieux("École | 5 min à pied\n\nMétro B\nParc | ouvert | le dimanche")).toEqual([{ label: "École", detail: "5 min à pied" }, { label: "Métro B", detail: "" }, { label: "Parc", detail: "ouvert | le dimanche" }]);
  });
  it("un nombre entier à virgule se dit au lieu d'être arrondi ou refusé sans raison", () => {
    expect([lireEntier("412 500"), lireEntier(""), lireEntier("3,5"), lireEntier("trois")]).toEqual([412500, null, undefined, undefined]);
  });
});

describe("la fiche Google", () => {
  it("« Prix » copie un prix que Google accepte, jamais deux prix collés ni rien du tout", () => {
    expect(["45 €", "à partir de 90 €", "De 45 à 60 €", "1 200,50 €", "1.200 €", "1 h 30 : 60 €", "120 €/m²", "12.50 €"].map(prixACopier)).toEqual(["45", "90", "45", "1200,50", "1200", "60", "120", "12.50"]);
    expect(prixACopier("Sur devis")).toBe("Sur devis");
  });
  it("les gestes passent l'un après l'autre, et « C'est collé » ne s'éteint plus pendant le précédent", () => {
    const c = ecran("fiche-google.tsx");
    expect(c).toContain('setData(await aSonTour("geste"');
    expect(c).not.toMatch(/disabled=\{occupe\} onClick=\{\(\) => void faire\(\{ action: "colle"/);
  });
});

/**
 * Ce qui demande un navigateur a été suivi en vrai sur le Studio d'essai ; ces lignes empêchent seulement la forme fautive de revenir.
 */
describe("dans le code des écrans", () => {
  it("un double clic ne crée qu'une fiche, et une fiche ne se remet pas à zéro pendant qu'on l'écrit", () => {
    for (const [f, n] of [["tab-biens.tsx", 2], ["tab-carte.tsx", 1], ["tab-realisations.tsx", 1], ["tab-catalogue.tsx", 3], ["catalog-panel.tsx", 1], ["section-library.tsx", 1]] as const)
      expect((ecran(f).match(/if \((?:busy|envoi)\b.*?\) return/g) ?? []).length, f).toBeGreaterThanOrEqual(n);
    expect(ecran("tab-biens.tsx")).not.toMatch(/useEffect\([^;]*\[bien\]\)/);
  });
  it("les gestes de ces écrans passent tous par la même file", () => {
    for (const f of ["tab-biens.tsx", "tab-carte.tsx", "tab-realisations.tsx", "tab-catalogue.tsx", "catalog-panel.tsx", "section-settings.tsx", "tab-boutique.tsx"]) expect(ecran(f), f).toMatch(/useGestes\(/);
    // Un second geste ne se jette plus parce que le premier n'a pas répondu.
    for (const f of ["layout-panel.tsx", "tab-boutique.tsx"]) expect(ecran(f), f).not.toMatch(/if \(busy\) return;\s*setBusy/);
  });
  it("un nuancier et un curseur ne s'enregistrent qu'une fois, le geste fini", () => {
    for (const f of ["section-settings.tsx", "site-edition-panneaux.tsx"]) expect(ecran(f), f).toMatch(/useChoixFini\(/);
    expect(ecran("site-edition-panneaux.tsx")).not.toMatch(/type="color"[^>]*onBlur/);
  });
  it("l'appareil, la page et « Parties de la page » se retrouvent", () => {
    expect(ecran("tab-boutique.tsx")).toMatch(/useGarde\("boutique:appareil"/);
    expect(ecran("tab-boutique.tsx")).toContain('"#parties"');
    expect(ecran("custom-theme-boutique.tsx")).toMatch(/useGarde<\w+>\("site:appareil"/);
    for (const f of ["tab-boutique.tsx", "custom-theme-boutique.tsx"]) expect(ecran(f), f).toContain("lireGarde(clePage)");
  });
  it("un chargement raté se dit, jamais une roue sans fin ni un écran vide", () => {
    for (const f of ["tab-boutique.tsx", "catalog-panel.tsx", "pages-manager.tsx", "style-gallery.tsx"]) expect(ecran(f), f).toMatch(/<Rate |setRate\(/);
    expect(ecran("theme-gallery.tsx")).toContain("!!demosEnEchec ||");
  });
  it("une réponse en retard ne remplace pas ce que le client regarde maintenant", () => {
    expect(ecran("style-gallery.tsx").match(/if \(n !== demande\.current\) return;/g)).toHaveLength(2);
    expect(ecran("relecture-du-site.tsx")).toContain("[pages] = useState(v.google)");
  });
  it("ouvrir une demande n'éteint plus ses propres boutons", () => {
    expect(ecran("site-publication.tsx")).toMatch(/discret = action === "request-read";\s*if \(!discret\) setBusy\(action\)/);
  });
  it("la section décrite à SINA ne s'efface pas quand la souris passe sur la liste", () => {
    const c = ecran("section-library.tsx");
    expect(c).toContain("text={idee} setText={setIdee}");
    expect(c.slice(c.indexOf("function GeneratePane"))).not.toMatch(/useState\(""\)/);
  });
});
