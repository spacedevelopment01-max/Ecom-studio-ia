// Clap 3.29, troisième relecture de la page (15 décembre 2026) : un relecteur neuf a rejoué la vraie page sur des états
// fabriqués. Chaque défaut corrigé est rejoué ici de la même façon : tout le script de la page est évalué avec un faux
// navigateur (le même bac à sable que tests/clap-329-passe2-ecran.test.ts), on regarde ce que le client lit et ce qui part.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const APP = path.join(__dirname, "..", "fabrique-videos", "kit", "app");
const PAGE = fs.readFileSync(path.join(APP, "page.html"), "utf8");
const SCRIPT = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
const AVANT = fs.readFileSync(path.join(APP, "plateau.js"), "utf8") + "\n" + fs.readFileSync(path.join(APP, "choix.js"), "utf8") + "\n";

type Rep = Record<string, any>;
/** la page, avec un état fabriqué : `reponses` = ce que Clap répond à chaque adresse (un objet, une fonction, ou "coupe") */
function monter(etat: any, { reponses = {} as Rep, stock = {} as Record<string, string> } = {}) {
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
const propre = (h: string) => h.replace(/<\/?(a|b|i|em|strong)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
/** la phrase de tête d'une salle de montage */
const tete = (h: string) => propre(h.match(/class="decision-tete">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1] || "");
async function ouvrir(etat: any, plus: Parameters<typeof monter>[1] = {}) { const o = monter(etat, plus); await o.charger(); return o; }
const tic = () => new Promise((ok) => setTimeout(ok, 0));
/** le bouton d'une action dans un morceau de page (la balise ouvrante), ou "" */
const bouton = (h: string, action: string) => h.match(new RegExp(`<button[^>]*data-a="${action}"[^>]*>`))?.[0] || "";
/** la salle de montage d'une vidéo, sans la bande des autres vidéos */
const salle = (o: ReturnType<typeof monter>, id: string) => { const h = o.html("montage/" + id); const i = h.indexOf('class="decision-tete"'); return i < 0 ? h : h.slice(i); };

const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const H = 3600e3, J = 24 * H;
const chef = (plus: any = {}) => ({ actif: true, connecte: true, pause_jusqua: null, credits_epuises: false, panne: false, claude_absent: false, claude_reparation: null, postes: [], postes_max: 2, travail: null, derniere: "", depuis: null, ...plus });
/** une chaîne lancée, sans vidéo */
function base(modif?: (e: any) => void) {
  const e: any = {
    version_etat: 2, version: "3.29", compte: "c", comptes: [{ id: "c", nom: "Les Curieux", videos: 0, en_cours: 0 }], chaines_de_cote: [],
    lancee: iso(-6 * J), chaine: { nom: "Les Curieux", pseudo: "lescurieux", bios: { youtube: "Des histoires vraies.", tiktok: "Histoires vraies.", instagram: "Histoires vraies." }, noms: [{ nom: "Les Curieux", pseudo: "lescurieux", raison: "Clair." }], nom_choisi: 0, existe: true },
    videos: {}, ordre_videos: [], demandes: [], idees: [], plan: [], depenses: [], depenses_tous: 0, depense_mois: 0, gouts: [], gouts_tous: [], compilations: [],
    categories: ["mysteres"], styles: ["dessin", "quiz"], ton_chaine: "tout_public", duree_videos: "courte",
    cle: { enregistree: true }, cle_pixabay: { enregistree: true }, cle_postforme: { enregistree: false }, prix_1000: 0.3,
    chef: chef(), licence: { requise: false, etat: "ok", offre: "createur" }, offre: "createur", auto: false,
    maj: { actuelle: "3.29", derniere: null, notes: "", possible: true, disponible: false, travail: null },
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
const TEXTE = [{ phrase: "Mamie dit qu’il n’y a pas de cave.", image: "La porte" }, { phrase: "Mais c’est écrit sur la porte.", image: "Le mot CAVE" }];
const ACCROCHES = [{ texte: "Mamie cache quelque chose.", image: "Une porte", ecran: "Il n’y a pas de cave", note: 8.5, mecanisme: "Le mystère", conseille: true }];
const idee = (id: string, plus: any = {}) => ({ id, cree: "2026-12-14", titre: "Le facteur et son palais", style: "dessin", categorie: "mysteres", duree: "courte", ...plus });
const ecrite = (id: string, plus: any = {}) => ({ ...idee(id), titre: "La cave de mamie", texte: TEXTE, accroches: ACCROCHES, accroche_choisie: 0, faits: [], caracteres: 520, ...plus });
const montee = (id: string, plus: any = {}) => ({ ...ecrite(id), prix_voix: 0.3, voix: { fichier: `videos/${id}/voix.mp3` }, video: { fichier: `videos/${id}/video.mp4`, planche: `videos/${id}/controle.jpg`, couverture: `videos/${id}/couverture.jpg` },
  publication: { titre: "La cave", description: "d", tiktok: "t", commentaire: "c" }, ...plus });
const avec = (videos: any[], demandes: any[] = [], modif?: (e: any) => void) => base((e) => {
  for (const v of videos) e.videos[v.id] = v; e.ordre_videos = videos.map((v) => v.id);
  e.demandes = demandes.map((d, i) => ({ id: "d" + i, quand: iso(-5 * 60e3), compte: "c", ...d })); modif?.(e); });

const pilote = (e: any) => { e.offre = "pilote"; e.licence.offre = "pilote"; e.auto = true; e.pilote = { actif: true, plafond_mois: 20, videos_jour: 1 }; };

describe("Clap 3.29 (3e relecture de la page) : « rien n'est payé » n'est plus dit quand la voix est déjà payée", () => {
  const attente = (v: any) => avec([v], [{ type: "monter", video: "v", statut: "attente_moteur", reponse: "Je prépare d’abord le moteur vidéo." }],
    (e) => { e.moteur = { ok: false, travail: "verifier", depuis: iso(-6e4), prevu_s: 300 }; });
  it("voix payante déjà faite, montage qui attend le moteur : « rien de plus n'est payé », dans la salle et dans le travail", async () => {
    const o = await ouvrir(attente(ecrite("v", { prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })));
    const t = propre(salle(o, "v"));
    expect(t).toContain("Tu peux aussi annuler ce travail : rien de plus n’est payé.");
    expect(t).toContain("Je prépare d’abord le moteur vidéo, rien de plus n’est payé ; je reprends dès qu’il est prêt.");
    expect(t).not.toMatch(/[^s] rien n’est payé/);
    expect(o.lire("travail(E.videos.v)")).toBe("Je prépare d’abord le moteur vidéo, rien de plus n’est payé ; je reprends dès qu’il est prêt");
  });
  it("vidéo sans voix, ou voix gratuite : « rien n'est payé » reste vrai et reste écrit", async () => {
    const sans = await ouvrir(attente(ecrite("v", { style: "quiz", sans_voix: true })));
    expect(propre(salle(sans, "v"))).toContain("Tu peux aussi annuler ce travail : rien n’est payé.");
    const gratuite = await ouvrir(attente(ecrite("v", { prix_voix: 0, voix: { fichier: "videos/v/voix.mp3" } })));
    expect(propre(salle(gratuite, "v"))).toContain("Tu peux aussi annuler ce travail : rien n’est payé.");
  });
  it("le moteur en échec : « Ta voix est gardée : rien de plus n'est payé », et la carte le dit pareil", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })], [{ type: "monter", video: "v", statut: "attente_moteur" }],
      (e) => { e.moteur = { ok: false, travail: null, echec: true, erreur: "Le moteur ne démarre pas.", manque: [], messages: [], details: [] }; }));
    const t = propre(salle(o, "v"));
    expect(t).toContain("Ta voix est gardée : rien de plus n’est payé.");
    expect(t).toContain("Le moteur vidéo n’est pas prêt : rien de plus n’est payé.");
    expect(o.lire("etatTexte(E.videos.v).txt")).toBe("⚠ Le moteur vidéo n’est pas prêt · rien de plus n’est payé");
  });
  it("« Annuler ce travail ? » : la fenêtre dit que la voix déjà faite est gardée", async () => {
    const o = await ouvrir(attente(ecrite("v", { prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })));
    const p = o.A.annuler({ dataset: { id: "d0" } }); await tic();
    expect(o.lire("confirmation.texte")).toBe("Je ne le fais pas. Ta voix déjà faite est gardée : rien de plus n’est payé.");
    o.repondreConfirmation(false); await p;
    const sans = await ouvrir(attente(ecrite("v", { style: "quiz", sans_voix: true })));
    const q = sans.A.annuler({ dataset: { id: "d0" } }); await tic();
    expect(sans.lire("confirmation.texte")).toBe("Je ne le fais pas. Rien n’est payé.");
    sans.repondreConfirmation(false); await q;
  });
});

