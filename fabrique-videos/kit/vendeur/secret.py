#!/usr/bin/env python3
"""Le secret maître des ventes (outil du vendeur, jamais dans les paquets) : il tire le secret de chaque offre et de chaque
nouveauté, qui chiffre ses recettes dans les paquets et que le service des licences donne aux licences actives
(vendeur/licences/service.js fait le même calcul). Il n'est JAMAIS écrit dans le dépôt ni affiché.

Où il est rangé, dans l'ordre : la variable CLAP_SECRET_MAITRE, le fichier vendeur/licences/secret-maitre.txt (hors dépôt),
puis le rangement du service des licences chez Cloudflare (clé « secret_maitre »), lu avec l'API de Cloudflare
(vendeur/vente.json : cloudflare_compte, kv_licences ; la clé d'API est ajoutée par la connexion, jamais écrite ici).

  python3 vendeur/secret.py --creer     -> le crée s'il n'existe nulle part, et le range chez Cloudflare (sans l'afficher)
  python3 vendeur/secret.py --verifier  -> dit s'il est trouvé, et où (sans l'afficher)
"""
import hashlib, hmac, json, os, pathlib, secrets, sys, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
FICHIER = ICI / 'licences' / 'secret-maitre.txt'
VENTE = ICI / 'vente.json'


def _cloudflare(methode='GET', corps=None):
    v = json.loads(VENTE.read_text(encoding='utf-8')) if VENTE.exists() else {}
    a, ns = v.get('cloudflare_compte', ''), v.get('kv_licences', '')
    if not a or not ns or 'A_REMPLIR' in a + ns: return None
    req = urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{a}/storage/kv/namespaces/{ns}/values/secret_maitre',
                                 method=methode, data=corps.encode() if corps else None, headers={'Content-Type': 'text/plain'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r: return r.read().decode().strip() if methode == 'GET' else 'ok'
    except Exception: return None


def maitre(creer=False):
    """le secret maître, et d'où il vient ; (None, None) s'il n'existe nulle part"""
    if os.environ.get('CLAP_SECRET_MAITRE', '').strip(): return os.environ['CLAP_SECRET_MAITRE'].strip(), 'variable'
    if FICHIER.exists() and len(FICHIER.read_text().strip()) >= 32: return FICHIER.read_text().strip(), 'fichier'
    m = _cloudflare()
    if m and len(m) >= 32: return m, 'cloudflare'
    if not creer: return None, None
    m = secrets.token_hex(32)
    if _cloudflare('PUT', m) != 'ok': raise SystemExit('Je n’ai pas pu ranger le secret chez Cloudflare : vérifie cloudflare_compte et kv_licences dans vendeur/vente.json, et la connexion à Cloudflare.')
    return m, 'cloudflare'


def secret(nom, m=None):
    """le secret d'une offre (« offre:createur », « offre:pilote ») ou d'une nouveauté (« nouveaute:3d »)"""
    m = m or maitre()[0]
    if not m: raise SystemExit('Secret maître introuvable : python3 vendeur/secret.py --creer (voir vendeur/LISEZMOI.md).')
    return hmac.new(m.encode(), ('clap|' + nom).encode(), hashlib.sha256).hexdigest()


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--creer' in a: m, ou = maitre(creer=True); print('Secret maître prêt (rangé :', ou + ').')
    elif '--verifier' in a: m, ou = maitre(); print('Secret maître trouvé (' + ou + ').' if m else 'Secret maître introuvable.'); sys.exit(0 if m else 1)
    else: print(__doc__)
