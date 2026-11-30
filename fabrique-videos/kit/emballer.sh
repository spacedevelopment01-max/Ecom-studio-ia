#!/usr/bin/env bash
# Pour le vendeur : fabrique les paquets à vendre, sans données personnelles ni modules.
#   bash emballer.sh            -> dist/clap-createur-<version>.zip, dist/clap-pilote-<version>.zip et dist/maj.json
#                                  (si vendeur/vente.json est rempli : la licence Polar est demandée aux acheteurs)
#   bash emballer.sh --perso    -> dist/clap-<version>.zip, complet et sans licence (pour ton propre ordinateur)
set -e
cd "$(dirname "$0")"
PERSO=0; [ "$1" = "--perso" ] && PERSO=1
PERSO=$PERSO python3 - <<'PY'
import zipfile, pathlib, fnmatch, json, hashlib, os, subprocess, re, io
v = pathlib.Path('VERSION').read_text().strip()
EXCLURE = ['dist/*', 'vendeur/*', 'moteur/node_modules*', 'moteur/public/courante/*', 'moteur/public/sons/*.wav', 'donnees/etat.json',
           'donnees/depenses.json', 'donnees/gouts.md', 'donnees/voix/*', 'donnees/videos/*', 'donnees/statistiques/*', 'donnees/comptes/*',
           'donnees/comptes.json', 'donnees/credits.json', 'donnees/licence.json', 'donnees/maj/*', 'exemples/video-test/*', 'donnees/musiques/*',
           'donnees/telephone.json', 'donnees/cle-*.txt', 'donnees/serveur.log', 'donnees/chef.log', 'systeme/*', 'moteur/public/musiques/*',
           'moteur/src/courante/style/*.tsx', 'moteur/essai/*', 'moteur/public/essai/*', 'donnees/moteur.json', 'donnees/moteur.log', 'donnees/moteur.verrou', 'donnees/moteur.tmp', 'donnees/modules-actifs.json', 'emballer.sh', '*.tmp', '.gitignore', '*/__pycache__/*', 'app/licence-config.json']
NOUVEAUTES = ['modules/*', 'moteur/src/modules/*', 'moteur/public/modules/*']   # vendues à l'unité, jamais dans les paquets
AUTO = ['app/auto.mjs', 'outils/pilote.py', 'outils/horaires.py', 'recettes/automatique.md', 'recettes/langues.md']   # la partie automatique (Clap Pilote)
ESBUILD = pathlib.Path('moteur/node_modules/.bin/esbuild')

def compresser_js(code, nom):
    """Le code du serveur et de la page, compressé : sans commentaires ni noms parlants (plus difficile à recopier).
    Dans la page, les noms du premier niveau restent (les boutons les appellent)."""
    if not ESBUILD.exists(): return code
    r = subprocess.run([str(ESBUILD), '--minify', '--loader=js', *(['--format=esm'] if nom.endswith('.mjs') else []), '--legal-comments=none', '--log-level=error'],
                       input=code.encode(), capture_output=True)
    if r.returncode != 0: raise SystemExit(f'Compression impossible de {nom} : {r.stderr.decode()[:300]}')
    return r.stdout.decode()

def contenu(p):
    r = p.as_posix()
    if r in ('app/serveur.mjs', 'app/auto.mjs', 'app/licence.mjs', 'app/notifier.mjs') or (r.startswith('modules/') and r.endswith(('.mjs', '.js'))): return compresser_js(p.read_text(encoding='utf-8'), r).encode()
    if r in ('app/page.html', 'app/telephone.html'):
        t = p.read_text(encoding='utf-8')
        return re.sub(r'<script>([\s\S]*?)</script>', lambda m: '<script>' + compresser_js(m.group(1), r) + '</script>', t).encode()
    return p.read_bytes()

