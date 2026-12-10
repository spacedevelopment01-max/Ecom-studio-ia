# controle.py <attendu.txt> <mots.json> : compare le texte attendu à la transcription, signale répétitions et manques
import json,re,difflib,sys
n=lambda w: re.sub(r"[^a-zàâçéèêëîïôûùüÿœ0-9]","",w.lower())
A=[n(w) for w in open(sys.argv[1], encoding='utf-8').read().split() if n(w)]
B=[n(w['w']) for w in json.load(open(sys.argv[2], encoding='utf-8')) if n(w['w'])]
sm=difflib.SequenceMatcher(None,A,B,autojunk=False)
print('attendu',len(A),'entendu',len(B),'ressemblance',round(sm.ratio(),2))
# 3.17 : chaque écart dit en clair (avant : des codes « replace », et rien du tout quand il n'y avait que de petits écarts,
# si bien qu'on ne savait pas si un mot manquait)
NOMS={'replace':'entendu autrement','delete':'MANQUE dans la voix','insert':'EN TROP dans la voix (répété ?)'}
graves=0
for op in sm.get_opcodes():
    if op[0]!='equal' and (op[2]-op[1]>2 or op[4]-op[3]>2):
        graves+=1; print(' ',NOMS[op[0]],'|',' '.join(A[op[1]:op[2]]) or '—','|',' '.join(B[op[3]:op[4]]) or '—')
if not graves: print("  aucun passage de plus de 2 mots ne manque ni ne se répète (les petits écarts restants : nombres, liaisons, mots mal transcrits)")
