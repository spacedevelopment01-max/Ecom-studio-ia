// Clap 3.29, deuxième relecture de la page (15 décembre 2026), côté écran : chaque correction de `app/page.html` est rejouée
// avec la vraie page. Tout le script de la page est évalué ici avec un faux navigateur (pas de vrai serveur, pas de vrai
// réseau) : les vues sont celles que le client lit, les boutons appellent les vraies actions, et on regarde ce qui part
// vers Clap et ce qui s'affiche.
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

describe("Clap 3.29, écran : le bac à sable montre bien la vraie page", () => {
  it("chaque vue d'une chaîne lancée s'affiche, sans « undefined », « NaN » ni « null » à lire", async () => {
    const o = await ouvrir(avec([idee("a"), ecrite("b", { prix_voix: 0.3 }), montee("m", { controle: { statut: "ok", valide: true } })]));
    for (const vue of ["plateau", "montage/a", "montage/b", "montage/m", "programme", "bobines", "coulisses/chaine", "coulisses/videos", "coulisses/diffusion", "coulisses/argent", "coulisses/nouveautes", "coulisses/aide"]) {
      const t = o.texte(vue);
      expect(t.length, vue).toBeGreaterThan(200);
      expect(t, vue).not.toMatch(/\b(undefined|NaN|null)\b/);
    }
  });
  it("chaque bouton de la page a son action, et les huit nouvelles actions existent", async () => {
    const o = await ouvrir(base());
    const actions = new Set([...PAGE.replace(/^\s*\/\/.*$/gm, "").matchAll(/data-a="([A-Za-z0-9_]+)"/g)].map((m) => m[1]));
    expect(actions.size).toBeGreaterThan(150);
    for (const a of actions) expect(typeof o.A[a], a).toBe("function");
    for (const a of ["ecrireNomChaine", "recalculerPrix", "ecrireTextes", "reessayerEcriture", "accepterSansControle", "retirerRefus"]) expect(actions.has(a), a).toBe(true);
  });
});

describe("Clap 3.29, écran, point 1 : une chaîne qui existe déjà garde son nom après un rechargement", () => {
  const BA = (noms: any[] = []) => ({ phrase: "Des histoires vraies.", theme: "Histoires vraies", ton: "Drôle", noms, bios: { youtube: "y", tiktok: "t", instagram: "i" },
    voix: [{ id: "q-conteur", nom: "Le conteur", description: "Posée.", extrait: null, moteur: "qwen", gratuite: true, conseille: true }], voix_choisie: "q-conteur",
    premieres: [{ id: "i1", titre: "Le facteur", style: "dessin", categorie: "mysteres", accroche: "Il ramasse un caillou.", format: "Histoire vraie" }], date: iso(-60e3) });
  const depart = (modif: (e: any) => void) => base((e) => { delete e.lancee; e.chaine = {}; e.bande_annonce = BA(); modif(e); });

  it("le nom rangé par Clap (E.nom_existant) revient dans le champ, le bouton n'est pas grisé, et « Tourner ma chaîne » l'envoie", async () => {
    const o = await ouvrir(depart((e) => { e.nom_existant = "Ma Chaîne Déjà Là"; }));
    const h = o.html("plateau");
    expect(propre(h)).toContain("Ta chaîne existante Ma Chaîne Déjà Là");
    expect(bouton(h, "tournerChaine")).not.toBe("");
    expect(h).toMatch(/<input[^>]*id="nom_existant"[^>]*value="Ma Chaîne Déjà Là"/);   // 3.33 : le champ est là, avec son nom, sans rien ouvrir
    expect(bouton(h, "tournerChaine")).not.toContain("disabled");
    expect(h).not.toContain('id="sans_nom"');
    await o.A.tournerChaine();
    const [chemin, corps] = o.appels.at(-1)!;
    expect(chemin).toBe("/api/demande");
    expect(corps).toMatchObject({ type: "tourner_chaine", nom_existant: "Ma Chaîne Déjà Là" });
  });
  it("sans ce champ dans l'état, le nom vient de la dernière demande de bande-annonce (jamais d'une retouche ni d'une demande annulée)", async () => {
    const o = await ouvrir(depart((e) => { e.demandes = [
      { id: "d1", type: "bande_annonce", statut: "faite", existe: true, nom_existant: "Ma Chaîne Déjà Là", quand: iso(-9e5), compte: "c" },
      { id: "d2", type: "bande_annonce", partie: "voix", statut: "faite", quand: iso(-6e5), compte: "c" },
      { id: "d3", type: "bande_annonce", statut: "annulee", nom_existant: "Un autre", quand: iso(-3e5), compte: "c" }]; }));
    expect(o.lire("nomExistant()")).toBe("Ma Chaîne Déjà Là");
    expect(bouton(o.html("plateau"), "tournerChaine")).not.toContain("disabled");
  });
  it("ce que le client écrit dans le champ passe avant ; un champ vidé grise le bouton, avec la raison écrite dessous", async () => {
    const o = await ouvrir(depart((e) => { e.nom_existant = "Ma Chaîne Déjà Là"; }));
    o.G.nom_existant = "  Mon Nouveau Nom ";
    expect(o.lire("nomExistant()")).toBe("Mon Nouveau Nom");
    o.G.nom_existant = "";
    const h = o.html("plateau");
    expect(bouton(h, "tournerChaine")).toMatch(/disabled[^>]*aria-describedby="sans_nom"|aria-describedby="sans_nom"[^>]*disabled/);
    expect(propre(h)).toContain("Il me manque le nom de ta chaîne : écris-le dans « Son nom », juste au-dessus.");
  });
  it("aucun nom nulle part : le bouton grisé dit pourquoi et donne un bouton qui ouvre le champ", async () => {
    const o = await ouvrir(depart(() => {}));
    const h = o.html("plateau");
    expect(bouton(h, "tournerChaine")).toContain("disabled");
    expect(propre(h)).toMatch(/Il me manque un nom pour ta chaîne : .*« Trois autres noms »\. Si tu as déjà une chaîne, écris son nom au même endroit\./);
    expect(bouton(h, "ecrireNomChaine")).not.toBe("");
    o.A.ecrireNomChaine();
    expect(o.html("plateau").match(/id="nom_existant"/g)).toHaveLength(1);   // 3.33 : dans « Son nom », une seule fois sur la page
  });
  it("il a dit avoir une chaîne, sans nom gardé : c'est son nom qui manque, pas une proposition", async () => {
    const o = await ouvrir(depart((e) => { e.demandes = [{ id: "d1", type: "bande_annonce", statut: "faite", existe: true, quand: iso(-9e5), compte: "c" }]; }));
    expect(o.lire("raisonSansNom(E.bande_annonce)")).toBe("Il me manque le nom de ta chaîne : écris-le dans « Son nom », juste au-dessus.");
  });
  it("avec des noms proposés, rien ne change : pas de raison, bouton libre", async () => {
    const o = await ouvrir(depart((e) => { e.bande_annonce = BA([{ nom: "Les Curieux", raison: "Clair.", pseudo: "lescurieux", conseille: true }]); }));
    const h = o.html("plateau");
    expect(o.lire("raisonSansNom(E.bande_annonce)")).toBe("");
    expect(bouton(h, "tournerChaine")).not.toContain("disabled");
  });
});

