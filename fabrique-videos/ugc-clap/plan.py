"""Le déroulé de la vidéo, calé sur la voix : chaque phrase, chaque mot, et la durée de tout. plan(dossier de la voix) -> dict"""
import difflib, json, pathlib, re, subprocess, sys, unicodedata
import numpy as np
# une phrase par ligne : (les groupes de mots écrits à l'écran ; *mot* en jaune), silence après la phrase
PHRASES = [('Cette vidéo,|*personne* ne l’a montée|C’est *un logiciel*|qui l’a faite, *tout seul*', .16), ('Moi, j’ai juste écrit|*une phrase*|pourquoi *la piscine*|rend *les cheveux blonds*|*tout verts*', .44), ('Et lui, il a fait|*tout le reste*', .12),
    ('Il a vérifié *les infos*|il a écrit *l’histoire*|il a fait *la voix*|et il a *tout monté*', .20), ('Moi, pendant ce temps|j’ai *bu mon café*', .20), ('Et à la fin, la vidéo|est *prête à poster*', .10),
    ('Ça s’appelle *Clap*|Ça s’installe *sur ton ordi*|et ça se paie|*une seule fois*', .24), ('Et toi,|tu lui demanderais *quoi*|comme vidéo ?', .10)]
EXTRAIT, FIN = 2.92, .95   # l'extrait de la vidéo faite par Clap (après « prête à poster »), et la fin
VISAGE = [('T’as envie de faire|*des vidéos*,|mais pas de montrer|*ta tête* ?', .22), ('Dans *celle-là*,|personne s’est *filmé*', .20), ('Dans *celle-là*|*non plus*', .16), ('Et dans *celle-là*|*non plus* !', .22), ('C’est *un logiciel*|qui les a faites,|*en entier* !', .24),
    ('Toi, tu choisis juste|*les thèmes*|et *les styles*', .60), ('Les idées,|il les trouve *tout seul* !', .42), ('Et après, il fait|*l’histoire*,|*les images*,|*la voix*|et *le montage*', .26), ('Ça s’appelle *Clap*|Ça s’installe *sur ton ordi*|et ça se paie|*une seule fois*', .26), ('Tu commencerais|*par quoi*, toi ?|*Un quiz*,|ou un truc|*qui fait peur* ?', .10)]
PILOTE = [('T’as lancé *ta chaîne*|à fond,|et t’as *tout lâché*|au bout de *trois vidéos* ?', .36), ('*Normal !*|Trouver *l’idée*,|*écrire*,|*enregistrer*,|*monter*,|et le lendemain,|faut *tout recommencer* !', .26), ('Ben, y’a *un logiciel*|qui *s’en occupe* !|Ça s’appelle|*Clap* !', .26),
    ('T’allumes *Pilote*,|et *chaque jour*,|il trouve *l’idée*,|il fait *la vidéo*,|il *la vérifie*,|et il *la publie* !', .30), ('Toi, tu laisses|*ton ordi allumé*,|et tu finis|*ton croissant* !', .60), ('Et toi,|t’as lâché au bout|de *combien de vidéos* ?', .10)]
TRAIN = [('Ces *quatre vidéos*,|*laquelle* tu regardes|*jusqu’au bout* ?', .26), ('La première, c’est *un quiz*|La deuxième, *une histoire qui fait peur* !|La troisième, *une course de couleurs* !|Et la quatrième, *un dessin animé* !', .24), ('Eh ben *les quatre*,|c’est *le même logiciel*|qui les a faites !', .30),
    ('Il connaît *37 styles*|différents !|Toi, t’en choisis *un*,|tu choisis *ton thème*,|et lui, il fait|*tout le reste* !', .50), ('Ça s’appelle *Clap*|Ça s’installe *sur ton ordi*|et ça se paie|*une seule fois*', .26), ('Alors,|t’as choisi *laquelle* ?|*La 1*,|*la 2*,|*la 3*,|ou *la 4* ?', .10)]
