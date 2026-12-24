# python3 scripts/visite/assembler.py <dossier de travail> <base> [accueil] : réunit la visite (l'accueil, le Studio de l'exemple, son site) dans
# <dossier de travail>/v, prêt à mettre en page privée. `accueil` : la page d'accueil déjà exportée (sans elle, seul le Studio s'ouvre).
import json,re,os,shutil,glob,sys,sqlite3,hashlib
D=os.path.abspath(sys.argv[1])+"/"; F=os.getcwd()+"/"; V=D+"v/"; A=sys.argv[3] if len(sys.argv)>3 else ""; PAGE=F+"scripts/visite/page/"
essai=json.load(open(sys.argv[2]+"/essai.json")); client=essai["clients"].get(os.environ.get("VISITE_CLIENT","")) or next(iter(essai["clients"].values())); PID=client["projet"]
base=sqlite3.connect(f"file:{D}base.db?mode=ro",uri=True); qui,adresse=base.execute("SELECT id, email FROM users").fetchone()
shutil.rmtree(V,ignore_errors=True); os.makedirs(V+"f"); os.makedirs(V+"css"); R={}; ext={}; feuilles={}
# Des noms courts : f/1.webp, f/2.webp…
for n,(i,e) in enumerate(sorted(json.load(open(D+"ext.json")).items()),1): ext[i]=f"{n}.{e}"; shutil.copy(D+f"visite/f/{i}.{e}",V+"f/"+ext[i])
def droit(t):
    # Le navigateur a rendu ces réponses-là lettre à octet (aucun alphabet annoncé) : on les relit comme elles ont été écrites.
    try: return b"".join(bytes([ord(c)]) if ord(c)<256 else c.encode("cp1252") for c in t).decode("utf-8")
    except (UnicodeError,ValueError): return t
def onglet(k): m=re.fullmatch(rf"/studio/{PID}/([a-z-]+)(?:\?[^|]*)?\|(?:pre|rsc)",k); return m and m[1]
def de_partout(k,t):
    # Une page demandée alors qu'on y était déjà ne remplit que l'intérieur de son onglet : servie depuis un autre, elle laissait l'ancien à l'écran (« Fichiers » montrait le Blog).
    o=onglet(k); return not o or f'["tab","{o}","d"],[["tab","{o}","d"]' in t
for f in ("n3","n1","n2","r5","r1","r2","r3","r4"):
    for k,v in json.load(open(D+f+".json"))["R"].items():
        if "component" in v["ct"] and re.search("[ÃÂâ]",v.get("t","")): v["t"]=droit(v["t"])
        if "component" not in v["ct"] or de_partout(k,v.get("t","")): R.setdefault(k,v)
lu,envois,fixes,imprimes,fil,html,site={}, {}, set(), {}, None, None, None
for k,v in R.items():
    t=v.get("t"); ct=v["ct"]
    if k.startswith("POST "):
        p,c=k[5:].split(" ",1)
        if p=="/api/syna/open": fil=t
        else: envois[p+" "+c]=t
    elif "/custom-theme?" in k and "html" in ct: site=t
    elif "html" in ct:
        if k==f"/studio/{PID}/pilote": html=t
    elif "/imprimes/fichier" in k and t: n=f"imp-{len(imprimes)+1}.svg"; open(V+"f/"+n,"w").write(t); imprimes[k]=n
    elif "component" in ct or ("json" in ct and k.startswith("/api/")): lu[k]=t
    elif k.startswith("/api/syna/fonts/"): os.makedirs(V+"p",exist_ok=True); shutil.copy(F+"assets/fonts/"+k.split("/")[-1],V+"p/")
    elif not k.startswith("/api/"):
        q=k.split("?")[0]
        if os.path.isfile(F+"public"+q): fixes.add(q)
assert fil and html and site, "il manque une pièce"
# Le premier appel d'un onglet est le même pour tous, au nom près : celui qui manque se copie sur un voisin.
modele=next((onglet(k),t) for k,t in lu.items() if k.endswith("|pre") and onglet(k) and "?" not in k)
for o in {onglet(k) for k in lu if k.endswith("|rsc") and onglet(k)}: lu.setdefault(f"/studio/{PID}/{o}|pre",modele[1].replace(f'["tab","{modele[0]}","d"]',f'["tab","{o}","d"]'))
assert not (faux:=[k for k,t in lu.items() if not de_partout(k,t)]), faux
# Les fichiers fixes que le site, les feuilles de style ou la page citent aussi.
def cites(t): return {m for m in re.findall(r"[\"'(](/(?:sections|fonts|syna|atelier-demos|theme-assets|demo|favicon)[A-Za-z0-9_./-]*\.[a-z0-9]{2,5})",t) if os.path.isfile(F+"public"+m)}
seul=open(D+"site-seul-brut.html").read()
for t in (html,site,seul): fixes|=cites(t)
fixes|={"/syna/constellation.webp","/syna/halo.webp"}|{"/atelier-demos/"+x for x in os.listdir(F+"public/atelier-demos")}
for q in list(fixes):
    if q.endswith(".css"):
        for m in re.findall(r"url\([\"']?([^\"')]+)",open(F+"public"+q).read()):
            r=os.path.normpath(os.path.join(os.path.dirname(q),m)) if not m.startswith(("/","data:","#","http")) else m
            if r.startswith("/") and os.path.isfile(F+"public"+r): fixes.add(r)
