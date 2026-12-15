// Clap 3.29 : les factures (« Mes factures », Coulisses › Aide), demandées par le propriétaire le 15 décembre 2026 sur le
// modèle qu'il a validé. Le service des licences fait la facture d'une commande payée de la boutique ; Clap la montre au nom
// que le client écrit, prête à imprimer ou à enregistrer en PDF. Tout est rejoué : la vraie fonction du service avec une
// fausse boutique, la vraie page de la facture, les vraies routes du serveur et la vraie page de Clap (faux navigateur).
import { afterEach, describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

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


const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const SERVICE = path.join(KIT, "vendeur", "licences", "service.js");
const S = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
afterEach(() => vi.unstubAllGlobals());
function entre(t: string, a: string, b: string) { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("repère introuvable : " + (i < 0 ? a : b)); return t.slice(i, j); }

/** une commande de la boutique, comme la rend Shopify pour une facture */
const commande = (name: string, plus: any = {}) => ({ name, email: "lea@exemple.fr", cancelledAt: null, displayFinancialStatus: "PAID", processedAt: "2026-12-15T09:30:00Z", createdAt: "2026-12-15T09:29:00Z",
  currencyCode: "EUR", taxesIncluded: true, paymentGatewayNames: ["shopify_payments"], totalPriceSet: { shopMoney: { amount: "47.0" } },
  lineItems: { nodes: [{ title: "Clap Créateur", sku: "CLAP-CREATEUR", quantity: 1, discountedTotalSet: { shopMoney: { amount: "47.0" } }, taxLines: [{ ratePercentage: 20, priceSet: { shopMoney: { amount: "7.83" } } }] }] }, ...plus });

describe("la facture d'une commande (le service des licences)", () => {
  it("prix toutes taxes comprises : HT, TVA et TTC justes, numéro et date de la commande", async () => {
    const m = await import(SERVICE + "?t=" + Math.random());
    expect(m.factureDe(commande("#1042"))).toEqual({ numero: "CLAP-1042", commande: "#1042", date: "2026-12-15T09:30:00Z", devise: "EUR",
      lignes: [{ titre: "Clap Créateur", quantite: 1, ht: 39.17, tva: 7.83, ttc: 47 }], total_ht: 39.17, total_tva: 7.83, total_ttc: 47, paiement: "shopify_payments", email: "lea@exemple.fr" });
  });
  it("une boutique qui n'a pas compté de TVA : elle est tirée du prix affiché, à 20 %", async () => {
    const m = await import(SERVICE + "?t=" + Math.random());
    const f = m.factureDe(commande("#1043", { lineItems: { nodes: [{ title: "Clap Pilote", quantity: 1, discountedTotalSet: { shopMoney: { amount: "87.00" } }, taxLines: [] }] }, totalPriceSet: { shopMoney: { amount: "87" } } }));
    expect(f.lignes[0]).toEqual({ titre: "Clap Pilote", quantite: 1, ht: 72.5, tva: 14.5, ttc: 87 });
    expect([f.total_ht, f.total_tva, f.total_ttc]).toEqual([72.5, 14.5, 87]);
  });
  it("une remise sur toute la commande : une ligne « Remise », et le total est celui qui a été payé", async () => {
    const m = await import(SERVICE + "?t=" + Math.random());
    const f = m.factureDe(commande("#1044", { totalPriceSet: { shopMoney: { amount: "40.00" } } }));
    expect(f.lignes.map((l: any) => l.titre)).toEqual(["Clap Créateur", "Remise"]);
    expect(f.total_ttc).toBe(40);
    expect(Math.round((f.total_ht + f.total_tva) * 100) / 100).toBe(40);
  });
  it("jamais de facture pour une commande annulée, remboursée ou pas payée", async () => {
    const m = await import(SERVICE + "?t=" + Math.random());
    for (const plus of [{ cancelledAt: "2026-12-16" }, { displayFinancialStatus: "REFUNDED" }, { displayFinancialStatus: "PENDING" }, { displayFinancialStatus: "PARTIALLY_REFUNDED" }])
      expect(m.factureDe(commande("#1045", plus)), JSON.stringify(plus)).toBeNull();
    expect(m.factureDe(null)).toBeNull();
  });
  it("la société qui vend : celle que le propriétaire a donnée, mot pour mot", async () => {
    const m = await import(SERVICE + "?t=" + Math.random());
    expect(m.VENDEUR).toEqual({ nom: "CLAP SARL", adresse: ["ZA la Gare", "71460 Cormatin"], siren: "993 471 564", tva: "FR76 993471564", email: "contact@clapshorts.fr",
      mentions: "CLAP, SARL au capital de 1 000 € · RCS Bourg-en-Bresse 993 471 564 · TVA FR76 993471564" });
  });

  it("/factures : seulement pour un ordinateur de la licence ; une facture faite est gardée, même quand la boutique ne montre plus la commande", async () => {
    let boutique: any[] = [commande("#1042"), commande("#1050", { lineItems: { nodes: [{ title: "Passage à Clap Pilote", quantity: 1, discountedTotalSet: { shopMoney: { amount: "40" } }, taxLines: [] }] }, totalPriceSet: { shopMoney: { amount: "40" } } }),
      commande("#1051", { displayFinancialStatus: "REFUNDED" })];
    vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
      if (String(url).includes("access_token")) return new Response(JSON.stringify({ access_token: "jeton", expires_in: 86399 }));
      const q = JSON.parse(o.body).variables.q as string;
      return new Response(JSON.stringify({ data: { orders: { nodes: boutique.filter((c) => "name:" + c.name === q) } } }));
    }));
    const m = await import(SERVICE + "?t=" + Math.random());
    const mem = new Map<string, string>();
    const env = { BOUTIQUE: "essai.myshopify.com", SHOPIFY_ID: "i", SHOPIFY_SECRET: "s", LICENCES: { get: async (k: string, t?: string) => mem.has(k) ? (t === "json" ? JSON.parse(mem.get(k)!) : mem.get(k)) : null, put: async (k: string, v: string) => { mem.set(k, v); } } };
    mem.set("lic:#1042", JSON.stringify({ base: "#1042", email: "lea@exemple.fr", ordinateurs: [{ id: "a".repeat(24) }], connues: { "#1042": {}, "#1050": {}, "#1051": {}, "#1060": {} } }));
    const post = async (c: any) => { const r = await m.default.fetch(new Request("https://lic.exemple/factures", { method: "POST", body: JSON.stringify(c) }), env); return { code: r.status, j: await r.json() as any }; };
    expect((await post({ licence: "#1042", ordinateur: "b".repeat(24) })).code).toBe(404);
    const r = await post({ licence: "#1042", ordinateur: "a".repeat(24) });
    expect(r.code).toBe(200);
    expect(r.j.factures.map((f: any) => [f.numero, f.total_ttc])).toEqual([["CLAP-1042", 47], ["CLAP-1050", 40]]);
    expect(r.j.autres).toEqual([{ commande: "#1051", raison: "remboursee" }, { commande: "#1060", raison: "ancienne" }]);
    expect(r.j.vendeur.nom).toBe("CLAP SARL");
    // la boutique ne montre plus ces commandes (plus de 60 jours) : les factures déjà faites restent
    boutique = [];
    const r2 = await post({ licence: "#1042", ordinateur: "a".repeat(24) });
    expect(r2.j.factures.map((f: any) => f.numero)).toEqual(["CLAP-1042", "CLAP-1050"]);
  });
});

