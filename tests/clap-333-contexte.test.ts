import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Clap 3.33 : chaque demande reçoit, déjà lus, la fiche de sa chaîne, ses goûts et ses recettes. Avant, Claude ouvrait tout l'état de la
// chaîne (50 à 300 Ko) et allait chercher ses recettes une par une : 10 à 15 allers-retours par vidéo, sur le forfait du client.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const lire = (p: string) => fs.readFileSync(path.join(KIT, p), "utf8");
type Obj = Record<string, unknown>;
type Lire = (n: string) => string | null;
type Contexte = {
  PAR_DEMANDE: Record<string, string[]>; AVEC_PIXABAY: string[];
  recettesDe: (type: string, o: { style?: string | null; sujets?: string[]; lire: Lire; partie?: string | null }) => [string, string][];
  ficheChaine: (d: Obj, e: Obj, o?: Obj) => Obj;
  mariagesDe: (styles: string[], sujets: string[], c: Obj) => Obj | null;
  contexte: (d: Obj, e: Obj, o: Obj) => string;
};
const C = (await import(/* @vite-ignore */ path.join(KIT, "app/contexte.mjs"))) as unknown as Contexte;
const coffre = (await import(/* @vite-ignore */ path.join(KIT, "app/coffre.mjs"))) as unknown as { creerRecettes: (o: object) => { texte: Lire } };
const R = coffre.creerRecettes({ RACINE: KIT, cle: () => null, modules: () => [], cleModule: () => null });
const CH = new Function(lire("app/choix.js") + "\nreturn {clapVaAvec, CLAP_SANS_SUJET, CLAP_STYLES};")() as { clapVaAvec: (s: string, x: string) => boolean; CLAP_SANS_SUJET: string[]; CLAP_STYLES: string[][] };
const compat = { vaAvec: CH.clapVaAvec, sansSujet: CH.CLAP_SANS_SUJET, impossibles: [] as string[] };
const lu: Lire = (n) => R.texte(n);
const noms = (t: string) => [...t.matchAll(/<recette nom="([^"]+)">/g)].map((m) => m[1].replace(/^recettes\//, ""));
const ficheDe = (t: string) => JSON.parse(t.match(/<fiche>\n([\s\S]*?)\n<\/fiche>/)![1]) as Record<string, never>;

const etat = (): Obj => ({
  chaine: { nom: "Phares oubliés" }, lancee: "2026-12-01", categories: ["histoire", "mysteres"], ton_chaine: "tout_public", styles: ["dessin", "vraifaux"], duree_videos: "courte",
  bande_annonce: { theme: "Les phares", ton: "Drôle", phrase: "Des histoires de phares", noms: [{ nom: "x" }], premieres: [{ id: "p1", titre: "Première", style: "dessin", categorie: "histoire" }] },
  troupe: [{ id: "q-a", nom: "La conteuse", genre: "femme", role: "raconte", styles: ["dessin"], extrait: "voix/q-a/extrait.mp3" }],
  idees: [{ id: "i1", titre: "Le gardien seul", style: "dessin", categorie: "mysteres", angle: "vu de près" }, { id: "i2", titre: "Déjà tournée", utilisee: true }],
  idees_effacees: ["Le phare de verre"], plan_debut: "2026-12-01", horaires: { par_jour: 1, heures: ["18h30"] },
  plan: [{ jour: 1, titre: "Faite", faite: "v1" }, { jour: 2, titre: "La tempête", style: "vraifaux", categorie: "histoire" }, { jour: 3, titre: "Retirée", supprimee: true }],
  ordre_videos: ["v2", "v1"],
  videos: {
    v1: { titre: "Le phare vide", style: "dessin", categorie: "mysteres", angle: "la table mise", texte: [{ phrase: "a" }], voix: { fichier: "x" }, video: { fichier: "y" }, controle: { valide: true, statut: "ok", problemes: ["secret du contrôle"] }, diffusion: { quand: "maintenant" }, publiee: "2026-12-02" },
    v2: { titre: "Le quiz des phares", style: "vraifaux", categorie: "histoire", texte: [{ phrase: "b" }] },
  },
  demandes: [
    { id: "m1", type: "message", message: "Plus de rythme", reponse: "C'est noté !", statut: "faite" }, { id: "m2", type: "message", message: "Annulé", statut: "annulee" },
    { id: "z", type: "nouvelle_video", statut: "faite", reponse: "ne concerne pas la conversation" }, { id: "m3", type: "message", message: "Et le phare ?", statut: "en_cours" },
  ],
});
const donner = (d: Obj, e = etat(), plus: Obj = {}) => C.contexte({ id: "m3", compte: "c", ...d }, e, { style: null, lire: lu, nom: "repli", reglages: { voix: { id: "q-a", nom: "La conteuse", moteur: "qwen", cle: "jamais" }, langue: "fr" }, compat, ...plus });

