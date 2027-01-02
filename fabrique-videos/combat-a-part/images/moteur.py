# Le moteur : des photos séparées en plans → des prises qui bougent (caméra, profondeur, feu, fumée, pierres, éclairs)
import numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFont
cv2.setNumThreads(1)
W,H=1080,1920; SW,SH=1244,2212; K=W/SW; S=4.976; G=4
GX,GY=np.meshgrid((np.arange(W//G)+.5)*G-.5,(np.arange(H//G)+.5)*G-.5); GX=GX.astype(np.float32); GY=GY.astype(np.float32)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
POL='/home/user/Ecom-studio-ia/fabrique-videos/kit/moteur/public/polices/'
ease=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x))); out=lambda x:1-(1-min(1,max(0,x)))**3; born=lambda x,a=0,b=1:min(b,max(a,x))
def pas(a,b,x): return ease((x-a)/(b-a))
def pic(u,d): return math.exp(-u/d*3) if u>=0 else 0.
def h(i): return (math.sin(i*127.1+311.7)*43758.5453)%1
def br(t,g=0): return .5*math.sin(t*2.1+g)+.3*math.sin(t*3.7+1.7*g)+.2*math.sin(t*7.3+2.3*g)
_S={}
def scene(n):
    if n not in _S:
        z=np.load(f'src/s{n}.npz'); _S[n]={k:(z[k].astype(np.float32)/255) for k in z.files}
    return _S[n]
