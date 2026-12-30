import cv2,glob,os,json,concurrent.futures as cf
S='/tmp/claude-0/s/262362439077/scratchpad/motion/'; N=dict(clap=46,ordi=36,un=45,tete=17,ampoule=13,ampoule_on=13,micro=13,note=13,verifie=13,fleche=13)
def f(a):
    n,i=a; g=f'{S}obj/{n}/{i:03d}.png'; p=f'{S}petit/{n}/{i:03d}.png'; q=f'{S}obj/{n}/{i:03d}.webp'; src=g if os.path.exists(g) else p if os.path.exists(p) else None
    if not src: return 0
    if os.path.exists(q) and os.path.getmtime(q)>os.path.getmtime(src): return 1
    os.makedirs(f'{S}obj/{n}',exist_ok=True); im=cv2.imread(src,-1)
    if im is None: return 0
    cv2.imwrite(q,im,[cv2.IMWRITE_WEBP_QUALITY,93]); return 1
with cf.ThreadPoolExecutor(3) as ex:
    for n,k in N.items(): print(n,sum(ex.map(f,[(n,i) for i in range(k)])),'/',k,end='  ')
C=[]
for i in range(36):
    q=[p for p in (f'{S}obj/ordi/{i:03d}.json',f'{S}petit/ordi/{i:03d}.json') if os.path.exists(p)]; C.append(json.load(open(q[0])) if q else None)
json.dump(C,open(S+'coins.json','w')); print()
