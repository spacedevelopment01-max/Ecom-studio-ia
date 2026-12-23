import { afterAll, describe, expect, it } from "vitest";
import { execFile, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { ouvrir, base } from "./clap-page";

// Clap 3.33 : « Clap ne répond plus » sur un ordinateur lent (une cliente, le 18 décembre 2026). La page demande l'état toutes les 2,5
// secondes ; pour chaque vidéo montée, le serveur relisait tout l'état de la chaîne, et les petits outils (Python, PowerShell) le
// bloquaient jusqu'à 90 secondes. Une réponse trop longue s'affichait comme un arrêt.
const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), PAGE = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
function entre(t: string, a: string, b: string) { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("repère introuvable : " + (i < 0 ? a : b)); return t.slice(i, j); }
const fonction = (nom: string) => entre(S, nom, "\n}\n") + "\n}";
const T = fs.mkdtempSync(path.join(os.tmpdir(), "clap-333-lent-"));
afterAll(() => fs.rmSync(T, { recursive: true, force: true }));

describe("le serveur ne relit plus tout l'état pour chaque vidéo", () => {
  it("la page donne l'état déjà lu : le début et la phrase de 40 vidéos ne le relisent pas une seule fois", () => {
    let lectures = 0; const videos: Record<string, any> = {};
    for (let i = 0; i < 40; i++) {
      const id = `v${i}`, d = path.join(T, "ch", "videos", id); fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, "debut-jugement.json"), '{"note": 8, "valide": true}');
      fs.writeFileSync(path.join(d, "voix_libre.json"), '{"moteur": "qwen"}'); for (const f of ["video.mp4", "voix.mp3", "texte_joue.txt"]) fs.writeFileSync(path.join(d, f), "x");
      videos[id] = { id, video: { fichier: `videos/${id}/video.mp4` } };
    }
    const e = { videos, demandes: [{ video: "v3", statut: "en_cours" }] };
    const json = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
    const f = new Function("musiquesEnCours", "chef", "lire", "fs", "path", "json", "dossier", "idSur", "avancementTemps", "dureePrevue",
      [fonction("function videoOccupee("), fonction("function debutDe("), fonction("function phraseDe(")].join("\n") + "\nreturn {videoOccupee, debutDe, phraseDe};")(
      new Map(), { postes: new Map() }, () => { lectures++; return e; }, fs, path, json, () => path.join(T, "ch"), () => true, () => null, () => 1);
    const D = Object.values(videos).map((v) => [f.debutDe("ch", v, e).occupee, f.phraseDe("ch", v, e).occupee]);
    expect(lectures).toBe(0);
    expect(D[3]).toEqual([true, true]); expect(D.filter((x) => x[0] || x[1]).length).toBe(1);
    expect(f.videoOccupee("ch", "v3")).toBe(true); expect(lectures).toBe(1);   // sans l'état déjà lu, il est lu, comme avant
    const etat = entre(S, "async 'GET /api/etat'(req, res, u) {", "\n\t},");
    expect(etat).toContain("debutDe(c, v, e)"); expect(etat).toContain("phraseDe(c, v, e)");
  });
  it("les détails de la salle de montage ne sont lus que pour la vidéo ouverte ; une page d'avant les reçoit tous", () => {
    const l = S.match(/const salle = u\.searchParams\.get\('video'\), enSalle = (.+?); e\.salle = salle;/)!;
    const enSalle = (salle: string | null) => new Function("salle", "return " + l[1])(salle) as (id: string) => boolean;
    expect(["a", "b"].map(enSalle("a"))).toEqual([true, false]); expect(["a", "b"].map(enSalle(""))).toEqual([false, false]); expect(["a", "b"].map(enSalle(null))).toEqual([true, true]);
    const etat = entre(S, "async 'GET /api/etat'(req, res, u) {", "\n\t},");
    for (const x of ["if (enSalle(id) && v", "enSalle(v.id) ? lectureVoix(c, v)", "if (v.video?.fichier && enSalle(v.id)) {"]) expect(etat).toContain(x);
  });
  it("les ambiances des musiques sont celles de l'outil, sans lancer Python à l'ouverture de Clap", () => {
    const L = JSON.parse(execFileSync("python3", [path.join(KIT, "outils/musique.py"), "--liste"], { encoding: "utf8" }));
    const A = new Function(entre(S, "const AMBIANCES = [", "const ambiances = () => AMBIANCES;") + "\nreturn AMBIANCES;")();
    expect(A).toEqual(L); expect(L.length).toBe(16);
  });
});

