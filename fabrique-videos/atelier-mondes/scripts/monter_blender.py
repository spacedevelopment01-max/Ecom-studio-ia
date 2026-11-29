"""Clap « Mondes étranges » — le montage dans Blender (éditeur vidéo), de 3.6 à 5.x : rien d'autre à installer.

  blender -b -P monter_blender.py -- --donnees donnees --images images --sortie monde-blender.mp4
  blender -b -P monter_blender.py -- --donnees donnees --images apercu --pas 2 --sortie apercu.mp4 --taille 540

Pose, par-dessus les images rendues : le voile sombre des bords, la phrase d'accroche (0 à 2,7 s), le voile blanc de la
chute, « Tu l'as suivie. », et le son calculé (aucun bruit de pas). Écrit une vidéo H.264 + AAC.
"""
import bpy, json, os, sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(nom, defaut=None): return argv[argv.index(nom) + 1] if nom in argv else defaut
ICI = os.path.dirname(os.path.abspath(__file__))
DONNEES = os.path.abspath(arg('--donnees', os.path.join(ICI, 'donnees')))
IMAGES = os.path.abspath(arg('--images', os.path.join(ICI, 'images')))
SORTIE = os.path.abspath(arg('--sortie', os.path.join(ICI, 'monde-blender.mp4')))
PAS = int(arg('--pas', '1'))
LARGEUR = int(arg('--taille', '1080'))
S = json.load(open(os.path.join(DONNEES, 'scene.json'), encoding='utf-8'))
FPS = S['fps'] // PAS if S['fps'] % PAS == 0 else S['fps'] / PAS


def bandes(se):
    return se.strips if hasattr(se, 'strips') else se.sequences


def image_fixe(col, nom, chemin, canal, debut, fin):
    try: st = col.new_image(nom, chemin, canal, debut, fit_method='FIT')
    except TypeError: st = col.new_image(nom, chemin, canal, debut)
    st.frame_final_end = fin
    try: st.blend_type = 'ALPHA_OVER'
    except Exception: pass
    return st


def opacite(st, cles):
    for (f, a) in cles:
        st.blend_alpha = a; st.keyframe_insert('blend_alpha', frame=f)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = int(round(FPS)); sc.render.fps_base = sc.render.fps / FPS
    sc.render.resolution_x = LARGEUR; sc.render.resolution_y = LARGEUR * 16 // 9; sc.render.resolution_percentage = 100
    fichiers = sorted(f for f in os.listdir(IMAGES) if f.startswith('image_') and f.endswith('.png'))
    if not fichiers: sys.exit('Aucune image dans ' + IMAGES)
    n = len(fichiers)
    attendu = (S['images'] + PAS - 1) // PAS
    if n < attendu and '--tolerer-manque' not in argv:
        print(f'IL MANQUE {attendu - n} IMAGES sur {attendu} dans {IMAGES} : relance le rendu (il reprend où il s\'était arrêté).')
        sys.exit(2)
    se = sc.sequence_editor_create(); col = bandes(se)
    try: st = col.new_image('rendu', os.path.join(IMAGES, fichiers[0]), 1, 1, fit_method='FIT')
    except TypeError: st = col.new_image('rendu', os.path.join(IMAGES, fichiers[0]), 1, 1)
    for f in fichiers[1:]: st.elements.append(f)
    st.frame_final_end = 1 + n
    sc.frame_start = 1; sc.frame_end = n
    def img(t): return 1 + int(round(t * FPS))
    vig = image_fixe(col, 'vignette', os.path.join(DONNEES, 'vignette.png'), 2, 1, n + 1)
    # le voile blanc de la chute
    blanc = os.path.join(DONNEES, 'blanc.png')
    if not os.path.exists(blanc):
        im = bpy.data.images.new('blanc', 16, 16); im.pixels = [0.953, 0.957, 0.961, 1.0] * 256
        im.filepath_raw = blanc; im.file_format = 'PNG'; im.save()
    b0 = S['blanc'][1][0]
    wb = image_fixe(col, 'blanc', blanc, 3, img(b0), n + 1)
    opacite(wb, [(img(t), a) for (t, a) in S['blanc'][1:]])
    for k, x in enumerate(S['textes']):
        t = image_fixe(col, 'texte%d' % k, os.path.join(DONNEES, x['image']), 4 + k, img(x['debut']), min(n + 1, img(x['fin'])))
        if x['debut'] <= 0: opacite(t, [(img(0), 1.0), (img(x['fin'] - 0.4), 1.0), (img(x['fin']), 0.0)])
        else: opacite(t, [(img(x['debut']), 0.0), (img(x['debut'] + 0.6), 1.0)])
    col.new_sound('son', os.path.join(DONNEES, 'son.wav'), 8, 1)
    # la sortie : H.264 + AAC
    r = sc.render
    try: r.image_settings.media_type = 'VIDEO'
    except Exception: pass
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format = 'MPEG4'; r.ffmpeg.codec = 'H264'
    try: r.ffmpeg.constant_rate_factor = 'HIGH'
    except Exception: pass
    r.ffmpeg.audio_codec = 'AAC'; r.ffmpeg.audio_bitrate = 192; r.ffmpeg.audio_channels = 'STEREO'; r.ffmpeg.audio_mixrate = 48000
    r.use_sequencer = True
    try: sc.view_settings.view_transform = 'Standard'
    except Exception: pass
    r.filepath = SORTIE
    bpy.ops.render.render(animation=True)
    print('Vidéo écrite :', SORTIE)


main()
