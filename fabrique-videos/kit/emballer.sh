#!/usr/bin/env bash
# Pour le vendeur : fabrique les paquets à vendre, sans données personnelles ni modules.
#   bash emballer.sh          -> pour chaque offre (createur, pilote) :
#                                  dist/clap-<offre>-<version>-windows.zip et dist/clap-<offre>-<version>-mac.zip (à vendre)
#                                  dist/clap-<offre>-<version>-maj.zip (la mise à jour, lue par le bouton « Mettre à jour »)
#                                et dist/maj.json, et un paquet par nouveauté (dist/nouveaute-<id>-<version>.zip).
#                                (si vendeur/vente.json n'est pas rempli : paquets SANS licence, à ne pas vendre)
#   bash emballer.sh --perso  -> dist/clap-<version>-windows.zip et dist/clap-<version>-mac.zip : complets, sans licence,
#                                recettes EN CLAIR (pour ton propre ordinateur, jamais à vendre)
#   bash emballer.sh --controler -> seulement les contrôles d'avant paquet (3.29 : VERSION, la note de version, les fichiers
#                                Windows, le secret des recettes), en quelques secondes ; aucun paquet n'est fait
# Ces contrôles passent aussi avant chaque fabrication : un paquet qui casserait chez les clients n'est jamais fabriqué.
# Le paquet décompressé ne montre que « Installer Clap », « Lancer Clap » et « Lis-moi.txt » (ceux du système choisi), et rien
# d'autre (vérifié ici) : tout Clap est ENFERMÉ dans « Installer Clap », un installeur autonome. Windows : « Installer Clap.bat »
# = quelques lignes de commande (lanceurs/autonome/, fins de ligne CRLF, qui finissent par exit /b), le repère
# « ::CLAP-ARCHIVE:: », puis l'archive zip du dossier « .clap », ajoutée telle quelle (en binaire). Mac et Linux :
# « Installer Clap.command » = un script (lanceurs/autonome/) puis l'archive tar.gz, qui commence à l'octet écrit dans le
# script (OCTET=…). L'installeur sort l'archive dans un dossier temporaire, puis installer.ps1 / installer.sh installe Clap
# dans le dossier de l'utilisateur (« .clap » caché). Dans les paquets vendus, les consignes de Claude (CLAUDE.md, recettes/, consignes
# des nouveautés) ne sont jamais en clair : elles sont chiffrées dans .clap/recettes.clap (app/coffre.mjs), et le code du serveur
# et de la page est compressé. Les paquets de mise à jour gardent l'ancienne forme (tout à plat), que Clap 2.31 et avant savent
# installer ; les nouvelles versions savent installer les deux formes et rangent tout dans « .clap ».
set -e
cd "$(dirname "$0")"
PERSO=0; [ "$1" = "--perso" ] && PERSO=1
CONTROLE=0; for a in "$@"; do [ "$a" = "--controler" ] && CONTROLE=1; done
PERSO=$PERSO CONTROLE=$CONTROLE python3 - <<'PY'
import sys, zipfile, tarfile, io, pathlib, fnmatch, json, hashlib, os, subprocess, re, random, tempfile
v = pathlib.Path('VERSION').read_text().strip()
# de donnees/, seuls ces fichiers partent dans un paquet (tout le reste est à l'ordinateur où il a été fait)
DONNEES_LIVREES = {'donnees/etat-depart.json', 'donnees/reglages.json'}
EXCLURE = ['dist/*', 'vendeur/*', 'moteur/node_modules*', 'moteur/public/courante/*', 'moteur/public/sons/*.wav', 'donnees/etat.json', 'donnees/musiques-graines.json',
           'donnees/depenses.json', 'donnees/gouts.md', 'donnees/voix/*', 'donnees/videos/*', 'donnees/statistiques/*', 'donnees/comptes/*',
           'donnees/comptes.json', 'donnees/credits.json', 'donnees/licence.json', 'donnees/maj/*', 'exemples/video-test/*', 'donnees/musiques/*',
           'donnees/telephone.json', 'donnees/cle-*.txt', 'donnees/*.log', 'systeme/*', 'moteur/public/musiques/*', 'donnees/demarrage.json',
           'moteur/src/courante/style/*.tsx', 'moteur/essai/*', 'moteur/public/essai/*', 'donnees/moteur.json', 'donnees/moteur.verrou', 'donnees/moteur.tmp',
           'donnees/modules-actifs.json', 'emballer.sh', '*.tmp', '.gitignore', '*/__pycache__/*', '__pycache__/*', 'app/licence-config.json',
           'installe-ailleurs.txt', 'recettes.clap', 'donnees/moteur-file/*', 'donnees/voix-file/*', 'donnees/voix-libre*', 'donnees/durees.json', 'donnees/temps-etapes.jsonl', '*.verrou', 'Installer Clap.*', 'Lancer Clap.*', 'Lis-moi.txt', '*.pyc', 'lanceurs/autonome/*', 'voix-gratuites/*/*-prete.wav', 'voix-gratuites/*/*-tmp.wav', 'voix-gratuites/*/*-cosy.pt', 'voix-gratuites/*/reference-h*.wav']
