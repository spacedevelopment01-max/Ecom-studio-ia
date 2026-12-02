#!/usr/bin/env python3
"""Pilote (Clap Pilote) : appelé par outils/attendre.py pour chaque compte, toutes les minutes. Quand l'interrupteur Pilote est
allumé : chaque jour, à partir de l'heure choisie, il prépare les vidéos du LENDEMAIN du programme (une demande « nouvelle_video »
par vidéo prévue), une à la fois : la suivante part quand la précédente est écrite, pour user le forfait d'IA doucement ;
les vidéos d'aujourd'hui pas encore faites passent avant ; un jour manqué (ordinateur éteint) est rattrapé ; le programme est prolongé d'un mois quand il en reste
moins de 4 jours. Les deux décisions (payer la voix, publier) sont prises ensuite par le serveur (app/auto.mjs), dans le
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
    # 2. ce qui reste à lancer, dans l'ordre : les jours manqués (rattrapage, ordinateur éteint ou Clap fermé), puis les vidéos
    # d'aujourd'hui pas encore faites (Pilote allumé ce matin, ou ordinateur éteint hier), puis, à partir de l'heure choisie,
    # celles de DEMAIN : Pilote prépare la veille les vidéos du lendemain, pour qu'elles soient prêtes à l'heure
    try: depuis = datetime.date.fromisoformat(str(p.get('depuis') or '')[:10])
    except Exception: depuis = maintenant.date()
    jours = [(j, True) for j in range(max(1, jour - 3), jour) if debut + datetime.timedelta(days=j - 1) >= depuis]
    jours.append((jour, False))
    if (maintenant.hour, maintenant.minute) >= (h, m): jours.append((jour + 1, False))
    # 3. une vidéo à la fois : la suivante n'est lancée que quand la précédente est écrite, pour que le forfait d'IA s'use
    # doucement au fil de la journée, jamais tout d'un coup
    if any(d.get('type') == 'nouvelle_video' and d.get('source') == 'pilote' and d.get('statut') in ('en_attente', 'en_cours') for d in D_):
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
