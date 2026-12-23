// Clap 2.94 (6 décembre 2026, « je l'ai vendu le produit donc on doit arrêter tous ses bugs ») : chez un client Windows dont le
// dossier porte un nom accentué, FFmpeg passait par le raccourci systeme/bin/ffmpeg.cmd et échouait (contrôle impossible, création
// de voix ratée sans raison visible) ; la voix d'une vidéo restait sur « 97 % · morceau 2 sur 13 ».
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), P = lire("app/page.html");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", timeout: 60000 });

describe("FFmpeg est toujours appelé directement, jamais par le raccourci .cmd (2.94)", () => {
  const choix = (which: string, remotion: string, win = "True") => py(`import systeme as s
s.WIN = ${win}
s.shutil.which = lambda n: ${which}.get(n)
s._remotion = lambda n: ${remotion}.get(n)
import os; os.environ.pop('BOBINE_FFMPEG', None); os.environ.pop('BOBINE_FFPROBE', None)
print(s.ffmpeg()); print(s.ffprobe())`).stdout.trim().split("\n");
  it("sous Windows, le .cmd trouvé dans le PATH est remplacé par le vrai programme du moteur vidéo", () => {
    expect(choix(`{'ffmpeg': r'C:\\Clap\\systeme\\bin\\ffmpeg.CMD', 'ffprobe': r'C:\\Clap\\systeme\\bin\\ffprobe.cmd'}`,
      `{'ffmpeg': r'C:\\Clap\\moteur\\ffmpeg.exe', 'ffprobe': r'C:\\Clap\\moteur\\ffprobe.exe'}`))
      .toEqual(["C:\\Clap\\moteur\\ffmpeg.exe", "C:\\Clap\\moteur\\ffprobe.exe"]);
  });
  it("un vrai FFmpeg de l'ordinateur reste préféré ; sur Mac, rien ne change", () => {
    expect(choix(`{'ffmpeg': r'C:\\ffmpeg\\ffmpeg.exe', 'ffprobe': r'C:\\ffmpeg\\ffprobe.exe'}`, `{}`)).toEqual(["C:\\ffmpeg\\ffmpeg.exe", "C:\\ffmpeg\\ffprobe.exe"]);
    expect(choix(`{'ffmpeg': '/opt/homebrew/bin/ffmpeg', 'ffprobe': '/opt/homebrew/bin/ffprobe'}`, `{}`, "False")).toEqual(["/opt/homebrew/bin/ffmpeg", "/opt/homebrew/bin/ffprobe"]);
  });
  it("sans FFmpeg dans le PATH : celui du moteur vidéo", () => {
    expect(choix(`{}`, `{'ffmpeg': '/m/ffmpeg', 'ffprobe': '/m/ffprobe'}`, "False")).toEqual(["/m/ffmpeg", "/m/ffprobe"]);
  });
});

describe("la création d'une voix dit pourquoi elle a raté (2.94)", () => {
  const raison = (rc: number, out: string, err: string) => py(`import voix_atelier as A
class P: pass
p = P(); p.returncode = ${rc}; p.stdout = ${JSON.stringify(out)}; p.stderr = ${JSON.stringify(err)}
der = (p.stdout.strip().split('\\n') or [''])[-1]
print(A.raison(p, der))`).stdout.trim();
  it("le message de voix_libre.py passe tel quel", () => {
    expect(raison(10, "Je n’ai pas réussi à faire sonner cette voix comme une voix d’homme en 5 essais : rien n’est gardé", ""))
      .toMatch(/^Je n’ai pas réussi à faire sonner/);
  });
  it("une erreur technique devient une phrase claire (mémoire, téléchargement, disque), sinon sa dernière ligne", () => {
    expect(raison(1, "Je télécharge le créateur de voix (une seule fois, environ 4,3 Go, gratuit)…", "Traceback\n  File x\nRuntimeError: DefaultCPUAllocator: not enough memory"))
      .toMatch(/plus assez de mémoire/);
    expect(raison(1, "Je télécharge le créateur de voix…", "Traceback\nrequests.exceptions.ConnectionError: Max retries exceeded")).toMatch(/pas pu se télécharger/);
    expect(raison(1, "", "OSError: [Errno 28] No space left on device")).toMatch(/place sur le disque/);
    expect(raison(1, "", "Traceback\nsubprocess.CalledProcessError: Command 'ffmpeg' returned non-zero exit status 1."))
      .toBe("Erreur technique : subprocess.CalledProcessError: Command 'ffmpeg' returned non-zero exit status 1.");
  });
  it("un arrêt brutal sans message", () => {
    expect(raison(3221225477, "", "")).toMatch(/arrêté brutalement/);
  });
  it("le serveur garde le détail dans le journal, la page affiche la raison", () => {
    expect(S).toContain("journal('atelier de la voix, erreur :'");
    expect(P).toContain("A.erreurs[0] && !/^La voix ne s’est pas créée\\.?$/.test(A.erreurs[0]) ? A.erreurs[0]");
  });
});

