#!/usr/bin/env python3
"""La voix gratuite qui joue le texte : CosyVoice 3 (Fun-CosyVoice3-0.5B, licence Apache 2.0), dans son propre Python
(systeme/python-cosy), lancé par outils/voix_libre.py. Il lit chaque morceau « à la manière de » la voix de référence.

  python-cosy outils/voix_cosy.py --serveur <dossier du modèle>
        -> reçoit une demande par ligne (JSON), répond une ligne (JSON) :
           {"preparer": [[reference, texte], …]}   prépare l'empreinte de chaque voix (une fois par voix, gardée sur le disque)
           {"lire": texte, "reference": …, "texte_reference": …, "sortie": fichier.wav, "ton": null | "fort" | "doux" | …}
  python-cosy outils/voix_cosy.py --essai <dossier du modèle> <reference> <texte de la référence> <texte> <sortie.wav> [ton]

Le ton (TONS) change la façon de dire la phrase (plus fort, plus doux, triste, joyeux, en colère, plus lent, plus vite) en
gardant le même timbre : la référence donne la voix, la consigne donne le jeu (essayé le 7 décembre 2026 sur le conteur).

Deux temps, pour tenir dans 8 Go de mémoire : l'empreinte d'une voix (ce que le modèle retient de sa référence) se calcule avec
l'outil d'analyse de la voix seul, puis elle est gardée à côté de la référence (<reference>-cosy.pt) ; la lecture charge ensuite
le modèle sans cet outil (environ 1 Go de moins). Mesuré le 7 décembre 2026 : 7,3 Go au plus fort tout chargé, contre 4,5 Go
ainsi (dont 0,85 Go seulement à elle : le reste, ce sont les poids lus dans leur fichier). Le code de CosyVoice (outils/cosy/, Apache 2.0, et Matcha-TTS, licence MIT) est réduit à ce qui sert à lire.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import sys, os, io, json, re, time, pathlib, types, hashlib
ICI = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ICI / 'cosy')]
VERSION_EMPREINTE = 1
# le texte de la référence est précédé de cette consigne (celle de l'entraînement du modèle)
CONSIGNE = 'You are a helpful assistant.<|endofprompt|>'
# les consignes de jeu que le modèle a apprises (cosyvoice/utils/common.py) ; une consigne libre fait parfois dire ses mots (« Thank you »)
# « fort » : parler fort et clairement (essayé le 7 décembre 2026 : « le plus fort possible » criait et déformait des mots,
# « couru » entendu « coureuse » ; celle-ci élève la voix et garde chaque mot)
TONS = {'fort': '请大声地、清楚地说一句话。', 'doux': 'Please say a sentence in a very soft voice.',
        'lent': '请用尽可能慢地语速说一句话。', 'rapide': '请用尽可能快地语速说一句话。', 'joyeux': '请非常开心地说一句话。',
        'triste': '请非常伤心地说一句话。', 'colere': '请非常生气地说一句话。'}


def _module(nom, **k):
    m = types.ModuleType(nom); m.__dict__.update(k); sys.modules[nom] = m; return m


def _pas_de_telechargement(*a, **k): raise RuntimeError('le modèle doit déjà être sur le disque')


_module('modelscope', snapshot_download=_pas_de_telechargement)
_FILTRES = {}


def log_mel_spectrogram(audio, n_mels=80, padding=0, device=None):
    """le calcul de whisper que CosyVoice utilise (vérifié identique au vrai), sans installer whisper"""
    import torch, numpy as np, torch.nn.functional as F
    if not torch.is_tensor(audio): audio = torch.from_numpy(np.asarray(audio, dtype='float32'))
    if padding > 0: audio = F.pad(audio, (0, padding))
    if n_mels not in _FILTRES:
        import librosa; _FILTRES[n_mels] = torch.from_numpy(librosa.filters.mel(sr=16000, n_fft=400, n_mels=n_mels)).float()
    m = torch.stft(audio, 400, 160, window=torch.hann_window(400), return_complex=True)[..., :-1].abs() ** 2
    lm = torch.clamp(_FILTRES[n_mels] @ m, min=1e-10).log10(); lm = torch.maximum(lm, lm.max() - 8.0)
    return (lm + 4.0) / 4.0


_w = _module('whisper', log_mel_spectrogram=log_mel_spectrogram); _w.tokenizer = _module('whisper.tokenizer', Tokenizer=object)

# la configuration du modèle décrit aussi son entraînement (d'autres outils, inutiles pour lire) : on n'en garde que la lecture
LECTURE = {'sample_rate', 'llm_input_size', 'llm_output_size', 'spk_embed_dim', 'qwen_pretrain_path', 'token_frame_rate',
           'token_mel_ratio', 'chunk_size', 'num_decoding_left_chunks', 'llm', 'flow', 'hift', 'get_tokenizer', 'allowed_special', 'feat_extractor'}
TEXTE = {'sample_rate', 'qwen_pretrain_path', 'get_tokenizer', 'allowed_special', 'feat_extractor'}


def alleger(texte, garder):
    sortie, oui = [], True
    for l in texte.splitlines():
        m = re.match(r'^([A-Za-z_]\w*)\s*:', l)
        if m: oui = m.group(1) in garder
        if oui: sortie.append(l)
    return '\n'.join(sortie) + '\n'


def _preparer_python():
    import torch, torchaudio, soundfile
    torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
    # lire et écrire les sons sans l'outil vidéo que les dernières versions de torchaudio demandent
    def _lire(f, *a, **k):
        w, sr = soundfile.read(str(f), dtype='float32', always_2d=True); return torch.from_numpy(w.T.copy()), sr
    def _ecrire(f, w, sr, *a, **k): soundfile.write(str(f), w.detach().cpu().numpy().T, sr)
    torchaudio.load, torchaudio.save = _lire, _ecrire


def configuration(dossier, garder):
    from hyperpyyaml import load_hyperpyyaml
    with open(pathlib.Path(dossier) / 'cosyvoice3.yaml', encoding='utf-8') as f:
        return load_hyperpyyaml(io.StringIO(alleger(f.read(), garder)), overrides={'qwen_pretrain_path': str(pathlib.Path(dossier) / 'CosyVoice-BlankEN')})


def fichier_empreinte(reference):
    r = pathlib.Path(reference); return r.with_name(r.name + '-cosy.pt')


def cle_empreinte(reference, texte):
    r = pathlib.Path(reference)
    return hashlib.sha1(f'{VERSION_EMPREINTE}|{r.stat().st_size}|{int(r.stat().st_mtime)}|{texte}'.encode()).hexdigest()


def empreinte_valide(reference, texte):
    import torch
    f = fichier_empreinte(reference)
    if not f.exists(): return None
    try:
        x = torch.load(str(f), weights_only=True)
        return x if x.get('cle') == cle_empreinte(reference, texte) else None
    except Exception: return None


def preparer(dossier, voix):
    """calcule l'empreinte des voix qui n'en ont pas encore, avec l'outil d'analyse de la voix seul ; rend le nombre calculé"""
    import torch, gc
    a_faire = [(r, t) for r, t in voix if empreinte_valide(r, t) is None]
    if not a_faire: return 0
    _preparer_python()
    from cosyvoice.cli.frontend import CosyVoiceFrontEnd
    c = configuration(dossier, TEXTE)
    F = CosyVoiceFrontEnd(c['get_tokenizer'], c['feat_extractor'], str(pathlib.Path(dossier) / 'campplus.onnx'),
                          str(pathlib.Path(dossier) / 'speech_tokenizer_v3.onnx'), '', c['allowed_special'])
    for r, t in a_faire:
        x = F.frontend_zero_shot('', CONSIGNE + t, str(r), c['sample_rate'], '')
        for k in ('text', 'text_len'): x.pop(k, None)
        x['cle'] = cle_empreinte(r, t)
        torch.save(x, str(fichier_empreinte(r)))
    del F, c; gc.collect()
    return len(a_faire)


def poids_llm(f):
    """3.09 : le cerveau affiné par renforcement (llm.rl.pt, même dépôt, même révision) à la place de llm.pt quand il est là : il
    garde mieux l'accent français, prononce plus juste et bégaie moins (essais du 9 décembre 2026)"""
    f = pathlib.Path(f)
    rl = f.with_name('llm.rl.pt')
    return rl if f.name == 'llm.pt' and rl.exists() else f


