#!/usr/bin/env python3
"""Arrête un programme lancé par Clap et ceux qu'il a lancés, sous Windows, sans jamais toucher à un autre.
    python outils/arreter.py <numéro du programme>        (lancé par le serveur : « Arrêter », un travail trop long)

3.33 : avant, c'était « taskkill /T », qui suit les numéros. Windows garde pour toujours le numéro du programme qui en a lancé un
autre, même fini, et peut redonner ce numéro à un nouveau programme. Or le serveur de Clap est lancé par le petit programme
d'ouverture, fini aussitôt : si son numéro était redonné à un outil de Clap, arrêter cet outil « avec ceux qu'il a lancés » pouvait
arrêter le serveur, ou un logiciel du client. Les Windows 11 récents semblent éviter cette erreur ; rien ne le garantit sur les
autres. (Jamais prouvé chez un client : la cause la plus probable de « Clap ne répond plus » est un ordinateur trop lent, voir
attendreOutil dans app/serveur.mjs.) Ici, un programme né AVANT son « parent » n'est pas son enfant : il n'est jamais arrêté.
Code de sortie : 0 = arrêté, ou déjà fini ; autre chose = l'outil n'a pas pu travailler."""
import os, sys

def arbre(liens, racine, naissance):
    """les programmes vraiment lancés par « racine », et par ceux-là : [numéros], sans racine. liens = [(numéro, parent)] ;
    naissance(numéro) = son moment de démarrage (un nombre), ou None si on ne peut pas le lire (alors, on n'y touche pas)."""
    enfants = {}
    for p, parent in liens:
        if p != parent: enfants.setdefault(parent, []).append(p)
    vus, file = [], [racine]
    while file:
        x = file.pop(0); nx = naissance(x)
        if nx is None: continue
        for y in enfants.get(x, []):
            if y == racine or y in vus: continue
            ny = naissance(y)
            if ny is None or ny < nx: continue   # né avant : un numéro redonné, pas un enfant
            vus.append(y); file.append(y)
    return vus

def _liens():
    """[(numéro, numéro du parent)] de tous les programmes ouverts"""
    import ctypes
    class Entree(ctypes.Structure):   # PROCESSENTRY32W
        _fields_ = [('taille', ctypes.c_uint32), ('usage', ctypes.c_uint32), ('pid', ctypes.c_uint32), ('tas', ctypes.c_size_t), ('module', ctypes.c_uint32), ('fils', ctypes.c_uint32),
                    ('parent', ctypes.c_uint32), ('priorite', ctypes.c_int32), ('drapeaux', ctypes.c_uint32), ('nom', ctypes.c_uint16 * 260)]
    k = ctypes.WinDLL('kernel32'); k.CreateToolhelp32Snapshot.restype = ctypes.c_void_p
    h = k.CreateToolhelp32Snapshot(2, 0)   # TH32CS_SNAPPROCESS
    if not h or h == ctypes.c_void_p(-1).value: return []
    L, e = [], Entree(); e.taille = ctypes.sizeof(Entree)
    try:
        suite = k.Process32FirstW(ctypes.c_void_p(h), ctypes.byref(e))
        while suite: L.append((e.pid, e.parent)); suite = k.Process32NextW(ctypes.c_void_p(h), ctypes.byref(e))
    finally: k.CloseHandle(ctypes.c_void_p(h))
    return L

def _ne(pid, finir=None):
    """le moment de démarrage d'un programme (un nombre), ou None. Avec « finir » = ce moment, l'arrête si c'est toujours bien lui."""
    import ctypes
    k = ctypes.WinDLL('kernel32'); k.OpenProcess.restype = ctypes.c_void_p
    h = k.OpenProcess(0x1000 | (1 if finir is not None else 0), False, pid)   # QUERY_LIMITED_INFORMATION, et TERMINATE
    if not h: return None
    try:
        t = [ctypes.c_uint64() for _ in range(4)]
        if not k.GetProcessTimes(ctypes.c_void_p(h), *[ctypes.byref(x) for x in t]) or not t[0].value: return None
        if finir is not None and t[0].value == finir: k.TerminateProcess(ctypes.c_void_p(h), 1)
        return t[0].value
    finally: k.CloseHandle(ctypes.c_void_p(h))

def arreter_arbre(pid):
    """arrête « pid » et tout ce qu'il a lancé ; rend les numéros arrêtés ([] s'il était déjà fini)"""
    pid, nes = int(pid), {}
    def naissance(x):
        if x not in nes: nes[x] = _ne(x)
        return nes[x]
    if naissance(pid) is None: return []
    faits = []
    for _ in range(3):   # deux fois au moins : ce qu'il lançait juste au moment où on l'arrêtait
        L = [x for x in [pid] + arbre(_liens(), pid, naissance) if x not in faits and x != os.getpid()]
        if not L: break
        for x in L: _ne(x, finir=nes[x]); faits.append(x)
    return faits

if __name__ == '__main__':
    if os.name != 'nt' or len(sys.argv) != 2 or not sys.argv[1].isdigit(): sys.exit(2)
    arreter_arbre(sys.argv[1]); sys.exit(0)