describe("la page de la facture (app/facture.mjs)", () => {
  it("toutes les mentions, les montants à la française, et rien d'écrit par le client n'est pris pour du code", async () => {
    const F = await import(path.join(KIT, "app", "facture.mjs"));
    const m = await import(SERVICE + "?t=" + Math.random());
    const f = m.factureDe(commande("#1042"));
    const a = F.acheteurValide({ nom: "Studio <b>Martin</b>", adresse: "12 rue des Lilas", ville: "69003 Lyon", pays: "", tva: "fr12 345678901" }).acheteur;
    expect(a).toEqual({ nom: "Studio <b>Martin</b>", adresse: "12 rue des Lilas", ville: "69003 Lyon", pays: "France", tva: "FR12 345678901" });
    const p = F.pageFacture(m.VENDEUR, f, a);
    for (const x of ["FACTURE", "CLAP-1042", "15 décembre 2026", "#1042", "CLAP SARL", "ZA la Gare", "71460 Cormatin", "SIREN : 993 471 564", "N° de TVA : FR76 993471564",
      "Studio &lt;b&gt;Martin&lt;/b&gt;", "69003 Lyon", "N° de TVA : FR12 345678901", "Clap Créateur", "39,17 €", "TVA 20 %", "7,83 €", "47,00 €", "Payée le 15 décembre 2026 par carte bancaire",
      "Facture acquittée.", "RCS Bourg-en-Bresse 993 471 564", "Imprimer ou enregistrer en PDF", "@media print"]) expect(p, x).toContain(x);
    expect(p).not.toContain("<b>Martin</b>");
    expect(p).not.toContain("shopify_payments");
  });
  it("le nom est obligatoire ; un numéro de TVA qui n'en est pas un est refusé, avec une phrase claire", async () => {
    const F = await import(path.join(KIT, "app", "facture.mjs"));
    expect(F.acheteurValide({ nom: "  " }).erreur).toBe("Écris ton nom, ou celui de ta société : il va sur la facture.");
    expect(F.acheteurValide({ nom: "Léa", tva: "n'importe quoi" }).erreur).toContain("ne ressemble pas à un numéro de TVA");
    expect(F.acheteurValide({ nom: "Léa", tva: "" }).ok).toBe(true);
  });
});

