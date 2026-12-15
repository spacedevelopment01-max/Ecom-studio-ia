// Clap 3.29, la chaîne de la voix gratuite relue après une première correction incomplète (un client à carte RTX 50 restait
// bloqué à 92 % de l'installation). Un essai par comportement corrigé. Rien ici n'appelle un fournisseur payant ni ne télécharge
// un modèle : les commandes d'installation, la carte graphique, ElevenLabs et les téléchargements sont des doublures.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const OUTILS = path.join(KIT, "outils");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), X = lire("outils/voix.py"), T = lire("outils/transcription.py"), SY = lire("outils/systeme.py");
const tmp = (nom: string) => fs.mkdtempSync(path.join(os.tmpdir(), nom));
const ENV = { CLAP_SERVEUR_PID: "", CLAP_SANS_MODAL: "1", CLAP_DEMANDE: "", CLAP_VOIX_VERSION: "" };
const python = (code: string, env: Record<string, string> = {}, args: string[] = []) =>
  spawnSync("python3", ["-c", code, ...args], { encoding: "utf8", env: { ...process.env, ...ENV, ...env }, timeout: 120000 });
const dernier = (r: { stdout: string; stderr: string; status: number | null }) => {
  try { return JSON.parse(r.stdout.trim().split("\n").pop() as string); } catch { throw new Error(`sortie illisible (${r.status}) : ${r.stdout}\n${r.stderr}`); }
};
/** un petit programme avec voix_libre chargé et ses données dans un dossier à part ; rend le dernier JSON écrit */
const vl = (code: string, env: Record<string, string> = {}) => dernier(python(`import sys, json, os, pathlib, tempfile
sys.path.insert(0, ${JSON.stringify(OUTILS)})
import voix_libre as V
V.D = pathlib.Path(tempfile.mkdtemp()); V.FICHIER = V.D / 'voix-libre.json'
${code}`, env));
/** un faux nvidia-smi : la carte, sa génération, son pilote */
function carte(nom: string, mo: number, generation: string, pilote: string) {
  const d = tmp("clap-329-carte-");
  fs.writeFileSync(path.join(d, "nvidia-smi"), `#!/bin/sh
case "$1" in *compute_cap*) echo "${nom}, ${mo}, ${generation}";; *driver_version*) echo "${pilote}";; *) echo "${nom}, ${mo}";; esac
`, { mode: 0o755 });
  return d;
}
const RTX50 = () => carte("NVIDIA GeForce RTX 5080", 16303, "12.0", "572.16");
const RTX40 = () => carte("NVIDIA GeForce RTX 4070", 12282, "8.9", "551.23");

/** l'installation jouée avec des doublures : les commandes parties, dans l'ordre, et l'état laissé */
function installation(o: { bin?: string; carte?: (string | null)[]; essai: (number | string)[]; avant?: object; archi?: string }) {
  return vl(`V.MAC = False
V.FICHIER.write_text(json.dumps(${JSON.stringify(JSON.stringify(o.avant || {}))} and json.loads(${JSON.stringify(JSON.stringify(o.avant || {}))})), encoding='utf-8')
J = []
def pip(args, etape, pourcent, go=None, jusqua=None):
    depot = [a.rsplit('/', 1)[1] for a in args if a.startswith('https://')]
    J.append('pip ' + ' '.join(a for a in args if not a.startswith(('--index', 'https://'))) + (' @' + depot[0] if depot else ''))
    V.ecrire_etat(etat='installation', etape=etape, pourcent=pourcent)
V._pip = pip
${o.bin ? "" : "V.carte_nvidia = lambda: None"}
${o.archi ? `V.architecture = lambda: ${o.archi}` : ""}
V.verifier_place = lambda M: J.append('place ' + M['appareil'])
V._telecharger = lambda nom, de, a, **k: J.append('voix ' + nom.rsplit('-', 2)[-2])
V.retirer_anciens = lambda: 0
tc = json.loads(${JSON.stringify(JSON.stringify(o.carte || [null]))}); te = json.loads(${JSON.stringify(JSON.stringify(o.essai))})
def tester_carte():
    r = tc.pop(0); J.append('carte ' + ('oui' if r is None else 'non')); return r
V.tester_carte = tester_carte
V.tester_moteur = lambda: J.append('moteur du processeur : il démarre') and None
def essai():
    r = te.pop(0); J.append('essai ' + str(r))
    if r == 'lent': raise V.EssaiTropLent('l’essai de la voix a dépassé 30 minutes')
    if r == 'arrete': raise V.EssaiArrete('l’essai de la voix s’est arrêté d’un coup (code -9)')
    if isinstance(r, str): raise RuntimeError('essai de la voix : ' + r)
    return r
V.essai = essai
code = 0
try: V.installer()
except SystemExit as x: code = x.code
E = V.lire_etat()
print(json.dumps({'journal': J, 'code': code, 'etat': E.get('etat'), 'appareil': E.get('appareil'), 'erreur': E.get('erreur'), 'trop_lente': E.get('trop_lente'),
                  'refus': E.get('carte_refusee'), 'pid': E.get('pid'), 'modele': E.get('modele'), 'essai_debut': E.get('essai_debut')}))`,
  o.bin ? { PATH: `${o.bin}:/usr/bin:/bin` } : {});
}
const OUTILS_VOIX = "pip transformers==4.57.3 accelerate==1.12.0 librosa==1.0.1 soundfile==0.14.0 sox onnxruntime einops==0.8.2 huggingface_hub==0.36.2";
const CU128 = "pip torch==2.11.0+cu128 torchaudio==2.11.0+cu128 @cu128", CU126 = "pip torch==2.11.0+cu126 torchaudio==2.11.0+cu126 @cu126";
const CPU = "pip torch==2.15.0+cpu torchaudio==2.11.1+cpu @cpu";

/** une copie de Clap réduite à la voix (les deux outils, dans leur propre dossier) : ce qu'elle lance et écrit reste dans ce dossier */
function petitClap() {
  const d = tmp("clap-329-kit-");
  fs.mkdirSync(path.join(d, "outils"));
  for (const f of ["voix_libre.py", "systeme.py"]) fs.copyFileSync(path.join(OUTILS, f), path.join(d, "outils", f));
  return d;
}

