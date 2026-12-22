// Clap 3.33 (22 décembre 2026) : la grande reprise de Clap demandée par le propriétaire (« que tu me refasses tout Clap
// correctement dans le moindre détail »). Chaque défaut a été vu en jouant un vrai client sur un vrai Clap (paquet vendu,
// vrai serveur, vraie page), et il est rejoué ici de la même façon.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { avec, base, bouton, ecrite, iso, montee, ouvrir, propre, salle, TEXTE } from "./clap-page";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const MOTEUR = path.join(KIT, "moteur");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("les dessins se vérifient chez un client qui n'a pas la nouveauté « Explications en 3D »", () => {
  // Geoffroy (15 et 16 décembre 2026) et la chaîne « Voya Cosmik » : photos de profil et vidéos refusées, « Property 'mesh'
  // does not exist… ». Les formats découpe, pixels et décryptage sont dans tous les paquets, mais la déclaration des balises
  // en 3D n'était livrée qu'avec la nouveauté payante : la vérification échouait chez tous les autres.
  it("les fichiers vendus à tous (sans moteur/src/modules) passent la vérification", () => {
    const tsc = path.join(MOTEUR, "node_modules", "typescript", "bin", "tsc");
    if (!fs.existsSync(tsc)) return;   // le moteur n'est pas installé sur cet ordinateur
    const essai = path.join(MOTEUR, "essai-client-" + process.pid + ".json");
    fs.writeFileSync(essai, JSON.stringify({ extends: "./tsconfig.json", include: ["src"], exclude: ["node_modules", "essai", "src/modules", "src/courante"] }));
    try {
      const r = spawnSync(process.execPath, [tsc, "--noEmit", "-p", essai], { cwd: MOTEUR, encoding: "utf8", timeout: 110_000 });
      expect(r.stdout.split("\n").filter((l) => l.includes("error TS")).slice(0, 5)).toEqual([]);
      expect(r.status).toBe(0);
    } finally { fs.rmSync(essai, { force: true }); }
  }, 120_000);

  it("la déclaration est rangée avec les formats, pas dans une nouveauté vendue à part", () => {
    const d = fs.readFileSync(path.join(MOTEUR, "src", "formats", "trois-d.d.ts"), "utf8");
    expect(d).toContain("interface IntrinsicElements extends ThreeElements");
    const paquet = lire("emballer.sh").match(/NOUVEAUTES = \[([^\]]*)\]/)![1];
    expect(paquet).not.toContain("formats");
  });
});

