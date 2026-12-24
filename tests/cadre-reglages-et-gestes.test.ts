/**
 * Le cadre du Studio (24 décembre 2026, le propriétaire : « En fait aucun réglage dans les paramètres n'est faisable », puis « tu dois donc les trouver et les
 * corriger tous ») : les réglages d'affichage tiennent, se retrouvent et servent ; Échap, les raccourcis, la cloche, la recherche et la déconnexion répondent.
 */
import fs from "node:fs";
import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useParams: () => ({}), useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));

import { apparenceQuiReste, changerReglages, remettreParDefaut, resolveSynaPrefs, revenirSur } from "@/lib/syna-ui/preferences";

const lu = (f: string) => fs.readFileSync(f, "utf8"), ecran = (f: string) => lu(`src/components/studio/${f}`);

async function comptes() {
  const { createUser } = await import("@/lib/auth"), { run, id, one, all } = await import("@/lib/db"), { sha256 } = await import("@/lib/secrets");
  const t = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`, u = await createUser(`cadre-${t}@test.fr`, "motdepasse-test", "Cadre"), v = await createUser(`cadre-autre-${t}@test.fr`, "motdepasse-test", "Autre");
  for (const [x, jeton] of [[u, `a-${t}`], [v, `b-${t}`]] as const) run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jeton), x.id, Date.now() + 3600_000, Date.now());
  const projet = () => { const p = id(); run("INSERT INTO projects (id, user_id, name, status, created_at, updated_at) VALUES (?,?,?,?,?,?)", p, u.id, "Projet", "draft", Date.now(), Date.now()); return p; };
  return { u, v, jeton: `a-${t}`, autre: `b-${t}`, p1: projet(), p2: projet(), run, one, all };
}
const demande = (chemin: string, method: string, corps?: unknown) => new Request(`http://x${chemin}`, { method, ...(corps ? { body: JSON.stringify(corps), headers: { "Content-Type": "application/json" } } : {}) });

describe("la portée d'un réglage", () => {
  const s = { account: { mode: "plein", accent: "cobalt" }, project: { mode: "encre", textSize: "large" } } as const;
  it("« Tout mon compte » : le compte change, et l'exception de ce projet sur ce réglage tombe (il ne bougeait pas sous ses yeux)", () => {
    const apres = changerReglages(s, "account", { mode: "plein" });
    expect(apres).toEqual({ account: { mode: "plein", accent: "cobalt" }, project: { textSize: "large" } });
    expect(resolveSynaPrefs(apres.account, apres.project).mode).toBe("plein");
    expect(changerReglages({ account: {}, project: { mode: "encre" } }, "account", { mode: "plein" }).project).toBeNull();
  });
  it("« Ce projet seulement » : le compte ne bouge pas", () => {
    expect(changerReglages(s, "project", { density: "compact" })).toEqual({ account: s.account, project: { mode: "encre", textSize: "large", density: "compact" } });
  });
  it("« Réglages par défaut » vaut là où il l'a dit : tout le compte, ou ce projet sans effacer le compte", () => {
    expect(remettreParDefaut(s, "account")).toEqual({ account: {}, project: null });
    const ici = remettreParDefaut(s, "project");
    expect(ici.account).toEqual(s.account);
    expect(resolveSynaPrefs(ici.account, ici.project)).toMatchObject({ mode: "encre", accent: "encre", textSize: "normal", density: "comfortable" });
    expect(remettreParDefaut({ account: {}, project: { mode: "plein" } }, "project")).toEqual({ account: {}, project: null });
  });
  it("« Annuler » rend ce réglage tel qu'il était dans les deux portées, et rien d'autre", () => {
    const apres = changerReglages({ ...s, account: { ...s.account, density: "compact" } }, "account", { mode: "plein" });
    expect(revenirSur(apres, s, ["mode"])).toEqual({ account: { mode: "plein", accent: "cobalt", density: "compact" }, project: { textSize: "large", mode: "encre" } });
    expect(revenirSur({ account: {}, project: null }, s)).toEqual(s);
    expect(revenirSur({ account: { mode: "plein" }, project: null }, { account: {}, project: null }, ["mode"])).toEqual({ account: {}, project: null });
  });
  it("quitter le projet laisse son exception chez lui", () => {
    expect(apparenceQuiReste({ account: { appearance: "light" }, project: { appearance: "dark" } }, "project")).toBe("light");
    expect(apparenceQuiReste({ account: {}, project: { appearance: "dark" } }, "project")).toBeNull();
  });
});

describe("les réglages d'affichage au serveur", () => {
  it("deux appareils ouverts : chacun n'envoie que ce qu'il change, aucun n'efface l'autre", async () => {
    const c = await comptes(), { PUT, GET } = await import("@/app/api/studio/ui-prefs/route");
    jar.token = c.jeton;
    const changer = async (corps: object) => (await PUT(demande("/api/studio/ui-prefs", "PUT", { projectId: c.p1, fusion: true, ...corps }))).json();
    await changer({ scope: "account", prefs: { accent: "cobalt" } });
    expect((await changer({ scope: "account", prefs: { density: "compact", hack: 1 } })).account).toEqual({ accent: "cobalt", density: "compact" });
    // Une exception de ce projet, puis le même réglage pour tout le compte : elle tombe ici, pas dans l'autre projet.
    await changer({ scope: "project", prefs: { accent: "prusse", textSize: "large" } });
    await PUT(demande("/api/studio/ui-prefs", "PUT", { scope: "project", projectId: c.p2, prefs: { accent: "prusse" }, fusion: true }));
    const v = await changer({ scope: "account", prefs: { accent: "encre" } });
    expect(v).toMatchObject({ account: { accent: "encre", density: "compact" }, project: { textSize: "large" } });
    expect(v.project.accent).toBeUndefined();
    expect((await (await GET(demande(`/api/studio/ui-prefs?projectId=${c.p2}`, "GET"))).json()).project).toEqual({ accent: "prusse" });
  });
  it("le bouton clair / sombre de la liste des projets : sur le compte, sans toucher à l'exception d'un projet ni aux autres réglages", async () => {
    const c = await comptes(), { PUT } = await import("@/app/api/studio/ui-prefs/route"), { readSynaPrefs, writeSynaPrefs } = await import("@/lib/syna-ui/prefs-store");
    writeSynaPrefs(c.u.id, "account", null, { mode: "plein", appearance: "dark" }); writeSynaPrefs(c.u.id, "project", c.p1, { appearance: "dark" });
    jar.token = c.jeton;
    expect((await PUT(demande("/api/studio/ui-prefs", "PUT", { scope: "account", prefs: { appearance: "light" }, fusion: true }))).status).toBe(200);
    expect(readSynaPrefs(c.u.id, c.p1)).toMatchObject({ account: { mode: "plein", appearance: "light" }, project: { appearance: "dark" } });
  });
});

describe("clair ou sombre, dans tout le Studio", () => {
  const memoire = new Map<string, string>(), page = { theme: undefined as string | undefined }, envois: unknown[] = [];
  beforeEach(() => {
    memoire.clear(); envois.length = 0; page.theme = undefined; vi.resetModules();
    vi.stubGlobal("localStorage", { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) });
    const dataset = new Proxy({} as Record<string, string>, { get: () => page.theme, set: (_o, _k, v) => { page.theme = v; return true; }, deleteProperty: () => { page.theme = undefined; return true; } });
    vi.stubGlobal("document", { documentElement: { dataset }, head: { querySelector: () => null } });
    vi.stubGlobal("window", { location: { pathname: "/studio", origin: "http://x", href: "http://x/studio" } });
    vi.stubGlobal("fetch", async (_u: unknown, o: RequestInit) => { envois.push(JSON.parse(String(o.body))); return new Response("{}"); });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sombre « pour ce projet seulement » reste dans ce projet", async () => {
    const { poserApparence } = await import("@/components/apparence");
    poserApparence("light", { id: "p1", choix: "dark" });
    expect(page.theme).toBe("dark");
    expect(memoire.get("ecs-theme")).toBe("light");
    poserApparence("light");
    expect(page.theme).toBe("light");
  });
  it("clair demandé dans la liste des projets : gardé sur le compte, et le projet ne le défait plus", async () => {
    const { poserApparence, choisirIci, choixFaitIci } = await import("@/components/apparence");
    poserApparence("dark", { id: "p1", choix: null });
    choisirIci("light");
    expect(page.theme).toBe("light");
    expect(envois).toEqual([{ scope: "account", prefs: { appearance: "light" }, fusion: true }]);
    await vi.waitFor(() => expect(memoire.get("ecs-theme-compte")).toBe("light"));
    expect(choixFaitIci()).toBeNull();
  });
  it("choisi sur une page publique : rien n'est envoyé, et le projet ouvert ensuite le reprend", async () => {
    const { poserApparence, choisirIci, choixFaitIci } = await import("@/components/apparence");
    poserApparence("dark");
    (window as unknown as { location: { pathname: string } }).location.pathname = "/connexion";
    choisirIci("light");
    expect(envois).toEqual([]);
    expect(choixFaitIci()).toBe("light");
  });
  it("rien de choisi sur le compte : le choix fait sur l'appareil est respecté ; « par défaut » le rend à l'appareil", async () => {
    const { poserApparence, remettreIci } = await import("@/components/apparence");
    memoire.set("ecs-theme", "dark");
    poserApparence(null, { id: "p1", choix: null });
    expect(page.theme).toBe("dark");
    remettreIci(null); poserApparence(null, { id: "p1", choix: null });
    expect(page.theme).toBeUndefined();
  });
  it("le premier dessin lit déjà l'exception du projet ouvert, et seulement la sienne", () => {
    const script = /const themeScript = `([\s\S]*?)`;/.exec(lu("src/app/layout.tsx"))![1];
    const dessin = (chemin: string, garde: Record<string, string>) => { const r = { classList: { add: () => {} }, dataset: {} as Record<string, string> }; vm.runInNewContext(script, { document: { documentElement: r }, localStorage: { getItem: (k: string) => garde[k] ?? null }, location: { pathname: chemin } }); return r.dataset.theme; };
    const garde = { "ecs-theme": "light", "ecs-theme:p1": "dark", "ecs-theme:p2": "auto" };
    expect(dessin("/studio/p1/images", garde)).toBe("dark");
    expect(dessin("/studio/p2/images", garde)).toBeUndefined();
    expect(dessin("/studio", garde)).toBe("light");
    expect(dessin("/studio/compte", garde)).toBe("light");
    expect(dessin("/", garde)).toBe("light");
  });
  it("le cadre du Studio pose l'apparence du compte, et le bouton commun passe par la même règle", () => {
    expect(lu("src/app/studio/layout.tsx")).toMatch(/\{ appearance, textSize, accent \} = readSynaPrefs\(user\.id\)\.account;[\s\S]*<ApparenceDuCompte choix=\{appearance \?\? null\} texte=\{textSize\} bleu=\{accent\} \/>/);
    const bouton = lu("src/components/ui.tsx"); expect(bouton.slice(bouton.indexOf("export function ThemeToggle"), bouton.indexOf("export function Logo"))).toMatch(/choisirIci\(sombre \? "light" : "dark"\)/);
  });
});