THEMES, STYLES = (.50, .82, 1.14), (.26, .52, .78)   # les instants où l'on coche, dans la deuxième vidéo
STYLE_T, THEME_T = (.30, .52, .74), (.30, .55, .80)   # et dans la quatrième
CROC, CLIC_PILOTE = (-.42, .10, .62), .34   # les bouchées dans le croissant ; l'interrupteur
def ENCRE(P): d = lambda k, j=0: P[k]['groupes'][j]['debut']; return [(d(0, 1), 0, .3), *[(d(0, 1) + .30 + x, 0, .2) for x in (.0, .22, .44)], (d(0, 2) + .05, .1, .4), (d(0, 3) + .3, .2, .5), *[(d(1, j), .1 * j, .4) for j in (1, 2, 3, 4)], (d(1, 6), .2, .6)]
# Les cinq vidéos tournées sur de vraies images (reel.py)
REEL = {
    'chat': [('Attention !|Le chat a repéré|*un oiseau*|*sur l’ordinateur* !', .14), ('Il bouge *plus* !|Il respire *à peine* !|Quelle *concentration* !', .14), ('Sauf que cet oiseau,|c’est *un dessin animé* !', .20), ('Et ce dessin animé,|c’est *un logiciel*|qui l’a fait *tout seul* :|*l’idée*,|*la voix*,|*les images*,|*le montage* !', .20), ('Il s’appelle *Clap* !|Tu choisis *un style*,|tu choisis *un thème*,|et il te fait *la vidéo* !', .20), ('Et le chat ?|*Toujours scotché* !|Quel match !', .40)],
    'feu': [('Ça,|c’est *ton ordi*|après *3 heures*|*de montage* !', .18), ('Tu coupes,|tu *recoupes*,|tu cales *la musique*,|tu tapes *les sous-titres*…|et t’as *qu’une seule* vidéo !', .30), ('Et ça,|c’est ton ordi|*avec Clap* !', .18), ('Tu choisis *un style*,|tu choisis *un thème*,|et lui,|il trouve *l’idée*,|il *écrit*,|il fait *la voix*,|et il *monte tout* !', .20), ('Toi, pendant ce temps,|tu bois *ton café* !', .22), ('Clap,|ça s’installe *sur ton ordi*,|et ça se paie|*une seule fois* !', .45)],
    'quiz': [('*Avant de manger*,|une question !', .16), ('Quelle est *la capitale*|*de la Turquie* ?|*Ankara*,|*Istanbul*,|ou *Izmir* ?', .22), ('*3* !|*2* !|*1* !', .20), ('C’est *Ankara* !', .30), ('T’as dit *Istanbul* ?|T’es *pas tout seul* !', .26), ('Ce quiz,|c’est *un logiciel*|qui l’a fait :|*Clap* !', .20), ('Toi, tu choisis *le thème* :|*l’histoire*,|*les animaux*,|*le foot*…|et il te fait *la vidéo*,|*prête à publier* !', .24), ('Alors,|*t’avais bon* ?', .60)],
    'bougie': [('*Joyeux anniversaire* !', .22), ('Ça fait *un an*|que tu dis :|« *bientôt*,|je lance *ma chaîne* » !', .20), ('T’as *pas le temps*,|t’aimes *pas ta voix*,|et tu veux pas|montrer *ta tête* !', .34), ('Eh ben,|*justement* !|*Clap*,|il écrit *le texte*,|il fait *la voix*,|et il monte *la vidéo* !|Ta tête,|*personne la verra* !', .20), ('Toi, tu choisis *un style*,|tu choisis *un thème*,|et *c’est tout* !', .22), ('Alors, *ta chaîne*,|c’est pour|*cette année* ?', .70)],
    'tele': [('Cette télé a|*37 chaînes*,|et personne|*s’est filmé*|pour les faire !', .30), ('La une,|*un lion*|contre *un tigre* !', .26), ('La deux,|un *grille-pain*|*en colère* !', .26), ('La trois,|la Terre|*sans la Lune* !', .26), ('La quatre,|*des SMS*|qui partent *en vrille* !', .26), ('Et les *37*,|c’est *le même logiciel*|qui les fait !', .20), ('Ça s’appelle *Clap* !|Tu choisis *ton style*,|tu choisis *ton thème*,|et il fabrique la vidéo|*tout seul* !', .22), ('Alors, toi,|tu restes|*sur quelle chaîne* ?', .60)],
}
TEXTES = {'clair': (PHRASES, 5, EXTRAIT), 'visage': (VISAGE, 4, 3.16), 'pilote': (PILOTE, None, 0), 'train': (TRAIN, None, 0), **{k: (v, None, 0) for k, v in REEL.items()}}   # le texte, la phrase que suit l'extrait, sa durée
nu = lambda m: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', m.lower().replace('œ', 'oe')).encode('ascii', 'ignore').decode())
def aligner(M, W):
    """les mots écrits, au temps des mots entendus : si l'oreille automatique colle ou écorche deux mots (« chats font » → « chaffons »), on partage leur temps"""
    S, faux = difflib.SequenceMatcher(None, [nu(m['w']) for m in M], [nu(w) for w in W], False), []; R = []
    for op, a, b, c, d in S.get_opcodes():
        if op == 'equal' or b - a == d - c: R += [dict(m) for m in M[a:b]]
        else:
            t0 = M[a]['s'] if a < b else M[a - 1]['e']; t1 = M[b - 1]['e'] if a < b else M[min(a, len(M) - 1)]['s']; q = np.cumsum([0] + [len(w) + 1 for w in W[c:d]]) / max(1, sum(len(w) + 1 for w in W[c:d])); R += [{'w': w, 's': t0 + (t1 - t0) * q[i], 'e': t0 + (t1 - t0) * q[i + 1]} for i, w in enumerate(W[c:d])]
        if op != 'equal': faux.append((' '.join(m['w'] for m in M[a:b]), ' '.join(W[c:d])))
    if faux: print('entendu autrement :', faux, file=sys.stderr)
    return R