describe("le garde-fou de l'ouverture ne remplace jamais une page ouverte", () => {
  // vu en rejouant un nouveau client : il rouvre Clap pendant que sa chaîne se crée ; 20 secondes plus tard, toute la page
  // était remplacée par « Clap met trop de temps à s'ouvrir », et recharger n'y changeait rien
  const p = lire("app/page.html");
  const debut = p.indexOf('<main id="contenu">');
  const code = p.slice(p.indexOf("<script>", debut) + 8, p.indexOf("</script>", debut));
  const jouer = (contenu: string) => {
    let minuterie: () => void = () => {}, delai = 0, journal = 0;
    const c = { innerHTML: contenu, querySelector: (s: string) => (c.innerHTML.includes(s.replace(/^\[|\]$/g, "")) ? {} : null) };
    new Function("window", "document", "setTimeout", "fetch", "location", code)(
      { addEventListener() {} }, { getElementById: () => c }, (f: () => void, ms: number) => { minuterie = f; delai = ms; }, () => { journal++; return Promise.resolve(); }, { hash: "" });
    minuterie();
    return { c, delai, journal };
  };
  it("l'attente de la bande-annonce n'est jamais prise pour une page qui ne s'ouvre pas", () => {
    const attente = p.match(/<div class="annonce"><div class="prepare">[^`]*?bande-annonce de ta chaîne/)![0];
    const r = jouer(`<section class="env vue">${attente}</section>`);
    expect(r.delai).toBe(20000);
    expect(r.c.innerHTML).toContain("bande-annonce de ta chaîne");
    expect(r.journal).toBe(0);
  });
  it("une page vraiment restée sur « Clap s'ouvre… » le dit et propose de recharger", () => {
    const ouverture = p.slice(debut + '<main id="contenu">'.length, p.indexOf("</main>", debut));
    const r = jouer(ouverture);
    expect(r.c.innerHTML).toContain("Clap met trop de temps à s’ouvrir");
    expect(r.c.innerHTML).toContain("location.reload()");
    expect(r.journal).toBe(1);
  });
});

describe("la mise en route : un écran, une chose à faire", () => {
  const VOIX = ["Le copain blagueur", "La copine qui raconte", "Le timide drôle"].map((nom, i) => ({ id: "q-" + i, nom, description: "Une voix.", moteur: "qwen", gratuite: true, extrait: `voix/q-${i}/extrait.mp3`, conseille: i === 1 }));
  const NOMS = ["Inventions loupées", "Drôles d'inventions", "Inventé de travers"].map((nom, i) => ({ nom, raison: "Clair.", pseudo: "p" + i, conseille: i === 0 }));
  const PREMIERES = [1, 2, 3].map((n) => ({ id: "i" + n, titre: "Vidéo " + n, style: "quiz", categorie: "techno", accroche: "Accroche " + n, couverture: `idees/i${n}/couverture.png`, preuve: { sujet: "Sujet " + n, pourquoi: "Déjà vu " + n + " millions de fois.", angle: "a", liens: ["https://www.youtube.com/watch?v=x" + n] } }));
  const BA = (plus: any = {}) => ({ phrase: "Des inventions ratées, avec humour", theme: "Inventions", ton: "Drôle", noms: NOMS, voix: VOIX, premieres: PREMIERES, bios: { youtube: "Des histoires.", tiktok: "Des histoires.", instagram: "Des histoires." }, ...plus });
  const neuve = (modif?: (e: any) => void) => base((e) => { delete e.lancee; e.chaine = {}; e.categories = []; e.styles = []; modif?.(e); });
  const demande = (plus: any = {}) => ({ id: "d1", type: "bande_annonce", statut: "en_cours", quand: iso(-60e3), compte: "c", phrase: "Des inventions ratées, avec humour", ...plus });
  const titre = (h: string) => propre(h.match(/<h1>([\s\S]*?)<\/h1>/)![1]);
  const etape = (h: string) => propre(h.match(/aria-current="step"><b[^>]*>\d<\/b><span>([^<]*)/)?.[1] || "");
  const nombre = (h: string, r: RegExp) => (h.match(r) || []).length;

  it("au départ : la phrase d'abord, 12 styles montrés (les 36 d'un clic), une seule famille de sujets ouverte, rien d'autre à faire", async () => {
    const o = await ouvrir(neuve()), h = o.html("plateau");
    expect(titre(h)).toBe("Dis-moi ta chaîne");
    expect(etape(h)).toBe("Tu me dis ta chaîne");
    expect(h.indexOf('id="phrase"')).toBeLessThan(h.indexOf("Tes vidéos ressemblent à…"));
    expect(nombre(h, /data-a="basculerStyle"/g)).toBe(12);
    expect(propre(h)).toContain("Voir les 36 styles");
    expect(nombre(h, /data-a="basculerFamille"[^>]*aria-expanded="true"/g)).toBe(1);
    expect(nombre(h, /data-a="basculerFamille"/g)).toBe(7);
    for (const mot of ["Avant de commencer", "Il manque quelque chose", "Il te faut une voix", "Ta demande"]) expect(propre(h)).not.toContain(mot);
    expect(h).not.toContain('id="cle_el"');   // la clé payante n'est jamais demandée quand la voix gratuite est prête
    o.G.tous_styles = true;
    expect(nombre(o.html("plateau"), /data-a="basculerStyle"/g)).toBe(36);
  });

  it("un style déjà choisi reste montré, même s'il n'est pas parmi les premiers", async () => {
    const o = await ouvrir(neuve((e) => { e.styles = ["illusion"]; })), h = o.html("plateau");
    expect(nombre(h, /data-a="basculerStyle"/g)).toBe(13);
    expect(h).toMatch(/data-v="illusion" aria-pressed="true"/);
  });

  it("pendant qu'elle se prépare : sa demande en résumé dessous, plus de formulaire", async () => {
    const o = await ouvrir(neuve((e) => { e.demandes = [demande()]; e.categories = ["techno"]; })), h = o.html("plateau");
    expect(titre(h)).toBe("Je prépare ta chaîne");
    expect(etape(h)).toBe("Je te la présente");
    expect(h).not.toContain('id="phrase"');
    expect(h.indexOf('class="annonce"')).toBeLessThan(h.indexOf("Ta demande"));
    expect(propre(h)).toContain("« Des inventions ratées, avec humour »");
    expect(h).not.toContain('data-a="ouvrirThemes"');
  });

  it("présentée : en haut de la page, avec tous les noms, toutes les voix et les 3 vidéos, sans rien ouvrir", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); })), h = o.html("plateau");
    expect(titre(h)).toBe("Voici ta chaîne");
    expect(h).not.toContain('id="phrase"');
    expect(h.indexOf('class="annonce"')).toBeLessThan(h.indexOf("Ta demande"));
    for (const x of [...NOMS, ...VOIX]) expect(propre(h).replace(/&#39;/g, "'")).toContain(x.nom);
    expect(nombre(h, /data-a="choisirNom"/g)).toBe(3);
    expect(nombre(h, /data-a="choisirNom"[^>]*aria-pressed="true"/g)).toBe(1);
    expect(nombre(h, /data-a="choisirVoixBande"/g)).toBe(3);
    expect(h).toMatch(/data-a="choisirVoixBande" data-id="q-1"[^>]*aria-pressed="true"/);   // la voix conseillée
    for (const n of [1, 2, 3]) expect(propre(h)).toContain(`Déjà vu ${n} millions de fois.`);
    expect(nombre(h, /<summary>Pourquoi cette idée \?<\/summary>/g)).toBe(3);
    expect(propre(h)).toContain("Tourner ma chaîne · 3 vidéos");
    expect(propre(h)).toContain("Rien à payer : sa voix est gratuite.");
  });

  it("choisir un autre nom, une autre voix, ou garder une vidéo pour plus tard : l'écran et la demande suivent", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); }));
    o.A.choisirNom({ dataset: { i: "2" } }); o.A.choisirVoixBande({ dataset: { id: "q-2" } }); o.A.garderPremiere({ dataset: { i: "0" } });
    const h = o.html("plateau");
    expect(propre(h.match(/id="recap_nom">([^<]*)/)![1])).toBe("Inventé de travers");
    expect(propre(h)).toContain("Tourner ma chaîne · 2 vidéos");
    expect(nombre(h, /Gardée pour plus tard/g)).toBe(1);
    await o.A.tournerChaine();
    expect(o.appels.at(-1)![1]).toMatchObject({ type: "tourner_chaine", premieres: [1, 2], voix: "q-2", nom_choisi: 2 });
  });

  it("sans rien toucher, ce qui part est ce que l'écran montre : le nom et la voix conseillés", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); }));   // aucune voix_choisie écrite, la 2e est conseillée
    expect(o.html("plateau")).toMatch(/data-id="q-1"[^>]*aria-pressed="true"/);
    await o.A.tournerChaine();
    expect(o.appels.at(-1)![1]).toMatchObject({ voix: "q-1", nom_choisi: 0, premieres: [0, 1, 2] });
  });

  it("« J'ai déjà une chaîne » : le champ du nom s'ouvre, une seule fois sur la page, même avec la demande rouverte ; le bouton suit ce qu'il écrit", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA({ noms: [] }); }));
    expect(nombre(o.html("plateau"), /id="nom_existant"/g)).toBe(1);   // aucun nom proposé : le champ est déjà là
    expect(o.html("plateau")).toMatch(/id="btn_tourner"[^>]*disabled/);
    o.lire("majNom({value: 'Ma Chaîne'})");
    expect(o.lire("$('#btn_tourner').disabled")).toBe(false);
    expect(o.lire("$('#recap_nom').textContent")).toBe("Ma Chaîne");
    expect(o.lire("$('#ligne_sans_nom').innerHTML")).toBe("");
    o.lire("majNom({value: ''})");
    expect(o.lire("$('#btn_tourner').disabled")).toBe(true);
    expect(o.lire("$('#ligne_sans_nom').innerHTML")).toContain("Il me manque");
    const p = await ouvrir(neuve((e) => { e.bande_annonce = BA(); }));
    expect(p.html("plateau")).not.toContain('id="nom_existant"');
    p.A.ecrireNomChaine(); p.G.themes_ouverts = true;
    expect(nombre(p.html("plateau"), /id="nom_existant"/g)).toBe(1);
    expect(p.html("plateau")).toContain('id="phrase"');
  });

  it("une retouche en cours (d'autres noms) se voit dans son bloc, et ne remplace pas toute la présentation", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); e.demandes = [demande({ partie: "noms" })]; })), h = o.html("plateau");
    expect(titre(h)).toBe("Voici ta chaîne");
    expect(h.match(/data-partie="noms"[^>]*>([^<]*)/)![1]).toBe("Je cherche…");
    expect(h).toMatch(/data-partie="noms"[^>]*disabled/);
    expect(nombre(h, /data-a="annuler"|data-a="arreter/g)).toBeLessThanOrEqual(1);
  });

  it("« Tourner ma chaîne » envoyé : l'écran le dit, sans rien redemander", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); e.demandes = [demande({ type: "tourner_chaine" })]; }));
    expect(titre(o.html("plateau"))).toBe("C’est parti");
    expect(etape(o.html("plateau"))).toBe("On tourne");
  });
});

describe("l'installation se vérifie toute seule", () => {
  const neuve = (modif: (e: any) => void) => base((e) => { delete e.lancee; e.chaine = {}; modif(e); });
  it("tout va bien : rien n'est affiché ; pas encore vérifié : une ligne qui avance, jamais des « … » sans fin", async () => {
    const bien = await ouvrir(neuve(() => {}));
    expect(bien.texte("plateau")).not.toMatch(/installation|Les outils de Clap/);
    const verif = await ouvrir(neuve((e) => { delete e.kit; e.moteur = { ok: false, travail: "verification", depuis: iso(-20e3), prevu_s: 90 }; }));
    expect(verif.texte("plateau")).toContain("Je vérifie ton installation. Tu peux déjà choisir ta chaîne.");
    expect(verif.html("plateau")).not.toContain("… Les outils de Clap");
    const jamais = await ouvrir(neuve((e) => { delete e.kit; }));   // moteur prêt, kit pas encore écrit
    expect(jamais.texte("plateau")).not.toMatch(/installation|… Les outils/);
  });
  it("il manque quelque chose : le bouton qui répare, avec des mots simples", async () => {
    const o = await ouvrir(neuve((e) => { e.kit = { node: true, python: true, ffmpeg: false, moteur: false, transcription: true }; e.moteur = { ok: false, travail: null, manque: ["ffmpeg"], messages: [] }; }));
    const t = o.texte("plateau");
    expect(t).toContain("Il manque quelque chose à ton installation");
    expect(t).toContain("✗ Le montage du son et de l’image");
    expect(bouton(o.html("plateau"), "verifierKit")).not.toBe("");
    expect(t).not.toMatch(/FFmpeg|Python|Node/);
  });
  it("aucune voix : la gratuite d'abord ; la clé ElevenLabs repliée, dite facultative et payante", async () => {
    const o = await ouvrir(neuve((e) => { e.cle = { enregistree: false }; e.voix_gratuite = false; e.voix_libre = { etat: "absente", prete: false, en_cours: false, cosy: {}, modal: {}, secours: {} }; }));
    const h = o.html("plateau");
    expect(propre(h)).toContain("Il te faut une voix");
    expect(h.indexOf('data-a="installerVoixLibre"')).toBeGreaterThan(0);
    expect(h.indexOf('data-a="installerVoixLibre"')).toBeLessThan(h.indexOf('id="cle_el"'));
    expect(h).toMatch(/<details[^>]*><summary>J’ai déjà une clé ElevenLabs \(facultatif, payant à l’usage\)<\/summary>/);
  });
  it("le serveur dit l'installation à chaque lecture, d'après le dernier contrôle du moteur de cette version-ci", () => {
    const s = lire("app/serveur.mjs");
    const bloc = s.match(/\{ const rm = resultatMoteur\(\);[^\n]*\}/)![0];
    const kitDepuis = s.match(/function kitDepuis\([\s\S]*?\n\}/)![0];
    const jouer = (rm: any, version = "3.33", travail: any = null) => { const e: any = { cle: { enregistree: false }, voix_libre: { prete: true } };
      new Function("resultatMoteur", "versionClap", "moteur", "e", kitDepuis + "\n" + bloc)(() => rm, () => version, { travail }, e); return e.kit; };
    expect(jouer({ ok: true, version: "3.33", manque: [] })).toEqual({ node: true, python: true, ffmpeg: true, moteur: true, transcription: true, cle: false, voix_gratuite: true });
    expect(jouer({ ok: false, version: "3.33", manque: ["ffmpeg", "calcul"] })).toMatchObject({ ffmpeg: false, python: false, moteur: false, node: true });
    expect(jouer({ ok: true, version: "3.31", manque: [] })).toBeUndefined();   // contrôle d'une version d'avant : il se refait
    expect(jouer({ ok: true, version: "3.33", manque: [] }, "3.33", "verification")).toBeUndefined();
    expect(jouer(null)).toBeUndefined();
  });
});

describe("« Parler à Clap » : dans l'en-tête, il ne cache plus rien", () => {
  const p = lire("app/page.html");
  it("le bouton est dans l'en-tête, avec son nom complet pour qui ne voit que le dessin ; plus rien ne flotte", () => {
    const entete = p.slice(p.indexOf("<header"), p.indexOf("</header>"));
    expect(entete).toMatch(/id="bulle"[^>]*data-a="ouvrirChat"[^>]*aria-label="Dire quelque chose à Clap"/);
    expect(entete).toContain("<span>Parler à Clap</span>");
    expect(p).not.toMatch(/\.bulle \{ position: fixed/);
  });
  it("un clic ouvre la discussion, un autre la referme ; le bouton reste à sa place", async () => {
    const o = await ouvrir(base());
    o.A.ouvrirChat(); expect(o.lire("chatOuvert")).toBe(true); expect(o.lire("$('#bulle').hidden")).toBe(false); expect(o.lire("$('#chat').hidden")).toBe(false);
    o.A.ouvrirChat(); expect(o.lire("chatOuvert")).toBe(false); expect(o.lire("$('#bulle').hidden")).toBe(false); expect(o.lire("$('#chat').hidden")).toBe(true);
  });
});

describe("la ponctuation française ne commence jamais une ligne", () => {
  it("dans les textes affichés seulement, jamais dans un champ à remplir ni dans une balise", async () => {
    const o = await ouvrir(base());
    const r = o.lire("insecable('<b title=\"Oui ?\">« Tu fais 4 sur 4 ? »</b><textarea id=\"x\">Vrai ou faux ?</textarea><p>Prix : 0,03 €</p>')");
    expect(r).toBe('<b title="Oui ?">«\u00a0Tu fais 4 sur 4\u00a0?\u00a0»</b><textarea id="x">Vrai ou faux ?</textarea><p>Prix\u00a0: 0,03\u00a0€</p>');
  });
});

describe("le plateau : de vraies images, rien de coupé, une chose à faire à la fois", () => {
  const PREUVE = { sujet: "s", pourquoi: "Des Shorts à 12 millions de vues.", liens: ["https://www.youtube.com/watch?v=x"] };
  const IDEES = [{ id: "i1", titre: "La machine à moustache", style: "top", categorie: "mysteres", couverture: "idees/i1/couverture.png", preuve: PREUVE }, { id: "i2", titre: "Le robot raté", style: "intrus", categorie: "mysteres", preuve: PREUVE }];
  const carte = (h: string, titre: string) => h.split("<article").find((x) => x.includes(titre)) || "";

  it("une vidéo qui commence montre la couverture de son idée ; sans couverture, l'image de son style, jamais un mot coupé", async () => {
    const o = await ouvrir(avec([{ id: "v1", titre: "La machine à moustache", style: "top" }], [
      { type: "nouvelle_video", statut: "en_cours", idee: "i1", video: "v1" }, { type: "nouvelle_video", statut: "en_attente", idee: "i2" }], (e) => { e.idees = IDEES; }));
    const h = o.html("plateau");
    expect(carte(h, "La machine à moustache")).toContain("idees%2Fi1%2Fcouverture.png".replace(/%2F/g, h.includes("idees%2Fi1") ? "%2F" : "/"));
    expect(carte(h, "Le robot raté")).toContain('src="/images/styles/intrus.jpg"');
    expect(h).not.toContain('class="plaque');
  });

  it("une case vide prend moins de place, et les six cases gardent leur nom", async () => {
    const h = (await ouvrir(avec([ecrite("v1")]))).html("plateau");
    expect((h.match(/class="case case-vide"/g) || []).length).toBe(5);
    expect(h.match(/class="pellicule" style="grid-template-columns:([^;]*)/)![1].split(") ").length).toBe(6);
    for (const nom of ["Idée", "Écrite", "Voix", "Montée", "Contrôlée", "Publiée"]) expect(h).toContain(`<h2>${nom}</h2>`);
  });

  it("« 1 carte t'attend » se clique et ouvre la plus proche de la publication", async () => {
    const o = await ouvrir(avec([ecrite("a", { titre: "A", prix_voix: 0 }), montee("b", { titre: "B", controle: { valide: true, statut: "ok" } })]));
    expect(o.html("plateau")).toMatch(/<button[^>]*class="compteur toi" data-a="ouvrirToi"/);
    o.A.ouvrirToi();
    expect(o.lire("location.hash")).toBe("#montage/b");
  });

  it("« Tes premiers pas » : la voix d'abord, puis les réseaux, puis la publication ; partis dès la première vidéo publiée", async () => {
    const pas = (h: string) => propre(h.match(/<section class="pas"[\s\S]*?<\/section>/)?.[0] || "");
    const debut = await ouvrir(avec([], [{ type: "nouvelle_video", statut: "en_cours" }], (e) => { e.chaine.existe = false; }));
    expect(pas(debut.html("plateau"))).toContain("J’écris tes vidéos. Tu n’as rien à faire");
    const texte = await ouvrir(avec([ecrite("v1", { prix_voix: 0 })], [], (e) => { e.chaine.existe = false; }));
    const h = texte.html("plateau");
    expect(h).toMatch(/<li class="la">[\s\S]*?data-a="ouvrir" data-id="v1">Lire et lancer/);
    expect(pas(h)).toContain("Créer mes réseaux");
    texte.A.masquerPas();
    expect(pas(texte.html("plateau"))).toBe("");
    const publiee = await ouvrir(avec([montee("v1", { publiee: iso(-3600e3) })], [], (e) => { e.chaine.existe = false; }));
    expect(pas(publiee.html("plateau"))).toBe("");
    const seule = await ouvrir(avec([montee("v1")], [], (e) => { e.chaine.existe = true; }));
    expect(pas(seule.html("plateau"))).toContain("Elle est montée : je la vérifie avant de te la montrer.");
  });

  it("l'invitation à Pilote attend une première vidéo montée (le bandeau comme la fenêtre)", async () => {
    const inviter = (o: any, vue = "plateau") => { o.html(vue); o.lire("$('#guide').hidden = true; G.dialogue = null; dessinerDialogue = () => {}; inviterPilote()"); return o.G.dialogue; };
    const avant = await ouvrir(avec([ecrite("v1")]));
    expect(avant.texte("plateau")).not.toContain("Je peux faire tout ça seul");
    expect(inviter(avant)).toBe(null);
    const apres = await ouvrir(avec([montee("v1")]));
    expect(apres.texte("plateau")).toContain("Je peux faire tout ça seul. Avec Clap Pilote, ta chaîne tourne sans toi, et sa voix est gratuite.");
    expect(inviter(await ouvrir(avec([montee("v1")])), "programme")).toBe(null);   // jamais sur un autre écran
    expect(inviter(apres)).toBe("invitePilote");
  });

  it("la réserve : « Tout effacer » seulement quand il reste une idée, la preuve à déplier, la voix gratuite dite gratuite", async () => {
    const pris = await ouvrir(avec([], [{ type: "nouvelle_video", statut: "en_cours", idee: "i1" }], (e) => { e.idees = [IDEES[0]]; }));
    expect(pris.texte("plateau")).not.toContain("Tout effacer et recommencer");
    const libre = await ouvrir(avec([], [], (e) => { e.idees = IDEES; }));
    const h = libre.html("plateau");
    expect(h).toContain('data-a="effacerIdees" data-n="2"');
    expect(h).toMatch(/data-perso-partie="preuve-i1"><summary>Pourquoi cette idée \?<\/summary><small[^>]*>Déjà un succès/);
    expect(propre(h)).toContain("Voix de tes vidéos gratuite, rien à payer");
    expect(h.indexOf("Le robot raté")).toBeLessThan(h.indexOf("La machine à moustache"));   // la plus récente d'abord
    const payee = await ouvrir(avec([], [], (e) => { e.depense_mois = 1.2; }));
    expect(payee.texte("plateau")).toContain("Voix payées ce mois-ci 1,20 €");
  });
});

describe("la salle de montage : la décision toujours à l'écran, les retouches et les détails à déplier", () => {
  const lect = { debut_lecture: { note: 8.5, valide: true, versions: [] }, musique_lecture: { nom: "Mystère", fichier: "m.mp3", possible: true, v: 1 }, phrase_lecture: {}, texte: TEXTE, faits: [{ fait: "La porte existe.", sources: [] }] };
  const avecVoix = (e: any) => { e.voix_possibles = [{ id: "q-a", nom: "Le copain", gratuite: true, extrait: "a.mp3" }, { id: "q-b", nom: "La copine", gratuite: true, extrait: "b.mp3" }]; };
  const plis = (h: string) => Object.fromEntries([...h.matchAll(/<details class="pli" data-perso-partie="(\w+)"( open)?>([\s\S]*?)(?=<details class="pli"|<div class="decision colle"|<p class="supprimer-video"|$)/g)].map((m) => [m[1], { ouvert: !!m[2], dedans: m[3] }]));

  it("« Je publie » : la décision en dernier et collée en bas, les textes avant, les retouches et le déroulé pliés", async () => {
    const o = await ouvrir(avec([montee("v1", { ...lect, controle: { valide: true, statut: "ok", problemes: [{ gravite: "a_regarder", quoi: "Un peu long." }] } })], [], avecVoix));
    const h = salle(o, "v1"), P = plis(h);
    expect(h).toMatch(/<div class="decision colle">[\s\S]*data-a="publier" data-quand="creneau"[\s\S]*data-a="publier" data-quand="maintenant"/);
    expect(h.indexOf("Les textes de publication")).toBeLessThan(h.indexOf('data-perso-partie="retouches"'));
    expect(h.indexOf('data-perso-partie="comment"')).toBeLessThan(h.indexOf('class="decision colle"'));
    expect(P.retouches.ouvert).toBe(false);
    for (const x of ["<h2>Le début", "<h2>La première phrase", "<h2>La musique", 'data-a="changerVoix"', "Dire quelque chose à Clap"]) expect(P.retouches.dedans).toContain(x);
    for (const x of ["<h2>Le déroulé", "<h2>Les faits vérifiés"]) expect(P.comment.dedans).toContain(x);
    expect(h).toMatch(/<summary>Sa remarque sans gravité<\/summary><ul><li class="leger">Un peu long\./);
    expect(propre(h)).toContain("Elle part dans les 20 minutes autour");
  });

  it("une retouche en route, ou qui n'a pas marché, ouvre son bloc toute seule", async () => {
    for (const m of [{ travail: { depuis: iso(-1000) } }, { erreur: "La musique n’a pas pu se faire." }]) {
      const o = await ouvrir(avec([montee("v1", { ...lect, musique_lecture: { ...lect.musique_lecture, ...m }, controle: { valide: true, statut: "ok" } })], [], avecVoix));
      expect(plis(salle(o, "v1")).retouches.ouvert).toBe(true);
    }
  });

  it("les trois salles d'une vidéo montée offrent les mêmes retouches (à publier, à revoir, pas encore contrôlée)", async () => {
    for (const controle of [{ valide: true, statut: "ok" }, { statut: "bloquee", problemes: [{ gravite: "bloquant", quoi: "Un mot coupé." }] }, undefined]) {
      const o = await ouvrir(avec([montee("v1", { ...lect, controle })], [], avecVoix)), P = plis(salle(o, "v1"));
      for (const x of ["<h2>Le début", "<h2>La musique", 'data-a="changerVoix"']) expect(P.retouches.dedans).toContain(x);
    }
  });

  it("la voix : l'accroche et le texte d'abord, le choix de la voix, puis le bouton collé en bas ; la voix de la chaîne se dit avec des mots justes", async () => {
    const o = await ouvrir(avec([ecrite("v1", { ...lect, prix_voix: 0 })], [], avecVoix)), h = salle(o, "v1");
    const ordre = ["Choisir l’accroche", "<h2>Le déroulé", "<h2>La voix de cette vidéo", 'data-perso-partie="comment"', "Dire quelque chose à Clap", 'class="decision colle"', 'data-a="payer"'].map((x) => h.indexOf(x));
    expect(ordre.every((x, i) => x > 0 && (i === 0 || x > ordre[i - 1]))).toBe(true);
    const sans = await ouvrir(avec([montee("v1", { ...lect, controle: { valide: true, statut: "ok" } })], [], (e) => { avecVoix(e); e.voix_chaine = null; }));
    expect(propre(salle(sans, "v1"))).toContain("Cette vidéo est lue par la voix de ta chaîne.");
  });
});