describe("Clap 3.29, écran, point 2 : un bouton ne dit plus « c'est fait » quand Clap a refusé", () => {
  const CAS: [string, any, string, RegExp][] = [
    ["plutotLue", { dataset: { id: "s" } }, "/api/demande", /version lue à deux voix/],
    ["reparerMoteur", {}, "/api/moteur/reparer", /je répare le moteur vidéo/],
    ["voixVideoGratuite", { dataset: { id: "s" } }, "/api/demande", /Je crée cette voix/],
    ["demarrage", { checked: true }, "/api/demarrage", /démarrera avec l’ordinateur/],
    ["creerTroupe", {}, "/api/demande", /Je crée ta troupe de voix/],
    ["troupeCreerEnPlus", {}, "/api/demande", /une voix en plus/],
    ["remplacerVoixTroupe", { dataset: { id: "q-x" } }, "/api/demande", /une autre voix pour ce rôle/],
    ["raccourcirBio", { dataset: { r: "tiktok" } }, "/api/demande", /Je raccourcis ta présentation/],
  ];
  const etat = () => avec([ecrite("s", { style: "sms", prix_voix: 0 })]);
  for (const [action, b, chemin, ok] of CAS) {
    it(`« ${action} » : refusé, seul le refus s'affiche ; accepté, le mot de réussite`, async () => {
      const refus = await ouvrir(etat(), { reponses: { [chemin]: { erreur: "Clap a dit non." } } });
      refus.G.vd_s = "Une femme de trente ans, vive et souriante.";
      const bRefus = { ...b };
      await refus.A[action](bRefus);
      expect(refus.appels.map((a) => a[0])).toContain(chemin);
      expect(refus.toasts).toEqual(["[erreur] Clap a dit non."]);
      if (action === "demarrage") expect(bRefus.checked).toBe(false);   // la case revient comme avant
      const oui = await ouvrir(etat(), { reponses: { [chemin]: { id: "x", statut: "en_attente" } } });
      oui.G.vd_s = "Une femme de trente ans, vive et souriante.";
      await oui.A[action]({ ...b });
      expect(oui.toasts).toHaveLength(1);
      expect(oui.toasts[0]).toMatch(ok);
      expect(oui.toasts[0]).not.toContain("[erreur]");
    });
  }
  it("le texte que le client envoie à Clap ne s'affiche plus comme une réponse de Clap", async () => {
    const o = await ouvrir(etat(), { reponses: { "/api/demande": (c: any) => ({ id: "x", statut: "en_attente", ...c }) } });
    // (Clap rend la demande telle qu'il l'a rangée, avec le texte du client dans « message »)
    const j = await o.lire("demander('message', {video: 's', message: 'Plus de rythme au début'})");
    expect(j).toMatchObject({ type: "message", message: "Plus de rythme au début" });
    expect(o.toasts).toEqual([]);
    await o.A.plutotLue({ dataset: { id: "s" } });
    expect(o.toasts).toEqual(["Je prépare la version lue à deux voix."]);
  });
  it("le message d'un autre travail (une réponse de Clap) s'affiche toujours", async () => {
    const o = await ouvrir(etat(), { reponses: { "/api/demande": { id: "x", type: "horaires", statut: "faite", message: "Tes heures sont rangées." } } });
    await o.lire("demander('horaires', {heures: '12h30, 18h'})");
    expect(o.toasts).toEqual(["Tes heures sont rangées."]);
  });
});

describe("Clap 3.29, écran, points 3, 11, 12 et 14 : la salle d'une vidéo en tournage ne laisse plus sans issue", () => {
  it("écriture échouée sur une vidéo « Idée » : la raison, « Réessayer l'écriture », et jamais « Tu n'as rien à faire »", async () => {
    const o = await ouvrir(avec([idee("a")], [{ type: "nouvelle_video", video: "a", idee: "i7", style: "dessin", duree: "courte", statut: "erreur", reponse: "Je n’ai trouvé aucune source sérieuse.", lancements: 2, source: "programme" }]),
      { reponses: { "/api/demande": { id: "n", statut: "en_attente" } } });
    const h = salle(o, "a"), t = propre(h);
    expect(t).toContain("Ça n’a pas marché. Je n’ai trouvé aucune source sérieuse.");
    expect(t).toContain("Cette vidéo s’est arrêtée en route.");
    expect(t).not.toContain("Tu n’as rien à faire");
    expect(bouton(h, "reessayerEcriture")).toContain('data-id="a"');
    expect(t).toContain("Réessayer l’écriture");
    await o.A.reessayerEcriture({ dataset: { id: "a" } });
    const [chemin, corps] = o.appels.at(-1)!;
    expect(chemin).toBe("/api/demande");
    // la même demande, rattachée à la vidéo qui existe (jamais une deuxième vidéo), sans ce qui appartient à l'ancienne
    expect(corps).toEqual({ type: "nouvelle_video", idee: "i7", style: "dessin", duree: "courte", video: "a", reprise_de: "d0", compte: "c" });
    expect(o.toasts).toEqual(["C’est reparti : j’écris « Le facteur et son palais ». C’est gratuit."]);
  });
  it("vidéo « Idée » sans aucun travail en route : « Écrire cette vidéo · gratuit », avec la vidéo comme repère", async () => {
    const o = await ouvrir(avec([idee("a", { serie: undefined })]), { reponses: { "/api/demande": { erreur: "Pas maintenant." } } });
    const h = salle(o, "a"), t = propre(h);
    expect(t).toContain("Cette vidéo n’est pas encore écrite, et rien n’est en route pour elle.");
    expect(t).toContain("Écrire cette vidéo · gratuit");
    expect(t).not.toContain("Tu n’as rien à faire");
    await o.A.reessayerEcriture({ dataset: { id: "a" } });
    expect(o.appels.at(-1)![1]).toMatchObject({ type: "nouvelle_video", sujet: "Le facteur et son palais", style: "dessin", categorie: "mysteres", duree: "courte", video: "a", reprise_de: "a" });
    expect(o.toasts).toEqual(["[erreur] Pas maintenant."]);
  });
  it("une vidéo qui s'écrit vraiment garde « Tu n'as rien à faire », avec un point entre les deux phrases", async () => {
    const o = await ouvrir(avec([idee("a")], [{ type: "nouvelle_video", video: "a", statut: "en_cours" }], (e) => { e.chef = chef({ postes: [{ travail: { id: "d0", type: "nouvelle_video", video: "a", compte: "c" }, depuis: iso(-6e4), derniere: "écris le texte" }] }); }));
    expect(tete(salle(o, "a"))).toBe("Tu n’as rien à faire : la carte t’appellera quand elle aura besoin de toi.");
    expect(propre(salle(o, "a"))).toContain("J’écris le texte…");
    expect(bouton(salle(o, "a"), "reessayerEcriture")).toBe("");
  });
  it("une vidéo montée qui attend le contrôleur : la raison finit par un point avant « Tu n'as rien à faire »", async () => {
    const o = await ouvrir(avec([montee("m", { controle: null })]));
    const t = tete(salle(o, "m"));
    expect(t).toMatch(/^En attente du contrôleur.*[.…!?] Tu n’as rien à faire : la carte t’appellera quand elle aura besoin de toi\.$/);
    expect(o.lire("finPhrase('En attente du contrôleur')")).toBe("En attente du contrôleur.");
    expect(o.lire("finPhrase('Je monte…')")).toBe("Je monte…");
  });
  it("la partie 2 d'une série s'écrit avec la partie 1 : la salle y renvoie, ou dit que la partie 1 est en route", async () => {
    const serie = (n: number) => ({ id: "s1", partie: n, total: 3 });
    const libre = await ouvrir(avec([idee("p1", { serie: serie(1) }), idee("p2", { serie: serie(2) })]));
    const h = salle(libre, "p2");
    expect(bouton(h, "ouvrir")).toContain('data-id="p1"');
    expect(propre(h)).toContain("Ouvrir la partie 1");
    expect(bouton(h, "reessayerEcriture")).toBe("");
    const occupee = await ouvrir(avec([idee("p1", { serie: serie(1) }), idee("p2", { serie: serie(2) })], [{ type: "nouvelle_video", video: "p1", statut: "en_attente" }]));
    const t = propre(salle(occupee, "p2"));
    expect(t).toContain("Cette partie s’écrit avec la partie 1 de la série : je m’en occupe.");
    expect(t).toContain("Tu n’as rien à faire");
    expect(bouton(salle(occupee, "p2"), "ouvrir")).toBe("");
  });
  it("voix prête sans montage lancé : la tête dit ce qui manque au-dessus du bouton, plus « Tu n'as rien à faire »", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })]));
    const h = salle(o, "v"), t = propre(h);
    expect(t).toContain("La voix est prête, mais le montage n’est pas lancé.");
    expect(t).not.toContain("Tu n’as rien à faire");
    expect(bouton(h, "reprendre")).not.toBe("");
  });
  it("un travail qui attend le moteur vidéo peut s'annuler depuis la salle, avec « rien de plus n'est payé » (la voix payante est déjà faite : troisième relecture)", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.3, voix: { fichier: "videos/v/voix.mp3" } })], [{ type: "monter", video: "v", statut: "attente_moteur", reponse: "Je prépare d’abord le moteur vidéo." }],
      (e) => { e.moteur = { ok: false, travail: "verifier", depuis: iso(-6e4), prevu_s: 300 }; }));
    const h = salle(o, "v");
    expect(propre(h)).toContain("Tu peux aussi annuler ce travail : rien de plus n’est payé.");
    expect(bouton(h, "annuler")).toContain('data-id="d0"');
  });
});

