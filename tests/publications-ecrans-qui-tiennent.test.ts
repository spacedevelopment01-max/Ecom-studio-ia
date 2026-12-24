/**
 * CE QU'ON ÉCRIT À L'ÉCRAN RESTE À L'ÉCRAN (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts ») :
 * publications, rythme, blog, textes des pages. Les règles sont des fonctions sans écran, éprouvées ici ; ce que les écrans en font est relu
 * dans leur code. Le reste (ce que la base garde, ce que la tâche de fond en fait) : `publications-reglages-qui-tiennent.test.ts`.
 */
import fs from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ajouterMedias, useEnCours } from "@/components/studio/publications-commun";
import { adresseDeLien, aEnregistrer, apresEnvoi, apresReponse, champsChanges, heureSansJour, saisieDe, type Ecrit } from "@/components/studio/saisie-publication";
import { sanitizeBlogHtml } from "@/lib/blog-html";
import { heuresDuRythme } from "@/lib/social-v2/heures";

const src = (f: string) => fs.readFileSync(`${process.cwd()}/src/${f}`, "utf8"), TZ = "Europe/Paris";
const fichier = (id: string, kind = "image") => ({ id, kind, name: `${id}.jpg` }) as never;
const fr = (x: string) => x;

describe("la publication ouverte", () => {
  const post = (plus: object = {}) => ({ title: "Un", caption: "Deux", hashtags: "#a", link: null, scheduledAt: Date.parse("2027-01-10T10:30:00Z"), media: [fichier("m1")], network: "instagram", connectionId: null, ...plus });
  it("seul ce qui a changé part ; une création finie entre-temps n'est jamais renvoyée en arrière", () => {
    const depart = saisieDe(post(), TZ), ecrit: Ecrit = { caption: "Trois", title: "Un" };
    expect(depart).toMatchObject({ date: "2027-01-10", time: "11:30", link: "", connectionId: "" });
    expect(champsChanges(depart, ecrit)).toEqual(["caption"]);
    expect(aEnregistrer(depart, ecrit, TZ)).toEqual({ caption: "Trois" });
    // Pendant qu'il écrivait, son image a été créée : la publication relue l'a, et son texte est toujours posé dessus.
    const relue = saisieDe(post({ media: [fichier("neuve")] }), TZ);
    expect({ ...relue, ...ecrit }).toMatchObject({ caption: "Trois", media: [{ id: "neuve" }] });
    expect(aEnregistrer(relue, ecrit, TZ)).toEqual({ caption: "Trois" });
    // Enregistrée : plus rien n'est gardé à part, sauf ce qu'il a écrit pendant l'envoi.
    expect(apresEnvoi({ caption: "Trois", title: "Quatre" }, { caption: "Trois", title: "Un" })).toEqual({ title: "Quatre" });
  });
  it("les photos : seul leur ordre ou leur nombre est un changement, pas leur vignette", () => {
    const depart = saisieDe(post({ media: [fichier("a"), fichier("b")] }), TZ);
    expect(champsChanges(depart, { media: [{ id: "a", name: "autre nom" }, { id: "b" }] as never })).toEqual([]);
    expect(aEnregistrer(depart, { media: [fichier("b"), fichier("a")] }, TZ)).toEqual({ media: ["b", "a"] });
  });
  it("le jour et l'heure : à l'heure du client, été comme hiver ; un jour effacé se retire, une heure seule se dit", () => {
    const depart = saisieDe(post(), TZ), quand = (e: Ecrit) => { const x = aEnregistrer(depart, e, TZ).scheduledAt; return typeof x === "number" ? new Date(x).toISOString() : x; };
    expect(quand({ date: "2027-07-01" })).toBe("2027-07-01T09:30:00.000Z"); expect(quand({ date: "2027-01-11" })).toBe("2027-01-11T10:30:00.000Z"); expect(quand({ time: "08:00" })).toBe("2027-01-10T07:00:00.000Z");
    expect(quand({ date: "" })).toBeNull(); expect(quand({ date: "", time: "08:00" })).toBeNull(); expect(heureSansJour(depart, { date: "", time: "08:00" })).toBe(false);
    const sans = saisieDe(post({ scheduledAt: null }), TZ);
    expect(sans).toMatchObject({ date: "", time: "10:00" }); expect(aEnregistrer(sans, { time: "08:00" }, TZ)).toEqual({}); expect(heureSansJour(sans, { time: "08:00" })).toBe(true); expect(heureSansJour(sans, { time: "08:00", date: "2027-02-01" })).toBe(false);
  });
  it("vider un lien ou un compte le retire vraiment", () => {
    const depart = saisieDe(post({ link: "https://a.fr", connectionId: "c1" }), TZ);
    expect(aEnregistrer(depart, { link: " ", connectionId: "" }, TZ)).toEqual({ link: null, connectionId: null });
  });
  it("une vidéo seule, dix photos au plus : ce qui n'est pas gardé se dit", () => {
    const photos = (n: number, de = 0) => Array.from({ length: n }, (_, i) => fichier(`p${de + i}`));
    expect(ajouterMedias(photos(2), photos(2, 1), fr)).toEqual({ medias: photos(3), mot: null });
    expect(ajouterMedias(photos(8), photos(4, 8), fr)).toMatchObject({ medias: photos(10), mot: expect.stringContaining("Dix photos au plus") });
    expect(ajouterMedias(photos(2), [fichier("film", "video")], fr)).toMatchObject({ medias: [{ id: "film" }], mot: expect.stringContaining("Une vidéo se publie seule") });
    expect(ajouterMedias([], [fichier("film", "video")], fr).mot).toBeNull();
    expect(ajouterMedias([fichier("film", "video")], photos(1), fr)).toMatchObject({ medias: photos(1), mot: expect.stringContaining("prennent sa place") });
  });
  it("l'écran : la réponse devient la publication, et une création payante ne se lance pas deux fois", () => {
    const s = src("components/studio/social-studio.tsx");
    expect(s).toContain('setData(await api<VuePost>(base, { method: "PATCH", body: aEnregistrer(depart, parti, tz) }));');
    expect(s).not.toMatch(/setF\(null\)/);
    expect(s.slice(s.indexOf("function PostVisualMaker"))).toMatch(/if \(verrou\.current\) return;/);
    // Le jour touché dans le calendrier et la photo venue d'ailleurs ne servent qu'une fois.
    expect(s).toMatch(/if \(section === "soi"\) return \(\) => \{ setJour\(undefined\); setPhoto\(null\); \};/);
    expect(s).toMatch(/structure: f\.priority\.length \? "pillars" : "weekly"/);
    // Recharger la page en pleine écriture : le navigateur demande d'abord.
    expect(s).toContain("useAvantDeFermer(modifie);");
    // L'historique des envois se lit en mots simples, jamais avec le mot anglais gardé en base.
    expect(s).toContain("t(...(ENVOI[a.outcome] ?? ENVOI.uncertain))");
  });
  it("une raison, une remarque ou un refus de cette partie a toujours sa version anglaise", () => {
    for (const f of ["ai-post", "approval", "automations", "autopilot", "creative-contract", "engine", "intent", "local-edit", "manual", "planner", "post-format", "production", "publication-quality", "quality", "scheduler", "single", "soi-meme"])
      expect(src(`lib/social-v2/${f}.ts`).match(/(?:throw new (?:Http)?Error\((?:\d+, ?)?|refuse\(|notes\.push\(|note: ?)["'`]\p{L}[^\n]{0,80}/gu) ?? [], f).toEqual([]);
  });
});

describe("ce qui est commencé reste commencé", () => {
  it("changer de rubrique puis revenir retrouve ce qui a été touché, jusqu'à ce que ce soit créé", () => {
    type S = { a: number; b: string };
    const vus: Partial<S>[] = []; let oublier: (x?: Partial<S>) => void = () => {};
    const Ecrire = () => { const [e, changer] = useEnCours<S>("essai:rubrique"); if (e.a !== 1) changer({ a: 1, b: "deux" }); return null; };
    const Revenir = () => { const [e, , o] = useEnCours<S>("essai:rubrique"); oublier = o; vus.push(e); return null; };
    renderToString(createElement(Ecrire)); renderToString(createElement(Revenir)); expect(vus.at(-1)).toEqual({ a: 1, b: "deux" });
    // Enregistré : ce qui est parti s'oublie, ce qui a été changé depuis reste.
    oublier({ a: 1, b: "avant" }); renderToString(createElement(Revenir)); expect(vus.at(-1)).toEqual({ b: "deux" });
    oublier(); renderToString(createElement(Revenir)); expect(vus.at(-1)).toEqual({});
  });
  it("la création d'une publication, la planification, le rythme, la phrase du calendrier et le montage de photos s'en servent", () => {
    for (const [f, cle] of [["social-create", "creer:${kind}"], ["social-create", "creer:${kind}:angle"], ["social-studio", "planifier"], ["social-studio", "planifier:angle"], ["social-studio", "phrase"], ["social-autopilot", "rythme"], ["montage-photos", "montage"]]) expect(src(`components/studio/${f}.tsx`), cle).toContain(`(\`\${id}:${cle}\`)`);
  });
});

describe("le rythme automatique et le calendrier", () => {
  it("l'écran et la tâche de fond lisent les mêmes heures ; une liste de noms se tape avec ses espaces et ses virgules", () => {
    const s = src("components/studio/social-autopilot.tsx");
    expect(s).toContain("heuresDuRythme(cfg.slots, cfg.perDay)"); expect(src("lib/social-v2/autopilot.ts")).toContain("slots: heuresDuRythme(c.slots, o.perDay)");
    expect(heuresDuRythme(["10:00"], 2)).toEqual(["10:00", "12:30"]);
    expect(s).not.toMatch(/onChange=\{\(e\) => set\("(?:focus|exclude)"/); expect(s.match(/<ListeDeNoms /g)).toHaveLength(2);
    // Un passage qui n'a rien pu faire se lit à l'écran, et l'absence d'angle mène au bon endroit.
    expect(s).toContain("s.lastResult"); expect(s).toContain("{sansAngle && <CommunicationAngleSelector");
  });
  it("la vue du calendrier se retrouve ; un jour passé répond ; un retour impossible n'est pas proposé", () => {
    const s = src("components/studio/social-calendrier.tsx");
    expect(s).toContain('useGarde<Vue>("publications:calendrier"'); expect(s).toContain("Ce jour est passé : posez-la sur un jour à venir."); expect(s).toMatch(/if \(avant > Date\.now\(\)\) onRetour/);
  });
  it("un écran qui ne se charge pas dit pourquoi et propose de réessayer, jamais une roue sans fin", () => {
    for (const [f, n] of [["social-autopilot", 1], ["content-panel", 2]] as const) expect(src(`components/studio/${f}.tsx`).match(/\? <Rate message=\{error\} reessayer=\{reload\} \/>/g), f).toHaveLength(n);
  });
  it("chaque règle a son interrupteur : le second n'attend pas le premier", () => {
    const s = src("components/studio/social-suivi.tsx");
    expect(s).toMatch(/if \(genre in reglees\) return;/); expect(s).toMatch(/await reload\(\); \}\s*catch/);
  });
});

describe("le blog et les textes des pages", () => {
  it("chaque ligne tapée reste un paragraphe à l'enregistrement, sans rien laisser passer d'autre", () => {
    expect(sanitizeBlogHtml("Une<div>Deux</div><div><br></div><div>Trois <b>fois</b></div>")).toBe("<p>Une</p><p>Deux</p><p>Trois <strong>fois</strong></p>");
    expect(sanitizeBlogHtml("<div><div>a</div><div>b</div></div>c")).toBe("<p>a</p><p>b</p><p>c</p>");
    expect(sanitizeBlogHtml("<ul><li><div>un</div></li></ul><div>fin</div>")).toBe("<ul><li><p>un</p></li></ul><p>fin</p>");
    expect(sanitizeBlogHtml('<div onclick="alert(1)">y</div><script>x</script>')).toBe("<p>y</p>");
    for (const x of ["Une<div>Deux</div>", "<div><div>a</div>b</div>", "<h2>t</h2><p>x</p>"]) { const o = sanitizeBlogHtml(x); expect(sanitizeBlogHtml(o)).toBe(o); }
    // Sans ligne d'éditeur, rien ne change.
    expect(sanitizeBlogHtml("<b>g</b> <i>i</i>")).toBe("<strong>g</strong> <em>i</em>");
  });
  it("l'adresse d'un lien est complète ou refusée, jamais retirée en silence", () => {
    expect(["/products/tapis", "https://a.fr/x?y=1", " www.exemple.fr/boutique ", "exemple.fr"].map(adresseDeLien)).toEqual(["/products/tapis", "https://a.fr/x?y=1", "https://www.exemple.fr/boutique", "https://exemple.fr"]);
    expect(["", "bonjour", "//evil.fr", "javascript:alert(1)", "mailto:a@b.fr", "https://", "deux mots.fr"].map(adresseDeLien)).toEqual(Array(7).fill(null));
    for (const x of ["www.exemple.fr/boutique", "/pages/contact"]) expect(sanitizeBlogHtml(`<p><a href="${adresseDeLien(x)}">m</a></p>`)).toContain("<a href=");
  });
  it("ce qui est tapé pendant un enregistrement n'est pas effacé par sa réponse", () => {
    const envoye = { title: "A", slug: "a", excerpt: "" }, ici = { ...envoye, excerpt: "tapé depuis" };
    expect(apresReponse({ title: "A", slug: "a-2", excerpt: "" }, envoye, ici)).toEqual({ title: "A", slug: "a-2", excerpt: "tapé depuis" });
  });
  it("l'éditeur d'article : paragraphes, mots choisis rendus au lien, article en cours jamais remplacé, corbeille dans l'adresse", () => {
    const s = src("components/studio/tab-blog.tsx");
    expect(s).toContain('execCommand("defaultParagraphSeparator", false, "p")'); expect(s).toContain("s?.addRange(mots)");
    // Un lien posé se corrige et se retire : le panneau s'ouvre sur son adresse, et une adresse vidée l'enlève.
    expect(s).toContain('if (url) cmd("createLink", url); else cmd("unlink");'); expect(s).toMatch(/disabled=\{!linkUrl\.trim\(\) && !surUnLien\}/);
    expect(s).toMatch(/if \(ouvert\.current\) toast\("ok"/); expect(s).toContain('"#corbeille"'); expect(s).toContain("useAvantDeFermer(dirty)");
    // Le fichier exporté est celui qu'il vient d'écrire ; un article en ligne chez nous part vraiment du site avec la corbeille.
    expect(s).toMatch(/const exporter = async[^]*?if \(dirty && !\(await save\(\)\)\) return;/); expect(s).toContain("if (surNotreSite && !(await surMonSite(false, false, false))) return;");
  });
  it("les textes des pages : l'aperçu montre ce qui est écrit, et changer de texte demande d'abord", async () => {
    const s = src("components/studio/content-panel.tsx");
    expect(s).toContain("__html: toHtml(doc)"); expect(s).toContain("onClick={() => ouvrir(open === c.docKey ? null : c.docKey)}"); expect(s).not.toMatch(/setDirty\(false\);\s*await reload\(\)/);
    expect(src("lib/seo-v2/doc-html.ts")).not.toMatch(/from "node:|from "zod"/);
    const { toHtml } = await import("@/lib/seo-v2/doc"); expect(toHtml({ blocks: [{ id: "a", kind: "p", text: "Un **mot** et [un lien](/page)" }] as never })).toBe('<p>Un <strong>mot</strong> et <a href="/page">un lien</a></p>');
  });
});
