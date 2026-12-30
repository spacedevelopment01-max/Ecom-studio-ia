"""Les bruits des cinq pubs, fabriqués ici, tous secs et courts. JAMAIS de vent, de souffle ni de montée."""
import numpy as np
S = 48000; t_ = lambda d: np.arange(int(d * S)) / S; duo = lambda y: np.stack([y, y]).astype(np.float32); al = lambda s: np.random.default_rng(s)
def passe(y, a, z):   # garde les fréquences entre a et z
	F = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / S); return np.fft.irfft(F / (1 + (a / np.maximum(f, 1)) ** 6) / (1 + (f / z) ** 6), len(y))
def coup(d=.32, f0=170, f1=42, claque=.8, s=0):   # un coup de poing : un corps grave, une claque
	t = t_(d); y = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 34)) / S) * np.exp(-t * 13); c = passe(al(s).normal(0, 1, len(t)), 900, 6500) * np.exp(-t * 62) * claque; return duo(np.tanh(1.5 * (y + c)) * .8)
def grosse(d=.9, s=0):   # la grosse caisse d'un K.O.
	t = t_(d); y = np.sin(2 * np.pi * np.cumsum(34 + 120 * np.exp(-t * 20)) / S) * np.exp(-t * 4.6); c = passe(al(s).normal(0, 1, len(t)), 200, 4200) * np.exp(-t * 18) * .7; return duo(np.tanh(1.7 * (y + c)) * .8)
def cloche(f=880, d=.9, n=1):   # la cloche du ring
	t = t_(d); y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 4), (2.32, .55, 6), (4.25, .3, 9), (6.63, .16, 14))); k = passe(al(9).normal(0, 1, len(t)), 2500, 9000) * np.exp(-t * 200) * .5; return duo((y * .42 + k) * .8)
def toc(f=900, d=.07, s=0):   # un petit « toc » sec
	t = t_(d); return duo((np.sin(2 * np.pi * f * t) * np.exp(-t * 90) + passe(al(s).normal(0, 1, len(t)), 1500, 7000) * np.exp(-t * 190) * .5) * .7)
def pop(f=420, d=.10):   # un bouchon
	t = t_(d); return duo(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * k)) / S) * np.exp(-t * 34) * .7) if (k := np.minimum(1, t_(d) / .05)) is not None else None
def ressort(f=230, d=.5):   # « boing »
	t = t_(d); return duo(np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * np.sin(2 * np.pi * 17 * t) * np.exp(-t * 5))) / S) * np.exp(-t * 7) * .55)
def tintement(F=(1568, 2093, 2637), pas=.055, d=.5):   # une petite récompense
	b = np.zeros(int((d + pas * len(F)) * S)); t = t_(d)
	for i, f in enumerate(F): n = int(i * pas * S); b[n:n + len(t)] += (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 11) * .34
	return duo(b)
def piece(d=.5): return tintement((2093, 2794), .07, d)
def clap(s=0, d=.13):   # le clap de cinéma : deux planchettes
	t = t_(d); return duo(np.tanh(3 * passe(al(s).normal(0, 1, len(t)), 700, 5200) * np.exp(-t * 75) + .8 * np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 80)) * .75)
def carton(s=0, d=.05):   # une carte qui claque
	t = t_(d); return duo(passe(al(s).normal(0, 1, len(t)), 1200, 5200) * np.exp(-t * 110) * 1.1)
def klaxon(F=(392, 494), d=.32):   # deux notes de klaxon ou d'annonce, sans rien d'agressif
	t = t_(d); return duo(np.tanh(sum(np.sign(np.sin(2 * np.pi * f * t)) * .3 + .6 * np.sin(2 * np.pi * f * t) for f in F) * .6) * np.minimum(1, t / .01) * np.minimum(1, (d - t) / .05) * .5)
def gong(F=(523, 659, 784), pas=.16, d=.9):   # le carillon d'une gare
	b = np.zeros(int((d + pas * len(F)) * S)); t = t_(d)
	for i, f in enumerate(F): n = int(i * pas * S); b[n:n + len(t)] += (np.sin(2 * np.pi * f * t) + .25 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 6)) * np.exp(-t * 4.5) * np.minimum(1, t / .004) * .34
	return duo(b)
def tambour(d, s=0, f=22):   # un roulement de caisse claire
	b = np.zeros(int((d + .2) * S)); r = al(s)
	for i in range(int(d * f)): n = int(i / f * S); y = passe(r.normal(0, 1, int(.09 * S)), 1100, 6000) * np.exp(-t_(.09) * 46) * (.35 + .65 * i / (d * f)); b[n:n + len(y)] += y[:len(b) - n]
	return duo(b * .7)
