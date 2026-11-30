#!/usr/bin/env bash
# Pour le vendeur : fabrique les paquets à vendre, sans données personnelles ni modules.
#   bash emballer.sh          -> pour chaque offre (createur, pilote) :
#                                  dist/clap-<offre>-<version>-windows.zip et dist/clap-<offre>-<version>-mac.zip (à vendre)
#                                  dist/clap-<offre>-<version>-maj.zip (la mise à jour, lue par le bouton « Mettre à jour »)
#                                et dist/maj.json, et un paquet par nouveauté (dist/nouveaute-<id>-<version>.zip).
#                                (si vendeur/vente.json n'est pas rempli : paquets SANS licence, à ne pas vendre)
#   bash emballer.sh --perso  -> dist/clap-<version>-windows.zip et dist/clap-<version>-mac.zip : complets, sans licence,
#                                recettes EN CLAIR (pour ton propre ordinateur, jamais à vendre)
# Le paquet décompressé ne montre que « Installer Clap », « Lancer Clap » et « Lis-moi.txt » (ceux du système choisi) : tout le
# reste est dans le dossier caché « .clap ». Dans les paquets vendus, les consignes de Claude (CLAUDE.md, recettes/, consignes
# des nouveautés) ne sont jamais en clair : elles sont chiffrées dans .clap/recettes.clap (app/coffre.mjs), et le code du serveur
# et de la page est compressé. Les paquets de mise à jour gardent l'ancienne forme (tout à plat), que Clap 2.31 et avant savent
# installer ; les nouvelles versions savent installer les deux formes et rangent tout dans « .clap ».
set -e
cd "$(dirname "$0")"
PERSO=0; [ "$1" = "--perso" ] && PERSO=1
PERSO=$PERSO python3 - <<'PY'
import zipfile, pathlib, fnmatch, json, hashlib, os, subprocess, re, random
v = pathlib.Path('VERSION').read_text().strip()
EXCLURE = ['dist/*', 'vendeur/*', 'moteur/node_modules*', 'moteur/public/courante/*', 'moteur/public/sons/*.wav', 'donnees/etat.json',
           'donnees/depenses.json', 'donnees/gouts.md', 'donnees/voix/*', 'donnees/videos/*', 'donnees/statistiques/*', 'donnees/comptes/*',
           'donnees/comptes.json', 'donnees/credits.json', 'donnees/licence.json', 'donnees/maj/*', 'exemples/video-test/*', 'donnees/musiques/*',
           'donnees/telephone.json', 'donnees/cle-*.txt', 'donnees/*.log', 'systeme/*', 'moteur/public/musiques/*', 'donnees/demarrage.json',
           'moteur/src/courante/style/*.tsx', 'moteur/essai/*', 'moteur/public/essai/*', 'donnees/moteur.json', 'donnees/moteur.verrou', 'donnees/moteur.tmp',
           'donnees/modules-actifs.json', 'emballer.sh', '*.tmp', '.gitignore', '*/__pycache__/*', '__pycache__/*', 'app/licence-config.json',
           'installe-ailleurs.txt', 'recettes.clap', 'Installer Clap.*', 'Lancer Clap.*', 'Lis-moi.txt', '*.pyc']
NOUVEAUTES = ['modules/*', 'moteur/src/modules/*', 'moteur/public/modules/*']   # vendues à l'unité, jamais dans les paquets
AUTO = ['app/auto.mjs', 'outils/pilote.py', 'outils/horaires.py', 'recettes/automatique.md', 'recettes/langues.md']   # la partie automatique (Clap Pilote)
# les consignes de Claude : chiffrées dans les paquets vendus (jamais en clair), en clair dans la copie du vendeur
CONSIGNES = lambda r: r == 'CLAUDE.md' or (r.startswith('recettes/') and r.endswith('.md')) or r.startswith('.claude/commands/')
ESBUILD = pathlib.Path('moteur/node_modules/.bin/esbuild')
OS_FICHIERS = {'windows': ['Installer Clap.bat', 'Lancer Clap.bat', 'Lis-moi.txt'], 'mac': ['Installer Clap.command', 'Lancer Clap.command', 'Lis-moi.txt']}

