"""Banc d'essai OpenAI pour Poppy : appel direct à la Responses API, sans passer par le routeur de SINA.

Usage (depuis la racine du dépôt) :
  python3 docs/studio/banc-angles-poppy/lancer-openai.py B1          # essai 1 : mêmes informations et consigne que la référence A
  python3 docs/studio/banc-angles-poppy/lancer-openai.py B1 --voir   # écrit la requête exacte, sans rien envoyer

La clé est ajoutée par le proxy de la session (jamais dans ce fichier). Un appel au résultat incertain n'est jamais relancé.
Tout est rangé dans docs/studio/banc-angles-poppy/<essai>/ : requête exacte, réponse complète, recherches, sources,
citations, jetons, coût et durée.
"""
import json, os, sys, time, urllib.request, urllib.error

ICI = os.path.dirname(os.path.abspath(__file__))
# Tarifs publics en dollars (config du Studio : src/lib/ai/config.ts), à vérifier sur la facture.
PRIX = {"input": 8.0, "cached": 0.4, "output": 40.0, "web_search_appel": 0.01}
USD_EUR = 0.86

def requete(essai):
    if essai == "B1":
        texte = open(os.path.join(ICI, "B1-consigne-envoyee.txt"), encoding="utf-8").read()
    elif essai == "B2":
        texte = open(os.path.join(ICI, "B2-consigne-envoyee.txt"), encoding="utf-8").read()
    else:
        raise SystemExit("essai inconnu")
    return {
        "model": "gpt-6.2-astra",
        "input": texte,
        "reasoning": {"effort": "high"},
        "tools": [{"type": "web_search", "search_context_size": "high", "external_web_access": True}],
        "tool_choice": "required",
        "include": ["web_search_call.action.sources"],
        "max_tool_calls": 16,
        "max_output_tokens": 16000,
        "store": False,
    }

def cout(usage, appels):
    inp = usage.get("input_tokens", 0); cached = (usage.get("input_tokens_details") or {}).get("cached_tokens", 0)
    out = usage.get("output_tokens", 0)
    usd = (inp - cached) * PRIX["input"] / 1e6 + cached * PRIX["cached"] / 1e6 + out * PRIX["output"] / 1e6 + appels * PRIX["web_search_appel"]
    return usd, usd * USD_EUR

def main():
    essai = sys.argv[1]; voir = "--voir" in sys.argv
    dossier = os.path.join(ICI, essai); os.makedirs(dossier, exist_ok=True)
    corps = requete(essai)
    json.dump(corps, open(os.path.join(dossier, "requete.json"), "w"), ensure_ascii=False, indent=2)
    if voir:
        print("requête écrite, rien envoyé"); return
    debut = time.time()
    req = urllib.request.Request("https://api.openai.com/v1/responses", data=json.dumps(corps).encode(),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer sk-proxy"})
    try:
        with urllib.request.urlopen(req, timeout=1800) as r:
            brut = r.read().decode()
    except urllib.error.HTTPError as e:
        brut = e.read().decode(); open(os.path.join(dossier, "erreur.json"), "w").write(brut)
        print("ERREUR", e.code, brut[:1500]); return
    duree = time.time() - debut
    open(os.path.join(dossier, "reponse-complete.json"), "w").write(brut)
    j = json.loads(brut)
    sortie = j.get("output", [])
    recherches, sources, citations, texte = [], [], [], ""
    for o in sortie:
        if o.get("type") == "web_search_call":
            a = o.get("action") or {}
            recherches.append({"statut": o.get("status"), "type": a.get("type"), "requete": a.get("query") or a.get("queries"), "url": a.get("url"), "motif": a.get("pattern")})
            for s in a.get("sources") or []:
                sources.append(s.get("url"))
        if o.get("type") == "message":
            for c in o.get("content", []):
                if c.get("type") == "output_text":
                    texte += c.get("text", "")
                    for an in c.get("annotations", []):
                        if an.get("type") == "url_citation":
                            citations.append({"url": an.get("url"), "titre": an.get("title"), "passage": texte[an.get("start_index", 0):an.get("end_index", 0)]})
    usage = j.get("usage", {})
    usd, eur = cout(usage, len(recherches))
    bilan = {"modele_reel": j.get("model"), "statut": j.get("status"), "incomplet": j.get("incomplete_details"), "duree_s": round(duree),
             "appels_recherche": len(recherches), "sources_distinctes": len(set(sources)), "citations": len(citations),
             "usage": usage, "cout_usd": round(usd, 4), "cout_eur": round(eur, 4)}
    json.dump(bilan, open(os.path.join(dossier, "bilan.json"), "w"), ensure_ascii=False, indent=2)
    json.dump(recherches, open(os.path.join(dossier, "recherches.json"), "w"), ensure_ascii=False, indent=2)
    json.dump(sorted(set(sources)), open(os.path.join(dossier, "sources.json"), "w"), ensure_ascii=False, indent=2)
    json.dump(citations, open(os.path.join(dossier, "citations.json"), "w"), ensure_ascii=False, indent=2)
    open(os.path.join(dossier, "resultat.md"), "w").write(texte)
    print(json.dumps(bilan, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
