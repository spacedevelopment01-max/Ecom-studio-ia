/**
 * AU TÉLÉPHONE, UNE CASE SE LIT EN ENTIER ET LA PAGE NE BOUGE PAS (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »).
 * Une case d'une ligne montre une trentaine de lettres sur un téléphone de 360 points : le client écrivait une phrase sans en voir le début, et l'aide écrite en gris
 * se coupait au milieu d'un mot. Et l'iPhone agrandit toute la page quand on touche une case écrite en moins de 16 points.
 */
import fs from "node:fs";
import { createElement as h, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
import { afficher, ecrire, geste, proprietes } from "./ecran-sans-navigateur";
import { coupable, Ligne } from "@/components/ui";
import { ScenarioVideo, type ScenarioLu } from "@/components/studio/scenario-video";
import { decalageDansLEcran, hauteurDansLEcran } from "@/components/studio/dans-l-ecran";
import { parseSocialAsk } from "@/lib/social-v2/intent";

const lire = (f: string) => fs.readFileSync(f, "utf8"), ecrans = fs.globSync("src/components/**/*.tsx").filter((f) => !/components\/home\//.test(f));
/** Les cases d'une ligne d'un écran (`<Input`, `<input`), leur balise entière. */
const cases = (src: string): string[] => [...src.matchAll(/<(?:Input|input)\b/g)].map((m) => {
  let i = m.index + m[0].length, n = 0;
  for (; i < src.length; i++) { if (src[i] === "{") n++; else if (src[i] === "}") n--; else if (src[i] === ">" && !n && src[i - 1] !== "=") break; }
  return src.slice(m.index, i);
}).filter((x) => !/type="(?!text|search)/.test(x));

describe("une phrase s'écrit dans une case qui s'agrandit", () => {
  it("aucune case d'une ligne n'accepte une phrase : seulement un nom, une adresse courte, un lien, une recherche", () => {
    const permis = /id="(?:ex-sup|rc-sup|c-nom|moi-nom|cname|blog-slug|nom-dossier)"|value=\{d\.(?:vendor|productType)\}|type=\{(?:type|k === "email")|inputMode="url"/;
    const longues = ecrans.flatMap((f) => cases(lire(f)).filter((x) => Number(/maxLength=\{(\d+)\}/.exec(x)?.[1] ?? 0) >= 100 && !permis.test(x)).map((x) => `${f} : ${x.replace(/\s+/g, " ").slice(0, 110)}`));
    expect(longues, "prendre <Ligne> (src/components/ui.tsx)").toEqual([]);
  });

  it("l'aide écrite en gris tient dans la case d'un téléphone étroit", () => {
    // Trente lettres : ce que montre une case dans une carte, sur un écran de 360 points. Une adresse technique de l'administration n'est pas une phrase.
    const trop = ecrans.flatMap((f) => cases(lire(f)).flatMap((x) => { const p = /placeholder=(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*")/.exec(x)?.[1] ?? ""; return [...p.matchAll(/"((?:[^"\\]|\\.)*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2]).filter((t) => t.length > 30 && !/^https?:/.test(t)).map((t) => `${f} : « ${t} »`); }));
    expect(trop).toEqual([]);
    expect(lire("src/app/globals.css")).toContain("input:placeholder-shown { text-overflow: ellipsis; }");
  });

  it("la touche Entrée suit le bouton d'envoi : éteint, il la retient", async () => {
    const e = await afficher(h(function Cadre() { const [v, setV] = useState(""); return h(Ligne, { "aria-label": "Demande", value: v, onChange: (x) => setV(x.target.value) }); }));
    const envoyer = vi.fn(), entree = (eteint: boolean) => (proprietes(e.un('textarea[aria-label="Demande"]')).onKeyDown as (x: unknown) => void)({ key: "Enter", nativeEvent: { isComposing: false }, preventDefault() {}, currentTarget: { form: { requestSubmit: envoyer, querySelector: () => ({ disabled: eteint }) } } });
    entree(true); expect(envoyer).not.toHaveBeenCalled(); entree(false); expect(envoyer).toHaveBeenCalledTimes(1);
    await e.fermer();
  });

  it("une case que personne ne suit (elle ne s'enregistre qu'en la quittant) s'agrandit aussi pendant qu'on écrit", () => {
    const ui = lire("src/components/ui.tsx");
    expect(ui).toContain('el.addEventListener("input", fit);');
    // Et quand la taille du texte change pendant que l'écran est ouvert : la dernière ligne se lisait coupée jusqu'à la page suivante.
    expect(ui).toContain('taille?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-texte"] });');
    expect(ui).toContain('document.fonts?.addEventListener?.("loadingdone", fit);');
    // Une seule façon de faire : plus aucun écran ne règle la hauteur d'une zone de son côté.
    expect(ecrans.filter((f) => !f.endsWith("components/ui.tsx") && /style\.height = `\$\{\w+\.scrollHeight/.test(lire(f)))).toEqual([]);
    expect(lire("src/components/studio/tab-catalogue.tsx")).toContain('<Ligne defaultValue={d.categories.join(", ")}');
  });

  it("vidéo : un mouvement tout fait se choisit dans une liste, et se corrige à la main", async () => {
    const vu: ScenarioLu[] = [], depart: ScenarioLu = { scenes: [{ title: "", still: "Le produit", motion: "Rapprochement lent" }], cta: "" };
    const e = await afficher(h(ScenarioVideo, { scenario: depart, ambiance: true, onChange: (s) => void vu.push(s), corriger: async () => {} }));
    const mouvements = e.un('select[aria-label="Choisir un mouvement tout fait"]');
    expect(mouvements.textContent).toContain("Travelling latéral"); expect(mouvements.textContent).not.toContain("Tour autour du produit");
    mouvements.value = "Travelling latéral"; await geste(mouvements, "onChange");
    await ecrire(e.un("textarea[data-video-scene-motion]"), "Rapprochement lent, puis arrêt sur l'étiquette");
    expect(vu.map((s) => s.scenes[0].motion)).toEqual(["Travelling latéral", "Rapprochement lent, puis arrêt sur l'étiquette"]);
    await e.fermer();
  });
});

describe("au doigt, la page ne s'agrandit pas toute seule", () => {
  it("chaque case s'écrit en 16 points au moins, même les plus petites", () => {
    const css = lire("src/app/globals.css"), regle = /@media \(pointer: coarse\) \{\s*:is\(input:not\([^{]*\{ font-size: 16px; \}\s*html\[data-texte="large"\][^{]*\{ font-size: 18px; \}\s*\}/;
    expect(css).toMatch(regle);
    // Une taille imposée (« ! ») passerait devant la règle : elle se remet elle-même à 16 points au doigt.
    const imposees = ecrans.flatMap((f) => [...lire(f).matchAll(/<(?:Input|input|Ligne|Textarea|textarea|Select|select)\b[^<]*?!text-(?:xs|sm|\[1[0-5])[^<]*/g)].map((m) => m[0]).filter((x) => !x.includes("pointer-coarse:!text-base")).map((x) => `${f} : ${x.slice(0, 90)}`));
    expect(imposees).toEqual([]);
    expect(lire("src/components/ui.tsx")).toContain("!text-sm !leading-snug pointer-coarse:!text-base");
    for (const f of ["src/components/syna/syna.css", "src/components/studio/syna-shell.css"]) expect(lire(f), f).toContain("max(16px, var(--sy-text))");
  });
});

describe("une petite fenêtre accrochée à son bouton se voit en entier", () => {
  it("elle rentre dans l'écran, à gauche comme à droite", () => {
    // La liste des plateformes, vue le 24 décembre 2026 sur un téléphone de 360 points : de -87 à 215.
    expect(decalageDansLEcran(-87, 215, 8, 352)).toBe(95);
    expect(decalageDansLEcran(100, 420, 8, 352)).toBe(-68);
    expect(decalageDansLEcran(20, 300, 8, 352)).toBe(0);
    expect(decalageDansLEcran(-40, 400, 8, 352), "plus large que la place : son début d'abord").toBe(48);
  });
  it("trop haute, elle défile au lieu de passer sous la barre du bas", () => {
    expect(hauteurDansLEcran(373, 460, 715)).toBe(334);
    expect(hauteurDansLEcran(373, 200, 715)).toBeNull();
    expect(hauteurDansLEcran(650, 460, 715), "bouton tout en bas : assez pour lire, la page défile").toBe(200);
    expect(hauteurDansLEcran(59, 400, 240, 120), "dans l'en-tête, qui ne défile pas").toBe(173);
  });
  it("au doigt, rien n'attend le passage d'une souris pour se montrer", () => {
    const caches = ecrans.flatMap((f) => [...lire(f).matchAll(/["`][^"`]*(?<!:)opacity-0[^"`]*hover:opacity-100[^"`]*["`]/g)].map((m) => m[0]).filter((x) => !x.includes("pointer-coarse:opacity-100")).map((x) => `${f} : ${x.slice(0, 100)}`));
    expect(caches).toEqual([]);
  });
  it("la liste des plateformes et le volet des animations s'y tiennent", () => {
    expect(lire("src/components/studio/platform-picker.tsx")).toMatch(/liste = useDansLEcran<HTMLUListElement>\(open\)[\s\S]*<ul ref=\{liste\} role="listbox"/);
    expect(lire("src/components/studio/tab-boutique.tsx")).toMatch(/volet = useDansLEcran<HTMLDivElement>\(open && !dansLesOutils\)[\s\S]*<div ref=\{volet\}/);
  });
});

it("un bouton au long texte passe à la ligne au lieu d'élargir sa fenêtre", () => {
  // « Proposer les annonces dans cette langue » poussait les cases de « Campagne » contre le bord d'un téléphone de 360 points.
  const css = lire("src/app/globals.css"), ui = lire("src/components/ui.tsx");
  expect(css).toMatch(/\.bouton \{ min-width: fit-content; max-width: 100%;/);
  expect(css).toContain(".bouton:is(.flex-1, .grow, .w-full) { min-width: 0; }");
  for (const [taille, haut] of [["sm", "2rem"], ["md", "2.5rem"], ["lg", "3rem"]]) { expect(css).toContain(`.bouton-${taille} { min-height: ${haut};`); expect(ui).toContain(`${taille}: "bouton-${taille} `); }
  expect(/const btnBase = "([^"]*)"/.exec(ui)?.[1]).toMatch(/^bouton (?!.*whitespace-nowrap)/);
});

it("un curseur ne dépasse pas de sa carte", () => {
  expect(lire("src/app/globals.css")).toContain('input[type="range"] { min-width: 0; max-width: 100%; }');
  expect(lire("src/components/studio/social-studio.tsx")).toContain('<input type="range" className="w-full" min={0} max={100} step={5}');
});

it("une fenêtre ne s'élargit pas avec le plus long de ses textes", () => {
  // Le nom d'un produit un peu long poussait la fenêtre d'une photo à 404 points sur un écran de 360 : « Supprimer » s'y lisait coupé.
  expect(lire("src/app/globals.css")).toMatch(/\[role="dialog"\] :is\(\.grid:not\(\.flex > \*, \.inline-flex > \*\), \.flex > \.grid\.min-w-0\):not\([^{]*\{ grid-template-columns: minmax\(0, 1fr\); \}/);
});

it("le titre de l'onglet se lit en entier sur un téléphone étroit", () => {
  // « Publicati… » à 360 points : quatre boutons ronds lui laissaient 94 points. Au plus étroit, le guide passe dans le menu « … ».
  const css = lire("src/components/studio/syna-shell.css");
  const fin = css.slice(css.lastIndexOf("@container (max-width: 385px)"));
  for (const x of [".syna-ui[data-syna-mode] .ss-h1 { font-size: 17px; }", ".syna-ui[data-syna-mode] .ss-tools { gap: 4px; }", "@container (max-width: 345px) { .syna-ui[data-syna-mode] .ss-tools .tuto-bouton { display: none; } }"]) expect(fin, x).toContain(x);
  // Aucune règle d'affichage ne repasse après elles.
  expect(fin.match(/\.ss-h1/g)).toHaveLength(1);
  expect(lire("src/components/studio/shell.tsx")).toContain("<TutorialsMenuLink");
});

it("dans la barre du bas, le nom de l'onglet ouvert n'est jamais coupé", () => {
  // « Publicatio… » en grande taille à 360 points : quatre parts égales, sans regarder le mot.
  const css = lire("src/components/studio/syna-shell.css"), onglet = /\.syna-ui \.ss-tab \{([^}]*)\}/.exec(css)![1];
  expect(onglet).toContain("min-width: max-content"); expect(css).toMatch(/\.ss-tabbar > \* \{ flex: 1 1 0; \}/);
});

describe("un nom se lit en entier", () => {
  it("un texte qui finit par « … » est un choix, jamais un oubli", () => {
    // Sur un téléphone, rien ne montre la fin d'un texte coupé. Seuls le sont : une adresse technique ou un lien, une case du calendrier du mois, l'imitation d'un
    // résultat de Google ou d'une publication, une barre toujours visible, et ce qui se lit en entier juste à côté.
    const choisis: Record<string, number> = { "admin.tsx": 1, "ad-editor.tsx": 1, "panels.tsx": 1, "brand-boards.tsx": 1, "custom-theme.tsx": 1, "dessins-du-site.tsx": 1, "element-designe.tsx": 1, "relecture-du-site.tsx": 1, "section-settings.tsx": 2, "shell.tsx": 3, "sina-conversation.tsx": 1, "sina-parcours.tsx": 1, "social-autopilot.tsx": 1, "social-calendrier.tsx": 2, "social-studio.tsx": 1, "theme-demo-viewer.tsx": 2 };
    const vus = Object.fromEntries(ecrans.filter((f) => !/landing-client|files-sorter/.test(f)).map((f) => [f.split("/").pop()!, (lire(f).match(/\btruncate\b/g) ?? []).length] as const).filter(([, n]) => n));
    expect(vus).toEqual(choisis);
  });
  it("un nom de fichier passe à la ligne après un trait ou un point, et laisse la croix de la fenêtre à sa place", () => {
    const rendu = (x: string) => renderToStaticMarkup(h("i", null, coupable(x)));
    expect(rendu("24_article_eclairage.webp")).toBe("<i>24_<wbr/>article_<wbr/>eclairage.<wbr/>webp</i>"); expect(rendu("Rendez-vous de demain")).toBe("<i>Rendez-vous de demain</i>");
    expect(lire("src/components/ui.tsx")).toContain('<h2 className="min-w-0 font-display text-2xl [overflow-wrap:anywhere]">{coupable(title)}</h2>');
  });
  it("ce que SINA propose de lui demander se lit en entier, même la phrase la plus longue", () => {
    const src = lire("src/components/studio/sina-conversation.tsx"), ici = src.slice(src.indexOf("export function SinaIci"), src.indexOf("data-sina-ici") + 900);
    expect(ici).not.toMatch(/truncate|className="h-8 max-w-full/); expect(ici).toContain("el.style.height = `${premiere.offsetHeight}px`");
  });
  it("Blog : les deux boutons d'une idée d'article passent l'un sous l'autre au lieu de sortir de la carte", () => {
    const src = lire("src/components/studio/tab-blog.tsx"); expect(src).toContain('<span className="flex min-w-0 flex-wrap gap-2">');
    expect(ecrans.filter((f) => /className="[^"]*\bflex shrink-0 flex-wrap\b/.test(lire(f)))).toEqual([]);
  });
});

it("téléphone couché : la conversation prend la hauteur, et le menu « … » reste au-dessus de la barre du bas", () => {
  // À 360 points de haut, SINA ne montrait qu'une ligne de la conversation, et « Déconnexion » se cachait sous la barre.
  const css = lire("src/components/studio/syna-shell.css"), couche = css.slice(css.indexOf("@media (max-height: 480px) and (max-width: 1023px)"));
  expect(couche).toContain(".ss-panel.is-overlay :is([data-syna-journey], [data-sina-ici]) { display: none; }"); expect(couche).toContain("[data-sina-saisie] > textarea { flex: 1 1 0;");
  // La barre du bas passait devant la case où l'on écrit.
  expect(couche).toContain("body:has(.syna-ui .ss-panel.is-overlay:not([hidden])) .syna-ui :is(.ss-tabbar, .ss-cmd-zone) { display: none; }");
  const shell = lire("src/components/studio/shell.tsx");
  // Le suivi, les notifications, le menu : chaque petite fenêtre de l'en-tête se mesure à l'écran.
  expect(shell.match(/useDansLEcran<HTMLDivElement>\(open, 120\)/g)).toHaveLength(3); expect(shell.match(/<div ref=\{fenetre\}/g)).toHaveLength(3);
  expect(lire("src/components/studio/dans-l-ecran.ts")).toContain('".ss-cmd-zone, .ss-tabbar"');
});

it("la fenêtre de SINA garde sa largeur, quels que soient la taille du texte et l'affichage", () => {
  // En grande taille à 360 points, « une mémoire pour tout le Studio » l'élargissait : la zone d'écriture et les messages passaient sous le bord droit.
  const css = lire("src/components/studio/syna-shell.css");
  expect(css).toMatch(/\.syna-ui \.ss-panel \{ display: grid; grid-template: auto minmax\(0, 1fr\) \/ minmax\(0, 1fr\);/); expect(css).toMatch(/\.syna-ui \.ss-custom \{[^}]*grid-template: auto minmax\(0, 1fr\) auto \/ minmax\(0, 1fr\);/);
  // Aucune autre règle ne redonne une colonne à la largeur de son contenu.
  for (const f of ["syna-shell.css", "syna-focus.css"]) for (const m of lire(`src/components/studio/${f}`).matchAll(/([^{}]*\.ss-panel(?:\.is-\w+)?[^{}\w-]*)\{([^}]*)\}/g)) expect(m[2], m[1].trim()).not.toMatch(/grid-template-columns:\s*(?:auto|1fr|max-content)/);
  // Faute de place, sa petite phrase s'efface en entier ; et le nom de l'étape reste sur sa ligne tant que les traits peuvent se resserrer.
  expect(css).toContain('@container tete-sina (max-width: 325px) { .syna-ui[data-syna-text="large"] .ss-panel-mark .sy-small { display: none; } }'); expect(lire("src/components/studio/sina-conversation.tsx")).toContain("min-w-[4.5rem] shrink-[100000]");
});

it("dans une annonce remplie, chaque case dit encore ce qu'elle est", () => {
  const src = lire("src/components/studio/ad-campaigns.tsx");
  for (const nom of ["À qui parle cette annonce", "La première phrase", "Le texte", "Le titre", "La petite ligne dessous", "Le bouton"]) expect(src, nom).toContain(`t("${nom}"`);
});

it("l'exemple donné pour préparer ses publications est compris tel quel", () => {
  const src = lire("src/components/studio/social-studio.tsx");
  for (const [mots, exemple] of [["fr", "3 publications par jour pendant 30 jours"], ["en", "3 posts a day for 30 days"]] as const) {
    expect(src, mots).toContain(exemple);
    expect(parseSocialAsk(exemple), mots).toMatchObject({ days: 30, perDay: 3, notes: [] });
  }
});

it("régler ses prestations et ses heures : chaque case garde sa place, avec ou sans rendez-vous déjà pris", () => {
  // Sans corbeille (« 2 RDV à venir » est passé dessous), la durée montait à côté du nom et l'écrasait : une lettre par ligne.
  const src = lire("src/components/studio/prestations-editor.tsx");
  expect(src).toContain('s.upcoming ? "col-span-3" : "col-span-2")} aria-label={t("Nom", "Name")}');
  expect(src).toContain('s.upcoming ? "order-8 col-span-3 justify-self-start" : "order-2 justify-self-end")');
  // Une largeur donnée à une case passe après « toute la place » : elle ne comptait pas, et la croix sortait de l'écran.
  const heures = lire("src/components/studio/horaires-editeur.tsx");
  expect(heures).toMatch(/const HEURE = "min-w-0 flex-1 [^"]*sm:w-auto sm:flex-none/);
  expect(heures.match(/type="time" step=\{300\} className=\{HEURE\}/g)).toHaveLength(4);
});

it("Administration, au téléphone : une clé se colle dans une case entière, et « Paiements » tient dans sa carte", () => {
  const admin = lire("src/components/admin.tsx"), alibaba = lire("src/components/admin-alibaba.tsx");
  expect(admin).toContain('<Input id={fid} className="basis-full sm:basis-auto"');
  for (const x of ["ali-endpoint", "ali-ws"]) expect(alibaba, x).toContain(`<Input id="${x}" className="basis-full sm:basis-auto"`);
  // Les noms d'événements de Stripe n'ont pas d'espace : la carte s'élargissait de cinquante points.
  expect(admin).toMatch(/<Card className="grid grid-cols-1 gap-4 p-5">\s*<div[^>]*>\s*<p[^>]*>Stripe<\/p>/);
  expect(admin).toContain('[overflow-wrap:anywhere]">{t("Adresse à coller dans Stripe');
});

it("la ponctuation française ne commence jamais une ligne, même écrite directement dans une balise", async () => {
  // « Publier », dites le guide… et le guillemet restait seul en bout de ligne. `t()` le fait pour toute l'interface ; ici, ce qui ne passe pas par lui.
  const ts = (await import("typescript")).default, trouves: string[] = [];
  for (const f of [...ecrans, ...fs.globSync("src/app/**/*.tsx")]) {
    const s = lire(f); if (!/ [;:!?»%€]|« /.test(s)) continue;
    const voir = (x: import("typescript").Node) => { if (x.kind === ts.SyntaxKind.JsxText && /(?<=\S|^) [;:!?»%€](?=\s|$|[.,)])|« /.test(s.slice(x.pos, x.end))) trouves.push(`${f} : ${s.slice(x.pos, x.end).trim().slice(0, 60)}`); ts.forEachChild(x, voir); };
    voir(ts.createSourceFile(f, s, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  }
  expect(trouves, "écrire &nbsp; devant la ponctuation").toEqual([]);
  // Les textes rangés à part (guides, phrases des onglets, demandes prêtes, tableau de bord) passent par `insecables`.
  for (const [f, x] of [["tutorial.tsx", "insecables(s[L])"], ["shell.tsx", "insecables(purpose)"], ["tab-prompts.tsx", "insecables(d.texte)"], ["suivi-du-projet.tsx", "insecables(j.message)"], ["objectif-du-mois.tsx", "insecables(a.texte)"], ["tab-blog.tsx", "insecables(x.title)"]]) expect(lire(`src/components/studio/${f}`), f).toContain(x);
}, 60_000);

describe("le tout premier écran d'un nouveau client", () => {
  // Relevé le 27 décembre 2026 : à 360×640 et 375×667, aucune des quatre réponses proposées ne se voyait (la conversation gardait 70 % de la hauteur, l'écran restait vide dessous) ;
  // à 390×844, « Je n'ai encore qu'une idée » restait cachée sous la case où l'on écrit.
  const lu = (f: string) => fs.readFileSync(f, "utf8");
  it("la conversation prend toute la hauteur qui reste, et la présentation se resserre sur un petit téléphone", () => {
    const home = lu("src/components/studio/home.tsx"), sina = lu("src/components/studio/sina-conversation.tsx");
    expect(home).toContain('<div className="h-[calc(100dvh-8.25rem)] min-h-96 sm:h-[70vh]"><SynaThread');
    expect(home).toContain('showNew && freeSub ? "py-4" : "py-10"');
    expect(lu("src/app/globals.css")).toContain("@custom-variant petit (@media (max-width: 639px) and (max-height: 740px));");
    expect(sina).toContain('compact ? "py-4" : "py-2 petit:gap-3 petit:py-0 sm:py-10"');
    for (const c of ["size-8 petit:hidden", "text-2xl petit:text-xl", '!compact && "petit:text-sm"']) expect(sina, c).toContain(c);
    expect(lu("src/components/studio/syna-thread.tsx")).toContain("px-5 py-6 petit:py-3 sm:px-7");
  });
});