describe("Clap 3.33 : les recettes données avec chaque demande", () => {
  it("chaque recette de la liste existe, et chaque demande de la liste existe dans les consignes", () => {
    const consignes = lire("CLAUDE.md");
    for (const [type, L] of Object.entries(C.PAR_DEMANDE)) {
      expect(consignes, type).toContain("| `" + type + "`");
      for (const n of L) expect(lu(`recettes/${n}.md`), `${type} : ${n}`).toBeTruthy();
    }
  });
  it("écrire une vidéo : l'écriture, l'accroche, le juge, les faits, le calque, la fiche du style et celle du sujet, en entier", () => {
    const t = donner({ type: "nouvelle_video", idee: "i1" }, etat(), { style: "dessin" });
    expect(noms(t)).toEqual(["ecriture.md", "accroche.md", "juge-accroches.md", "faits.md", "calque.md", "tons.md", "styles/dessin.md", "categories/mysteres.md"]);
    for (const n of noms(t)) expect(t, n).toContain(lu("recettes/" + n)!.trim());
    expect(t.endsWith("\n\n")).toBe(true);   // la demande vient juste après, sur sa ligne
    expect(t).not.toContain("\nLa demande : ");   // le repère de la reprise n'existe qu'une fois dans la consigne
  });
  it("un jeu reçoit les règles des jeux ; un style à vraies images, celles des images ; un style sans voix, seulement sa fiche et le juge", () => {
    const d = { type: "nouvelle_video", sujet: "x" };
    expect(noms(donner(d, etat(), { style: "quiz" }))).toContain("jeux.md");
    expect(noms(donner(d, etat(), { style: "reel" }))).toContain("images-reelles.md");
    expect(noms(donner(d, etat(), { style: "chaquepays" }))).not.toContain("calque.md");
    for (const s of ["echappe", "course", "illusion", "decoupe", "pixels"]) expect(noms(donner(d, etat(), { style: s })), s).toEqual(["juge-accroches.md", `styles/${s}.md`]);
    // les 37 styles ont leur fiche dans la consigne, pour écrire comme pour monter
    for (const [s] of CH.CLAP_STYLES) for (const type of ["nouvelle_video", "monter", "payer_voix"]) expect(noms(donner({ type, sujet: "x" }, etat(), { style: s })), `${type} ${s}`).toContain(`styles/${s}.md`);
  });
  it("Clap choisit le style lui-même : il reçoit la table de ses styles et de ses sujets", () => {
    const t = donner({ type: "nouvelle_video", choisi_par_clap: true, categorie: "histoire" });
    expect(noms(t)).toContain("categories/histoire.md");
    expect(ficheDe(t).sujets_par_style).toEqual({ dessin: ["histoire"], vraifaux: ["histoire"] });
    const e = etat(); e.styles = [];
    expect(noms(donner({ type: "nouvelle_video", choisi_par_clap: true }, e))).toContain("styles.md");
  });
  it("proposer des sujets : la carte de la demande, une fiche par sujet, et les règles communes écrites une seule fois", () => {
    const t = donner({ type: "prolonger_programme", par_jour: 1 });
    expect(noms(t)).toEqual(["horaires.md", "demande.md", "formats.md", "categories/histoire.md", "categories/mysteres.md"]);
    expect(t.split("## Les règles pour tous les sujets").length).toBe(2);
    expect(ficheDe(t).sujets_par_style).toEqual({ dessin: ["histoire", "mysteres"], vraifaux: ["histoire", "mysteres"] });
    // sans style choisi, la recette des styles entière
    const e = etat(); delete e.styles;
    expect(noms(donner({ type: "autres_idees" }, e))).toContain("styles.md");
    expect(noms(donner({ type: "autres_idees", categorie: "peur" }))).toContain("categories/peur.md");
  });
  it("la mise en route : ses choix font la table ; refaire seulement les noms ou les voix ne relit pas les sujets", () => {
    const neuf = { compte: "c", demandes: [] }, d = { type: "bande_annonce", phrase: "Les phares", categories: ["histoire"], styles: ["dessin", "echappe", "reel"] };
    const t = donner(d, neuf, { compat: { ...compat, impossibles: C.AVEC_PIXABAY } });
    expect(ficheDe(t).sujets_par_style).toEqual({ dessin: ["histoire"], echappe: "sans sujet (categorie = null)", reel: "impossible sur cet ordinateur pour l’instant" });
    expect(ficheDe(t).deja_faites).toBeUndefined();
    for (const partie of ["noms", "voix"]) expect(noms(donner({ ...d, partie }, neuf)), partie).toEqual([]);
    expect(noms(donner({ ...d, partie: "idees" }, neuf))).toContain("demande.md");
  });
  it("les styles à vraies images sont les mêmes que ceux de la page", () => {
    expect(lire("app/page.html")).toContain(`const IMAGES_REELLES = [${C.AVEC_PIXABAY.map((s) => `'${s}'`).join(", ")}]`);
  });
  it("une copie sans la partie automatique (Clap Créateur) : la recette absente est sautée, sans rien casser", () => {
    expect(noms(donner({ type: "bilan_stats" }, etat(), { lire: () => null }))).toEqual([]);
    expect(noms(donner({ type: "bilan_stats" }))).toEqual(["automatique.md"]);
  });
});

