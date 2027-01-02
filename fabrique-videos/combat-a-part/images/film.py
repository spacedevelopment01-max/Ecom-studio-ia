# « Braise contre Givre » : les prises, calées sur les temps (150 par minute, un temps = 0,4 s)
import sys; sys.path.insert(0,'.')
from moteur import *
B=.4; FPS=30; L=lambda x,y:(x*S,y*S); ORANGE=(.10,.50,1.); BLEU=(1.,.74,.42); BLANC=(1.,1.,1.)
C=(127*S,235*S)   # le contact du poing et de la main (case 3)
_P={}
def P(nom,f):
    if nom not in _P: _P[nom]=f()
    return _P[nom]
mont=lambda f,u,v,br_=.35:(petit(f)*(u+np.abs(u or v)*br_*BRUIT[1]),petit(f)*(v*(1+.35*BRUIT[2])+abs(v)*br_*BRUIT[0]))
def rayon(m,cx,cy,v):
    y,x=np.mgrid[0:SH//4,0:SW//4].astype(np.float32); dx,dy=x*4-cx,y*4-cy; d=np.sqrt(dx*dx+dy*dy)+40; return (m*dx/d*v).astype(np.float32),(m*dy/d*v).astype(np.float32)
def ciel(a,bas=1300):
    g=cv2.GaussianBlur(a,(0,0),6); m=np.clip((g[:,:,0]-g[:,:,2]+.045)/.05,0,1); y=np.arange(SH)[:,None]; m=cv2.erode((m*np.clip((bas-y)/120,0,1)).astype(np.float32),np.ones((31,31),np.uint8)); return cv2.GaussianBlur(m,(0,0),11)
def base(c,pl,t,**k): return pl.rendre(c,t,**k)
def secoue(u,f,d=.35): a=f*pic(u,d); return a*math.sin(u*71),a*math.cos(u*57)
def chaleur(im,x,y,r,f,col=(.06,.24,.62)): lueur(im,x,y,r,col,f)

# 1. la charge
def charge(t,d,i):
    z=scene('2'); u=t/d; fo=P('2f',lambda:Plan(z['fond'],p=.30,rampe=.6,hor=1250,flux=rayon(petit(np.clip((np.arange(SH)[:,None]-950)/500,0,1)*np.ones((SH,SW))).astype(np.float32),690,1900,170),T=.8)); pe=P('2p',lambda:Plan(z['a'],z['m'],p=1.,flux=mont(z['feu'],90,-520),T=.34))
    pas_=abs(math.sin(math.pi*t/.4)); kx,ky=secoue(t%.4,9,.2); c=cam(630,1010,1.03,dz=.10*u+.30*u**3,dx=30*(u-.5),dy=-20*u,rot=.014*math.sin(t*7.8),sx=kx,sy=ky); im=fo.rendre(c,t); Lm=Lum()
    for k in range(9): a=(t*1.6+h(k))%1; X,Y,e=ecran(c,.5,(h(k+20)*1.3-.15)*SW,(.86+.10*h(k+30))*SH); fumee(im,X,Y-80*a,(420+500*a)*(1+u*.6),a,k,(.44,.54,.64),.45)
    sur(im,pe.rendre(c,t,oy=-26*pas_,rot=.016*math.sin(t*7.8+1),ech=1+.10*u,piv=(640,1900)))
    X,Y,_=ecran(c,1,15*S,150*S); chaleur(im,X,Y,420,.5*(1+.3*br(t*9)))
    for k,t0 in enumerate((-.25,.05,.45)): gerbe(im,c,t,t0,L(140,402),26,1500,1.15,(0,-1),22,1500,k*100,av=1.1); 
    for k in range(5): a=(t*1.9+h(k+70))%1; X,Y,e=ecran(c,1.1,(.1+.85*h(k+40))*SW,SH*.97); fumee(im,X,Y-120*a,(500+500*a)*(1+u),a,k+60,(.42,.52,.62),.55)
    braises(Lm,t,46,g=3,vit=(260,-520)); Lm.poser(im); im=filer(im,.05+.20*u*u,W*.52,H*.28); return im,dict(expo=1.06+.1*u,chroma=1+2*u)
# 2. le poing arrêté
def scene3(c,t,ogx=0,ogy=0,rg=0,odx=0,ody=0,lave=1.,gele=0.,g=True):
    z=scene('3'); fo=P('3f',lambda:Plan(z['fond'],p=.25)); ga=P('3g',lambda:Plan(z['a'],z['g'],p=.9,flux=mont(z['feu'],130,-60,.6),T=.30)); dr=P('3d',lambda:Plan(z['a'],z['d'],p=1.)); im=fo.rendre(c,t,ech=1.02+.10*t,piv=C)
    if g:
        r=ga.rendre(c,t,ox=ogx,oy=ogy,rot=rg,piv=(0,1300))
        if lave!=1: q=np.clip((r[:,:,2:3]-.55)*3,0,1); r[:,:,:3]*=1+q*(lave-1)
        if gele: gr=r[:,:,:3]@np.array([.2,.5,.3],np.float32); r[:,:,:3]=r[:,:,:3]*(1-gele)+gr[:,:,None]*np.array([1.25,1.05,.85],np.float32)*gele
        sur(im,r)
    sur(im,dr.rendre(c,t,ox=odx,oy=ody,piv=(1244,1500))); return im
def arret(t,d,i):
    tc=.10; u=t-tc; kx,ky=secoue(u,30,.45); c=cam(622,1060,1.06,dz=.10*pic(u,.5)+.05*t/d,dx=-34+56*t/d,rot=.012*math.sin(t*2)+.02*pic(u,.3),sx=kx,sy=ky); og=-760*(1-out(t/tc))**1. if u<0 else 7*math.sin(t*63)*min(1,u*2)
    im=scene3(c,t,og,0 if u>0 else 30,0 if u>0 else -.05,18*pic(u,.35)+3*math.sin(t*59),0,1+.55*pic(u,.5)+.22*br(t*11)); Lm=Lum(); X,Y,e=ecran(c,.95,*C)
    if u>=0:
        lueur(im,X,Y,260,(.35,.62,1.),1.1*pic(u,.35)+.30+.1*br(t*13)); etincelles(Lm,c,t,tc,C,150,2600,3.14,coul=(.22,.60,1.),vie=.8,g=5); etincelles(Lm,c,t,tc+.30,C,60,1700,1.3,(.2,-1),(.3,.65,1.),.6,400)
        gerbe(im,c,t,tc,C,34,1500,3.14,(0,-1),15,500,300,glace=True,lent=(.12,.35)); gerbe(im,c,t,tc+.02,C,14,1100,1.2,(1,-.6),26,300,700,glace=True,lent=(.12,.30),av=1.15); im=onde(im,X,Y,60+2300*u,46*pic(u,.5))
    braises(Lm,t,26,g=9,vit=(90,-170)); Lm.poser(im); return im,dict(choc=1 if 0<=u<.034 else 2 if .034<=u<.067 else 0,chroma=5*pic(u,.3),expo=1+.25*pic(u,.2))
# 3-4. les regards
def regard_b(t,d,i,rayons=0):
    z=scene('3b'); fo=P('3bf',lambda:Plan(z['fond'],p=.2)); g=P('3bg',lambda:Plan(z['a'],np.clip(z['g']+z['d'],0,1),p=1.,flux=mont(z['feu'],150,-80,.6),T=.3)); u=t/d; c=cam(640,1090-20*u,1.10,dz=.10*out(u)+.03*u,dx=-70+60*u,rot=-.02+.02*u,sx=rayons*6*math.sin(t*67),sy=rayons*6*math.cos(t*59)); im=fo.rendre(c,t); r=g.rendre(c,t); v=.5+.5*br(t*7)
    r[:,:,:3]*=(1+.16*v*np.clip((YY/H-.35)*1.5,0,1))[:,:,None]; sur(im,r); X,Y,_=ecran(c,1,*L(139,196)); f=pas(.10,.5,t); lueur(im,X,Y,42,(.10,.45,1.),.9*f*(1+.25*br(t*19))); lueur(im,X,Y,150,(.05,.26,.75),.45*f); chaleur(im,W*.4,H*1.02,620,.34+.16*v); Lm=Lum(); braises(Lm,t,54,g=30,vit=(150,-420),taille=4)
    if rayons: lueur(im,W*1.02,H*.55,900,(.45,.62,1.),.55+.15*math.sin(t*50),.7)
    Lm.trait((X-70*f)/2,Y/2,(X+50*f)/2,Y/2,(.1,.4,.9),1.2); Lm.poser(im); return im,dict(expo=1.05,chroma=1)
def regard_g(t,d,i,rayons=0):
    z=scene('3c'); fo=P('3cf',lambda:Plan(z['fond'],p=.2)); on=lambda x,y,t:(0*x,np.clip((1150-x)/900,0,1)*np.clip((1700-y)/500,0,1)*np.clip((y-200)/300,0,1)*9*np.sin(t*7+x*.012)); g=P('3cg',lambda:Plan(z['a'],z['d'],p=1.,onde=on)); u=t/d; c=cam(640,1080+18*u,1.10,dz=.10*out(u)+.03*u,dx=70-60*u,rot=.02-.02*u,sx=rayons*6*math.sin(t*67),sy=rayons*6*math.cos(t*59)); im=fo.rendre(c,t); sur(im,g.rendre(c,t)); X,Y,_=ecran(c,1,*L(142,224)); f=pas(.10,.5,t); lueur(im,X,Y,40,(1.,.72,.30),.9*f*(1+.2*br(t*17))); lueur(im,X,Y,150,(.75,.42,.12),.45*f); lueur(im,W*.3,H*.9,700,(.34,.20,.07),.55)
    for k in range(4): a=(t*.9+k*.25)%1; X2,Y2,_=ecran(c,1,*L(150,330)); fumee(im,X2-210*a-20,Y2+24*a,110+330*a,a,k+5,(.86,.80,.74),.22*(1-rayons))
    Lm=Lum(); braises(Lm,t,60,(.95,.85,.75),60,(-210,170),taille=3)
    if rayons: lueur(im,-W*.02,H*.55,900,(1.,.72,.50),.55+.15*math.sin(t*50),.7)
    Lm.poser(im,.5); return im,dict(expo=1.05,chroma=1,sat=.98)
# 5. le face-à-face, puis ils s'élancent
def face(t,d,i):
    z=scene('1'); fo=P('1f',lambda:Plan(z['fond'],p=.12,rampe=.75,hor=1180,flux=(lambda a,b:(a[0]+b[0],a[1]+b[1]))(mont(ciel(z['a'],1250),75,0,.25),mont(z['feu']*(np.arange(SH)[:,None]>1400),30,-150,.5)),T=1.1)); cape=lambda x,y,t:(np.clip((x-1020)/180,0,1)*np.clip((y-1000)/500,0,1)*20*np.sin(t*6.5-y*.010),np.clip((x-1020)/180,0,1)*6*np.sin(t*5-x*.02)); pan=lambda x,y,t:(np.clip((y-1230)/200,0,1)*np.clip((1560-y)/150,0,1)*8*np.sin(t*7+y*.02),0*y); g=P('1g',lambda:Plan(z['a'],z['g'],p=.55,onde=pan)); q=P('1d',lambda:Plan(z['a'],z['d'],p=.55,onde=cape)); u=t/d; t1=1.18; v=max(0,t-t1); e=v*v*2150; c=cam(622,1160,1.04,dz=.22*ease(u)+.9*v*v,dx=-80+150*u,dy=60*(1-u),rot=-.012+.02*u); ec=max(pic(t-.35,.25),.7*pic(t-.50,.18)) if t>=.35 else 0
    im=fo.rendre(c,t); im*=1+.5*ec*np.clip((1250-YY*1.15)/900,0,1)[:,:,None]; fl=.5+.5*br(t*8); X,Y,_=ecran(c,.6,*L(45,338)); lueur(im,X,Y,300,(.05,.26,.72),.20+.22*fl,1.5); X,Y,_=ecran(c,.6,*L(212,338)); lueur(im,X,Y,300,(.50,.30,.10),.30,1.5); Lm=Lum()
    if t>=.35 and t<.62: eclair(Lm,W*.60,-20,W*.47,H*.42,int((t-.35)*16)*3.1+2,f=ec*1.2,e=5)
    sur(im,g.rendre(c,t,ox=e,rot=.10*min(1,v*5),piv=(290,1640))); sur(im,q.rendre(c,t,ox=-e,rot=-.10*min(1,v*5),piv=(1040,1640)))
    for s,x0,co in ((1,300,(.40,.50,.62)),(-1,1030,(.74,.66,.58))):
        for k in range(14):
            a=(v-k*.022)/.5
            if v>0 and 0<a<1: w=k*.022; X,Y,e2=ecran(c,.6,x0+s*w*w*2150,1640-h(k)*420*(k<8)); fumee(im,X,Y-60*a,330+460*a,a,k+s*7,co,.75)
    for k in range(7): a=(t*.35+h(k))%1; X,Y,_=ecran(c,.9,(h(k+3)*1.5-.25+.12*t)*SW,SH*(.80+.16*h(k+5))); fumee(im,X,Y,620+300*a,a,k+40,(.34,.37,.42),.20)
    braises(Lm,t,30,g=77,vit=(120,-200),zone=(0,H*.45,W*.55,H)); braises(Lm,t,24,(.95,.85,.7),99,(-120,120),zone=(W*.5,H*.3,W,H*.95),taille=2.4); Lm.poser(im,.8); return im,dict(expo=1.10,chroma=6*min(1,v*3))
# 6-7. inserts
def cri(t,d,i,rayons=0):
    z=scene('2b'); fo=P('2bf',lambda:Plan(z['fond'],p=.2)); g=P('2bg',lambda:Plan(z['a'],z['m'],p=1.,flux=mont(z['feu'],60,-420),T=.3)); u=t/d; c=cam(640,1000,1.10,dz=.05+.30*u*u,rot=.03*(1-2*u),dx=-30+50*u,sx=8*math.sin(t*61),sy=8*math.cos(t*53)); im=fo.rendre(c,t); sur(im,g.rendre(c,t,ech=1+.02*math.sin(t*40))); Lm=Lum()
    for x in (130,176): X,Y,_=ecran(c,1,*L(x+2,164-(x-130)*.03)); lueur(im,X,Y,34,(.14,.50,1.),.9+.3*br(t*21)); lueur(im,X,Y,120,(.05,.25,.75),.4)
    lueur(im,W*(1.02 if rayons else -.02),H*.6,800,(.30,.55,1.) if rayons else (.06,.28,.75),.7+.2*math.sin(t*47),.75); braises(Lm,t,60,g=130,vit=(380,-700),taille=4); Lm.poser(im); im=filer(im,.03+.07*u,W*.5,H*.36); return im,dict(expo=1.06,chroma=2)
def pied(t,d,i):
    z=scene('2c'); tc=.10; u=t-tc; fo=P('2cf',lambda:Plan(z['fond'],p=.3,rampe=.5,hor=1500)); g=P('2cg',lambda:Plan(z['a'],z['m'],p=1.)); kx,ky=secoue(u,38,.4); c=cam(622,1160,1.07,dz=.05+.10*pic(u,.4),sx=kx,sy=ky,rot=.02); im=fo.rendre(c,t)
    for k in range(6): a=born(u*1.5-.05*h(k)); X,Y,_=ecran(c,.6,(h(k+2)*1.2-.1)*SW,1780); u>0 and fumee(im,X,Y-160*a,300+900*out(a),a*.8,k,(.44,.54,.64),.7)
    sur(im,g.rendre(c,t,oy=-430*(1-out(t/tc)) if u<0 else 0,piv=(700,1800))); o=L(150,395)
    if u>0: gerbe(im,c,t,tc,o,54,2600,1.25,(0,-1),30,2200,900,av=1.15); X,Y,_=ecran(c,1,*o); im=onde(im,X,Y,2600*u,40*pic(u,.4))
    for k in range(8): a=born(u*1.8-.03*k); s=-1 if k%2 else 1; X,Y,_=ecran(c,1.1,o[0]+s*(120+900*out(a)*(.4+.6*h(k))),o[1]+60); u>0 and fumee(im,X,Y-180*a,260+820*a,a*.85,k+20,(.42,.52,.63),.75)
    Lm=Lum(); u>0 and etincelles(Lm,c,t,tc,o,70,2400,1.4,coul=(.2,.55,1.),g=40); Lm.poser(im); return im,dict(expo=1.04+.3*pic(u,.15),chroma=5*pic(u,.3))
# 8. la glace répond
def riposte(t,d,i):
    tc=.40; u=t-tc; ch=pas(0,tc,t); kx,ky=secoue(u,42,.5); c=cam(600+40*max(0,u),1130,1.62-.34*out(u/.3) if u>0 else 1.62+.10*ch,dz=.02,rot=-.03+.05*out(u/.4)*(u>0),sx=kx+5*ch*math.sin(t*80)*(u<0),sy=ky+5*ch*math.cos(t*73)*(u<0)); v=max(0,u-.05)
    im=scene3(c,t,-2600*v-900*v*v,-380*v+900*v*v,-.9*v,-34*ch*(u<0)-50*out(u/.1)*(u>0),0,1-.7*ch if u<0 else .5,.9*ch if u<0 else .85); Lm=Lum(); X,Y,e=ecran(c,.95,*C)
    if u<0: lueur(im,X,Y,120+260*ch,(1.,.80,.52),.25+1.2*ch**2); etincelles(Lm,c,t,0,C,60,900,3.14,coul=(1.,.85,.6),vie=.4,g=70); [eclair(Lm,X,Y,X+math.cos(a)*330*ch,Y+math.sin(a)*330*ch,int(t*20)+a,f=ch) for a in (2.4,3.3,4.1,5.2)]
    else:
        lueur(im,X,Y,520,(1.,.86,.66),1.7*pic(u,.3)); gerbe(im,c,t,tc,C,60,3000,.75,(-1,-.15),26,300,1300,glace=True,lent=(.10,.5),av=1.2); gerbe(im,c,t,tc,C,40,2000,3.14,(0,-1),16,600,1700,glace=True,lent=(.10,.5))
        for k in range(10): a=born(u*1.5-.02*k); an=math.pi+(h(k)-.5)*1.9; r=1500*out(a)*(.3+.7*h(k+3)); fumee(im,X+math.cos(an)*r,Y+math.sin(an)*r,240+900*a,a*.8,k+11,(.98,.88,.80),.6)
        etincelles(Lm,c,t,tc,C,160,3600,1.2,(-1,-.1),(1.,.85,.62),.7,55); im=onde(im,X,Y,60+2600*u,60*pic(u,.5))
    Lm.poser(im); return im,dict(choc=2 if 0<=u<.034 else 1 if .034<=u<.067 else 0,chroma=6*pic(u,.3),expo=1+.3*pic(u,.2),froid=1)
# 9-10. la colonne
def colonne(t,d,i):
    z=scene('4'); tc=.12; u=t-tc; o=L(78,178); fo=P('4f',lambda:Plan(z['fond'],p=.45,rampe=.35,hor=1500)); ec=lambda x,y,t:(np.clip((x-700)/250,0,1)*np.clip((1300-y)/150,0,1)*6*np.sin(t*9+x*.01),np.clip((x-700)/300,0,1)*np.clip((1330-y)/200,0,1)*24*np.sin(t*8-x*.011)); g=P('4g',lambda:Plan(z['a'],z['m'],p=.9,onde=ec)); kx,ky=secoue(u,46,.6); c=cam(622,1040,1.06,dz=.16*pic(u,.5)+.10*max(0,u),dx=70-120*t/d,dy=-30,rot=-.05+.05*t/d,sx=kx,sy=ky); w=max(0,u); im=fo.rendre(c,t,ech=1+.05*out(w*1.2)+.02*w,piv=(300,1100)); Lm=Lum()
    for k in range(9): a=born(w*.9-.02*k); X,Y,_=ecran(c,.5,o[0]+(h(k)-.35)*900*out(a*2),o[1]+(h(k+9)-.5)*900*out(a*2)); u>0 and fumee(im,X,Y-50*a,360+760*out(a*1.6),.1+a*.7,k+3,(.46,.56,.66),.62)
    ox,oy=((1500*(1-t/tc)**.9,260*(1-t/tc)) if u<0 else (-14*out(u/.12)+6*w,22*w*w+10*w)); sur(im,g.rendre(c,t,ox=ox,oy=oy,rot=(-.35*(1-t/tc) if u<0 else .035*w),piv=(500,980)))
    if u>0:
        gerbe(im,c,t,tc,o,46,2600,2.6,(.5,-.5),34,900,2100,lent=(.13,.16),av=1.2); gerbe(im,c,t,tc,o,60,1900,3.14,(0,-1),15,700,2600,lent=(.13,.2)); etincelles(Lm,c,t,tc,o,110,3000,3.14,coul=(.25,.6,1.),vie=.7,g=88); X,Y,_=ecran(c,.9,*o); im=onde(im,X,Y,60+2600*u,62*pic(u,.5))
    for k in range(5): a=(t*.4+h(k+4))%1; X,Y,_=ecran(c,1.1,h(k+6)*SW,SH*.98); fumee(im,X,Y-60*a,600+300*a,a,k+90,(.42,.52,.62),.45)
    Lm.poser(im); return im,dict(choc=1 if 0<=u<.034 else 2 if .034<=u<.067 else 0,chroma=6*pic(u,.35),expo=1.06+.3*pic(u,.2))
def assomme(t,d,i):
    z=scene('4b'); u=t/d; fo=P('4bf',lambda:Plan(z['fond'],p=.5)); g=P('4bg',lambda:Plan(z['a'],z['m'],p=1.)); c=cam(622,1080,1.08,dz=.10*u,dx=50-90*u,rot=.05-.03*u); im=fo.rendre(c,t); sur(im,g.rendre(c,t,oy=14*u,rot=.014*u,piv=(600,1200))); Lm=Lum()
    for k in range(16): a=h(k)*.9; v=t-a*.5; x=(.1+.85*h(k+2))*SW; y=-200+(h(k+4)*900)+900*(t+.1)+1500*t*t*h(k+8); X,Y,e=ecran(c,.6+.8*h(k+6),x,y); pierre(im,X,Y,10+34*h(k+7)**2,k*3.3,t*(3+5*h(k)),flou=5 if h(k+7)>.8 else 0)
    for k in range(7): a=(t*.5+h(k+14))%1; X,Y,_=ecran(c,1,h(k+16)*SW,SH*(.3+.7*h(k+18))); fumee(im,X,Y-40*a,560+420*a,a,k+33,(.46,.56,.66),.40)
    f=pas(.35,.75,t); rr=np.clip((im[:,:,2]-im[:,:,0]-.22)*3,0,1)*np.clip((im[:,:,2]-.45)*3,0,1); im+=(rr*(.15+.5*f)*(1+.4*br(t*12)))[:,:,None]*np.array([.05,.30,.9],np.float32); braises(Lm,t,18+int(40*f),g=41,vit=(60,-260),taille=3); Lm.poser(im); return im,dict(expo=.98,sat=1.)
def calme(t,d,i):
    z=scene('1b'); u=t/d; cape=lambda x,y,t:(np.clip((x-760)/300,0,1)*np.clip((y-700)/700,0,1)*30*np.sin(t*6-y*.006),np.clip((x-760)/300,0,1)*10*np.sin(t*5-x*.01)); fo=P('1bf',lambda:Plan(z['fond'],p=.2,rampe=.6,hor=1500,flux=mont(ciel(z['a'],1100),60,0,.2),T=1.2)); g=P('1bg',lambda:Plan(z['a'],z['d'],p=.9,onde=cape)); c=cam(600,1130,1.06,dz=.12*u,dx=-60+70*u,rot=-.02+.015*u); im=fo.rendre(c,t); sur(im,g.rendre(c,t)); X,Y,_=ecran(c,.9,*L(101,109)); lueur(im,X,Y,20,(1.,.75,.35),.8*pas(.1,.4,t)); lueur(im,X,H*.95,620,(.45,.28,.10),.5); Lm=Lum()
    for k in range(6): a=(t*.35+h(k+1))%1; X,Y,_=ecran(c,1,(h(k+2)*1.3-.15-.2*t)*SW,SH*.96); fumee(im,X,Y-40*a,560+300*a,a,k+50,(.80,.70,.62),.35)
    braises(Lm,t,80,(1.,.9,.8),150,(-420,120),taille=3); Lm.poser(im,.5); return im,dict(expo=1.10,sat=.96)
# 11-12. Braise explose
def sombre(t,d,i):
    z=scene('5b'); fo=P('5bf',lambda:Plan(z['fond'],p=.3,flux=mont(np.ones((SH,SW),np.float32),40,-620),T=.34)); g=P('5bg',lambda:Plan(z['a'],z['m'],p=1.)); f=pas(.16,.34,t)*(.75+.35*br(t*23)); c=cam(622,1060,1.08,dz=.14*t/d,rot=-.02,sx=9*f*math.sin(t*66),sy=9*f*math.cos(t*58)); im=fo.rendre(c,t); im*=.05+1.0*f; r=g.rendre(c,t); r[:,:,:3]*=.20+.85*f; sur(im,r); Lm=Lum(); braises(Lm,t,50,g=160,vit=(40,-700),taille=4); Lm.poser(im); return im,dict(expo=1.05,chroma=2*f)
def brasier(t,d,i):
    z=scene('5'); u=t/d; kx,ky=secoue(t,40,.7); tr=6*min(1,t*3); fo=P('5f',lambda:Plan(z['fond'],p=.25,flux=mont(np.ones((SH,SW),np.float32),30,-760,.45),T=.36)); feu=P('5x',lambda:Plan(z['a']*(z['feu'][:,:,None]**.7),p=.5,flux=mont(np.ones((SH,SW),np.float32),-40,-980,.5),T=.27)); g=P('5g',lambda:Plan(z['a'],z['m'],p=1.)); c=cam(622,1120,1.20-.16*out(u),dz=.05*u,dx=-40+70*u,dy=30-60*u,rot=.03-.05*u,sx=kx+tr*math.sin(t*69),sy=ky+tr*math.cos(t*61)); v=1+.16*br(t*13)
    im=fo.rendre(c,t)*(.80*v); im+=feu.rendre(c,t)*.38*v; r=g.rendre(c,t,ech=1+.006*math.sin(t*50),piv=(640,2212)); q=np.clip((r[:,:,2]-r[:,:,0]-.30)*3,0,1)*np.clip((r[:,:,2]-.5)*3,0,1); r[:,:,:3]+=(q*(.25+.35*(v-1)*5))[:,:,None]*np.array([.06,.34,1.],np.float32)*r[:,:,3:4]; sur(im,r); Lm=Lum()
    for k in range(20): y=1.15-((t*(.35+.5*h(k+1))+h(k))%1.3); X,Y,e=ecran(c,.5+.9*h(k+2),(h(k+3)*1.1-.05)*SW,y*SH); (h(k+3)<.26 or h(k+3)>.74) and pierre(im,X,Y,14+48*h(k+4)**2,k*5.1,t*(1+2*h(k+5)),(.16,.19,.24),lum=(0,.9,.4),chaud=(.05,.35,1.),flou=4 if h(k+2)>.8 else 0)
    etincelles(Lm,c,t,0,L(125,260),160,3200,3.14,coul=(.22,.6,1.),vie=.9,g=210,p=.6); braises(Lm,t,120,g=170,vit=(60,-1100),taille=5); X,Y,_=ecran(c,.6,*L(125,250)); lueur(im,X,Y,700,(.20,.50,1.),.9*pic(t,.5)); im=onde(im,X,Y,2400*t,55*pic(t,.5)); Lm.poser(im); return im,dict(blanc=.9*pic(t,.10),chroma=4*pic(t,.5)+1,expo=1.02,halo=.36)
# 13-14. Givre
def reveil(t,d,i):
    z=scene('6b'); u=t/d; f=pas(.22,.40,t); hx=lambda x,y,t:(np.clip((560-x)/500,0,1)*5*np.sin(t*6+y*.01),np.clip((620-x)/560,0,1)*np.clip((1500-y)/400,0,1)*15*np.sin(t*7+x*.012)+np.clip((500-y)/400,0,1)*8*np.sin(t*6.5+x*.01)); g=P('6bg',lambda:Plan(z['a'],p=1.,onde=hx)); tr=7*f; c=cam(640,1010,1.12,dz=.10*out(u)+.10*f*u,rot=.02-.02*u,sx=tr*math.sin(t*64),sy=tr*math.cos(t*55)); im=g.rendre(c,t); im*=.42+.66*f+.10*br(t*25)*f; Lm=Lum()
    for x in (128,221): X,Y,_=ecran(c,1,*L(x,232)); lueur(im,X,Y,44,(1.,.95,.85),(1.2+.3*br(t*22))*f,1.5); lueur(im,X,Y,190,(.85,.50,.18),.42*f); Lm.trait((X-260*f)/2,Y/2,(X+260*f)/2,Y/2,(.95,.75,.5),2*f+.01)
    for x in (128,221):
        if f<.3: X,Y,_=ecran(c,1,*L(x,232)); im[max(0,int(Y-26)):int(Y+26),max(0,int(X-62)):int(X+62)]*=.55+.45*f/.3
    braises(Lm,t,60,(1.,.9,.8),190,(-300,60),taille=3); Lm.poser(im); return im,dict(expo=1.05,sat=.98,chroma=3*f)
def givre(t,d,i):
    z=scene('6'); u=t/d; kx,ky=secoue(t,40,.7); tr=6; hx=lambda x,y,t:(np.clip((560-x)/400,0,1)*np.clip((1330-y)/200,0,1)*9*np.sin(t*7+y*.012),np.clip((600-x)/500,0,1)*np.clip((1330-y)/200,0,1)*24*np.sin(t*8+x*.011)+np.clip((760-y)/300,0,1)*np.clip((y-300)/200,0,1)*7*np.sin(t*7+x*.012)); fo=P('6f',lambda:Plan(z['fond'],p=.35,flux=mont(ciel(z['a'],480),120,0,.3),T=.9)); g=P('6g',lambda:Plan(z['a'],z['m'],p=1.,onde=hx)); c=cam(622,1110,1.20-.15*out(u),dz=.05*u,dx=50-80*u,rot=-.03+.04*u,sx=kx+tr*math.sin(t*69),sy=ky+tr*math.cos(t*61)); ecl=0
    for t0 in (0,.35,.62,1.0,1.28): ecl=max(ecl,pic(t-t0,.16))
    im=fo.rendre(c,t)*(.85+.8*ecl); Lm=Lum()
    for k,(x0,y0,x1,y1) in enumerate(((W*.30,-20,W*.02,H*.34),(W*.22,-20,W*.52,H*.20),(W*.95,-20,W*.70,H*.26),(W*.80,-20,W*1.0,H*.40))):
        if ecl>.12 and h(int(t*12)+k*9)>.35: eclair(Lm,x0,y0,x1,y1,int(t*15)*1.7+k*11,f=ecl*1.3,e=6,branches=3)
    for k in range(9): # des pointes de glace qui jaillissent derrière lui
        x=(.02+.96*k/8)*SW; t0=.05+.25*h(k+2); v=out((t-t0)/.22); hh=(700+700*h(k+3))*v; l=70+60*h(k+4); X,Y,e=ecran(c,.45,x,1500); w=(h(k+6)-.5)*.5+(k-4)*.07
        if v>0 and abs(k-4.4)>1.3: p0=np.array([[X-l*e,Y],[X+l*e*.15,Y],[X+math.sin(w)*hh*e,Y-math.cos(w)*hh*e]],np.int32); p1=np.array([[X+l*e*.15,Y],[X+l*e,Y],[X+math.sin(w)*hh*e,Y-math.cos(w)*hh*e]],np.int32); q=np.zeros((H//2,W//2),np.uint8); q2=q.copy(); cv2.fillPoly(q,[p0//2],255,cv2.LINE_AA); cv2.fillPoly(q2,[p1//2],255,cv2.LINE_AA); A=cv2.resize(q,(W,H)).astype(np.float32)/255; A2=cv2.resize(q2,(W,H)).astype(np.float32)/255; n=cv2.resize(BRUIT[0][:480,:270],(W,H)); gr=np.clip((Y-YY)/max(1,hh*e),0,1); im=im*(1-.62*A[:,:,None])+(.62*A*(.34+.5*gr+.10*n))[:,:,None]*np.array([1.,.82,.66],np.float32); im=im*(1-.62*A2[:,:,None])+(.62*A2*(.55+.5*gr+.10*n))[:,:,None]*np.array([1.,.88,.76],np.float32)
    r=g.rendre(c,t); r[:,:,:3]*=1+.35*ecl; sur(im,r)
    for x in (142,182): X,Y,_=ecran(c,1,*L(x-4,198)); lueur(im,X,Y,24,(1.,.95,.85),.9+.3*br(t*22),1.5); lueur(im,X,Y,110,(.85,.50,.18),.30)
    gerbe(im,c,t,0,L(125,300),50,2600,3.14,(0,-1),24,200,3100,glace=True,lent=(.16,.25),av=1.2,p=.8); etincelles(Lm,c,t,0,L(125,250),140,3000,3.14,coul=(1.,.85,.62),vie=.9,g=230,p=.6); braises(Lm,t,110,(1.,.92,.82),240,(-760,-160),taille=3.5); X,Y,_=ecran(c,.6,*L(125,250)); im=onde(im,X,Y,2400*t,55*pic(t,.5)); Lm.poser(im,.8); return im,dict(blanc=.9*pic(t,.10),chroma=4*pic(t,.5)+1,expo=1.04)
# 15-19. les deux rayons
def rayons(t,d,i,gros=0):
    z=scene('7'); u=t/d; a=z['a']; nu=z['nu']; lu=P('7l',lambda:np.clip(a-nu,0,1)); fo=P('7f',lambda:Plan(nu,p=.15,rampe=.8,hor=1260,flux=mont(ciel(a,1150),95,0,.3),T=1.)); cx=P('7x',lambda:np.clip((np.arange(SW)-(128*S))/60,-1,1)[None,:]*np.ones((SH,1))); ra=P('7r',lambda:Plan(lu,p=.35,flux=(petit((-cx*1500).astype(np.float32)),petit((60*np.ones((SH,SW))).astype(np.float32))*BRUIT[0]),T=.16)); tc=.13; v=t-tc; tr=(4+10*u)*(v>0); kx,ky=secoue(v,34,.5); c=cam(622+10*u,1190,1.02+.55*gros+(.62*pas(.8,1.6,t) if not gros else .5*u),dz=.10*u,dx=-60+90*u,rot=.012*math.sin(t*1.7),sx=kx+tr*math.sin(t*69),sy=ky+tr*math.cos(t*57)); im=fo.rendre(c,t); Lm=Lum(); pu=20*math.sin(t*5)*(v>0)+30*br(t*3); o=(128*S+pu,238*S)
    if gros: v=1+t; 
    f=.45+.55*born(t/tc) if not gros else 1; X,Y,e=ecran(c,.35,*o); xg,_,_=ecran(c,.35,50*S+(78*S)*f,0); xd,_,_=ecran(c,.35,212*S-(84*S)*f,0); l=ra.rendre(c,t,ox=pu); mk=np.clip((xg-XX)/40,0,1)+np.clip((XX-xd)/40,0,1) if f<1 else 1.; l=l*(mk[:,:,None] if f<1 else 1); im+=l*(.85+.25*br(t*17)); yb=238*S
    if f<1: lueur(im,xg,Y,210,(.28,.60,1.),1.5); lueur(im,xd,Y,210,(1.,.72,.40),1.5); lueur(im,X,Y,420,(.50,.42,.46),.7)
    xa,ya,_=ecran(c,.35,47*S,236*S); xb,yb2,_=ecran(c,.35,213*S,238*S); ep=(7+5*u)*e*1.2
    for (x0,x1,co,y0) in ((xa,min(xg,X),(.18,.52,1.),ya),(max(xd,X),xb,(1.,.66,.28),yb2)):
        if x1>x0: yl=(Y if True else y0); dd=np.exp(-((YY-yl-6*np.sin(XX*.03-t*60))/(ep*(1+.25*np.sin(XX*.05-t*90))))**2)*np.clip((XX-x0)/30,0,1)*np.clip((x1-XX)/30,0,1); im+=(dd[:,:,None]*np.array(co,np.float32)*.95+(dd**4)[:,:,None]*.9)
    if v>0:
        R=(74+84*ease(v/1.2)+90*gros*(1+u))*e*1.15*(1+.06*math.sin(t*44)); lueur(im,X,Y,R*1.9,(.62,.60,.74),.10+.6*gros); dd=np.sqrt((XX-X)**2+(YY-Y)**2)/R; co=np.clip((XX-X)/(R*1.4)*.5+.5,0,1)[:,:,None]; cl=co*np.array([1.,.72,.36],np.float32)+(1-co)*np.array([.22,.55,1.],np.float32); im+=np.exp(-dd**3)[:,:,None]*(cl*(.13+.6*gros)+.3*gros)+np.exp(-(dd*(3.2-1.4*gros))**2)[:,:,None]*(.45+.5*gros)
        for k in range(7): an=h(int(t*18)+k*5)*6.28; r=R*(1.3+1.6*h(int(t*18)+k*3)); eclair(Lm,X+math.cos(an)*R*.5,Y+math.sin(an)*R*.5,X+math.cos(an)*r,Y+math.sin(an)*r,int(t*18)+k*7.7,(1.,.75,.5) if math.cos(an)>0 else (.3,.6,1.),e=4,f=1.,branches=1)
        etincelles(Lm,c,t,tc,o,120,2200,3.14,coul=(.3,.62,1.),vie=.8,g=300,p=.35); [etincelles(Lm,c,t%.3+.0,0,o,26,1900,3.14,coul=co2,vie=.3,g=int(t/.3)*50+k*900,p=.35) for k,co2 in enumerate(((.25,.6,1.),(1.,.8,.5)))]; 
        if not gros: im=onde(im,X,Y,2000*v,44*pic(v,.5))
    for s,x,co in ((1,47,(.06,.28,.75)),(-1,213,(.55,.33,.12))): X2,Y2,_=ecran(c,.35,x*S,240*S); lueur(im,X2,Y2,110*e,co,.9*f); gx=ecran(c,.6,x*S,290*S); lueur(im,gx[0],gx[1],360,co,.45*f,1.7)
    for k in range(16): y=(h(k)+.10*t*(1+h(k+1)))%1; X2,Y2,e2=ecran(c,.5+h(k+2),h(k+3)*SW,(1.02-.55*y)*SH); v>0 and pierre(im,X2,Y2,(8+30*h(k+4)**2),k*4.1,t*(1+2*h(k+5)),(.20,.23,.27),chaud=(.4,.5,.9),al=min(1,v*4),flou=3 if h(k+2)>.85 else 0)
    Lm.poser(im,.9); return im,dict(expo=1.05,chroma=1+3*u,halo=.30 if gros else .12,blanc=pas(.24,.36,t)*.98 if gros else 0)
def bv(t,d,i): return cri(t,d,i,1)
def gv(t,d,i): return regard_g(t+.25,d+.25,i,1)
def bv2(t,d,i): return regard_b(t+.3,d+.3,i,1)
def gv2(t,d,i): im,q=reveil(t+.5,d+.5,i); lueur(im,-W*.02,H*.55,900,(1.,.8,.6),.5,.7); return im,q
# 20. vue du ciel
def dessus(t,d,i):
    z_=scene('8'); a=z_['a']; de=z_['sol']; o=(125*S,207*S); tc=.04; u=max(0,t-tc); R=(.30+.70*out(u/.8))*(u>0)+.001+.10*u; c=cam(622,1080,1.02,dz=0,rot=.10-.10*t/d,sx=secoue(u,26,.9)[0]*(u>0),sy=secoue(u,26,.9)[1]*(u>0)); c['z']=1.30-.26*ease(t/d)
    x,y=src(c,0); g=lambda im,x,y:cv2.remap(im,cv2.resize(x.astype(np.float32),(W,H)),cv2.resize(y.astype(np.float32),(W,H)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT); im=g(de,x,y)*.9; Lm=Lum(); X,Y,e=ecran(c,0,*o)
    if t>tc:
        dx,dy=x-o[0],y-o[1]; r=np.sqrt(dx*dx+dy*dy)+1; R1=790.; q=r/R; an=np.arctan2(dy,dx); T=.34; ph=(t/T)%1; fo_=lambda p:(lambda s:g(a,o[0]+dx/r*s,o[1]+dy/r*s))(np.maximum(0,q-(p-.5)*130*np.clip(1-q/620,0,1)*np.clip(q/120,0,1))); w=1-abs(2*ph-1); im2=fo_(ph)*w+fo_((ph+.5)%1)*(1-w); mk=cv2.resize(np.clip((R1-q+40*BRUIT[1][:480,:270]*.5)/70,0,1).astype(np.float32),(W,H))[:,:,None]; im=im*(1-mk)+im2*mk*(1+.5*pic(u,.5)); rr=R1*R*e; im*=(1+.55*np.exp(-((np.sqrt((XX-X)**2+(YY-Y)**2)-rr)/60)**2)*pic(u,1.2))[:,:,None]; lueur(im,X,Y,60+230*R,(1.,.95,.9),.18+1.6*pic(u,.45))
        for k in range(26): an2=k/26*6.28+h(k); r2=rr*(.98+.10*h(k+2)); fumee(im,X+math.cos(an2)*r2,Y+math.sin(an2)*r2,(200+330*h(k+3))*(.5+.6*R),.15+.6*born(u/1.4),k,(.62,.72,.80),.55)
        for s,co,dr in ((0,(.22,.6,1.),(-1,0)),(1,(1.,.85,.6),(1,0))): etincelles(Lm,c,t,tc,o,130,3600,1.57,dr,co,1.1,g=400+s*500,p=0,grav=0,frein=2.4)
        im=onde(im,X,Y,rr*1.18,34*pic(u,1.2),110)
    else:
        f=t/tc; lueur(im,X,Y,40+70*f,(1.,.95,.9),1.5*f); [eclair(Lm,X,Y,X+math.cos(a2)*260*f,Y+math.sin(a2)*260*f,int(t*20)+a2*3,(.3,.6,1.) if math.cos(a2)<0 else (1.,.8,.5),e=3) for a2 in (.3,1.6,2.7,3.6,4.9,5.8)]
    Lm.poser(im); return im,dict(blanc=.97*pic(t,.22),chroma=5*pic(u,.5)*(u>0),expo=1.04)
# 21. le dernier debout
def dernier(t,d,i):
    z=scene('9'); u=t/d; pr=d>3; a=z['a']; br_=np.clip(a.mean(2)*3.2-.25,0,1); fo=P('9f',lambda:Plan(z['fond'],p=.2,rampe=.5,hor=1600,flux=mont(cv2.GaussianBlur(br_,(0,0),12)*np.clip((1750-np.arange(SH)[:,None])/250,0,1),62,-10,.35),T=1.7)); g=P('9g',lambda:Plan(z['a'],z['m'],p=.6)); t_=t; c=cam(640,1090,1.34,dz=.10*u,dx=30-46*u,rot=-.006) if pr else cam(622,1100,1.03,dz=.20*ease(u),dx=-26+50*u,rot=.006*math.sin(t*.9)); im=fo.rendre(c,t); X,Y,_=ecran(c,.2,*L(130,204)); lueur(im,X,Y,90,(.25,.62,1.),.55+.08*br(t*3)); lueur(im,X,Y,420,(.06,.20,.48),.40)
    for k in range(6): a2=(t*.16+h(k))%1; X2,Y2,_=ecran(c,.4,(h(k+1)*1.5-.3+.20*t*(.5+h(k+3)))*SW,(.60+.16*h(k+2))*SH); fumee(im,X2,Y2,560+420*a2,a2,k+7,(.24,.36,.50),.30,(.4,.4,.5))
    sur(im,g.rendre(c,t,ech=1+.004*math.sin(t*2.4),piv=(700,1900)))
    if pr: # dans une main le feu, dans l'autre la glace : personne ne sait
        for x,co,t0 in ((106,(.06,.34,1.),.75),(143,(1.,.66,.26),1.55)): q=pas(t0,t0+.18,t)*(1+.18*br(t*15+x)); X2,Y2,_=ecran(c,.6,*L(x,283)); lueur(im,X2,Y2,24,co,.85*q); lueur(im,X2,Y2,130,co,.36*q)
    for k in range(8): a2=(t*.15+h(k+30))%1; X2,Y2,_=ecran(c,1.1,(h(k+31)*1.6-.3+.16*t)*SW,(.86+.14*h(k+32))*SH); fumee(im,X2,Y2,760+500*a2,a2,k+17,(.17,.25,.35),.42,(.4,.4,.5))
    w=0 if pr else 1-pas(0,.9,t)
    if w>0:
        for k in range(12): X2=(h(k+60))*W; Y2=h(k+61)*H; fumee(im,X2+120*t,Y2-60*t,1100+300*t,.25+.5*t,k+27,(.34,.46,.58),.85*w)
    Lm=Lum(); braises(Lm,t,34,g=500,vit=(70,-130),taille=3); braises(Lm,t,26,(.95,.88,.8),560,(50,60),taille=2.2); Lm.poser(im,.8); return im,dict(expo=1.06,noir=pas(d-.22,d,t)*.0)
PRISES=[(0,.7,charge,2),(.7,2.0,arret,1),(2.0,2.8,regard_b,1),(2.8,3.6,regard_g,1),(3.6,4.78,face,1),(4.78,5.2,lambda t,d,i:face(t+1.18,1.6,i),3),(5.2,5.5,cri,1),(5.5,6.0,pied,1),(6.0,7.08,riposte,1),(7.08,8.4,colonne,1),(8.4,9.2,assomme,1),(9.2,10.0,calme,1),(10.0,10.4,sombre,1),(10.4,12.0,brasier,1),(12.0,12.8,reveil,1),(12.8,14.27,givre,1),(14.27,16.0,rayons,1),(16.0,16.4,bv,1),(16.4,16.8,gv,1),(16.8,17.0,bv2,1),(17.0,17.2,gv2,1),(17.2,17.56,lambda t,d,i:rayons(t,d,i,1),1),(17.56,19.6,dessus,1),(19.6,21.6,dernier,1),(21.6,24.0,lambda t,d,i:dernier(t,d+1,i),1)]
DUREE=24.0
def pose(img,t):
    def mot(a,b,l,y,taille,f=.10):
        if a<=t<b: u=(t-a); ecr=1+.55*(1-out(u/f)); return ecrire(img,texte(l,taille),W/2,y,ecr,min(1,u/f*1.6)*min(1,(b-t)/.06))
        return img
    img=mot(0.03,.70,[[("LE FEU ",ORANGE),("CONTRE",BLANC)],[("LA GLACE",BLEU)]],1400,170); img=mot(.84,2.0,[[("UN SEUL",BLANC)],[("RESTE DEBOUT",BLANC)]],1440,140)
    img=mot(2.06,2.8,[[("BRAISE",ORANGE)]],1480,190); img=mot(2.86,3.6,[[("GIVRE",BLEU)]],1480,190); img=mot(20.4,24.0,[[("LEQUEL EST",BLANC)],[("RESTÉ DEBOUT ?",BLANC)]],470,150,.16); return img
def image(i):
    t=i/FPS
    for a,b,f,n in PRISES:
        if a-1e-6<=t<b-1e-6: break
    tl=t-a; ims=[]; 
    for k in range(n): im,q=f(min(tl+k/(n*FPS*1.6),b-a),b-a,i); ims.append(im)
    im=ims[0] if n==1 else sum(ims)/n; q.pop('froid',0); img=fini(im.astype(np.float32),i,**q); return pose(img,t)
if __name__=='__main__':
    import subprocess; m=sys.argv[1]
    if m=='vues': # vues <sortie.jpg> <largeur> t t t…
        w=int(sys.argv[3]); T=[float(x) for x in sys.argv[4:]]; cv2.imwrite(sys.argv[2],np.hstack([cv2.resize(image(int(round(x*FPS))),(w,w*16//9),interpolation=cv2.INTER_AREA) for x in T]),[1,92])
    else: # film <sortie.mp4> <de> <à>
        a,b=int(sys.argv[3]),int(sys.argv[4]); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','fast','-crf','14','-pix_fmt','yuv420p',sys.argv[2]],stdin=subprocess.PIPE)
        for i in range(a,b): p.stdin.write(image(i).tobytes())
        p.stdin.close(); p.wait()
