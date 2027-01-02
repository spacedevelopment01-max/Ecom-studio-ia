from PIL import Image
import numpy as np
im=Image.open('src/planche.png').convert('RGB'); X=[(1,312),(315,625),(629,940)]; Y=[(1,555),(559,1112),(1116,1671)]
n=1
for y in Y:
    for x in X:
        c=im.crop((x[0],y[0],x[1],y[1])); c.save(f'src/c{n}.png'); print(n,c.size); n+=1
