# source : https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/starmap_2020_8k.exr, rangé dans $ATELIER/ciel/ciel8k.exr
# le vrai ciel (carte des étoiles de la NASA, SVS 4851, domaine public) : une vue droite, sans déformation, du cœur de la Voie lactée
import bpy, numpy as np, os, sys, pathlib
SP=os.environ['ATELIER']
f=SP+'/ciel/ciel8k.npy'
if not os.path.exists(f):
    im=bpy.data.images.load(SP+'/ciel/ciel8k.exr'); im.colorspace_settings.name='Non-Color'; l,h=im.size; a=np.empty(l*h*im.channels,np.float32); im.pixels.foreach_get(a); a=a.reshape(h,l,im.channels)[::-1,:,:3]; np.save(f,a.astype(np.float16)); print(l,h,a.max(),np.percentile(a,[50,90,99,99.9]))
A=np.load(f).astype(np.float32); h,l=A.shape[:2]
def vue(nom,ad,de,roule,fov,L,H,expo,nuit,g=0.62):
    # ad en heures (la carte a 0 h au centre, et l'ascension droite croît vers la gauche), de en degrés
    t=np.tan(np.radians(fov/2)); y,x=np.mgrid[0:H,0:L].astype(np.float32); X=(x+.5-L/2)/(H/2)*t; Y=-(y+.5-H/2)/(H/2)*t; r=np.radians(roule); X,Y=X*np.cos(r)-Y*np.sin(r),X*np.sin(r)+Y*np.cos(r); Z=np.ones_like(X); n=np.sqrt(X*X+Y*Y+1); X/=n; Y/=n; Z/=n
    d=np.radians(de); Y2=Y*np.cos(d)+Z*np.sin(d); Z2=-Y*np.sin(d)+Z*np.cos(d); lat=np.arcsin(np.clip(Y2,-1,1)); lon=np.arctan2(X,Z2)      # X vers la droite = l'ascension droite qui baisse
    u=((0.5+(-ad/24)+lon/(2*np.pi))%1)*l-.5; v=(0.5-lat/np.pi)*h-.5; x0=np.floor(u).astype(int); y0=np.clip(np.floor(v).astype(int),0,h-2); fx=(u-x0)[...,None]; fy=(v-y0)[...,None]; x1=(x0+1)%l; x0%=l
    c=(A[y0,x0]*(1-fx)+A[y0,x1]*fx)*(1-fy)+(A[y0+1,x0]*(1-fx)+A[y0+1,x1]*fx)*fy
    c=c*expo; c=1-np.exp(-c); c=np.clip(c,0,1)**g; m=c.max(-1,keepdims=True); gris=c.mean(-1,keepdims=True); c=gris+(c-gris)*1.35; c=c+np.array(nuit,np.float32)*(1-np.clip(m*2,0,1)); 
    from PIL import Image
    im=Image.fromarray((np.clip(c,0,1)*255+.5).astype(np.uint8)); im.save(SP+'/ciel/'+nom+'.png'); return im
if __name__=='__main__':
    S=pathlib.Path(__file__).resolve().parents[1]/'kit/moteur/public/objets'
    for nom,p in (('decor-ciel',(17.9,-28,-20,62,1160,2062,13,(.02,.035,.10))),('decor-etoiles',(5.62,0,-12,72,1160,2062,17,(.02,.035,.10)))): vue(nom,*p).save(S/(nom+'.webp'),quality=74,method=6)
