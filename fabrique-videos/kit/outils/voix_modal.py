"""La voix qui joue le texte (CosyVoice 3) sur une carte graphique de Modal (3.09, « relier modul pour ceux qui veulent aller
plus vite »). Le client relie son propre compte Modal dans Coulisses › La voix (ses deux codes restent sur son ordinateur, dans
donnees/modal.json) ; Clap y dépose ce programme une fois (`modal deploy`), puis chaque morceau de voix part y être lu, et revient
se faire réécouter sur l'ordinateur (outils/voix_libre.py, classe CosyModal). Sans Modal, ou si Modal ne répond pas, CosyVoice
lit sur l'ordinateur (8 Go de mémoire au moins), sinon Qwen.

Modal donne 30 dollars de calcul par mois sur son offre gratuite (Starter, page des prix de Modal lue le 9 décembre 2026) ;
au-delà de la limite que le client règle chez Modal, rien ne se lance.

Ce fichier est lu deux fois : sur l'ordinateur du client (au dépôt), et dans la machine de Modal (pour lire). Il ne dépend donc
d'aucun autre outil de Clap ; ses réglages sont les mêmes que ceux de voix_libre.py (le test 309 le vérifie).
"""
import pathlib

import modal

ICI = pathlib.Path(__file__).resolve().parent
APP = 'clap-voix'
VERSION = '3.09-1'   # change à chaque changement de ce qui est déposé chez Modal : Clap le redépose tout seul
COSY_MODELE, COSY_REVISION = 'FunAudioLLM/Fun-CosyVoice3-0.5B-2512', '29e01c4e8d000f4bcd70751be16fa94bf3d85a18'
COSY_FICHIERS = ['cosyvoice3.yaml', 'llm.rl.pt', 'flow.pt', 'hift.pt', 'campplus.onnx', 'speech_tokenizer_v3.onnx',
                 'CosyVoice-BlankEN/*.json', 'CosyVoice-BlankEN/merges.txt']
COSY_TORCH = ['torch==2.15.0', 'torchaudio==2.11.1']
COSY_OUTILS = ['numpy==2.5.5', 'transformers==4.51.3', 'hyperpyyaml==1.2.3', 'conformer==0.3.2', 'diffusers==0.39.0', 'einops==0.8.2',
               'inflect==7.6.0', 'omegaconf==2.4.0', 'onnxruntime==1.32.0', 'librosa==1.0.1', 'soundfile==0.14.0', 'regex',
               'tiktoken==0.14.0', 'x-transformers==2.34.4', 'scipy==1.18.1', 'huggingface_hub==0.36.2']
CARTE = 'L4'          # la plus petite carte de Modal qui suffit (24 Go)
ATTENTE_S = 120       # la machine reste allumée 2 minutes après le dernier morceau, puis s'éteint (et ne coûte plus rien)

app = modal.App(APP)
modeles = modal.Volume.from_name('clap-voix-modeles', create_if_missing=True)   # le modèle, téléchargé une seule fois
image = (modal.Image.debian_slim(python_version='3.12').apt_install('ffmpeg')
         .pip_install(*COSY_TORCH)   # la version pour carte graphique
         .pip_install(*COSY_OUTILS)
         .env({'HF_HOME': '/modeles/hf', 'HF_HUB_DISABLE_TELEMETRY': '1', 'TRANSFORMERS_VERBOSITY': 'error'})
         .add_local_dir(ICI / 'cosy', '/clap/cosy', ignore=['**/__pycache__/**'])
         .add_local_file(ICI / 'voix_cosy.py', '/clap/voix_cosy.py'))


@app.cls(image=image, gpu=CARTE, volumes={'/modeles': modeles}, timeout=1800, scaledown_window=ATTENTE_S)
class Lecteur:
    @modal.enter()
    def charger(self):
        import sys
        sys.path.insert(0, '/clap')
        from huggingface_hub import snapshot_download
        import voix_cosy
        self.dossier = snapshot_download(COSY_MODELE, revision=COSY_REVISION, allow_patterns=COSY_FICHIERS)
        modeles.commit()
        self.vc, self.L, self.pretes = voix_cosy, None, set()

    @modal.method()
    def version(self):
        return VERSION

    @modal.method()
    def lire(self, reference: bytes, texte_reference: str, texte: str, ton=None):
        """un morceau lu avec cette voix (sa référence et son texte) et ce ton ; rend le son (wav) et le temps de calcul"""
        import hashlib, time
        h = hashlib.sha1(reference + texte_reference.encode('utf-8')).hexdigest()[:16]
        r = pathlib.Path(f'/tmp/ref-{h}.flac')
        if h not in self.pretes:
            r.write_bytes(reference); self.vc.preparer(self.dossier, [(str(r), texte_reference)]); self.pretes.add(h)
        if self.L is None: self.L = self.vc.Lecteur(self.dossier, econome=False)
        t, sortie = time.time(), pathlib.Path(f'/tmp/sortie-{h}.wav')
        self.L.lire(texte, str(r), texte_reference, str(sortie), ton)
        return {'wav': sortie.read_bytes(), 'calcul_s': round(time.time() - t, 2)}
