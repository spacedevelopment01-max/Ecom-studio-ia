// Les personnages blancs de Clap, calculés point par point sur le processeur (aucune carte graphique). Compilé en WebAssembly :
// clang --target=wasm32 -O3 -ffast-math -msimd128 -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,--initial-memory=... -o mannequin.wasm mannequin.c
typedef float F; typedef unsigned char U8; typedef int I;
#define X __attribute__((visibility("default")))
#define MAXP (1080*1920)
#define MAXF 400
#define NF 36
static inline F sq(F x) { return __builtin_sqrtf(x); } static inline F ab(F x) { return __builtin_fabsf(x); } static inline F mn(F a, F b) { return a < b ? a : b; } static inline F mx(F a, F b) { return a > b ? a : b; } static inline F bo(F x) { return x < 0 ? 0 : x > 1 ? 1 : x; } static inline F lis(F x) { x = bo(x); return x * x * (3 - 2 * x); }
void *memset(void *d, int c, unsigned long n) { U8 *p = d; while (n--) *p++ = c; return d; } void *memcpy(void *d, const void *s, unsigned long n) { U8 *p = d; const U8 *q = s; while (n--) *p++ = *q++; return d; }
typedef struct { F x, y, z; } V; static inline V v3(F x, F y, F z) { V r = {x, y, z}; return r; } static inline V pl(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); } static inline V mo(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); } static inline V fo(V a, F s) { return v3(a.x * s, a.y * s, a.z * s); } static inline F sc(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static inline V un(V a) { F l = 1 / sq(sc(a, a) + 1e-12f); return fo(a, l); } static inline V cr(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static F at2(F y, F x) { F a = ab(x), b = ab(y), m = mx(a, b), n = mn(a, b), t = n / (m + 1e-12f), s = t * t; F r = ((((-0.0117719f * s + 0.0514390f) * s - 0.1183490f) * s + 0.1955080f) * s - 0.3329900f) * s * t + t; r = r - 0.0f; if (b > a) r = 1.5707963f - r; if (x < 0) r = 3.1415927f - r; return y < 0 ? -r : r; }
// ——— ce que la page remplit ———
static F FORMES[MAXF * NF], REGLE[64], VISAGE[16 * 24], GAM[4097]; static F PROF[MAXP]; static U8 OUT[MAXP * 4];
X F *formes(void) { return FORMES; } X F *regles(void) { return REGLE; } X F *visages(void) { return VISAGE; } X F *gamma_(void) { return GAM; } X F *prof(void) { return PROF; } X U8 *sortie(void) { return OUT; }
// une forme, prête : t 0 cône arrondi · 1 tête · 2 boîte arrondie · 3 cylindre · 4 anneau
typedef struct { I t, g, m, co, vi; F k; V a, b, d; F ra, rb, l2, rr, a2, il2; V R0, R1, R2; V j; F rj; V te; V cb; F rbo; F px, py, pr, z; } P; static P L[MAXF]; static I NL;
static F cheveux(I c, F u, F v) { F a = ab(u), h; if (c == 1 || c == 4) { F w = u + 0.30f, t = w < 0 ? -w / 1.02f : w / 1.60f; h = mx(-0.72f, 0.79f - 0.66f * t * sq(sq(t)) - 0.05f * lis(ab(w) * 5)); }
	else if (c == 2) h = a < 1.05f ? 0.63f + 0.05f * a * a : 0.685f - (a - 1.05f) * 0.66f; else if (c == 3) { F z = bo((a - 0.62f) * 4); h = 0.62f - 0.16f * a * a; h = h * (1 - lis(z)) - 1.3f * lis(z); } else return 0; return bo((v - h) * 15 + 0.5f); }
static inline F dforme(const P *f, V p) {
	V q = mo(p, f->a);
	if (f->t == 0) { F y = sc(q, f->d), z = y - f->l2; V c = mo(fo(q, f->l2), fo(f->d, y)); F x2 = sc(c, c), y2 = y * y * f->l2, z2 = z * z * f->l2, k = (f->rr < 0 ? -1.f : 1.f) * f->rr * f->rr * x2;
		if ((z < 0 ? -1.f : 1.f) * f->a2 * z2 > k) return sq(x2 + z2) * f->il2 - f->rb; if ((y < 0 ? -1.f : 1.f) * f->a2 * y2 < k) return sq(x2 + y2) * f->il2 - f->ra; return (sq(x2 * f->a2 * f->il2) + y * f->rr) * f->il2 - f->ra; }
	if (f->t == 1) { F l = sq(sc(q, q)), d = l - f->ra; if (!f->co) return d; if (d > f->ra * 0.25f) return d - f->ra * 0.066f; F x = sc(q, f->R0), y = sc(q, f->R1), z = sc(q, f->R2); return (d - f->ra * 0.066f * lis(cheveux(f->co, at2(x, z), at2(y, sq(x * x + z * z))))) * 0.8f; }
	if (f->t == 5) { F e = f->b.x, x = sc(q, f->R0) / e, y = sc(q, f->R1) / e + 0.55f, z = ab(sc(q, f->R2)), T = f->ra, u = ab(x), d; if (y + u > 1) { F a = u - 0.25f, b = y - 0.75f; d = sq(a * a + b * b) - 0.3535534f; } else { F b = y - 1, m = 0.5f * mx(u + y, 0), a = u - m, c = y - m; d = sq(mn(u * u + b * b, a * a + c * c)) * (u > y ? 1.f : -1.f); }
		d = d * e + T; d = d > 0 ? sq(d * d + z * z) - T : z - T; if (f->b.y != 0) { F w = y * 4.5f; w = ab(w - 2 * (F)(I)(w * 0.5f + 8) + 16 - 1); F c = f->b.y * ((w - 0.5f) * 0.16f - x) * e; d = mx(d, c * 0.72f); } return d * 0.92f; }
	F x = ab(sc(q, f->R0)), y = ab(sc(q, f->R1)), z = ab(sc(q, f->R2));
	if (f->t == 2) { F a = x - f->b.x, b = y - f->b.y, c = z - f->b.z, A = mx(a, 0), B = mx(b, 0), C = mx(c, 0); return sq(A * A + B * B + C * C) + mn(mx(a, mx(b, c)), 0) - f->ra; }
	if (f->t == 3) { F a = sq(x * x + z * z) - f->b.x, b = y - f->b.y, A = mx(a, 0), B = mx(b, 0); return mn(mx(a, b), 0) + sq(A * A + B * B) - f->ra; }
	F a = sq(x * x + z * z) - f->b.x; return sq(a * a + y * y) - f->ra;
}
static inline F dist(const short *A, I n, V p, I *qui) {
	F tout = 1e9f, dg = 1e9f, dm = 1e9f; I g = -999, qt = -1, qg = -1;
	for (I i = 0; i < n; i++) { const P *f = &L[A[i]]; if (f->g != g) { if (dg < tout) { tout = dg; qt = qg; } g = f->g; dg = 1e9f; dm = 1e9f; }
		F d = dforme(f, p); if (d < dm) { dm = d; qg = A[i]; } if (dg > 1e8f) { dg = d; continue; }
		F k = f->k; if (k <= 0) { dg = mn(dg, d); continue; } if (f->rj > 0) { F e = ab(dg - d); if (e < k) { V j = mo(p, f->j); k *= 1 - lis(sq(sc(j, j)) / f->rj); } } k += 0.0012f; F h = k - ab(dg - d); dg = mn(dg, d) - (h > 0 ? h * h / (k * 4) : 0); }
	if (dg < tout) { tout = dg; qt = qg; } if (qui) *qui = qt; return tout;
}
// ——— le visage ———
static F ell(F u, F v, F cu, F cv, F a, F b) { F x = (u - cu) / a, y = (v - cv) / b; return (sq(x * x + y * y) - 1) * mn(a, b); }
static F tr(F u, F v, F x0, F y0, F x1, F y1, F c, F w) { F dx = x1 - x0, dy = y1 - y0, t = bo(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy)), b = c * 4 * t * (1 - t), ex = u - x0 - dx * t, ey = v - y0 - dy * t - b; return sq(ex * ex + ey * ey) - w * (0.5f + 2 * t * (1 - t)); }
/** e : sourcil 0, hauteur 1, bouche 2, ouvert 3, yeux 4, regard 5 6, larme 7, sourcil gauche-droite 8, largeur de bouche 9, joues 10 */
static void visage(const F *e, F u, F v, F w, F *noir, F *clair, F *ecl) {
	F n = 0, c = 0, k = 0, iw = 1 / w, rx = e[5] * 0.075f, ry = e[6] * 0.055f, ou = e[4];
	#define AV(d) bo(0.5f - (d) * iw)
	for (F s = -1; s < 2; s += 2) { F cu = s * 0.335f + rx, cv = 0.0f + ry;
		if (ou > 0.14f) { F hy = 0.118f * mn(1.18f, 0.45f + 0.55f * ou), o = AV(ell(u, v, cu, cv, 0.068f, hy)), ba = cv + hy * (ou >= 1 ? 2 : 2 * ou - 1), q = o * AV(v - ba); n = mx(n, q * 0.97f); if (ou < 0.95f) n = mx(n, AV(tr(u, v, cu - 0.088f, ba - 0.014f, cu + 0.088f, ba - 0.014f, 0.022f, 0.013f)) * 0.75f); k = mx(k, q * AV(ell(u, v, cu - 0.02f + rx * 0.15f, cv + hy * 0.42f * mn(1, ou), 0.020f, 0.026f))); }
		else n = mx(n, AV(tr(u, v, cu - 0.09f, cv - 0.01f, cu + 0.09f, cv - 0.01f, e[2] > 0.05f ? 0.05f : -0.05f, 0.015f)) * 0.9f);
		F so = e[0] + s * e[8], ha = 0.255f + e[1], xi = s * 0.165f + rx * 0.6f, xe = s * 0.50f + rx * 0.6f, yi = ha + so * 0.85f, ye = ha - so * 0.85f, q = AV(tr(u, v, xi, yi, xe, ye, 0.026f, 0.033f)); c = mx(c, q); n = mx(n, 0.5f * (1 - q) * bo(0.5f - tr(u, v, xi, yi - 0.03f, xe, ye - 0.03f, 0.026f, 0.030f) * iw * 0.33f)); }
	F b = e[2], o = e[3], lb = 0.118f * (e[9] > 0 ? e[9] : 1), by = -0.315f;
	if (o > 0.012f) n = mx(n, AV(ell(u, v, rx * 0.5f, by, lb * 0.72f, o)) * 0.93f); else n = mx(n, AV(tr(u, v, rx * 0.5f - lb, by + b * 0.5f, rx * 0.5f + lb, by + b * 0.5f, -b, 0.0145f)) * 0.88f);
	if (e[7] > 0) { F a = e[7] - (I)e[7]; k = mx(k, AV(ell(u, v, 0.375f + rx, -0.14f - a * 0.45f, 0.024f, 0.044f)) * 0.8f * (1 - a * a)); }
	*noir = n; *clair = c; *ecl = k;
}
// ——— la caméra, la lumière, l'image ———
static I W, H; static F foc, cx, cy; static V O, FD, DR, UP; static inline V rayon(F px, F py) { F a = (px - cx) / foc, b = -(py - cy) / foc; return un(pl(FD, pl(fo(DR, a), fo(UP, b)))); }
static V cle, bord, ccle, cciel, csol, cbord; static F fcle, fbord;
static F TB[MAXP]; static short IDB[MAXP]; static V NB[MAXP]; typedef struct { F t, ao, om; short g; U8 ok; } B; static B BL[(1080 / 4 + 2) * (1920 / 4 + 2)]; static I BW, BH;
#define C 16
static short AP[(1080 / C + 1) * (1920 / C + 1) * 56], AL[(1080 / C + 1) * (1920 / C + 1) * 160]; static U8 NP[(1080 / C + 1) * (1920 / C + 1)], NA[(1080 / C + 1) * (1920 / C + 1)];
static V normale(const short *A0, I n0, V p, I q) { short A[56]; I n = 0; F e = 0.0035f; if (q >= 0) { I g = L[q].g; for (I i = 0; i < n0; i++) if (L[A0[i]].g == g) A[n++] = A0[i]; if (L[q].m == 0) e = 0.010f; else if (L[q].m > 2) e = 0.0015f; } F a = dist(A, n, v3(p.x + e, p.y - e, p.z - e), 0), b = dist(A, n, v3(p.x - e, p.y - e, p.z + e), 0), c = dist(A, n, v3(p.x - e, p.y + e, p.z - e), 0), d = dist(A, n, v3(p.x + e, p.y + e, p.z + e), 0); return un(v3(a - b - c + d, -a - b + c + d, -a + b - c + d)); }
/** la liste courte : les formes à moins de ra d'un trait qui part de p vers d, long de lo */
static I courte(const short *A, I n, V p, V d, F lo, F ra, short *R) { I m = 0; for (I i = 0; i < n; i++) { const P *f = &L[A[i]]; V v = mo(f->cb, p); F t = mn(lo, mx(0, sc(v, d))); v = mo(v, fo(d, t)); F r = f->rbo + ra; if (sc(v, v) < r * r) R[m++] = A[i]; } return m; }
static F creux(const short *A0, I n0, V p, V N) { short A[160]; I n = courte(A0, n0, p, N, 0.40f, 0.36f, A); F ao = 0, w = 1; for (I i = 1; i <= 4; i++) { F k = 0.023f * i * i; ao += (k - dist(A, n, pl(p, fo(N, k)), 0)) * w; w *= 0.62f; } return mx(0.10f, 1 - bo(ao * 2.3f)); }
static F ombre(const short *A0, I n0, V p, V N, F dur) { short A[160]; I n = courte(A0, n0, p, cle, 1.5f, dur * 1.55f + 0.03f, A); if (!n) return 1; F om = 1, k = 0.03f; V q = pl(p, fo(N, 0.014f)); for (I i = 0; i < 16 && k < 1.5f; i++) { F v = dist(A, n, pl(q, fo(cle, k)), 0); om = mn(om, 0.5f + 0.5f * v / (dur * k)); if (om < 0.02f) break; k += mn(0.16f, mx(0.022f + k * 0.07f, v * 0.8f)); } return lis(om); }
static short TOUT[MAXF];
static F portee(V p, F dur) { short A[160]; I m = 0; F lo = 1.9f, ra = dur * 1.7f + 0.03f; for (I i = 0; i < NL && m < 160; i++) { const P *f = &L[i]; V v = mo(f->cb, p); F t = mn(lo, mx(0, sc(v, cle))); v = mo(v, fo(cle, t)); F r = f->rbo + ra; if (sc(v, v) < r * r) A[m++] = i; } if (!m) return 1;
	F om = 1, k = 0.03f; for (I i = 0; i < 20 && k < lo; i++) { F v = dist(A, m, pl(p, fo(cle, k)), 0), e = bo((lo - k) * 1.4f); om = mn(om, 1 - e * (1 - bo(0.5f + 0.5f * v / (dur * k + 0.01f)))); if (om < 0.02f) break; k += mn(0.16f, mx(0.022f + k * 0.06f, v * 0.8f)); } return lis(om); }
static inline F marche(const short *A, I n, V r, F t, F tx, I *qui, F *pres) { F s = 1; I i = 0; for (; i < 56; i++) { s = dist(A, n, pl(O, fo(r, t)), qui); if (s < 0.0008f) return t; t += s * 0.96f; if (t > tx) return -1; } return s < 0.005f ? t : -1; }
static inline U8 g8(F v) { I i = (I)(bo(v) * 4096); return (U8)GAM[i]; }
static V couleur(const P *q, V p, V r, V N, F t, F ao, F om) {
	F nl = sc(N, cle), x = bo((nl + 0.24f) / 1.24f), dif = x * sq(sq(x)) * (0.10f + 0.90f * om), ciel = 0.5f + 0.5f * N.y, fr = bo(1 + sc(N, r)), ri = fr * fr * sq(fr) * bo(sc(N, bord) * 0.8f + 0.3f) * ao, sp = 0.05f; V A = v3(0.80f, 0.805f, 0.82f);
	if (q->m == 3) { A = v3(0.040f, 0.045f, 0.055f); sp = 0.22f; } else if (q->m == 4) A = v3(0.66f, 0.67f, 0.70f); else if (q->m == 5) return q->te; else if (q->m == 6) { A = q->te; sp = 0.16f; }
	F noir = 0, clair = 0, ecl = 0; if (q->m == 1 && q->vi >= 0) { V e = mo(p, q->a); F lx = sc(e, q->R0), ly = sc(e, q->R1), lz = sc(e, q->R2), h = sq(lx * lx + lz * lz); if (lz > -0.25f * q->ra) { F u = at2(lx, lz), v = at2(ly, h); F cv = 1 - v * v * 0.36f; if (ab(u) < 1.35f) visage(&VISAGE[q->vi * 24], u * cv, v, 1.25f * t / foc / q->ra / mx(0.34f, -sc(N, r)), &noir, &clair, &ecl); } }
	V h = un(mo(cle, r)); F s = bo(sc(N, h)), s2 = s * s, s8 = s2 * s2 * s2 * s2, sg = s8 * s8 * s8 * s2 * sp * om; F lu = fcle * dif; V R; F *a = &A.x, *c = &ccle.x, *ci = &cciel.x, *so = &csol.x, *b = &cbord.x, *o = &R.x;
	for (I i = 0; i < 3; i++) { F v = a[i] * (lu * c[i] + (ci[i] * ciel + so[i] * (1 - ciel)) * ao + ri * fbord * b[i]) + sg * c[i]; v = v * (1 - noir) + 0.012f * noir; v += clair * 0.12f * v + ecl * 0.75f; o[i] = v; } return R; }
static inline F ton(F v) { return v * 1.06f / (1 + v * 0.16f); }
X void preparer(I n) { NL = n > MAXF ? MAXF : n; for (I i = 0; i < NL; i++) { F *s = &FORMES[i * NF]; P *f = &L[i]; f->t = s[0]; f->g = s[1]; f->k = s[2]; f->m = s[3]; f->a = v3(s[4], s[5], s[6]); f->b = v3(s[7], s[8], s[9]); f->ra = s[10]; f->rb = s[11]; f->R0 = v3(s[12], s[13], s[14]); f->R1 = v3(s[15], s[16], s[17]); f->R2 = v3(s[18], s[19], s[20]); f->j = v3(s[21], s[22], s[23]); f->rj = s[24]; f->co = s[25]; f->te = v3(s[26], s[27], s[28]); f->vi = s[29];
	if (f->t == 0) { f->d = mo(f->b, f->a); f->l2 = sc(f->d, f->d) + 1e-9f; f->rr = f->ra - f->rb; f->a2 = f->l2 - f->rr * f->rr; f->il2 = 1 / f->l2; f->cb = fo(pl(f->a, f->b), 0.5f); f->rbo = sq(f->l2) * 0.5f + mx(f->ra, f->rb); } else { f->cb = f->a; f->rbo = f->t == 1 ? f->ra * 1.1f : f->t == 2 ? sq(sc(f->b, f->b)) + f->ra : f->t == 3 ? sq(f->b.x * f->b.x + f->b.y * f->b.y) + f->ra : f->t == 5 ? f->b.x * 0.75f + f->ra : f->b.x + f->ra; TOUT[i] = i; } } }
/** l, h : l'image ; avecProf : le décor a une profondeur ; ombres : poser les ombres sur le décor. Rend le nombre de points touchés. */
X I dessiner(I l, I h, I avecProf, I ombres) {
	W = l; H = h; F *r = REGLE; O = v3(r[0], r[1], r[2]); FD = un(mo(v3(r[3], r[4], r[5]), O)); DR = un(cr(FD, v3(r[6], r[7], r[8]))); UP = cr(DR, FD); foc = r[9] * h; cx = l * 0.5f + r[10] * l; cy = h * 0.5f + r[11] * h; cle = un(v3(r[12], r[13], r[14])); fcle = r[15]; ccle = v3(r[16], r[17], r[18]); cciel = v3(r[19], r[20], r[21]); csol = v3(r[22], r[23], r[24]); bord = un(v3(r[25], r[26], r[27])); fbord = r[28]; cbord = v3(r[29], r[30], r[31]); F dur = r[32] > 0 ? r[32] : 0.13f, fo1 = r[33] > 0 ? r[33] : 0.75f;
	memset(OUT, 0, (unsigned long)l * h * 4); I nx = (l + C - 1) / C, ny = (h + C - 1) / C; BW = (l + 3) / 4; BH = (h + 3) / 4; I tou = 0;
	for (I i = 0; i < NL; i++) { P *f = &L[i]; V v = mo(f->cb, O); f->z = sc(v, FD); F R = f->rbo + f->k * 0.3f + 0.006f, z = mx(f->z, 0.05f); f->px = cx + sc(v, DR) / z * foc; f->py = cy - sc(v, UP) / z * foc; f->pr = R / sq(mx(0.004f, z * z - R * R)) * foc * 1.06f; if (f->z < -R) f->pr = -1e6f; }
	for (I i = 0; i < l * h; i++) IDB[i] = -1; for (I i = 0; i < BW * BH; i++) { BL[i].ok = 0; BL[i].t = 1e9f; BL[i].ao = 1; BL[i].om = 1; }
	for (I j = 0; j < ny; j++) for (I i = 0; i < nx; i++) { I c = j * nx + i, a = 0, b = 0; F x0 = i * C - 2, x1 = x0 + C + 4, y0 = j * C - 2, y1 = y0 + C + 4; for (I k = 0; k < NL; k++) { P *f = &L[k]; F ex = mx(mx(x0 - f->px, 0), f->px - x1), ey = mx(mx(y0 - f->py, 0), f->py - y1), e2 = ex * ex + ey * ey; if (f->pr > 0 && e2 < f->pr * f->pr && a < 56) AP[c * 56 + a++] = k; F m = f->pr + 0.42f / mx(0.3f, f->z) * foc; if (f->pr > 0 && e2 < m * m && b < 160) AL[c * 160 + b++] = k; } NP[c] = a; NA[c] = b; }
	// 1. les formes : un bloc de 4 × 4 avance d'abord d'un seul geste, puis chaque point finit ; creux et ombres une fois par bloc
	for (I bj = 0; bj < BH; bj++) for (I bi = 0; bi < BW; bi++) { I c = (bj * 4 / C) * nx + bi * 4 / C, n = NP[c]; B *b = &BL[bj * BW + bi]; F xc = bi * 4 + 2, yc = bj * 4 + 2; V rc = rayon(xc, yc);
		if (n) { const short *A = &AP[c * 56]; F t0 = 1e9f, tx = 0; for (I k = 0; k < n; k++) { const P *f = &L[A[k]]; t0 = mn(t0, f->z - f->rbo - 0.05f); tx = mx(tx, (f->z + f->rbo) * 1.4f + 0.1f); } t0 = mx(0.05f, t0); F co = 3.1f / foc, t = t0; I vide = 0; for (I k = 0; k < 40; k++) { F s = dist(A, n, pl(O, fo(rc, t)), 0) - co * t; if (s < 0.002f) break; t += s * 0.96f; if (t > tx) { vide = 1; break; } } if (!vide) { V pb = pl(O, fo(rc, t)); short Q[56]; I nq = 0; for (I k = 0; k < n; k++) { const P *f = &L[A[k]]; if (dforme(f, pb) < 0.11f + f->k) Q[nq++] = A[k]; } F tb = t; t = mx(t0, t - co * t * 0.5f);
			for (I y = bj * 4; y < mn(h, bj * 4 + 4); y++) for (I x = bi * 4; x < mn(l, bi * 4 + 4); x++) { V ra = rayon(x + 0.5f, y + 0.5f); I q = -1; F d = marche(Q, nq, ra, t, tb + 0.045f, &q, 0); const short *A2 = Q; I n2 = nq; if (d < 0) { d = marche(A, n, ra, t, tx, &q, 0); if (d > tb + 0.045f) { A2 = A; n2 = n; } } if (d < 0) continue; I k = y * l + x; if (avecProf && PROF[k] < d * sc(ra, FD)) continue; TB[k] = d; IDB[k] = q; NB[k] = normale(A2, n2, pl(O, fo(ra, d)), q); tou++; if (!b->ok || (x & 3) == 2 && (y & 3) == 2) { b->ok = 1; b->t = d; b->g = q >= 0 ? L[q].g : -1; xc = x; yc = y; } }
			
#ifdef E1
	if (0)
#endif
	if (b->ok) { I x = xc, y = yc, k = y * l + x; V p = pl(O, fo(rayon(x + 0.5f, y + 0.5f), TB[k])); const short *G = &AL[c * 160]; I m = NA[c]; b->ao = creux(G, m, p, NB[k]); b->om = sc(NB[k], cle) > -0.24f ? ombre(TOUT, NL, p, NB[k], dur) : 1; } } }
		// 2. l'ombre des personnages sur le décor
		if (!b->ok && avecProf && ombres) { I x = mn(l - 1, bi * 4 + 2), y = mn(h - 1, bj * 4 + 2); F z = PROF[y * l + x]; if (z < 40) { V ra = rayon(x + 0.5f, y + 0.5f), p = pl(O, fo(ra, (z - 0.012f) / sc(ra, FD))); const short *G = &AL[c * 160]; I m = NA[c]; F d = m ? dist(G, m, p, 0) : 1; b->t = z; b->ao = 0.42f + 0.58f * sq(bo(d / 0.24f)); b->om = portee(p, dur * 1.5f); b->ok = 2; } } }
#ifdef E2
	return tou;
#endif
	// 3. les couleurs
	for (I y = 0; y < h; y++) for (I x = 0; x < l; x++) { I k = y * l + x, q = IDB[k]; F gx = (x + 0.5f) * 0.25f - 0.5f, gy = (y + 0.5f) * 0.25f - 0.5f; I i0 = gx < 0 ? 0 : (I)gx, j0 = gy < 0 ? 0 : (I)gy; F u = bo(gx - i0), v = bo(gy - j0), sa = 0, so = 0, sw = 0; I i1 = i0 + 1 < BW ? i0 + 1 : i0, j1 = j0 + 1 < BH ? j0 + 1 : j0; B *b[4] = {&BL[j0 * BW + i0], &BL[j0 * BW + i1], &BL[j1 * BW + i0], &BL[j1 * BW + i1]}; F w[4] = {(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v};
		if (q >= 0) { F t = TB[k]; for (I i = 0; i < 4; i++) if (b[i]->ok == 1 && ab(b[i]->t - t) < 0.06f) { F e = w[i] + 0.002f; if (b[i]->g != L[q].g) continue; sa += b[i]->ao * e; so += b[i]->om * e; sw += e; } V ra = rayon(x + 0.5f, y + 0.5f), p = pl(O, fo(ra, t)); F ao, om; F lo = 2, hi = -1; for (I i = 0; i < 4; i++) if (b[i]->ok == 1 && ab(b[i]->t - t) < 0.06f && b[i]->g == L[q].g) { lo = mn(lo, b[i]->om); hi = mx(hi, b[i]->om); } if (sw > 0.0005f) { ao = sa / sw; om = so / sw; if (hi - lo > 0.10f) { I c = (y / C) * nx + x / C; om = ombre(TOUT, NL, p, NB[k], dur); } } else { I c = (y / C) * nx + x / C; ao = creux(&AL[c * 160], NA[c], p, NB[k]); om = ombre(TOUT, NL, p, NB[k], dur); }
			V e = couleur(&L[q], p, ra, NB[k], t, ao, om); OUT[k * 4] = g8(ton(e.x)); OUT[k * 4 + 1] = g8(ton(e.y)); OUT[k * 4 + 2] = g8(ton(e.z)); OUT[k * 4 + 3] = 255; }
		else if (avecProf && ombres) { F z = PROF[k]; for (I i = 0; i < 4; i++) { F e = w[i]; if (b[i]->ok == 2 && ab(b[i]->t - z) < 0.12f + z * 0.03f) { sa += b[i]->ao * e; so += b[i]->om * e; sw += e; } else if (!b[i]->ok) { sa += e; so += e; sw += e; } } if (sw > 0.001f) { F o = 1 - (1 - (1 - sa / sw) * 0.85f) * (1 - (1 - so / sw) * fo1 * 0.7f); OUT[k * 4 + 3] = (U8)(255 * bo(o)); } } }
#ifdef E3
	return tou;
#endif
	// 4. les bords : quatre rayons de plus, pour des contours nets sans marches d'escalier
	static const F DX[4] = {0.125f, 0.625f, 0.875f, 0.375f}, DY[4] = {0.375f, 0.125f, 0.625f, 0.875f};
	for (I y = 0; y < h; y++) for (I x = 0; x < l; x++) { I k = y * l + x, q = IDB[k], g = q < 0 ? -9 : L[q].g * 8 + L[q].m, e = 0; F t = TB[k]; I v[4] = {x ? k - 1 : k, x < l - 1 ? k + 1 : k, y ? k - l : k, y < h - 1 ? k + l : k}; for (I i = 0; i < 4 && !e; i++) { I r1 = IDB[v[i]], g1 = r1 < 0 ? -9 : L[r1].g * 8 + L[r1].m; e = g1 != g || (q >= 0 && (ab(TB[v[i]] - t) > 0.035f || sc(NB[v[i]], NB[k]) < 0.80f)); } if (!e) continue;
		I c = (y / C) * nx + x / C, n = NP[c]; const short *A = &AP[c * 56]; if (!n) continue; F t0 = 1e9f, tx = 0; for (I i = 0; i < n; i++) { const P *f = &L[A[i]]; t0 = mn(t0, f->z - f->rbo - 0.05f); tx = mx(tx, (f->z + f->rbo) * 1.4f + 0.1f); } t0 = mx(0.05f, t0); { F pr = 1e9f, lo = 0; I plein = 1; for (I i = -1; i < 4; i++) { I w = i < 0 ? k : v[i]; if (IDB[w] < 0) { plein = 0; continue; } pr = mn(pr, TB[w]); lo = mx(lo, TB[w]); } if (pr < 1e8f) { t0 = mx(t0, pr - 0.05f); if (plein) tx = mn(tx, lo + 0.12f); } } V s = v3(0, 0, 0); I nb = 0; B *b = &BL[(y / 4) * BW + x / 4]; F om0 = b->ok == 2 ? 0 : 0; U8 fond = IDB[k] < 0 ? OUT[k * 4 + 3] : 0;
		for (I i = 0; i < 4; i++) { V ra = rayon(x + DX[i], y + DY[i]); I qq = -1; F d = marche(A, n, ra, t0, tx, &qq, 0); if (d < 0 || qq < 0 || (avecProf && PROF[k] < d * sc(ra, FD))) continue; V p = pl(O, fo(ra, d)), N = normale(A, n, p, qq); F ao = 1, om = 1; F md = 1e9f; I mg = 0; for (I jj = -1; jj < 2; jj++) for (I ii = -1; ii < 2; ii++) { I bx = x / 4 + ii, by = y / 4 + jj; if (bx < 0 || by < 0 || bx >= BW || by >= BH) continue; B *z = &BL[by * BW + bx]; if (z->ok != 1) continue; F dd = ab(z->t - d) + (z->g != L[qq].g ? 1 : 0) + 0.002f * (ii * ii + jj * jj); if (dd < md) { md = dd; ao = z->ao; om = z->om; mg = z->g == L[qq].g; } } if (!mg) { ao = creux(&AL[c * 160], NA[c], p, N); om = ombre(TOUT, NL, p, N, dur); } V e2 = couleur(&L[qq], p, ra, N, d, ao, om); s = pl(s, v3(ton(e2.x), ton(e2.y), ton(e2.z))); nb++; }
		if (nb) { F iv = 1.f / nb; F pf = nb * 0.25f, al = pf + fond / 255.f * (1 - pf), q0 = pf / al; OUT[k * 4] = (U8)(g8(s.x * iv) * q0); OUT[k * 4 + 1] = (U8)(g8(s.y * iv) * q0); OUT[k * 4 + 2] = (U8)(g8(s.z * iv) * q0); OUT[k * 4 + 3] = (U8)(255 * al); } else if (q >= 0) { OUT[k * 4 + 3] = 0; } (void)om0; }
	return tou;
}