describe("Clap 3.29, écran, point 13 : le contrôleur empêché, le client peut prendre la vidéo telle quelle", () => {
  const video = () => montee("m", { controle: null });
  it("forfait en pause : le message dit que le contrôleur ne l'aura pas relue, et « Elle me va comme ça » l'accepte après un oui", async () => {
    const o = await ouvrir(avec([video()], [], (e) => { e.chef = chef({ pause_jusqua: iso(2 * H) }); }), { reponses: { "/api/controle": { ok: true } } });
    const h = salle(o, "m");
    expect(propre(h)).toContain("Le contrôleur ne peut pas la relire pour l’instant. Tu peux l’attendre, ou la prendre telle quelle : dans ce cas, le contrôleur ne l’aura pas relue.");
    expect(bouton(h, "accepterSansControle")).toContain('data-id="m"');
    const p = o.A.accepterSansControle({ dataset: { id: "m" } }); await tic();
    expect(o.appels).toHaveLength(0);   // rien ne part avant sa réponse
    o.repondreConfirmation(true); await p;
    expect(o.appels.at(-1)).toEqual(["/api/controle", { compte: "c", video: "m", action: "accepter" }]);
    expect(o.toasts).toEqual(["C’est noté : elle est acceptée telle quelle."]);
  });
  it("« Non, j'attends » n'envoie rien", async () => {
    const o = await ouvrir(avec([video()], [], (e) => { e.chef = chef({ connecte: false }); }));
    const p = o.A.accepterSansControle({ dataset: { id: "m" } }); await tic(); o.repondreConfirmation(false); await p;
    expect(o.appels).toHaveLength(0);
    expect(o.toasts).toEqual([]);
  });
  it("le bouton n'est offert que si le contrôleur est vraiment empêché, et jamais sur une vidéo déjà relue ou en cours de contrôle", async () => {
    const libre = await ouvrir(avec([video()]));
    expect(bouton(salle(libre, "m"), "accepterSansControle")).toBe("");
    for (const empeche of [{ connecte: false }, { blocage: "disque" }, { pause_jusqua: iso(H) }]) {
      const o = await ouvrir(avec([video()], [], (e) => { e.chef = chef(empeche); }));
      expect(bouton(salle(o, "m"), "accepterSansControle"), JSON.stringify(empeche)).not.toBe("");
    }
    const enCours = await ouvrir(avec([montee("m", { controle: { statut: "en_cours" } })], [], (e) => { e.chef = chef({ pause_jusqua: iso(H) }); }));
    expect(bouton(salle(enCours, "m"), "accepterSansControle")).toBe("");
    const validee = await ouvrir(avec([montee("m", { controle: { statut: "ok", valide: true } })], [], (e) => { e.chef = chef({ pause_jusqua: iso(H) }); }));
    expect(bouton(salle(validee, "m"), "accepterSansControle")).toBe("");
    // Clap ouvert sans son icône : pas de contrôleur du tout, la vidéo se publie déjà sans lui (rien à accepter)
    const sansChef = await ouvrir(avec([video()], [], (e) => { e.chef = chef({ actif: false }); }));
    expect(bouton(salle(sansChef, "m"), "accepterSansControle")).toBe("");
    expect(bouton(salle(sansChef, "m"), "publier")).not.toBe("");
  });
});

