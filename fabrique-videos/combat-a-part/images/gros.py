# gros plans : un morceau de case, agrandi une deuxième fois, avec les mêmes plans séparés
import numpy as np, cv2, subprocess, sys
S=4.976
G={'3b':(3,0,40,112),'3c':(3,138,20,112),'6b':(6,78,92,112),'2b':(2,74,28,108),'1b':(1,138,140,112),'2c':(2,66,236,117),'4b':(4,0,104,128),'7c':(7,68,140,124),'5b':(5,62,70,112)}
for k in sys.argv[1:]:
    n,x,y,w=G[k]; h=w*444/250; z=np.load(f'src/s{n}.npz'); X0,Y0,X1,Y1=[int(v*S) for v in (x,y,x+w,y+h)]; X1=min(X1,1244); Y1=min(Y1,2212); o={}
    q=cv2.resize(z['a'][Y0:Y1,X0:X1],(360,640),interpolation=cv2.INTER_AREA); q[:,:,::-1].tofile(f'src/q{k}.rgb'); print(subprocess.run(['node','npm/agrandir.cjs','rg/package/models/general-x4v3.fp32.onnx',f'src/q{k}.rgb','360','640',f'src/Q{k}.rgb'],capture_output=True,text=True).stdout.strip(),k,flush=True)
    b=np.fromfile(f'src/Q{k}.rgb',np.uint8).reshape(2560,1440,3)[:,:,::-1].astype(np.float32); b=cv2.resize(b,(1244,2212),interpolation=cv2.INTER_AREA); l=cv2.resize(z['a'][Y0:Y1,X0:X1],(1244,2212),interpolation=cv2.INTER_CUBIC).astype(np.float32); a=b*.75+l*.25; r=np.random.default_rng(3).normal(0,1,(2212,1244)).astype(np.float32); f=lambda s:(lambda q:q/q.std())(cv2.GaussianBlur(r,(0,0),s)); r=f(.8)*4.5+f(2.2)*4.; a+=(r*(.4+.6*(a.mean(2)/255)))[:,:,None]; o['a']=a.clip(0,255).astype(np.uint8)
    for c in z.files:
        if c!='a': o[c]=cv2.resize(z[c][Y0:Y1,X0:X1],(1244,2212),interpolation=cv2.INTER_CUBIC)
    np.savez(f'src/s{k}.npz',**o)