describe("Clap 3.33 : la fiche de la chaîne", () => {
  it("elle dit la chaîne, sa voix, sa troupe et ce qui est déjà fait, sans les champs inutiles ni les secrets", () => {
    const f = ficheDe(donner({ type: "nouvelle_video", idee: "i1" }, etat(), { style: "dessin", identite: { accent: "#fff" } })) as Obj;
    expect(f.chaine).toEqual({ nom: "Phares oubliés", theme: "Les phares", ton: "Drôle", phrase: "Des histoires de phares" });
    expect(f.voix).toEqual({ id: "q-a", nom: "La conteuse", moteur: "qwen" });
    expect(f.troupe).toEqual([{ id: "q-a", nom: "La conteuse", genre: "femme", role: "raconte", styles: ["dessin"] }]);
    expect(f.idee).toMatchObject({ id: "i1", titre: "Le gardien seul" });
    expect(f.deja_faites).toEqual(["« Le quiz des phares » (vraifaux, histoire)", "« Le phare vide » (dessin, mysteres) : la table mise"]);
    expect(f.identite).toEqual({ accent: "#fff" });
    expect(JSON.stringify(f)).not.toMatch(/jamais|secret du contrôle|extrait\.mp3/);
  });
  it("une vidéo y est en entier, sauf ce qui appartient au serveur ; pour une correction, ce que le contrôleur a trouvé", () => {
    const f = ficheDe(donner({ type: "monter", video: "v1" }, etat(), { style: "dessin" })) as Obj;
    expect(f.video).toMatchObject({ id: "v1", titre: "Le phare vide", texte: [{ phrase: "a" }] });
    expect(f.video).not.toHaveProperty("controle"); expect(f.video).not.toHaveProperty("diffusion");
    expect((ficheDe(donner({ type: "corriger", video: "v1" }, etat(), { style: "dessin" })) as Obj).video).toHaveProperty("controle.problemes");
  });
  it("proposer des sujets : ce qui attend, ce qui est prévu et ce qu'il a effacé (jamais reproposé)", () => {
    const f = ficheDe(donner({ type: "prolonger_programme", par_jour: 1 })) as Obj;
    expect(f.idees_qui_attendent).toEqual(["« Le gardien seul » (dessin, mysteres) : vu de près"]);
    expect(f.programme_a_venir).toEqual(["« La tempête » (vraifaux, histoire)"]);
    expect(f.idees_effacees).toEqual(["Le phare de verre"]);
    expect(f).toMatchObject({ plan_debut: "2026-12-01", horaires: { par_jour: 1, heures: ["18h30"] }, programme: "3 entrées, la dernière le jour 3" });
  });
  it("un message : la conversation et ses vidéos, avec où elles en sont", () => {
    const f = ficheDe(donner({ type: "message", message: "Et le phare ?" })) as Obj;
    expect(f.conversation).toEqual([{ lui: "Plus de rythme", toi: "C'est noté !" }]);
    expect(f.videos).toEqual([{ id: "v2", titre: "Le quiz des phares", style: "vraifaux", ou: "écrite" }, { id: "v1", titre: "Le phare vide", style: "dessin", ou: "publiée" }]);
  });
  it("une grosse chaîne reste une petite fiche ; une chaîne vide ne casse rien", () => {
    const e = etat() as Record<string, Record<string, Obj>>;
    for (let i = 0; i < 300; i++) { e.videos["g" + i] = { titre: "Vidéo numéro " + i, style: "dessin", categorie: "histoire", angle: "un angle assez long pour prendre de la place dans l'état", texte: Array.from({ length: 12 }, () => ({ phrase: "Une phrase du story-board.", image: "Une image." })) }; }
    (e as Obj).ordre_videos = Object.keys(e.videos); (e as Obj).plan = Array.from({ length: 200 }, (_, i) => ({ jour: i, titre: "Sujet " + i, style: "dessin", categorie: "histoire" }));
    for (const type of ["nouvelle_video", "prolonger_programme", "message"]) expect(JSON.stringify(C.ficheChaine({ type, compte: "c" }, e)).length, type).toBeLessThan(26000);
    expect(JSON.stringify(e).length).toBeGreaterThan(250000);
    for (const type of [...Object.keys(C.PAR_DEMANDE), "message", "troupe_voix", "images_reseaux"]) expect(() => donner({ type }, {}), type).not.toThrow();
  });
});