describe("Clap 3.29 (3e relecture de la page) : la carte ne dit plus « Pilote » pour une voix que Pilote ne paiera pas", () => {
  it("un prix calculé par Clap lui-même, un paiement annulé, arrêté ou en erreur : « À toi », et la salle ne promet rien", async () => {
    for (const [v, D] of [
      [ecrite("v", { prix_voix: 0.3, prix_secours: true }), []],
      [ecrite("v", { prix_voix: 0.3 }), [{ type: "payer_voix", video: "v", statut: "annulee" }]],
      [ecrite("v", { prix_voix: 0.3 }), [{ type: "payer_voix", video: "v", statut: "arretee" }]],
      [ecrite("v", { prix_voix: 0.3 }), [{ type: "payer_voix", video: "v", statut: "erreur", reponse: "Raté." }]],
    ] as [any, any[]][]) {
      const o = await ouvrir(avec([v], D, pilote));
      expect(o.lire("pastille(E.videos.v)"), JSON.stringify(D)).toEqual({ txt: "À toi", cls: "" });
      const h = salle(o, "v");
      expect(propre(h)).not.toContain("Pilote est en marche");
      expect(bouton(h, "payer")).not.toBe("");
    }
  });
  it("(4e relecture) deux demandes de Pilote finies sans voix en 6 heures : Pilote s'arrête, la carte dit « À toi »", async () => {
    const D = [{ type: "payer_voix", video: "v", statut: "faite", source: "pilote" }, { type: "payer_voix", video: "v", statut: "faite", source: "pilote" }];
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.3 })], D, pilote));
    expect(o.lire("pastille(E.videos.v)")).toEqual({ txt: "À toi", cls: "" });
    const une = await ouvrir(avec([ecrite("v", { prix_voix: 0.3 })], D.slice(0, 1), pilote));
    expect(une.lire("pastille(E.videos.v)")).toEqual({ txt: "Pilote", cls: "pil" });
  });
  it("une voix que Pilote paiera vraiment garde « Pilote »", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.3 })], [{ type: "payer_voix", video: "v", statut: "faite" }], pilote));
    expect(o.lire("pastille(E.videos.v)")).toEqual({ txt: "Pilote", cls: "pil" });
    expect(propre(salle(o, "v"))).toContain("Pilote est en marche : il va payer cette voix à ta place");
  });
});

