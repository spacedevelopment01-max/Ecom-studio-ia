// Le moteur de la pub 3D de Clap : un vrai espace en trois dimensions, une caméra qui ne s'arrête jamais, un flou de mouvement comme au cinéma.
// Tout est une fonction de l'instant t : on peut demander n'importe quelle image, dans n'importe quel ordre.
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {T, RoundedBoxGeometry};
export const VT = new URLSearchParams(location.search).has('v'), W = VT ? 1080 : 1920, H = VT ? 1920 : 1080, BT = .375, BAR = 1.5, PI = Math.PI, TAU = PI * 2;
export const C = {ja: '#ffc400', nu: '#10154a', cr: '#fff4dc', co: '#ff3b30', bl: '#2447ff', me: '#06d494', vi: '#7a2cff', ro: '#ff2f8e', cy: '#12bfff', or: '#ff7a00', bc: '#ffffff', no: '#070a24'};
export const PAL = [C.ja, C.co, C.bl, C.me, C.vi, C.ro, C.cy, C.or];
// ------------------------------------------------ les courbes
export const borne = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, k01 = (t, a, b) => borne((t - a) / (b - a)), mel = (a, b, k) => a + (b - a) * k;
export const sort = (k, p = 3) => 1 - (1 - borne(k)) ** p, entre = (k, p = 3) => borne(k) ** p, doux = (k) => { k = borne(k); return k * k * (3 - 2 * k); };
export const ress = (t, f = 2.6, d = 8) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * f * t);   // un ressort : dépasse, puis se pose
export const choc = (t, d = 9) => t < 0 ? 0 : Math.exp(-d * t);
export const temps = (t, d = 6) => Math.exp(-d * (((t / BT) % 1 + 1) % 1) * BT * 1.4);   // le battement de la musique
export const alea = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); }, al = (i, s, a, b) => a + (b - a) * alea(i, s);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// ------------------------------------------------ le rendu
const toile = document.getElementById('c'); export const R = new T.WebGLRenderer({canvas: toile, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); R.setPixelRatio(1); R.setSize(W, H, false); R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
const rt = (type) => new T.WebGLRenderTarget(W, H, {type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: type === T.HalfFloatType, generateMipmaps: false}), brut = rt(T.HalfFloatType), somme = rt(T.FloatType);
const plein = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sceneQ = new T.Scene(); quad.frustumCulled = false; sceneQ.add(quad);
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mSomme = new T.ShaderMaterial({uniforms: {t: {value: brut.texture}, p: {value: 1}}, vertexShader: VS, fragmentShader: 'uniform sampler2D t; uniform float p; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(1.6)) * p, 1.); }', blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, transparent: true});
export const POST = {flash: 0, teinte: new T.Color('#fff'), ecart: 0, vitesse: 0, ombre: .22, gris: 0};
const mFin = new T.ShaderMaterial({uniforms: {t: {value: somme.texture}, flash: {value: 0}, teinte: {value: new T.Color()}, ecart: {value: 0}, vitesse: {value: 0}, ombre: {value: 0}, g: {value: 0}}, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
	uniform sampler2D t; uniform float flash, ecart, vitesse, ombre, g; uniform vec3 teinte; varying vec2 vUv;
	vec3 lis(vec2 u){ return texture2D(t, clamp(u, .0005, .9995)).rgb; }
	float gr(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + g) * 43758.5453); }
	void main(){ vec2 d = vUv - .5; float r = length(d * ${VT ? 'vec2(1., 1.5)' : 'vec2(1.78, 1.)'}); vec3 c;
		if (vitesse > .001) { c = vec3(0.); float s = 0.; for (int i = 0; i < 12; i++) { float k = float(i) / 11.; float p = 1. - .5 * k; c += lis(.5 + d * (1. - vitesse * k * r)) * p; s += p; } c /= s; } else c = lis(vUv);
		if (ecart > .0001) { vec2 e = d * ecart * (.4 + r); c.r = mix(c.r, lis(vUv + e).r, .9); c.b = mix(c.b, lis(vUv - e).b, .9); }
		c *= 1. - ombre * smoothstep(.45, 1.25, r); float mx = max(c.r, max(c.g, c.b)); if (mx > 1.) c = mix(c / mx, vec3(1.), .30 * (1. - 1. / mx)); c = mix(c, teinte, flash); c = max(c, 0.); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
		c = mix(c, c * c * (3. - 2. * c), .16); c += (gr(gl_FragCoord.xy) - .5) * .012; gl_FragColor = vec4(c, 1.); }`});
export const cam = new T.PerspectiveCamera(55, W / H, .05, 600);
const pm = new T.PMREMGenerator(R); export const AIR = pm.fromScene(new RoomEnvironment(), .03).texture;
// ------------------------------------------------ les matières
const cM = new Map(), memo = (q, f) => { if (!cM.has(q)) cM.set(q, f()); return cM.get(q); };
export const laque = (c, r = .28, e = .22) => memo(`l${c}${r}${e}`, () => new T.MeshStandardMaterial({color: c, roughness: r, metalness: 0, emissive: c, emissiveIntensity: e, envMapIntensity: .9}));   // un plastique brillant, couleur franche
export const metal = (c, r = .22) => memo(`m${c}${r}`, () => new T.MeshStandardMaterial({color: c, roughness: r, metalness: .85, emissive: c, emissiveIntensity: .25, envMapIntensity: 1.3}));
export const plat = (c, o = {}) => memo(`p${c}${JSON.stringify(o)}`, () => new T.MeshBasicMaterial({color: c, ...o}));
// ------------------------------------------------ les images qui bougent
const clips = {}; export const NB = {mur: 95, mur2: 64, roue: 80, dessin: 72, dossier: 72, peur: 87, quiz: 72, film: 1050, carte: 72, course2: 90, quiz2: 72, etsi: 72, decryptage: 72, dessinvie: 72, pays: 45};
const tex = (im) => { const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = !!im; return t; };
export const clip = (n) => clips[n] ??= {t: tex(null), i: -1, m: new T.MeshBasicMaterial({side: T.DoubleSide})}; const charge = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(u); i.src = u; });
export async function montre(n, i) { const c = clip(n); i = ((Math.floor(i) % NB[n]) + NB[n]) % NB[n]; if (c.i === i) return; const im = await charge(`../clips/${n}/${String(i).padStart(4, '0')}.jpg`); await im.decode().catch(() => 0); c.t.dispose(); c.t.image = im; c.t.needsUpdate = true; if (!c.m.map) { c.m.map = c.t; c.m.needsUpdate = true; } c.i = i; }
export const planche = async (u) => tex(await charge(u));
// ------------------------------------------------ les formes
const rond = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
export const feuille = (w, h, r = .1, z = [0, 0, 1, 1]) => { const g = new T.ShapeGeometry(rond(w, h, r), 5), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, z[0] + z[2] * (p.getX(i) / w + .5), z[1] + z[3] * (p.getY(i) / h + .5)); return g; };
export const case_ = (i, c, l, m = .004) => [(i % c + m) / c, 1 - (Math.floor(i / c) + 1 - m) / l, (1 - 2 * m) / c, (1 - 2 * m) / l];   // la case i d'une planche de c colonnes et l lignes
export const pave = (w, h, d, r = .1) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const maille = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
export const groupe = (...o) => { const g = new T.Group(); g.add(...o.filter(Boolean)); return g; };
export const STYLES = window.STYLES, iS = (n) => STYLES.indexOf(n);
export const tuile = (i, w = 1.8, m = 'mur') => maille(feuille(w, w * 16 / 9, w * .09, case_(i % 37, 8, 5)), clip(m).m);
export function telephone(source, h = 5, i = null) {   // un téléphone qui joue une vraie vidéo de Clap
	const w = h * .5, g = groupe(maille(pave(w, h, h * .055, h * .075), laque('#1b2266', .2, .12))), e = maille(feuille(w * .93, h * .962, h * .062, i === null ? [0, 0, 1, 1] : i), clip(source).m); e.position.z = h * .0285; g.add(e); g.userData.ecran = e;
	const ile = maille(feuille(w * .27, h * .028, h * .014), plat('#04061a')); ile.position.set(0, h * .435, h * .030); g.add(ile); const dos = maille(pave(w * .42, h * .2, h * .02, h * .03), laque('#2b3490', .2, .15)); dos.position.set(-w * .2, h * .35, -h * .03); g.add(dos); return g; }
// ------------------------------------------------ les mots en relief
let police; const cG = new Map(); const glyphe = (c, ep, bi) => { const q = c + ep + '_' + bi; if (!cG.has(q)) { const g = new TextGeometry(c, {font: police, size: 1, depth: ep, curveSegments: 6, bevelEnabled: bi > 0, bevelThickness: bi, bevelSize: bi * .7, bevelOffset: -bi * .3, bevelSegments: 2}); g.translate(0, 0, -ep / 2); cG.set(q, g); } return cG.get(q); };
export function mot(txt, {s = 1, ep = .28, bi = .03, face = C.bc, cote = C.nu, serre = -.028, mf = null, mc = null} = {}) {
	const g = new T.Group(), L = []; let x = 0; const G = window.POLICE.glyphs, k = 1 / .7;   // k : la lettre capitale fait à peu près 1 de haut
	for (const c of txt) { const a = (G[c]?.ha ?? 300) / 1000; if (c !== ' ') { const geo = glyphe(c, ep, bi), m = new T.Mesh(geo, [mf ?? laque(face, .3, .34), mc ?? laque(cote, .35, .2)]), p = new T.Group(); m.position.set(-a / 2, -.33, 0); p.add(m); p.position.x = x + a / 2; g.add(p); L.push(p); } x += a + serre; }
	const l = x - serre; for (const p of L) { p.position.x -= l / 2; p.userData.x = p.position.x; } g.scale.setScalar(s * k); g.userData = {L, l: l * k * s, s: s * k}; return g; }
export const lettres = (g, f) => g.userData.L.forEach((p, i, A) => f(p, i, A.length, p.userData.x));
// chaque lettre arrive de très près et s'écrase à sa place
export const frappe = (g, t, {pas = .022, z = 7, tour = 1.2, f = 3.2, d = 11} = {}) => lettres(g, (p, i) => { const u = t - i * pas, k = ress(u, f, d); p.visible = u > -.02; p.position.z = (1 - k) * z; p.position.y = (1 - k) * .6 * (i % 2 ? 1 : -1); p.rotation.set((1 - k) * tour * (i % 2 ? 1 : -1), (1 - k) * tour * .8, (1 - k) * .5); p.scale.setScalar(Math.max(.001, .4 + .6 * k)); });
export const pulverise = (g, t, {v = 9, g_ = 14, s = 0} = {}) => { if (t > 0) lettres(g, (p, i) => { const a = al(i, s, -1, 1), b = al(i, s + 1, .2, 1.1), c = al(i, s + 2, .3, 1.2); p.position.set(p.userData.x + a * v * t, b * v * .7 * t - g_ * t * t / 2, c * v * 1.2 * t); p.rotation.set(t * al(i, s + 3, -9, 9), t * al(i, s + 4, -9, 9), t * al(i, s + 5, -7, 7)); }); };
// ------------------------------------------------ les nuées (confettis, éclats, billes) : n objets dessinés d'un coup
const M4 = new T.Matrix4(), Q = new T.Quaternion(), Eu = new T.Euler(), Pp = V(), Ss = V();
export function nuee(n, geo, mat, couleurs = null) { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; if (couleurs) for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color(couleurs[i % couleurs.length])); m.userData.place = (f) => { for (let i = 0; i < n; i++) { const [x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] = f(i, n); M4.compose(Pp.set(x, y, z), Q.setFromEuler(Eu.set(rx, ry, rz)), Ss.set(sx, sy, sz)); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; }; return m; }
export const blanc = (o = {}) => new T.MeshStandardMaterial({color: '#fff', roughness: .3, envMapIntensity: .8, emissive: '#fff', emissiveIntensity: 0, ...o});
export const confettis = (n = 260) => nuee(n, new T.BoxGeometry(.22, .34, .02), new T.MeshBasicMaterial({color: '#fff', side: T.DoubleSide}), PAL.concat(['#fff']));
export const souffle = (m, t, {o = [0, 0, 0], v = 14, g = 9, fr = 1.6, e = 1, dz = 1} = {}) => { m.visible = t > 0; if (t > 0) m.userData.place((i) => { const a = al(i, 1, 0, TAU), b = Math.acos(al(i, 2, -1, 1)), q = v * al(i, 3, .25, 1) * (1 - Math.exp(-fr * t)) / fr; return [o[0] + Math.sin(b) * Math.cos(a) * q, o[1] + Math.cos(b) * q - g * .5 * t * t * .35, o[2] + Math.sin(b) * Math.sin(a) * q * dz, t * al(i, 4, -9, 9), t * al(i, 5, -9, 9), i, e * al(i, 6, .6, 1.5)]; }); };
// ------------------------------------------------ les fonds : une grande bulle peinte, toujours en mouvement
export function fond(scene, c1, c2, mode = 0, n = 12, v = .5, c3 = null) {
	const m = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, depthTest: false, uniforms: {a: {value: new T.Color(c1)}, b: {value: new T.Color(c2)}, c: {value: new T.Color(c3 ?? c1)}, t: {value: 0}, n: {value: n}, v: {value: v}, k: {value: 0}, m: {value: mode}}, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `
	uniform vec3 a, b, c; uniform float t, n, v, k; uniform int m; varying vec3 d;
	void main(){ vec3 q = normalize(d); float an = atan(q.y, q.x), ra = acos(clamp(-q.z, -1., 1.)), f = 0.; vec2 e = vec2(atan(q.x, -q.z), asin(clamp(q.y, -1., 1.)));
		if (m == 0) f = step(0., sin(an * n + t * v * 6.283 + ra * 1.2)); else if (m == 1) f = step(.5, fract(ra * n * .5 - t * v)); else if (m == 2) f = step(.5, fract((e.x * .9 + e.y) * n * .25 + t * v));
		else if (m == 3) { vec2 g = fract(e * n * .7 + vec2(t * v, 0.)) - .5; f = 1. - step(.12 + .30 * smoothstep(-1., .9, -e.y) + .1 * k, length(g)); } else if (m == 4) f = step(0., sin(an * n + t * v * 6.283) * sin(log(ra + .02) * n * .8 - t * v * 12.)); else if (m == 5) f = smoothstep(-.7, .7, q.y); else f = step(0., sin(an * n + log(ra + .02) * 7. - t * v * 9.));
		vec3 o = mix(a, b, f); o = mix(o, c, smoothstep(.25, 1.7, ra) * .75); gl_FragColor = vec4(o * (1. + .16 * k), 1.); }`});
	const o = new T.Mesh(new T.SphereGeometry(50, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o); return {maj(t, k = 0) { m.uniforms.t.value = t; m.uniforms.k.value = k; }, u: m.uniforms, o}; }
// ------------------------------------------------ les objets modelés
const gl = new GLTFLoader(), OB = {}; export const objet = (n, e = 1) => { const g = groupe(OB[n].clone(true)); g.scale.setScalar(e); return g; };
// ------------------------------------------------ les plans
export const PLANS = []; export const plan = (a, z, faire, o = {}) => PLANS.push({a, z, faire, ...o});
export const lumiere = (s, i = 2.2, p = [4, 7, 9]) => { const l = new T.DirectionalLight('#fff', i); l.position.set(...p); s.add(l); return l; };
export const VF = {f: 1, g: 1};   // en vertical : l'objectif s'ouvre (f) et la caméra recule (g)
export const vise = (p, c, roul = 0, f = 55) => { if (VT && VF.f !== 1) { p = p.map((x, i) => c[i] + (x - c[i]) * VF.g); f = 360 / PI * Math.atan(Math.tan(Math.min(f, 120) * PI / 360) * VF.f); } cam.position.set(...p); cam.up.set(0, 1, 0); cam.lookAt(...c); cam.rotateZ(roul); if (cam.fov !== f) cam.fov = f; };
export async function pret() {
	police = new Font(window.POLICE); await Promise.all(['clap', 'ampoule', 'ampoule_on', 'micro', 'note', 'tete', 'verifie', 'ordi'].map((n) => gl.loadAsync(`glb/${n}.glb`).then((g) => { OB[n] = g.scene; g.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.envMapIntensity = .9; m.transmission = 0; if (m.color && !m.transparent && m.emissiveIntensity !== undefined && m.emissive.getHex() === 0) { m.emissive = m.color.clone(); m.emissiveIntensity = .16; } } }); })));
	for (const n of Object.keys(NB)) clip(n); }
async function monte(p) { if (p.s) return; p.s = new T.Scene(); p.s.environment = AIR; p.maj = await p.faire(p.s); }
const planA = (t) => PLANS.find((p) => t >= p.a && t < p.z) ?? PLANS[PLANS.length - 1];
export async function image(t0, n = 8, obt = .62, q = .95) {   // une image finie : n prises pendant que l'obturateur est ouvert, mélangées
	const vus = new Set(); for (let k = 0; k < n; k++) { const p = planA(t0 + obt / 30 * k / n); if (!vus.has(p)) { vus.add(p); await monte(p); for (const [c, f] of Object.entries(p.clips ?? {})) await montre(c, typeof f === 'function' ? f(t0) : f + (t0 - p.a) * 30); } }
	R.setRenderTarget(somme); R.setClearColor(0, 1); R.clear(); const f = {flash: 0, ecart: 0, vitesse: 0};
	for (let k = 0; k < n; k++) { const t = t0 + obt / 30 * k / n, p = planA(t), u = t - p.a; cam.up.set(0, 1, 0); cam.fov = 55; cam.near = .05; POST.flash = POST.ecart = POST.vitesse = 0; POST.teinte.set('#fff'); POST.ombre = .22; p.maj(u, t, u / (p.z - p.a));
		if (p.entree) { const e = 1 - sort(u / (p.de ?? .24), 4); if (e > 0) { cam.rotateY(p.entree[0] * e); cam.rotateX(p.entree[1] * e); cam.rotateZ((p.entree[2] ?? 0) * e); cam.fov *= 1 + (p.entree[3] ?? 0) * e; } } if (p.sortie) { const e = entre(1 - (p.z - t) / (p.ds ?? .15), 3); if (e > 0) { cam.rotateY(p.sortie[0] * e); cam.rotateX(p.sortie[1] * e); cam.rotateZ((p.sortie[2] ?? 0) * e); cam.fov *= 1 + (p.sortie[3] ?? 0) * e; } }
		const h2 = ((k * .618034 + .31) % 1) - .5, h3 = ((k + .5) / n) - .5; cam.setViewOffset(W, H, h2, h3, W, H); cam.fov = Math.min(150, cam.fov); cam.updateProjectionMatrix(); R.setRenderTarget(brut); R.setClearColor('#000', 1); R.clear(); R.render(p.s, cam); mSomme.uniforms.p.value = 1 / n; quad.material = mSomme; R.setRenderTarget(somme); R.render(sceneQ, plein); for (const c in f) f[c] += POST[c] / n; }
	const U = mFin.uniforms; U.flash.value = f.flash; U.ecart.value = f.ecart; U.vitesse.value = f.vitesse; U.teinte.value.copy(POST.teinte); U.ombre.value = POST.ombre; U.g.value = (t0 * 77.7) % 50; quad.material = mFin; R.setRenderTarget(null); R.render(sceneQ, plein);
	return q ? toile.toDataURL('image/jpeg', q).slice(23) : 0; }
