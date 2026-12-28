"""Pose des textes et une bande-son sur le film déjà monté sans textes (pour changer de voix sans tout refabriquer).
  python3 version.py <film sans textes : liste ffmpeg> <dossier des textes> <son.wav> <sortie.mp4> [qualité]"""
import pathlib, subprocess, sys
import cv2, numpy as np
L, H = 1080, 1920; X = pathlib.Path(sys.argv[2])
e = subprocess.Popen(['ffmpeg', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', sys.argv[1], '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE, bufsize=L * H * 3)
s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', '30', '-i', '-', '-i', sys.argv[3], '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', sys.argv[5] if len(sys.argv) > 5 else '17', '-maxrate', '24M', '-bufsize', '48M', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', sys.argv[4]], stdin=subprocess.PIPE)
i = 0
while len(b := e.stdout.read(L * H * 3)) == L * H * 3:
    f = X / f'{i:04d}.png'
    if f.exists():
        T = cv2.imread(str(f), cv2.IMREAD_UNCHANGED); y = np.flatnonzero(T[..., 3].any(1))
        if len(y):
            y0, y1 = y[0], y[-1] + 1; A = np.frombuffer(b, np.uint8).reshape(H, L, 3).copy(); t = T[y0:y1].astype(np.float32); a = t[..., 3:] / 255; A[y0:y1] = np.clip(A[y0:y1] * (1 - a) + t[..., :3] * a + .5, 0, 255).astype(np.uint8); b = A.tobytes()
    s.stdin.write(b); i += 1
s.stdin.close(); print(i, 'images, code', s.wait())