def plan(dossier, vitesse=1.0, texte='clair'):
    PHRASES, KX, EXTRAIT = TEXTES[texte]; D = pathlib.Path(dossier); M = []
    for m in json.loads((D / 'mots.json').read_text(encoding='utf-8')):
        if M and m['w'].strip()[:1] in "'’-": M[-1] = {'w': M[-1]['w'] + m['w'].strip(), 's': M[-1]['s'], 'e': m['e']}
        elif nu(m['w']): M.append(dict(m))
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(D / 'voix.wav'), '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout, '<i2').astype(np.float32) / 32768
    E = np.sqrt((x[:len(x) // 160 * 160].reshape(-1, 160) ** 2).mean(1)); parle = E > max(.006, np.percentile(E, 95) * .045)
    G = [[[w for w in g.replace('*', '').split() if nu(w)] for g in p.split('|')] for p, _ in PHRASES]; n = sum(len(g) for p in G for g in p); M = aligner(M, [w for p in G for g in p for w in g]); assert len(M) == n
    def bord(t, sens, lim, mot):
        """où la voix s'arrête vraiment ; le mot est toujours parcouru jusqu'au bout (« Ça s'appelle… Clap » : une pause l'avait fait couper)"""
        i = der = int(t * 100); vide = 0
        while 0 <= i < len(E) and (i / 100 - lim) * sens < 0 and (vide < 12 or (mot - i / 100) * sens > 0):
            vide = 0 if parle[i] else vide + 1; der = i if parle[i] else der; i += sens
        return der / 100
    P, i, t = [], 0, .06
    for k, (p, g) in enumerate(zip(PHRASES, G)):
        c = sum(map(len, g)); W = M[i:i + c]; av = M[i - 1]['e'] if i else 0; ap = M[i + c]['s'] if i + c < n else len(x) / 16000
        a = bord((W[0]['s'] + W[0]['e']) / 2, -1, max(0, av - .1), len(E)); z = bord((W[-1]['s'] + W[-1]['e']) / 2, 1, ap + .1, W[-1]['e']) + .02; i += c
        a = max(0, a - .02); f = lambda s: round(t + max(0, s - a) / vitesse, 3); L, j = [], 0
        for q, mots in zip(p[0].split('|'), g): L.append({'texte': q, 'debut': f(W[j]['s']), 'fin': f(W[j + len(mots) - 1]['e']), 'mots': [f(w['s']) for w in W[j:j + len(mots)]]}); j += len(mots)
        fin = t + (z - a) / vitesse; P.append({'de': round(a, 3), 'a': round(z, 3), 'debut': round(t, 3), 'fin': round(fin, 3), 'groupes': L}); t = fin + p[1] + (EXTRAIT if k == KX else 0)
    d = lambda k, j=0: P[k]['groupes'][j]['debut']; sons = None
    if texte == 'visage': sons = [*[('passage-1', x, .07, 0, .45) for x in (P[1]['debut'] - .10, P[2]['debut'] - .12, P[3]['debut'] - .12, d(9, 2) - .14, d(9, 3) - .10)], *[('souris-1', P[5]['debut'] + x - .10, .22, 0, 0) for x in THEMES], *[('souris-1', d(5, 2) + x - .10, .22, 0, 0) for x in STYLES], ('souris-1', d(6, 1) + .10, .30, 0, 0)]
    if texte == 'pilote': m = d(4, 3); sons = [*[('stylo-1', x, .085, de, dur) for x, de, dur in ENCRE(P)], ('papier-froisse-1', P[1]['debut'] - .16, .10, 0, .35), ('interrupteur-1', d(3, 0) + CLIC_PILOTE - .03, .42, 0, 0), *[q for i, x in enumerate(CROC) for q in (('salade-coupe-1', m + x - .02, .20, .19, .14), ('pas-feuilles-1', m + x - .01, .26, (.08, .58, 2.47)[i], .30))]]
    if texte == 'train': sons = [*[('passage-1', x, .075, 0, .45) for x in (d(1, 0) - .10, d(1, 1) - .14, d(1, 2) - .14, d(1, 3) - .14, P[3]['debut'] - .08)], *[('souris-1', d(3, 2) - .06 + x - .04, .22, 0, 0) for x in STYLE_T], *[('souris-1', d(3, 3) - .05 + x - .04, .22, 0, 0) for x in THEME_T], *[('pop-2', d(5, j) - .05, .10, 0, 0) for j in (2, 3, 4, 5)]]
    # les vidéos sur de vrais plans filmés (reel.py)
    if texte == 'chat': sons = [('chat-ronronne-1', .02, .07, 0, 2.9), ('chat-ronronne-2', d(1, 0) + .3, .07, 0, 2.9), *[('souris-1', d(4, 1) + .25 + .22 * n, .22, 0, 0) for n in range(3)], *[('souris-1', d(4, 2) + .30 + .22 * n, .22, 0, 0) for n in range(3)], ('chat-1', P[5]['fin'] + .10, .30, 0, 0)]
    if texte == 'tele': sons = [('interrupteur-1', .0, .30, 0, .4), ('radio-1', .0, .16, 0, .45), *[q for i in (1, 2, 3, 4, 5) for q in (('interrupteur-1', P[i]['debut'] - .16, .34, 0, .3), ('radio-1', P[i]['debut'] - .14, .15, .1, .26))], ('interrupteur-2', P[7]['debut'] - .14, .3, 0, .3)]
    if texte == 'feu': sons = [('ambiance/feu-1', 0, .20, 0, P[1]['fin'] + .22), *[('clavier-3', d(1, j), .045, .3 + .5 * j, .5) for j in (0, 1, 3)], ('passage-1', P[2]['debut'] - .16, .10, 0, .45), *[('souris-1', d(3, 0) + .30 + .2 * n, .22, 0, 0) for n in range(3)], *[('souris-1', d(3, 1) + .30 + .2 * n, .22, 0, 0) for n in range(3)]]
    if texte == 'quiz': sons = [*[('bip-1', d(2, j) - .02, .10, 0, .25) for j in range(3)], ('bonne-reponse-1', P[3]['debut'] - .10, .16, 0, 0), *[('souris-1', d(6, j) - .06, .18, 0, 0) for j in (1, 2, 3, 4)]]
    if texte == 'bougie': sons = [('allumette-1', .0, .16, 0, 1.0), ('chat-1', P[2]['fin'] + .02, .26, 0, 0), *[('souris-1', d(4, 0) + .45 + .2 * n, .22, 0, 0) for n in range(3)], *[('souris-1', d(4, 1) + .35 + .2 * n, .22, 0, 0) for n in range(3)]]
    return {**({'ambiance': ('train-roues-1', .006), 'doucement': [(round(d(4, 1) - .2, 3), round(P[4]['fin'] + .3, 3), .1)]} if texte == 'train' else {}), **({'sons': sons} if sons else {}), 'phrases': P, 'extrait': None if KX is None else [round(P[KX]['fin'] + .10, 3), round(P[KX]['fin'] + .10 + EXTRAIT, 3)], 'duree': round(P[-1]['fin'] + FIN, 3), 'vitesse': vitesse}
if __name__ == '__main__':
    R = plan(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 1.0, sys.argv[4] if len(sys.argv) > 4 else 'clair')
    if len(sys.argv) > 3: json.dump(R, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False)
    for p in R['phrases']: print(p['debut'], p['fin'], ' | '.join(f"{g['debut']} {g['texte']}" for g in p['groupes']))
    print(R['extrait'], R['duree'])