describe("les routes du serveur", () => {
  it("la liste, l'acheteur gardé sur l'ordinateur, et la page de la facture", async () => {
    const F = await import(path.join(KIT, "app", "facture.mjs"));
    const m = await import(SERVICE + "?t=" + Math.random());
    const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-factures-"));
    const json = (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
    const ecrireJson = (f: string, x: any) => fs.writeFileSync(f, JSON.stringify(x));
    const corps = entre(S, "\tasync 'POST /api/factures'(req, res) {", "\tasync 'POST /api/licence/liberer'");
    const rep: any[] = [];
    const LIC = { factures: async () => ({ ok: true, vendeur: m.VENDEUR, factures: [m.factureDe(commande("#1042"))], autres: [], panne: false, acheteur: { nom: "Léa Martin", email: "lea@exemple.fr" } }) };
    const R = new Function("LIC", "ecrireJson", "json", "path", "D", "envoyer", "corpsJson", "acheteurValide", "pageFacture", "TYPES", `return ({${corps}});`)(
      LIC, ecrireJson, json, path, D, (_r: any, code: number, t: string, type?: string) => rep.push({ code, t, type }), async (r: any) => r, F.acheteurValide, F.pageFacture, { ".html": "text/html; charset=utf-8" });
    await R["POST /api/factures"]({}, {});
    const l = JSON.parse(rep.at(-1).t);
    expect(l.factures).toEqual([{ numero: "CLAP-1042", commande: "#1042", date: "2026-12-15T09:30:00Z", total_ttc: 47, titre: "Clap Créateur" }]);
    expect(l.client).toBeNull();
    await R["POST /api/factures/client"]({ nom: "" }, {});
    expect(rep.at(-1).code).toBe(400);
    await R["POST /api/factures/client"]({ nom: "Studio Martin", ville: "69003 Lyon" }, {});
    expect(json(path.join(D, "facture-client.json"), null)).toMatchObject({ nom: "Studio Martin", ville: "69003 Lyon", pays: "France" });
    await R["GET /facture"]({}, {}, new URL("http://x/facture?n=CLAP-1042"));
    expect(rep.at(-1).code).toBe(200);
    expect(rep.at(-1).type).toBe("text/html; charset=utf-8");
    expect(rep.at(-1).t).toContain("Studio Martin");
    await R["GET /facture"]({}, {}, new URL("http://x/facture?n=CLAP-9999"));
    expect(rep.at(-1).code).toBe(404);
  });
  it("sur le téléphone, ni la liste ni les factures (elles sont sur l'ordinateur, comme la licence)", () => {
    const A = fs.readFileSync(path.join(KIT, "app", "acces.mjs"), "utf8");
    for (const r of ["'POST /api/factures'", "'POST /api/factures/client'", "'GET /facture'"]) expect(A).toContain(r);
  });
});

describe("« Mes factures » dans la page (Coulisses › Aide)", () => {
  const avecLicence = (e: any) => { e.licence = { requise: true, etat: "ok", offre: "createur", commande: "#1042", email: "lea@exemple.fr", nom: "Léa Martin" }; };
  const LISTE = { factures: [{ numero: "CLAP-1042", commande: "#1042", date: "2026-12-15T09:30:00Z", total_ttc: 47, titre: "Clap Créateur" }], autres: [{ commande: "#1051", raison: "remboursee" }], panne: false, client: null, acheteur: { nom: "Léa Martin", email: "lea@exemple.fr" } };
  it("absent sans licence (la copie du vendeur) ; avec une licence, un bouton qui demande la liste", async () => {
    expect(propre((await ouvrir(base())).html("coulisses/aide"))).not.toContain("Mes factures");
    const o = await ouvrir(base(avecLicence));
    const h = o.html("coulisses/aide");
    expect(propre(h)).toContain("Mes factures");
    expect(bouton(h, "facturesVoir")).not.toBe("");
  });
  it("la liste, le nom à écrire d'abord, puis le lien de chaque facture", async () => {
    const o = await ouvrir(base(avecLicence), { reponses: { "/api/factures": LISTE, "/api/factures/client": (c: any) => ({ client: { ...c } }) } });
    await o.A.facturesVoir();
    expect(o.appels.at(-1)![0]).toBe("/api/factures");
    let t = propre(o.html("coulisses/aide"));
    expect(t).toContain("Clap Créateur · 15 décembre 2026 · 47,00 €");
    expect(t).toContain("écris d’abord le nom, au-dessus");
    expect(t).toContain("#1051 : commande remboursée ou annulée : pas de facture");
    expect(o.html("coulisses/aide")).not.toContain("/facture?n=");
    o.G.fc_nom = "Studio Martin"; o.G.fc_ville = "69003 Lyon";
    await o.A.facturesClient();
    expect(o.appels.at(-1)).toEqual(["/api/factures/client", { compte: "c", nom: "Studio Martin", adresse: "", ville: "69003 Lyon", pays: "France", tva: "" }]);
    expect(o.toasts).toContain("C’est noté : tes factures sont à ce nom.");
    const h = o.html("coulisses/aide");
    expect(h).toContain('href="/facture?n=CLAP-1042" target="_blank"');
    expect(propre(h)).toContain("Facturé à : Studio Martin · 69003 Lyon");
  });
  it("sans nom écrit, le nom de la commande est proposé ; un refus de Clap s'affiche et rien n'est changé", async () => {
    const o = await ouvrir(base(avecLicence), { reponses: { "/api/factures": LISTE, "/api/factures/client": { erreur: "Écris ton nom, ou celui de ta société : il va sur la facture." } } });
    await o.A.facturesVoir();
    expect(o.html("coulisses/aide")).toContain('value="Léa Martin"');
    await o.A.facturesClient();
    expect(o.toasts.at(-1)).toBe("[erreur] Écris ton nom, ou celui de ta société : il va sur la facture.");
    expect(o.G.factures.client).toBeNull();
  });
});