def compresser_js(code, nom):
    """Le code du serveur et de la page, compressé : sans commentaires ni noms parlants (plus difficile à recopier).
    Dans la page, les noms du premier niveau restent (les boutons les appellent)."""
    if not ESBUILD.exists(): raise SystemExit('Compression impossible : moteur/node_modules/.bin/esbuild manque (lance « npm install » dans moteur/). Rien n’est vendu en clair.')
    r = subprocess.run([str(ESBUILD), '--minify', '--loader=js', *(['--format=esm'] if nom.endswith('.mjs') else []), '--legal-comments=none', '--log-level=error'],
                       input=code.encode(), capture_output=True)
    if r.returncode != 0: raise SystemExit(f'Compression impossible de {nom} : {r.stderr.decode()[:300]}')
    return r.stdout.decode()

def contenu(p, compresser):
    r = p.as_posix()
    if not compresser: return p.read_bytes()
    if (r.startswith('app/') and r.endswith('.mjs')) or (r.startswith('modules/') and r.endswith(('.mjs', '.js'))): return compresser_js(p.read_text(encoding='utf-8'), r).encode()
    if r in ('app/page.html', 'app/telephone.html'):
        t = p.read_text(encoding='utf-8')
        return re.sub(r'<script>([\s\S]*?)</script>', lambda m: '<script>' + compresser_js(m.group(1), r) + '</script>', t).encode()
    return p.read_bytes()

