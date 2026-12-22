// Clap 3.29 (15 décembre 2026, chez un client : « je ne parviens pas à installer la voix gratuite. Ça bloque à 92 % et je ne
// peux pas non plus vérifier l'installation ») :
// 1. sa carte NVIDIA de dernière génération (« CUDA error: no kernel image is available for execution on the device ») n'était pas
//    connue du moteur de calcul installé (CUDA 12.6) : Clap prend celui qui la connaît (CUDA 12.8), fait un vrai calcul sur la
//    carte AVANT de télécharger la voix, et passe sur le processeur si elle ne calcule toujours pas ;
// 2. « Vérifier mon installation » passait par Claude, dont le forfait était épuisé (« You're out of usage credits ») : Clap la
//    fait lui-même, et un forfait épuisé est reconnu comme une limite (la demande attend, la page dit pourquoi).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs"), P = lire("app/page.html"), C = lire("CLAUDE.md");

/** un faux nvidia-smi qui répond comme le pilote d'une carte donnée (ou refuse « compute_cap », comme un ancien pilote) */
function fauxPilote(ligne: string, ancien = false, pilote = "") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-carte-"));
  fs.writeFileSync(path.join(d, "nvidia-smi"), `#!/bin/sh
case "$1" in *compute_cap*) ${ancien ? 'echo \'Field "compute_cap" is not a valid field to query.\'; exit 2' : `echo "${ligne}"`};;${pilote ? ` *driver_version*) echo "${pilote}";;` : ""} *) echo "${ligne.split(",").slice(0, 2).join(",")}";; esac
`, { mode: 0o755 });
  return d;
}
const materiel = (bin: string, etat: object = {}) => {
  const donnees = fs.mkdtempSync(path.join(os.tmpdir(), "clap-carte-donnees-"));
  const r = spawnSync("python3", ["-c", `import sys, json, pathlib; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})
import voix_libre as V
V.D = pathlib.Path(${JSON.stringify(donnees)}); V.FICHIER = V.D / 'voix-libre.json'
V.FICHIER.write_text(${JSON.stringify(JSON.stringify(etat))}, encoding='utf-8')
M = V.materiel(); print(json.dumps({**M, 'index': V.index_carte(M['carte'])}))`],
  { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CLAP_SERVEUR_PID: "" }, timeout: 60000 });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