describe("Clap 3.29 (3e relecture de la page) : une vidéo en 3D déjà écrite, sur un ordinateur qui ne monte pas la 3D", () => {
  const sans3d = (e: any) => { e.moteur.styles_3d = false; };
  // 3.34 : « Le décryptage » se monte maintenant partout (ses décors sont calculés d'avance), et les deux styles en 3D qui restent sont sans voix.
  // La page garde la règle pour un style en 3D raconté : l'essai en remet un dans sa liste.
  const ouvrir3d = async (e: any) => { const o = await ouvrir(e); o.lire("STYLES_3D.includes('decryptage') || STYLES_3D.push('decryptage')"); return o; };
  it("la salle le dit en clair, avec le chemin de la réparation, et n'offre plus le bouton que Clap refuse", async () => {
    const style = "decryptage"; expect((await ouvrir3d(base())).lire("STYLES_3D.includes('decryptage') && !clapSansVoix({style: 'decryptage'})")).toBe(true);
    for (const prix of [0.3, 0]) {
      const o = await ouvrir3d(avec([ecrite("v", { prix_voix: prix, style })], [], sans3d));
      const h = salle(o, "v"), t = propre(h);
      expect(t, String(prix)).toContain("Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur. Je ne lance donc pas sa voix. Rien n’est payé.");
      expect(h).toContain('href="#coulisses/aide"');
      expect(bouton(h, "payer"), String(prix)).toBe("");
      expect(bouton(h, "payerOui"), String(prix)).toBe("");
      o.G.confirme_payer = "v";   // même si la confirmation était restée ouverte
      expect(bouton(salle(o, "v"), "payerOui"), String(prix)).toBe("");
    }
  });
  it("Pilote ne s'en occupe pas non plus : « À toi »", async () => {
    const style = "decryptage"; expect((await ouvrir3d(base())).lire("STYLES_3D.includes('decryptage') && !clapSansVoix({style: 'decryptage'})")).toBe(true);
    const o = await ouvrir3d(avec([ecrite("v", { prix_voix: 0.3, style })], [], (e) => { pilote(e); sans3d(e); }));
    expect(o.lire("pastille(E.videos.v)")).toEqual({ txt: "À toi", cls: "" });
  });
  it("une vidéo en 3D sans voix (ou dont la voix est faite) : la salle ne propose plus le montage que Clap refuse", async () => {
    const sansVoix = await ouvrir3d(avec([ecrite("v", { style: "pixels" })], [], sans3d));
    const h = salle(sansVoix, "v");
    expect(tete(h)).toContain("Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur.");
    expect(propre(h)).toContain("Rien n’est payé. Clique « Vérifier et réparer le moteur vidéo » dans Coulisses › Aide, puis reviens ici.");
    expect(bouton(h, "reprendre")).toBe("");
    const voixFaite = await ouvrir3d(avec([ecrite("v", { style: "decryptage", prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })], [], sans3d));
    const g = salle(voixFaite, "v");
    expect(propre(g)).toContain("Sa voix est gardée : rien ne sera repayé.");
    expect(bouton(g, "reprendre")).toBe("");
    // sur un ordinateur qui monte la 3D, les deux boutons sont là
    expect(bouton(salle(await ouvrir3d(avec([ecrite("v", { style: "pixels" })])), "v"), "reprendre")).not.toBe("");
    expect(bouton(salle(await ouvrir3d(avec([ecrite("v", { style: "decryptage", prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })])), "v"), "reprendre")).not.toBe("");
  });
  it("(4e relecture) après un échec, ou un fichier perdu : pas de « Reprendre » que Clap refuse, la raison à la place", async () => {
    const enErreur = await ouvrir3d(avec([ecrite("v", { style: "decryptage", prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })], [{ type: "monter", video: "v", statut: "erreur", reponse: "Raté." }], sans3d));
    const h = salle(enErreur, "v");
    expect(bouton(h, "reprendre")).toBe("");
    expect(propre(h)).toContain("Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur. Sa voix est gardée : rien ne sera repayé.");
    const perdue = await ouvrir3d(avec([montee("v", { style: "decryptage", controle: { statut: "erreur", fichier_absent: true, resume: "Fichier perdu." } })], [], sans3d));
    const g = perdue.html("montage/v");
    expect(bouton(g, "reprendre")).toBe("");
    expect(propre(g)).toContain("Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur.");
    // sur un ordinateur qui monte la 3D, « Reprendre » reste
    expect(bouton(salle(await ouvrir3d(avec([ecrite("v", { style: "decryptage", prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })], [{ type: "monter", video: "v", statut: "erreur", reponse: "Raté." }])), "v"), "reprendre")).not.toBe("");
    expect(bouton((await ouvrir3d(avec([montee("v", { style: "decryptage", controle: { statut: "erreur", fichier_absent: true } })]))).html("montage/v"), "reprendre")).not.toBe("");
  });
  it("sur un ordinateur qui monte la 3D, rien ne change", async () => {
    const style = "decryptage"; expect((await ouvrir3d(base())).lire("STYLES_3D.includes('decryptage') && !clapSansVoix({style: 'decryptage'})")).toBe(true);
    const o = await ouvrir3d(avec([ecrite("v", { prix_voix: 0.3, style })]));
    const h = salle(o, "v");
    expect(propre(h)).not.toContain("se monte en 3D");
    expect(bouton(h, "payer")).not.toBe("");
  });
});

