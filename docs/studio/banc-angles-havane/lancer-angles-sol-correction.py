"""Havane : 3 angles corrigés par GPT-6.2 Sol, réflexion maximale (même conversation : consigne, première réponse, correction du propriétaire) en ARRIÈRE-PLAN (background) : la demande part une seule fois, puis on vient
chercher le résultat toutes les 30 s. Aucune connexion longue, donc le relais réseau ne coupe plus.
Contrepartie : « store » doit être vrai, OpenAI garde la demande et la réponse 30 jours.
Usage : python3 docs/studio/banc-angles-poppy/lancer-strategie-astra-fond.py [--voir]"""
import json, os, sys, time, urllib.request, urllib.error
ICI = os.path.dirname(os.path.abspath(__file__))
PRIX = {"input": 2.0, "cached": 0.2, "output": 10.0}  # tarif non officiel (text-models.ts), à confirmer
USD_EUR = 0.86
H = {"Content-Type": "application/json", "Authorization": "Bearer sk-proxy"}
corps = {"model": "gpt-6.2-sol", "input": [{"role": "user", "content": open(os.path.join(ICI, "H2-consigne-angles.txt"), encoding="utf-8").read()}, {"role": "assistant", "content": open(os.path.join(ICI, "H2-angles-sol", "resultat.md"), encoding="utf-8").read()}, {"role": "user", "content": open(os.path.join(ICI, "H3-correction.txt"), encoding="utf-8").read()}],
         "reasoning": {"effort": "max"}, "max_output_tokens": 32000, "background": True, "store": True}
d = os.path.join(ICI, "H3-angles-sol"); os.makedirs(d, exist_ok=True)
json.dump(corps, open(os.path.join(d, "requete.json"), "w"), ensure_ascii=False, indent=2)
if "--voir" in sys.argv: print("requête écrite, rien envoyé"); sys.exit()
def appel(url, data=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data else None, headers=H, method="POST" if data else "GET")
    return json.loads(urllib.request.urlopen(req, timeout=120).read().decode())
t0 = time.time()
try:
    j = appel("https://api.openai.com/v1/responses", corps)
except urllib.error.HTTPError as e:
    open(os.path.join(d, "erreur.json"), "w").write(e.read().decode()); print("ERREUR À L'ENVOI", e.code); sys.exit(1)
rid = j["id"]; open(os.path.join(d, "identifiant.txt"), "w").write(rid); print("parti :", rid, j.get("status"), flush=True)
while j.get("status") in ("queued", "in_progress"):
    if time.time() - t0 > 2700: print("toujours en cours après 45 min : identifiant gardé, rien relancé"); sys.exit(2)
    time.sleep(30)
    try: j = appel(f"https://api.openai.com/v1/responses/{rid}")
    except Exception as e: print("lecture ratée, nouvel essai de LECTURE dans 30 s :", e, flush=True)
open(os.path.join(d, "reponse-complete.json"), "w").write(json.dumps(j, ensure_ascii=False, indent=2))
u = j.get("usage") or {}; cached = (u.get("input_tokens_details") or {}).get("cached_tokens", 0)
usd = (u.get("input_tokens", 0) - cached) * PRIX["input"] / 1e6 + cached * PRIX["cached"] / 1e6 + u.get("output_tokens", 0) * PRIX["output"] / 1e6
texte = "".join(c.get("text", "") for o in j.get("output", []) if o.get("type") == "message" for c in o.get("content", []) if c.get("type") == "output_text")
if texte: open(os.path.join(d, "resultat.md"), "w").write(texte)
outils = [o.get("type") for o in j.get("output", []) if o.get("type") not in ("message", "reasoning")]
bilan = {"identifiant": rid, "modele_reel": j.get("model"), "statut": j.get("status"), "incomplet": j.get("incomplete_details"), "erreur": j.get("error"),
         "duree_s": round(time.time() - t0), "outils_utilises": outils, "usage": u, "cout_usd": round(usd, 4), "cout_eur": round(usd * USD_EUR, 4)}
json.dump(bilan, open(os.path.join(d, "bilan.json"), "w"), ensure_ascii=False, indent=2); print(json.dumps(bilan, ensure_ascii=False, indent=2))