def paquet(nom_zip, avec_auto, config, compresser):
    z = pathlib.Path('dist') / nom_zip; fichiers = []
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for p in sorted(pathlib.Path('.').rglob('*')):
            r = p.as_posix()
            if p.is_dir() or any(fnmatch.fnmatch(r, e) for e in EXCLURE) or r.startswith('moteur/node_modules') or r.startswith('vendeur/'): continue
            if not avec_auto and r in AUTO: continue
            if compresser and any(fnmatch.fnmatch(r, e) for e in NOUVEAUTES): continue
            f.writestr(f'clap/{r}', contenu(p) if compresser else p.read_bytes()); fichiers.append(r)
        if config is not None:
            f.writestr('clap/app/licence-config.json', json.dumps(config, ensure_ascii=False, indent=1)); fichiers.append('app/licence-config.json')
        fichiers.append('.fichiers'); f.writestr('clap/.fichiers', '\n'.join(fichiers))
    print(f'Paquet prêt : {z} ({z.stat().st_size // 1024} Ko)')
    return z

pathlib.Path('dist').mkdir(exist_ok=True)
if os.environ.get('PERSO') == '1':
    paquet(f'clap-{v}.zip', True, None, False); raise SystemExit
V = pathlib.Path('vendeur/vente.json')
vente = json.loads(V.read_text(encoding='utf-8')) if V.exists() else None
if not vente or 'A_REMPLIR' in json.dumps(vente):
    print('⚠️  vendeur/vente.json n’est pas rempli : les paquets sont faits SANS licence (à ne pas vendre). Voir vendeur/LISEZMOI.md.')
    vente = None
base = {k: vente[k] for k in ('organization_id', 'benefit_createur', 'benefit_pilote', 'url_achat', 'url_pilote', 'url_espace', 'maj') if vente and vente.get(k)} if vente else None
liste = {'version': v, 'notes': pathlib.Path('vendeur/notes.txt').read_text(encoding='utf-8').strip() if pathlib.Path('vendeur/notes.txt').exists() else '', 'paquets': {}}
for nom, auto in (('createur', False), ('pilote', True)):
    z = paquet(f'clap-{nom}-{v}.zip', auto, {**base, 'paquet': nom} if base else None, True)
    liste['paquets'][nom] = {'url': (vente.get('adresse_fichiers', '').rstrip('/') + '/' + z.name) if vente else z.name, 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}
# les nouveautés : un paquet par nouveauté, et leur fiche dans la liste (catalogue : vendeur/nouveautes.json)
cat = json.loads(pathlib.Path('vendeur/nouveautes.json').read_text(encoding='utf-8')) if pathlib.Path('vendeur/nouveautes.json').exists() else []
liste['nouveautes'] = []
for n in cat:
    nid = n.get('id', '')
    if not pathlib.Path(f'modules/{nid}/module.json').exists(): print(f'⚠️  nouveauté « {nid} » : dossier modules/{nid} introuvable, laissée de côté'); continue
    z = pathlib.Path('dist') / f'nouveaute-{nid}-{v}.zip'
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        for base in (f'modules/{nid}', f'moteur/src/modules/{nid}', f'moteur/public/modules/{nid}'):
            for p in sorted(pathlib.Path(base).rglob('*')) if pathlib.Path(base).exists() else []:
                if p.is_file() and '__pycache__' not in p.parts: f.writestr(f'clap/{p.as_posix()}', contenu(p))
    liste['nouveautes'].append({**{k: n[k] for k in ('id', 'nom', 'description', 'prix', 'image', 'benefit_id', 'url_achat') if k in n},
        'paquet': {'url': (vente.get('adresse_fichiers', '').rstrip('/') + '/' + z.name) if vente else z.name, 'sha256': hashlib.sha256(z.read_bytes()).hexdigest()}})
    print(f'Nouveauté prête : {z}')
pathlib.Path('dist/maj.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')
print('Liste des versions prête : dist/maj.json (à mettre en ligne à l’adresse « maj », avec les deux paquets dans « adresse_fichiers »)')
PY
