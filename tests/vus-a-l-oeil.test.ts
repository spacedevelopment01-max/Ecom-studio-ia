/**
 * VUS À L'ŒIL, ÉCRAN PAR ÉCRAN (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »). Ce que les contrôles
 * automatiques ne voyaient pas : une phrase d'ouverture décalée du contenu, une grande carte vide, un vrai bouton qui paraissait éteint, « Dans 1 jours ».
 */
import fs from "node:fs";
import { createElement as h, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
import { afficher, ecrire, proprietes } from "./ecran-sans-navigateur";
import { Ligne } from "@/components/ui";
import { angleDeLaStrategie } from "@/lib/syna-agent/angles-v2/chaine";
import { SPACES } from "@/lib/studio-nav";
import { AngleCards } from "@/components/studio/angle-cards";
import { attente } from "@/components/studio/gestion/details";
import { LARGEUR_DE_L_ONGLET } from "@/components/studio/shell";

const lire = (f: string) => fs.readFileSync(f, "utf8"), fr = (x: string) => x;

describe("chaque onglet s'ouvre bien aligné", () => {
  it("la phrase d'ouverture a la largeur de ce que l'onglet montre", () => {
    // Le cadre de chaque onglet : la première largeur centrée que son écran se donne. Marque, Imprimés et Boutique prennent toute la place.
    const cadre: Partial<Record<string, string>> = { publications: "src/components/studio/social-studio.tsx", calendrier: "src/components/studio/social-studio.tsx" }, faux: string[] = [];
    for (const { id } of SPACES) {
      if (id === "pilote") continue;
      const src = lire(cadre[id] ?? `src/components/studio/tab-${id}.tsx`), large = [...src.matchAll(/"[^"\n]*mx-auto[^"\n]*"/g)].map((m) => m[0].match(/max-w-([4-7]xl)/)?.[1]).filter(Boolean);
      const attendu = LARGEUR_DE_L_ONGLET[id]?.replace("max-w-", "") ?? "6xl";
      if (attendu === "none" ? large.length : !large.includes(attendu)) faux.push(`${id} : la phrase est large de ${attendu}, l'onglet de ${large.join(" ou ") || "?"}`);
    }
    expect(faux).toEqual([]);
  });

  it("Produit : la fiche n'est plus étirée à la hauteur des photos, et une fiche sans détail le dit au lieu d'un tableau vide", () => {
    const src = lire("src/components/studio/tab-produit.tsx");
    expect(src).toContain('<Card className="min-w-0 self-start p-5 sm:p-7">');
    expect(src).toMatch(/grid-rows-\[auto_auto_1fr\]/);
    expect(src).toMatch(/facts\.length > 0 \? <div className="hidden grid-cols/);
    expect(src).not.toMatch(/ci-dessus|"En attente"/);
  });

  it("les gestes d'une ligne ne passent à la suivante que s'il n'y a pas la place", () => {
    expect(lire("src/components/studio/contenus-commun.tsx")).toContain("@xl:max-w-72 @xl:justify-end @3xl:max-w-none");
  });

  it("dans le calcul de marge, deux cases côte à côte restent à la même hauteur", () => {
    const src = lire("src/components/studio/gestion/marges.tsx");
    expect(src.match(/className=\{grille \+ CASES_A_NIVEAU\}/g)).toHaveLength(3); expect(src).toContain('CASES_A_NIVEAU = " items-end"'); expect(src).not.toContain("className={grille}");
  });

  it("une ligne de détails qui se replie ne commence jamais par un point", () => {
    // Dans une rangée qui se replie, chaque morceau peut ouvrir la ligne suivante : le point se met au bout de celui d'avant.
    for (const f of ["social-suivi.tsx", "social-studio.tsx", "tab-blog.tsx"]) {
      const rangees = lire(`src/components/studio/${f}`).match(/className="[^"]*flex[^"]*flex-wrap[^"]*text-(?:xs|sm)[^"]*">[\s\S]*?<\/(?:div|span)>\n(?: {8,})<\/|<span className="flex flex-wrap items-center gap-x-1\.5[^\n]*/g) ?? [];
      expect(rangees.length, f).toBeGreaterThan(0);
      expect(rangees.flatMap((r) => r.match(/<span[^>]*>\s*·[^<]*/g) ?? []), f).toEqual([]);
    }
  });

  it("un long texte se lit en entier dans sa case : une adresse collée sur trois lignes n'en fait qu'une, Entrée envoie le formulaire", async () => {
    const e = await afficher(h(function Cadre() { const [v, setV] = useState("5 chemin du Moulin"); return h(Ligne, { "aria-label": "Adresse", value: v, onChange: (x) => setV(x.target.value) }); }));
    const laCase = () => e.un('textarea[aria-label="Adresse"]');
    await ecrire(laCase(), "5 chemin du Moulin\n13100 Aix-en-Provence\r\nFrance");
    expect(laCase().value).toBe("5 chemin du Moulin 13100 Aix-en-Provence France");
    const envoyer = vi.fn(), retenir = vi.fn(), touche = (key: string) => (proprietes(laCase()).onKeyDown as (x: unknown) => void)({ key, nativeEvent: { isComposing: false }, preventDefault: retenir, currentTarget: { form: { requestSubmit: envoyer, querySelector: () => null } } });
    touche("a"); expect(envoyer).not.toHaveBeenCalled(); touche("Enter"); expect(envoyer).toHaveBeenCalledTimes(1); expect(retenir).toHaveBeenCalledTimes(1);
    await e.fermer();
    // Une phrase, une adresse, un horaire, le détail d'un produit : aucune de ces cases ne coupe plus ce qu'on y a écrit.
    const activite = lire("src/components/studio/tab-activite.tsx");
    for (const x of ["act-name", "act-area", "act-address", "act-hours"]) expect(activite, x).toContain(`<Ligne id="${x}"`);
    for (const f of ["tab-activite", "tab-produit"]) expect(lire(`src/components/studio/${f}.tsx`), f).toMatch(/<Ligne value=\{f\.label\}[\s\S]*<Ligne value=\{f\.value\}/);
    expect(lire("src/components/studio/tab-marque.tsx")).toMatch(/"Votre phrase", "Your line"\)\}><Ligne /);
    expect(lire("src/components/studio/gestion/champs.tsx")).toContain('type === "text" ? <Ligne {...props} />');
  });

  it("SINA ouverte à côté, les gestes d'un rendez-vous passent sous le nom du client au lieu de l'écraser", () => {
    const src = lire("src/components/studio/tab-rendez-vous.tsx");
    expect(src).toMatch(/className="@container grid[^"]*">\s*<h4/); expect(src).toMatch(/@3xl:grid-cols-\[7rem_minmax\(0,1fr\)_auto\][^"]*" data-rdv-booking/); expect(src).not.toMatch(/sm:grid-cols-\[7rem_1fr_auto\]/);
  });

  it("en anglais, aucun espace devant les deux-points ; en français, ils ne passent pas à la ligne", () => {
    const fautes = fs.globSync("src/{components,app}/**/*.tsx").flatMap((f) => [...lire(f).matchAll(/\{t\("(?:[^"\\]|\\.)*[^"!?:.… ]", "(?:[^"\\]|\\.)*"\)\}(?:<\/(?:b|strong)>)? :(?= ?(?:<\/|\{|<code|<span|<strong))/g)].map((m) => `${f} : ${m[0].slice(0, 90)}`));
    expect(fautes).toEqual([]);
  });

  it("un guillemet ne quitte jamais son mot pour ouvrir la ligne suivante", () => {
    // Les phrases passées par `t` s'en occupent seules (i18n.tsx) ; ici, celles écrites directement dans la page.
    const fautes = fs.globSync("src/components/studio/**/*.tsx").flatMap((f) => lire(f).split("\n").flatMap((l, i) => [...l.matchAll(/« \{(?:[^{}]|\{[^{}]*\})*\} »/g)].filter((m) => l.slice(0, m.index).split("`").length % 2 === 1).map(() => `${f}:${i + 1}`)));
    expect(fautes).toEqual([]);
  });

  it("un interrupteur garde sa forme à côté d'un long texte", () => {
    const src = lire("src/components/ui.tsx"), corps = src.slice(src.indexOf("export function Toggle("), src.indexOf("export function Progress("));
    expect(corps).toMatch(/role="switch"[^\n]*relative h-6 w-11 shrink-0 /); expect(corps).toContain('<span className="min-w-0">{label}</span>');
  });

  it("une barre « Enregistrer » ne suit la page que s'il y a quelque chose à enregistrer, et rien ne dépasse dessous dans une fenêtre", () => {
    expect(lire("src/components/studio/tab-activite.tsx")).toContain('className={cx(dirty && "sticky bottom-[var(--ss-bas,12px)] z-10"');
    expect(lire("src/components/studio/gestion/entreprise.tsx")).toContain('className={cx(change && "sticky bottom-[var(--ss-bas,12px)] z-10"');
    // Dans une fenêtre, la barre va jusqu'au bord : son retrait est celui de la fenêtre (p-5, puis sm:p-7).
    const fautes = fs.globSync("src/components/studio/**/*.tsx").flatMap((x) => [...lire(x).matchAll(/className="sticky [^"]*-mx-5[^"]*border-t[^"]*"/g)].filter((m) => !m[0].includes("-bottom-5") || !m[0].includes("sm:-bottom-7")).map((m) => `${x} : ${m[0]}`));
    expect(fautes).toEqual([]);
  });

  it("Prestations et horaires au téléphone : la durée et le prix disent leur unité, et rien ne sort de la fenêtre", () => {
    const src = lire("src/components/studio/prestations-editor.tsx");
    expect(src).toContain('unite="min"'); expect(src).toContain('unite="€"'); expect(src).toMatch(/<div className="grid grid-cols-\[minmax\(0,1fr\)\] gap-5" data-prestations-editor/);
    expect(lire("src/components/studio/horaires-editeur.tsx")).toContain("flex min-w-0 flex-1 basis-72 flex-wrap");
  });

  it("la flèche des listes est dans la case", () => {
    const css = lire("src/app/globals.css"), regle = css.match(/^select:not\(\.appearance-none, \[multiple\], \[size\]\) \{([^}]*)\}/m)?.[1] ?? "";
    expect(regle).toMatch(/appearance: none/); expect(regle).toMatch(/padding-right: 2rem/); expect(regle).toMatch(/right \.7rem center/);
  });
});

it("un angle en réserve est pâli, jamais son bouton « Prendre plutôt celui-ci »", () => {
  const strategies = JSON.parse(lire("tests/fixtures/angles-v2-rejeu/havane-strategies.json")) as Parameters<typeof angleDeLaStrategie>[0][], list = strategies.map(angleDeLaStrategie);
  const html = ["v2", undefined].map((methode) => renderToStaticMarkup(h(AngleCards, { angles: { methode, list, chosen: list[0].id, shown: [], recommendedId: null, recommendation: "", sourceCount: 0 } as never, busy: false, onChoose: () => {}, onChange: () => {} }))).join("");
  const boutons = [...html.matchAll(/data-angle-changer="[^"]+"/g)];
  // Les deux cartes : celle d'aujourd'hui et celle des anciens projets.
  expect(boutons).toHaveLength(4);
  // Les éléments ouverts autour de chaque bouton : aucun n'est pâli.
  for (const b of boutons) {
    const pile: string[] = [];
    for (const m of html.slice(0, b.index).matchAll(/<(\/?)([a-z0-9]+)([^>]*?)(\/?)>/g)) { if (m[1]) pile.pop(); else if (!m[4] && !["img", "br", "input", "path", "circle", "line"].includes(m[2])) pile.push(m[3]); }
    expect(pile.filter((x) => /(^|[ "])opacity-60[ "]/.test(x))).toEqual([]);
  }
  // Le reste de l'angle, lui, reste pâli : son titre, ses lignes, son détail.
  expect((html.match(/opacity-60/g) ?? []).length).toBeGreaterThanOrEqual(8);
});

describe("un seul jour, un seul mot, une seule heure", () => {
  it("un devis d'hier se dit « hier »", () => {
    const d = (date: string) => ({ type: "devis", date, echeance: date }) as never;
    expect(attente(fr, d("2026-12-23"), "2026-12-24")).toBe("Émis hier, toujours sans réponse.");
    expect(attente(fr, d("2026-12-20"), "2026-12-24")).toBe("Émis il y a 4 jours, toujours sans réponse.");
  });
  it("aucun écran n'écrit « 1 heures », « 1 réponses » ou « Dans 1 jours »", () => {
    expect(lire("src/components/studio/tab-atelier.tsx")).toContain('m.dansJours === 1 ? t("C\'est demain"');
    // Un nombre écrit juste devant un pluriel, dans une phrase française, sans aucun accord prévu sur la ligne.
    const restes: string[] = [], sur = /(\$\{(?:a\.words|words|p\.delai|data\.fiche\.length|est\.posts|r\.capacity|age)\}) (mots|heures|réponses|publications|couverts|jours)\b/;
    for (const f of ["studio/tab-blog.tsx", "studio/project-constellation.tsx", "studio/social-create.tsx", "studio/tab-rendez-vous.tsx", "rdv/reserver.tsx", "admin.tsx"]) lire(`src/components/${f}`).split("\n").forEach((l, i) => { if (sur.test(l)) restes.push(`${f}:${i + 1}`); });
    expect(restes).toEqual([]);
  });
});
