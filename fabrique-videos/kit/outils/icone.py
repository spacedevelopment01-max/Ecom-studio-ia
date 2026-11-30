from PIL import Image, ImageDraw, ImageFilter
import math
S=1024; SS=4; W=S*SS
def rr(d,box,r,fill): d.rounded_rectangle(box,r,fill=fill)
img=Image.new('RGBA',(W,W),(0,0,0,0))
# fond : dégradé jaune -> orange, carré arrondi
grad=Image.new('RGBA',(W,W))
gd=ImageDraw.Draw(grad)
for y in range(W):
    t=y/W; c=(int(255),int(214-50*t),int(70-40*t),255)
    gd.line([(0,y),(W,y)],fill=c)
mask=Image.new('L',(W,W),0); ImageDraw.Draw(mask).rounded_rectangle((0,0,W-1,W-1),int(W*0.22),fill=255)
img.paste(grad,(0,0),mask)
d=ImageDraw.Draw(img)
NAV=(20,24,56,255); BL=(255,255,255,255)
u=W/1024
# corps du clap
bx0,by0,bx1,by1=int(180*u),int(430*u),int(844*u),int(850*u)
# ombre douce
sh=Image.new('RGBA',(W,W),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((bx0+int(14*u),by0+int(22*u),bx1+int(14*u),by1+int(22*u)),int(60*u),fill=(120,60,0,90))
sh=sh.filter(ImageFilter.GaussianBlur(int(22*u))); img=Image.alpha_composite(img,sh); d=ImageDraw.Draw(img)
rr(d,(bx0,by0,bx1,by1),int(60*u),NAV)
# barre basse rayée (fixe) en haut du corps
def barre(poly_pts, angle_deg, cx, cy):
    pass
# bandeau fixe
fy0,fy1=int(350*u),int(450*u)
band=Image.new('RGBA',(W,W),(0,0,0,0)); bd=ImageDraw.Draw(band)
bd.rounded_rectangle((bx0,fy0,bx1,fy1),int(24*u),fill=NAV)
step=int(110*u)
for k in range(-4,10):
    x=bx0+k*step
    bd.polygon([(x,fy1),(x+int(55*u),fy1),(x+int(55*u)+int(100*u),fy0),(x+int(100*u),fy0)],fill=BL)
m2=Image.new('L',(W,W),0); ImageDraw.Draw(m2).rounded_rectangle((bx0,fy0,bx1,fy1),int(24*u),fill=255)
img.paste(band,(0,0),Image.composite(m2,Image.new('L',(W,W),0),m2))
# clapet ouvert (tourné)
cl=Image.new('RGBA',(W,W),(0,0,0,0)); cd=ImageDraw.Draw(cl)
cy0,cy1=int(220*u),int(320*u)
cd.rounded_rectangle((bx0,cy0,bx1,cy1),int(24*u),fill=NAV)
for k in range(-4,10):
    x=bx0+k*step
    cd.polygon([(x,cy1),(x+int(55*u),cy1),(x+int(55*u)+int(100*u),cy0),(x+int(100*u),cy0)],fill=BL)
m3=Image.new('L',(W,W),0); ImageDraw.Draw(m3).rounded_rectangle((bx0,cy0,bx1,cy1),int(24*u),fill=255)
clm=Image.new('RGBA',(W,W),(0,0,0,0)); clm.paste(cl,(0,0),m3)
clm=clm.rotate(14,resample=Image.BICUBIC,center=(bx0+int(20*u),fy0))
img=Image.alpha_composite(img,clm); d=ImageDraw.Draw(img)
# charnière
r=int(34*u); d.ellipse((bx0-r+int(26*u),fy0-r+int(10*u),bx0+r+int(26*u),fy0+r+int(10*u)),fill=BL,outline=NAV,width=int(10*u))
# triangle lecture jaune sur le corps
cx,cy=(bx0+bx1)//2+int(18*u),(by0+by1)//2+int(30*u); t=int(150*u)
d.polygon([(cx-int(t*0.75),cy-t),(cx-int(t*0.75),cy+t),(cx+int(t*1.05),cy)],fill=(255,207,51,255))
img=img.resize((S,S),Image.LANCZOS)
img.save('clap.png')
for n in (512,192,180,32): img.resize((n,n),Image.LANCZOS).save(f'clap-{n}.png')
img.save('clap.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
img.save('clap.icns')
# aperçu barre des tâches sombre et claire
pv=Image.new('RGB',(400,120),(32,32,32)); pv2=Image.new('RGB',(400,120),(243,243,243))
for i,(bg) in enumerate([pv,pv2]):
    for j,n in enumerate((24,32,48)):
        bg.paste(img.resize((n,n),Image.LANCZOS),(40+j*110,60-n//2),img.resize((n,n),Image.LANCZOS))
W2=Image.new('RGB',(400,240)); W2.paste(pv,(0,0)); W2.paste(pv2,(0,120)); W2.save('apercu-barre.png')
