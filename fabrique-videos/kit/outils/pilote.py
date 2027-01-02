#!/usr/bin/env python3
"""Pilote (Clap Pilote) : appelé par outils/attendre.py pour chaque compte, toutes les minutes. Quand l'interrupteur Pilote est
allumé : il prépare d'abord les vidéos d'AUJOURD'HUI pas encore faites (en retard, tout de suite), puis, à partir de l'heure choisie,
celles du LENDEMAIN (une demande « nouvelle_video » par vidéo prévue), une à la fois : le serveur ne commence la suivante que quand
la précédente est complètement finie (app/ordre.mjs) ; jamais celles d'un autre jour ; le programme est prolongé d'un mois quand il en
reste moins de 4 jours. Les deux décisions (payer la voix, publier) sont prises ensuite par le serveur (app/auto.mjs), dans le
plafond du mois que l'utilisateur a fixé par écrit."""
import datetime, time, random, string

def nouvelle_demande(e, c, **champs):
    e['demandes'].append({'id': 'p' + format(int(time.time() * 1000), 'x') + ''.join(random.choices(string.ascii_lowercase, k=3)), 'statut': 'en_attente',
                          'quand': datetime.datetime.now().isoformat(timespec='seconds'), 'compte': c['id'], 'source': 'pilote', **champs})

def pilote(c, e):
    """Renvoie vrai si l'état a changé."""
    p = e.get('pilote') or {}
    if not p.get('actif') or not e.get('plan_debut') or not e.get('plan'): return False
    maintenant = datetime.datetime.now()
    try:
        h, m = [int(x or 0) for x in str(p.get('heure', '7h00')).replace(':', 'h').split('h')[:2]]
        debut = datetime.date.fromisoformat(e['plan_debut'])
        jour = (maintenant.date() - debut).days + 1
    except Exception: return False
    if jour < 1: return False
    D_ = e.setdefault('demandes', [])
    # une vidéo du programme est « lancée » dès qu'une demande nouvelle_video la porte (quel que soit son sort)
    lancees = {int(d['plan']) for d in D_ if d.get('type') == 'nouvelle_video' and isinstance(d.get('plan'), int) and d.get('statut') != 'annulee'}
    a_faire = lambda j: [(i, x) for i, x in enumerate(e['plan']) if int(x.get('jour', 0)) == j and not x.get('faite') and not x.get('supprimee') and i not in lancees]
    change = False
    # 1. le programme prolongé d'un mois quand il en reste moins de 4 jours
    fin = max(int(x.get('jour', 0)) for x in e['plan'])
    if fin - jour < 4 and not any(d.get('type') == 'prolonger_programme' and (d.get('statut') in ('en_attente', 'en_cours') or int(d.get('de') or 0) == fin + 1) for d in D_):
        nouvelle_demande(e, c, type='prolonger_programme', de=fin + 1, a=fin + 30, par_jour=int((e.get('horaires') or {}).get('par_jour') or 1)); change = True
    def jour_de(d):
        i = d.get('plan'); P = e['plan']
        x = P[i] if isinstance(i, int) and 0 <= i < len(P) else d
        try: return int(x.get('jour'))
        except (TypeError, ValueError): return None
    # 2. une demande de Pilote restée en attente (ordinateur éteint) dont le jour est passé : elle n'a plus lieu d'être. Une vidéo
    # déjà commencée, elle, se termine (« lancements »)
    for d in D_:
        if d.get('type') == 'nouvelle_video' and d.get('source') == 'pilote' and d.get('statut') == 'en_attente' and not d.get('lancements'):
            j = jour_de(d)
            if j is not None and j < jour: d['statut'] = 'annulee'; change = True
    # 3. la règle du propriétaire (2 janvier 2027) : « seulement les vidéos du jour ou du lendemain au plus tard, jamais les autres
    # avant ». Celles d'aujourd'hui pas encore faites sont en retard : tout de suite. Celles de DEMAIN : à partir de l'heure choisie.
    # Jamais un jour passé (sa case reste à l'utilisateur : la tourner, la remplacer, la retirer), jamais un jour plus loin.
    jours = [(jour, False)] + ([(jour + 1, False)] if (maintenant.hour, maintenant.minute) >= (h, m) else [])
    # 4. « tant qu'une vidéo n'est pas complètement finie, il n'en attaque pas d'autre » : une seule demande d'avance, que le serveur
    # ne lance que quand la vidéo d'avant est montée et validée (app/ordre.mjs)
    if any(d.get('type') == 'nouvelle_video' and d.get('source') == 'pilote' and d.get('statut') in ('en_attente', 'en_cours')
           and (d.get('statut') == 'en_cours' or d.get('lancements') or (jour_de(d) or 0) <= jour + 1) for d in D_):
        return change
    for j, rattrapage in jours:
        for i, x in a_faire(j):
            champs = {'type': 'nouvelle_video', 'sujet': x.get('titre'), 'plan': i, 'jour': j, 'heure': x.get('heure')}
            if not x.get('titre'): champs.update(sujet=None, choisi_par_clap=True)   # ajoutée à la main sans sujet : Clap le choisit
            for k in ('categorie', 'style', 'format', 'serie', 'duree'):
                if x.get(k): champs[k] = x[k]
            if rattrapage: champs['rattrapage'] = True
            nouvelle_demande(e, c, **champs)
            return True
    return change