describe("Clap 3.29, écran, point 4 : une « Nouvelle prise » refusée se lit sur le plateau", () => {
  const refus = (plus: any = {}) => ({ type: "nouvelle_video", sujet: "Les paris sportifs", statut: "erreur", reponse: "Je ne peux pas traiter ce sujet honnêtement : donne-m’en un autre.", ...plus });
  it("la carte dit le sujet et la raison, dans la case « Idée », avec « Retirer »", async () => {
    const o = await ouvrir(avec([], [refus()]));
    const h = o.html("plateau"), t = propre(h);
    expect(t).toContain("Les paris sportifs");
    expect(t).toContain("Je n’ai pas pu la tourner. Je ne peux pas traiter ce sujet honnêtement : donne-m’en un autre.");
    expect(bouton(h, "retirerRefus")).toContain('data-id="d0"');
  });
  it("« Retirer » l'enlève, et le navigateur s'en souvient à la prochaine ouverture", async () => {
    const o = await ouvrir(avec([], [refus()]));
    o.A.retirerRefus({ dataset: { id: "d0" } });
    expect(propre(o.html("plateau"))).not.toContain("Je n’ai pas pu la tourner");
    const apres = await ouvrir(avec([], [refus()]), { stock: Object.fromEntries(o.memoire) });
    expect(apres.lire("prisesRefusees().length")).toBe(0);
  });
  it("seulement les refus récents, sans vidéo, pas redemandés depuis ; trois au plus", async () => {
    const o = await ouvrir(avec([idee("a")], [
      refus({ sujet: "Vieux", quand: iso(-8 * J) }),
      refus({ sujet: "Avec vidéo", video: "a" }),
      refus({ sujet: "Redemandé" }), { type: "nouvelle_video", sujet: "Redemandé", statut: "en_attente" },
      refus({ sujet: "Un" }), refus({ sujet: "Deux" }), refus({ sujet: "Trois" }), refus({ sujet: "Quatre" }),
      { type: "autres_idees", statut: "erreur", reponse: "x" }]));
    expect(o.lire("prisesRefusees().map((d) => d.sujet)")).toEqual(["Deux", "Trois", "Quatre"]);
  });
});

describe("Clap 3.29, écran, point 5 : une vidéo écrite sans prix n'attend plus pour toujours", () => {
  const sansPrix = (plus: any = {}) => ecrite("v", { voix_video: "el-paul", ...plus });
  it("le calcul a échoué : carte « À toi », raison écrite, et « Recalculer le prix » appelle Clap", async () => {
    const o = await ouvrir(avec([sansPrix({ prix_voix_erreur: "Je n’ai pas réussi à calculer le prix de cette voix." })]), { reponses: { "/api/prix-voix": { ok: true } } });
    expect(o.lire("clapAToi(E, E.videos.v)")).toBe("prix");
    expect(o.lire("pastille(E.videos.v).txt")).toBe("À toi");
    expect(o.lire("etatTexte(E.videos.v).txt")).toBe("⚠ Le prix de sa voix n’est pas calculé · ouvre-la");
    const h = salle(o, "v"), t = propre(h);
    expect(t).toContain("Prix à calculer");
    expect(t).toContain("Je n’ai pas réussi à calculer le prix de cette voix. Rien n’est payé.");
    expect(t).not.toContain("Tu n’as rien à faire");
    expect(bouton(h, "payer")).toBe("");
    expect(bouton(h, "recalculerPrix")).toContain('data-id="v"');
    await o.A.recalculerPrix({ dataset: { id: "v" } });
    expect(o.appels.at(-1)).toEqual(["/api/prix-voix", { compte: "c", video: "v" }]);
    expect(o.toasts).toEqual(["C’est fait : le prix de la voix est calculé."]);
  });
  it("le recalcul refusé ne dit pas « c'est fait »", async () => {
    const o = await ouvrir(avec([sansPrix({ prix_voix_erreur: "Raté." })]), { reponses: { "/api/prix-voix": { erreur: "Toujours pas : ElevenLabs ne répond pas." } } });
    await o.A.recalculerPrix({ dataset: { id: "v" } });
    expect(o.toasts).toEqual(["[erreur] Toujours pas : ElevenLabs ne répond pas."]);
    expect(o.G.prix_recalcul).toBeNull();
  });
  it("« Je calcule son prix… » seulement pendant un vrai calcul, et la carte le dit", async () => {
    const o = await ouvrir(avec([sansPrix({ prix_calcul: true })]));
    expect(o.lire("etatTexte(E.videos.v).txt")).toBe("Texte prêt · je calcule le prix de la voix");
    const h = o.html("montage/v"), t = propre(h);
    expect(t).toMatch(/Je calcule (son prix…|le prix de sa voix)/);
    expect(bouton(h, "recalculerPrix")).toBe("");
    expect(t).not.toMatch(/\. Tu n’as rien à faire : la carte t’appellera quand elle aura besoin de toi\.$/);
  });
  it("au téléphone, la liste « À toi » dit ce qui est attendu pour chaque carte", async () => {
    const o = await ouvrir(avec([sansPrix({ prix_voix_erreur: "Raté." }), ecrite("p", { prix_voix: 0.3 })]));
    expect(o.lire("aToiTxt(E.videos.v)")).toMatch(/prix/i);
    expect(o.lire("aToiTxt(E.videos.p)")).toMatch(/voix/i);
    expect(o.lire("aToiTxt(E.videos.v)")).not.toBe(o.lire("aToiTxt(E.videos.p)"));
  });
});

