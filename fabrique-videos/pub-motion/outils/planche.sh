# bash planche.sh <t,t,…> <colonnes> <largeur> : planche des instants demandés
S=/tmp/claude-0/s/262362439077/scratchpad; rm -rf $S/motion/ex; python3 $S/motion/convertir.py >/dev/null; IFS=, read -ra T <<< "$1"; n=${#T[@]}; m=$(( (n+1)/2 )); A=$(IFS=,; echo "${T[*]:0:$m}"); Bb=$(IFS=,; echo "${T[*]:$m}")
(timeout 100 node $S/motion/rendre.mjs images $A $S/motion/ex 2>&1 | cut -c1-900 &  [ -n "$Bb" ] && timeout 100 node $S/motion/rendre.mjs images $Bb $S/motion/ex > /dev/null 2>&1; wait)
python3 - $2 $3 <<'PY'
import cv2,glob,sys,numpy as np
S='/tmp/claude-0/s/262362439077/scratchpad/'; c,l=int(sys.argv[1]),int(sys.argv[2]); T=[]
for f in sorted(glob.glob(S+'motion/ex/*.jpg')): a=cv2.resize(cv2.imread(f),(l,l*9//16),interpolation=cv2.INTER_AREA); cv2.putText(a,f.split('/')[-1][:-4],(6,18),0,.5,(255,255,255),3); cv2.putText(a,f.split('/')[-1][:-4],(6,18),0,.5,(0,0,0),1); T.append(a)
while len(T)%c: T.append(np.zeros_like(T[0]))
cv2.imwrite(S+'vue.jpg',np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)]))
PY
