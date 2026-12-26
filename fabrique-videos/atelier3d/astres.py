# les planètes (cartes à plat, en deux fois plus larges que hautes) : images de la NASA rangées dans $ATELIER/astres, et le Soleil fait ici
import numpy as np, pathlib, os
from PIL import Image
A=pathlib.Path(os.environ['ATELIER'])/'astres'; S=pathlib.Path(__file__).resolve().parents[1]/'kit/moteur/public/objets'
def garder(n,im,l,q=84): im=im.convert('RGB').resize((l,l//2),Image.LANCZOS); im.save(S/f'astre-{n}.webp',quality=q,method=6); print(n,(S/f'astre-{n}.webp').stat().st_size//1024,'Ko',end='  ')
garder('terre',Image.open(A/'tg/package/example/img/earth-blue-marble.jpg'),2048,82)
garder('terre-nuit',Image.open(A/'tg/package/example/img/earth-night.jpg'),1024,80)
garder('lune',Image.open(A/'x_512010-lroc_color_2k.jpg'),2048,82)
garder('jupiter',Image.open(A/'x_015b82-PIA07782.jpg'),1024,84)
c=Image.new('RGB',(4*256,2*256))
for z in range(2):
    for x in range(4): c.paste(Image.open(A/f'mars-{z}-{x}.jpg').convert('RGB').resize((256,256)),(x*256,z*256))
garder('mars',c,1024,84)
# le Soleil : des grains de matière (cellules), des taches, une bande plus claire ; fabriqué ici, libre de droits
from scipy.spatial import cKDTree
r=np.random.default_rng(3); L,H=1024,512; lo=(np.arange(L)+.5)/L*2*np.pi; la=(np.arange(H)+.5)/H*np.pi; lo,la=np.meshgrid(lo,la); P=np.stack([np.sin(la)*np.cos(lo),np.cos(la),np.sin(la)*np.sin(lo)],-1).reshape(-1,3)
def pts(n): q=r.normal(size=(n,3)); return q/np.linalg.norm(q,axis=1,keepdims=True)
v=np.zeros(L*H)
for n,k in ((9000,.5),(1800,.34),(260,.34)):
    d,_=cKDTree(pts(n)).query(P,k=2); c=(d[:,1]-d[:,0])/np.maximum(d[:,1],1e-6); v+=k*(c-c.mean())/c.std()*.5
big=np.zeros(L*H)
for q in pts(60): big+=np.exp(-((P@q-1)**2)/.02)*r.uniform(-1,1)
v=.56+.15*v+.10*big/np.abs(big).max()
t=pts(9); t=t[np.abs(t[:,1])<.55]
for q in t: a=np.arccos(np.clip(P@q,-1,1)); s=r.uniform(.03,.07); v-=.55*np.exp(-(a/s)**4)+.2*np.exp(-(a/(s*1.9))**4)
v=np.clip(v,0,1); X=[0,.25,.5,.72,1]; C=np.array([[96,22,4],[196,62,8],[248,134,18],[255,190,60],[255,240,190]])
im=np.stack([np.interp(v,X,C[:,i]) for i in range(3)],-1).reshape(H,L,3).astype('uint8'); garder('soleil',Image.fromarray(im),1024,84); print()
