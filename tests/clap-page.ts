// La vraie page de Clap (app/page.html) dans un faux navigateur, sur des états fabriqués : tout son script est évalué, on regarde
// ce que le client lit (`html`, `texte`), ce qui part (`appels`) et ce qui s'affiche en bas (`toasts`). Partagé par les essais de la
// reprise 3.33 (le même bac à sable que tests/clap-329-passe3-ecran.test.ts). Ce fichier n'est pas un essai.
import fs from "node:fs";
import path from "node:path";

export const APP = path.join(__dirname, "..", "fabrique-videos", "kit", "app");
export const PAGE = fs.readFileSync(path.join(APP, "page.html"), "utf8");
export const SCRIPT = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
const AVANT = fs.readFileSync(path.join(APP, "plateau.js"), "utf8") + "\n" + fs.readFileSync(path.join(APP, "choix.js"), "utf8") + "\n";

type Rep = Record<string, any>;
/** la page, avec un état fabriqué : `reponses` = ce que Clap répond à chaque adresse (un objet, une fonction, ou "coupe") */
export function monter(etat: any, { reponses = {} as Rep, stock = {} as Record<string, string> } = {}) {
  const rien = (): any => new Proxy(function () {}, {
    get: (_t, k) => k === Symbol.toPrimitive ? () => "" : k === "hidden" ? false : k === "length" ? 0 : k === "then" ? undefined
      : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : rien(),
    apply: () => rien(), set: () => true,
  });
  const toasts: string[] = [], appels: [string, any][] = [], elements = new Map<string, any>();
  const element = (sel: string) => {
    if (!elements.has(sel)) {
      const garde: any = {};
      elements.set(sel, new Proxy(function () {}, {
        get: (_t, k: any) => k in garde ? garde[k]
          : k === "appendChild" ? (x: any) => { if (sel === "#toasts") toasts.push((String(x.className).includes("err") ? "[erreur] " : "") + x.dataset.msg); }
          : k === "hidden" ? false : k === "then" ? undefined : k === Symbol.toPrimitive ? () => "" : rien(),
        set: (_t, k: any, v) => { garde[k] = v; return true; }, apply: () => rien(),
      }));
    }
    return elements.get(sel);
  };
  const memoire = new Map(Object.entries(stock));
  const localStorage = { getItem: (k: string) => memoire.has(k) ? memoire.get(k) : null, setItem: (k: string, v: string) => { memoire.set(k, String(v)); }, removeItem: (k: string) => { memoire.delete(k); } };
  const courant = { etat };
  const fetch = async (u: string, o?: any) => {
    const chemin = String(u).split("?")[0];
    if (chemin === "/api/etat") return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(courant.etat)) };
    const corps = JSON.parse(o?.body || "{}");
    if (o?.method === "POST") appels.push([chemin, corps]);
    const r = typeof reponses[chemin] === "function" ? reponses[chemin](corps) : reponses[chemin];
    if (r === "coupe") throw new Error("réseau coupé");
    return { ok: !(r && r.erreur), status: r && r.erreur ? 400 : 200, json: async () => r || {} };
  };
  const document = {
    querySelector: (s: string) => element(s), querySelectorAll: () => [], getElementById: () => null, addEventListener() {},
    createElement: () => ({ dataset: {}, style: {}, className: "", classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, remove() {}, querySelector: () => ({}), appendChild() {}, select() {} }),
    body: rien(), documentElement: rien(), hidden: false, title: "", activeElement: { tagName: "BODY", closest: () => null, dataset: {} },
  };
  const location = { hash: "#plateau", href: "http://x/", search: "", origin: "http://x", reload() {} };
  const matchMedia = () => ({ matches: false, addEventListener() {} });
  const window = { addEventListener() {}, ClapPersonnage: null, open() {}, close() {}, innerWidth: 1280, matchMedia };
  const noms = ["document", "window", "localStorage", "fetch", "addEventListener", "setTimeout", "setInterval", "clearInterval", "clearTimeout", "location", "navigator", "history", "scrollTo", "innerWidth", "matchMedia", "requestAnimationFrame", "confirm", "alert", "themeChoisi", "appliquerTheme"];
  const vals = [document, window, localStorage, fetch, () => {}, () => 0, () => 0, () => {}, () => {}, location, { userAgent: "x", clipboard: null }, { replaceState() {}, pushState() {} }, () => {}, 1280, matchMedia, () => 0, () => true, () => {}, () => "auto", () => {}];
  const o = new Function(...noms, AVANT + SCRIPT + "\nreturn {charger, A, G, V, repondreConfirmation, lire: (code) => eval(code)};")(...vals);
  const html = (h: string): string => { location.hash = "#" + h;
    return String(o.lire("(() => { const r = route(); const bloque = E.licence?.requise && E.licence.etat !== 'ok'; return bloque ? V.licence() : r.vue === 'plateau' ? V.plateau() : r.vue === 'montage' ? V.montage(r.arg) : V[r.vue](r.arg); })()")); };
  return {
    ...o as { A: Record<string, (b?: any, ev?: any) => any>; G: any; V: any; charger: () => Promise<void>; repondreConfirmation: (r: boolean) => void; lire: (code: string) => any },
    toasts, appels, courant, memoire, html,
    /** ce que le client lit sur une vue, sans les balises */
    texte: (h: string) => propre(html(h)),
  };
}
export const propre = (h: string) => h.replace(/<\/?(a|b|i|em|strong)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
/** la phrase de tête d'une salle de montage */
export const tete = (h: string) => propre(h.match(/class="decision-tete">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1] || "");
export async function ouvrir(etat: any, plus: Parameters<typeof monter>[1] = {}) { const o = monter(etat, plus); await o.charger(); return o; }
export const tic = () => new Promise((ok) => setTimeout(ok, 0));
/** le bouton d'une action dans un morceau de page (la balise ouvrante), ou "" */
export const bouton = (h: string, action: string) => h.match(new RegExp(`<button[^>]*data-a="${action}"[^>]*>`))?.[0] || "";
/** la salle de montage d'une vidéo, sans la bande des autres vidéos */
export const salle = (o: ReturnType<typeof monter>, id: string) => { const h = o.html("montage/" + id); const i = h.indexOf('class="decision-tete"'); return i < 0 ? h : h.slice(i); };

export const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
export const H = 3600e3, J = 24 * H;
export const chef = (plus: any = {}) => ({ actif: true, connecte: true, pause_jusqua: null, credits_epuises: false, panne: false, claude_absent: false, claude_reparation: null, postes: [], postes_max: 2, travail: null, derniere: "", depuis: null, ...plus });
/** une chaîne lancée, sans vidéo */
export function base(modif?: (e: any) => void) {
  const e: any = {
    version_etat: 2, version: "3.33", compte: "c", comptes: [{ id: "c", nom: "Les Curieux", videos: 0, en_cours: 0 }], chaines_de_cote: [],
    lancee: iso(-6 * J), chaine: { nom: "Les Curieux", pseudo: "lescurieux", bios: { youtube: "Des histoires vraies.", tiktok: "Histoires vraies.", instagram: "Histoires vraies." }, noms: [{ nom: "Les Curieux", pseudo: "lescurieux", raison: "Clair." }], nom_choisi: 0, existe: true },
    videos: {}, ordre_videos: [], demandes: [], idees: [], plan: [], depenses: [], depenses_tous: 0, depense_mois: 0, gouts: [], gouts_tous: [], compilations: [],
    categories: ["mysteres"], styles: ["dessin", "quiz"], ton_chaine: "tout_public", duree_videos: "courte",
    cle: { enregistree: true }, cle_pixabay: { enregistree: true }, cle_postforme: { enregistree: false }, prix_1000: 0.3,
    chef: chef(), licence: { requise: false, etat: "ok", offre: "createur" }, offre: "createur", auto: false,
    maj: { actuelle: "3.33", derniere: null, notes: "", possible: true, disponible: false, travail: null },
    voix_libre: { etat: "prete", prete: true, en_cours: false, cosy: {}, modal: {}, secours: {} }, voix_gratuite: true, voix_catalogue: [], voix_possibles: [],
    voix_chaine: { id: "el-paul", nom: "Paul" }, langue: "fr", langue_secours: false, ici: "ordinateur",
    telephone: { actif: false, adresse: null, partout: {} }, alertes: { actif: false, quoi: {} },
    moteur: { ok: true, travail: null, echec: false, manque: [], messages: [], details: [], erreur: "" }, recettes: "clair",
    kit: { node: true, python: true, ffmpeg: true, moteur: true, transcription: true, cle: true, voix_gratuite: true },
    connexion: { en_cours: false, url: null, etat: null }, demarrage: { actif: false, voulu: false }, musiques: [], musiques_perso: [], ambiances: [],
    adresse: "http://clap.localhost:4317", systeme: "windows", personnage: null, demande: null,
  };
  modif?.(e);
  return e;
}
export const TEXTE = [{ phrase: "Mamie dit qu’il n’y a pas de cave.", image: "La porte" }, { phrase: "Mais c’est écrit sur la porte.", image: "Le mot CAVE" }];
export const ACCROCHES = [{ texte: "Mamie cache quelque chose.", image: "Une porte", ecran: "Il n’y a pas de cave", note: 8.5, mecanisme: "Le mystère", conseille: true }];
export const idee = (id: string, plus: any = {}) => ({ id, cree: "2026-12-14", titre: "Le facteur et son palais", style: "dessin", categorie: "mysteres", duree: "courte", ...plus });
export const ecrite = (id: string, plus: any = {}) => ({ ...idee(id), titre: "La cave de mamie", texte: TEXTE, accroches: ACCROCHES, accroche_choisie: 0, faits: [], caracteres: 520, ...plus });
export const montee = (id: string, plus: any = {}) => ({ ...ecrite(id), prix_voix: 0.3, voix: { fichier: `videos/${id}/voix.mp3` }, video: { fichier: `videos/${id}/video.mp4`, planche: `videos/${id}/controle.jpg`, couverture: `videos/${id}/couverture.jpg` },
  publication: { titre: "La cave", description: "d", tiktok: "t", commentaire: "c" }, ...plus });
export const avec = (videos: any[], demandes: any[] = [], modif?: (e: any) => void) => base((e) => {
  for (const v of videos) e.videos[v.id] = v; e.ordre_videos = videos.map((v) => v.id);
  e.demandes = demandes.map((d, i) => ({ id: "d" + i, quand: iso(-5 * 60e3), compte: "c", ...d })); modif?.(e); });

export const pilote = (e: any) => { e.offre = "pilote"; e.licence.offre = "pilote"; e.auto = true; e.pilote = { actif: true, plafond_mois: 20, videos_jour: 1 }; };