describe("Clap 3.33 : ce que le serveur met dans la consigne", () => {
  const s = lire("app/serveur.mjs"), fonction = (n: string) => { const i = s.indexOf(`function ${n}(`); expect(i, n).toBeGreaterThan(0); return s.slice(i, s.indexOf("\n}\n", i) + 3); };
  const dossiers = () => { const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-gouts-")), c = path.join(D, "comptes", "a"); fs.mkdirSync(path.join(c, "videos", "v"), { recursive: true }); return { D, c }; };
  const lireTexte = (p: string) => fs.readFileSync(p, "utf8");
  it("les goûts : de toutes ses chaînes et de celle-ci, sans le titre du fichier ; aucun fichier : dit simplement", () => {
    const { D, c } = dossiers(), f = new Function("lireTexte", "path", "D", "dossier", fonction("texteGouts") + "\nreturn texteGouts;")(lireTexte, path, D, (x: string) => path.join(D, "comptes", x)) as (c: string) => string;
    expect(f("a")).toBe("Il n’a encore rien précisé.");
    fs.writeFileSync(path.join(c, "gouts.md"), "# Les goûts de cette chaîne\n\n- pas de bonjour\n");
    expect(f("a")).toBe("Pour cette chaîne :\n- pas de bonjour");
    fs.writeFileSync(path.join(D, "gouts.md"), "# Les goûts\n- jamais de politique\n");
    expect(f("a")).toBe("Pour toutes ses chaînes :\n- jamais de politique\nPour cette chaîne :\n- pas de bonjour");
  });
  it("la consigne d'une demande : les goûts, puis la fiche et les recettes, puis la demande sur sa ligne", () => {
    const i = s.indexOf("const consigne = `Tu travailles en coulisses"), gab = s.slice(i, s.indexOf("`;", i) + 2);
    const monter = new Function("d", "texteGouts", "contexteDemande", "styleD", "PYN", "lancements", "DEJA_COMMENCEE", gab + "\nreturn consigne;");
    const d = { id: "z9", type: "message", compte: "a", message: "Salut" };
    const t = monter(d, () => "- pas de bonjour", () => "LA FICHE\n\n", null, "python3", 1, "DEJA") as string;
    expect(t).toContain("- pas de bonjour\n2. Fais le travail"); expect(t).toContain("\n\nLA FICHE\n\nLa demande : {"); expect(t.split("\nLa demande : ").length).toBe(2);
    expect(t).not.toContain("DEJA"); expect(monter(d, () => "", () => "", null, "python3", 2, "DEJA")).toContain("\nDEJA\nLa demande : ");
    // une panne de lecture n'arrête jamais une demande : elle part sans fiche, et Claude cherche lui-même
    const ctx = new Function("lire", "journal", fonction("contexteDemande") + "\nreturn contexteDemande;")(() => { throw new Error("illisible"); }, () => {}) as (d: Obj, s: null) => string;
    expect(ctx(d, null)).toBe("");
  });
  it("le contrôleur reçoit déjà lus les petits fichiers de la vidéo, les goûts, les sujets et le ton : il ne lui reste que les images à ouvrir", () => {
    const { D, c } = dossiers(), dv = path.join(c, "videos", "v");
    fs.writeFileSync(path.join(dv, "texte.txt"), "Le gardien n'est plus là."); fs.writeFileSync(path.join(dv, "phrases.txt"), "0.00- 1.2 Le gardien"); fs.writeFileSync(path.join(dv, "verification.json"), '{"problemes": []}'); fs.writeFileSync(path.join(dv, "config.json"), '{"duree": 20}');
    const f = new Function("CH", "lire", "fs", "path", "dossier", "lireTexte", "nomSujet", "sujetsLibresValides", "CATEGORIES", "consigneStyle", "texteGouts", fonction("consigneRelecture") + "\nreturn consigneRelecture;")(
      { clapEstLibre: () => false, CLAP_REGLES_SUJET: {} }, () => ({ categories: ["mysteres"], ton_chaine: "decale" }), fs, path, (x: string) => path.join(D, "comptes", x), lireTexte, (x: string) => "Mystères et légendes", () => [], {}, () => "", () => "- pas de bonjour") as (c: string, v: Obj, p: boolean) => string;
    const t = f("a", { id: "v", titre: "x", style: "dessin", categorie: "mysteres" }, false);
    expect(t).toContain('<fichier nom="texte.txt">\nLe gardien n\'est plus là.\n</fichier>'); expect(t).toContain('<fichier nom="phrases.txt">'); expect(t).toContain('<fichier nom="verification.json">');
    expect(t).not.toContain('<fichier nom="pauses.json">');   // pas de pauses pour cette vidéo
    expect(t).toContain("Les sujets de la chaîne : Mystères et légendes. Son ton : très décalé"); expect(t).toContain("- pas de bonjour"); expect(t).toContain("/controle/planche-*.jpg");
    const p = f("a", { id: "v", titre: "x", style: "dessin" }, true);
    expect(p).toContain("Contrôle uniquement la publication"); expect(p).toContain("Le gardien n'est plus là."); expect(p).not.toContain('<fichier nom="verification.json">');
  });
  it("une sortie de commande un peu longue n'est plus coupée au milieu (30 000 caractères avant)", () => {
    expect(s).toContain("BASH_MAX_OUTPUT_LENGTH: '60000'");
    expect(JSON.parse(lire(".claude/settings.json")).env.BASH_MAX_OUTPUT_LENGTH).toBe("60000");
  });
});
