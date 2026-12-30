// redresse une vue du bureau vers une autre place de caméra : chaque petit carré de la vue est posé dans l'espace grâce à sa profondeur, puis redessiné vu de l'autre place (le plus proche cache le plus loin).
// sortie : pour chaque point de l'image finale, où le lire dans la vue de départ (mu, mv), et sa profondeur (zb ; 1e9 = rien vu)
#include <math.h>
#include <stdlib.h>
void redresse(const float *Z, int l, int h, const float *K, int L, int H, float *mu, float *mv, float *zb) {
	// K : matrice 3×3 (de la vue vers la sortie), translation 3, focale de la vue, focale de la sortie
	const float *R = K, *T = K + 9; float F = K[12], G = K[13]; float *P = malloc(sizeof(float) * 3 * l * h); long N = (long)L * H; for (long i = 0; i < N; i++) { zb[i] = 1e9f; mu[i] = mv[i] = -1; }
	for (int y = 0; y < h; y++) for (int x = 0; x < l; x++) { float z = Z[y * l + x], a = (x + .5f - l * .5f) / F * z, b = -(y + .5f - h * .5f) / F * z, c = -z; float X = R[0] * a + R[1] * b + R[2] * c + T[0], Y = R[3] * a + R[4] * b + R[5] * c + T[1], W = -(R[6] * a + R[7] * b + R[8] * c + T[2]); float *p = P + 3 * (y * l + x); if (z <= 0 || W < .05f) { p[2] = -1; continue; } p[0] = L * .5f + G * X / W - .5f; p[1] = H * .5f - G * Y / W - .5f; p[2] = W; }
	for (int y = 0; y + 1 < h; y++) for (int x = 0; x + 1 < l; x++) {
		const float *p[4] = {P + 3 * (y * l + x), P + 3 * (y * l + x + 1), P + 3 * ((y + 1) * l + x), P + 3 * ((y + 1) * l + x + 1)}; const float cu[4] = {0, 1, 0, 1}, cv[4] = {0, 0, 1, 1}; float zmi = 1e9f, zma = 0; int ok = 1;
		for (int k = 0; k < 4; k++) { if (p[k][2] < 0) ok = 0; if (p[k][2] < zmi) zmi = p[k][2]; if (p[k][2] > zma) zma = p[k][2]; }
		if (!ok || zma - zmi > .035f * zmi + .02f) continue;   // un bord : on ne tend pas de peau entre l'objet et le mur
		for (int t = 0; t < 2; t++) { int i0 = t ? 3 : 0, i1 = t ? 2 : 1, i2 = t ? 1 : 2; const float *A = p[i0], *B = p[i1], *C = p[i2]; float d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (d <= 1e-6f) continue;   // vu de dos
			int x0 = (int)ceilf(fminf(A[0], fminf(B[0], C[0])) - .02f), x1 = (int)floorf(fmaxf(A[0], fmaxf(B[0], C[0])) + .02f), y0 = (int)ceilf(fminf(A[1], fminf(B[1], C[1])) - .02f), y1 = (int)floorf(fmaxf(A[1], fmaxf(B[1], C[1])) + .02f); if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= L) x1 = L - 1; if (y1 >= H) y1 = H - 1;
			for (int v = y0; v <= y1; v++) for (int u = x0; u <= x1; u++) { float b = ((u - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (v - A[1])) / d, c = ((B[0] - A[0]) * (v - A[1]) - (u - A[0]) * (B[1] - A[1])) / d, a = 1 - b - c; if (a < -.02f || b < -.02f || c < -.02f) continue; float z = a * A[2] + b * B[2] + c * C[2]; long i = (long)v * L + u; if (z < zb[i]) { zb[i] = z; mu[i] = x + a * cu[i0] + b * cu[i1] + c * cu[i2]; mv[i] = y + a * cv[i0] + b * cv[i1] + c * cv[i2]; } } } }
	free(P);
}