class Lecteur:
    def __init__(self, dossier, econome=True):
        """econome : les poids lus sans copie en mémoire (l'ordinateur du client) ; sur une carte graphique (Modal, 3.09), lus
        normalement"""
        _preparer_python()
        import torch, onnxruntime
        # sans l'outil d'analyse de la voix (les empreintes sont prêtes), et les poids lus sans copie en mémoire
        _IS = onnxruntime.InferenceSession
        onnxruntime.InferenceSession = lambda p, *a, **k: None if 'speech_tokenizer' in str(p) else _IS(p, *a, **k)
        # les poids restent dans leur fichier (lus à la demande) au lieu d'être recopiés : 3 Go de mémoire occupée au lieu de 4,2,
        # et 4,3 Go au plus fort au lieu de 6,3 (mesuré le 7 décembre 2026)
        _tl, _lsd = torch.load, torch.nn.Module.load_state_dict
        torch.load = lambda f, *a, **k: _tl(poids_llm(f), *a, **({**k, 'mmap': True} if econome else k)) if str(f).endswith(('llm.pt', 'flow.pt', 'hift.pt')) else _tl(f, *a, **k)
        if econome: torch.nn.Module.load_state_dict = lambda self, sd, strict=True, assign=False: _lsd(self, sd, strict=strict, assign=True)
        # le cerveau du modèle (un petit Qwen) est construit vide : ses vrais poids sont dans llm.pt. Ses poids d'origine
        # (environ 1 Go) ne sont donc ni téléchargés ni chargés
        import transformers
        _fp = transformers.Qwen2ForCausalLM.from_pretrained
        transformers.Qwen2ForCausalLM.from_pretrained = classmethod(lambda cls, p, *a, **k: cls(transformers.AutoConfig.from_pretrained(p)))
        try:
            import cosyvoice.cli.cosyvoice as C
            orig = C.load_hyperpyyaml
            C.load_hyperpyyaml = lambda f, *a, **k: orig(io.StringIO(alleger(f.read(), LECTURE)), *a, **k)
            self.m = C.CosyVoice3(str(dossier))
        finally:
            onnxruntime.InferenceSession = _IS; torch.load = _tl; torch.nn.Module.load_state_dict = _lsd
            transformers.Qwen2ForCausalLM.from_pretrained = _fp
        self.sr = self.m.sample_rate; self.voix = {}

    def lire(self, texte, reference, texte_reference, sortie, ton=None, graine=None, vitesse=None):
        """vitesse (3.29) : la voix lue plus vite par le modèle lui-même (ses trames resserrées avant d'être changées en son :
        la hauteur et le timbre ne bougent pas), au lieu d'être accélérée après coup, ce qui la faisait sonner « comme à la
        radio » (essai du 49.3, 14 décembre 2026)"""
        import torch, soundfile
        # 3.21 (« Rejouer la première phrase ») : le modèle tire toujours la même suite au hasard depuis son chargement (graine 0) ;
        # une graine donnée fait une autre prise de la même phrase
        if graine is not None: torch.manual_seed(int(graine))
        cle = (reference, texte_reference)
        if cle not in self.voix:
            x = empreinte_valide(reference, texte_reference)
            if x is None: raise RuntimeError('empreinte de la voix absente')
            self.voix[cle] = {k: v for k, v in x.items() if k != 'cle'}
        f = self.m.frontend
        mi = dict(self.voix[cle])
        mi['text'], mi['text_len'] = f._extract_text_token(texte)
        if ton in TONS:
            # la consigne de jeu s'ajoute devant le texte de la référence, et le modèle garde la référence entendue : il joue le
            # ton avec la prononciation de la voix (7 décembre 2026 : sans la référence entendue, le ton faisait glisser
            # l'accent, « un accent belge » à l'écoute)
            mi['prompt_text'], mi['prompt_text_len'] = f._extract_text_token('You are a helpful assistant. ' + TONS[ton] + '<|endofprompt|>' + texte_reference)
        with torch.no_grad():
            v = min(1.4, max(0.8, float(vitesse))) if vitesse else 1.0
            w = torch.cat([o['tts_speech'] for o in self.m.model.tts(**mi, stream=False, speed=v)], 1).numpy()[0]
        soundfile.write(str(sortie), w, self.sr)
        return round(len(w) / self.sr, 2)


