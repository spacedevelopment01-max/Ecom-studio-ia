// Clap 3.27 : une vidéo ne s'arrête plus jamais sur « À revoir » parce que son début n'a pas été (re)jugé.
// Le contrôle exige un jugement du début de CETTE vidéo-là (outils/verifier.py) ; personne ne le refaisait quand la vidéo était
// remontée. Le contrôleur le fait maintenant lui-même avant chaque contrôle (outils/juge_debut.py --si-besoin).
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json, pathlib, tempfile, time; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const S = lire("app/serveur.mjs");
const debutFn = S.indexOf("export const sansJugementDebut");
const sansJugementDebut = new Function(S.slice(debutFn, S.indexOf("\n", debutFn)).replace(/export /, "") + "; return sansJugementDebut;")();

describe("Clap 3.27 : le contrôleur fait juger le début lui-même", () => {
  it("juge_debut --si-besoin ne juge que s'il manque le jugement de cette vidéo-là", () => {
    const out = PY(`import juge_debut as J
d = pathlib.Path(tempfile.mkdtemp()); V = d / 'video.mp4'; V.write_bytes(b'x' * 10)
(d / 'accroches.json').write_text('{}')
v = {'cree': time.strftime('%Y-%m-%d')}
r = [J.a_juger(v, d, V)]
(d / 'debut-jugement.json').write_text(json.dumps({'empreinte': J.empreinte(V)}))
r.append(J.a_juger(v, d, V))
(d / 'debut-jugement.json').write_text(json.dumps({'empreinte': 'un-autre-montage'}))
r.append(J.a_juger(v, d, V))
r.append(J.a_juger({'cree': '2026-11-01'}, d, V))
(d / 'accroches.json').unlink(); r.append(J.a_juger(v, d, V))
print(json.dumps(r))`);
    expect(JSON.parse(out)).toEqual([true, false, true, false, false]);
  });
  it("même date de départ que le contrôle (outils/verifier.py)", () => {
    expect(PY("import juge_debut as J, verifier as W; print(J.DATE_320 == W.DATE_320)")).toBe("True");
  });
  it("le serveur reconnaît les trois façons dont le contrôle dit « début pas jugé », et rien d'autre", () => {
    const msgs = JSON.parse(PY(`import juge_debut as J
d = pathlib.Path(tempfile.mkdtemp()); V = d / 'video.mp4'; V.write_bytes(b'x')
m = [J.jugement(d, V)[1]]
(d / 'debut-jugement.json').write_text('{pas du json'); m.append(J.jugement(d, V)[1])
(d / 'debut-jugement.json').write_text(json.dumps({'empreinte': 'autre'})); m.append(J.jugement(d, V)[1])
print(json.dumps(m, ensure_ascii=False))`));
    expect(msgs).toHaveLength(3);
    for (const m of msgs) expect(sansJugementDebut({ quoi: "début : " + m })).toBe(true);
    expect(sansJugementDebut({ quoi: "début : un spectateur neuf ne s'arrêterait pas (5/10)" })).toBe(false);
    expect(sansJugementDebut({ quoi: "le texte est coupé à 3 s" })).toBe(false);
  });
  it("le contrôleur lance le juge avant le contrôle, sans jamais remettre un ancien montage", () => {
    const ctl = S.slice(S.indexOf("async function controler("), S.indexOf("/** ce qu'une demande occupe"));
    const juge = ctl.indexOf("'juge_debut.py'"), verif = ctl.indexOf("'verifier.py'");
    expect(juge).toBeGreaterThan(0);
    expect(juge).toBeLessThan(verif);
    expect(ctl).toContain("'--si-besoin'");
    expect(ctl).toContain("sansJugementDebut");              // un juge qui n'a pas pu passer : contrôle à refaire, pas une correction
    expect(ctl).toMatch(/fais juger le vrai début \(« \$\{PYN\} outils\/juge_debut\.py/);   // la correction le dit aussi
    expect(lire("outils/juge_debut.py")).toContain("'--si-besoin' not in a and rang(");
  });
  it("pour de vrai : le juge du début passe avant le contrôle ; s'il n'a pas pu passer, la vidéo n'est pas envoyée en correction", async () => {
    const i = S.indexOf("async function controler(");
    const code = S.slice(S.indexOf("/** 3.25 : la voix de la vidéo a été fabriquée"), i).replace(/export /g, "") + S.slice(i, S.indexOf("\n}\n", i) + 3);
    const lancer = async (jugeOk: boolean) => {
      const etat: any = { videos: { v1: { id: "v1" } }, demandes: [] }, appels: string[] = [];
      const f = new Function("modifier", "journal", "outil", "json", "path", "fs", "RACINE", "claudeTache", "consigneRelecture", "noterConso", "chef", "noterDuree", "PYN", "nouvelId", "dossier", "TOURS_MAX", "PASSAGES_MAX",
        code + "; return controler;")(
        (_c: string, fn: any) => fn(etat), () => {},
        async (a: string[]) => { const nom = a[0].split("/").pop()!; appels.push(nom); return { code: nom === "juge_debut.py" && !jugeOk ? 1 : 0, err: "" }; },
        (f: string) => (f.endsWith("verification.json") ? { problemes: [{ gravite: "a_corriger", quoi: "début : le vrai début n’a pas été jugé : lance outils/juge_debut.py une fois la vidéo rendue", moment: "0 s" }], planches: [] } : { problemes: [], resume: "ok" }),
        { join: (...a: string[]) => a.join("/") }, { unlinkSync: () => {}, existsSync: () => false }, "/r", async () => ({}), () => "", () => {}, { postes: new Map() }, () => {}, "python", () => "id", () => "/d", 2, 5);
      await f({ c: "c", v: { ...etat.videos.v1 }, s: { video: "1", textes: "t" }, partiel: false }, {});
      return { appels, k: etat.videos.v1.controle, demandes: etat.demandes };
    };
    const rate = await lancer(false);
    expect(rate.appels).toEqual(["juge_debut.py", "verifier.py"]);
    expect(rate.k.statut).toBe("a_refaire");          // réessayé plus tard, comme une panne : pas une faute de la vidéo
    expect(rate.demandes).toHaveLength(0);           // aucune correction demandée pour rien
  });
  it("VERSION et la note pour le client", () => {
    expect(lire("VERSION").trim()).toBe("3.27");
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.27 — Une vidéo ne s’arrête plus sur « À revoir » parce que son début n’a pas été jugé.*Si tu étais avant la 3\.26 : Un nouveau style/m);
  });
});