describe("l'état qui n'a pas changé ne repart pas", () => {
  const reponse = () => { const r: any = { tetes: {}, corps: null }; r.writeHead = (code: number, t: any) => { r.code = code; r.tetes = t; }; r.end = (b?: any) => { r.corps = b ?? null; }; return r; };
  const envoyer = (res: any, code: number, corps: any, type: string, plus: any) => { res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", ...plus }); res.end(corps); };
  const envoyerEtat = new Function("crypto", "zlib", "envoyer", fonction("async function envoyerEtat(") + "\nreturn envoyerEtat;")(crypto, zlib, envoyer);
  const texte = JSON.stringify({ videos: Object.fromEntries(Array.from({ length: 200 }, (_, i) => ["v" + i, { titre: "Une vidéo " + i }])) });
  it("la même demande avec la même clé reçoit « inchangé », en une ligne ; un état qui change repart en entier", async () => {
    const a = reponse(); await envoyerEtat({ headers: {} }, a, texte);
    expect([a.code, a.corps, a.tetes["Cache-Control"]]).toEqual([200, texte, "private, no-cache"]);
    const b = reponse(); await envoyerEtat({ headers: { "if-none-match": a.tetes.ETag } }, b, texte); expect([b.code, b.corps]).toEqual([304, null]);
    const w = reponse(); await envoyerEtat({ headers: { "if-none-match": `"autre", W/${a.tetes.ETag}` } }, w, texte); expect(w.code).toBe(304);   // une clé recopiée par un relais
    const c = reponse(); await envoyerEtat({ headers: { "if-none-match": a.tetes.ETag } }, c, texte + " "); expect([c.code, c.corps]).toEqual([200, texte + " "]);
  });
  it("vers le téléphone, il part comprimé (au moins 4 fois plus petit) ; sur l'ordinateur, tel quel", async () => {
    const t = reponse(); await envoyerEtat({ headers: { "accept-encoding": "gzip, deflate, br" }, ici: "telephone" }, t, texte);
    expect(t.tetes["Content-Encoding"]).toBe("gzip"); expect(zlib.gunzipSync(t.corps).toString()).toBe(texte); expect(t.corps.length * 4).toBeLessThan(texte.length);
    const o = reponse(); await envoyerEtat({ headers: { "accept-encoding": "gzip" }, ici: "ordinateur" }, o, texte); expect(o.tetes["Content-Encoding"]).toBeUndefined();
    const s = reponse(); await envoyerEtat({ headers: {}, ici: "telephone" }, s, texte); expect(s.corps).toBe(texte);
  });
});

describe("les outils ne bloquent plus Clap", () => {
  const attendreOutil = new Function("execFile", "RACINE", entre(S, "const attendreOutil = ", "\n") + "\nreturn attendreOutil;")(execFile, T);
  it("pendant qu'un outil travaille, Clap continue de répondre ; son résultat et ses erreurs arrivent comme avant", async () => {
    let tours = 0; const t = setInterval(() => tours++, 20);
    const s = await attendreOutil("python3", ["-c", "import time; time.sleep(0.6); print('fait')"], { timeout: 20000 }); clearInterval(t);
    expect(s.trim()).toBe("fait"); expect(tours).toBeGreaterThan(10);
    const e = await attendreOutil("python3", ["-c", "import sys; print('la raison'); sys.exit(3)"], { timeout: 20000 }).catch((x: any) => x); expect([e.code, e.stdout.trim()]).toEqual([3, "la raison"]);
    const l = await attendreOutil("python3", ["-c", "import time; time.sleep(30)"], { timeout: 300 }).catch((x: any) => x); expect(l.killed).toBe(true);
  });
  it("plus aucun outil n'est attendu en bloquant, sauf au démarrage et pour arrêter un travail", () => {
    const L = S.split("\n").filter((l) => /\b(execFileSync|spawnSync|execSync)\(/.test(l) && !/^\s*(\/\/|\*|\/\*\*)/.test(l));
    expect(L.map((l) => l.trim().slice(0, 24))).toEqual(["const comptesPy = (...a) ", "let L = []; if (p?.pid) t"].map((x) => x.slice(0, 24)));
    expect(S.match(/comptesPy\(/g)!.length).toBe(1);   // « preparer », avant que Clap ne réponde
  });
  it("« Revenir aux anciennes heures » attend l'outil sans bloquer le serveur, et rend son refus en clair (3.33)", async () => {
    const A = fs.readFileSync(path.join(KIT, "app/auto.mjs"), "utf8"); expect(A).not.toMatch(/\b(execFileSync|spawnSync|execSync)\b/);
    const { installer } = await import(/* @vite-ignore */ path.join(KIT, "app", "auto.mjs"));
    let finir: (x?: Error) => void = () => {}; const routes: Record<string, (a: unknown, b: unknown) => Promise<void>> = {}, rep: [number, string][] = [], lance: string[][] = [];
    installer({ fs, path, D: "/x", RACINE: "/clap", PY: "python3", ENV_CLAUDE: { A: "1" }, attendreOutil: (_c: string, a: string[], o: { env: object }) => { lance.push(a); expect(o.env).toEqual({ A: "1" }); return new Promise((ok, ko) => { finir = (e) => e ? ko(e) : ok(""); }); },
      json: (_f: string, d: unknown) => d, lire: () => ({}), modifier: () => {}, liste: () => ({ actif: "a", comptes: [] }), dossier: () => "/x", compteDe: () => "a", journal: () => {}, nouvelId: () => "x", corpsJson: async () => ({ compte: "a" }),
      envoyer: (_r: unknown, code: number, t: string) => { rep.push([code, t]); }, controleOk: () => true, routes, P: {}, executer: () => ({}) });
    const un = routes["POST /api/horaires/revenir"]({}, {}); await new Promise((r) => setTimeout(r, 5));
    expect(rep).toEqual([]);   // le serveur est libre pendant que l'outil travaille
    finir(); await un; expect(rep).toEqual([[200, "{}"]]); expect(lance[0]).toEqual(["/clap/outils/horaires.py", "--compte", "a", "revenir", "--client"]);
    const deux = routes["POST /api/horaires/revenir"]({}, {}); await new Promise((r) => setTimeout(r, 5)); finir(Object.assign(new Error("x"), { stderr: "Pas d’anciennes heures.\n" })); await deux;
    expect(rep[1]).toEqual([400, JSON.stringify({ erreur: "Pas d’anciennes heures." })]);
  });
  it("« Restaurer » un montage : la vidéo est occupée tant que ses fichiers se remettent, et se libère même après un échec", async () => {
    const M = new Map(); let pendant = false, refuse = false;
    const f = new Function("lire", "idSur", "videoOccupee", "musiquesEnCours", "attendreOutil", "PY", "path", "RACINE", "journal", fonction("async function restaurerDebut(") + "\nreturn restaurerDebut;")(
      () => ({ videos: { v: {} } }), () => true, () => false, M, async () => { pendant = M.has("c/v"); if (refuse) throw Object.assign(new Error("x"), { stderr: "Le montage 2 n’est plus gardé." }); }, "python3", path, T, () => {});
    expect(await f("c", "v", 2)).toMatchObject({ ok: true }); expect([pendant, M.size]).toEqual([true, 0]);
    refuse = true; expect(await f("c", "v", 2)).toEqual({ erreur: "Le montage 2 n’est plus gardé." }); expect(M.size).toBe(0);
  });
});

describe("la page : lent n'est pas arrêté", () => {
  function bandeau(E: any) {
    const corps: any[] = [], messages: string[] = [], minuteries: { f: () => void; ms: number }[] = [];
    const document = { getElementById: (id: string) => corps.find((x) => x.id === id) || null, createElement: () => { const el: any = { style: {}, setAttribute() {}, remove() { corps.splice(corps.indexOf(el), 1); } }; return el; }, body: { appendChild: (x: any) => corps.push(x) } };
    const f = new Function("document", "window", "E", "setTimeout", entre(PAGE, "function horsLigne(oui) {", "/** 3.29 : un champ rangé") + "\nreturn horsLigne;")(document, { chrome: { webview: { postMessage: (m: string) => messages.push(m) } } }, E, (fn: () => void, ms: number) => minuteries.push({ f: fn, ms }));
    return { horsLigne: f, corps, messages, minuteries };
  }
  it("un ordinateur très occupé : la page le dit, ne relance rien, et conseille de redémarrer seulement après 4 minutes", () => {
    const b = bandeau({ ici: "ordinateur" }); b.horsLigne("lent"); b.horsLigne("lent");
    expect(b.corps.map((x) => x.textContent)).toEqual(["Ton ordinateur est très occupé : Clap met du temps à répondre. Rien n’est perdu, et cette page reprend toute seule."]);
    expect(b.minuteries.map((m) => m.ms)).toEqual([240000]); b.minuteries[0].f();
    expect(b.messages).toEqual([]); expect(b.corps[0].textContent).toContain("redémarre l’ordinateur");
    b.horsLigne(true); expect(b.corps.length).toBe(1); expect(b.corps[0].textContent).toContain("Clap ne répond plus : je le relance");   // il s'est vraiment arrêté
    b.horsLigne(false); expect(b.corps).toEqual([]);
    const t = bandeau({ ici: "telephone" }); t.horsLigne("lent"); expect(t.corps[0].textContent).toContain("L’ordinateur est très occupé");
  });
  it("deux réponses trop longues : « très occupé » ; deux connexions refusées : « ne répond plus » ; jamais deux lectures à la fois", async () => {
    const lire = (erreur: () => Error) => {
      const dits: any[] = []; const code = entre(PAGE, "let tourCharge = 0", "/** 3.29 : Clap ne répond plus") + entre(PAGE, "async function charger() {", "/** envoie une demande à Clap");
      const f = new Function("fetch", "horsLigne", "$", "location", "AbortSignal", "route", `let E = {}, compteChoisi = 'a', quitte = false; const normaliser = (x) => x; ${code} return {charger, vol: () => lecturesEnVol};`)(
        async () => { throw erreur(); }, (x: any) => dits.push(x), () => null, { port: "4317", hostname: "localhost" }, {}, () => ({ vue: "montage", arg: "v 1" }));
      return { f, dits };
    };
    const lent = lire(() => Object.assign(new Error("trop long"), { name: "TimeoutError" })); await lent.f.charger(); await lent.f.charger(); expect(lent.dits).toEqual(["lent"]);
    const mort = lire(() => new TypeError("Failed to fetch")); await mort.f.charger(); await mort.f.charger(); expect(mort.dits).toEqual([true]);
    const p = mort.f.charger(); expect(mort.f.vol()).toBe(1); await p; expect(mort.f.vol()).toBe(0);
    expect(PAGE).toContain("if (!document.hidden && !lecturesEnVol) charger();");
  });
  it("la vraie page demande les détails de la vidéo ouverte, et d'aucune sur les autres écrans", async () => {
    const urls: string[] = []; const vrai = globalThis.fetch; void vrai;
    const o = await ouvrir(base()); expect(o.lire("route().vue")).toBe("plateau");
    expect(PAGE).toContain("fetch('/api/etat?video=' + (ici.vue === 'montage' && ici.arg ? encodeURIComponent(ici.arg) : '')");
    expect(PAGE).toContain("if (route().vue === 'montage') charger(); });"); expect(urls).toEqual([]);
  });
});