def serveur(dossier):
    import logging; logging.disable(logging.WARNING)
    sortie = sys.stdout; sys.stdout = sys.stderr   # tout ce que les outils écrivent va ailleurs : la réponse reste propre
    def repondre(x): sortie.write(json.dumps(x, ensure_ascii=False) + '\n'); sortie.flush()
    repondre({'pret': True}); L = None
    for l in sys.stdin:
        try:
            d = json.loads(l)
            if 'preparer' in d: repondre({'ok': True, 'prepares': preparer(dossier, d['preparer'])}); continue
            if L is None: L = Lecteur(dossier)
            t = time.time(); duree = L.lire(d['lire'], d['reference'], d['texte_reference'], d['sortie'], d.get('ton'), d.get('graine'), d.get('vitesse'))
            repondre({'ok': True, 'duree': duree, 'calcul_s': round(time.time() - t, 2)})
        except MemoryError:
            repondre({'ok': False, 'memoire': True, 'erreur': 'mémoire insuffisante'})
        except Exception as e:
            repondre({'ok': False, 'memoire': bool(re.search(r'not enough memory|DefaultCPUAllocator|out of memory|bad_alloc', str(e), re.I)),
                      'erreur': f'{type(e).__name__}: {e}'[-500:]})


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--serveur']: serveur(a[1])
    elif a[:1] == ['--essai']:
        d, ref, txt, texte, out = a[1:6]; t = time.time()
        preparer(d, [(ref, txt)]); L = Lecteur(d); t2 = time.time()
        print(json.dumps({'duree': L.lire(texte, ref, txt, out, a[6] if len(a) > 6 else None), 'calcul_s': round(time.time() - t2, 1), 'total_s': round(time.time() - t, 1)}))
    else: print(__doc__); sys.exit(1)