describe("Clap 3.29 (3e relecture de la page) : après un échec, le bouton offert est celui qui peut aboutir", () => {
  it("écriture arrêtée avant la fin, dernière demande en erreur : « Finir l'écriture », plus « Reprendre le tournage »", async () => {
    const o = await ouvrir(avec([ecrite("v", { ecriture_a_finir: true })], [{ type: "message", video: "v", statut: "erreur", reponse: "Coupé." }]));
    const h = salle(o, "v");
    expect(bouton(h, "finirEcriture")).toContain('data-id="v"');
    expect(bouton(h, "reprendre")).toBe("");
  });
  it("vidéo à voix écrite, sans voix ni prix, dernière demande en erreur : « Calculer le prix de la voix », plus un montage impossible", async () => {
    const o = await ouvrir(avec([ecrite("v")], [{ type: "monter", video: "v", statut: "erreur", reponse: "Pas de voix." }]));
    const h = salle(o, "v");
    expect(bouton(h, "recalculerPrix")).toContain('data-id="v"');
    expect(bouton(h, "reprendre")).toBe("");
  });
  it("vidéo sans voix en erreur : « Reprendre le tournage » reste (le montage peut aboutir)", async () => {
    const o = await ouvrir(avec([ecrite("v", { style: "quiz", sans_voix: true })], [{ type: "monter", video: "v", statut: "erreur", reponse: "Raté." }]));
    expect(bouton(salle(o, "v"), "reprendre")).toContain('data-id="v"');
  });
});