NOUVEAUTES = ['modules/*', 'moteur/src/modules/*', 'moteur/public/modules/*']   # vendues à l'unité, jamais dans les paquets
AUTO = ['app/auto.mjs', 'outils/pilote.py', 'outils/horaires.py', 'recettes/automatique.md', 'recettes/langues.md']   # la partie automatique (Clap Pilote)
# les consignes de Claude : chiffrées dans les paquets vendus (jamais en clair), en clair dans la copie du vendeur
CONSIGNES = lambda r: r == 'CLAUDE.md' or (r.startswith('recettes/') and r.endswith('.md')) or r.startswith('.claude/commands/')
ESBUILD = pathlib.Path('moteur/node_modules/.bin/esbuild')
OS_FICHIERS = {'windows': ['Installer Clap.bat', 'Lancer Clap.bat', 'Lis-moi.txt'], 'mac': ['Installer Clap.command', 'Lancer Clap.command', 'Lis-moi.txt']}
INSTALLEUR = {'windows': 'Installer Clap.bat', 'mac': 'Installer Clap.command'}
REPERE = b'\r\n::CLAP-ARCHIVE::\r\n'   # Windows : la ligne qui sépare les lignes de commande de l'archive
# la date de tous les fichiers du paquet : le moment où il est fait (avant le 3 décembre 2026, une date fixe : la copie de Windows
# sautait alors un fichier de même taille, comme VERSION « 2.37 » → « 2.72 », et l'ancien Clap restait en place). Un paquet est
# ainsi toujours plus récent que ce qu'il remplace.
import time as _t
DATE = _t.gmtime()[:5] + (_t.gmtime()[5] // 2 * 2,)

# les conditions de vente que Clap fait accepter (app/conditions.html) : un passage « À compléter » est signalé (le vendeur a
# choisi, le 5 décembre 2026, de vendre sans attendre et de compléter ensuite)
if os.environ.get('PERSO') != '1' and 'À compléter' in pathlib.Path('app/conditions.html').read_text(encoding='utf-8'):
    print('Attention : app/conditions.html contient encore « À compléter » (le médiateur…). Les paquets sont faits ; complète-les dès que possible, puis refais-les.')

def compresser_js(code, nom):
    """Le code du serveur et de la page, compressé : sans commentaires ni noms parlants (plus difficile à recopier).
    Dans la page, les noms du premier niveau restent (les boutons les appellent)."""
    if not ESBUILD.exists(): raise SystemExit('Compression impossible : moteur/node_modules/.bin/esbuild manque (lance « npm install » dans moteur/). Rien n’est vendu en clair.')
    r = subprocess.run([str(ESBUILD), '--minify', '--loader=js', *(['--format=esm'] if nom.endswith('.mjs') else []), '--legal-comments=none', '--log-level=error'],
                       input=code.encode(), capture_output=True)
    if r.returncode != 0: raise SystemExit(f'Compression impossible de {nom} : {r.stderr.decode()[:300]}')
    return r.stdout.decode()

def lire(p):
    """un fichier du kit tel qu'il part dans un paquet. 3.29 : un .bat a toujours des fins de ligne CRLF, quel que soit le
    réglage de git sur l'ordinateur qui fait les paquets (en LF, cmd.exe lit les lignes de travers : « goto » ne trouve plus
    ses étiquettes, et « Lancer Clap » ne lance rien). Avant, seul « Installer Clap.bat » était remis en CRLF."""
    b = pathlib.Path(p).read_bytes()
    return b.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n') if str(p).lower().endswith(('.bat', '.cmd')) else b

def controler_avant(perso):
    """3.29 : ce qui ferait un paquet inutilisable chez les clients arrête tout AVANT le premier paquet, avec la raison"""
    if not re.fullmatch(r'\d+(\.\d+)+', v):
        raise SystemExit(f'ARRÊT : le fichier VERSION contient « {v[:40]} », qui n’est pas un numéro de version (ex. 3.29). Aucun paquet n’a été fait.')
    # Windows PowerShell 5.1 lit un .ps1 sans marque d'encodage (BOM) dans l'encodage de l'ordinateur : les accents et les
    # apostrophes typographiques cassent le script (« Installer Clap » et « Lancer Clap » ne marchent plus)
    for p in sorted(pathlib.Path('.').rglob('*.ps1')):
        r = p.as_posix()
        if r.startswith(('dist/', 'systeme/', 'donnees/', 'vendeur/', 'moteur/node_modules')): continue
        b = p.read_bytes()
        if any(x > 127 for x in b) and not b.startswith(b'\xef\xbb\xbf'):
            raise SystemExit(f'ARRÊT : {r} contient des accents mais n’a plus sa marque d’encodage (BOM UTF-8) : Windows le lirait de travers. Enregistre-le en « UTF-8 avec BOM », puis relance. Aucun paquet n’a été fait.')
    if perso: return
    # la note de version que les clients lisent sous « Mettre à jour » : la dernière de vendeur/notes.txt, qui doit être celle
    # de CETTE version (sinon ils liraient la note d'une autre version, ou une version publiée sans sa note)
    N = pathlib.Path('vendeur/notes.txt')
    if N.exists():
        derniere = N.read_text(encoding='utf-8').strip().split('\n\n')[-1]
        if not re.match(re.escape(v) + r' [—–-] \S', derniere):
            raise SystemExit(f'ARRÊT : la dernière note de vendeur/notes.txt commence par « {derniere[:24]} » : elle doit commencer par « {v} — » (la version du fichier VERSION). Ajoute la note de la {v} à la fin de vendeur/notes.txt, ou corrige VERSION. Aucun paquet n’a été fait.')

def contenu(p, compresser):
    r = p.as_posix()
    if not compresser: return lire(p)
    if (r.startswith('app/') and r.endswith('.mjs')) or (r.startswith('modules/') and r.endswith(('.mjs', '.js'))): return compresser_js(p.read_text(encoding='utf-8'), r).encode()
    if r == 'app/page.html':
        t = p.read_text(encoding='utf-8')
        return re.sub(r'<script>([\s\S]*?)</script>', lambda m: '<script>' + compresser_js(m.group(1), r) + '</script>', t).encode()
    return lire(p)

def ecrire(f, nom, donnees, executable=False, cache=False):
    """une entrée du zip, avec ses droits (les .command et .sh doivent rester exécutables sur Mac)"""
    zi = zipfile.ZipInfo(nom, date_time=DATE); zi.compress_type = zipfile.ZIP_DEFLATED; zi.create_system = 3
    zi.external_attr = ((0o100755 if executable else 0o100644) << 16) | (0x02 if cache else 0)
    f.writestr(zi, donnees)

def fichiers_kit(avec_auto, vendu):
    L = []
    for p in sorted(pathlib.Path('.').rglob('*')):
        r = p.as_posix()
        if p.is_dir() or any(fnmatch.fnmatch(r, e) for e in EXCLURE) or r.startswith('moteur/node_modules') or r.startswith('vendeur/') or '__pycache__' in p.parts: continue
        if r.startswith('donnees/') and r not in DONNEES_LIVREES: continue   # ses essais, ses vidéos à écouter, ses images : jamais dans un paquet
        if not avec_auto and r in AUTO: continue
        if vendu and (any(fnmatch.fnmatch(r, e) for e in NOUVEAUTES) or CONSIGNES(r)): continue
        L.append(p)
    return L

def coffre(avec_auto, offres):
    """les consignes de Claude, scellées pour ces offres (app/coffre.mjs)"""
    textes = {}
    for p in sorted([pathlib.Path('CLAUDE.md')] + list(pathlib.Path('recettes').rglob('*.md'))):
        if not avec_auto and p.as_posix() in AUTO: continue
        textes[p.as_posix()] = p.read_text(encoding='utf-8')
    sortie = pathlib.Path('dist/.coffre.tmp')
    r = subprocess.run(['node', 'app/coffre.mjs', 'sceller', str(sortie), json.dumps(offres)], input=json.dumps(textes).encode(), capture_output=True)
    if r.returncode: raise SystemExit('Chiffrement des recettes impossible : ' + r.stderr.decode()[:300])
    b = sortie.read_bytes(); sortie.unlink(); return b, textes

def verifier_rien_en_clair(z, textes):
    """aucune phrase des consignes ne doit se trouver dans le paquet, même dans le code compressé"""
    phrases = []
    for t in textes.values():
        lignes = [l.strip() for l in t.split('\n') if len(l.strip()) > 70]
        # 3.33 : les phrases témoins sont des consignes, jamais une ligne de code (« <AvantApres titre=… ») ni une commande
        # (« python3 outils/… ») : celles-là sont aussi dans exemples/ et dans l'aide des outils, livrés en clair exprès, et la
        # fabrication s'arrêtait pour rien
        lignes = [l for l in lignes if not re.search(r'<[A-Z]\w+[ >/]|\w=[{"\']|python3 outils/', l[:60])]
        random.Random(1).shuffle(lignes); phrases += [l[5:55] for l in lignes[:6]]
    with zipfile.ZipFile(z) as f:
        entrees = {n: f.read(n) for n in f.namelist()}
    # « Installer Clap » enferme tout Clap : sa partie binaire est ouverte et chaque fichier lu aussi
    for n in [n for n in entrees if n.rsplit('/', 1)[-1] in INSTALLEUR.values() and len(entrees[n]) > 65536]:   # (pas la copie de « Lancer Clap » des mises à jour)
        for m, b in lire_archive(n, sortir_archive(n, entrees[n])).items(): entrees[f'{n} › {m}'] = b
    for n, b in entrees.items():
        d = b.decode('utf-8', errors='ignore')
        for ph in phrases:
            if ph in d: raise SystemExit(f'ARRÊT : une phrase des consignes est en clair dans {z.name} ({n}) : « {ph} »')
    return len(phrases)

def archive_clap(systeme, fichiers, compresser, extras):
    """tout Clap (le dossier « .clap »), en une archive : zip pour Windows (PowerShell sait l'ouvrir), tar.gz pour Mac et Linux
    (tar garde les droits d'exécution)"""
    entrees = [(p.as_posix(), contenu(p, compresser)) for p in fichiers] + list(extras.items())
    entrees.append(('.fichiers', '\n'.join([r for r, _ in entrees] + ['.fichiers']).encode()))
    buf = io.BytesIO()
    if systeme == 'windows':
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as f:
            for r, b in entrees: ecrire(f, f'.clap/{r}', b)
    else:
        with tarfile.open(fileobj=buf, mode='w:gz', compresslevel=9, format=tarfile.PAX_FORMAT) as f:
            d = tarfile.TarInfo('.clap'); d.type = tarfile.DIRTYPE; d.mode = 0o755; d.mtime = 1796040000; f.addfile(d)
            for r, b in entrees:
                ti = tarfile.TarInfo(f'.clap/{r}'); ti.size = len(b); ti.mtime = 1796040000
                ti.mode = 0o755 if r.endswith(('.sh', '.command')) else 0o644; f.addfile(ti, io.BytesIO(b))
    return buf.getvalue()

def installeur_autonome(systeme, archive):
    """« Installer Clap » : les lignes de lanceurs/autonome/, puis l'archive ajoutée telle quelle (en binaire)"""
    tete = (pathlib.Path('lanceurs/autonome') / INSTALLEUR[systeme]).read_bytes()
    if systeme == 'windows':
        tete = tete.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')   # cmd.exe : fins de ligne CRLF partout
        if not tete.endswith(REPERE[2:]) or tete.count(REPERE[2:-2]) != 1 or not (b'\r\n' + tete).endswith(REPERE):
            raise SystemExit('ARRÊT : « Installer Clap.bat » doit finir par la seule ligne « ::CLAP-ARCHIVE:: ».')
        lignes = tete.decode('utf-8').split('\r\n')
        k = lignes.index('::CLAP-ARCHIVE::')
        # cmd.exe ne doit jamais lire la partie binaire : la ligne juste avant le repère est « exit /b », la ligne qui lance
        # PowerShell finit aussi par exit /b, et aucun « goto » (qui ferait chercher une étiquette dans tout le fichier)
        if lignes[k - 1].strip().lower() != 'exit /b' or any(re.match(r'\s*(goto|call\s+:)', l, re.I) for l in lignes[:k]):
            raise SystemExit('ARRÊT : « Installer Clap.bat » doit finir par « exit /b » juste avant le repère, sans goto.')
        if len(tete) > 200000: raise SystemExit('ARRÊT : les lignes de « Installer Clap.bat » dépassent ce que PowerShell relit.')
        return tete + archive
    tete = tete.replace(b'\r\n', b'\n')
    if tete.count(b'OCTET=0000000000') != 1 or not tete.rstrip().endswith(b'exit $c'): raise SystemExit('ARRÊT : « Installer Clap.command » mal formé.')
    tete = tete.replace(b'OCTET=0000000000', b'OCTET=%010d' % (len(tete) + 1))
    return tete + archive

def sortir_archive(nom, donnees):
    """l'archive enfermée dans « Installer Clap », lue EXACTEMENT comme le feront PowerShell (repère) et tail (octet)"""
    if nom.endswith('.bat'):
        t = donnees[:262144].decode('latin-1'); k = t.find(REPERE.decode('latin-1'))
        if k < 0: raise SystemExit(f'ARRÊT : repère introuvable dans {nom}.')
        return donnees[k + len(REPERE):]
    m = re.search(rb'\nOCTET=(\d{10})\n', donnees[:65536])
    if not m: raise SystemExit(f'ARRÊT : OCTET introuvable dans {nom}.')
    return donnees[int(m.group(1)) - 1:]

def lire_archive(nom, archive):
    """les fichiers de l'archive : {chemin : contenu}"""
    if nom.endswith('.bat'):
        with zipfile.ZipFile(io.BytesIO(archive)) as f: return {n: f.read(n) for n in f.namelist() if not n.endswith('/')}
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as f: return {m.name: f.extractfile(m).read() for m in f.getmembers() if m.isfile()}

def paquet_os(nom_zip, systeme, fichiers, compresser, extras):
    """le paquet à décompresser : exactement 3 éléments (« Installer Clap », qui contient tout Clap, « Lancer Clap », « Lis-moi.txt »)"""
    z = pathlib.Path('dist') / nom_zip
    archive = archive_clap(systeme, fichiers, compresser, extras)
    inst = installeur_autonome(systeme, archive)
    if sortir_archive(INSTALLEUR[systeme], inst) != archive: raise SystemExit(f'ARRÊT : l’archive sortie de « {INSTALLEUR[systeme]} » n’est pas l’originale.')
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for n in OS_FICHIERS[systeme]:
            b = inst if n == INSTALLEUR[systeme] else lire(pathlib.Path('lanceurs') / systeme / n)
            ecrire(f, f'Clap/{n}', b, executable=n.endswith('.command'))
    # le contrôle : le zip décompressé (vraiment) montre exactement ces 3 éléments, et l'installeur rend l'archive d'origine
    with tempfile.TemporaryDirectory() as d:
        with zipfile.ZipFile(z) as f: f.extractall(d)
        haut = sorted(os.listdir(d)); dedans = sorted(os.listdir(os.path.join(d, 'Clap'))) if haut == ['Clap'] else None
        if dedans != sorted(OS_FICHIERS[systeme]): raise SystemExit(f'ARRÊT : {z.name} décompressé montre {haut} / {dedans}, pas les 3 éléments.')
        lu = pathlib.Path(d, 'Clap', INSTALLEUR[systeme]).read_bytes()
        if sortir_archive(INSTALLEUR[systeme], lu) != archive: raise SystemExit(f'ARRÊT : l’archive de {z.name} est abîmée.')
        if '.clap/installer.ps1' not in lire_archive(INSTALLEUR[systeme], archive) and '.clap/installer.sh' not in lire_archive(INSTALLEUR[systeme], archive):
            raise SystemExit(f'ARRÊT : l’installation manque dans l’archive de {z.name}.')
    print(f'Paquet prêt : {z} ({z.stat().st_size / 1e6:.1f} Mo) : 3 éléments ; « {INSTALLEUR[systeme]} » : {len(inst) / 1e6:.1f} Mo')
    return z

def paquet_maj(nom_zip, fichiers, extras):
    """la mise à jour : tout à plat (clap/VERSION, clap/app/…), comme les paquets d'avant 2.32, que Clap 2.31 sait installer.
    Les lanceurs des deux systèmes sont aussi à plat : Clap 2.31 les pose à la racine, et le nouveau « Lancer Clap » range
    tout dans « .clap » à la prochaine ouverture. « Installer Clap » y est une copie de « Lancer Clap » : l'ancien « Installer
    Clap » de la 2.31 lançait l'installation à plat, il passe ainsi par le rangement (le petit fichier est retiré ensuite).
    Les nouvelles versions ignorent ces fichiers et reprennent les lanceurs depuis .clap/lanceurs."""
    z = pathlib.Path('dist') / nom_zip; liste = []
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for s, ext in (('windows', 'bat'), ('mac', 'command')):
            lancer = lire(pathlib.Path('lanceurs') / s / f'Lancer Clap.{ext}')
            for n in (f'Lancer Clap.{ext}', f'Installer Clap.{ext}'): ecrire(f, f'clap/{n}', lancer, executable=ext == 'command')
        for p in fichiers:
            r = p.as_posix(); ecrire(f, f'clap/{r}', contenu(p, True), executable=r.endswith(('.sh', '.command'))); liste.append(r)
        for r, b in extras.items(): ecrire(f, f'clap/{r}', b); liste.append(r)
        liste.append('.fichiers'); ecrire(f, 'clap/.fichiers', '\n'.join(liste))
    print(f'Mise à jour prête : {z} ({z.stat().st_size // 1024} Ko)')
    return z

perso, controle = os.environ.get('PERSO', '') == '1', os.environ.get('CONTROLE', '') == '1'
controler_avant(perso)
if controle and perso: print(f'Contrôles passés pour la copie personnelle {v} : aucun paquet n’a été fait (--controler).'); raise SystemExit
pathlib.Path('dist').mkdir(exist_ok=True)
if os.environ.get('PERSO') == '1':
    # le lien fixe du téléphone pour la copie du vendeur : sa clé de propriétaire (app/proprio.json, seulement ici)
    extras_perso = {}
    try:
        sys.path.insert(0, 'vendeur'); import secret as S
        M = S.maitre()[0]
        V = json.loads(pathlib.Path('vendeur/vente.json').read_text(encoding='utf-8'))
        if M and V.get('service') and 'A_REMPLIR' not in V['service']:
            extras_perso['app/proprio.json'] = json.dumps({'api': V['service'], 'proprio': S.secret('proprio', M)}).encode()
    except Exception as e: print('Lien fixe du téléphone non ajouté :', e)
    if not extras_perso: print('Attention : sans secret maître, ta copie n’a pas le lien fixe du téléphone (l’adresse change à chaque démarrage).')
    # l'installation garde les fichiers déjà là : installée par-dessus un paquet vendu, la copie gardait son licence-config.json
    # et redemandait l'activation (« c'est encore avec une clé d'activation »). « null » l'écrase : aucune licence n'est demandée.
    extras_perso['app/licence-config.json'] = b'null'
    for s in ('windows', 'mac'): paquet_os(f'clap-{v}-{s}.zip', s, fichiers_kit(True, False), False, extras_perso)
    print('Copie personnelle : recettes en clair, sans licence. Jamais à vendre.')
    raise SystemExit
V = pathlib.Path('vendeur/vente.json')
vente = json.loads(V.read_text(encoding='utf-8')) if V.exists() else None
if not vente or 'A_REMPLIR' in json.dumps(vente):
    print('⚠️  vendeur/vente.json n’est pas rempli : les paquets sont faits SANS licence (à ne pas vendre). Voir vendeur/LISEZMOI.md.')
    vente = None
empreinte = lambda b: subprocess.run(['node', 'app/coffre.mjs', 'empreinte', b], capture_output=True, text=True, check=True).stdout.strip()
base = None
if vente:
    # le secret de chaque offre (vendeur/secret.py) chiffre ses recettes ; licence-config.json n'en garde que l'EMPREINTE :
    # le service des licences ne donne le secret qu'à une licence active
    sys.path.insert(0, 'vendeur'); import secret as S
    M, ou_secret = S.maitre()
    if not M: raise SystemExit('Secret maître introuvable : python3 vendeur/secret.py --creer (voir vendeur/LISEZMOI.md).')
    SECRET = {o: S.secret('offre:' + o, M) for o in ('createur', 'pilote')}
    base = {k: vente[k] for k in ('service', 'boutique', 'url_achat', 'variantes', 'maj') if vente.get(k)}
    base['offres'] = {o: empreinte(s) for o, s in SECRET.items()}
    # 3.29 : un secret maître ancien sur cet ordinateur (variable ou fichier oubliés) donnait des paquets parfaits en apparence,
    # dont les recettes ne s'ouvraient chez AUCUN client après la mise à jour : comparé ici aux offres du service en ligne
    S.controler_offres(base['offres'], ou_secret)
if controle:
    print(f'Contrôles passés pour la {v}' + (' (secret des recettes : celui du service en ligne)' if vente else ' (sans vente.json rempli : paquets SANS licence)') + ' : aucun paquet n’a été fait (--controler).')
    raise SystemExit
adresse = lambda nom: (vente.get('adresse_fichiers', '').rstrip('/') + '/' + nom) if vente else nom
# les paquets de mise à jour et de nouveauté passent par le service (/paquet/<nom>), joignable sans chiffrement : certains
# ordinateurs refusent le certificat du rangement public (Python de Clap avant 2.86) ; l'empreinte (sha256) de maj.json, lue par
# une connexion chiffrée, contrôle chaque paquet avant son installation
adresse_paquet = lambda nom: ('http://' + re.sub(r'^https?://', '', vente['service']).rstrip('/') + '/paquet/' + nom) if vente and vente.get('service') and 'A_REMPLIR' not in vente['service'] else adresse(nom)
liste = {'version': v, 'notes': pathlib.Path('vendeur/notes.txt').read_text(encoding='utf-8').strip().split('\n\n')[-1] if pathlib.Path('vendeur/notes.txt').exists() else '', 'paquets': {}, 'telechargements': {}}
for nom, auto in (('createur', False), ('pilote', True)):
    offres = ([SECRET['createur'], SECRET['pilote']] if nom == 'createur' else [SECRET['pilote']]) if vente else ['']
    scelle, textes = coffre(auto, offres)
    extras = {'recettes.clap': scelle}
    if base: extras['app/licence-config.json'] = json.dumps({**base, 'paquet': nom}, ensure_ascii=False, indent=1).encode()
    F = fichiers_kit(auto, True)
    liste['telechargements'][nom] = {}
    for s in ('windows', 'mac'):
        z = paquet_os(f'clap-{nom}-{v}-{s}.zip', s, F, True, extras)
        print(f'   vérifié : aucune des {verifier_rien_en_clair(z, textes)} phrases témoins des consignes n’est en clair')
        liste['telechargements'][nom][s] = {'url': adresse(z.name), 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}
    z = paquet_maj(f'clap-{nom}-{v}-maj.zip', F, extras); verifier_rien_en_clair(z, textes)
    liste['paquets'][nom] = {'url': adresse_paquet(z.name), 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}
# les nouveautés : un paquet par nouveauté (consignes chiffrées), et leur fiche dans la liste (catalogue : vendeur/nouveautes.json)
cat = json.loads(pathlib.Path('vendeur/nouveautes.json').read_text(encoding='utf-8')) if pathlib.Path('vendeur/nouveautes.json').exists() else []
liste['nouveautes'] = []
for n in cat:
    nid = n.get('id', '')
    if not pathlib.Path(f'modules/{nid}/module.json').exists(): print(f'⚠️  nouveauté « {nid} » : dossier modules/{nid} introuvable, laissée de côté'); continue
    z = pathlib.Path('dist') / f'nouveaute-{nid}-{v}.zip'; textes = {}
    b = S.secret('nouveaute:' + nid, M) if vente else ''   # le secret de la nouveauté chiffre ses consignes
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for d in (f'modules/{nid}', f'moteur/src/modules/{nid}', f'moteur/public/modules/{nid}'):
            for p in sorted(pathlib.Path(d).rglob('*')) if pathlib.Path(d).exists() else []:
                if not p.is_file() or '__pycache__' in p.parts: continue
                if p.name == 'consignes.md':
                    textes[p.as_posix()] = p.read_text(encoding='utf-8')
                    r = subprocess.run(['node', 'app/coffre.mjs', 'sceller', 'dist/.coffre.tmp', json.dumps([b])], input=json.dumps({p.as_posix(): textes[p.as_posix()]}).encode(), capture_output=True)
                    if r.returncode: raise SystemExit('Chiffrement des consignes de la nouveauté impossible : ' + r.stderr.decode()[:300])
                    ecrire(f, f'clap/{p.parent.as_posix()}/consignes.clap', pathlib.Path('dist/.coffre.tmp').read_bytes()); pathlib.Path('dist/.coffre.tmp').unlink()
                    continue
                ecrire(f, f'clap/{p.as_posix()}', contenu(p, True))
    verifier_rien_en_clair(z, textes)
    fiche = {k: n[k] for k in ('id', 'nom', 'description', 'prix', 'image', 'variante') if k in n and 'A_REMPLIR' not in str(n[k])}
    liste['nouveautes'].append({**fiche, 'paquet': {'url': adresse_paquet(z.name), 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}})
    print(f'Nouveauté prête : {z}')
pathlib.Path('dist/maj.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')
print('Liste des versions prête : dist/maj.json (à mettre en ligne à l’adresse « maj », avec les paquets dans « adresse_fichiers »)')
PY
