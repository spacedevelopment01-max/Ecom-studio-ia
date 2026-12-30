"""Sort la pub 16:9 en pleine qualité : chaque image du film est la moyenne de plusieurs instants (en lumière linéaire), comme l'obturateur d'une vraie caméra.
  python rendu.py part <i0> <i1> <sortie.mp4>      python rendu.py coller <son.wav> <sortie.mp4> <partie> <partie> …"""
import struct, subprocess, sys, time, pathlib, cv2, numpy as np
A = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad/motion'); L, H, FPS = 1920, 1080, 30; cv2.setNumThreads(1)
x = np.arange(256) / 255; LIN = (np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4) * 65535 + .5).astype(np.uint32)   # vers la lumière linéaire
y = np.arange(65536) / 65535; SRGB = np.clip(np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055) * 255, 0, 255).astype(np.float32)
SRGB8 = (SRGB + .5).astype(np.uint8)
def lire(f, n):
    b = f.read(n)
    while len(b) < n:
        c = f.read(n - len(b))
        if not c: raise EOFError
        b += c
    return b
def part(i0, i1, sortie):
    n = subprocess.Popen(['node', str(A / 'rendre.mjs'), 'film', str(i0), str(i1), '5'], stdout=subprocess.PIPE)
    e = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{L}x{H}', '-r', str(FPS), '-i', '-', '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-g', '30', '-bf', '2', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360', sortie], stdin=subprocess.PIPE); t = time.time()
    for i in range(i0, i1):
        J = [lire(n.stdout, struct.unpack('<I', lire(n.stdout, 4))[0]) for _ in range(lire(n.stdout, 1)[0])]
        if all(j == J[0] for j in J): im = cv2.imdecode(np.frombuffer(J[0], np.uint8), 1)
        else:
            s = np.zeros((H, L, 3), np.uint32)
            for j in J: s += LIN[cv2.imdecode(np.frombuffer(j, np.uint8), 1)]
            im = SRGB8[(s + len(J) // 2) // len(J)]
        assert im.shape == (H, L, 3), im.shape
        e.stdin.write(im.tobytes())
        if (i - i0) % 60 == 59: print(i + 1 - i0, 'sur', i1 - i0, round(time.time() - t), 's', flush=True)
    e.stdin.close(); e.wait(); n.wait(); print('fini', sortie, round(time.time() - t), 's', flush=True)
def coller(son, sortie, P):
    l = pathlib.Path(sortie).with_suffix('.txt'); l.write_text(''.join(f"file '{p}'\n" for p in P))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(l), '-i', son, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '18M', '-bufsize', '30M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', sortie], check=True); l.unlink()
if sys.argv[1] == 'part': part(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
else: coller(sys.argv[2], sys.argv[3], sys.argv[4:])