describe("Clap 3.29 (3e relecture de la page) : le prix qui se fait attendre", () => {
  it("Clap écrit encore sur la chaîne : la salle dit « dès que j'ai fini d'écrire », sans bouton inutile", async () => {
    const o = await ouvrir(avec([ecrite("v"), idee("w")], [{ type: "nouvelle_video", video: "w", statut: "en_cours" }]));
    const h = salle(o, "v");
    expect(tete(h)).toContain("Je calcule le prix de sa voix dès que j’ai fini d’écrire sur cette chaîne.");
    expect(tete(h)).not.toContain("dans un instant");
    expect(bouton(h, "recalculerPrix")).toBe("");
  });
  it("rien n'écrit et aucun calcul n'est en route : le bouton « Calculer le prix maintenant » est là", async () => {
    const o = await ouvrir(avec([ecrite("v")]));
    const h = salle(o, "v");
    expect(tete(h)).toContain("Je calcule le prix de sa voix, le bouton arrive dans un instant.");
    expect(bouton(h, "recalculerPrix")).toContain('data-id="v"');
    await o.A.recalculerPrix({ dataset: { id: "v" } });
    expect(o.appels.at(-1)).toEqual(["/api/prix-voix", { compte: "c", video: "v" }]);
  });
  it("(4e relecture) une écriture que seul Clap voit (une traduction venue d'une autre chaîne) : pas de bouton que Clap refuserait", async () => {
    const o = await ouvrir(avec([ecrite("v")], [], (e) => { e.ecriture_en_route = true; }));
    const h = salle(o, "v");
    expect(tete(h)).toContain("Je calcule le prix de sa voix dès que j’ai fini d’écrire sur cette chaîne.");
    expect(bouton(h, "recalculerPrix")).toBe("");
    const erreur = await ouvrir(avec([ecrite("v")], [{ type: "monter", video: "v", statut: "erreur", reponse: "Raté." }], (e) => { e.ecriture_en_route = true; }));
    const g = salle(erreur, "v");
    expect(bouton(g, "recalculerPrix")).toBe("");
    expect(bouton(g, "reprendre")).toBe("");
    expect(propre(g)).toContain("Je calcule le prix de sa voix dès que j’ai fini d’écrire sur cette chaîne.");
  });
  it("pendant un vrai calcul, pas de bouton", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_calcul: true })]));
    expect(bouton(o.html("montage/v"), "recalculerPrix")).toBe("");
  });
});