describe("Clap 3.29, écran, point 6 : une vidéo validée sans textes de publication a une issue", () => {
  const sans = (plus: any = {}) => montee("m", { controle: { statut: "ok", valide: true }, publication: undefined, ...plus });
  it("la carte le dit en clair, sans tampon « VALIDÉE », et la salle donne « Écrire les textes »", async () => {
    const o = await ouvrir(avec([sans()]), { reponses: { "/api/controle": { ok: true } } });
    expect(o.lire("etatTexte(E.videos.m).txt")).toBe("⚠ Il manque les textes de publication · ouvre-la");
    expect(o.lire("tamponVideo(E.videos.m)")).toBe("");
    const h = salle(o, "m"), t = propre(h);
    expect(t).toContain("Textes à écrire");
    expect(t).toContain("Il manque les textes de publication.");
    expect(t).toContain("Sans eux, cette vidéo ne peut pas être publiée. Je les écris pour toi, sans toucher à la vidéo ni à la voix : c’est gratuit.");
    expect(t).not.toContain("Tu n’as rien à faire");
    expect(bouton(h, "ecrireTextes")).toContain('data-id="m"');
    await o.A.ecrireTextes({ dataset: { id: "m" } });
    expect(o.appels.at(-1)).toEqual(["/api/controle", { compte: "c", video: "m", action: "textes" }]);
    expect(o.toasts).toEqual(["Je fais écrire les textes de publication de cette vidéo. C’est gratuit."]);
    // après le clic : la salle dit que c'est en route, sans reproposer le bouton tout de suite
    const apres = salle(o, "m");
    expect(propre(apres)).toContain("Je fais écrire les textes de publication de cette vidéo. C’est gratuit.");
    expect(bouton(apres, "ecrireTextes")).toBe("");
  });
  it("Clap refuse : rien ne dit que c'est en route, le bouton reste", async () => {
    const o = await ouvrir(avec([sans()]), { reponses: { "/api/controle": { erreur: "Cette vidéo a déjà ses textes de publication." } } });
    await o.A.ecrireTextes({ dataset: { id: "m" } });
    expect(o.toasts).toEqual(["[erreur] Cette vidéo a déjà ses textes de publication."]);
    expect(bouton(salle(o, "m"), "ecrireTextes")).not.toBe("");
  });
  it("une vidéo acceptée par le client sans contrôleur (Clap ouvert sans son icône) : la demande part par un message gratuit", async () => {
    const o = await ouvrir(avec([sans({ controle: { statut: "acceptee", valide: true } })], [], (e) => { e.chef = chef({ actif: false }); }), { reponses: { "/api/demande": { id: "x", statut: "en_attente" } } });
    await o.A.ecrireTextes({ dataset: { id: "m" } });
    const [chemin, corps] = o.appels.at(-1)!;
    expect(chemin).toBe("/api/demande");
    expect(corps).toMatchObject({ type: "message", video: "m" });
    expect(corps.message).toMatch(/textes de publication.*sans refaire le montage ni la voix/);
  });
  it("pendant que Clap les écrit, la carte dit « J'écris les textes de publication… »", async () => {
    const o = await ouvrir(avec([sans()], [{ type: "corriger", video: "m", source: "controleur", textes: true, statut: "en_cours" }],
      (e) => { e.chef = chef({ postes: [{ travail: { id: "d0", type: "corriger", video: "m", compte: "c" }, depuis: iso(-6e4), derniere: "" }] }); }));
    expect(o.lire("travail(E.videos.m)")).toBe("J’écris les textes de publication…");
  });
  it("une erreur sur une vidéo validée sans textes offre « Écrire les textes », pas un nouveau montage", async () => {
    const o = await ouvrir(avec([sans()], [{ type: "corriger", video: "m", source: "controleur", textes: true, statut: "erreur", reponse: "Je n’ai pas pu écrire les textes." }]));
    const h = salle(o, "m");
    expect(propre(h)).toContain("Ça n’a pas marché. Je n’ai pas pu écrire les textes.");
    expect(bouton(h, "ecrireTextes")).not.toBe("");
    expect(bouton(h, "reprendre")).toBe("");
  });
  it("une vidéo validée avec ses textes garde son tampon et sa carte", async () => {
    const o = await ouvrir(avec([montee("m", { controle: { statut: "ok", valide: true } })]));
    expect(o.lire("tamponVideo(E.videos.m)")).toContain("VALIDÉE");
    expect(o.lire("etatTexte(E.videos.m).txt")).toBe("✓ Validée par le contrôleur · prête à publier");
  });
});

describe("Clap 3.29, écran, point 7 : pas de « Je paie la voix » sans clé ElevenLabs", () => {
  const etat = (cle: boolean, tel = false) => avec([ecrite("v", { prix_voix: 0.33, voix_video: "el-paul" })], [], (e) => { e.cle = { enregistree: cle }; if (tel) e.ici = "telephone"; });
  it("sans clé : le prix reste affiché, le bouton disparaît, et le lien mène à Coulisses › Argent et clés", async () => {
    const o = await ouvrir(etat(false));
    const h = salle(o, "v");
    expect(propre(h)).toContain("0,33 €");
    expect(bouton(h, "payer")).toBe("");
    expect(h).toContain('Colle d’abord ta clé ElevenLabs : <a href="#coulisses/argent">Coulisses › Argent et clés</a>.');
    o.G.confirme_payer = "v";   // même si la question « Oui, je paie » était déjà ouverte
    expect(bouton(salle(o, "v"), "payerOui")).toBe("");
  });
  it("sans clé, au téléphone : la page dit que ça se fait sur l'ordinateur, sans lien qui ne mène à rien", async () => {
    const o = await ouvrir(etat(false, true));
    const h = salle(o, "v");
    expect(bouton(h, "payer")).toBe("");
    expect(propre(h)).toContain("Colle d’abord ta clé ElevenLabs : dans Clap sur l’ordinateur, Coulisses › Argent et clés.");
    expect(h).not.toContain('href="#coulisses/argent">Coulisses › Argent et clés</a>.</div>');
  });
  it("avec la clé : « Je paie la voix · 0,33 € », comme avant", async () => {
    const o = await ouvrir(etat(true));
    const h = salle(o, "v");
    expect(bouton(h, "payer")).toContain('data-id="v"');
    expect(propre(h)).toContain("Je paie la voix · 0,33 €");
    expect(propre(h)).not.toContain("Colle d’abord ta clé");
  });
});

describe("Clap 3.29, écran, point 8 : une chaîne dans une langue de secours regarde sa propre voix gratuite", () => {
  const etat = (modif: (e: any) => void) => avec([ecrite("v", { prix_voix: 0, voix_video: "s-base" })], [], (e) => { e.cle = { enregistree: false }; modif(e); });
  it("voix de secours pas installée : pas de « Je fabrique la voix », et la langue est dite", async () => {
    const o = await ouvrir(etat((e) => { e.langue = "tr"; e.langue_secours = true; e.voix_libre.secours = { etat: "absente", prete: false }; }));
    const h = salle(o, "v");
    expect(o.lire("voixGratuiteManque()")).toBe(true);
    expect(bouton(h, "payer")).toBe("");
    expect(propre(h)).toMatch(/Ta chaîne parle [a-zç]+ : installe une fois sa voix gratuite sur ton ordinateur, et je fabrique la voix de cette vidéo\./);
    o.G.confirme_payer = "v";
    expect(bouton(salle(o, "v"), "payerOui")).toBe("");
  });
  it("voix de secours installée : le bouton est là (même si la voix française ne l'est pas)", async () => {
    const o = await ouvrir(etat((e) => { e.langue = "tr"; e.langue_secours = true; e.voix_libre = { etat: "absente", prete: false, cosy: {}, modal: {}, secours: { etat: "prete", prete: true } }; }));
    expect(o.lire("voixGratuiteManque()")).toBe(false);
    expect(bouton(salle(o, "v"), "payer")).not.toBe("");
  });
  it("chaîne en français : voix gratuite en cours d'installation, le bouton revient quand elle est prête", async () => {
    const o = await ouvrir(etat((e) => { e.voix_libre = { etat: "installation", prete: false, en_cours: true, etape: "Je télécharge", pourcent: 30, cosy: {}, modal: {}, secours: {} }; e.voix_gratuite = false; }));
    const h = salle(o, "v");
    expect(bouton(h, "payer")).toBe("");
    expect(propre(h)).toContain("Ta voix gratuite s’installe : le bouton pour fabriquer la voix de cette vidéo revient dès qu’elle est prête.");
    const prete = await ouvrir(etat(() => {}));
    expect(bouton(salle(prete, "v"), "payer")).not.toBe("");
  });
});

