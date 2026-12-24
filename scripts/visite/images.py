# python3 scripts/visite/images.py <dossier de travail> <base> : chaque image du Studio, à la taille où on la regarde (rien d'autre que ce que les écrans demandent)
import json,re,sqlite3,os,shutil,collections,sys
from PIL import Image
D=sys.argv[1]+"/"; B=sys.argv[2]+"/"; O=D+"visite/f/"; os.makedirs(O,exist_ok=True)
txt="" ; large=collections.defaultdict(int)
for f in ("r1","r2","r3","r4","n1","n2"):
    d=json.load(open(D+f+".json"))["R"]
    for k,v in d.items():
        txt+=" "+k+" "+v.get("t","")
txt+="".join(open(D+x).read() for x in ("site-seul-brut.html","site-brut.html","lire-tout.json") if os.path.exists(D+x))
for i,q in re.findall(r"/api/files/([a-z0-9]{16})([^\s\"'\\)&]*(?:&[^\s\"'\\)]*)?)",txt):
    m=re.search(r"[?&]w=(\d+)",q); large[i]=max(large[i],int(m.group(1)) if m else 0)
db=sqlite3.connect(f"file:{B}studio.db?mode=ro",uri=True); db.row_factory=sqlite3.Row
tous={r["id"]:r for r in db.execute("SELECT * FROM assets")}
ids=set(large)|{i for i in re.findall(r"\"([a-z0-9]{16})\"",txt.replace('\\"','"')) if i in tous}
ext={}; tot=0; saut=[]
for i in sorted(ids):
    r=tous.get(i)
    if not r: saut.append((i,"inconnu")); continue
    p=B+"storage/"+(r["storage_key"] or "")
    if not os.path.exists(p): saut.append((i,"absent")); continue
    m=r["mime"] or ""
    if "svg" in m: shutil.copy(p,O+i+".svg"); ext[i]="svg"
    elif m.startswith("video/"): shutil.copy(p,O+i+".mp4"); ext[i]="mp4"
    elif m.startswith("image/"):
        if re.search(r"charte-planche|planche-de-marque|esquisse|brut|identit",(r["name"] or "")+(r["role"] or "")) and i not in large: saut.append((i,r["name"])); continue
        a=Image.open(p); a=a.convert("RGBA" if a.mode in("RGBA","LA","P") else "RGB"); W=1536 if r["role"]=="brand-board" else 1600 if a.width>1400 else 1100
        if r["role"] in ("logo-version","favicon-512","social-avatar","logo-light"): W=640
        if a.width>W: a=a.resize((W,round(a.height*W/a.width)),Image.LANCZOS)
        a.save(O+i+".webp",quality=86 if r["role"]=="brand-board" else 80,method=4); ext[i]="webp"
    else: saut.append((i,m+" "+r["name"])); continue
    tot+=os.path.getsize(O+i+"."+ext[i])
json.dump(ext,open(D+"ext.json","w")); print("images",len(ext),"poids",round(tot/1e6,1),"Mo"); print("laissées",len(saut),saut[:40])