describe("le moteur de calcul : toujours la paire exacte (constat 1, la carte RTX 50)", () => {
  it("chaque branche épingle torch et torchaudio avec leur fabrication : une installation mélangée n'est plus « déjà bonne »", () => {
    expect(V).toContain("'cu128': ['torch==2.11.0+cu128', 'torchaudio==2.11.0+cu128']");
    expect(V).toContain("'cu126': ['torch==2.11.0+cu126', 'torchaudio==2.11.0+cu126']");
    expect(V).toContain("'cpu': ['torch==2.15.0+cpu', 'torchaudio==2.11.1+cpu']");
    // plus aucune installation du moteur sans fabrication dans installer() (hors Mac, où il n'y en a qu'une)
    const inst = V.slice(V.indexOf("def installer():"), V.indexOf("def installer_secours():"));
    expect(inst.match(/_pip\(\[?'torch/g)).toEqual(["_pip(['torch"]);
    expect(inst).toContain("if MAC: _pip(['torch', 'torchaudio'], 'J’installe le moteur de calcul', 3)");
  });

  it("RTX 50 : la paire CUDA 12.8, la carte essayée avant la voix ; le refus noté par la première correction est oublié", () => {
    const avant = { etat: "erreur", carte_refusee: { nom: "NVIDIA GeForce RTX 5080", raison: "Detected that PyTorch and TorchAudio were compiled with different CUDA versions" } };
    for (const a of [{}, avant]) {
      const r = installation({ bin: RTX50(), essai: [4.2], avant: a });
      expect(r.journal).toEqual(["place carte", CU128, "carte oui", OUTILS_VOIX, "pip --no-deps qwen-tts==0.1.1", "voix 1.7B", "essai 4.2"]);
      expect(r).toMatchObject({ code: 0, etat: "prete", appareil: "carte", pid: null });
    }
  });

  it("une carte plus ancienne prend la paire CUDA 12.6 ; trop récente pour elle, l'autre moteur ; pilote absent, le processeur sans 2,8 Go pour rien", () => {
    expect(installation({ bin: RTX40(), essai: [3] }).journal.slice(0, 3)).toEqual(["place carte", CU126, "carte oui"]);
    const recente = installation({ bin: RTX40(), carte: ["RuntimeError: CUDA error: no kernel image is available for execution on the device", null], essai: [3] });
    expect(recente.journal.slice(1, 5)).toEqual([CU126, "carte non", CU128, "carte oui"]);
    expect(recente.appareil).toBe("carte");
    const pilote = installation({ bin: RTX40(), carte: ["AssertionError: CUDA indisponible"], essai: [5] });
    expect(pilote.journal).toEqual(["place carte", CU126, "carte non", CPU, "moteur du processeur : il démarre", OUTILS_VOIX, "pip --no-deps qwen-tts==0.1.1", "voix 0.6B", "essai 5"]);
    expect(pilote.journal).not.toContain(CU128);
    expect(pilote).toMatchObject({ code: 0, etat: "prete", appareil: "processeur" });
    // le refus est noté avec le pilote du moment et la marque de la nouvelle règle
    expect(pilote.refus).toMatchObject({ nom: "NVIDIA GeForce RTX 4070", pilote: "551.23", regle: 2 });
  });

  it("le processeur a toujours son moteur à lui : jamais un reste de celui d'une carte, et la preuve qu'il démarre avant de télécharger la voix", () => {
    const jamais = installation({ bin: RTX40(), carte: ["RuntimeError: CUDA error: no kernel image is available", "RuntimeError: CUDA error"], essai: [6] });
    expect(jamais.journal.slice(1, 7)).toEqual([CU126, "carte non", CU128, "carte non", CPU, "moteur du processeur : il démarre"]);
    const sans = installation({ essai: [6] });
    expect(sans.journal).toEqual(["place processeur", CPU, "moteur du processeur : il démarre", OUTILS_VOIX, "pip --no-deps qwen-tts==0.1.1", "voix 0.6B", "essai 6"]);
    // un moteur qui ne démarre pas est réinstallé une fois en entier, puis l'installation s'arrête avec la raison
    const r = vl(`J = []
V._pip = lambda args, *a, **k: J.append(' '.join(x for x in args if x.startswith(('torch', '--reinstall', '--force', '--no-deps'))))
V.tester_moteur = lambda: 'ImportError: DLL load failed while importing _torchaudio'
try: V._moteur_processeur(9); fin = 'passe'
except RuntimeError as x: fin = str(x)
print(json.dumps({'J': J, 'fin': fin}))`);
    expect(r.J).toHaveLength(2);
    expect(r.J[0]).toBe("torch==2.15.0+cpu torchaudio==2.11.1+cpu");
    expect(r.J[1]).toMatch(/^torch==2\.15\.0\+cpu torchaudio==2\.11\.1\+cpu (--reinstall-package torch --reinstall-package torchaudio|--force-reinstall --no-deps)$/);   // avec uv, ou avec pip
    expect(r.fin).toContain("le moteur de calcul ne démarre pas : ImportError: DLL load failed");
  });

  it("l'essai de la carte échoue quand l'outil du son ne démarre pas (le mélange de deux CUDA), et passe quand tout démarre", () => {
    const faux = (torchaudio: string) => {
      const d = tmp("clap-329-torch-");
      fs.writeFileSync(path.join(d, "torch.py"), `class T:
    def __matmul__(self, o): return self
    def float(self): return self
    def sum(self): return self
    def item(self): return 64.0 ** 3
class cuda:
    is_available = staticmethod(lambda: True)
    get_device_capability = staticmethod(lambda i: (8, 9))
class version: cuda = '12.8'
bfloat16 = float16 = 'x'; __version__ = '2.11.0+cu128'
def ones(*a, **k): return T()
`);
      fs.mkdirSync(path.join(d, "torchaudio", "compliance"), { recursive: true });
      fs.writeFileSync(path.join(d, "torchaudio", "__init__.py"), torchaudio);
      fs.writeFileSync(path.join(d, "torchaudio", "compliance", "__init__.py"), "");
      fs.writeFileSync(path.join(d, "torchaudio", "compliance", "kaldi.py"), "");
      return vl(`print(json.dumps({'carte': V.tester_carte(), 'moteur': V.tester_moteur()}))`, { PYTHONPATH: d });
    };
    const melange = faux(`raise RuntimeError("Detected that PyTorch and TorchAudio were compiled with different CUDA versions. PyTorch has CUDA version 12.8 whereas TorchAudio has CUDA version 12.6.")\n`);
    expect(melange.carte).toContain("compiled with different CUDA versions");
    expect(melange.moteur).toContain("compiled with different CUDA versions");
    expect(faux("__version__ = '2.11.0+cu128'\n")).toEqual({ carte: null, moteur: null });
  });

  it("la voix des autres langues prend elle aussi la fabrication exacte", () => {
    expect(V).toContain("pip(['torch==2.6.0' + fab, 'torchaudio==2.6.0' + fab] + index, 'J’installe le moteur de calcul', 5)");
    expect(V).toContain("fab = '+' + index[1].rsplit('/', 1)[1] if index and (WIN or platform.machine() in ('x86_64', 'AMD64')) else ''");
  });
});

describe("l'essai de la fin de l'installation : une limite de temps, et un filet (constats 4 et 5)", () => {
  it("trop long sur le processeur : une erreur qui nomme la mémoire, jamais relancée toute seule, plus de programme noté", () => {
    const r = installation({ essai: ["lent"] });
    expect(r).toMatchObject({ code: 3, etat: "erreur", trop_lente: true, pid: null, essai_debut: null });
    expect(r.erreur).toContain("a dépassé 30 minutes pour une seule phrase");
    expect(r.erreur).toContain("mémoire vive");
    expect(r.erreur).not.toMatch(/Claude|Installer Clap/);
    expect(V).toMatch(/ESSAI_MAX = 30 \* 60/);
  });

  it("la mémoire qui manque, ou un arrêt d'un coup, pendant l'essai : la phrase arrive au client, l'état n'est plus « essai »", () => {
    const m = installation({ essai: ["RuntimeError: [enforce fail at alloc_cpu.cpp:118] DefaultCPUAllocator: not enough memory: you tried to allocate 1073741824 bytes."] });
    expect(m).toMatchObject({ code: 3, etat: "erreur", pid: null, trop_lente: null });
    expect(m.erreur).toContain("n’a plus assez de mémoire libre");
    const a = installation({ essai: ["arrete"] });
    expect(a).toMatchObject({ code: 3, etat: "erreur", pid: null });
    expect(a.erreur).toContain("s’est arrêté d’un coup");
    expect(a.erreur).toContain("mémoire");
  });

  it("sur une carte, un essai raté (mémoire de la carte, trop long, arrêt) fait passer au processeur, avec son moteur et sa voix", () => {
    for (const e of ["OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB", "lent", "arrete"]) {
      const r = installation({ bin: RTX40(), essai: [e, 5.5] });
      expect(r.journal.slice(5)).toEqual(["voix 1.7B", "essai " + e, "place processeur", CPU, "moteur du processeur : il démarre", "voix 0.6B", "essai 5.5"]);
      expect(r).toMatchObject({ code: 0, etat: "prete", appareil: "processeur", modele: "Qwen/Qwen3-TTS-12Hz-0.6B-Base" });
    }
  });

  it("l'essai tourne dans un Python à part : réussi, en erreur, coupé à la limite, ou arrêté d'un coup, il revient toujours", () => {
    const d = petitClap();
    // un faux outil du son, que l'essai charge en premier : il décide de ce qui arrive au programme d'essai
    fs.writeFileSync(path.join(d, "outils", "soundfile.py"), `import os, sys, time, pathlib
m = os.environ.get('CLAP_ESSAI_FAUX')
pathlib.Path(os.environ['CLAP_ESSAI_PID']).write_text(str(os.getpid()))
if m == 'ok': print('ESSAI OK 4.2', flush=True); os._exit(0)
if m == 'dort': time.sleep(600)
if m == 'meurt': os._exit(9)
raise ImportError('pas de son ici')
`);
    const pid = path.join(d, "pid");
    const jouer = (faux: string, limite = 60) => dernier(python(`import sys, json, pathlib
sys.path.insert(0, ${JSON.stringify(path.join(d, "outils"))})
import voix_libre as V, systeme
V.ESSAI_MAX = ${limite}
try: r = {'vitesse': V.essai()}
except Exception as x: r = {'erreur': type(x).__name__, 'detail': str(x)}
p = int(pathlib.Path(${JSON.stringify(pid)}).read_text())
print(json.dumps({**r, 'enfant_vivant': systeme._vivant(p), 'moi': p != __import__('os').getpid(), 'essai_debut': bool(V.lire_etat().get('essai_debut'))}))`,
      { CLAP_ESSAI_FAUX: faux, CLAP_ESSAI_PID: pid }));
    expect(jouer("ok")).toEqual({ vitesse: 4.2, enfant_vivant: false, moi: true, essai_debut: true });
    const erreur = jouer("erreur");
    expect(erreur).toMatchObject({ erreur: "RuntimeError", enfant_vivant: false });
    expect(erreur.detail).toContain("essai de la voix : ImportError: pas de son ici");
    const lent = jouer("dort", 3);
    expect(lent).toMatchObject({ erreur: "EssaiTropLent", enfant_vivant: false });
    const mort = jouer("meurt");
    expect(mort).toMatchObject({ erreur: "EssaiArrete", enfant_vivant: false });
    expect(mort.detail).toContain("(code 9)");
    // l'essai laisse son journal pour le support, et a attendu son tour (jamais en même temps qu'une autre voix ou qu'un montage)
    expect(fs.existsSync(path.join(d, "donnees", "voix-libre-essai.log"))).toBe(true);
    expect(V).toMatch(/def essai\(\):[\s\S]{0,700}systeme\.tour\('voix', 'essai de la voix gratuite'\)\n\s+ecrire_etat\(essai_debut=time\.time\(\)\)/);
    fs.rmSync(d, { recursive: true, force: true });
  }, 120000);

  it("le programme d'essai s'arrête de lui-même si l'installation qui l'a lancé n'est plus là", () => {
    const d = petitClap();
    fs.writeFileSync(path.join(d, "outils", "soundfile.py"), "import time\ntime.sleep(600)\n");
    const parti = spawnSync("true").pid as number;   // un programme déjà fini
    const t = Date.now();
    const r = spawnSync("python3", [path.join(d, "outils", "voix_libre.py"), "--essai"], { encoding: "utf8", env: { ...process.env, ...ENV, CLAP_ESSAI_PARENT: String(parti) }, timeout: 60000 });
    expect(r.status).toBe(3);
    expect(Date.now() - t).toBeLessThan(40000);
    fs.rmSync(d, { recursive: true, force: true });
  }, 90000);

  it("pendant l'installation, la mémoire qui manque au chargement est une erreur rendue à installer() ; en dehors, la phrase puis l'arrêt", () => {
    const r = vl(`import types
torch = types.ModuleType('torch'); torch.cuda = types.SimpleNamespace(is_available=lambda: False); torch.set_num_threads = lambda n: None
torch.cpu = types.SimpleNamespace(_is_avx512_bf16_supported=lambda: False, _is_amx_tile_supported=lambda: False); torch.bfloat16 = 'bf16'; torch.float32 = 'f32'
q = types.ModuleType('qwen_tts')
class Q:
    @staticmethod
    def from_pretrained(chemin, device_map=None, dtype=None): raise RuntimeError('[enforce fail at alloc_cpu.cpp] DefaultCPUAllocator: not enough memory')
q.Qwen3TTSModel = Q; sys.modules['torch'] = torch; sys.modules['qwen_tts'] = q
V.ecrire_etat(appareil='processeur', modeles={'copie': 'X/copie', 'design': 'X/design'}, ram_go=6)
def chemin(nom, en_ligne=False): chemin.local = not en_ligne; return '/nulle/part'
V._chemin = chemin
R = {}
for nom, installation in (('installation', True), ('lecture', False)):
    V._INSTALLATION = installation
    try: V.charger('copie'); R[nom] = 'chargé'
    except SystemExit as x: R[nom] = f'arrêt {x.code}'
    except Exception as x: R[nom] = type(x).__name__
print(json.dumps(R))`);
    expect(r).toEqual({ installation: "RuntimeError", lecture: "arrêt 11" });
    // et le programme d'essai travaille « en installation » : c'est lui qui charge le modèle
    expect(V).toMatch(/def essai_a_part\(\):[\s\S]{0,300}_INSTALLATION = True/);
  });

  it("une installation retrouvée morte : comptée, et au deuxième arrêt de suite le conseil change", () => {
    const r = vl(`import io, contextlib
V.carte_nvidia = lambda: None; V.memoire_vive_go = lambda: 16
parti = __import__('subprocess').Popen(['true']); parti.wait()
L = []
for k in range(2):
    V.ecrire_etat(etat='essai', moteur=V.MOTEUR, pid=parti.pid, essai_debut=123.0)
    sys.argv = ['voix_libre.py', '--etat']; o = io.StringIO()
    with contextlib.redirect_stdout(o): V.main()
    x = json.loads(o.getvalue()); L.append({k2: x.get(k2) for k2 in ('etat', 'erreur', 'arrets', 'pid', 'essai_debut')})
print(json.dumps(L))`);
    expect(r[0]).toMatchObject({ etat: "erreur", arrets: 1, pid: null, essai_debut: null });
    expect(r[0].erreur).toBe("L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.");
    expect(r[1]).toMatchObject({ etat: "erreur", arrets: 2 });
    expect(r[1].erreur).toContain("s’est encore arrêtée avant la fin");
    expect(r[1].erreur).toContain("en laissant Clap ouvert");
    // une installation qui aboutit, ou qui échoue proprement, remet le compte à zéro
    expect(installation({ essai: [4], avant: { arrets: 2 } }).etat).toBe("prete");
    expect(V).toMatch(/ecrire_etat\(etat='prete', etape='Prête', pourcent=100, vitesse=v, pid=None, rendu_go=go, arrets=0/);
  });
});

describe("les ordinateurs où la voix gratuite ne peut pas marcher l'apprennent avant d'essayer (constat 3)", () => {
  const cas = (ram: number, archi: string) => vl(`print(json.dumps(V.empechement(${ram}, ${archi})))`);
  it("Mac à processeur Intel, Windows sur ARM, puce Apple en macOS 11 : une phrase simple, qui montre l'autre voix qui existe", () => {
    const intel = cas(16, "('mac', 'x86_64', '13.6', False)");
    expect(intel[0]).toBe("mac_intel");
    expect(intel[1]).toContain("ne marche pas sur les Mac à processeur Intel");
    const arm = cas(16, "('windows', 'arm64', None, False)");
    expect(arm[0]).toBe("windows_arm");
    const vieux = cas(16, "('mac', 'arm64', '11.7.10', False)");
    expect(vieux[0]).toBe("macos_ancien");
    expect(vieux[1]).toContain("macOS 12 ou plus récent");
    expect(cas(16, "('mac', 'x86_64', '14.2', True)")[0]).toBe("mac_traduit");
    for (const x of [intel, arm, vieux]) {
      expect(x[1]).toMatch(/voix ElevenLabs/);
      expect(x[1]).toContain("Coulisses › Argent et clés");
      expect(x[1]).not.toMatch(/Claude|Installer Clap|Modal|[A-Za-z]+ (error|failed)/);
    }
  });

  it("les ordinateurs qui peuvent l'installer ne sont jamais refusés (macOS 12 et plus, « 10.16 », Windows et Linux ordinaires)", () => {
    for (const a of ["('mac', 'arm64', '12.7.6', False)", "('mac', 'arm64', '15.1', False)", "('mac', 'arm64', '10.16', False)", "('mac', 'arm64', None, False)",
      "('windows', 'x64', None, False)", "('linux', 'x86_64', None, False)", "('linux', 'aarch64', None, False)"]) expect(cas(16, a)).toEqual([null, null]);
    expect(cas(5.8, "('windows', 'x64', None, False)")).toEqual([null, null]);
    expect(cas(4, "('windows', 'x64', None, False)")[0]).toBe("memoire");
  });

  it("materiel() le dit (impossible, raison_impossible), --etat aussi, et l'installation s'arrête avant toute commande", () => {
    const m = vl(`V.carte_nvidia = lambda: None; V.memoire_vive_go = lambda: 16; V.architecture = lambda: ('mac', 'x86_64', '13.6', False)
import io, contextlib
sys.argv = ['voix_libre.py', '--etat']; o = io.StringIO()
with contextlib.redirect_stdout(o): V.main()
M = V.materiel(); e = json.loads(o.getvalue())
print(json.dumps({'M': [M['impossible'], M['raison_impossible']], 'etat': [e['impossible'], e['raison_impossible']]}))`);
    expect(m.M[1]).toBe("mac_intel");
    expect(m.etat).toEqual(m.M);
    const r = installation({ essai: [], archi: "('windows', 'arm64', None, False)" });
    expect(r).toMatchObject({ code: 2, etat: "impossible", journal: [], pid: null });
    expect(r.erreur).toContain("Windows à processeur ARM");
    // la page montre `impossible` tel quel, en texte, quand la voix n'est pas installée
    expect(lire("app/page.html")).toContain("if (V.impossible) return `<div class=\"voix-gratuite\"><b>La voix gratuite</b><p class=\"note\">${h(V.impossible)}</p></div>`;");
  });

  it("un ordinateur de 6 Go est prévenu avant d'installer (dans le temps annoncé, que la page montre déjà) ; un de 16 Go ne l'est pas", () => {
    const m = vl(`V.carte_nvidia = lambda: None; V.architecture = lambda: ('windows', 'x64', None, False)
R = []
for ram in (5.8, 16):
    V.memoire_vive_go = lambda: ram
    M = V.materiel(); R.append([M['impossible'], M['avertissement'], M['estimation']])
print(json.dumps(R))`);
    expect(m[0][0]).toBeNull();
    expect(m[0][1]).toContain("Avec 5.8 Go de mémoire vive, c’est juste : ferme les autres programmes");
    expect(m[0][2]).toContain(m[0][1]);
    expect(m[1][1]).toBeNull();
    expect(m[1][2]).not.toContain("c’est juste");
  });
});

describe("la carte refusée (constat 8)", () => {
  it("une voix installée sur le processeur après un refus qui ne tient plus est signalée (carte_a_reessayer), sans changer ce qu'elle annonce", () => {
    const bin = RTX50();
    const etat = (refus: object) => vl(`import io, contextlib
V.memoire_vive_go = lambda: 32
V.ecrire_etat(etat='prete', moteur=V.MOTEUR, appareil='processeur', estimation='Sur le processeur : quelques minutes.', carte_refusee=json.loads(${JSON.stringify(JSON.stringify(refus))}))
sys.argv = ['voix_libre.py', '--etat']; o = io.StringIO()
with contextlib.redirect_stdout(o): V.main()
x = json.loads(o.getvalue()); print(json.dumps({k: x.get(k) for k in ('appareil', 'carte_a_reessayer', 'estimation')}))`, { PATH: `${bin}:/usr/bin:/bin` });
    const tient = etat({ nom: "NVIDIA GeForce RTX 5080", pilote: "572.16", regle: 2 });
    expect(tient.appareil).toBe("processeur");
    expect(tient.carte_a_reessayer).toBeNull();
    const tombe = etat({ nom: "NVIDIA GeForce RTX 5080", pilote: "566.03", regle: 2 });
    expect(tombe).toEqual({ appareil: "processeur", carte_a_reessayer: true, estimation: "Sur le processeur : quelques minutes." });
  });

  it("l'autre moteur pour carte (2,8 Go) n'est essayé que s'il peut marcher", () => {
    const r = vl(`f = V.autre_moteur_utile
print(json.dumps([f({'calcul': 8.9}, 'RuntimeError: CUDA error: no kernel image is available for execution on the device'),
                  f({'calcul': 8.9}, 'UserWarning: NVIDIA GeForce RTX 5080 with CUDA capability sm_120 is not compatible with the current PyTorch installation.'),
                  f({'calcul': 8.9}, 'AssertionError: CUDA indisponible'), f({'calcul': None}, 'AssertionError: CUDA indisponible'),
                  f({'calcul': None}, 'RuntimeError: autre chose'), f({'calcul': 6.1}, 'RuntimeError: autre chose')]))`);
    expect(r).toEqual([true, true, false, false, true, false]);
  });
});

describe("les téléchargements de la voix (constats 2, 6, 9, 10 et 12)", () => {
  it("mêmes protections que la transcription : pas de « xet », délais longs, certificats de l'ordinateur, dans les trois Python", () => {
    const r = dernier(python(`import sys, os, json
for k in list(os.environ):
    if k.startswith('HF_'): del os.environ[k]
sys.path.insert(0, ${JSON.stringify(OUTILS)})
import voix_libre as V, systeme
exec(systeme.CERTIFICATS_CODE)   # dans un Python sans l'outil des certificats, ce petit programme ne fait rien et ne plante pas
sys.modules['truststore'] = None; exec(systeme.CERTIFICATS_CODE); systeme.certificats()
e = systeme.env_reseau(AUTRE='1')
print(json.dumps({'ici': {k: os.environ.get(k) for k in systeme.ENV_RESEAU}, 'enfant': [e.get('HF_HUB_DISABLE_XET'), e.get('AUTRE')]}))`));
    expect(r.ici).toMatchObject({ HF_HUB_DISABLE_XET: "1", HF_HUB_DOWNLOAD_TIMEOUT: "60", HF_HUB_ETAG_TIMEOUT: "30" });
    expect(r.enfant).toEqual(["1", "1"]);
    expect(V).toMatch(/def _telecharger\(nom, de, a, noter=None, taille_go=None\):[\s\S]{0,200}systeme\.reseau\(\)\n\s+from huggingface_hub import snapshot_download/);
    const cosy = V.slice(V.indexOf("def _telecharger_cosy():"), V.indexOf("def retirer_ancien_cerveau"));
    expect(cosy).toContain("code = systeme.CERTIFICATS_CODE + ('import sys; from huggingface_hub import snapshot_download as s; '");
    expect(cosy).toContain("env=systeme.env_reseau(HF_HUB_DISABLE_TELEMETRY='1')");
    const secours = V.slice(V.indexOf("def installer_secours():"), V.indexOf("class Secours:"));
    expect(secours).toContain("code = systeme.CERTIFICATS_CODE + ('from huggingface_hub import snapshot_download as s;");
    expect(secours).toContain("capture_output=True, text=True, env=systeme.env_reseau())");
    expect(secours).toContain("'soundfile', 'truststore']");
    expect(V).toContain("try: pip(['truststore'], 'J’installe les outils de la voix', 26)");
    expect(SY).toContain("'HF_HUB_DISABLE_XET': '1'");
  });

  it("uv attend 120 s au lieu de 30, et après un refus de certificat recommence une fois avec les certificats de l'ordinateur", () => {
    const d = petitClap();
    fs.mkdirSync(path.join(d, "systeme", "uv"), { recursive: true });
    const journal = path.join(d, "uv.log");
    fs.writeFileSync(path.join(d, "systeme", "uv", "uv"), `#!/bin/sh
echo "certificats=$UV_SYSTEM_CERTS$UV_NATIVE_TLS delai=$UV_HTTP_TIMEOUT $*" >> "${journal}"
case "$CLAP_FAUX_UV" in
  certificat) [ "$UV_SYSTEM_CERTS" = 1 ] || { echo "error: Failed to fetch: https://pypi.org/simple/torch/ invalid peer certificate: UnknownIssuer" >&2; exit 2; };;
  plein) echo "error: failed to write https://download.pytorch.org/whl/cu128/torch.whl: No space left on device (os error 28)" >&2; exit 2;;
esac
`, { mode: 0o755 });
    const jouer = (faux: string) => {
      fs.rmSync(journal, { force: true });
      const r = dernier(python(`import sys, json
sys.path.insert(0, ${JSON.stringify(path.join(d, "outils"))})
import voix_libre as V
try: V._moteur('cu128', 'J’installe le moteur de calcul de ta carte graphique', 3, 9); r = {'ok': True}
except RuntimeError as x: r = {'ok': False, 'message': V.message_installation(str(x), x)}
E = V.lire_etat(); print(json.dumps({**r, 'etape': E['etape'], 'pourcent': E['pourcent']}))`, { CLAP_FAUX_UV: faux, UV_HTTP_TIMEOUT: "", UV_SYSTEM_CERTS: "", UV_NATIVE_TLS: "" }));
      return { ...r, appels: fs.readFileSync(journal, "utf8").trim().split("\n") };
    };
    const simple = jouer("");
    expect(simple.ok).toBe(true);
    expect(simple.appels).toHaveLength(1);
    expect(simple.appels[0]).toMatch(/^certificats= delai=120 pip install --quiet --python \S+ torch==2\.11\.0\+cu128 torchaudio==2\.11\.0\+cu128 --index-url https:\/\/download\.pytorch\.org\/whl\/cu128$/);
    expect(simple.etape).toBe("J’installe le moteur de calcul de ta carte graphique (2,8 Go à télécharger)");
    const cert = jouer("certificat");
    expect(cert.ok).toBe(true);
    expect(cert.appels.map((x: string) => x.split(" ")[0])).toEqual(["certificats=", "certificats=11"]);
    const plein = jouer("plein");
    expect(plein.ok).toBe(false);
    expect(plein.appels).toHaveLength(1);   // jamais relancé pour autre chose qu'un certificat
    expect(plein.message).toContain("plus assez de place sur le disque");
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("pendant le gros téléchargement du moteur de calcul, l'avancement suit ce qui arrive sur le disque, sans jamais reculer ni dépasser", () => {
    const r = vl(`import time, types
libre = [100 * 2**30]
V.shutil = types.SimpleNamespace(disk_usage=lambda p: types.SimpleNamespace(free=libre[0]))
V.PAS_SUIVI = 0.05
V.ecrire_etat(pourcent=3)
arreter = V._suivre_place(4.0, 3, 9); vus = []
for moins in (1, 2, 1.5, 4, 40):
    libre[0] = (100 - moins) * 2**30; time.sleep(0.3); vus.append(V.lire_etat()['pourcent'])
arreter(); import threading
print(json.dumps({'vus': vus, 'fils': threading.active_count()}))`);
    expect(r.vus).toEqual([4, 6, 6, 8, 8]);
    expect(r.fils).toBe(1);   // le fil est fini quand on rend la main : il n'efface plus ce que l'installation écrit ensuite
    expect(V).toMatch(/finally:\n\s+# 3\.29 : on attend que le fil ait fini d'écrire l'avancement[^\n]*\n\s+fini\.set\(\); fil\.join\(timeout=20\)/);
  });

  it("la place sur le disque est vérifiée avant de commencer, au plus juste, et une mesure impossible ne bloque rien", () => {
    const r = vl(`import types, shutil
vrai = shutil.disk_usage
M = {'appareil': 'carte', 'carte': {'calcul': 12.0}, 'modeles': {'copie': V.MODELES['copie_grand']}}
R = {}
for nom, libre in (('plein', 3.2), ('large', 80)):
    V.shutil = types.SimpleNamespace(disk_usage=lambda p: types.SimpleNamespace(free=libre * 2**30))
    try: V.verifier_place(M); R[nom] = None
    except V.ManquePlace as x: R[nom] = [str(x), V.message_installation(str(x), x)]
def casse(p): raise OSError('disque illisible')
V.shutil = types.SimpleNamespace(disk_usage=casse)
V.verifier_place(M); R['illisible'] = 'passe'
print(json.dumps(R))`, { HF_HOME: tmp("clap-329-hf-") });
    expect(r.plein[0]).toMatch(/^No space : 3\.2 Go libres, il en faut \d+\.\d$/);
    expect(r.plein[1]).toMatch(/^Il n’y a pas assez de place sur le disque : il reste 3,2 Go libres et il en faut environ \d+,\d\. Libère de la place, puis relance l’installation\.$/);
    expect(r.large).toBeNull();
    expect(r.illisible).toBe("passe");
    const inst = V.slice(V.indexOf("def installer():"), V.indexOf("def installer_secours():"));
    expect(inst.indexOf("verifier_place(M)")).toBeLessThan(inst.indexOf("_pip("));
  });

  it("la phrase d'une installation ratée : la mémoire, puis le disque (avant la connexion), le fichier retenu, les certificats, la connexion", () => {
    const r = vl(`f = V.message_installation
print(json.dumps({
 'disque': f('error: Failed to download torch==2.11.0+cu128\\n Caused by: failed to write to file https://download.pytorch.org/whl/cu128: No space left on device (os error 28)'),
 'reseau': f('error: Failed to fetch: https://download.pytorch.org/whl/cu128/torch/\\n Caused by: error sending request for url\\n Caused by: operation timed out'),
 'certificat': f('error: Failed to fetch https://pypi.org/simple/x/: invalid peer certificate: UnknownIssuer'),
 'memoire': f('essai de la voix : RuntimeError: DefaultCPUAllocator: not enough memory: voir https://pytorch.org'),
 'retenu': f('error: failed to remove file C:/Clap/systeme/python/Lib/site-packages/torch/lib/torch_cpu.dll: Accès refusé. (os error 5)'),
 'absent': f('No solution found when resolving dependencies: https://download.pytorch.org/whl/cpu'),
 'adresse': f('ValueError: le fichier https://exemple.test/x est illisible'), 'vide': f('')}))`);
    expect(r.disque).toContain("plus assez de place sur le disque");
    expect(r.reseau).toContain("Le téléchargement s’est interrompu : vérifie ta connexion à Internet");
    expect(r.certificat).toContain("La connexion sécurisée est refusée sur ce réseau");
    expect(r.memoire).toContain("n’a plus assez de mémoire libre");
    expect(r.retenu).toContain("retenu par un autre programme");
    expect(r.absent).toContain("n’existe pas pour cet ordinateur");
    // une adresse Internet dans le détail ne veut plus dire « vérifie ta connexion »
    expect(r.adresse).toBe(r.vide);
    expect(r.vide).toContain("L’installation n’a pas abouti");
    for (const x of Object.values(r) as string[]) expect(x).not.toMatch(/Claude|Installer Clap/);
  });

  it("un lien n'est pas compté deux fois dans la taille d'un modèle (sur Mac, l'avancement arrivait au bout à la moitié)", () => {
    const d = tmp("clap-329-liens-");
    fs.mkdirSync(path.join(d, "blobs")); fs.mkdirSync(path.join(d, "snapshots", "v"), { recursive: true });
    fs.writeFileSync(path.join(d, "blobs", "abc"), Buffer.alloc(5000));
    fs.symlinkSync(path.join(d, "blobs", "abc"), path.join(d, "snapshots", "v", "model.safetensors"));
    expect(vl(`print(json.dumps(V._taille_dossier(${JSON.stringify(d)})))`)).toBe(5000);
  });

  it("les outils de la voix sont demandés dans les versions essayées", () => {
    expect(V).toContain("OUTILS_VOIX = ['transformers==4.57.3', 'accelerate==1.12.0', 'librosa==1.0.1', 'soundfile==0.14.0', 'sox', 'onnxruntime', 'einops==0.8.2',");
    expect(V).toContain("_pip(OUTILS_VOIX, 'J’installe les outils de la voix', 12)");
  });
});

describe("la lecture (constats 11 et 14)", () => {
  it("un modèle pris sur le disque qui ne se charge pas est redemandé une fois à Internet, puis rechargé ; jamais pendant l'installation", () => {
    const r = vl(`import types
torch = types.ModuleType('torch'); torch.cuda = types.SimpleNamespace(is_available=lambda: False); torch.set_num_threads = lambda n: None
torch.cpu = types.SimpleNamespace(_is_avx512_bf16_supported=lambda: False, _is_amx_tile_supported=lambda: False); torch.bfloat16 = 'bf16'; torch.float32 = 'f32'
q = types.ModuleType('qwen_tts'); essais = []
class Q:
    @staticmethod
    def from_pretrained(chemin, device_map=None, dtype=None):
        essais.append(chemin)
        if chemin == '/disque' or casse[0]: raise OSError('config.json introuvable')
        return 'modèle'
q.Qwen3TTSModel = Q; sys.modules['torch'] = torch; sys.modules['qwen_tts'] = q
V.ecrire_etat(appareil='processeur', modeles={'copie': 'X/copie', 'design': 'X/design'}, ram_go=16)
def chemin(nom, en_ligne=False): chemin.local = not en_ligne; return '/internet' if en_ligne else '/disque'
V._chemin = chemin; R = {}
for nom, installation, toujours in (('repare', False, False), ('installation', True, False), ('toujours', False, True)):
    V._INSTALLATION = installation; casse = [toujours]; essais.clear(); V._charges.clear()
    try: R[nom] = [V.charger('design'), list(essais)]
    except Exception as x: R[nom] = [f'{type(x).__name__}: {x}', list(essais)]
print(json.dumps(R))`);
    expect(r.repare).toEqual(["modèle", ["/disque", "/internet"]]);
    expect(r.installation).toEqual(["OSError: config.json introuvable", ["/disque"]]);
    expect(r.toujours).toEqual(["OSError: config.json introuvable", ["/disque", "/internet"]]);
  });

  it("une réécoute ratée sur un morceau ne coupe plus la réécoute des suivants ; elle est comptée ; à la troisième de suite, elle s'arrête", () => {
    const r = vl(`import numpy as np
class Faux:
    n = 0
    def transcribe(self, x, language=None, beam_size=1):
        Faux.n += 1
        if Faux.n in rates: raise RuntimeError('passage raté')
        return [type('S', (), {'text': 'bonjour'})()], None
    def detect_language(self, x): return None, None, [('fr', 0.9)]
w = np.zeros(16000, dtype='float32'); R = {}
for nom, rates in (('un', {2}), ('trois', {2, 3, 4})):
    V._whisper = Faux(); Faux.n = 0; V._reecoutes_ratees = 0; V._reecoutes_ratees_de_suite = 0
    R[nom] = [[V.entendu(w, 16000, 'fr') for k in range(6)], V._reecoutes_ratees, V._whisper is False]
print(json.dumps(R))`);
    expect(r.un).toEqual([["bonjour", null, "bonjour", "bonjour", "bonjour", "bonjour"], 1, false]);
    expect(r.trois).toEqual([["bonjour", null, null, null, null, null], 3, true]);
    expect(V).toContain("**({'reecoutes_ratees': _reecoutes_ratees} if _reecoutes_ratees else {}), **({'sans_reecoute': True} if _whisper is False else {}),");
  });
});

describe("la voix payée (constat 13 ; relecture du chef, point 5)", () => {
  /** voix.py avec ElevenLabs remplacé par une doublure qui note chaque appel ; jamais le vrai fournisseur */
  const payer = (d: string, corps: string, demande = "", env: Record<string, string> = {}) => dernier(python(`import sys, json, base64, pathlib, os
sys.path.insert(0, ${JSON.stringify(OUTILS)})
import voix
voix.RACINE = pathlib.Path(${JSON.stringify(d)})
appels, notes = [], []
def appel(chemin, corps=None):
    appels.append(chemin)
    return json.dumps({'previews': [{'audio_base_64': base64.b64encode(b'M' * 3000).decode(), 'generated_voice_id': 'g%d' % i} for i in (1, 2, 3)]}).encode()
voix.appel = appel
voix.noter = lambda dossier, n, prix, quoi='voix': notes.append([pathlib.Path(dossier).name, quoi])
voix.cle = lambda: (_ for _ in ()).throw(AssertionError('la vraie clé ne doit jamais être lue'))
DESSIN = ['voix.py', '--dessiner', 'essai', '--description', 'Voix de femme, conteuse douce et posée', '--texte', 'x' * 150, '--prix', '0.09', '--oui']
def lancer(argv):
    import io, contextlib
    o = io.StringIO(); code = 0; sys.argv = argv
    try:
        with contextlib.redirect_stdout(o): voix.main()
    except SystemExit as x: code = x.code or 0
    return code, o.getvalue()
${corps}`, { CLAP_DEMANDE: demande, ...env }));
  const compte = () => {
    const d = tmp("clap-329-voix-"), c = path.join(d, "donnees", "comptes", "essai");
    fs.mkdirSync(c, { recursive: true });
    return { d, c };
  };
  const DESSINER = `code, sortie = lancer(DESSIN)
try: L = json.loads(sortie)
except Exception: L = sortie
print(json.dumps({'code': code, 'L': L, 'appels': appels, 'notes': notes}))`;

  it("les 3 voix sur mesure : la même demande relancée retrouve les voix déjà payées, sans rien appeler", () => {
    const { d, c } = compte();
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [{ id: "d1", type: "dessiner_voix", statut: "en_cours" }] }));
    const a = payer(d, DESSINER, "d1");
    expect(a).toMatchObject({ code: 0, appels: ["/text-to-voice/design"], notes: [["sur-mesure", "voix sur mesure"]] });
    expect(a.L).toHaveLength(3);
    const b = payer(d, DESSINER, "d1");
    expect(b).toMatchObject({ code: 0, appels: [], notes: [] });
    expect(b.L).toEqual(a.L);
    for (const x of b.L) expect(fs.statSync(path.join(c, x.extrait)).size).toBe(3000);
    // une autre demande (le client a recliqué sur le bouton : un nouvel accord) paie normalement
    expect(payer(d, DESSINER, "d9").appels).toEqual(["/text-to-voice/design"]);
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("« Reprendre » (reprise_de) retrouve les voix payées par la demande arrêtée ; et rien n'est repayé une fois qu'il en a gardé une", () => {
    const { d, c } = compte();
    // la première demande a payé avant d'être arrêtée (son état « arrêtée » est posé après)
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [{ id: "d1", type: "dessiner_voix", statut: "en_cours" }] }));
    const a = payer(d, DESSINER, "d1");
    expect(a.appels).toHaveLength(1);
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [{ id: "d1", type: "dessiner_voix", statut: "arretee" }, { id: "d2", type: "dessiner_voix", statut: "en_cours", reprise_de: "d1" },
      { id: "d3", type: "dessiner_voix", statut: "en_cours", reprise_de: "d2" }] }));
    const b = payer(d, DESSINER, "d3");
    expect(b).toMatchObject({ code: 0, appels: [], notes: [] });
    expect(b.L).toEqual(a.L);
    // il en a gardé une : les trois dossiers sont partis, la demande relancée ne repaie toujours rien
    for (const x of a.L) fs.rmSync(path.join(c, "voix", x.id), { recursive: true, force: true });
    const g = payer(d, DESSINER, "d2");
    expect(g).toMatchObject({ code: 6, appels: [], notes: [] });
    expect(g.L).toContain("Rien n'a été dépensé");
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("un premier appel resté sans réponse n'est jamais suivi d'un deuxième paiement pour la même demande ; un refus net, lui, ne bloque pas", () => {
    const { d, c } = compte();
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ demandes: [{ id: "d1", type: "dessiner_voix", statut: "en_cours" }] }));
    const coupure = (refus: string) => payer(d, `def appel(chemin, corps=None):
    appels.append(chemin); voix.REFUS_NET = ${refus}; print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)
voix.appel = appel
${DESSINER}`, "d1");
    // ElevenLabs n'a pas répondu (connexion coupée) : il a peut-être compté les voix
    expect(coupure("False")).toMatchObject({ code: 3, appels: ["/text-to-voice/design"] });
    const b = payer(d, DESSINER, "d1");
    expect(b).toMatchObject({ code: 3, appels: [], notes: [] });
    expect(b.L).toContain("Je ne paie pas une deuxième fois");
    expect(fs.readdirSync(path.join(d, "donnees", "paiements"))).toEqual([]);   // la marque du paiement en route est retirée
    // ElevenLabs a refusé net (clé, crédits) : rien n'a été compté, la demande peut repartir
    const { d: d2, c: c2 } = compte();
    fs.writeFileSync(path.join(c2, "etat.json"), JSON.stringify({ demandes: [{ id: "d1", type: "dessiner_voix", statut: "en_cours" }] }));
    payer(d2, `def appel(chemin, corps=None):
    appels.append(chemin); voix.REFUS_NET = True; sys.exit(3)
voix.appel = appel
${DESSINER}`, "d1");
    expect(payer(d2, DESSINER, "d1")).toMatchObject({ code: 0, appels: ["/text-to-voice/design"] });
    // et le vrai appel dit lui-même si le refus est net (une réponse 4xx d'ElevenLabs) ou incertain
    expect(X).toMatch(/REFUS_NET = 400 <= e\.code < 500\n\s+print\("Ne pas relancer tout seul/);
    fs.rmSync(d, { recursive: true, force: true }); fs.rmSync(d2, { recursive: true, force: true });
  });

  it("un extrait payant déjà reçu ne se repaie pas ; un extrait gratuit se refait", () => {
    const { d, c } = compte();
    const e = path.join(c, "voix", "abc123");
    fs.mkdirSync(e, { recursive: true });
    fs.writeFileSync(path.join(e, "texte_joue.txt"), "Il était une fois, dans une cuisine, un chef qui parlait à ses casseroles.");
    const extrait = `voix.gratuite = lambda d, v: False
voix.reglages = lambda d=None: {}
code, sortie = lancer(['voix.py', ${JSON.stringify(e)}, '--oui', '--voix', 'abc123'])
print(json.dumps({'code': code, 'sortie': sortie, 'appels': appels, 'notes': notes}))`;
    const a = payer(d, extrait);
    // (la doublure rend du JSON, pas du son : seul compte ici qu'un appel est parti, et un seul)
    expect(a.appels).toEqual(["/text-to-speech/abc123"]);
    fs.writeFileSync(path.join(e, "voix.mp3"), Buffer.alloc(4000, 1));
    const b = payer(d, extrait);
    expect(b).toMatchObject({ code: 6, appels: [], notes: [] });
    expect(b.sortie).toContain("Cet extrait est déjà payé");
    // une voix gratuite dans le même dossier ne coûte rien : elle n'est pas arrêtée par ce garde-fou
    const g = payer(d, `try: voix.garde_fous(${JSON.stringify(e)}, gratuite=True); r = 'passe'
except SystemExit as x: r = x.code
print(json.dumps(r))`);
    expect(g).toBe("passe");
    expect(X).toContain("    garde_fous(dossier, gratuite=True)\n    voix_libre.fabriquer(dossier, voix)");
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("la voix payée s'écrit d'un seul geste ; si elle ne peut pas s'écrire, elle est gardée ailleurs, dite, et la dépense est notée", () => {
    const { d, c } = compte();
    const v = path.join(c, "videos", "v1");
    fs.mkdirSync(v, { recursive: true });
    fs.writeFileSync(path.join(v, "texte_joue.txt"), "Une phrase courte pour la voix.");
    const corps = (casse: boolean) => `voix.gratuite = lambda d, v: False
voix.reglages = lambda d=None: {}
voix.garde_fous = lambda d: None
voix.appel = lambda chemin, corps=None: appels.append(chemin) or b'S' * 5000
${casse ? `def refuse(tmp, f): raise PermissionError('fichier verrouillé par un autre programme')
voix.systeme.remplacer = refuse` : ""}
code, sortie = lancer(['voix.py', ${JSON.stringify(v)}, '--oui', '--voix', 'abc123'])
print(json.dumps({'code': code, 'sortie': sortie, 'appels': appels, 'notes': notes, 'fichiers': sorted(os.listdir(${JSON.stringify(v)}))}))`;
    const rate = payer(d, corps(true));
    // la marque « paiement en route » reste : cette voix est payée et n'est pas dans le dossier, rien ne la repaie tout seul
    // (deuxième relecture du chef, 15 décembre 2026) ; seul un nouveau clic du client l'enlève
    expect(rate).toMatchObject({ code: 3, appels: ["/text-to-speech/abc123"], notes: [["v1", "voix"]], fichiers: ["paiement_en_route.json", "texte_joue.txt"] });
    expect(rate.sortie).toContain("La voix est payée, mais je n'ai pas pu l'enregistrer");
    const garde = rate.sortie.match(/Je l'ai gardée ici : (\S+\.mp3)\./);
    expect(garde).not.toBeNull();
    expect(fs.statSync(garde![1]).size).toBe(5000);
    fs.rmSync(garde![1]);
    const bon = payer(d, corps(false));
    expect(bon).toMatchObject({ code: 0, notes: [["v1", "voix"]], fichiers: ["texte_joue.txt", "voix.mp3"] });
    expect(fs.statSync(path.join(v, "voix.mp3")).size).toBe(5000);
    fs.rmSync(d, { recursive: true, force: true });
  });

  it("des morceaux recollés : un collage raté ne laisse jamais un voix.mp3 incomplet, et les morceaux payés restent", () => {
    const { d, c } = compte();
    const v = path.join(c, "videos", "v2");
    fs.mkdirSync(v, { recursive: true });
    const r = payer(d, `import subprocess
v = pathlib.Path(${JSON.stringify(v)}); (v / 'morceau_0.mp3').write_bytes(b'a' * 2000); (v / 'morceaux.txt').write_text("file 'morceau_0.mp3'\\n")
R = {}
def colle(cmd, **k): pathlib.Path(cmd[-1]).write_bytes(b'a' * 1500); raise subprocess.CalledProcessError(1, cmd)
voix.subprocess.run = colle
try: voix.assembler(v, v / 'morceaux.txt'); R['rate'] = 'passe'
except subprocess.CalledProcessError: R['rate'] = sorted(os.listdir(v))
voix.subprocess.run = lambda cmd, **k: pathlib.Path(cmd[-1]).write_bytes(b'a' * 2000)
voix.assembler(v, v / 'morceaux.txt'); R['bon'] = sorted(os.listdir(v))
print(json.dumps(R))`);
    expect(r.rate).toEqual(["morceau_0.mp3", "morceaux.txt"]);
    expect(r.bon).toEqual(["morceau_0.mp3", "morceaux.txt", "voix.mp3"]);
    expect(X.match(/^\s+assembler\(dossier, liste\)/gm)).toHaveLength(2);   // les deux endroits où des morceaux payés sont recollés
    expect(X).not.toMatch(/'-c', 'copy', str\(dossier \/ 'voix\.mp3'\)/);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe("le modèle de transcription (relecture Windows, points 12 et 4)", () => {
  /** transcription.py avec son magasin dans un dossier à part, Hugging Face et la copie de secours injoignables */
  const tr = (code: string, hf: string) => dernier(python(`import sys, json, os, io, contextlib, pathlib, time
sys.path.insert(0, ${JSON.stringify(OUTILS)})
import transcription as t
def poser():
    d = t.dossier(); d.mkdir(parents=True, exist_ok=True)
    for f, n in t.FICHIERS.items():
        with open(d / f, 'wb') as h: h.truncate(n)
def lancer():
    o = io.StringIO()
    with contextlib.redirect_stdout(o): code = t.preparer()
    return code, o.getvalue().strip().splitlines()
${code}`, { HF_HOME: hf, HF_ENDPOINT: "http://127.0.0.1:9", CLAP_ESSAI_MIROIR: "http://127.0.0.1:9/" }));

  it("pendant le téléchargement, une ligne dit où il en est, et s'arrête avant la dernière ligne", () => {
    const hf = tmp("clap-329-tr-");
    const r = tr(`d = t.dossier(); d.mkdir(parents=True)
with open(d / 'model.bin.partiel', 'wb') as h: h.truncate(200 * 2**20)
o = io.StringIO()
with contextlib.redirect_stdout(o):
    with t.Avancement(pas=0.1): time.sleep(0.45)
    print('PRET')
    time.sleep(0.3)
print(json.dumps(o.getvalue().rstrip().splitlines()))`, hf);
    expect(r[0]).toBe("  … 43 % (200 sur 463 Mo)");
    expect(r.slice(1, -1).every((l: string) => l === "  … toujours en cours")).toBe(true);
    expect(r.at(-1)).toBe("PRET");
    // aucune de ces lignes ne peut être prise pour le résultat par l'installation
    expect(r.slice(0, -1).some((l: string) => /^(PRET|ERREUR)/.test(l))).toBe(false);
    expect(T).toMatch(/def telecharger_modele\(\):[\s\S]{0,200}with Avancement\(\):/);
    fs.rmSync(hf, { recursive: true, force: true });
  });

  it("un modèle complet qui ne démarre pas est téléchargé une deuxième fois ; s'il démarre alors, tout est prêt", () => {
    const hf = tmp("clap-329-tr-");
    const r = tr(`poser(); charges = []
def charger():
    charges.append(1)
    if len(charges) == 1: raise RuntimeError('Unsupported model binary version')
t.charger = charger
def telecharger_modele():
    cote = sorted(p.name for p in t.dossier().iterdir()); poser(); vus.append(cote); return None
vus = []; t.telecharger_modele = telecharger_modele
code, lignes = lancer()
print(json.dumps({'code': code, 'lignes': lignes, 'pendant': vus, 'apres': sorted(p.name for p in t.dossier().iterdir())}))`, hf);
    expect(r.code).toBe(0);
    expect(r.lignes).toEqual(["Le modèle ne démarre pas : je le télécharge une deuxième fois (environ 485 Mo)…", "PRET"]);
    expect(r.pendant).toEqual([["config.json", "model.bin.refuse", "tokenizer.json", "vocabulary.txt"]]);   // l'ancien est mis de côté pendant le téléchargement
    expect(r.apres).toEqual(["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"]);
    fs.rmSync(hf, { recursive: true, force: true });
  });

  it("s'il ne se retélécharge pas, l'ancien reprend sa place et l'erreur dit les deux choses ; s'il ne démarre toujours pas, elle le dit", () => {
    const hf = tmp("clap-329-tr-");
    const r = tr(`poser()
def casse(): raise RuntimeError('Unsupported model binary version')
t.charger = casse
t.depuis_miroir = lambda essais=3: 'URLError: connexion refusée'
t.depuis_hugging_face = lambda: 'ConnectionError: injoignable'
code, lignes = lancer(); R = {'injoignable': [code, lignes[-1], t.complet()]}
t.telecharger_modele = lambda: poser()
code, lignes = lancer(); R['toujours'] = [code, lignes[-1], sorted(p.name for p in t.dossier().iterdir())]
print(json.dumps(R))`, hf);
    expect(r.injoignable[0]).toBe(3);
    expect(r.injoignable[1]).toBe("ERREUR : le modèle de transcription est téléchargé mais ne démarre pas (RuntimeError: Unsupported model binary version) ; téléchargé une deuxième fois sans succès (Hugging Face : ConnectionError: injoignable ; copie de Clap : URLError: connexion refusée)");
    expect(r.injoignable[2]).toBe(true);
    expect(r.toujours[0]).toBe(3);
    expect(r.toujours[1]).toBe("ERREUR : le modèle de transcription est téléchargé mais ne démarre pas, même téléchargé une deuxième fois (RuntimeError: Unsupported model binary version)");
    expect(r.toujours[2]).toEqual(["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"]);
    fs.rmSync(hf, { recursive: true, force: true });
  });

  it("quand c'est l'outil de transcription qui ne se charge pas, il le dit et ne retélécharge rien", () => {
    const hf = tmp("clap-329-tr-");
    const r = tr(`poser(); sys.modules['ctranslate2'] = None
def casse(): raise ImportError('DLL load failed while importing _ext: Le module spécifié est introuvable.')
t.charger = casse
def interdit(): raise AssertionError('rien ne doit être retéléchargé')
t.telecharger_modele = interdit
code, lignes = lancer()
print(json.dumps({'code': code, 'lignes': lignes, 'complet': t.complet()}))`, hf);
    expect(r.code).toBe(3);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatch(/^ERREUR : le modèle de transcription est téléchargé mais ne démarre pas : l’outil de transcription ne se charge pas \(/);
    expect(r.complet).toBe(true);
    expect(T).toContain("il manque sans doute « Microsoft Visual C++ Redistributable » (MSVCP140.dll) sur cet ordinateur");
    fs.rmSync(hf, { recursive: true, force: true });
  });
});