describe("ce qui est réglé se retrouve", () => {
  const prefs = ecran("syna-prefs.tsx");
  it("un geste est noté sur l'appareil jusqu'à la réponse, repart s'il n'est pas arrivé, et une lecture plus ancienne ne le défait pas", () => {
    expect(prefs).toMatch(/noterLesAttentes\(\[\.\.\.enAttente\(\), e\]\);\s*void push\(e\)/);
    expect(prefs).toContain("keepalive: true");
    expect(prefs).toMatch(/if \(!writing\.current && avant === gestes\.current\) accept\(v\)/);
    expect(prefs).toMatch(/enregistrer\(portee, patch, \{ fusion: true \}\)/);
  });
  it("revenir en arrière part du dernier état vu, puis relit quand la page se relit", () => {
    expect(prefs).toMatch(/account: vus\.account \?\? initial\?\.account/);
    expect(prefs).toMatch(/useEffect\(\(\) => \{ again\(\); \}, \[again, initial\]\)/);
  });
  it("le menu replié, les explications et les idées masquées : gardés avec la brique commune, et rendus par « Réglages par défaut »", () => {
    for (const [f, cle] of [["syna-shell.tsx", "cadre:menu"], ["syna-shell.tsx", "cadre:avances"], ["shell.tsx", "cadre:explications"], ["sina-conversation.tsx", "cadre:idees"]]) {
      expect(ecran(f), cle).toContain(`useGarde("${cle}"`);
      expect(prefs, cle).toContain(`"${cle}":`);
    }
    const reset = prefs.slice(prefs.indexOf("const reset = useCallback"), prefs.indexOf("const clearProject"));
    expect(reset).toContain("remettreLeCadre()");
    expect(reset).toMatch(/remettreParDefaut\(storedRef\.current, scopeRef\.current\)/);
  });
});