def petit(x): return cv2.resize(x,(SW//4,SH//4),interpolation=cv2.INTER_AREA).astype(np.float32)
_g=np.random.default_rng(5); BRUIT=[cv2.GaussianBlur(_g.normal(0,1,(SH//4,SW//4)).astype(np.float32),(0,0),s) for s in (6,14,30)]; BRUIT=[b/b.std() for b in BRUIT]
class Plan:
    """un plan de l'image : couleurs, contour, profondeur p (0 loin, 1 devant), pente du sol, courant (feu, nuages) et ondulation (cheveux, cape)"""
    def __init__(s,rgb,al=None,p=.4,rampe=0,hor=1200,flux=None,T=.6,onde=None):
        s.im=np.dstack([rgb*al[:,:,None],al]) if al is not None else rgb; s.al=al is not None; s.p=p; s.rampe=rampe; s.hor=hor; s.flux=flux; s.T=T; s.onde=onde
    def rendre(s,cam,t,ox=0,oy=0,ech=1,rot=0,piv=(622,1400),gain=None,ph0=0):
        x,y=src(cam,s.p,s.rampe,s.hor); q=None
        if ox or oy or ech!=1 or rot:
            X=x-ox-piv[0]; Y=y-oy-piv[1]; c,si=math.cos(-rot),math.sin(-rot); x=(c*X-si*Y)/ech+piv[0]; y=(si*X+c*Y)/ech+piv[1]
        if s.onde: dx,dy=s.onde(x,y,t); x=x+dx; y=y+dy
        if s.al: bo=cv2.resize((np.clip((x+70)/60,0,1)*np.clip((SW+70-x)/60,0,1)*np.clip((y+70)/60,0,1)*np.clip((SH+70-y)/60,0,1)).astype(np.float32),(W,H)) # jamais un double du personnage
        g=lambda x,y:cv2.remap(s.im,cv2.resize(x.astype(np.float32),(W,H)),cv2.resize(y.astype(np.float32),(W,H)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        if s.flux is None: r=g(x,y)
        else:
            xs,ys=(x/4).astype(np.float32),(y/4).astype(np.float32); u=cv2.remap(s.flux[0],xs,ys,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT); v=cv2.remap(s.flux[1],xs,ys,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
            a=(t/s.T+ph0)%1; b=(a+.5)%1; w=1-abs(2*a-1); r=g(x-u*(a-.5)*s.T,y-v*(a-.5)*s.T)*w+g(x-u*(b-.5)*s.T,y-v*(b-.5)*s.T)*(1-w)
        return r*bo[:,:,None] if s.al else r
def cam(cx=622,cy=1106,z=1.,dx=0,dy=0,dz=0,rot=0,sx=0,sy=0):
    # le cadre ne sort jamais de la photo (sinon son bord se verrait en miroir)
    k=K*z*(1+dz*.15); w=(W/2+abs(sx)+H/2*abs(rot))/k; h_=(H/2+abs(sy)+W/2*abs(rot))/k; X,Y=cx+dx*.3,cy+dy*.3; cx+=(min(max(X,w),SW-w) if w<SW/2 else SW/2)-X; cy+=(min(max(Y,h_),SH-h_) if h_<SH/2 else SH/2)-Y; return dict(cx=cx,cy=cy,z=z,dx=dx,dy=dy,dz=dz,rot=rot,sx=sx,sy=sy)
def src(c,p,rampe=0,hor=1200):
    X=GX-W/2-c['sx']; Y=GY-H/2-c['sy']; co,si=math.cos(-c['rot']),math.sin(-c['rot']); X,Y=co*X-si*Y,si*X+co*Y; q=p
    for _ in range(3 if rampe else 1):
        z=K*c['z']*(1+c['dz']*q); x=c['cx']+c['dx']*q+X/z; y=c['cy']+c['dy']*q+Y/z
        if rampe: q=p+rampe*np.clip((y-hor)/(SH-hor),0,1)
    return x,y
def ecran(c,p,x,y):
    """un point de la photo → sa place à l'écran, et l'échelle"""
    z=K*c['z']*(1+c['dz']*p); X=(x-c['cx']-c['dx']*p)*z; Y=(y-c['cy']-c['dy']*p)*z; co,si=math.cos(c['rot']),math.sin(c['rot']); return co*X-si*Y+W/2+c['sx'],si*X+co*Y+H/2+c['sy'],z
def sur(im,r): a=r[:,:,3:4]; im*=1-a; im+=r[:,:,:3]; return im
def coller(im,rgb,a,x0,y0):
    hh,ww=a.shape[:2]; X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(W,x0+ww),min(H,y0+hh)
    if X1<=X0 or Y1<=Y0: return
    a=a[Y0-y0:Y1-y0,X0-x0:X1-x0,None]; c=rgb[Y0-y0:Y1-y0,X0-x0:X1-x0] if isinstance(rgb,np.ndarray) and rgb.ndim==3 else rgb; r=im[Y0:Y1,X0:X1]; r*=1-a; r+=c*a
# --- la fumée simulée ---
_F=cv2.imread('src/fumees.webp').astype(np.float32)/255
def fumee(im,x,y,taille,age,g,coul=(.52,.60,.68),al=.6,jour=(.5,.3,.9)):
    """age 0→1 ; taille en pixels ; coul en BVR"""
    i=int(born(age,0,.999)*32); pl=int(h(g)*2); cx,cy=(i%8+8*pl)*256,(i//8)*256; L=_F[cy:cy+256,cx:cx+256]; A=_F[cy+1024:cy+1280,cx:cx+256,0]; l=(L[:,:,2]*jour[0]+L[:,:,1]*jour[1]+L[:,:,0]*jour[2]); fl=-1 if h(g+3)<.5 else 1
    f=born((1-age)*2.2)*min(1,age*9+.25); t=int(taille); 
    if t<6 or x<-t or y<-t or x>W+t or y>H+t: return
    a=(h(g+7)-.5)*5+age*(h(g+9)-.5)*1.5; M=cv2.getRotationMatrix2D((128,128),math.degrees(a),t/256); M[0,2]+=t/2-128; M[1,2]+=t/2-128
    if fl<0: L2,A2=l[:,::-1],A[:,::-1]
    else: L2,A2=l,A
    l2=cv2.warpAffine(L2,M,(t,t)); a2=cv2.warpAffine(A2,M,(t,t)); coller(im,(np.array(coul,np.float32)*(.30+.85*l2[:,:,None])),np.clip(a2*1.5,0,1)*al*f,int(x-t/2),int(y-t/2))
# --- les pierres et la glace, en volume ---
def _caillou(g,long=1.):
    r=np.random.default_rng(g); P=r.normal(0,1,(14,3)); P/=np.linalg.norm(P,axis=1)[:,None]; P*=r.uniform(.72,1.,(14,1)); P*=np.array([1,.75*r.uniform(.7,1.1),.8]); P[:,0]*=long; from scipy.spatial import ConvexHull; C=ConvexHull(P); return P,C.simplices,C.equations[:,:3]
CAIL=[_caillou(i) for i in range(10)]; GLACE=[_caillou(50+i,2.3) for i in range(8)]
_tx=np.clip(.82+.16*cv2.GaussianBlur(np.random.default_rng(2).normal(0,1,(900,900)),(0,0),1.6)/.18*.35+.10*cv2.GaussianBlur(np.random.default_rng(4).normal(0,1,(900,900)),(0,0),7)/.04*.5,.35,1.35).astype(np.float32)
def pierre(im,x,y,r,g,a,coul=(.34,.43,.52),glace=False,lum=(-.35,-.8,.5),flou=0,al=1.,chaud=None):
    if r<1.5 or x<-3*r or y<-3*r or x>W+3*r or y>H+3*r: return
    P,T,N=(GLACE if glace else CAIL)[int(h(g)*97)%(8 if glace else 10)]; e=np.array([h(g+1)-.5,h(g+2)-.5,h(g+3)-.5]); e/=np.linalg.norm(e); R,_=cv2.Rodrigues(e*(a+h(g+4)*6)); P=P@R.T; N=N@R.T; l=np.array(lum)/np.linalg.norm(lum); ss=2; m=int(r*(2.6 if glace else 1.3)+3+2*flou); n=2*m*ss; q=np.zeros((n,n,3),np.uint8); A=np.zeros((n,n),np.uint8); c=np.array(coul)
    for f,nn in zip(T,N):
        if nn[2]<=0.02: continue
        d=max(0,float(nn@l)); v=c*(.28+1.05*d)
        if glace: v=c*(.55+.75*d)+np.array([1,1,1])*(.9*max(0,d-.75)*3)
        if chaud is not None: v=v+np.array(chaud)*max(0,-float(nn@l))*1.2
        pt=((P[f][:,:2]*r+m)*ss).astype(np.int32); k=[int(min(255,w*255)) for w in v]; cv2.fillConvexPoly(q,pt,k); cv2.fillConvexPoly(A,pt,255)
    q=cv2.resize(q,(2*m,2*m),interpolation=cv2.INTER_AREA).astype(np.float32)/255; A=cv2.resize(A,(2*m,2*m),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    if not glace: o=int(h(g+6)*600); tt=_tx[o%600:o%600+2*m,(o*7)%600:(o*7)%600+2*m] if 2*m<300 else cv2.resize(_tx,(2*m,2*m)); q=q*tt[:2*m,:2*m,None]
    q=np.where(A[:,:,None]>.02,q/np.maximum(A[:,:,None],.02),0)
    if flou>.6: A=cv2.GaussianBlur(A,(0,0),flou); q=cv2.GaussianBlur(q*1.,(0,0),flou*.7)/np.maximum(cv2.GaussianBlur((q.sum(2)>0).astype(np.float32),(0,0),flou*.7),.05)[:,:,None]
    coller(im,q.astype(np.float32),A*al*(.82 if glace else 1),int(x-m),int(y-m))
def gerbe(im,c,t,t0,o,n=30,vit=900,cone=1.2,dir=(0,-1),taille=14,grav=900,g=0,p=.9,glace=False,coul=None,lent=None,flou=True,chaud=None,av=1.):
    """des pierres projetées depuis un point de la photo, certaines vers la caméra"""
    u=t-t0
    if u<0: return
    if lent: a,f=lent; u=u if u<a else a+(u-a)*f
    b=math.atan2(dir[1],dir[0]); L=[]
    for i in range(n):
        k=g+i*13.7; an=b+(h(k)-.5)*2*cone; v=vit*(.25+.9*h(k+1)**1.5); z=(h(k+2)**2)*av; L.append((z,k,o[0]+math.cos(an)*v*u+(h(k+5)-.5)*60,o[1]+math.sin(an)*v*u+.5*grav*u*u+(h(k+6)-.5)*60,taille*(.35+1.4*h(k+3)**2)))
    for z,k,x,y,r in sorted(L):
        f=1/max(.12,1-z*min(1.,u*1.6)*.9); X,Y,e=ecran(c,p,o[0]+(x-o[0])*f,o[1]+(y-o[1])*f); pierre(im,X,Y,r*e*f,k,u*(3+6*h(k+8)),coul or ((.95,.80,.66) if glace else (.34,.43,.52)),glace,flou=(f-1.6)*3 if flou and f>1.8 else 0,chaud=chaud)
# --- étincelles, éclairs, lueurs ---
class Lum:
    """la lumière ajoutée par-dessus : étincelles, éclairs, braises"""
    def __init__(s): s.b=np.zeros((H//2,W//2,3),np.float32); s.vide=True
    def trait(s,x0,y0,x1,y1,c,e=2.): s.vide=False; cv2.line(s.b,(int(x0*8),int(y0*8)),(int(x1*8),int(y1*8)),tuple(float(v) for v in c),max(1,int(round(e/2))),cv2.LINE_8,3)
    def point(s,x,y,r,c): s.vide=False; cv2.circle(s.b,(int(x*8),int(y*8)),max(8,int(r*8)),tuple(float(v) for v in c),-1,cv2.LINE_8,3)
    def poser(s,im,halo=1.):
        if s.vide: return
        a=cv2.GaussianBlur(s.b,(0,0),.8); q=cv2.resize(s.b,(W//8,H//8),interpolation=cv2.INTER_AREA); b=cv2.resize(cv2.GaussianBlur(q,(0,0),3)*1.6+cv2.GaussianBlur(q,(0,0),11)*1.8,(W,H)); im+=cv2.resize(a,(W,H))*1.25+b*halo
def etincelles(L,c,t,t0,o,n=60,vit=1500,cone=3.14,dir=(0,-1),coul=(.25,.62,1.),vie=.55,g=0,p=.9,grav=700,frein=3.):
    u=t-t0
    if u<0 or u>vie*1.3: return
    b=math.atan2(dir[1],dir[0])
    for i in range(n):
        k=g+i*7.3; l=vie*(.35+.95*h(k+2))
        if u>l: continue
        an=b+(h(k)-.5)*2*cone; v=vit*(.15+h(k+1)**1.3); f=lambda w:(o[0]+math.cos(an)*v*(1-math.exp(-frein*w))/frein,o[1]+math.sin(an)*v*(1-math.exp(-frein*w))/frein+.5*grav*w*w); a=f(u); q=f(max(0,u-.030)); x0,y0,_=ecran(c,p,*q); x1,y1,e=ecran(c,p,*a); m=(1-u/l)**.6; L.trait(x0/2,y0/2,x1/2,y1/2,[w*m*1.3 for w in coul],3.2*(.5+h(k+3)))
def braises(L,t,n=40,coul=(.20,.55,1.),g=0,vit=(60,-260),zone=(0,0,W,H),taille=3.):
    x0,y0,x1,y1=zone; w,hh=x1-x0+200,y1-y0+200
    for i in range(n):
        k=g+i*3.1; d=.4+1.2*h(k+4); x=x0-100+(h(k)*w+vit[0]*d*t+40*math.sin(t*2.2+k))%w; y=y0-100+(h(k+1)*hh+vit[1]*d*t)%hh; m=.35+.65*abs(math.sin(t*(5+4*h(k+5))+k)); vx=vit[0]*d*.02+40*.02*2*math.cos(t*2.2+k); vy=vit[1]*d*.02; L.trait((x-vx)/2,(y-vy)/2,x/2,y/2,[c*m for c in coul],taille*d)
def eclair(L,x0,y0,x1,y1,g,c=(1.,.82,.66),e=4.,amp=.16,prof=5,branches=2,f=1.):
    P=[(x0,y0),(x1,y1)]
    for k in range(prof):
        Q=[P[0]]
        for (a,b),(c2,d) in zip(P,P[1:]): l=math.hypot(c2-a,d-b); r=(h(g+a*.013+b*.017+k)-.5)*2*amp*l; Q+=[((a+c2)/2-(d-b)/max(l,1)*r,(b+d)/2+(c2-a)/max(l,1)*r),(c2,d)]
        P=Q
    for (a,b),(c2,d) in zip(P,P[1:]): L.trait(a/2,b/2,c2/2,d/2,[v*f for v in c],e)
    for i in range(branches):
        j=int(h(g+i+40)*(len(P)-4))+1; a=P[j]; an=math.atan2(y1-y0,x1-x0)+(h(g+i+50)-.5)*1.7; l=math.hypot(x1-x0,y1-y0)*(.15+.25*h(g+i+60)); eclair(L,a[0],a[1],a[0]+math.cos(an)*l,a[1]+math.sin(an)*l,g+i*9+5,c,e*.5,amp,4,0,f*.7)
def lueur(im,x,y,r,c,f=1.,et=1.):
    X0,X1,Y0,Y1=int(max(0,x-3*r*et)),int(min(W,x+3*r*et)),int(max(0,y-3*r)),int(min(H,y+3*r))
    if X1<=X0 or Y1<=Y0: return
    d=((XX[Y0:Y1,X0:X1]-x)/et)**2+(YY[Y0:Y1,X0:X1]-y)**2; im[Y0:Y1,X0:X1]+=(np.exp(-d/(r*r)*1.6)*f)[:,:,None]*np.array(c,np.float32)
# --- le développement de l'image ---
def onde(im,x,y,r,f,larg=90.):
    d=np.sqrt((GX-x)**2+(GY-y)**2)+1e-3; a=f*np.exp(-((d-r)/larg)**2); mx=cv2.resize((GX-(GX-x)/d*a).astype(np.float32),(W,H)); my=cv2.resize((GY-(GY-y)/d*a).astype(np.float32),(W,H)); im=cv2.remap(im,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT); im+=cv2.resize((np.exp(-((d-r)/(larg*.35))**2)*min(.5,abs(f)*.004)).astype(np.float32),(W,H))[:,:,None]; return im
def filer(im,f,cx=W/2,cy=H/2):
    """le flou de zoom"""
    s=cv2.resize(im,(W//2,H//2),interpolation=cv2.INTER_AREA)
    for i in range(5): z=1+f*.5**(i+1); M=np.float32([[z,0,cx/2*(1-z)],[0,z,cy/2*(1-z)]]); s=(s+cv2.warpAffine(s,M,(W//2,H//2),borderMode=cv2.BORDER_REFLECT))*.5
    s=cv2.resize(s,(W,H)); k=np.clip(np.sqrt((XX-cx)**2+(YY-cy)**2)/700,0,1)[:,:,None]; return im*(1-k)+s*k
_gr=[cv2.GaussianBlur(np.random.default_rng(70+i).normal(0,1,(H,W)).astype(np.float32),(0,0),.8) for i in range(5)]
_bord=1-np.clip((np.sqrt(((XX-W/2)/W)**2+((YY-H/2)/H)**2)-.36)/.42,0,1)**1.6
def fini(im,i,expo=1.,con=1.10,sat=1.06,halo=.30,bords=.45,grain=.030,froid=0.,choc=0,blanc=0.,noir=0.,chroma=0.):
    im=np.maximum(im,0)*expo; q=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); q=np.maximum(0,q-.62); q=cv2.GaussianBlur(q,(0,0),5)*.6+cv2.resize(cv2.GaussianBlur(cv2.resize(q,(W//16,H//16),interpolation=cv2.INTER_AREA),(0,0),6),(W//4,H//4))*.8
    if halo: im+=cv2.resize(q,(W,H))*halo*2
    im=np.where(im>.8,.8+.2*np.tanh((im-.8)/.45),im)
    if chroma>0: d=int(round(chroma)); im[:,d:,2]=im[:,:W-d,2].copy(); im[:,:W-d,0]=im[:,d:,0].copy()
    g=im@np.array([.11,.59,.30],np.float32); im=g[:,:,None]+(im-g[:,:,None])*sat; im=(im-.42)*con+.42; im+=np.array([.022,.002,-.016],np.float32)*(1-np.clip(g,0,1))[:,:,None]*1.1; im*=(1-bords*(1-_bord))[:,:,None]
    if choc: # l'instant du choc : deux images en noir et blanc, l'une à l'envers
        v=np.clip((g-.20)*2.6,0,1); v=1-v if choc==1 else v; im=np.repeat(v[:,:,None],3,2)
    im+=(_gr[i%5]*grain*(.55+.6*np.clip(g,0,1)*(1-np.clip(g,0,1))*4*.5))[:,:,None]
    if blanc: im=im*(1-blanc)+blanc
    if noir: im=im*(1-noir)
    return (np.clip(im,0,1)*255+.5).astype(np.uint8)
# --- les textes ---
_T={}
def texte(lignes,taille=118,inter=1.22):
    k=(tuple(map(tuple,lignes)),taille)
    if k in _T: return _T[k]
    while 1:
        f=ImageFont.truetype(POL+'Oswald-variable.ttf',taille); f.set_variation_by_axes([700]); lg=[sum(f.getlength(m) for m,_ in l) for l in lignes]
        if max(lg)<=900: break
        taille-=4
    w=int(max(lg))+80; hh=int(taille*inter*len(lignes))+90; o=Image.new('L',(w,hh),0); im=Image.new('RGB',(w,hh),(255,255,255)); do,d=ImageDraw.Draw(o),ImageDraw.Draw(im)
    for i,l in enumerate(lignes):
        x=(w-lg[i])/2; y=25+i*taille*inter
        for m,c in l: do.text((x,y),m,font=f,fill=255); d.text((x,y),m,font=f,fill=tuple(int(v*255) for v in c[::-1]),stroke_width=4,stroke_fill=tuple(int(v*255) for v in c[::-1])); x+=f.getlength(m)
    a=np.asarray(o).astype(np.float32)/255; r=np.asarray(im)[:,:,::-1].astype(np.float32)/255; omb=np.clip(cv2.GaussianBlur(cv2.dilate(a,np.ones((7,7))),(0,0),9)*1.1,0,.85); _T[k]=(r,a,omb); return _T[k]
def ecrire(img,T,x,y,ech=1.,al=1.):
    r,a,o=T; im=img.astype(np.float32)/255
    if ech!=1: q=lambda v:cv2.resize(v,None,fx=ech,fy=ech,interpolation=cv2.INTER_LINEAR); r,a,o=q(r),q(a),q(o)
    X,Y=int(x-a.shape[1]/2),int(y-a.shape[0]/2); coller(im,np.zeros_like(r),o*al,X,Y+4); coller(im,r,a*al,X,Y); return (im.clip(0,1)*255).astype(np.uint8)