fixes={q for q in fixes if not q.startswith("/sections/photos/")}  # les photos d'exemple des sections : ce site ne les montre pas
for q in fixes: os.makedirs(os.path.dirname(V+q[1:]),exist_ok=True); shutil.copy(F+"public"+q,V+q[1:])
# Le code du Studio, tel quel, en un seul fichier ; seule son adresse passe par le pont.
cites_app=set(re.findall(r"static/chunks/(app/[^\"\\]+?\.js)",json.dumps(lu)+html)); C=F+".next/static/chunks/"
G=sorted(p for p in glob.glob(C+"*.js") if not re.search(r"/(main|framework|polyfills|webpack)-",p) or "/main-app-" in p)+[C+x.replace("%5B","[").replace("%5D","]") for x in sorted(cites_app)]
def code(p):
    s=open(p).read(); s=re.sub(r"\b(window|self|document|globalThis)\.location\b",r"window.__loc",s); s=re.sub(r"(?<![\w$.\]])location(?=\.(?:href|pathname|search|hash|origin|host|hostname|protocol|assign|replace|reload)\b)","window.__loc",s); return s.replace('.p="/_next/"','.p="nxt_/"').replace("/api/syna/fonts/","p/")
open(V+"code.js","w").write("/* Le Studio de l'exemple, tel qu'il est construit. */\n"+"\n".join("(function(){"+code(p)+"\n})();" for p in G if os.path.isfile(p))+"\n;\n"+code(glob.glob(C+"webpack-*.js")[0])); open(V+"vide.js","w").write("/* Déjà dans code.js. */\n")
print("morceaux",len([p for p in G if os.path.isfile(p)]),"| absents",[p for p in G if not os.path.isfile(p)],"|",round(os.path.getsize(V+"code.js")/1e6,1),"Mo")
for n,p in enumerate(sorted(glob.glob(F+".next/static/css/*.css")),1):
    s=open(p).read(); assert "/_next/" not in s, "une feuille de style cite un autre fichier"; s=re.sub(r"url\(([\"']?)/(fonts|syna|atelier-demos)/",r"url(\1../\2/",s); feuilles["/_next/static/css/"+os.path.basename(p)]=f"css/{n}.css"; open(V+f"css/{n}.css","w").write(s)
def chemin(u):
    q=u.split("#")[0].split("?")[0]; m=re.match(r"/api/files/([a-z0-9]{16})",q)
    if m: return "f/"+ext[m[1]] if m[1] in ext else None
    if q in feuilles: return feuilles[q]
    if q.startswith("/_next/static/chunks/"): return "nxt_/"+q[7:]
    if q.startswith("/api/syna/fonts/"): os.makedirs(V+"p",exist_ok=True); n=q.split("/")[-1]; s=F+"assets/fonts/"+n; os.path.isfile(s) and shutil.copy(s,V+"p/"+n); return "p/"+n
    return q[1:] if q in fixes else None
attr=lambda t: re.sub(r'\b(src|href|poster)="(/[^"]*)"',lambda m: f'{m[1]}="{chemin(m[2]) or m[2]}"' if not (m[1]=="href" and m[2].startswith("/studio")) else m[0],t)
# La page du Studio : les attributs changent, les données de React restent telles quelles.
mor=re.split(r"(<script[^>]*>.*?</script>)",html,flags=re.S); h="".join(x if x.startswith("<script") and "src=" not in x.split(">")[0] else attr(x) for x in mor); h=re.sub(r'url\(&quot;(/api/files/[^&]*(?:&amp;[^&]*)*)&quot;\)',lambda m:f'url(&quot;{chemin(m[1]) or m[1]}&quot;)',h)
h=re.sub(r'<script[^>]*src="nxt_/static/chunks/[^"]*"[^>]*></script>',"",h); h=re.sub(r'<link[^>]*rel="preload"[^>]*as="script"[^>]*>',"",h); assert "</body>" in h; h=h.replace("</body>",'<script src="code.js" async></script></body>',1)
h=h.replace("<head>",'<head><meta charset="utf-8"><script src="visite.js"></script><script src="pont.js"></script>',1); h=re.sub(r' nonce="[^"]*"',"",h); open(V+"studio.html","w").write(h.replace(essai["origine"],"https://studio.example"))
# Le site du client.
def site_en_page(t):
    t=re.sub(r"<base[^>]*>","",t); t=re.sub(r"<link[^>]*fonts\.googleapis\.com[^>]*>","",t); t=re.sub(r"/api/files/([a-z0-9]{16})(?:\?[^\"'\s)&\\]*(?:(?:&amp;|&)[^\"'\s)\\]*)*)?",lambda m: chemin("/api/files/"+m[1]) or m[0],t); t=re.sub(r"(?<=[\"'(])/sections/","sections/",t); return re.sub(r"(?<=[\"'(])/api/syna/fonts/([\w.-]+)",lambda m: chemin("/api/syna/fonts/"+m[1]),re.sub(r' nonce="[^"]*"',"",t))
