# chaque case → des plans séparés (personnages détourés, décor rebouché derrière eux, feu), rangés en .npz
import numpy as np, cv2, sys
S=4.976; T=lambda P:(np.array(P,float)*S).astype(np.int32)
def tissu(n): # le grain de la peau, de la pierre et du cuir : il suit le personnage
    r=np.random.default_rng(n); f=lambda s:(lambda x:x/x.std())(cv2.GaussianBlur(r.normal(0,1,(2212,1244)).astype(np.float32),(0,0),s)); return (f(.9)*3.4+f(2.6)*2.4)[:,:,None]
def lit(n):
    g=cv2.imread(f'src/g{n}.png').astype(np.float32); c=cv2.imread(f'src/c{n}.png'); l=cv2.resize(c,(g.shape[1],g.shape[0]),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    a=g*.72+l*.28; a=cv2.resize(a,(1244,2212),interpolation=cv2.INTER_CUBIC); d=a-cv2.GaussianBlur(a,(0,0),1.6); return np.clip(a+.35*d+tissu(n)*(.35+.65*np.clip(a.mean(2)/140,0,1))[:,:,None],0,255)
def net(n): return cv2.resize(cv2.imread(f'src/m{n}.png',0),(1244,2212),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
def poly(P,flou=3):
    m=np.zeros((2212,1244),np.uint8); cv2.fillPoly(m,[T(P)],255); return cv2.GaussianBlur(m,(0,0),flou).astype(np.float32)/255
def chaud(a,b=.42,h=.8): # ce qui brûle : clair et orangé
    x=a/255; return np.clip((x[:,:,2]-b)/(h-b),0,1)*np.clip((x[:,:,2]-x[:,:,0]-.10)/.25,0,1)
def bouche(a,m,r=5,ech=6,grain=3.):
    """le décor deviné derrière un personnage : rempli en petit, lissé, puis grainé"""
    M=(cv2.dilate((m>.04).astype(np.uint8)*255,np.ones((23,23),np.uint8))); h,w=m.shape; s=cv2.resize(a,(w//ech,h//ech),interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8); ms=(cv2.resize(M,(w//ech,h//ech))>10).astype(np.uint8)*255
    P=[(s.astype(np.float32)*(ms==0)[:,:,None],(ms==0).astype(np.float32))]   # le trou se remplit du plus gros au plus fin : aucun pan coupé
    while min(P[-1][1].shape)>2: P.append((cv2.pyrDown(P[-1][0]),cv2.pyrDown(P[-1][1])))
    f=P[-1][0]/np.maximum(P[-1][1],1e-3)[:,:,None]
    for c_,w_ in P[-2::-1]: f=cv2.resize(f,(w_.shape[1],w_.shape[0]),interpolation=cv2.INTER_CUBIC); k_=np.clip(w_,0,1)[:,:,None]; f=c_+f*(1-k_)
    f=cv2.resize(f,(w,h),interpolation=cv2.INTER_CUBIC).astype(np.float32); f=cv2.GaussianBlur(f,(0,0),5); g=np.random.default_rng(1).normal(0,1,(h,w)).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1.3); g=g/g.std()*(2+grain); f+=g[:,:,None]
    k=cv2.GaussianBlur(M.astype(np.float32)/255,(0,0),6)[:,:,None]; k=np.maximum(k,(M>0)[:,:,None]*1.); return a*(1-k)+f*k
def propre(a,m):
    """les bords du personnage sans le reflet du décor : la couleur du dedans tirée vers le bord"""
    d=(m>.92).astype(np.float32); k=cv2.GaussianBlur(a*d[:,:,None],(0,0),5)/np.maximum(cv2.GaussianBlur(d,(0,0),5),1e-3)[:,:,None]; w=np.clip((.92-m)/.5,0,1)[:,:,None]*(cv2.GaussianBlur(d,(0,0),5)>.02)[:,:,None]; return a*(1-w*.8)+k*w*.8
def garde(n,**k): np.savez(f'src/s{n}.npz',**{x:(v.clip(0,255).astype(np.uint8) if v.ndim==3 else (v.clip(0,1)*255).astype(np.uint8)) for x,v in k.items()}); print(n,list(k),flush=True)
E=sys.argv[1:] or list('123456789')
if '1' in E:
    a=lit(1); m=net(1); m=m*(1-poly([(0,0),(250,0),(250,166),(0,166)],2))*(1-poly([(206,150),(250,150),(250,226),(224,206),(207,190)],3))*(1-poly([(226,150),(250,150),(250,262),(241,262),(233,215)],3)); m=np.clip((m-.12)/.7,0,1); g=m*(1-poly([(125,0),(250,0),(250,444),(125,444)],1)); d=m-g; d=np.clip(d,0,1)
    garde(1,a=a,g=g,d=d,fond=bouche(a,m),feu=chaud(a)*poly([(0,280),(130,280),(130,444),(0,444)],20))
if '2' in E:
    a=lit(2); m=net(2); bras=poly([(92,78),(60,76),(35,84),(16,108),(4,140),(5,172),(26,174),(36,146),(48,122),(92,118)],3); poing=poly([(203,222),(243,222),(248,262),(238,279),(213,276),(203,250)],3); f=chaud(a)*poly([(0,15),(88,15),(88,180),(0,180)],10); m=np.maximum.reduce([np.clip((m-.1)/.75,0,1),bras,poing,np.clip(f*1.3,0,1)])
    garde(2,a=a,m=m,fond=bouche(a,m),feu=f)
if '3' in E:
    a=lit(3); n=net(3); g=np.maximum(n*poly([(0,0),(112,0),(112,200),(127,205),(127,264),(112,268),(60,290),(60,444),(0,444)],1.5),poly([(0,198),(40,188),(62,196),(118,206),(126,212),(126,262),(108,266),(60,272),(47,290),(46,380),(38,444),(0,444)],3))
    d=np.maximum(n*poly([(128,140),(160,90),(160,0),(250,0),(250,444),(150,444),(140,300),(124,262),(124,200)],1.5),poly([(232,196),(250,186),(250,444),(184,444),(192,372),(212,362),(222,300),(226,240)],4)); g=np.clip((np.maximum(g,poly([(0,110),(58,100),(77,118),(79,140),(73,158),(61,180),(40,188),(0,190)],3))-.1)/.75,0,1); d=np.clip((np.maximum(d,poly([(194,102),(216,62),(250,52),(250,182),(226,180),(213,166),(204,142),(197,124)],3))-.1)/.75,0,1)
    garde(3,a=a,g=g,d=d,fond=bouche(a,np.maximum(g,d)),feu=chaud(a,.45)*poly([(0,185),(132,185),(132,285),(0,285)],8))
if '4' in E:
    a=lit(4); m=np.clip((net(4)-.1)/.7,0,1); m=np.maximum(m*(1-poly([(95,60),(140,60),(140,115),(95,115)],3)),poly([(56,146),(72,140),(82,150),(84,168),(70,176),(58,164)],3)); m=np.maximum(m,poly([(62,166),(86,162),(102,182),(106,202),(86,214),(66,196)],3)); garde(4,a=a,m=m,fond=bouche(a,m,grain=5))
if '5' in E:
    a=lit(5); m=np.clip((net(5)-.1)/.7,0,1); m=np.maximum.reduce([m,poly([(190,172),(206,186),(216,230),(240,300),(250,340),(250,376),(233,370),(215,325),(196,300),(190,230)],4),poly([(62,330),(198,330),(226,392),(236,444),(12,444),(40,392)],5)]); garde(5,a=a,m=m,fond=bouche(a,m),feu=chaud(a,.3,.75)*(1-m*.9))
if '6' in E:
    a=lit(6); m=np.clip((net(6)-.08)/.7,0,1)*(1-poly([(0,0),(250,0),(250,58),(0,58)],3))*(1-poly([(0,0),(52,0),(52,118),(0,124)],3)); m=np.maximum(m,poly([(104,242),(186,236),(250,284),(250,444),(0,444),(0,332),(62,296)],4)); ecl=np.clip((a.mean(2)/255-.62)/.3,0,1)*poly([(40,0),(250,0),(250,74),(115,68),(40,60)],6)
    garde(6,a=a,m=m,fond=bouche(a,np.maximum(m,cv2.GaussianBlur((ecl>.15).astype(np.float32),(0,0),5)*2)),eclair=ecl)
if '7' in E: a=lit(7); q=np.zeros((2212,1244),np.uint8); cv2.rectangle(q,(int(42*S),int(226*S)),(int(216*S),int(252*S)),255,-1); cv2.ellipse(q,(int(128*S),int(238*S)),(int(42*S),int(46*S)),0,0,360,255,-1); garde(7,a=a,nu=bouche(a*np.array([.9,.9,.9]),q/255.))
if '8' in E: a=lit(8); q=np.zeros((2212,1244),np.uint8); cv2.circle(q,(int(125*S),int(207*S)),880,255,-1); f=bouche(a,q/255.,ech=4); r=np.random.default_rng(8); b=sum(cv2.resize(r.normal(0,1,(2212//k,1244//k)).astype(np.float32),(1244,2212),interpolation=cv2.INTER_CUBIC)*w for k,w in ((90,3),(28,3),(9,5),(3,7))); k=cv2.GaussianBlur((q/255.).astype(np.float32),(0,0),40); garde(8,a=a,sol=f+(b*k)[:,:,None])
if '9' in E: a=lit(9); m=np.clip((net(9)-.1)/.7,0,1); garde(9,a=a,m=m,fond=bouche(a,m,grain=2))
