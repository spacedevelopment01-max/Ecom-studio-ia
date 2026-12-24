/**
 * LES PETITS MANQUES (24 décembre 2026, « trouver et corriger tous ce genre de défauts ») : ce que le Studio montrait, gardait ou promettait sans qu'aucun
 * geste ne permette de le changer. De vrais écrans, sans navigateur ; aucune IA, aucun réseau.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/fichiers", useSearchParams: () => new URLSearchParams(), useParams: () => ({}), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
import { afficher, cliquer, ecrire, pause, proprietes, toutFermer } from "./ecran-sans-navigateur";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Button } from "@/components/ui";
import { ChoixDossier, type FolderView } from "@/components/studio/tab-fichiers";
import { saisieEnClair } from "@/lib/saisie-en-clair";
import { addWordingRule, loadWordingRules } from "@/lib/client-wording";
import { startTools } from "@/lib/syna-agent/tools/start";
import { account, project } from "./conversation209-fixtures";
import fs from "node:fs";

afterEach(toutFermer);
const lire = (f: string) => fs.readFileSync(f, "utf8");

describe("ce qu'un geste permet enfin", () => {
  it("un second appui pendant que le bouton travaille ne refait pas le geste", async () => {
    let fois = 0;
    const Essai = ({ occupe }: { occupe: boolean }) => createElement(Button, { loading: occupe, onClick: () => void fois++ }, "Envoyer");
    const e = await afficher(createElement(Essai, { occupe: false }));
    await cliquer(e.bouton("Envoyer"));
    await e.redessiner(createElement(Essai, { occupe: true }));
    await cliquer(e.bouton("Envoyer")); await cliquer(e.bouton("Envoyer"));
    expect(fois).toBe(1);
    expect(renderToString(createElement(Button, { loading: true, type: "submit" }, "Envoyer"))).toMatch(/aria-disabled="true"[^>]*type="button"|type="button"[^>]*aria-disabled="true"/);
  });

  it("un fichier rangé sort de son dossier, sans avoir à le glisser", async () => {
    const dossiers = [{ id: "a", name: "Atelier", parentId: null, system: false, key: null, count: 1 }] as unknown as FolderView[], vers: (string | null)[] = [];
    const e = await afficher(createElement(ChoixDossier, { folders: dossiers, actuel: "a", onChoix: (x: string | null) => void vers.push(x) }));
    expect(e.eteint(e.bouton(/^Atelier/))).toBe(true);
    await cliquer(e.bouton("Aucun dossier"));
    expect(vers).toEqual([null]);
    // Une recherche mêle des fichiers de partout : aucun endroit n'est « déjà le sien ».
    await e.redessiner(createElement(ChoixDossier, { folders: dossiers, onChoix: (x: string | null) => void vers.push(x) }));
    expect(e.eteint(e.bouton("Aucun dossier"))).toBe(false);
    await pause();
  });

  it("l'étoile des préférées se pose et s'enlève depuis la fiche d'une image", () => {
    const s = lire("src/components/studio/asset-viewer.tsx");
    expect(s).toContain('changer("prefere", { starred: !a.starred }');
  });

  it("SINA oublie une consigne quand le client change d'avis, et dit ce qu'elle retient encore", async () => {
    const pid = project(await account()) as string, outil = startTools.find((x) => x.name === "client.wording")!, ctx = { projectId: pid } as any;
    addWordingRule(pid, { avoid: "chronographe", use: "montre" });
    expect(await outil.run(ctx, { avoid: "horloge", oublier: true })).toMatchObject({ ok: false, hint: expect.stringContaining("chronographe") });
    expect(await outil.run(ctx, { avoid: "Chronographe", oublier: true })).toMatchObject({ ok: true });
    expect(loadWordingRules(pid)).toEqual([]);
    expect(await outil.run(ctx, { avoid: "horloge" })).toMatchObject({ ok: false });
    // Et lui-même, sans passer par elle : « Effacer », à côté de chaque mot, dans « Ce que SINA sait de toi ».
    expect(lire("src/components/studio/project-dashboard.tsx")).toContain("body: { avoid: mot.avoid, remove: true }");
  });

  it("au Catalogue comme sur la fiche du produit, « 0,5 L » est une taille, pas deux ; et corriger d'anciennes tailles coupées compte comme un changement", () => {
    const catalogue = lire("src/components/studio/tab-catalogue.tsx");
    expect(catalogue).toContain("apres = valeursSaisies(texte).filter(");
    // Écrites à la suite, « 0 » et « 5 L » ressemblaient à « 0,5 L » : la correction passait pour rien.
    expect(catalogue).toContain("JSON.stringify(apres) === JSON.stringify(avant)");
  });

  it("un devis sans client et une boutique sans identifiant ne se disent pas pareil", () => {
    const refus = (path: string[]) => saisieEnClair([{ code: "too_small", origin: "string", minimum: 1, message: "Too small", path }]).toLowerCase();
    expect(refus(["valeur", "clientId"])).toContain("client");
    expect(refus(["valeur", "clientId"])).not.toContain("application");
    expect(refus(["clientId"])).toContain("identifiant de l'application");
  });

  it("la première photo d'une réalisation se choisit : on la voit en grand", () => {
    const s = lire("src/components/studio/tab-realisations.tsx");
    expect(s).toContain("j === i - 1 ? p : j === i ? f.photos[i - 1] : x");
    expect(s).toContain("Mettre avant");
  });

  it("le site d'un prestataire ne propose ni panier, ni collection, ni fiche produit dans sa liste de pages", () => {
    const s = lire("src/components/studio/tab-boutique.tsx"), i = s.indexOf("...(isServices ? [] : [");
    expect(i).toBeGreaterThan(0);
    for (const p of ['path: "/cart"', 'path: "/collections/all"', "path: `/products/${cur.product.handle}`"]) expect(s.slice(i, i + 700), p).toContain(p);
  });

  it("un refus sur une publication nomme le champ, et l'angle qui manque se cherche là où il est", () => {
    for (const [champ, dit] of [["horizonDays", "jours préparés d'avance"], ["paidCapEurWeek", "plafond de la semaine"], ["editorial", "contenu de la publication"], ["musique", "musique"]] as const) expect(saisieEnClair([{ code: "too_small", origin: "string", minimum: 4, message: "Too small", path: [champ] }]).toLowerCase()).toContain(dit);
    expect(lire("src/lib/marketing-strategy/index.ts")).toContain("Il se choisit avec SINA, dans l'onglet Angles, ou dans le menu");
  });

  it("un refus dans Connexions, Fichiers ou les imprimés nomme le champ", () => {
    for (const [champ, dit] of [["shop", "adresse de la boutique"], ["clientSecret", "secret de l'application"], ["folderId", "dossier"], ["positioning", "positionnement"]] as const) expect(saisieEnClair([{ code: "too_small", origin: "string", minimum: 4, message: "Too small", path: [champ] }]).toLowerCase()).toContain(dit);
  });

  it("un message à l'assistance refusé, ou commencé, attend encore quand la page est rouverte ; envoyé, il s'efface", async () => {
    const { SupportPanel } = await import("@/components/support-panel"), envois: { subject?: string; jobId?: string }[] = [];
    vi.stubGlobal("fetch", async (_: string, o?: { method?: string; body?: string }) => {
      if (o?.method !== "POST") return Response.json({ tickets: [], creations: [{ id: "abc-123", nom: "Vidéo pour Instagram", projet: "Essai", le: 1, ratee: true }] });
      const b = JSON.parse(o.body!); envois.push(b); return b.jobId ? Response.json({ error: "Tâche introuvable." }, { status: 404 }) : Response.json({ ok: true });
    });
    const remplir = async (e: Awaited<ReturnType<typeof afficher>>, l: string[]) => { const c = e.tous("form input,form textarea"); for (const [k, v] of l.entries()) await ecrire(c[k], v); };
    // La création dont il parle se choisit dans la liste des siennes ; avant, on lui demandait une « référence de tâche » qu'aucun écran ne montre.
    const creation = (e: Awaited<ReturnType<typeof afficher>>) => e.tous("form select")[1], lu = (e: Awaited<ReturnType<typeof afficher>>) => [...e.tous("form input,form textarea").map((x) => x.value), proprietes(creation(e)).value];
    let e = await afficher(createElement(SupportPanel)); await pause(5);
    await remplir(e, ["Ma vidéo ne part pas", "Elle reste à moitié."]); await ecrire(creation(e), "abc-123"); await cliquer(e.bouton("Enregistrer ma demande")); await pause(5);
    expect(envois).toHaveLength(1);
    await e.fermer(); e = await afficher(createElement(SupportPanel)); await pause(5);
    expect(lu(e)).toEqual(["Ma vidéo ne part pas", "Elle reste à moitié.", "abc-123"]);
    await ecrire(creation(e), ""); await cliquer(e.bouton("Enregistrer ma demande")); await pause(5);
    expect(envois[1]).toMatchObject({ subject: "Ma vidéo ne part pas" }); expect(envois[1].jobId).toBeUndefined();
    await e.fermer(); e = await afficher(createElement(SupportPanel)); await pause(5);
    expect(lu(e)).toEqual(["", "", ""]);
    vi.unstubAllGlobals();
  });

  it("une demande commencée attend aussi quand la page est rechargée, une journée ; envoyée, elle s'efface", async () => {
    // Une page rechargée : le code repart de zéro, l'appareil se souvient.
    const page = async () => {
      vi.resetModules(); const { useEnCours } = await import("@/components/studio/publications-commun");
      const Champ = () => { const [{ mot = "" }, noter, oublier] = useEnCours<{ mot: string }>("p1:essai"); return createElement("div", null, createElement("input", { "aria-label": "Mot", value: mot, onChange: (x: { target: { value: string } }) => noter({ mot: x.target.value }) }), createElement("button", { type: "button", onClick: () => oublier() }, "Envoyer")); };
      const e = await afficher(createElement(Champ)); await pause(5); return e;
    };
    let e = await page(); await ecrire(e.champ("Mot"), "un bleu plus doux"); await e.fermer();
    e = await page(); expect(e.champ("Mot").value).toBe("un bleu plus doux");
    await cliquer(e.bouton("Envoyer")); await e.fermer();
    e = await page(); expect(e.champ("Mot").value).toBe("");
    await ecrire(e.champ("Mot"), "hier"); await e.fermer();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 25 * 3_600_000 });
    e = await page(); expect(e.champ("Mot").value).toBe(""); vi.useRealTimers();
  });

  it("l'onglet Boutique n'affiche jamais l'ancien aperçu en attendant de savoir que SINA a monté son site", () => {
    const s = lire("src/components/studio/tab-boutique.tsx"), attente = s.indexOf("if (!theme || chargeSite || (!theme.current && chargeDessins)) return");
    expect(s).toContain("loading: chargeSite } = useApi<CustomThemeInfo>(`/api/projects/${id}/custom-theme/info`)");
    // Après le site de SINA, avant tout ce qui vient de l'ancien thème.
    expect(attente).toBeGreaterThan(s.indexOf("return <CustomThemeBoutique")); expect(attente).toBeLessThan(s.indexOf("if (!theme.current)\n    return ("));
  });
});
