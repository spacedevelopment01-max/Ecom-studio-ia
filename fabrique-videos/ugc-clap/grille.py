"""la grille des 37 styles, sur le téléphone, qu'on fait défiler   python3 grille.py <dossier des vidéos> <sortie.mp4> <secondes>"""
import cv2, sys, glob, subprocess, numpy as np
D, OUT, T = sys.argv[1], sys.argv[2], float(sys.argv[3]); W, HH = 1080, 1920; c = 358; h = round(c * 16 / 9); e = 3; N = round(T * 30)
ordre = 'quiz peur descente lepourquoi chiffres dessin carte course emojis dessinvie pixels sms decryptage presentateur vraifaux avantapres illusion top miniserie decoupe expression objets duel reel fondhypnotique bonhommes chaquepays intrus etsi echappe histoire-ecran motion preferes astuce pov dossier cheztoi'.split()
F = {g.split('/v-')[-1][:-4]: g for g in glob.glob(D + '/v-*.mp4')}; assert sorted(F) == sorted(ordre), set(F) ^ set(ordre); C = []
for n in ordre: v = cv2.VideoCapture(F[n]); v.set(cv2.CAP_PROP_POS_FRAMES, 75); C.append(v)
P = 13 * (h + e) - e; vue = HH; fin = 12 * (h + e) - vue
s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{HH}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE); K = [None] * 37
for i in range(N):
    u = i / 30; q = min(1, max(0, (u - .10) / (T - .55))); q = q * q * (3 - 2 * q); y = q * fin; I = np.full((HH, W, 3), 14, np.uint8)
    for k in range(37):
        r, a = divmod(k, 3); y0 = round(r * (h + e) - y)
        if y0 > HH + 700 or y0 < -h - 60: C[k].grab() if y0 > 0 else None; continue
        ok, im = C[k].read(); K[k] = cv2.resize(im, (c, h), interpolation=cv2.INTER_AREA) if ok else K[k]; x0 = a * (c + e); t0, b0 = max(0, y0), min(HH, y0 + h)
        if b0 > t0: I[t0:b0, x0:x0 + c] = K[k][t0 - y0:b0 - y0]
    s.stdin.write(I.tobytes())
s.stdin.close(); print(s.wait(), N)