describe("Clap 3.29 (3e relecture de la page) : les textes de publication", () => {
  const sansTextes = () => montee("v", { publication: null, controle: { statut: "ok", valide: true, sig_video: 1, textes_demandes: 1 } });
  it("« Écrire les textes » appelle Clap, qui crée la demande ; quand Clap ne peut pas travailler tout de suite, la page le dit", async () => {
    const libre = await ouvrir(avec([sansTextes()]));
    expect(bouton(salle(libre, "v"), "ecrireTextes")).toContain('data-id="v"');
    await libre.A.ecrireTextes({ dataset: { id: "v" } });
    expect(libre.appels.at(-1)).toEqual(["/api/controle", { compte: "c", video: "v", action: "textes" }]);
    expect(libre.toasts).toEqual(["Je fais écrire les textes de publication de cette vidéo. C’est gratuit."]);
    const pause = await ouvrir(avec([sansTextes()], [], (e) => { e.chef = chef({ pause_jusqua: iso(2 * H) }); }));
    await pause.A.ecrireTextes({ dataset: { id: "v" } });
    expect(pause.toasts).toEqual(["C’est noté : j’écris les textes de publication de cette vidéo dès que je peux travailler. C’est gratuit."]);
  });
  it("un refus de Clap s'affiche, et la page ne dit pas « je fais écrire »", async () => {
    const o = await ouvrir(avec([sansTextes()]), { reponses: { "/api/controle": { erreur: "Clap travaille déjà sur cette vidéo : attends qu’il ait fini, puis redemande ses textes." } } });
    await o.A.ecrireTextes({ dataset: { id: "v" } });
    expect(o.toasts).toEqual(["[erreur] Clap travaille déjà sur cette vidéo : attends qu’il ait fini, puis redemande ses textes."]);
    expect(o.G.textes_demandes).toBeUndefined();
  });
});

describe("Clap 3.29 (3e relecture de la page) : ce que la page envoie à la place du client ne passe plus pour ses mots", () => {
  it("« Finir l'écriture » et « Plutôt lue » envoient la consigne à Clap, et une phrase courte à montrer dans la discussion", async () => {
    const o = await ouvrir(avec([ecrite("v", { ecriture_a_finir: true })]));
    await o.A.finirEcriture({ dataset: { id: "v" } });
    const [adresse, corps] = o.appels.at(-1)!;
    expect(adresse).toBe("/api/demande");
    expect(corps).toMatchObject({ type: "message", video: "v", dit: "Finis d’écrire cette vidéo." });
    expect(corps.message).toContain("texte_joue.txt");
  });
  it("la discussion montre la phrase courte, jamais la consigne avec ses noms de fichiers", () => {
    expect(SCRIPT).toContain("`<div class=\"msg moi\">${titre(d)}${h(d.dit || d.message || '')}</div>`");
    for (const dit of ["dit: 'Finis d’écrire cette vidéo.'", "dit: 'Écris les textes de publication de cette vidéo.'", "dit: 'Fais-en une version lue à deux voix.'", "dit: `Raccourcis ma présentation ${NOM_BIO[r]}.`"]) expect(SCRIPT).toContain(dit);
  });
});