describe("la voix gratuite sur une carte graphique récente", () => {
  it("une carte de dernière génération (12.0) prend le moteur de calcul CUDA 12.8 ; une carte plus ancienne garde CUDA 12.6", () => {
    const rtx50 = materiel(fauxPilote("NVIDIA GeForce RTX 5080, 16303, 12.0"));
    expect(rtx50.appareil).toBe("carte");
    expect(rtx50.carte).toEqual({ nom: "NVIDIA GeForce RTX 5080", memoire_go: 15.9, calcul: 12 });
    expect(rtx50.index).toBe("cu128");
    const rtx40 = materiel(fauxPilote("NVIDIA GeForce RTX 4070, 12282, 8.9"));
    expect(rtx40.appareil).toBe("carte");
    expect(rtx40.index).toBe("cu126");
  });
  it("un ancien pilote qui ne sait pas dire la génération de la carte : la carte est quand même vue", () => {
    const m = materiel(fauxPilote("NVIDIA GeForce GTX 1070, 8192, 6.1", true));
    expect(m.carte).toEqual({ nom: "NVIDIA GeForce GTX 1070", memoire_go: 8, calcul: null });
    expect(m.appareil).toBe("carte");
    expect(m.index).toBe("cu126");
  });
  it("une carte essayée qui ne calcule pas passe sur le processeur, pour toujours (la même carte, le même pilote)", () => {
    const bin = fauxPilote("NVIDIA GeForce RTX 5080, 16303, 12.0", false, "572.16");
    const refus = { nom: "NVIDIA GeForce RTX 5080", raison: "no kernel image", pilote: "572.16", regle: 2 };
    const m = materiel(bin, { carte_refusee: refus });
    expect(m.appareil).toBe("processeur");
    expect(m.version).toBe("petite");
    expect(m.estimation).toContain("ta carte graphique ne sait pas calculer la voix");
    // un pilote qui ne dit pas sa version (ou un refus noté sans pilote) : la carte reste refusée
    expect(materiel(fauxPilote("NVIDIA GeForce RTX 5080, 16303, 12.0"), { carte_refusee: refus }).appareil).toBe("processeur");
    expect(materiel(bin, { carte_refusee: { ...refus, pilote: null } }).appareil).toBe("processeur");
    // une autre carte (changée depuis) est de nouveau essayée
    expect(materiel(bin, { carte_refusee: { ...refus, nom: "NVIDIA GeForce RTX 3060" } }).appareil).toBe("carte");
    // 3.29, suite : le pilote NVIDIA a été mis à jour depuis le refus : la carte est de nouveau essayée
    expect(materiel(bin, { carte_refusee: { ...refus, pilote: "566.03" } }).appareil).toBe("carte");
    // et un refus noté par la première correction (sans la marque `regle`) est oublié : il venait du moteur de calcul mal installé
    // (torchaudio resté sur l'autre CUDA), pas de la carte ; le garder laissait la RTX 50 du client sur le processeur pour toujours
    expect(materiel(bin, { carte_refusee: { nom: "NVIDIA GeForce RTX 5080", raison: "Detected that PyTorch and TorchAudio were compiled with different CUDA versions" } }).appareil).toBe("carte");
  });
  it("l'installation fait un vrai calcul sur la carte AVANT de télécharger la voix, essaie CUDA 12.8, puis passe au processeur", () => {
    const inst = V.slice(V.indexOf("def installer():"), V.indexOf("def installer_secours():"));
    const i = (t: string) => { const k = inst.indexOf(t); expect(k, t).toBeGreaterThan(-1); return k; };
    expect(i("ix = index_carte(M['carte'])")).toBeLessThan(i("err = tester_carte()"));
    // (3.29, suite : l'autre moteur seulement si la carte est trop récente pour le premier, et toujours la paire exacte)
    expect(i("err = tester_carte()")).toBeLessThan(i("_moteur('cu128', 'J’installe le moteur de calcul de ta carte graphique', 6, 9)"));
    expect(V).toContain("_pip(TORCH[branche] + ['--index-url', PYTORCH_WHL + branche]");
    expect(i("if err: M = passer_au_processeur(err)")).toBeLessThan(i("_telecharger(M['modeles']['copie'], 20, 90)"));
    // une carte qui passe le petit calcul mais pas la voix (mémoire de la carte pleine) : le processeur, avec sa voix à lui
    expect(inst).toMatch(/except Exception as x:\n\s+# une carte qui passe le petit calcul[\s\S]*?M = passer_au_processeur[\s\S]*?_telecharger\(M\['modeles'\]\['copie'\], 20, 90\)[\s\S]*?v = essai\(\)/);
    // CUDA 12.8 est épinglé : sinon le moteur déjà installé (CUDA 12.6, plus récent) « suffirait » et ne serait pas remplacé ; 3.29,
    // suite : épinglé avec sa fabrication (« +cu128 »), sinon l'outil du son déjà installé en CUDA 12.6 « suffisait » lui aussi
    expect(V).toContain("'cu128': ['torch==2.11.0+cu128', 'torchaudio==2.11.0+cu128']");
    expect(V).toContain("TORCH_CU128 = TORCH['cu128']");
    expect(V).toMatch(/def tester_carte\(\):[\s\S]*?import torchaudio, torchaudio\.compliance\.kaldi[\s\S]*?CARTE OK/);
    expect(V).toMatch(/def tester_carte\(\):[\s\S]*?device="cuda"[\s\S]*?x @ x/);
    // la voix des autres langues (CUDA 12.4) ne prend jamais la carte de dernière génération
    expect(V).toContain("('cu124' if M['appareil'] == 'carte' and index_carte(M['carte']) == 'cu126' else 'cpu')");
  });
  it("le rapport envoyé au support dit quelle carte graphique a l'ordinateur", () => {
    expect(S).toContain("(v.carte?.nom ? ', ' + v.carte.nom + (v.carte.calcul ? ' (génération ' + v.carte.calcul + ')' : '') : '')");
  });
});

// les fonctions du serveur, reprises telles quelles de son code
const fonction = (nom: string) => {
  const k = S.indexOf(`\nfunction ${nom}(`) + 1; expect(k).toBeGreaterThan(0);
  let n = 0, j = S.indexOf("{", S.indexOf(")", k));
  for (let x = j; x < S.length; x++) { if (S[x] === "{") n++; else if (S[x] === "}" && --n === 0) { j = x; break; } }
  return S.slice(k, j + 1);
};
const regle = (nom: string) => new Function(`return ${S.match(new RegExp(`\nconst ${nom} = (/.+/i);`))![1]}`)() as RegExp;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { kitDepuis, motKit } = new Function(`${fonction("kitDepuis")}\n${fonction("motKit")}\nreturn {kitDepuis, motKit};`)() as any;

describe("« Vérifier mon installation » sans forfait Claude", () => {
  it("Clap la fait lui-même, sans lancer Claude", () => {
    expect(S).toContain("if (d.type === 'verifier_kit') { await verifierKitDirect(d, poste); fermer(); return; }");
    const t = S.slice(S.indexOf("async function traiter("), S.indexOf("const ctx = await claudeTache(consigne, d.id, poste, d.type);"));
    expect(t).toContain("verifierKitDirect");
    expect(S).toMatch(/async function verifierKitDirect\(d, poste\) \{[\s\S]*?lancerReparation\(\{force: true, essai: true\}\)[\s\S]*?e\.kit = k/);
    expect(C).toMatch(/faites par le serveur lui-même, sans toi [^\n]*`verifier_kit`/); expect(C).not.toContain("| `verifier_kit` |");
  });
  it("ce que la page montre vient du vrai contrôle du moteur", () => {
    const r = { ok: false, manque: ["transcription", "essai"], messages: ["La transcription manque."], reparation: { faite: ["modules"] } };
    const k = kitDepuis(r, { pil: true, cle: false, voix: true });
    expect(k).toEqual({ node: true, python: true, ffmpeg: true, moteur: false, transcription: false, cle: false, voix_gratuite: true });
    const m = motKit(k, r);
    expect(m).toContain("Il manque encore : le moteur vidéo, la transcription.");
    expect(m).toContain("J’ai réparé ce qui manquait.");
    const tout = kitDepuis({ ok: true, manque: [] }, { pil: true, cle: true });
    expect(motKit(tout, { ok: true, manque: [] })).toBe("Ton installation est complète : tout marche, rendu d’essai compris.");
    expect(motKit(kitDepuis({ ok: true, manque: [] }, {}), { ok: true, manque: [] })).toContain("Il te faut encore une voix");
    expect(motKit(kitDepuis(null), null)).toContain("Je n’ai pas pu contrôler le moteur vidéo");
    for (const x of [m, motKit(tout, {})]) expect(x).not.toMatch(/Claude|Installer Clap/);
  });
});

describe("un forfait Claude épuisé n'est plus une erreur muette", () => {
  const message = "You're out of usage credits. Run /usage-credits to keep using Fable 5 or /model to switch models.";
  it("le message du client est reconnu comme une limite du forfait, et comme des crédits épuisés", () => {
    expect(regle("LIMITE_CLAUDE").test(message)).toBe(true);
    expect(regle("CREDITS_EPUISES").test(message)).toBe(true);
    expect(regle("LIMITE_CLAUDE").test("You've hit your limit · resets 5pm")).toBe(true);
    expect(regle("CREDITS_EPUISES").test("You've hit your limit · resets 5pm")).toBe(false);
    expect(regle("LIMITE_CLAUDE").test("Error: tool failed")).toBe(false);
  });
  it("la demande attend (elle n'est pas mise en erreur) et la page dit pourquoi", () => {
    expect(S).toContain("if (m.is_error && LIMITE_CLAUDE.test(ctx.resultat)) { ctx.limite = repriseLimite(ctx.resultat); if (CREDITS_EPUISES.test(ctx.resultat)) ctx.credits = true; if (LIMITE_MODELE.test(ctx.resultat)) ctx.modeleLimite = true; }");
    expect(S).toContain("if (ctx.deconnecte || chef.arret || chef.coupe || ctx.limite) y.statut = 'en_attente';");
    expect(S).toContain("credits_epuises: !!(chef.pauseJusqua && chef.pauseCredits)");
    expect(P).toContain("<b>Ton compte Claude n’a plus de crédit d’utilisation pour l’instant.</b>");
  });
});
