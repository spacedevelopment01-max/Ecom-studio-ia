"""Recherche marketing OpenAI pour Fil d'Or (entreprise de services) : la méthode figée de Poppy (docs/studio/banc-angles-poppy/METHODE-RECHERCHE-OPENAI.md),
envoyée en ARRIÈRE-PLAN (background, donc store vrai) pour que le relais réseau ne coupe pas un appel de plus de 5 minutes.
La demande part une seule fois ; on relit le résultat toutes les 30 s ; rien n'est jamais renvoyé.
Usage : python3 docs/studio/banc-angles-fil-dor/lancer-recherche-fond.py [--voir]"""
import json, os, sys, time, urllib.request, urllib.error
ICI = os.path.dirname(os.path.abspath(__file__))
PRIX = {"input": 8.0, "cached": 0.4, "output": 40.0, "web_search_appel": 0.01}; USD_EUR = 0.86
H = {"Content-Type": "application/json", "Authorization": "Bearer sk-proxy"}
corps = {"model": "gpt-6.2-astra", "input": open(os.path.join(ICI, "F1-consigne-recherche.txt"), encoding="utf-8").read(),
         "reasoning": {"effort": "high"},
         "tools": [{"type": "web_search", "search_context_size": "high", "external_web_access": True}],
         "tool_choice": "required", "include": ["web_search_call.action.sources"],
         "max_tool_calls": 16, "max_output_tokens": 16000, "background": True, "store": True}
d = os.path.join(ICI, "F1-recherche"); os.makedirs(d, exist_ok=True)
json.dump(corps, open(os.path.join(d, "requete.json"), "w"), ensure_ascii=False, indent=2)
if "--voir" in sys.argv: print("requête écrite, rien envoyé"); sys.exit()
def appel(url, data=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data else None, headers=H, method="POST" if data else "GET")
    return json.loads(urllib.request.urlopen(req, timeout=120).read().decode())
t0 = time.time()
try: j = appel("https://api.openai.com/v1/responses", corps)
except urllib.error.HTTPError as e:
    open(os.path.join(d, "erreur.json"), "w").write(e.read().decode()); print("ERREUR À L'ENVOI", e.code); sys.exit(1)
rid = j["id"]; open(os.path.join(d, "identifiant.txt"), "w").write(rid); print("parti :", rid, flush=True)
while j.get("status") in ("queued", "in_progress"):
    if time.time() - t0 > 2700: print("toujours en cours après 45 min : identifiant gardé, rien relancé"); sys.exit(2)
    time.sleep(30)
    try: j = appel(f"https://api.openai.com/v1/responses/{rid}")
    except Exception as e: print("lecture ratée, nouvelle LECTURE dans 30 s :", e, flush=True)
open(os.path.join(d, "reponse-complete.json"), "w").write(json.dumps(j, ensure_ascii=False, indent=2))
recherches, sources, citations, texte = [], [], [], ""
for o in j.get("output", []):
    if o.get("type") == "web_search_call":
        a = o.get("action") or {}
        recherches.append({"statut": o.get("status"), "type": a.get("type"), "requete": a.get("query") or a.get("queries"), "url": a.get("url"), "motif": a.get("pattern")})
        sources += [s.get("url") for s in a.get("sources") or []]
    if o.get("type") == "message":
        for c in o.get("content", []):
            if c.get("type") == "output_text":
                base = len(texte); texte += c.get("text", "")
                for an in c.get("annotations", []):
                    if an.get("type") == "url_citation":
                        citations.append({"url": an.get("url"), "titre": an.get("title"), "passage": texte[base + an.get("start_index", 0): base + an.get("end_index", 0)]})
u = j.get("usage") or {}; cached = (u.get("input_tokens_details") or {}).get("cached_tokens", 0)
usd = (u.get("input_tokens", 0) - cached) * PRIX["input"] / 1e6 + cached * PRIX["cached"] / 1e6 + u.get("output_tokens", 0) * PRIX["output"] / 1e6 + len(recherches) * PRIX["web_search_appel"]
bilan = {"identifiant": rid, "modele_reel": j.get("model"), "statut": j.get("status"), "incomplet": j.get("incomplete_details"), "erreur": j.get("error"), "duree_s": round(time.time() - t0),
         "appels_recherche": len(recherches), "sources_distinctes": len(set(sources)), "citations": len(citations), "usage": u, "cout_usd": round(usd, 4), "cout_eur": round(usd * USD_EUR, 4)}
for nom, val in [("bilan.json", bilan), ("recherches.json", recherches), ("sources.json", sorted(set(filter(None, sources)))), ("citations.json", citations)]:
    json.dump(val, open(os.path.join(d, nom), "w"), ensure_ascii=False, indent=2)
open(os.path.join(d, "resultat.md"), "w").write(texte)
print(json.dumps(bilan, ensure_ascii=False, indent=2))
