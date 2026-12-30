import cv2,numpy as np,glob,os,sys,json,concurrent.futures as cf
S='/tmp/claude-0/s/262362439077/scratchpad/'; E=S+'envoi/'; C=S+'motion/clips/'
L=sorted(os.path.basename(f)[2:-4] for f in glob.glob(E+'v-*.mp4')); json.dump(L,open(S+'motion/styles.json','w'))
def lire(n,t0,N,l,h,q=None):
    v=cv2.VideoCapture(f'{E}v-{n}.mp4'); v.set(cv2.CAP_PROP_POS_MSEC,t0*1000); R=[]
    for i in range(N):
        ok,a=v.read()
        if not ok: R.append(R[-1]); continue
        if q: H,W=a.shape[:2]; a=a[int(q[1]*H):int((q[1]+q[2])*H),int(q[0]*W):int((q[0]+q[2])*W)]
        R.append(cv2.resize(a,(l,h),interpolation=cv2.INTER_AREA))
    return R
T0=dict(chaquepays=29.5,astuce=13.0,carte=.5,dessin=37.2,expression=29.9,pixels=16.4,vraifaux=14.9,objets=21.6,lepourquoi=20.1); T2=dict(chiffres=4.2,dossier=4.0)   # des passages sans bois
Q=dict(sms=(.075,.115,.85),course=(.26,.28,.5),decoupe=(.29,.22,.42),duel=(.25,.05,.5),emojis=(.14,.03,.72),pixels=(.25,.28,.5),objets=(.19,.08,.62),bonhommes=(.17,.05,.74),dessinvie=(.07,0,.86),descente=(.14,.13,.72),fondhypnotique=(.27,.52,.46))   # et des cadrages serrés
def atlas(nom,noms,t0,N,l,h,c):
    os.makedirs(C+nom,exist_ok=True); r=-(-len(noms)//c); A=[np.zeros((r*h,c*l,3),np.uint8) for _ in range(N)]
    def f(k):
        d=(T2 if nom == 'mur2' else {}).get(noms[k],T0.get(noms[k],t0)); q=Q.get(noms[k])
        for i,a in enumerate(lire(noms[k],d,N,l,h,q)): y,x=divmod(k,c); A[i][y*h:y*h+h,x*l:x*l+l]=a
    with cf.ThreadPoolExecutor(3) as ex: list(ex.map(f,range(len(noms))))
    for i,a in enumerate(A): cv2.imwrite(f'{C}{nom}/{i:04d}.jpg',a,[cv2.IMWRITE_JPEG_QUALITY,90])
    print(nom,len(noms),N,A[0].shape)
q=sys.argv[1]
if q=='mur': atlas('mur',L,3.0,95,216,384,8)
if q=='mur2': atlas('mur2',L,8.0,64,270,480,8)
if q=='roue': atlas('roue',['presentateur','motion','sms','peur','dessin','quiz','etsi','top','reel'],2.0,80,360,640,3)