describe("Clap 3.29, écran, point 10 : une erreur de travail se lit dans la salle où le client se trouve", () => {
  const ERR = "Je n’ai pas pu changer l’accroche : réessaie dans un moment.";
  it("salle de la voix : l'échec d'un autre travail que la voix (changer d'accroche) s'affiche", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.33 })], [{ type: "choisir_accroche", video: "v", statut: "erreur", reponse: ERR }]));
    expect(propre(salle(o, "v"))).toContain("Ça n’a pas marché. " + ERR);
  });
  it("salle de la voix : l'échec de la voix elle-même ne s'écrit pas deux fois", async () => {
    const o = await ouvrir(avec([ecrite("v", { prix_voix: 0.33 })], [{ type: "payer_voix", video: "v", statut: "erreur", reponse: "ElevenLabs a refusé." }]));
    const t = propre(salle(o, "v"));
    expect(t.split("ElevenLabs a refusé.").length - 1).toBe(1);
    expect(t).toContain("La voix n’a pas pu se faire.");
  });
  it("salle « Je publie » et salle « À revoir » : même chose", async () => {
    const pub = await ouvrir(avec([montee("m", { controle: { statut: "ok", valide: true } })], [{ type: "refaire_debut", video: "m", statut: "erreur", reponse: "Je n’ai pas pu refaire le début." }]));
    expect(propre(salle(pub, "m"))).toContain("Ça n’a pas marché. Je n’ai pas pu refaire le début.");
    const revoir = await ouvrir(avec([montee("m", { controle: { statut: "bloquee", tours: 2, resume: "Deux problèmes restent.", problemes: [{ quoi: "Texte coupé", gravite: "bloquant" }] } })],
      [{ type: "message", video: "m", message: "Corrige", statut: "erreur", reponse: "Je n’ai pas pu corriger." }]));
    const t = propre(salle(revoir, "m"));
    expect(t).toContain("Ça n’a pas marché. Je n’ai pas pu corriger.");
    expect(t).toContain("Deux problèmes restent.");   // le résumé du contrôleur reste lisible
  });
  it("un contrôle qui n'a pas pu se faire garde son explication dans la salle « À revoir »", async () => {
    const o = await ouvrir(avec([montee("m", { controle: { statut: "erreur", echecs: 3, resume: "Le relecteur n’a pas pu finir. Clique « Recontrôler »." } })]));
    const h = salle(o, "m");
    expect(propre(h)).toContain("Le relecteur n’a pas pu finir. Clique « Recontrôler ».");
    expect(bouton(h, "recontroler")).not.toBe("");
  });
});