describe("« Taille du texte » et « Densité » se voient", () => {
  const feuille = ecran("syna-shell.css"), code = [...fs.readdirSync("src/components/studio", { recursive: true }), ...fs.readdirSync("src/components/syna").map((f) => `../syna/${f}`)].map(String).filter((f) => f.endsWith(".tsx")).map((f) => ecran(f)).join("\n");
  it.each([['[data-syna-text="large"]', [".ss-link", ".ss-panel-b", "[data-sina-saisie] textarea", ".ss-tab"], /font-size/], ['[data-syna-density="compact"]', [".ss-link", ".ss-head", "[data-sina-fil]", ".ss-group"], /min-height|padding-block|margin/]])("%s change le menu, les barres et la conversation", (reglage, pieces, quoi) => {
    const regles = [...feuille.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes(reglage as string));
    for (const p of pieces as string[]) expect(regles.some((m) => m[1].split(",").some((s) => s.trim().endsWith(p)) && (quoi as RegExp).test(m[2])), p).toBe(true);
    // Ces deux réglages ne touchaient que des pièces qui ne servent plus : chaque pièce nommée ici existe dans un écran.
    for (const classe of new Set(regles.flatMap((m) => [...m[1].matchAll(/\.(ss-[\w-]+)/g)].map((x) => x[1])))) expect(code, classe).toContain(classe);
  });
  it("une zone à toucher du doigt ne rétrécit pas : les lignes du menu ne se resserrent qu'à la souris", () => {
    const i = feuille.indexOf('[data-syna-density="compact"] .ss-link { min-height'); expect(feuille.slice(0, i).lastIndexOf("(pointer: fine)")).toBeGreaterThan(feuille.slice(0, i).lastIndexOf("}\n}"));
  });
});

