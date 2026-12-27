#!/usr/bin/env python3
"""La voix gratuite des langues que Qwen ne parle pas (arabe, danois, grec, finnois, hébreu, hindi, malais, néerlandais,
norvégien, polonais, suédois, swahili, turc) : Chatterbox Multilingual (Resemble AI, licence MIT), sur cet ordinateur.

Ce programme tourne avec son propre Python (systeme/python-secours, installé par « outils/voix_libre.py --installer-secours ») :
Chatterbox demande d'autres versions d'outils que Qwen, il ne doit jamais les déranger. C'est outils/voix_libre.py qui le
lance et lui confie les morceaux un par un :

  <python-secours> outils/voix_secours.py --serveur
puis, sur l'entrée, une ligne JSON par morceau : {"langue": "nl", "texte": "...", "sortie": "<fichier .wav>",
"reference": "<fichier audio>" ou null (la voix de base de Chatterbox)} ; il répond une ligne JSON {"ok": true} ou {"erreur": "..."}.
Chaque morceau porte la marque invisible de Chatterbox (elle dit qu'une voix est fabriquée ; elle ne s'entend pas).
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, os, sys, time


def main():
    import warnings; warnings.filterwarnings('ignore')
    import contextlib, io
    with contextlib.redirect_stdout(io.StringIO()):
        import torch, torchaudio
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        dev = 'cuda' if torch.cuda.is_available() else 'cpu'
        if dev == 'cpu': torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
        m = ChatterboxMultilingualTTS.from_pretrained(device=dev)
    base = m.conds; ref = None
    print(json.dumps({'pret': True}), flush=True)
    for ligne in sys.stdin:
        if not ligne.strip(): continue
        try:
            x = json.loads(ligne)
            if x.get('reference') != ref:
                ref = x.get('reference')
                if ref:
                    with contextlib.redirect_stdout(io.StringIO()): m.prepare_conditionals(ref, exaggeration=0.5)
                else: m.conds = base
            with contextlib.redirect_stdout(io.StringIO()):
                w = m.generate(x['texte'], language_id=x['langue'])
            torchaudio.save(x['sortie'], w.cpu(), m.sr)
            print(json.dumps({'ok': True}), flush=True)
        except Exception as e:
            print(json.dumps({'erreur': str(e)[-400:]}), flush=True)


if __name__ == '__main__':
    main()
