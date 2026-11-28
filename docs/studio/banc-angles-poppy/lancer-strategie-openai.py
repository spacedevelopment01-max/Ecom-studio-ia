"""Comparaison stratégique, côté OpenAI (GPT-6.2 Sol, à la demande du propriétaire) : même dossier, même demande, AUCUNE recherche web.
Usage : python3 docs/studio/banc-angles-poppy/lancer-strategie-openai.py [--voir]
Le côté Anthropic est lancé par « Les essais complets » avec exactement le même texte (S-consigne-strategie.txt)."""
import json, os, sys, time, urllib.request, urllib.error
ICI = os.path.dirname(os.path.abspath(__file__))
PRIX = {"input": 2.0, "cached": 0.2, "output": 10.0}  # tarif non officiel relevé dans text-models.ts, à confirmer sur la facture; USD_EUR = 0.86
corps = {"model": "gpt-6.2-sol", "input": open(os.path.join(ICI, "S-consigne-strategie.txt"), encoding="utf-8").read(),
         "reasoning": {"effort": "high"}, "max_output_tokens": 16000, "store": False}
d = os.path.join(ICI, "S-openai"); os.makedirs(d, exist_ok=True)
json.dump(corps, open(os.path.join(d, "requete.json"), "w"), ensure_ascii=False, indent=2)
if "--voir" in sys.argv: print("requête écrite, rien envoyé"); sys.exit()
t0 = time.time()
req = urllib.request.Request("https://api.openai.com/v1/responses", data=json.dumps(corps).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer sk-proxy"})
try:
    brut = urllib.request.urlopen(req, timeout=1800).read().decode()
except urllib.error.HTTPError as e:
    open(os.path.join(d, "erreur.json"), "w").write(e.read().decode()); print("ERREUR", e.code); sys.exit(1)
open(os.path.join(d, "reponse-complete.json"), "w").write(brut)
j = json.loads(brut); u = j.get("usage", {}); cached = (u.get("input_tokens_details") or {}).get("cached_tokens", 0)
usd = (u.get("input_tokens", 0) - cached) * PRIX["input"] / 1e6 + cached * PRIX["cached"] / 1e6 + u.get("output_tokens", 0) * PRIX["output"] / 1e6
texte = "".join(c.get("text", "") for o in j.get("output", []) if o.get("type") == "message" for c in o.get("content", []) if c.get("type") == "output_text")
open(os.path.join(d, "resultat.md"), "w").write(texte)
outils = [o.get("type") for o in j.get("output", []) if o.get("type") not in ("message", "reasoning")]
bilan = {"modele_reel": j.get("model"), "statut": j.get("status"), "incomplet": j.get("incomplete_details"), "duree_s": round(time.time() - t0), "outils_utilises": outils, "usage": u, "cout_usd": round(usd, 4), "cout_eur": round(usd * USD_EUR, 4)}
json.dump(bilan, open(os.path.join(d, "bilan.json"), "w"), ensure_ascii=False, indent=2); print(json.dumps(bilan, ensure_ascii=False, indent=2))