describe("la barre de la voix gratuite suit les morceaux faits, et une voix figée s'arrête (2.94)", () => {
  const debut = S.indexOf("/** le temps restant d'une voix gratuite");
  const code = S.slice(debut, S.indexOf("/** {pct, restant_s", debut));
  const g0 = S.indexOf("const GARDE_VOIX"), g1 = S.indexOf("/** un travail sans étapes connues");
  const f = new Function("json", code + S.slice(g0, g1) + "; return {restantMorceaux, delaiMorceau, gardeVoix, GARDE_VOIX};");
  it("temps restant = durée moyenne d'un morceau × morceaux restants, moins le temps passé sur le morceau en cours", () => {
    const { restantMorceaux } = f(() => null);
    // 2 morceaux sur 13 en 600 s : 300 s par morceau ; 11 restants = 3300 s ; 100 s déjà passées sur le 3e
    expect(restantMorceaux({ fait: 2, total: 13, debut: 1000, dernier: 1600 }, 1700)).toBe(3200);
    expect(restantMorceaux({ fait: 0, total: 13, debut: 1000 }, 1700)).toBeNull();
  });
  it("le délai avant de déclarer une voix bloquée : 90 min pour le premier morceau, puis 6 × la moyenne, jamais moins de 30 min", () => {
    const { delaiMorceau } = f(() => null);
    expect(delaiMorceau({ fait: 0, total: 13, debut: 0 })).toBe(90 * 60);
    expect(delaiMorceau({ fait: 2, total: 13, debut: 0, dernier: 120 })).toBe(30 * 60);
    expect(delaiMorceau({ fait: 2, total: 13, debut: 0, dernier: 1200 })).toBe(3600);
  });
  it("aucun morceau ne s'est terminé depuis trop longtemps : la voix est arrêtée avec la raison", () => {
    vi.useFakeTimers();
    let t = 0, a: any = { fait: 1, total: 13, debut: 0, dernier: 300 }, raison = "";
    const { gardeVoix, GARDE_VOIX } = f(() => a);
    const h = gardeVoix("x", (r: string) => { raison = r; }, () => t);
    t = 60; vi.advanceTimersByTime(GARDE_VOIX.tous_les_ms);           // premier regard : morceau 1 vu
    t = 60 + 29 * 60; vi.advanceTimersByTime(GARDE_VOIX.tous_les_ms); // 29 min : on attend encore
    expect(raison).toBe("");
    a = { ...a, fait: 2, dernier: 2000 }; t = 2000; vi.advanceTimersByTime(GARDE_VOIX.tous_les_ms);   // il avance : on repart de zéro
    t = 2000 + 31 * 60; vi.advanceTimersByTime(GARDE_VOIX.tous_les_ms);
    expect(raison).toBe("");                                           // moyenne 1000 s × 6 = 100 min : pas encore
    t = 2000 + 101 * 60; vi.advanceTimersByTime(GARDE_VOIX.tous_les_ms);
    expect(raison).toMatch(/aucun morceau de voix n’a avancé depuis 101 minutes \(morceau 3 sur 13\)/);
    clearInterval(h); vi.useRealTimers();
  });
  it("la voix fabriquée par Clap seul suit les morceaux ; une voix bloquée finit en erreur claire, sans rien payer", () => {
    expect(S).toContain("poste.derniere = 'enregistre la voix'; poste.direct = true;");
    expect(S).toContain("if (p.direct) {");
    expect(S).toMatch(/else if \(bloquee\) \{[^\n]*\n\s*y\.statut = 'erreur'; y\.reponse = `La voix gratuite s’est bloquée/);
    expect(lire("outils/voix_libre.py")).toContain("'dernier': time.time()");
  });
});

describe("le rapport d'aide montre aussi la voix ratée et le contrôle arrêté (2.94)", () => {
  it("création de voix et contrôle en erreur entrent dans « Dernières erreurs »", () => {
    expect(S).toContain("erreurs.push({quand: A.fin || A.quand, type: 'création de voix', reponse: A.erreurs[0]})");
    expect(S).toContain("type: 'contrôle ' + v.id");
    expect(S).toContain("journal('contrôle automatique impossible', c, v.id, der.slice(0, 300)");
  });
});

// ——— la nuit de corrections (2.94, suite) ———
const A = lire("app/auto.mjs");
const fonction = (src: string, debut: string, fin: string) => { const i = src.indexOf(debut); return src.slice(i, src.indexOf(fin, i)); };
const REMOTION_FF = path.join(KIT, "moteur/node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg");
// les 42 filtres du FFmpeg du moteur vidéo (Remotion 4, FFmpeg 7.1), le seul FFmpeg de bien des clients (Windows surtout)
const FILTRES_MOTEUR = new Set("acopy adelay aformat amerge amix anull apad aresample asetpts asetrate atempo atrim loudnorm pan silencedetect volume anullsrc sine colorspace copy crop fieldorder format hflip null palettegen paletteuse rotate scale split tinterlace tonemap transpose trim vflip zscale nullsrc concat abuffer buffer abuffersink buffersink".split(" "));

describe("le FFmpeg réduit du moteur vidéo suffit à tous les outils (2.94)", () => {
  const outils = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? (d.name === "__pycache__" ? [] : outils(path.join(dir, d.name))) : d.name.endsWith(".py") ? [path.join(dir, d.name)] : []);
  const fichiers = outils(path.join(KIT, "outils")).map((f) => [path.relative(KIT, f), fs.readFileSync(f, "utf8")] as const);
  it("aucun outil n'écrit de son ou d'image « brut » ni n'utilise l'entrée lavfi (absents de ce FFmpeg)", () => {
    // une sortie (pas une entrée : « -f f32le … -i fichier » se lit très bien)
    const fautes = fichiers.flatMap(([f, t]) => [...t.matchAll(/'-f', '(s16le|f32le|rawvideo|lavfi)'(.{0,60})/g)].filter((m) => m[1] === "lavfi" || !m[2].includes("'-i'")).map((m) => `${f} : ${m[1]}`));
    expect(fautes).toEqual([]);
  });
  it("chaque filtre de -vf / -af / -filter_complex existe dans ce FFmpeg", () => {
    const fautes: string[] = [];
    for (const [f, t] of fichiers) for (const m of t.matchAll(/'-(?:vf|af|filter_complex)', f?(["'])(.*?)\1/g)) {
      for (const n of m[2].replace(/'[^']*'/g, "").split(/[,;]/).map((x) => x.replace(/^\s*(\[[^\]]*\])*\s*/, "").split(/[=\[ ]/)[0].trim()).filter((x) => /^[a-z]/.test(x)))
        if (!FILTRES_MOTEUR.has(n) && !(f.endsWith("physique/controle.py") && ["drawtext", "tile"].includes(n))) fautes.push(`${f} : ${n}`);
    }
    expect(fautes).toEqual([]);
  });
  it.runIf(fs.existsSync(REMOTION_FF))("son, images, sonie et silence se lisent avec ce FFmpeg", () => {
    const d = fs.mkdtempSync(path.join(KIT, "..", ".essai-ff-"));
    try {
      const env = { ...process.env, LD_LIBRARY_PATH: path.dirname(REMOTION_FF), BOBINE_FFMPEG: REMOTION_FF };
      spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=180x320:d=3:r=30", "-f", "lavfi", "-i", "sine=d=3", "-c:v", "libx264", "-c:a", "aac", "-shortest", path.join(d, "t.mp4")]);
      const r = spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})
import systeme, pathlib
D = pathlib.Path(${JSON.stringify(d)})
print(len(systeme.pcm16(['-i', D / 't.mp4'], 16000)) // 2)
print(len(systeme.images_grises(['-i', D / 't.mp4'], 36, 64, 4)) // (36 * 64))
i, tp = systeme.sonie(D / 't.mp4'); print(round(i), round(tp))
systeme.silence_wav(D / 'm.wav', 1.5); print(len(systeme.pcm16(['-i', D / 'm.wav'], 44100)) // 2)`], { encoding: "utf8", env, timeout: 120000 });
      const [n, im, so, mu] = r.stdout.trim().split("\n");
      expect(Math.abs(Number(n) - 48000)).toBeLessThan(1000);
      expect(Number(im)).toBeGreaterThanOrEqual(12);
      expect(so).toMatch(/^-\d+ -\d+$/);
      expect(Number(mu)).toBe(66150);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
});

describe("un double clic ne lance jamais deux fois le même travail (2.94)", () => {
  const code = fonction(S, "export function doublon", "const PARTIES =").replace("export ", "");
  const doublon = new Function(code + "; return doublon;")();
  const t0 = Date.parse("2026-12-06T22:00:00Z");
  const d = { type: "payer_voix", video: "lion", accroche: 1, prix: 0 };
  it("la même demande, il y a moins de 20 s et pas finie : la première est rendue", () => {
    const e = { demandes: [{ ...d, id: "a", statut: "en_attente", quand: new Date(t0 - 5000).toISOString(), compte: "c" }] };
    expect(doublon(e, d, t0)?.id).toBe("a");
    expect(doublon(e, { ...d, accroche: 2 }, t0)).toBeNull();
    expect(doublon(e, d, t0 + 30000)).toBeNull();
    expect(doublon({ demandes: [{ ...e.demandes[0], statut: "faite" }] }, d, t0)).toBeNull();
  });
  it("deux messages différents à la suite ne sont jamais pris pour un double clic", () => {
    const m = { type: "message", video: "lion", message: "fais-la plus courte" };
    const e = { demandes: [{ ...m, id: "a", statut: "en_cours", quand: new Date(t0 - 3000).toISOString() }] };
    expect(doublon(e, { ...m, message: "et change la musique" }, t0)).toBeNull();
    expect(doublon(e, m, t0)?.id).toBe("a");
  });
  it("le serveur s'en sert, et refuse de relancer une chaîne déjà lancée", () => {
    expect(S).toContain("const pareille = doublon(lire(c), d); if (pareille) return envoyer(res, 200, JSON.stringify(pareille));");
    expect(S).toContain("if (e.lancee) throw new Error('Ta chaîne est déjà lancée");
  });
  it("la page n'envoie pas deux fois la même demande en route", () => {
    expect(P).toContain("function uneFois(cle, f) { if (enVol.has(cle)) return enVol.get(cle);");
    expect(P).toMatch(/function demander\(type, donnees = \{\}, compte\) \{ return uneFois\(/);
    expect(P).toContain("const poster = (url, corps) => uneFois(");
  });
  it("une vidéo n'est jamais envoyée deux fois à Post for Me en même temps ; Pilote ne repaie pas une voix arrêtée", () => {
    expect(A).toContain("const k = `${c}/${id}`; if (enEnvoi.has(k)) return enEnvoi.get(k);");
    expect(A).toContain("['erreur', 'annulee', 'arretee'].includes(derniere.statut)");
  });
  it("une demande qui attend le moteur vidéo s'annule aussi", () => {
    expect(S).toContain("d.id === id && (d.statut === 'en_attente' || d.statut === 'attente_moteur' ||");
    expect(P).toContain("d.statut === 'en_attente' || d.statut === 'attente_moteur' ? `data-a=\"annuler\"");
  });
});

describe("la page reste vivante et garde ce qu'il a ouvert ou tapé (2.94)", () => {
  it("l'état se recharge même quand il écrit (la réponse de Clap arrive), jamais quand la page est cachée", () => {
    expect(P).toContain("setInterval(() => { if (!document.hidden && !lecturesEnVol) charger(); }, 2500);");
    expect(P).toContain("addEventListener('visibilitychange'");
    // 3.29 : seulement tant qu'il s'en sert (avant, une liste restée sélectionnée après un clic figeait la page pour de bon)
    expect(P).toContain("if (!force && a?.closest?.('#contenu') && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) {");
    expect(P).toContain("if (texte ? (repos < 120000 || (a.value && !a.dataset.g)) : repos < 10000) return;");
  });
  it("un bloc ouvert reste ouvert ; les champs de la licence gardent ce qu'il a tapé", () => {
    expect(P).toContain("const ouverts = new Map([...document.querySelectorAll('#contenu details')]");
    expect(P).toContain('id="aj_commande" data-g="aj_commande"');
    expect(P).toContain('id="aj_email" data-g="aj_email"');
  });
  it("les refus du serveur se disent (mise à jour, chaîne) ; un créneau passé n'est plus « prévu »", () => {
    expect(P).toContain("if (j.code === 409 || j.erreur) { dire(j.message || j.erreur || 'Ça n’a pas marché.', true); return charger(); }");   // 3.04
    expect(P).toContain("dire('Cette chaîne n’existe plus. Recharge la page.', true)");
    expect(P).toContain("momentCreneau(x.jour, x.heure) > Date.now())");
  });
});

describe("pas de mise à jour pendant un travail, et retour en arrière si elle est coupée (2.94)", () => {
  it("le serveur refuse la mise à jour tant que Clap travaille", () => {
    // 3.04 : refusée sans accord ; avec « Mettre à jour quand même », le travail des vidéos s'arrête et reprend après
    expect(S).toMatch(/const occupe = occupation\(\);\s*if \(occupe\) \{[\s\S]*?if \(!forcer \|\| !forcable \|\| paye\) return envoyer\(res, 409/);
    expect(fonction(S, "function occupation()", "\n}")).toContain("chef.postes.size");
  });
  const essai = (casser: boolean) => py(`import mise_a_jour as M, pathlib, tempfile, shutil
T = pathlib.Path(tempfile.mkdtemp()); R = T / 'clap'; S = T / 'nouveau'
for d, fichiers in ((R, {'app/a.js': 'ancien a', 'app/b.js': 'ancien b', 'vieux.txt': 'à retirer'}), (S, {'app/a.js': 'nouveau a', 'app/b.js': 'nouveau b', 'app/c.js': 'nouveau c'})):
    for f, t in fichiers.items(): (d / f).parent.mkdir(parents=True, exist_ok=True); (d / f).write_text(t, encoding='utf-8')
M.RACINE = R; M.SECOURS = R / 'donnees' / 'maj-secours'
if ${casser ? "True" : "False"}:
    vrai = shutil.copy2; n = [0]
    def copie(a, b, *k, **kw):
        if str(b).startswith(str(R / 'app')):
            n[0] += 1
            if n[0] == 2: raise OSError(28, 'No space left on device')
        return vrai(a, b, *k, **kw)
    M.shutil.copy2 = copie
try: M.remplacer(S, {'app/a.js', 'app/b.js', 'vieux.txt'}); print('fini')
except SystemExit as e: print('arret:', e)
print(sorted(str(p.relative_to(R)) + '=' + p.read_text(encoding='utf-8') for p in R.rglob('*') if p.is_file() and 'maj-secours' not in str(p)))
shutil.rmtree(T)`).stdout.trim().split("\n");
  it("une mise à jour complète remplace, ajoute et retire", () => {
    const [etat, fichiers] = essai(false);
    expect(etat).toBe("fini");
    expect(fichiers).toBe("['app/a.js=nouveau a', 'app/b.js=nouveau b', 'app/c.js=nouveau c']");
  });
  it("coupée en route (disque plein), tout revient à la version d'avant", () => {
    const [etat, fichiers] = essai(true);
    // 3.29 (relecture 3) : un disque plein se dit en toutes lettres (avant : la même phrase que pour un fichier tenu par un autre programme)
    expect(etat).toMatch(/^arret: Ton disque est plein : la mise à jour s’est arrêtée en route\. Clap est revenu à sa version d’avant/);
    expect(fichiers).toBe("['app/a.js=ancien a', 'app/b.js=ancien b', 'vieux.txt=à retirer']");
  });
  it("coupée net (ordinateur éteint) : le démarrage suivant remet l'ancienne version", () => {
    expect(lire("outils/mise_a_jour.py")).toContain("if (SECOURS / 'journal.json').exists() and not (SECOURS / 'fini').exists():");
  });
});

describe("l'atelier de la voix ne finit jamais « faite » sans voix, et ne reste pas bloqué (2.94)", () => {
  const f = fonction(S, "function creerVoixAtelier", "function fabriquerMaVoix");
  it("« faite » seulement si une voix est arrivée ; sinon une erreur qui dit quoi faire", () => {
    expect(f).toContain("a.etat = reussies ? 'faite' : 'erreur';");
    expect(f).toContain("if (x.ok) { reussies++; noterEtapesAtelier(c); }");   // 2.98 : chaque étape a sa mesure
    expect(f).toContain("if (finie) return; finie = true;");
  });
  it("une création figée est arrêtée (90 min par voix)", () => {
    expect(f).toContain("n * 90 * 60000");
  });
});

describe("Windows : fichiers ouverts ailleurs, noms interdits, messages en anglais (2.94)", () => {
  it("un remplacement refusé un instant (PermissionError) est réessayé", () => {
    const r = py(`import systeme, os, tempfile, pathlib
d = pathlib.Path(tempfile.mkdtemp()); f = d / 'etat.json'
vrai = os.replace; n = [0]
def faux(a, b):
    n[0] += 1
    if n[0] < 3: raise PermissionError(13, 'Accès refusé')
    return vrai(a, b)
systeme.os.replace = faux
systeme.ecrire_json(f, {'a': 'é'})
print(n[0], f.read_text(encoding='utf-8').replace(chr(10), ''), sorted(p.name for p in d.iterdir()))`);
    expect(r.stdout.trim()).toBe(`3 { "a": "é"} ['etat.json']`);
    expect(S).toContain("if (k >= 20 || !bloque) { try { fs.rmSync(tmp, {force: true}); } catch {} throw e; }");
  });
  it("toujours refusé (l'antivirus tient le fichier) : le contenu est recopié par-dessus au lieu d'échouer", () => {
    const r = py(`import systeme, os, tempfile, pathlib
d = pathlib.Path(tempfile.mkdtemp()); f = d / 'etat.json'; f.write_text('{}', encoding='utf-8')
def refuse(a, b): raise PermissionError(13, 'Accès refusé')
import time; systeme.os.replace = refuse; time.sleep = lambda s: None
systeme.ecrire_json(f, {'videos': 1})
print(f.read_text(encoding='utf-8').replace(chr(10), ''), sorted(p.name for p in d.iterdir()))`);
    expect(r.stdout.trim()).toBe(`{ "videos": 1} ['etat.json']`);
    expect(S).toContain("try { fs.copyFileSync(tmp, f); fs.rmSync(tmp, {force: true}); journal('écriture par copie (remplacement refusé) :'");
  });
  it("un même message d'erreur ne s'empile pas sur l'écran", () => {
    expect(P).toContain("const deja = [...document.querySelectorAll('#toasts .toast')].find((x) => x.dataset.msg === String(msg));");
  });
  it("une chaîne ou une vidéo ne prend jamais un nom que Windows refuse", () => {
    const r = py(`import comptes as c
print(c.slug('Con'), c.slug('NUL'), c.slug('Café du soir'), c.id_valide('cochon-falaise'), c.id_valide('aux'), c.id_valide('com1'), c.id_valide('Lion'), c.id_valide('a_2'))`);
    expect(r.stdout.trim()).toBe("con-chaine nul-chaine cafe-du-soir True False False False True");
    expect(lire("outils/etat.py")).toContain("if a[1] not in e['videos'] and not comptes.id_valide(a[1]):");
  });
  it("une erreur technique de l'ordinateur devient une phrase en français", () => {
    const code = fonction(S, "export function erreurClaire", "/** renameSync").replace("export ", "");
    const ec = new Function("journal", code + "; return erreurClaire;")(() => {});
    const e = (m: string, c?: string) => Object.assign(new Error(m), c ? { code: c } : {});
    expect(ec(e("ENOSPC: no space left on device, write", "ENOSPC"))).toMatch(/^Le disque de l’ordinateur est plein/);
    expect(ec(new SyntaxError("Unexpected token } in JSON at position 3"))).toMatch(/^Clap n’a pas compris cette demande/);
    expect(ec(e("fetch failed"))).toMatch(/^Internet ne répond pas/);
    expect(ec(e("Choisis d’abord un nom."))).toBe("Choisis d’abord un nom.");
  });
  it("l'outil des heures écrit sous le même verrou que le serveur", () => {
    expect(lire("outils/horaires.py")).toContain("with verrou(comptes.dossier(c) / 'etat.json'): _main(a, c, reste)");
  });
});

describe("téléphone : le lien fixe se réinscrit, les alertes ratées repartent (2.94)", () => {
  it("l'inscription du lien fixe réessaie dans 1, 2, 5, 10 puis 30 minutes", () => {
    const t = lire("app/partout.mjs");
    expect(t).toContain("const min = [1, 2, 5, 10, 30][Math.min(rates++, 4)];");
    expect(t).toContain("reessai = setTimeout(");
  });
  it("une alerte pas partie est renvoyée (3 essais), et ses réglages ne sont pas écrasés", () => {
    const t = lire("app/notifier.mjs");
    expect(t).toContain("if (await alerter(ev)) continue;");
    expect(t).toContain("if (n < 3) for (const k of cles)");
    expect(t).toContain("const noter = (f) => { const x = reglages(); f(x); garder(x); };");
  });
});

describe("les autres corrections de la nuit (2.94)", () => {
  it("la voix gratuite ne génère jamais plus que la longueur de son texte", () => {
    const r = py(`import voix_libre as V
print(V.jetons_max('Bonjour.'), V.jetons_max('a' * 600))`);
    const [court, long] = r.stdout.trim().split(" ").map(Number);
    expect(court).toBe(120);
    expect(long).toBe(Math.max(120, Math.floor(12 * (600 / 6 + 3))));
    expect(lire("outils/voix_libre.py")).toContain("'max_new_tokens': jetons_max(");
  });
  it("le moteur vidéo est lancé par node, jamais par npx.cmd ; sa cadence suit l'ordinateur", () => {
    const r = py(`import systeme as s
s.memoire_go = lambda: 7.8; s.os.cpu_count = lambda: 8; print(s.concurrence(4))
s.memoire_go = lambda: 32; s.os.cpu_count = lambda: 4; print(s.concurrence(4))
s.memoire_go = lambda: 2; print(s.concurrence(4))`);
    expect(r.stdout.trim().split("\n")).toEqual(["3", "2", "1"]);
    expect(lire("outils/rendu.py")).toContain("rem = systeme.remotion()");
  });
  it("un état illisible n'est jamais remplacé par un état vide", () => {
    expect(S).toContain("try { const e = JSON.parse(lireTexte(f + '.bak'));");
    expect(S).toContain("if (strict) throw new Error('L’état de la chaîne ne se lit pas : rien n’est modifié.');");
  });
  it("un contrôle resté « en cours » sans travail est refait ; le message de reprise est unique", () => {
    expect(S).toContain("const orphelin = k?.statut === 'en_cours' && !chef.postes.has(`${cpt.id}/video/${v.id}`);");
    expect(S).toContain("!y.reponse || y.reponse === REPRISE");
  });
  it("la licence suit l'ordinateur, plus son nom ni sa carte réseau", () => {
    const L = lire("app/licence.mjs");
    expect(L).toContain("function migrer(L)");
    expect(L).toContain("MachineGuid");
    expect(L).toContain("IOPlatformUUID");
  });
  it("le terminal de Claude sous Windows : délais longs, raccourcis FFmpeg pour Git Bash", () => {
    const st = JSON.parse(lire(".claude/settings.json"));
    expect(st.env.BASH_DEFAULT_TIMEOUT_MS).toBe("10800000");
    expect(st.env.CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR).toBe("1");
    expect(lire("installer.ps1")).toContain('[IO.File]::WriteAllText("$SYS\\bin\\$n", $sh');
  });
});

describe("la relecture complète de la nuit (2.94, deuxième passage)", () => {
  it("une chaîne se crée et son état s'écrit vraiment (comptes.py et etat.py, sur une copie)", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-chaine-"));
    try {
      fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true, filter: (f) => !f.includes("__pycache__") });
      fs.mkdirSync(path.join(d, "donnees"));
      for (const f of ["etat-depart.json", "reglages.json"]) fs.copyFileSync(path.join(KIT, "donnees", f), path.join(d, "donnees", f));
      const run = (...a: string[]) => spawnSync("python3", a, { cwd: d, encoding: "utf8", timeout: 60000 });
      const c = run("outils/comptes.py", "creer", "Ma Chaîne");
      expect(c.status, c.stderr).toBe(0);
      expect(c.stdout.trim()).toBe("ma-chaine");
      expect(run("outils/etat.py", "video", "lion", '{"titre":"Le lion"}').status).toBe(0);
      expect(run("outils/etat.py", "ecrire", "chaine.nom", '"Essai"').status).toBe(0);
      const e = JSON.parse(fs.readFileSync(path.join(d, "donnees/comptes/ma-chaine/etat.json"), "utf8"));
      expect(e.videos.lion.titre).toBe("Le lion"); expect(e.chaine.nom).toBe("Essai");
      expect(JSON.parse(fs.readFileSync(path.join(d, "donnees/comptes.json"), "utf8")).actif).toBe("ma-chaine");
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
  it("aucun outil ne remplace une fonction importée par une fonction du même nom", () => {
    const r = py(`import ast, pathlib
for p in pathlib.Path(${JSON.stringify(path.join(KIT, "outils"))}).rglob('*.py'):
    t = ast.parse(p.read_text(encoding='utf-8')); imp = {a.asname or a.name for n in ast.walk(t) if isinstance(n, ast.ImportFrom) for a in n.names}
    for n in t.body:
        if isinstance(n, ast.FunctionDef) and n.name in imp: print(p.name, n.name)`);
    expect(r.stdout.trim()).toBe("");
  });
  it("annulée pendant la vérification du moteur : rien n'est lancé ni payé ; l'annulation se confirme", () => {
    expect(S).toContain("if (!encore) { journal('demande annulée avant le travail : rien de lancé', d.compte, d.id, d.type); fermer(); return; }");
    expect(P).toContain("titre: 'Annuler ce travail ?'");
  });
  it("quitter Clap garde le téléphone allumé pour le prochain lancement ; un ancien passage ne touche à rien", () => {
    expect(S).toContain("try { fermerTel(); } catch {}");
    const T = lire("app/partout.mjs");
    expect(T).toContain("if (proc !== moi) return;\n\t\t\tproc = null; etat.adresse = null;");
    expect(T).not.toMatch(/\(code \$\{code\}\)|e\.message \|\| e\) \+/);
  });
  it("pendant une mise à jour rien ne démarre ; ses messages sont toujours en français", () => {
    expect(S).toContain("if (majEnCours() || chef.coupe) { await pause(2000); continue; }");   // 3.29 : ni pendant que Clap se ferme
    const motMaj = new Function(fonction(S, "export function motMaj", "listeMaj().catch").replace("export ", "") + "; return motMaj;")();
    expect(motMaj("Téléchargement…\nurllib.error.URLError: <urlopen error timed out>")).toBe("La mise à jour n’a pas marché.");
    expect(motMaj("Téléchargement…\nTon disque est plein : fais de la place.")).toBe("Ton disque est plein : fais de la place.");
    expect(lire("outils/mise_a_jour.py")).toContain("try: telecharger(url, z)");
    expect(lire("outils/mise_a_jour.py")).toContain("stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)");
  });
  it("une erreur d'outil n'arrive jamais en anglais au client", () => {
    const S2 = S.replace(/try \{ journal\([^)]*\); \} catch \{\}/g, "");
    const ec = new Function(fonction(S2, "export function erreurClaire", "/** renameSync").replace("export ", "") + "; return erreurClaire;")();
    expect(ec({ message: "Command failed: python comptes.py\nRecursionError", stderr: "Traceback\nRecursionError: maximum recursion depth" })).toMatch(/^Clap n’a pas réussi cette étape/);
    expect(ec({ message: "Command failed: python", stderr: "Ce compte n’existe pas." })).toBe("Ce compte n’existe pas.");
    expect(lire("app/auto.mjs")).toContain("ctx.erreurClaire ||");
  });
  it("une vidéo en cours de travail ne se remonte pas en même temps ; un remontage raté garde l'ancienne vidéo", () => {
    expect(S).toContain("if (videoOccupee(c, id)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini, puis change sa musique.'};");
    expect(S).toContain("if (erreur && avant) { try { fs.writeFileSync(fc, avant); } catch {} }");
    expect(lire("outils/rendu.py")).toContain("systeme.remplacer(neuve, V)");
  });
  it("« Ma propre voix » coupée (Clap fermé) ne reste pas bloquée", () => {
    expect(S).toContain("if (maVoixEnCours.has(c)) return envoyer(res, 400");
    expect(S).toContain("'Clap a été fermé pendant la copie de ta voix : renvoie ton enregistrement.'");
  });
  it("la licence relit l'identifiant de l'ordinateur au lieu de garder un échec", () => {
    expect(lire("app/licence.mjs")).toContain("if (idMachine || Date.now() - essaiMachine < 30000) return idMachine;");
  });
  it("voix payante : un morceau déjà reçu n'est jamais repayé, chaque dépense est notée sous verrou, une coupure n'est jamais relancée seule", () => {
    const V = lire("outils/voix.py");
    expect(V).toContain("if f.exists() and f.stat().st_size > 1000: print('Morceau', k // 7, 'déjà reçu'); continue");
    expect(V).toContain("with systeme.verrou(dep):");
    expect(V).toContain("except (urllib.error.URLError, OSError) as e:");
    expect(V).toContain("Je ne peux pas relire les dépenses de ce mois");
  });
  it("FFmpeg : une vidéo sans son ou vide ne fait plus planter le contrôle ; une image par seconde, à la bonne seconde", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-img-"));
    try {
      if (spawnSync("ffmpeg", ["-version"]).status !== 0) return;
      spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=d=4.5:s=160x120:r=30", "-pix_fmt", "yuv420p", path.join(d, "m.mp4")]);
      fs.writeFileSync(path.join(d, "vide.mp4"), "");
      fs.mkdirSync(path.join(d, "o"));
      const r = py(`import systeme as s
print(len(s.une_image_par_seconde(${JSON.stringify(path.join(d, "m.mp4"))}, ${JSON.stringify(path.join(d, "o"))}, 80)))
print(len(s.pcm16(['-i', ${JSON.stringify(path.join(d, "m.mp4"))}], 16000)), s.duree(${JSON.stringify(path.join(d, "vide.mp4"))}))`);
      expect(r.stdout.trim().split("\n")).toEqual(["5", "0 0.0"]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
    for (const f of ["outils/verifier.py", "outils/physique/controle.py", "outils/illusions/controle_illusion.py"]) expect(lire(f)).not.toContain("'-r', 1");
  });
  it("mise à jour : le journal est écrit avant chaque copie, et tout ce qui a été sauvé revient", () => {
    const M = lire("outils/mise_a_jour.py");
    expect(M).toContain("_noter(J)   # avant chaque copie");
    expect(M).toContain("for rel in sorted(set(J.get('remplaces', [])) | sauves):");
  });
  it("petites corrections : chiffres lus en entier, remplacement vide, attente prise pour une erreur", () => {
    expect(Number(py(`import voix_libre as V; print(V.jetons_max('Il a gagné 1 234 567 € en 2024.') - V.jetons_max('Il a gagné un million.'))`).stdout)).toBeGreaterThan(60);
    expect(lire("outils/prepare.py")).toContain("if not a: continue");
    expect(lire("outils/voix_atelier.py")).toContain("'j’attends mon tour' not in der");
  });
  it("le ménage : plus d'ancien raccourci de rendu ni d'outil du vendeur dans les paquets", () => {
    expect(fs.existsSync(path.join(KIT, "outils/rendu.sh"))).toBe(false);
    expect(fs.existsSync(path.join(KIT, "outils/icone.py"))).toBe(false);
    expect(lire("app/acces.mjs")).not.toContain("/api/nouveautes/activer");
  });
});

describe("la relecture neuve (2.94, troisième passage)", () => {
  it("dialogue payant : un texte corrigé fait toujours des morceaux neufs, effacés après l'assemblage", () => {
    const V = lire("outils/voix.py");
    expect(V).toContain("f = dossier / f'morceau_{k // 7}_{h}.mp3'; morceaux.append(f)");
    expect(V).toContain("for m in [*morceaux, liste]: m.unlink(missing_ok=True)");
  });
  it("un Clap à moitié démarré s'arrête (le lanceur peut le relancer) ; jamais de copie de secours en retard pour une modification", () => {
    expect(S).toContain("if (!pret || (['EADDRINUSE', 'EACCES'].includes(e?.code)");
    expect(S).toContain("}).listen(PORT, '127.0.0.1', () => {\n\tpret = true;");
    expect(S).toContain("for (let i = 0, n = strict ? 25 : 3; i < n; i++) {");
  });
  it("une mise à jour finie sans redémarrage ne bloque le travail que 3 minutes ; son état existe dès le démarrage", () => {
    expect(S).toContain("(m?.statut === 'faite' && Date.now() - (m.fin || 0) < 180000)");
    expect(S.indexOf("const maj = {liste: null, lue: 0, travail: null};")).toBeLessThan(S.indexOf("function lireEtat"));
  });
  it("le tour du moteur ne patiente pas à l'infini quand Windows refuse le dossier", () => {
    expect(lire("outils/systeme.py")).toContain("if refus > 15: raise");
  });
  it("le mot « Je refais la voix » n'est jamais montré comme une erreur", () => {
    expect(S).toContain("y.reponse === REPRISE || y.reponse === REFAIS_VOIX");
  });
});
describe("Clap 2.94 : les paquets", () => {
  it("la copie préparée d'une voix prête, refaite sur chaque ordinateur, ne part jamais dans un paquet", () => {
    const e = lire("emballer.sh");
    expect(e).toContain("'voix-gratuites/*/*-prete.wav', 'voix-gratuites/*/*-tmp.wav'");
    expect(lire(".gitignore")).toContain("voix-gratuites/*/reference-prete.wav");
  });
});