open(V+"site.html","w").write(site_en_page(site)); open(V+"site-seul.html","w").write(site_en_page(seul))
pages=sorted({k.split("|")[0] for k in lu if k.endswith("|rsc") and k.startswith("/studio")}); instant=json.load(open(D+"instant.json"))["instant"]
# Le vrai Studio, à côté de l'écran : ses routes, sa base, ses fichiers.
shutil.copytree(D+"studio",V+"studio",dirs_exist_ok=True)
rangement={"/studio/data/storage/"+k:"../f/"+ext[i] for i,k in base.execute("SELECT id, storage_key FROM assets") if k and i in ext}
version=hashlib.sha256(open(D+"base.db","rb").read()).hexdigest()[:12]
env={"DATA_DIR":"/studio/data","APP_SECRET":"x"*64,"APP_URL":"https://studio.example","STUDIO_SYNA_AGENT":"1","STUDIO_SYNA_SHELL":"1","SITES_DOMAIN":"sites.test","ANTHROPIC_API_KEY":"visite","OPENAI_API_KEY":"visite","PROVIDER_VERTEX_APIKEY":"visite"}
open(V+"visite.js","w").write("/* L'exemple : un client inventé, ses images, et le jour où la copie a été faite. */\nwindow.__VISITE = "+json.dumps({"projet":PID,"version":version,"temoin":{"ecs_session":"visite-"+"0"*57,"ecs-lang":"fr"},"env":env,"rangement":rangement,"instant":instant,"pages":pages,"images":ext,"imprimes":imprimes,"fixes":sorted(fixes),"feuilles":feuilles},ensure_ascii=False,indent=1)+";\n")
lire={k:v["t"] for k,v in json.load(open(D+"lire-tout.json")).items() if v["s"]==200} if os.path.exists(D+"lire-tout.json") else {}
open(V+"donnees.json","w").write(json.dumps({"fil":fil,"elements":lire,"envois":envois,"lu":lu},ensure_ascii=False).replace(client["email"],adresse).replace("/api/syna/fonts/","p/").replace(essai["origine"],"https://studio.example"))
for t in [json.dumps(lu)]+[json.dumps(fil)]:
    for x in set(re.findall(r"/api/syna/fonts/([\w.-]+)",t)): chemin("/api/syna/fonts/"+x)
shutil.copy(PAGE+"pont.js",V+"pont.js"); shutil.copy(PAGE+"index.html",V+"index.html")
if not A: print("sans accueil"); sys.exit()
shutil.copytree(A,V+"accueil",dirs_exist_ok=True)
# L'accueil : sa police est à côté de lui, et « Se connecter » ouvre le Studio de l'exemple.
c=re.sub(r"@import\s*\"[^\"]*\";","",open(V+"accueil/accueil.css").read()); open(V+"accueil/accueil.css","w").write(c)
i=open(V+"accueil/index.html").read(); i=i.replace("<style>\n@font-face",'<style>\n@font-face { font-family: "Instrument Serif"; src: url("fonts/instrument-italic.woff2") format("woff2"); font-weight: 400; font-display: swap; }\n@font-face { font-family: "Instrument Serif"; src: url("fonts/instrument.woff2") format("woff2"); font-weight: 400; font-style: italic; font-display: swap; }\n@font-face',1)
i=i.replace("</body>",'''<script>
document.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a) return; const entrer = /^(Se connecter|Log in)$/.test(a.textContent.trim()) || (a.getAttribute("href") === "#haut" && a.closest("#forfaits")); if (entrer) { e.preventDefault(); e.stopImmediatePropagation(); parent.postMessage({ visite: "studio" }, "*"); } }, true);
</script>
</body>''',1); open(V+"accueil/index.html","w").write(i)
n=sum(len(f) for _,_,f in os.walk(V)); t=sum(os.path.getsize(os.path.join(a,x)) for a,_,f in os.walk(V) for x in f); print("fichiers",n,"poids",round(t/1e6,1),"Mo | pages",len(pages),"| lus",len(lu),"| éléments",len(lire),"| fixes",len(fixes),"| imprimés",len(imprimes))
