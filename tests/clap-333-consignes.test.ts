import { describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

// Clap 3.33 : les consignes rangées. Chaque style et chaque sujet a sa fiche, le juge reçoit tout d'un coup.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const lire = (p: string) => fs.readFileSync(path.join(KIT, p), "utf8");
type Recettes = { texte: (n: string) => string | null; noms: () => string[]; etat: () => string; consignesClaude: () => string | null };
type Coffre = { creerRecettes: (o: object) => Recettes; sceller: (t: Record<string, string>, o: string[]) => Buffer; cleOffre: (o: string) => Buffer };
const coffre = async () => (await import(/* @vite-ignore */ path.join(KIT, "app/coffre.mjs"))) as unknown as Coffre;
const enClair = async () => (await coffre()).creerRecettes({ RACINE: KIT, cle: () => null, modules: () => [], cleModule: () => null });
/** une copie vendue : les recettes seulement dans recettes.clap, ouvertes avec la clé d'une offre factice */
async function vendue() {
  const C = await coffre(), d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-vendue-")), offre = crypto.randomUUID();
  const textes: Record<string, string> = { "CLAUDE.md": lire("CLAUDE.md") };
  for (const x of ["recettes", "recettes/styles"]) for (const f of fs.readdirSync(path.join(KIT, x))) if (f.endsWith(".md")) textes[`${x}/${f}`] = lire(`${x}/${f}`);
  fs.mkdirSync(path.join(d, "app")); fs.writeFileSync(path.join(d, "app", "licence-config.json"), "{}");
  fs.writeFileSync(path.join(d, "recettes.clap"), C.sceller(textes, [offre]));
  return C.creerRecettes({ RACINE: d, cle: () => C.cleOffre(offre), modules: () => [], cleModule: () => null });
}
const sujets = () => [...lire("recettes/categories.md").matchAll(/^\| `([a-z]+)` \| /gm)].map((m) => m[1]);
const styles = () => [...new Set([...lire("recettes/styles.md").matchAll(/^\| `([a-z_0-9]+)` \| [^|]*\| /gm)].map((m) => m[1]))];

describe("Clap 3.33 : une fiche par sujet et par style", () => {
  it("les 52 sujets ont leur fiche (la ligne, la pépite, la règle, les règles de tous), en clair comme dans une copie vendue", async () => {
    const S = sujets(); expect(S.length).toBe(52);
    const A = await enClair(), B = await vendue();
    expect(B.etat()).toBe("ok");
    for (const s of S) {
      const t = A.texte(`recettes/categories/${s}.md`) as string;
      expect(t, s).toContain("(`" + s + "`)");
      expect(t.split("## Où chercher la pépite")[1].split("## La règle")[0].trim().length, s).toBeGreaterThan(30);
      expect(t, s).toContain("**Vérité partout**");
      expect(t.length, s).toBeLessThan(s === "crimes" ? 11000 : 5000);   // une fiche, pas les 52
      expect(B.texte(`recettes/categories/${s}.md`), s).toBe(t);
    }
    // la règle est bien celle du sujet, pas celle du voisin
    expect(A.texte("recettes/categories/argent.md")).toContain("jamais de conseil pour investir");
    expect(A.texte("recettes/categories/peur.md")).not.toContain("conseil pour investir");
    expect(A.texte("recettes/categories/crimes.md")).toContain("**Le vrai visage du condamné**");
    expect(A.texte("recettes/categories/politique.md")).toContain("**Expliquer, jamais prendre parti**");
    expect(A.texte("recettes/categories/cinema.md")).toContain("**Œuvres protégées.**");
  });
  it("un sujet écrit par le client a sa fiche ; un nom inventé n'en a pas", async () => {
    for (const R of [await enClair(), await vendue()]) {
      expect(R.texte("recettes/categories/libre:la-peche.md")).toContain("# Les sujets libres");
      expect(R.texte("categories/libre")).toContain("**Vérité partout**");
      for (const n of ["recettes/categories/inconnu.md", "recettes/categories/../../app/serveur.md", "recettes/categories/.md"]) expect(R.texte(n), n).toBeNull();
    }
  });
  // rien n'est dit au début (jeu à regarder, conversation), ou la première phrase est imposée par une autre règle de la fiche
  const SANS_PREMIERE_PHRASE = ["echappe", "course", "descente", "illusion", "decoupe", "pixels", "combat", "sms", "chaquepays", "miniserie"];
  it("les 39 styles ont leur fiche, avec leur début et ce qu'on met dans sousTitres", async () => {
    const L = styles(); expect(L.length).toBe(39);
    const B = await vendue();
    for (const s of L) {
      const t = B.texte(`recettes/styles/${s}.md`) as string;
      expect(t, s).toBeTruthy();
      expect((t.match(/^## Le début/gm) || []).length, s).toBe(1);
      expect(t, s).toContain("sousTitres");
      for (const x of ["**Image 0**", ...(SANS_PREMIERE_PHRASE.includes(s) ? [] : ["**Première phrase**"]), "**Juste après**"]) expect(t, `${s} : ${x}`).toContain(x);
      if (!t.includes("**Leviers**")) { expect(t, s).toContain("recettes/jeux.md"); expect(lire("recettes/jeux.md")).toContain("leviers `orgueil` et `toi`"); }   // les 4 jeux ont les mêmes
    }
  });
  it("chaque recette citée quelque part existe vraiment (consignes, recettes, outils, serveur)", async () => {
    const R = await enClair(), manque: string[] = [];
    const voir = (f: string) => { for (const m of lire(f).matchAll(/recettes\/(?:styles\/|categories\/)?[a-z0-9_-]+\.md/g)) if (!R.texte(m[0]) && m[0] !== "recettes/x.md") manque.push(`${f} → ${m[0]}`); };
    voir("CLAUDE.md"); voir("app/serveur.mjs");
    for (const x of ["recettes", "recettes/styles", "outils"]) for (const f of fs.readdirSync(path.join(KIT, x))) if (/\.(md|py)$/.test(f)) voir(`${x}/${f}`);
    expect(manque).toEqual([]);
  });
  it("une partie citée (« Le vrai visage du condamné », « point 4 »…) existe dans la recette citée", () => {
    const manque: string[] = [];
    const voir = (f: string) => {
      for (const m of lire(f).matchAll(/`?(recettes\/[a-z_/-]+\.md)`?,? « ([^»]+) »/g)) { const r = path.join(KIT, m[1]); if (fs.existsSync(r) && !lire(m[1]).toLowerCase().includes(m[2].trim().toLowerCase())) manque.push(`${f} → ${m[1]} « ${m[2]} »`); }
      for (const m of lire(f).matchAll(/recettes\/accroche\.md`?,? (?:au )?point (\d+)/g)) if (!new RegExp(`^## ${m[1]}\\. `, "m").test(lire("recettes/accroche.md"))) manque.push(`${f} → accroche.md point ${m[1]}`);
    };
    voir("CLAUDE.md"); voir("app/serveur.mjs");
    for (const x of ["recettes", "recettes/styles", "outils"]) for (const f of fs.readdirSync(path.join(KIT, x))) if (/\.(md|py)$/.test(f)) voir(`${x}/${f}`);
    expect(manque).toEqual([]);
  });
});

describe("Clap 3.33 : le juge des accroches reçoit tout d'un coup", () => {
  const ACC = Array.from({ length: 10 }, (_, i) => ({ texte: `Ton café numéro ${i} a changé la nuit d'un roi.`, ecran: `Un roi, zéro sommeil`, image: "une tasse fumante", verrou: "Et le pire arrive au matin.",
    levier: ["toi", "curiosite", "enjeu", "rire", "vertige"][i % 5], sentiment: ["moi", "la_fin", "menti", "sourire"][i % 4], ton: "[deadpan]" }));
  function chaine(style = "dessin", categorie: string | null = "crimes") {
    const k = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-juge-"));
    fs.cpSync(path.join(KIT, "outils"), path.join(k, "outils"), { recursive: true, filter: (f) => !/__pycache__|\/cosy\b/.test(f) });
    const c = path.join(k, "donnees/comptes/essai"), v = path.join(c, "videos/roi"); fs.mkdirSync(v, { recursive: true });
    fs.writeFileSync(path.join(k, "donnees/comptes.json"), JSON.stringify({ actif: "essai", comptes: [{ id: "essai", nom: "Essai" }] }));
    fs.writeFileSync(path.join(k, "donnees/gouts.md"), "# Les goûts\n\n- jamais de bonjour\n");
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ categories: ["crimes"], ton_chaine: "piquant", videos: { roi: { titre: "Le roi", style, categorie, faits: [{ fait: "Un roi buvait du café.", sources: [] }] } } }));
    fs.writeFileSync(path.join(v, "accroches.json"), JSON.stringify({ pepite: "Le roi ne dormait plus.", fin: "Et il en est mort.", accroches: ACC }));
    return { k, v };
  }
  /** un faux Clap : reçoit la consigne du juge et répond comme le vrai serveur */
  async function juger(o: { k: string; v: string }, repondre: (q: Record<string, unknown>) => object) {
    let q: Record<string, unknown> = {};
    const clap = http.createServer((req, res) => { let b = ""; req.on("data", (x) => (b += x)); req.on("end", () => { q = JSON.parse(b); res.setHeader("content-type", "application/json"); res.end(JSON.stringify(repondre(q))); }); });
    await new Promise<void>((ok) => clap.listen(0, "127.0.0.1", ok));
    const p = spawn("python3", [path.join(o.k, "outils/juge_accroches.py"), "--compte", "essai", "--video", "roi"], { env: { ...process.env, CLAP_JETON: "jeton", CLAP_PORT: String((clap.address() as AddressInfo).port) } });
    let sortie = ""; p.stdout.on("data", (b) => (sortie += b)); p.stderr.on("data", (b) => (sortie += b));
    await new Promise((ok) => p.on("close", ok)); clap.close();
    return { q, sortie };
  }
  const RAPPORT = { notes: ACC.map((_, n) => ({ n, ressenti: "je veux savoir", sentiment: 1, criteres: Array(10).fill(n < 4 ? 1 : 0.5).map((x, i) => (i === 0 || i === 6 ? 1 : x)), defaut: "d", mieux: "m" })), resume: "r" };
  it("les accroches, la fin, les goûts et les faits sont dans la consigne ; les recettes du style et du sujet sont demandées au serveur", async () => {
    const o = chaine(), { q, sortie } = await juger(o, () => { fs.writeFileSync(path.join(o.v, "accroches-jugement.json"), JSON.stringify(RAPPORT)); return { fini: true }; });
    expect(q.recettes).toEqual(["recettes/juge-accroches.md", "recettes/styles/dessin.md", "recettes/categories/crimes.md"]);
    for (const x of ["0. {", "9. {", ACC[7].texte, "Et il en est mort.", "jamais de bonjour", "Un roi buvait du café.", "piquant"]) expect(String(q.consigne), x).toContain(x);
    expect(sortie).toContain("✅ 4 accroches notées 8 ou plus");
    expect(JSON.parse(fs.readFileSync(path.join(o.v, "accroches-jugement.json"), "utf8")).meilleures).toEqual([0, 1, 2, 3]);
  }, 30000);
  it("un jeu reçoit aussi la recette des jeux ; une vidéo sans sujet, pas de fiche de sujet", async () => {
    const o = chaine("quiz", null), { q } = await juger(o, () => ({ fini: true }));
    expect(q.recettes).toEqual(["recettes/juge-accroches.md", "recettes/styles/quiz.md", "recettes/jeux.md"]);
  }, 30000);
  it("un rapport entouré d'une phrase, ou seulement dit dans le mot de fin, n'est plus perdu", async () => {
    const a = chaine(), r = await juger(a, () => { fs.writeFileSync(path.join(a.v, "accroches-jugement.json"), "Voici mon rapport :\n```json\n" + JSON.stringify(RAPPORT) + "\n```"); return { fini: true }; });
    expect(r.sortie).toContain("✅ 4 accroches");
    const b = chaine(), t = await juger(b, () => ({ fini: true, texte: "Mon rapport : " + JSON.stringify(RAPPORT) }));
    expect(t.sortie).toContain("✅ 4 accroches");
    const c = chaine(), n = await juger(c, () => ({ fini: true, texte: "Je n'ai rien écrit.", erreur: "limite du forfait Claude atteinte" }));
    expect(n.sortie).toContain("Le juge n’a pas rendu son rapport (limite du forfait Claude atteinte)");
  }, 60000);
  it("le serveur met les recettes demandées dans la consigne, sans les consignes générales, et rend le mot de fin", async () => {
    const S = lire("app/serveur.mjs"), i = S.indexOf("async 'POST /api/juge-accroches'(req, res) {"), corps = S.slice(S.indexOf("{", i), S.indexOf("\n\t},", i) + 2).replace(/^\{/, "").replace(/\}$/, "");
    const vu: string[] = [], rep: { code: number; j: Record<string, unknown> }[] = [], R = await enClair();
    const f = new Function("req", "res", "jetonOk", "envoyer", "corps", "fs", "path", "dossier", "jugeSuivi", "RECETTES", "claudeTache", "noterConso", "mettreEnPause", "erreurJuge", `return (async () => {${corps}})()`);
    await f({}, {}, () => true, (_: unknown, code: number, j: string) => rep.push({ code, j: JSON.parse(j) }), async () => JSON.stringify({ compte: "essai", video: "roi", consigne: "NOTE.", recettes: ["recettes/juge-accroches.md", "recettes/categories/crimes.md", "recettes/inconnue.md"] }),
      { existsSync: () => true }, path, () => "/x", () => {}, R, async (c: string, _id: string, _p: null, type: string) => { vu.push(c, type); return { resultat: "mon mot de fin" }; }, () => {}, () => {}, () => undefined);
    expect(vu[1]).toBe("juge");
    expect(vu[0].startsWith("NOTE.\n\n<recette nom=\"recettes/juge-accroches.md\">")).toBe(true);
    expect(vu[0]).toContain("**Une accroche qui n'a pas 1 aux points 1 (claire) et 7 (vraie) a 0**");
    expect(vu[0]).toContain("<recette nom=\"recettes/categories/crimes.md\">\n# 🔍 Affaires criminelles");
    expect(vu[0]).not.toContain("inconnue");
    expect(rep[0]).toMatchObject({ code: 200, j: { fini: true, texte: "mon mot de fin" } });
    expect(S).toContain("const C = neuf || type === 'juge' ? null : consignesPour(RECETTES.consignesClaude(), type, poste?.style || null);");
  });
});