describe("un réglage sans effet ici le dit", () => {
  const panneau = ecran("syna-customize.tsx"), commande = ecran("syna-command.tsx");
  it("« Repliée » et « Ouverte à l'arrivée » agissent aussi tout de suite ; ailleurs, le panneau dit où le réglage se verra, ou ne le montre pas", () => {
    expect(panneau).toMatch(/\{ordinateur && <Seg label=\{T\("Conversation SINA"[^\n]*p\.update\(\{ panel: v \}\); if \(r\.mode !== "plein"\) setOpen\(v === "pinned"\)/);
    for (const m of ["Se voit avec « SINA à côté »", "Se voit quand la conversation est ouverte à côté de votre travail", "Pendant la création, SINA garde la grande place"]) expect(panneau).toContain(m);
  });
  it("la commande ne dit pas « Aperçu agrandi » quand rien ne bouge, et « Annuler » remet les deux portées", () => {
    expect(commande).toMatch(/if \(!open \|\| creation \|\| !ordinateur\) return \{ text: say\(\["La conversation n'est pas à côté/);
    expect(commande).toContain("undo: () => prefs.revenir(avant)");
    expect(commande).toContain("C'est noté pour tes autres espaces");
  });
});

describe("Échap ne ferme qu'une chose à la fois", () => {
  it("dans la barre du bas, Échap garde la demande commencée", () => {
    const b = ecran("syna-command.tsx"); expect(b).toMatch(/if \(feedback\) setFeedback\(null\); else e\.currentTarget\.blur\(\);/); expect(b).not.toMatch(/key [!=]== "Escape"[^\n]*setValue\(""\)/);
  });
  const cadre = ecran("syna-shell.tsx"), menu = ecran("shell.tsx");
  it("la cloche, le suivi, le choix du projet et le menu du téléphone gardent la touche pour eux", () => {
    const f = menu.slice(menu.indexOf("function useFermeture"), menu.indexOf("export function useDeconnexion"));
    expect(f).toMatch(/e\.key !== "Escape" \|\| e\.defaultPrevented/);
    expect(f).toContain("e.preventDefault(); f.current();");
    for (const c of ["ProjectSwitcher", "ActiveJobs", "Notifications", "MobileMenu"]) { const i = menu.indexOf(`export function ${c}`); expect(menu.slice(i, i + 1800), c).toContain("useFermeture(open"); }
    const q = menu.slice(menu.indexOf("export function QuickSearch"), menu.indexOf("export function SpaceGuide"));
    expect(q).toMatch(/if \(e\.key !== "Escape"\) return; e\.preventDefault\(\); setOpen\(false\)/);
  });
  it("de deux panneaux ouverts, celui où il écrit, sinon le dernier ouvert ; un accord de dépense par-dessus passe avant ; un champ de la page garde sa touche", () => {
    expect(cadre).toMatch(/\(dedans \?\? ouverts\.at\(-1\)\) !== box \|\| document\.querySelector\('\[role="dialog"\]\[data-rang\]'\)/);
    expect(cadre).toMatch(/!dedans && ou\?\.matches\?\.\("input,textarea,select,\[contenteditable\]"\)/);
    expect(cadre).toMatch(/ouverts\.push\(box\)[\s\S]*ouverts\.splice\(ouverts\.indexOf\(box\), 1\)/);
  });
});

describe("les raccourcis annoncés, sur tous les claviers", async () => {
  const { toucheDuMenu } = await import("@/components/studio/syna-shell");
  const t = (o: object) => toucheDuMenu({ key: "", code: "", altKey: false, ctrlKey: false, metaKey: false, ...o });
  it("« [ » replie le menu : clavier américain, français sous Windows (AltGr) et sur Mac (Alt + Maj)", () => {
    expect(t({ key: "[", code: "BracketLeft" })).toBe("replier");
    expect(t({ key: "[", code: "Digit5", ctrlKey: true, altKey: true })).toBe("replier");
    expect(t({ key: "[", code: "Digit5", altKey: true })).toBe("replier");
    expect(t({ key: "[", code: "BracketLeft", ctrlKey: true })).toBeNull();
    expect(t({ key: "[", code: "BracketLeft", metaKey: true })).toBeNull();
  });
  it("Alt + 1 à 9 ouvre un espace, même quand la rangée du haut écrit « & é \" »", () => {
    expect(t({ key: "é", code: "Digit2", altKey: true })).toBe(2);
    expect(t({ key: "3", code: "Numpad3", altKey: true })).toBe(3);
    expect(t({ key: "#", code: "Digit3", altKey: true, ctrlKey: true })).toBeNull();
    expect(t({ key: "2", code: "Digit2" })).toBeNull();
  });
  it("jamais pendant qu'il écrit, et sur les espaces que son menu montre", () => {
    const cadre = ecran("syna-shell.tsx");
    expect(cadre).toContain("const touche = typing ? null : toucheDuMenu(e);");
    expect(cadre).toContain("const espaces = SPACE_GROUPS.flatMap((g) => tabsOf(g.id, ctx));");
  });
});

describe("la cloche", () => {
  it("n'est lue que ce qui était affiché : une notification arrivée entre-temps attend encore", async () => {
    const c = await comptes(), { GET, POST } = await import("@/app/api/notifications/route"), t = Date.now();
    for (const [n, le] of [["1", t - 2000], ["2", t - 1000], ["3", t + 5000]] as const) c.run("INSERT INTO notifications (id,user_id,project_id,level,title,body,created_at) VALUES (?,?,?,?,?,?,?)", `${c.u.id}-${n}`, c.u.id, c.p1, "info", n, "", le);
    c.run("INSERT INTO notifications (id,user_id,project_id,level,title,body,created_at) VALUES (?,?,?,?,?,?,?)", `${c.v.id}-9`, c.v.id, null, "info", "9", "", t - 2000);
    jar.token = c.jeton;
    expect((await POST(demande("/api/notifications", "POST", { jusqua: t - 1000 }))).status).toBe(200);
    const { items } = await (await GET()).json() as { items: { title: string; read_at: number | null }[] };
    expect(items.map((n) => [n.title, !!n.read_at])).toEqual([["3", false], ["2", true], ["1", true]]);
    expect(c.one<{ read_at: number | null }>("SELECT read_at FROM notifications WHERE id=?", `${c.v.id}-9`)!.read_at).toBeNull();
  });
  it("à l'ouverture d'après, plus rien n'est « nouveau »", () => {
    const f = ecran("shell.tsx"), n = f.slice(f.indexOf("export function Notifications"), f.indexOf("export function MobileMenu"));
    expect(n).toContain("if (!open) setNouvelles(new Set()); setOpen(!open);");
    expect(n).toMatch(/jusqua: Math\.max\(\.\.\.nonLues\.map\(\(n\) => n\.created_at\)\)/);
  });
});

describe("le menu, la recherche et la sortie", () => {
  const menu = ecran("shell.tsx"), cadre = ecran("syna-shell.tsx");
  it("la recherche garde sous les yeux la ligne choisie aux flèches, et une souris immobile ne la reprend pas", () => {
    expect(menu).toMatch(/querySelector\('\[aria-selected="true"\]'\)\?\.scrollIntoView\(\{ block: "nearest" \}\)/);
    expect(menu).toContain("onMouseMove={() => i !== sel && setSel(i)}");
    expect(menu).not.toContain("onMouseEnter={() => setSel(i)}");
  });
  it("Entrée ouvre l'endroit dont le nom porte le mot tapé, pas le premier qui en parle", async () => {
    const { ligneDAvance } = await import("@/components/studio/shell"), noms = ["Atelier", "Images", "Vidéos", "Publications"];
    expect(ligneDAvance(noms, "video")).toBe(2);
    expect(ligneDAvance(noms, " Vidéo ")).toBe(2);
    expect(ligneDAvance(noms, "affiche")).toBe(0);
    expect(ligneDAvance(noms, "")).toBe(0);
  });
  it("« Déconnexion » : l'échec se dit, au menu comme au téléphone ; réussie, la page se recharge entière", () => {
    const f = menu.slice(menu.indexOf("export function useDeconnexion"), menu.indexOf("export function ProjectSwitcher"));
    expect(f).toMatch(/window\.location\.href = "\/"; \}\s*catch \{ dire\("bad"/);
    expect(cadre).toContain("onClick={deconnecter}");
    expect(menu).toContain("onClick={deconnecter}");
    expect(`${menu}${cadre}`.match(/api\/auth\/logout/g)).toHaveLength(1);
  });
  it("« Outils avancés » se replie aussi quand on y est : il n'y reste que l'endroit où l'on est", () => {
    expect(cadre).toContain('const showAdvanced = advancedOpen(tab, avances === "open") && avances !== "closed";');
    expect(cadre).toContain("items = shut ? tous.filter((x) => x.id === navSpace(tab)) : tous;");
  });
  it("les pastilles du menu suivent un enregistrement aussitôt", async () => {
    const { toucheLeProjet } = await import("@/components/studio/project-context");
    for (const u of ["/api/projects/x", "/api/projects/x/social/posts/y", "/api/syna/c1", "/api/jobs/j1", "/api/files/f1"]) expect(toucheLeProjet(u), u).toBe(true);
    for (const u of ["/api/projects/x/tache-finie", "/api/syna/open", "/api/studio/ui-prefs", "/api/notifications", "/api/me/lang"]) expect(toucheLeProjet(u), u).toBe(false);
  });
});

describe("ce qui n'a pas pu être lu ou fait se dit", () => {
  it("la liste des projets en panne n'est pas « 0 projet »", () => {
    const h = ecran("home.tsx"); expect(h.indexOf("!data && error && !creating")).toBeGreaterThan(0); expect(h.indexOf("data-projets-en-panne")).toBeLessThan(h.indexOf('t("Mes projets", "My projects")}</h1>'));
  });
  it("rendez-vous, choix du projet, bibliothèque : la raison, et « Réessayer »", () => {
    expect(ecran("calls.tsx")).toMatch(/!data \? \(error[\s\S]{0,260}Réessayer/);
    expect(ecran("shell.tsx")).toMatch(/!data && \(error[\s\S]{0,260}Réessayer/);
    expect(ecran("common.tsx")).toMatch(/panne && !data \? <>\{panne\}/);
  });
  it("l'accord de dépense qui ne peut pas s'ouvrir le dit, et une première demande restée ouverte reçoit son « non »", () => {
    const c = ecran("cost-confirm.tsx");
    expect(c).toMatch(/catch \(e\) \{[\s\S]{0,200}if \(opts\.quote\) toast\("bad"/);
    expect(c).toContain("avant?.resolve(false)");
  });
  it("chaque bouton qui paie, éteint, dit pourquoi", () => {
    const s = ecran("project-subscription.tsx");
    for (const b of s.match(/<Button[^>]*disabled=\{[^}]*ferme[^}]*\}/g) ?? []) expect(b, b.slice(0, 90)).toMatch(/title=\{pourquoi/);
    expect(s.match(/title=\{pourquoi/g)).toHaveLength(4);
  });
});

describe("la page des projets", () => {
  it("sans projet, « Nouveau projet » a un retour ; sur une tablette tactile, « Supprimer » se voit", () => {
    const page = ecran("home.tsx");
    expect(page).toMatch(/<Button variant="ghost" onClick=\{\(\) => setCreating\(false\)\}>\{projects\.length > 0 \? t\("← Retour à mes projets"[^\n]*: t\("← Retour", "← Back"\)\}/);
    expect(page).toContain("sm:group-hover:opacity-100 pointer-coarse:opacity-100");
  });
});

describe("le choix d'un fichier et le suivi des tâches", () => {
  it("un fichier ajouté qui ne va pas à cet endroit le dit ; ce qu'il prépare pour un appel l'attend jusqu'à la réservation", () => {
    expect(ecran("common.tsx")).toMatch(/const ailleurs = r\.assets\.find\(\(a\) => !ok\.includes\(a\)\);\s*setError\(\[ailleurs && t\(`« \$\{ailleurs\.name\} » est rangé dans vos fichiers, mais ne peut pas servir ici\.`/);
    const appels = ecran("calls.tsx");
    expect(appels).toMatch(/useBrouillon\("rendez-vous", \{ depart: "", valeur: \{ topic, phone \}/);
    expect(appels).toMatch(/"\/api\/calls", \{ body: \{ projectId: project\.id[^\n]*\n\s*setTopic\(""\); setPhone\(""\);/);
  });
  it("un autre guide choisi en bas de la fenêtre s'ouvre à son début, pas au milieu", () => {
    expect(ecran("tutorial.tsx")).toContain('useEffect(() => { list.current?.closest("[role=dialog]")?.scrollTo(0, 0); }, [id]);');
  });
  it("refermée, la fenêtre des fichiers oublie : rouverte ailleurs, elle posait la photo cochée puis annulée", () => {
    expect(ecran("common.tsx")).toContain('if (!open) { setSel([]); setQ(""); setFamille(null); setError(""); setConseils([]); }');
  });
  it("une tâche en pause se reprend même quand une autre tourne : SINA et les publicités renvoient à ce bouton", () => {
    const suivi = ecran("suivi-taches.tsx");
    expect(suivi).toMatch(/\{j\.status === "paused" && !toutEnPause && <button[^\n]*reprendre\(j\.id\)[^\n]*"Reprendre"/);
    expect(suivi).toMatch(/api\(`\/api\/jobs\/\$\{jid\}`, \{ body: \{ action: "resume" \} \}\)/);
    expect(suivi).toMatch(/await geste\(\);[^\n]*new CustomEvent\("syna:refresh"\)/);
  });
  it("une tâche qui finit s'ajoute en haut sans replier les plus anciennes ; celle qu'il relance quitte l'historique", async () => {
    const { fondreLHistorique } = await import("@/lib/suivi-taches"), l = (...x: string[]) => x.map((id) => ({ id }));
    expect(fondreLHistorique(null, l("b", "a"), 0, [])).toEqual(l("b", "a"));
    expect(fondreLHistorique(l("b", "a"), l("a", "z"), 1, [])).toEqual(l("b", "a", "z"));
    expect(fondreLHistorique(l("b", "a", "z"), l("c", "b"), 0, [])).toEqual(l("c", "b", "a", "z"));
    expect(fondreLHistorique(l("b", "a", "z"), l("b"), 0, l("a"))).toEqual(l("b", "z"));
  });
});
