#!/usr/bin/env python3
"""Le secret maître des ventes (outil du vendeur, jamais dans les paquets) : il tire le secret de chaque offre et de chaque
nouveauté, qui chiffre ses recettes dans les paquets et que le service des licences donne aux licences actives
(vendeur/licences/service.js fait le même calcul). Il n'est JAMAIS écrit dans le dépôt ni affiché.

Où il est rangé, dans l'ordre : la variable CLAP_SECRET_MAITRE, le fichier vendeur/licences/secret-maitre.txt (hors dépôt),
puis le rangement du service des licences chez Cloudflare (clé « secret_maitre »), lu avec l'API de Cloudflare
(vendeur/vente.json : cloudflare_compte, kv_licences ; la clé d'API est ajoutée par la connexion, jamais écrite ici).

  python3 vendeur/secret.py --creer     -> le crée s'il n'existe nulle part, et le range chez Cloudflare (sans l'afficher)
  python3 vendeur/secret.py --verifier  -> dit s'il est trouvé, où, et si c'est bien celui du service en ligne (sans l'afficher)
"""
import hashlib, hmac, json, os, pathlib, secrets, sys, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
FICHIER = ICI / 'licences' / 'secret-maitre.txt'
VENTE = ICI / 'vente.json'
# 3.29 : l'empreinte du secret de chaque offre que le service des licences en ligne donne aux clients (ce ne sont PAS des
# secrets : elles sont dans app/licence-config.json de chaque paquet vendu ; relevées dans les paquets 3.28 publiés). Un paquet
# scellé avec un autre secret ne s'ouvrirait chez aucun client : emballer.sh s'arrête avant de le fabriquer (controler_offres).
# À changer seulement si le secret maître du service est changé exprès (tous les clients devront alors revérifier leur licence).
OFFRES_EN_LIGNE = {'createur': 'fa6c610096fc0c4b70764b5b0686ceeb5697c1e92c9c401f7faaf2856313df1e',
                   'pilote': '9010ee4b5d54e68227c3ef2e8b0b362cc3f960ac2512d4375f8601ef40d5bc20'}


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


def empreinte_offre(s):
    """l'empreinte du secret d'une offre, comme app/coffre.mjs (empreinteOffre) : c'est elle qui part dans licence-config.json"""
    return hashlib.sha256(('clap-offre|' + s).encode()).hexdigest()


def offres_du_secret(m=None):
    """les empreintes des deux offres tirées du secret maître trouvé sur cet ordinateur"""
    return {o: empreinte_offre(secret('offre:' + o, m)) for o in OFFRES_EN_LIGNE}


def controler_offres(offres, ou=None):
    """arrête tout si les empreintes des offres (celles qui partiraient dans les paquets) ne sont pas celles du service en
    ligne. N'affiche jamais un secret ni une empreinte calculée."""
    if dict(offres) == OFFRES_EN_LIGNE: return True
    d = {'variable': 'la variable CLAP_SECRET_MAITRE', 'fichier': 'le fichier vendeur/licences/secret-maitre.txt', 'cloudflare': 'le rangement Cloudflare'}.get(ou, 'cet ordinateur')
    raise SystemExit('ARRÊT : le secret maître trouvé ici (' + d + ') n’est pas celui que le service des licences en ligne donne aux clients : '
                     'les recettes de ces paquets ne s’ouvriraient chez aucun client après la mise à jour. Aucun paquet n’a été fait. '
                     'Si la variable CLAP_SECRET_MAITRE ou le fichier vendeur/licences/secret-maitre.txt sont anciens, retire-les puis relance '
                     '(le secret est alors relu chez Cloudflare). Si le secret du service a été changé exprès, mets à jour OFFRES_EN_LIGNE dans vendeur/secret.py.')


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--creer' in a: m, ou = maitre(creer=True); print('Secret maître prêt (rangé :', ou + ').')
    elif '--verifier' in a:
        m, ou = maitre(); print('Secret maître trouvé (' + ou + ').' if m else 'Secret maître introuvable.')
        if m:
            bon = offres_du_secret(m) == OFFRES_EN_LIGNE
            print('C’est bien celui du service en ligne.' if bon else 'ATTENTION : ce n’est PAS celui du service en ligne (les paquets ne s’ouvriraient chez aucun client).')
            sys.exit(0 if bon else 2)
        sys.exit(1)
    else: print(__doc__)