describe("Clap 3.29, écran : les styles en 3D quand cet ordinateur ne sait pas les monter", () => {
  const sans3d = (modif?: (e: any) => void) => base((e) => { e.styles = ["dessin", "decoupe", "pixels"]; e.moteur.styles_3d = false; modif?.(e); });
  // 3.34 : plus aucun style n'est en 3D (leurs décors sont photographiés d'avance). La page garde la règle pour un style qui le serait : l'essai en remet deux dans sa liste.
  const ouvrir3d = async (e: any, options?: any) => { const o = await ouvrir(e, options); o.lire("STYLES_3D.length || STYLES_3D.push('decoupe', 'pixels')"); return o; };
  it("3.34 : la découpe et les pixels se choisissent et se tournent aussi sur un ordinateur qui ne sait pas monter la 3D", async () => {
    for (const style of ["decoupe", "pixels"]) {
      const o = await ouvrir(sans3d(), { reponses: { "/api/demande": { id: "x", statut: "en_attente" } } }); o.G.prise_ouverte = true; o.G.prise_style = style;
      expect(o.lire("prise()"), style).not.toMatch(/disabled|ne se monte pas/); await o.A.tournerPrise(); expect(o.appels.at(-1)![1]).toMatchObject({ type: "nouvelle_video", style });
    }
  });
  it("« Nouvelle prise » : les styles en 3D sont grisés avec la raison, et la demande ne part pas", async () => {
    const o = await ouvrir3d(sans3d());
    for (const id of ["decoupe", "pixels"]) expect(o.lire(`style3dImpossible(${JSON.stringify(id)})`), id).toBe(true);
    expect(o.lire("style3dImpossible('decryptage')")).toBe(false);   // 3.34 : ses décors sont calculés d'avance, il se monte partout
    expect(o.lire("style3dImpossible('dessin')")).toBe(false);
    o.G.prise_ouverte = true; o.G.prise_style = "decoupe";
    const h = o.lire("prise()") as string;
    expect(h).toMatch(/<option value="decoupe"[^>]*disabled[^>]*>[^<]*ne se monte pas sur cet ordinateur/);
    expect(h).not.toMatch(/<option value="dessin"[^>]*disabled/);
    expect(bouton(h, "tournerPrise")).toContain("disabled");
    await o.A.tournerPrise();
    expect(o.appels).toHaveLength(0);
    expect(o.toasts).toHaveLength(1);
    expect(o.toasts[0]).toMatch(/^\[erreur\] « .+ » ne se monte pas sur cet ordinateur : choisis un autre style\.$/);
  });
  it("une idée de la réserve dans un de ces styles ne se tourne pas non plus", async () => {
    const o = await ouvrir3d(sans3d((e) => { e.idees = [{ id: "i1", titre: "Une pastèque", style: "decoupe", categorie: null, accroche: "Regarde." }]; }));
    await o.A.tournerIdee({ dataset: { id: "i1" } });
    expect(o.appels).toHaveLength(0);
    expect(o.toasts[0]).toMatch(/ne se monte pas sur cet ordinateur/);
  });
  it("le choix du style d'une idée de la réserve grise aussi ces styles, avec la raison", async () => {
    const X = "{id: 'i1', titre: 'Une pastèque', style: 'echappe', categorie: null}";
    const o = await ouvrir3d(sans3d((e) => { e.styles = ["echappe", "decoupe", "course"]; }));
    const h = o.lire(`choixStyleIdee(${X})`) as string;
    expect(h).toMatch(/<option value="decoupe" *disabled>[^<]+ \(ne se monte pas sur cet ordinateur\)<\/option>/);
    expect(h).toMatch(/<option value="course" *>[^<(]+<\/option>/);
    const sait = await ouvrir3d(sans3d((e) => { e.styles = ["echappe", "decoupe", "course"]; e.moteur.styles_3d = true; }));
    expect(sait.lire(`choixStyleIdee(${X})`)).not.toContain("disabled");
  });
  it("moteur qui sait (true) ou qui ne sait pas encore (null) : rien ne change", async () => {
    for (const s of [true, null, undefined]) {
      const o = await ouvrir3d(sans3d((e) => { e.moteur.styles_3d = s; }), { reponses: { "/api/demande": { id: "x", statut: "en_attente" } } });
      o.G.prise_style = "decoupe";
      expect(o.lire("prise()")).not.toContain("ne se monte pas sur cet ordinateur");
      await o.A.tournerPrise();
      expect(o.appels.at(-1)![1]).toMatchObject({ type: "nouvelle_video", style: "decoupe" });
    }
  });
});

describe("Clap 3.29, écran, points 15 et 16 : les bandeaux du plateau disent vrai", () => {
  it("une mise à jour qui a échoué se dit sur le plateau, avec le lien vers l'Aide", async () => {
    const o = await ouvrir(base((e) => { e.maj = { ...e.maj, disponible: true, derniere: "3.30", travail: { statut: "erreur", message: "Pas d’Internet." } }; }));
    expect(o.lire("bandeaux()")).toContain('<b>La mise à jour n’a pas marché.</b> Rien n’est perdu, tes vidéos et tes réglages sont là. <a href="#coulisses/aide">La voir</a>');
    const retour = await ouvrir(base((e) => { e.maj = { ...e.maj, retour: { version: "3.29" }, travail: { statut: "erreur" } }; }));
    expect(retour.lire("bandeaux()")).not.toContain("La mise à jour n’a pas marché.");   // le bandeau du retour le dit déjà
  });
  it("« Il manque une voix » : en cours d'installation, au téléphone, impossible sur cet ordinateur, ou le conseil d'origine", async () => {
    const sansVoix = (modif: (e: any) => void) => base((e) => { e.cle = { enregistree: false }; e.voix_gratuite = false; e.voix_libre = { etat: "absente", prete: false, en_cours: false, cosy: {}, modal: {}, secours: {} }; modif(e); });
    const b = async (modif: (e: any) => void) => propre((await ouvrir(sansVoix(modif))).lire("bandeaux()"));
    expect(await b(() => {})).toContain("Il manque une voix à ta chaîne. Installe la voix gratuite (un clic, rien à payer) dans Coulisses › Tes vidéos › La voix, ou colle ta clé ElevenLabs dans Coulisses › Argent et clés.");
    const install = await b((e) => { e.voix_libre.en_cours = true; e.voix_libre.etat = "installation"; });
    expect(install).toContain("J’installe la voix gratuite de ta chaîne.");
    expect(install).not.toContain("Installe la voix gratuite (un clic");
    const tel = await b((e) => { e.ici = "telephone"; });
    expect(tel).toContain("Elle se règle dans Clap sur l’ordinateur");
    expect(tel).not.toContain("un clic");
    const impossible = await b((e) => { e.voix_libre.impossible = "Pas assez de mémoire."; e.voix_libre.etat = "impossible"; });
    expect(impossible).toContain("La voix gratuite ne peut pas s’installer sur cet ordinateur");
    expect(impossible).not.toContain("un clic");
  });
});

describe("Clap 3.29, écran, points 22, 24 et 25 : les attentes se disent une fois, avec les bons mots", () => {
  it("une panne passagère ne nomme plus « Claude » seul : « ton compte Claude ne répond pas pour l'instant »", async () => {
    const o = await ouvrir(avec([], [{ type: "autres_idees", statut: "en_attente" }], (e) => { e.chef = chef({ pause_jusqua: iso(H), panne: true }); }));
    expect(o.lire("raisonAttente()")).toMatch(/ton compte Claude ne répond pas pour l’instant/);
    expect(propre(o.lire("bandeaux()"))).toContain("Ton compte Claude ne répond pas pour l’instant.");
    expect(PAGE).not.toMatch(/[^e] Claude ne répond pas pour l’instant/);
    expect(PAGE).not.toMatch(/>Claude ne répond pas/);
  });
  it("« Rien ne bouge ? » ne parle plus de terminal ni de « /suite »", async () => {
    const o = await ouvrir(base((e) => { e.chef = chef({ actif: false }); }));
    expect(PAGE).toContain("Rien ne bouge ? Ouvre Clap avec son icône.");
    expect(PAGE).not.toContain("/suite");
    expect(PAGE).not.toMatch(/Dans le terminal/i);
    expect(typeof o.lire("rienNeBouge")).toBe("function");
  });
  it("pendant une pause du forfait, l'attente d'une demande ne répète pas la raison déjà écrite", async () => {
    const o = await ouvrir(avec([], [{ type: "autres_idees", statut: "en_attente", quand: iso(-10 * 60e3) }], (e) => { e.chef = chef({ pause_jusqua: iso(H) }); }));
    const t = propre(o.lire("attente(['autres_idees'])"));
    expect(t.match(/forfait Claude a atteint sa limite/gi)).toHaveLength(1);
    expect(o.lire("attente(['autres_idees'])")).not.toContain('<p class="note">');
  });
  it("sans raison connue, une demande qui traîne garde sa note « Rien ne bouge ? »", async () => {
    const o = await ouvrir(avec([], [{ type: "autres_idees", statut: "en_attente", quand: iso(-10 * 60e3) }]));
    expect(o.lire("raisonAttente()") || "").toBe("");
    expect(propre(o.lire("attente(['autres_idees'])"))).toContain("Rien ne bouge ?");
  });
});

describe("Clap 3.29, écran, points 18 à 21 : licence, nouveautés et téléphone", () => {
  const licence = (etat: string, ici = "ordinateur", plus: any = {}) => base((e) => { e.ici = ici; e.licence = { requise: true, etat, offre: "pilote", conditions_version: "x", email: "client@exemple.fr", commande: "#1002", ...plus }; });
  it("activation : si le réseau tombe, « Clap ne répond pas. » remplace la ligne d'attente (avant : elle restait pour toujours)", async () => {
    const o = await ouvrir(licence("absente"), { reponses: { "/api/licence": "coupe" } });
    o.lire("$('#lic_email').value = 'client@exemple.fr'; $('#lic_commande').value = '#1002'; $('#cgv_ok').checked = true;");
    await o.lire("activerLicence()");
    expect(o.appels.at(-1)![0]).toBe("/api/licence");
    expect(o.lire("messageLicence")).toBe("Clap ne répond pas.");
    expect(o.toasts).toEqual([]);
  });
  it("installation d'une nouveauté : réseau coupé, la carte dit « Clap ne répond pas. » au lieu de rester sur « Installation… »", async () => {
    const o = await ouvrir(base(), { reponses: { "/api/nouveautes/installer": "coupe", "/api/nouveautes": { nouveautes: [] } } });
    await o.lire("installerNouveaute('3d')");
    expect(o.lire("messagesN['3d']")).toBe("⚠ Clap ne répond pas.");
  });
  it("licence au téléphone : le message propre à son état est montré, et ce qui se fait sur l'ordinateur est dit", async () => {
    const o = await ouvrir(licence("autre_ordinateur", "telephone", { message: "Ta licence est déjà utilisée sur un autre ordinateur." }));
    const t = o.texte("plateau");
    expect(t).toContain("Ta licence est déjà utilisée sur un autre ordinateur.");
    expect(t).toMatch(/sur l’ordinateur/);
  });
  it("licence refusée : l'adresse du support est donnée, au téléphone comme sur l'ordinateur", async () => {
    for (const ici of ["ordinateur", "telephone"]) {
      const o = await ouvrir(licence("refusee", ici, { message: "Cette licence a été remboursée." }));
      const t = o.texte("plateau");
      expect(t, ici).toContain("Cette licence a été remboursée.");
      expect(t, ici).toContain("shortsclap@gmail.com");
    }
  });
  it("la vidéo de bienvenue ne s'ouvre pas par-dessus l'écran de licence", async () => {
    const bloquee = await ouvrir(licence("a_verifier", "ordinateur", { message: "Clap n’a pas pu vérifier ta licence." }));
    bloquee.lire("$('#guide').hidden = true; proposerGuide()");
    expect(bloquee.memoire.has("clap-guide-propose-1")).toBe(false);
    const libre = await ouvrir(base());
    libre.lire("$('#guide').hidden = true; proposerGuide()");
    expect(libre.memoire.has("clap-guide-propose-1")).toBe(true);   // sans licence à régler, elle se propose comme avant
  });
  it("nouveauté achetée mais pas installée : au téléphone, pas de bouton « Installer », la page dit où ça se fait", async () => {
    const N = { nouveautes: [{ id: "3d", nom: "Explications en 3D", description: "Deux styles.", achetee: true, installee: false, active: false }] };
    for (const [ici, attendu] of [["telephone", false], ["ordinateur", true]] as const) {
      const o = await ouvrir(base((e) => { e.ici = ici; }), { reponses: { "/api/nouveautes": N } });
      await o.lire("chargerNouveautes()");
      const h = o.html("coulisses/nouveautes");
      expect(propre(h), ici).toContain("Explications en 3D");
      expect(bouton(h, "nouveauteInstaller") !== "", ici).toBe(attendu);
      if (!attendu) expect(propre(h)).toContain("Une nouveauté s’installe dans Clap sur l’ordinateur.");
    }
  });
});

describe("Clap 3.29, écran, points 17, 23, 26, 27 et 28 : les petits mots faux", () => {
  it("« Avant de commencer » ne montre plus de noms techniques", async () => {
    const o = await ouvrir(base((e) => { delete e.lancee; e.chaine = {}; e.kit = { node: true, python: false, ffmpeg: null, moteur: false, transcription: true }; }));
    const t = propre(o.lire("avantDeCommencer(E.kit, false)"));
    for (const mot of ["Les outils de Clap", "Le montage du son et de l’image", "Le moteur vidéo", "Les sous-titres"]) expect(t, mot).toContain(mot);
    expect(t).not.toMatch(/\b(Node|Python|FFmpeg)\b/);
  });
  it("une vidéo prise telle quelle ne se dit pas « validée par le contrôleur »", async () => {
    const o = await ouvrir(avec([montee("a", { controle: { statut: "acceptee", valide: true } }), montee("k", { controle: { statut: "ok", valide: true } })]));
    expect(o.lire("etatTexte(E.videos.a).txt")).toBe("✓ Acceptée par toi · prête à publier");
    expect(o.lire("tamponVideo(E.videos.a)")).toContain("ACCEPTÉE");
    expect(o.lire("etatTexte(E.videos.k).txt")).toBe("✓ Validée par le contrôleur · prête à publier");
    expect(propre(o.lire("blocControle(E.videos.a)"))).toContain("Tu l’as prise telle quelle : le contrôleur ne l’a pas validée.");
  });
  it("un envoi raté ne se dit plus « Programmée »", async () => {
    const o = await ouvrir(avec([montee("m", { controle: { statut: "ok", valide: true }, diffusion: { quand: "maintenant", prevue: iso(-2 * H), reseaux: ["tiktok"], mode: "auto", par: "toi" }, publication_auto: { statut: "erreur", message: "Compte TikTok déconnecté." } })]));
    expect(o.lire("envoiRate(E.videos.m)")).toBe(true);
    const t = propre(salle(o, "m"));
    expect(t).toContain("Envoi raté");
    expect(t).not.toMatch(/^[^.]*Programmée/);
    expect(t).toContain("Compte TikTok déconnecté.");
  });
  it("une présentation rangée comme un nombre ne casse plus la mise en route", async () => {
    const o = await ouvrir(base((e) => { delete e.lancee; e.chaine = {};
      e.bande_annonce = { phrase: "x", theme: "Histoires", ton: "Drôle", noms: [{ nom: "Les Curieux", raison: "Clair.", pseudo: "lescurieux", conseille: true }], bios: { youtube: 12345, tiktok: "t", instagram: "i" }, voix: [], premieres: [], date: iso(-6e4) }; }));
    const h = o.html("plateau");
    expect(h).toContain(">12345</textarea>");
    expect(propre(h)).not.toMatch(/\b(undefined|NaN)\b/);
  });
  it("voix gratuite : « ton ordinateur est trop juste » ne s'écrit plus sous une voix qui joue déjà le texte", async () => {
    const o = await ouvrir(base());
    const joue = propre(o.lire("blocModal({cosy: {prete: true}, modal: {}})"));
    expect(joue).toContain("Aller plus vite : relier Modal (gratuit)");
    expect(joue).not.toContain("trop juste");
    const juste = propre(o.lire("blocModal({cosy: {possible: false}, modal: {}})"));
    expect(juste).toContain("Ton ordinateur est trop juste");
  });
  it("la réponse de Modal en anglais est annoncée comme telle, dans le détail replié", async () => {
    const o = await ouvrir(base());
    const h = o.lire("blocModal({cosy: {prete: true}, modal: {etat: 'erreur', erreur: 'Modal n’a pas répondu.', detail: 'Could not connect to the Modal server.'}})") as string;
    expect(h).toMatch(/<details class="texte"><summary>Ce que Modal a répondu<\/summary><p class="note">Modal a répondu \(en anglais\) :<\/p><p[^>]*>Could not connect to the Modal server\.<\/p><\/details>/);
  });
});

describe("Clap 3.29, écran, point 9 : l'aide au téléphone donne les vrais chemins", () => {
  it("les réglages qui restent sur l'ordinateur sont dits avec les onglets qui existent", async () => {
    const o = await ouvrir(base((e) => { e.ici = "telephone"; }));
    const t = o.texte("coulisses/aide");
    expect(t).toContain("tes clés sont dans Coulisses › Argent et clés");
    expect(t).toContain("« Relier mon compte Claude » est en haut de la page");
    expect(t).toMatch(/mettre à jour Clap, ta licence, démarrer Clap avec l’ordinateur et quitter Clap sont dans Coulisses › Aide/);
  });
});

describe("Clap 3.29, écran : les mots de la page restent ceux de la maison", () => {
  it("jamais « relance Installer Clap », jamais un onglet des coulisses qui n'existe pas", () => {
    expect(PAGE).not.toMatch(/relance[rz]? (« ?)?Installer Clap/i);
    const onglets = new Set(["Ta chaîne", "Tes vidéos", "Diffusion", "Argent et clés", "Nouveautés", "Aide"]);
    for (const m of PAGE.matchAll(/Coulisses › ([A-ZÀ-Ý][a-zà-ÿ]+(?: [a-zà-ÿ]+){0,2})/g)) {
      const nom = [...onglets].find((x) => m[1].startsWith(x));
      expect(nom, m[0]).toBeTruthy();
    }
  });
});
