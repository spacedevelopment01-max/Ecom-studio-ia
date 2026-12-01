#!/usr/bin/env python3
"""Relie chaque son de la banque aux situations qu'il illustre vraiment (outil du vendeur, après vendeur/ecouter_clap.py).

Le modèle d'écoute (LAION-CLAP) donne une note de ressemblance entre un son et une phrase. Pour chaque situation de
vendeur/situations-source.py (« une porte qui claque »…), les sons les mieux notés sont gardés, seulement si la situation est
aussi l'une des meilleures pour ce son (un son ne va pas partout). Écrit :
  - moteur/public/bruitages/situations.json : les situations (id, en français, type, volume conseillé) et leurs sons, du mieux
    noté au moins bien ;
  - dans catalogue.json, pour chaque son, `situations` = [[id, note], …].

  python3 vendeur/situations.py [--rapport]   (--rapport : pour chaque situation, ses 3 meilleurs sons et ce que PANNs y entendait)
"""
import json, pathlib, sys
import numpy as np, torch
from transformers import ClapModel, ClapProcessor

KIT = pathlib.Path(__file__).resolve().parent.parent
B = KIT / 'moteur' / 'public' / 'bruitages'
MODELE = 'laion/clap-htsat-unfused'
exec((KIT / 'vendeur' / 'situations-source.py').read_text(encoding='utf-8'))   # -> S
VOLUME = {'action': 0.35, 'discret': 0.2, 'fort': 0.45, 'ambiance': 0.15, 'jeu': 0.3}
MIN_NOTE = 0.22        # CLAP : en dessous, le son ne ressemble pas assez à la phrase (réglé sur le rapport du 1er décembre 2026)
PRES_DU_MEILLEUR = 0.10  # une situation n'est gardée pour un son que si elle est à moins de 0,10 de sa meilleure
MIN_PANNS = 0.15       # PANNs : l'étiquette attendue doit être parmi ses 5 premières, avec au moins cette probabilité
MAX_SONS = 40


def main():
    z = np.load(KIT / 'vendeur' / 'bruitages-clap.npz', allow_pickle=True)
    ids, A = list(z['ids']), z['emb'].astype(np.float32)
    proc = ClapProcessor.from_pretrained(MODELE); m = ClapModel.from_pretrained(MODELE).eval()
    with torch.no_grad():
        T = m.get_text_features(**proc(text=[f'the sound of {x[2]}' for x in S], return_tensors='pt', padding=True))
    T = torch.nn.functional.normalize(T, dim=-1).numpy()
    M = A @ T.T                                  # sons x situations
    meilleur = M.max(axis=1)
    C = json.loads((B / 'catalogue.json').read_text(encoding='utf-8')); par_id = {x['id']: x for x in C}
    # ce que PANNs entendait dans chaque son (vendeur/ecouter_bruitages.py, rangé sous l'ancien nom du son)
    P = json.loads((KIT / 'vendeur' / 'bruitages-panns.json').read_text(encoding='utf-8'))
    ancien = lambda x: pathlib.Path(x['ancien']).stem if x.get('ancien') else x['id']
    etiq = {x['id']: {l: p for l, p in (P.get(ancien(x)) or {}).get('etiquettes', [])} for x in C}
    def panns(i, sid):
        E = etiq.get(ids[i], {}); return max([E.get(l, 0) for l in ATTENDU.get(sid, [])] or [0])
    for x in C: x.pop('situations', None)
    sortie = []
    for j, (sid, fr, en, typ) in enumerate(S):
        # les deux modèles doivent être d'accord ; classés par CLAP, avec un bonus pour la certitude de PANNs
        ok = [i for i in range(len(ids)) if M[i, j] >= MIN_NOTE and M[i, j] >= meilleur[i] - PRES_DU_MEILLEUR and panns(i, sid) >= MIN_PANNS]
        garde = sorted(ok, key=lambda i: -(M[i, j] + 0.3 * panns(i, sid)))[:MAX_SONS]
        for i in garde: par_id[ids[i]].setdefault('situations', []).append([sid, round(float(M[i, j]), 3)])
        sortie.append({'id': sid, 'fr': fr, 'type': typ, 'volume': VOLUME[typ], **({'duree': 12} if typ == 'ambiance' else {}),
                       'sons': [ids[i] for i in garde]})
        if '--rapport' in sys.argv:
            print(f"{sid:20} {len(garde):2} sons | " + ' ; '.join(f"{ids[i]} ({M[i, j]:.2f}/{panns(i, sid):.2f}, {par_id[ids[i]].get('entendu', '?')})" for i in garde[:3]))
    for x in C:
        if x.get('situations'): x['situations'].sort(key=lambda s: -s[1])
    (B / 'situations.json').write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding='utf-8')
    (B / 'catalogue.json').write_text(json.dumps(C, ensure_ascii=False, indent=1), encoding='utf-8')
    relies = sum(1 for x in C if x.get('situations'))
    vides = [s['id'] for s in sortie if not s['sons']]
    print(f'{relies} sons reliés à au moins une situation sur {len(C)} ; situations sans son : {len(vides)} {vides}')


if __name__ == '__main__':
    main()