describe("Clap 3.29 (3e relecture de la page) : petites phrases fausses", () => {
  it("« Tu n'as rien à faire » ne s'écrit plus au-dessus de « Elle me va comme ça »", async () => {
    const o = await ouvrir(avec([montee("v")], [], (e) => { e.chef = chef({ pause_jusqua: iso(2 * H) }); }));
    const h = salle(o, "v");
    expect(bouton(h, "accepterSansControle")).toContain('data-id="v"');
    expect(tete(h)).toContain("Tu peux attendre le contrôleur, ou la prendre telle quelle, plus bas.");
    expect(tete(h)).not.toContain("Tu n’as rien à faire");
  });
  it("une voix gratuite que cet ordinateur ne peut pas fabriquer : la salle n'invite plus à l'installer", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0 })], [], (e) => { e.voix_libre = { etat: "impossible", prete: false, impossible: true, en_cours: false, cosy: {}, modal: {}, secours: {} }; }));
    const t = propre(salle(o, "v"));
    if (t.includes("voix gratuite")) expect(t).not.toContain("installe-la une fois sur ton ordinateur");
    expect(SCRIPT).toContain("E.voix_libre?.impossible ? 'Cet ordinateur ne peut pas fabriquer la voix gratuite : choisis une autre voix dans « La voix de cette vidéo », juste au-dessus.'");
  });
  it("un extrait payant déjà demandé : le bouton est grisé, un nouveau clic n'envoie rien, et un refus reste écrit sous le bouton", async () => {
    const o = await ouvrir(avec([], [{ type: "extrait_voix", voix: "el-x", statut: "en_cours" }]));
    expect(o.lire("extraitEnRoute('el-x')")).toBe(true);
    expect(o.lire("extraitEnRoute('el-y')")).toBe(false);
    await o.A.extraitPayant({ dataset: { id: "el-x", nom: "X" } });
    expect(o.appels).toEqual([]);
    expect(o.toasts).toEqual(["Cet extrait est déjà demandé : il arrive."]);
    const refus = await ouvrir(base(), { reponses: { "/api/demande": { erreur: "Un appel payant est resté sans réponse." } } });
    const p = refus.A.extraitPayant({ dataset: { id: "el-y", nom: "Y" } }); await tic(); refus.repondreConfirmation(true); await p;
    expect(refus.appels.at(-1)![1]).toMatchObject({ type: "extrait_voix", voix: "el-y", confirme: true });
    expect(refus.G.extrait_refus).toEqual({ "el-y": "Un appel payant est resté sans réponse." });
    // 3.33 : joué sur la vraie présentation d'une chaîne (une voix payante sans extrait), au lieu de chercher la phrase dans le code
    const presentee = (demandes: any[]) => base((e) => { delete e.lancee; e.demandes = demandes; e.bande_annonce = { noms: [{ nom: "Les Curieux", raison: "Clair." }], voix: [{ id: "el-y", nom: "Y", description: "Grave." }], premieres: [] }; });
    const libre = await ouvrir(presentee([]));
    expect(libre.html("plateau")).toMatch(/data-a="extraitPayant"(?![^>]*disabled)[^>]*>Fabriquer l’extrait · 0,03 €<\/button>/);
    libre.G.extrait_refus = { "el-y": "Un appel payant est resté sans réponse." };
    expect(libre.html("plateau")).toContain('<div class="message err">Un appel payant est resté sans réponse.</div>');
    const enRoute = await ouvrir(presentee([{ id: "x", type: "extrait_voix", voix: "el-y", statut: "en_cours", quand: iso(-1000), compte: "c" }]));
    expect(enRoute.html("plateau")).toMatch(/data-a="extraitPayant"[^>]*disabled[^>]*>Fabriquer l’extrait/);
  });
});

describe("Clap 3.30 : « Écrire au support » marche sans logiciel d'e-mail (un client, 15 décembre 2026 : « Rien ne s'ouvre pour envoyer un mail »)", () => {
  async function support() {
    const o = await ouvrir(base(), { reponses: {} });
    o.lire("rapportSupport = 'Clap 3.30 · Windows · Moteur vidéo : prêt'; rapportLu = Date.now();");
    o.lire("window.open = (u) => { window.__ouvert = u; }");
    o.G.sup_msg = "Mes vidéos attendent le contrôleur";
    return o;
  }
  it("la page propose Gmail, Outlook, son logiciel d'e-mail et « Copier le message »", async () => {
    const o = await support();
    const h = o.html("coulisses/aide");
    for (const a of ["supportGmail", "supportOutlook", "ecrireSupport", "supportCopier"]) expect(bouton(h, a), a).not.toBe("");
    expect(propre(h)).toContain("un nouveau message s’ouvre, déjà rempli");
  });
  it("Gmail s'ouvre sur un nouveau message déjà rempli (destinataire, objet, message et rapport), pas sur la boîte de réception", async () => {
    const o = await support();
    o.A.supportGmail();
    const u = new URL(o.lire("window.__ouvert"));
    expect(u.origin + u.pathname).toBe("https://mail.google.com/mail/");
    expect(u.searchParams.get("view")).toBe("cm");
    expect(u.searchParams.get("to")).toBe("shortsclap@gmail.com");
    expect(u.searchParams.get("su")).toContain("Mes vidéos attendent le contrôleur");
    expect(u.searchParams.get("body")).toBe("Mes vidéos attendent le contrôleur\n\n— Rapport de Clap —\nClap 3.30 · Windows · Moteur vidéo : prêt");
  });
  it("Outlook aussi ; sans le rapport, seulement le message", async () => {
    const o = await support();
    o.G.sup_rapport = false;
    o.A.supportOutlook();
    const u = new URL(o.lire("window.__ouvert"));
    expect(u.origin + u.pathname).toBe("https://outlook.live.com/mail/0/deeplink/compose");
    expect(u.searchParams.get("to")).toBe("shortsclap@gmail.com");
    expect(u.searchParams.get("body")).toBe("Mes vidéos attendent le contrôleur");
  });
});