def ecrire(f, nom, donnees, executable=False, cache=False):
    """une entrée du zip, avec ses droits (les .command et .sh doivent rester exécutables sur Mac)"""
    zi = zipfile.ZipInfo(nom, date_time=(2026, 11, 30, 12, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED; zi.create_system = 3
    zi.external_attr = ((0o100755 if executable else 0o100644) << 16) | (0x02 if cache else 0)
    f.writestr(zi, donnees)

def fichiers_kit(avec_auto, vendu):
    L = []
    for p in sorted(pathlib.Path('.').rglob('*')):
        r = p.as_posix()
        if p.is_dir() or any(fnmatch.fnmatch(r, e) for e in EXCLURE) or r.startswith('moteur/node_modules') or r.startswith('vendeur/') or '__pycache__' in p.parts: continue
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
        random.Random(1).shuffle(lignes); phrases += [l[5:55] for l in lignes[:6]]
    with zipfile.ZipFile(z) as f:
        for n in f.namelist():
            d = f.read(n).decode('utf-8', errors='ignore')
            for ph in phrases:
                if ph in d: raise SystemExit(f'ARRÊT : une phrase des consignes est en clair dans {z.name} ({n}) : « {ph} »')
    return len(phrases)

def paquet_os(nom_zip, systeme, fichiers, compresser, extras):
    """le paquet à décompresser : 3 éléments visibles, tout le reste dans le dossier caché « .clap »"""
    z = pathlib.Path('dist') / nom_zip; liste = []
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for n in OS_FICHIERS[systeme]:
            ecrire(f, f'Clap/{n}', (pathlib.Path('lanceurs') / systeme / n).read_bytes(), executable=n.endswith('.command'))
        zi = zipfile.ZipInfo('Clap/.clap/', date_time=(2026, 11, 30, 12, 0, 0)); zi.create_system = 3; zi.external_attr = (0o40755 << 16) | 0x10 | 0x02
        f.writestr(zi, b'')
        for p in fichiers:
            r = p.as_posix(); ecrire(f, f'Clap/.clap/{r}', contenu(p, compresser), executable=r.endswith(('.sh', '.command'))); liste.append(r)
        for r, b in extras.items(): ecrire(f, f'Clap/.clap/{r}', b); liste.append(r)
        liste.append('.fichiers'); ecrire(f, 'Clap/.clap/.fichiers', '\n'.join(liste))
    print(f'Paquet prêt : {z} ({z.stat().st_size // 1024} Ko)')
    return z

def paquet_maj(nom_zip, fichiers, extras):
    """la mise à jour : tout à plat (clap/VERSION, clap/app/…), comme les paquets d'avant 2.32, que Clap 2.31 sait installer.
    Les lanceurs des deux systèmes sont aussi à plat : Clap 2.31 les pose à la racine, et le nouveau « Lancer Clap » range
    tout dans « .clap » à la prochaine ouverture. Les nouvelles versions les reprennent depuis .clap/lanceurs."""
    z = pathlib.Path('dist') / nom_zip; liste = []
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for s in ('windows', 'mac'):
            for n in OS_FICHIERS[s]:
                if n != 'Lis-moi.txt': ecrire(f, f'clap/{n}', (pathlib.Path('lanceurs') / s / n).read_bytes(), executable=n.endswith('.command'))
        for p in fichiers:
            r = p.as_posix(); ecrire(f, f'clap/{r}', contenu(p, True), executable=r.endswith(('.sh', '.command'))); liste.append(r)
        for r, b in extras.items(): ecrire(f, f'clap/{r}', b); liste.append(r)
        liste.append('.fichiers'); ecrire(f, 'clap/.fichiers', '\n'.join(liste))
    print(f'Mise à jour prête : {z} ({z.stat().st_size // 1024} Ko)')
    return z

pathlib.Path('dist').mkdir(exist_ok=True)
if os.environ.get('PERSO') == '1':
    for s in ('windows', 'mac'): paquet_os(f'clap-{v}-{s}.zip', s, fichiers_kit(True, False), False, {})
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
    # licence-config.json ne contient que l'EMPREINTE de chaque offre : son identifiant (qui ouvre les recettes) n'est donné
    # par Polar qu'à une licence activée
    base = {k: vente[k] for k in ('organization_id', 'url_achat', 'url_pilote', 'url_espace', 'maj') if vente.get(k)}
    base['offres'] = {'createur': empreinte(vente['benefit_createur']), 'pilote': empreinte(vente['benefit_pilote'])}
adresse = lambda nom: (vente.get('adresse_fichiers', '').rstrip('/') + '/' + nom) if vente else nom
liste = {'version': v, 'notes': pathlib.Path('vendeur/notes.txt').read_text(encoding='utf-8').strip().split('\n\n')[-1] if pathlib.Path('vendeur/notes.txt').exists() else '', 'paquets': {}, 'telechargements': {}}
for nom, auto in (('createur', False), ('pilote', True)):
    offres = ([vente['benefit_createur'], vente['benefit_pilote']] if nom == 'createur' else [vente['benefit_pilote']]) if vente else ['']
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
    liste['paquets'][nom] = {'url': adresse(z.name), 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}
# les nouveautés : un paquet par nouveauté (consignes chiffrées), et leur fiche dans la liste (catalogue : vendeur/nouveautes.json)
cat = json.loads(pathlib.Path('vendeur/nouveautes.json').read_text(encoding='utf-8')) if pathlib.Path('vendeur/nouveautes.json').exists() else []
liste['nouveautes'] = []
for n in cat:
    nid = n.get('id', '')
    if not pathlib.Path(f'modules/{nid}/module.json').exists(): print(f'⚠️  nouveauté « {nid} » : dossier modules/{nid} introuvable, laissée de côté'); continue
    z = pathlib.Path('dist') / f'nouveaute-{nid}-{v}.zip'; textes = {}
    b = n.get('benefit_id') if n.get('benefit_id') and 'A_REMPLIR' not in str(n.get('benefit_id')) else ''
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
    fiche = {k: n[k] for k in ('id', 'nom', 'description', 'prix', 'image', 'url_achat') if k in n}
    if b: fiche['benefit_empreinte'] = empreinte(b)
    liste['nouveautes'].append({**fiche, 'paquet': {'url': adresse(z.name), 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}})
    print(f'Nouveauté prête : {z}')
pathlib.Path('dist/maj.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')
print('Liste des versions prête : dist/maj.json (à mettre en ligne à l’adresse « maj », avec les paquets dans « adresse_fichiers »)')
PY
