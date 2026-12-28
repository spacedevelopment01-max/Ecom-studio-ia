// Clap 3.33 (22 décembre 2026) : la grande reprise de Clap demandée par le propriétaire (« que tu me refasses tout Clap
// correctement dans le moindre détail »). Chaque défaut a été vu en jouant un vrai client sur un vrai Clap (paquet vendu,
// vrai serveur, vraie page), et il est rejoué ici de la même façon.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { avec, base, bouton, ecrite, iso, montee, ouvrir, pilote, propre, salle, PAGE, TEXTE, H } from "./clap-page";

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

  it("au départ : la phrase d'abord, 12 styles montrés (les 37 d'un clic), une seule famille de sujets ouverte, rien d'autre à faire", async () => {
    const o = await ouvrir(neuve()), h = o.html("plateau");
    expect(titre(h)).toBe("Dis-moi ta chaîne");
    expect(etape(h)).toBe("Tu me dis ta chaîne");
    expect(h.indexOf('id="phrase"')).toBeLessThan(h.indexOf("Tes vidéos ressemblent à…"));
    expect(nombre(h, /data-a="basculerStyle"/g)).toBe(12);
    expect(propre(h)).toContain("Voir les 37 styles");
    expect(nombre(h, /data-a="basculerFamille"[^>]*aria-expanded="true"/g)).toBe(1);
    expect(nombre(h, /data-a="basculerFamille"/g)).toBe(7);
    for (const mot of ["Avant de commencer", "Il manque quelque chose", "Il te faut une voix", "Ta demande"]) expect(propre(h)).not.toContain(mot);
    expect(h).not.toContain('id="cle_el"');   // la clé payante n'est jamais demandée quand la voix gratuite est prête
    o.G.tous_styles = true;
    expect(nombre(o.html("plateau"), /data-a="basculerStyle"/g)).toBe(37);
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

  it("une autre présentation demandée, puis ratée ou arrêtée : l'écran le dit au-dessus de la dernière chaîne, avec « Reprendre »", async () => {
    const o = await ouvrir(neuve((e) => { e.bande_annonce = BA(); e.demandes = [demande({ statut: "erreur", reponse: "Je n’ai pas trouvé de sujet prouvé." })]; })), h = propre(o.html("plateau"));
    expect(titre(o.html("plateau"))).toBe("Voici ta chaîne"); expect(h).toMatch(/Je n’ai pas trouvé de sujet prouvé\..*La chaîne présentée ici est la dernière que j’ai pu finir.*Son nom/);
    const a = await ouvrir(neuve((e) => { e.bande_annonce = BA(); e.demandes = [demande({ statut: "arretee" })]; })); expect(a.html("plateau")).toMatch(/Arrêté par toi[\s\S]*data-a="reprendreTravail" data-id="d1"/);
    // rien quand tout va bien, ni pour une petite retouche ratée (elle se dit dans son bloc)
    for (const d of [{ statut: "faite", reponse: "Voilà ta chaîne." }, { statut: "erreur", partie: "noms", reponse: "Pas de nom." }]) { const x = await ouvrir(neuve((e) => { e.bande_annonce = BA(); e.demandes = [demande(d)]; })); expect(x.texte("plateau")).not.toContain("la dernière que j’ai pu finir"); }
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
    expect(carte(h, "Le robot raté")).toContain('src="/images/styles/intrus.jpg?2"');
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
  const plis = (h: string) => Object.fromEntries([...h.matchAll(/<details class="pli" data-perso-partie="(\w+)"( open data-ouvre="[^"]+")?>([\s\S]*?)(?=<details class="pli"|<div class="decision colle"|<p class="supprimer-video"|$)/g)].map((m) => [m[1], { ouvert: !!m[2], dedans: m[3] }]));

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
    expect(propre(h)).toContain("C’est toi qui la publies : elle t’attend ici, et dans « À publier » sur ton téléphone"); expect(propre(h)).not.toMatch(/Elle part|Je te préviens/);
    const a = await ouvrir(avec([montee("v1", { controle: { valide: true, statut: "ok" } })], [], (e) => { e.offre = "pilote"; e.publication_auto = { actif: true, service: "postforme", comptes: [{ platform: "youtube" }] }; }));
    expect(propre(salle(a, "v1"))).toMatch(/Elle part toute seule sur ces réseaux.*Elle part dans les 20 minutes autour/);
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

describe("le Programme et les Bobines", () => {
  const demain = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const programme = (e: any) => { e.plan_debut = demain; e.horaires = { par_jour: 1, heures: ["18h00"], pourquoi: "Le soir." }; e.plan = [{ jour: 1, heure: "18h00", titre: "Le quiz des records", format: "Jeu", categorie: "mysteres", style: "quiz" }]; };

  it("une vidéo du programme montre l'image de son style, et chaque case sait son jour et son heure (la liste du téléphone)", async () => {
    const o = await ouvrir(base(programme)), h = o.html("programme");
    expect(h).toMatch(/class="[^"]*emission[^"]*"[\s\S]{0,900}(<img[^>]+quiz|url\([^)]*quiz)/);
    expect(h).toMatch(/class="creneau[^"]*"[^>]*data-heure="18 ?h/);
    expect((h.match(/--rang:/g) || []).length).toBeGreaterThan(7);
  });

  // vu dans un vrai navigateur, au doigt : le panneau de la vidéo choisie cachait la moitié de l'écran, donc les cases où la poser, et
  // un message de plus recouvrait ses boutons
  it("une vidéo choisie : un petit panneau dit quoi faire, une seule fois, avec ses boutons deux par deux au téléphone", async () => {
    const o = await ouvrir(base((e) => { programme(e); e.ici = "telephone"; })); o.G.choisie = { cle: "p:0", j: "1", h: "18h00" }; const h = o.html("programme"), p = h.slice(h.indexOf('class="selection poser"'));
    expect(p).toMatch(/^class="selection poser" role="status"><p><b>« Le quiz des records »<\/b> · [^.]+\. Touche sa nouvelle place \(la vidéo qui s’y trouve prend la sienne\), ou choisis :<\/p>/);
    for (const x of ["La tourner maintenant", "La remplacer par une autre", "La retirer du programme", "Annuler"]) expect(p).toContain(x);
    expect(PAGE).toMatch(/@media \(max-width: 900px\) \{ \.selection\.poser \{[\s\S]{0,260}\.selection\.poser \.rangee \{ display: grid; grid-template-columns: 1fr 1fr;/); expect(PAGE).not.toContain("Touche maintenant le créneau où la poser");
  });
  it("une semaine pleine n'a pas de case vide : la page dit où aller pour une vidéo en plus ; dès qu'une place est libre, elle se tait", async () => {
    const pleine = (n: number) => (e: any) => { programme(e); e.plan = Array.from({ length: n }, (_, k) => ({ jour: k + 1, heure: "18h00", titre: `Sujet ${k + 1}`, format: "Jeu", categorie: "mysteres", style: "quiz" })); e.plan_debut = new Date(Date.now() - 864e5).toISOString().slice(0, 10); };
    const t = (await ouvrir(base(pleine(12)))).texte("programme"); expect(t).toMatch(/Toutes les places de cette semaine sont prises\. Pour une vidéo en plus sans toucher au programme : « Nouvelle prise », sur ton plateau\. Pour en faire plus chaque jour : « Par jour », en haut\./);
    expect((await ouvrir(base(pleine(4)))).texte("programme")).not.toContain("Toutes les places"); expect((await ouvrir(base((e) => { programme(e); e.plan = []; }))).texte("programme")).not.toContain("Toutes les places");
  });

  it("sur le téléphone, on touche ; sur l'ordinateur, on glisse", async () => {
    const ordi = await ouvrir(base(programme)), tel = await ouvrir(base((e) => { programme(e); e.ici = "telephone"; }));
    expect(ordi.texte("programme")).toMatch(/gliss/i);
    expect(tel.texte("programme")).toMatch(/touche/i);
  });

  it("les vidéos d'abord, la vidéo longue en dessous ; au-dessus pendant qu'on choisit", async () => {
    const V = [montee("v1", { controle: { valide: true, statut: "ok" } }), montee("v2", { controle: { valide: true, statut: "ok" } })];
    const o = await ouvrir(avec(V)), h = o.html("bobines");
    expect(h.indexOf('class="bobine')).toBeGreaterThan(0);
    expect(h.indexOf("Une vidéo longue pour YouTube")).toBeGreaterThan(h.lastIndexOf('class="bobine'));
    o.G.assembler = true;
    const p = o.html("bobines");
    expect(p.indexOf("Une vidéo longue pour YouTube")).toBeLessThan(p.indexOf('class="bobine'));
  });
});

describe("les Coulisses : deux colonnes, des mots simples, rien de caché dans un dossier", () => {
  it("tes sujets choisis en haut et les familles repliées ; sans sujet, la première est ouverte", async () => {
    const o = await ouvrir(base()), h = o.html("coulisses/chaine");
    expect(h).toContain('class="deux large"');
    expect(h).toContain('data-v="mysteres"');
    expect(h).not.toMatch(/aria-expanded="true" aria-controls="fam_coulisses/);
    const vide = await ouvrir(base((e) => { e.categories = []; }));
    expect(vide.html("coulisses/chaine")).toMatch(/aria-expanded="true" aria-controls="fam_coulisses/);
    expect(o.texte("coulisses/chaine")).toContain("tes présentations pour YouTube, TikTok et Instagram sont dans Coulisses › Diffusion");
  });

  it("les styles se choisissent sur des images, comme au premier écran", async () => {
    const o = await ouvrir(base()), h = o.html("coulisses/videos");
    expect((h.match(/data-a="basculerStyle"/g) || []).length).toBeGreaterThan(8);
    expect(h).toMatch(/data-a="basculerStyle" data-v="dessin"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-v="dessin"/);
    expect(o.texte("coulisses/videos")).toMatch(/Voir les \d+ styles/);
  });

  it("une musique : un seul bouton d'écoute par carte ; la sienne s'ajoute et se retire depuis la page", async () => {
    const o = await ouvrir(base((e) => { e.ambiances = [{ id: "peur", nom: "Peur", pour: "Histoires qui font peur" }]; e.musiques_perso = ["Ma chanson d’été.mp3"]; e.musique_preferee = "perso/Ma chanson d’été.mp3"; }), { reponses: { "/api/musique/retirer": { ok: true } } } as any);
    const h = o.html("coulisses/videos"), m = h.slice(h.indexOf("<h2>La musique"));
    expect(m).not.toContain("<audio");
    expect(m).toContain('data-src="/musiques-exemples/peur.mp3"');
    expect(m).toContain('data-src="/perso/Ma%20chanson%20d%E2%80%99%C3%A9t%C3%A9.mp3"');
    expect(m).toMatch(/aria-current="true"[\s\S]*Ma chanson d’été[\s\S]*★ Ma préférée/);
    expect(m).toMatch(/Ajouter une musique<input type="file"/);
    expect(propre(m)).not.toMatch(/dossier|donnees/);
    expect(propre(m)).not.toContain("se tait");
    const p = o.A.retirerMusique({ dataset: { v: "Ma chanson d’été.mp3" } } as any);
    o.lire("repondreConfirmation(true)"); await p;
    expect(o.appels.some((x: any) => x[0] === "/api/musique/retirer" && x[1].nom === "Ma chanson d’été.mp3")).toBe(true);
    expect(o.toasts).toContain("Musique retirée.");
  });

  it("un seul prix pour la même voix, partout ; « Être payé par TikTok » ne laisse pas choisir une durée trop courte", async () => {
    const o = await ouvrir(base((e) => { pilote(e); e.voix_gratuite = false; e.horaires = { par_jour: 1, heures: ["18h00"] }; e.duree_videos = "moyenne"; }));
    const prix = o.lire("prixVoixVideo()");
    expect(prix).toBeCloseTo(60 * 18 / 1000 * 0.3, 5);
    expect(o.lire("chiffresPilote(20).prixVideo")).toBe(prix);
    expect(o.lire("conseilPlafond()")).toBe(Math.ceil(30 * prix * 1.25));
    expect(o.texte("coulisses/videos")).toContain("Moyenne · 45 à 75 s · voix ≈ 0,32 €");
    const t = await ouvrir(base((e) => { e.objectif_chaine = "remuneration"; e.duree_videos = "courte"; }));
    const h = t.html("coulisses/videos");
    expect(h).toMatch(/data-v="courte" aria-pressed="false" disabled/);
    expect(h).toMatch(/data-v="moyenne" aria-pressed="true"/);
    expect(t.lire("dureeRetenue()[0]")).toBe("moyenne");
  });

  it("Diffusion : un réseau créé se replie, les autres montrent leurs étapes ; le nom à copier est au-dessus, et c'est dit", async () => {
    const o = await ouvrir(base((e) => { e.chaine.existe = false; e.reseaux_crees = { youtube: true }; })), h = o.html("coulisses/diffusion");
    expect(h).toMatch(/data-perso-partie="reseau_youtube"/);
    expect(h).not.toMatch(/data-perso-partie="reseau_tiktok"/);
    expect(propre(h)).toContain("✓ YouTube");
    expect(propre(h)).not.toContain("ci-dessous");
    expect(h.indexOf("Le nom de ta chaîne")).toBeLessThan(h.indexOf("Clique « Créer une chaîne »"));
  });

  it("les clés : la clé ElevenLabs est facultative quand la voix est gratuite, à coller sinon", async () => {
    const g = await ouvrir(base((e) => { e.cle = { enregistree: false }; e.cle_pixabay = { enregistree: false }; })), tg = g.texte("coulisses/argent");
    expect(tg).toMatch(/ElevenLabs · des voix payantes facultative/);
    expect(tg).toContain("Ta voix est gratuite : tu n’en as pas besoin.");
    expect(tg).toMatch(/Pixabay · de vraies photos et vidéos, gratuit à coller/);
    expect(g.html("coulisses/argent")).toContain('href="https://pixabay.com/api/docs/"');
    const p = await ouvrir(base((e) => { e.cle = { enregistree: false }; e.voix_gratuite = false; }));
    expect(p.texte("coulisses/argent")).toMatch(/ElevenLabs · des voix payantes à coller/);
  });

  it("Aide : la vraie phrase selon la voix et l'offre, et une installation dite avec des mots de tous les jours", async () => {
    const g = await ouvrir(base()), t = g.texte("coulisses/aide");
    expect(t).toContain("« Je fabrique la voix · gratuit », puis « Je publie ».");
    expect(t).not.toContain("Avec Pilote allumé");
    expect(t).toContain("✓ Le programme de Clap"); expect(t).toContain("✓ L’écoute des voix"); expect(t).toContain("✓ La voix gratuite");
    expect(t).not.toMatch(/✓ (Node|Python|FFmpeg)/);
    const p = await ouvrir(base((e) => { pilote(e); e.voix_gratuite = false; }));
    expect(p.texte("coulisses/aide")).toContain("« Je paie la voix » (avec son prix), puis « Je publie ». Avec Pilote allumé, je prends ces deux décisions à ta place, dans ton plafond.");
  });
});

describe("sa propre musique : ajoutée depuis la page, vérifiée, rangée sous un nom sûr, jamais perdue pour une vidéo", () => {
  const S = lire("app/serveur.mjs");
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-musique-"));
  const { estUnSon, rangerMusique } = new Function("fs", "path", "D", S.slice(S.indexOf("const estUnSon = "), S.indexOf("const TYPES = {")) + "return {estUnSon, rangerMusique};")(fs, path, D);
  const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(6000, 1)]);

  it("un vrai son passe, une photo ou une page renommée en .mp3 non", () => {
    expect(estUnSon(mp3)).toBe(true);
    expect(estUnSon(Buffer.concat([Buffer.from("RIFF0000WAVE"), Buffer.alloc(6000)]))).toBe(true);
    expect(estUnSon(Buffer.concat([Buffer.from([0, 0, 0, 32]), Buffer.from("ftypM4A "), Buffer.alloc(6000)]))).toBe(true);
    expect(estUnSon(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(6000)]).subarray(1))).toBe(false);
    expect(estUnSon(Buffer.from("<!doctype html>" + "x".repeat(6000)))).toBe(false);
    expect(estUnSon(Buffer.from("ID3"))).toBe(false);
  });

  it("le nom garde ses accents, perd ce que Windows refuse, et deux fichiers du même nom ne s'écrasent pas", () => {
    expect(rangerMusique(mp3, "C:\\Musiques\\Été : l’été *indien* ?.MP3", ".mp3")).toBe("Été l’été indien.mp3");
    expect(rangerMusique(mp3, "../../etat.mp3", ".mp3")).toBe("etat.mp3");
    expect(rangerMusique(mp3, "etat.mp3", ".mp3")).toBe("etat (2).mp3");
    expect(rangerMusique(mp3, "con.mp3", ".mp3")).toBe("Ma musique.mp3");
    expect(rangerMusique(mp3, "???.mp3", ".mp3")).toBe("Ma musique (2).mp3");
    expect(fs.readdirSync(path.join(D, "musiques")).sort()).toEqual(["Ma musique (2).mp3", "Ma musique.mp3", "etat (2).mp3", "etat.mp3", "Été l’été indien.mp3"].sort());
  });

  it("retirée, elle n'est plus proposée ni préférée, et une vidéo qui l'a déjà la garde ; perdue pour de bon, une autre la remplace", async () => {
    const etats: any = { a: { musique_preferee: "perso/etat.mp3" }, b: { musique_preferee: "composee:peur" } }, rep: any[] = [];
    const code = S.slice(S.indexOf("async 'POST /api/musique/retirer'(req, res) {"), S.indexOf("\t// « Créer mes réseaux » : le client coche chaque réseau créé"));
    const R = new Function("corpsJson", "path", "fs", "D", "envoyer", "liste", "lire", "modifier", `return {${code}};`)(async () => ({ nom: "etat.mp3" }), path, fs, D,
      (_: any, c: number, t: string) => rep.push([c, JSON.parse(t)]), () => ({ comptes: [{ id: "a" }, { id: "b" }] }), (c: string) => etats[c], (c: string, f: any) => f(etats[c]));
    await R["POST /api/musique/retirer"]({}, {});
    expect(rep[0][0]).toBe(200); expect(etats).toEqual({ a: {}, b: { musique_preferee: "composee:peur" } });
    expect(fs.existsSync(path.join(D, "musiques", "etat.mp3"))).toBe(false);
    const py = spawnSync("python3", ["-c", `import sys, pathlib; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import rendu
rendu.RACINE = pathlib.Path(${JSON.stringify(D)}); (rendu.RACINE / 'donnees').mkdir(exist_ok=True); (rendu.RACINE / 'musiques').rename(rendu.RACINE / 'donnees' / 'musiques')
f = rendu.musique_du_client; print(f('etat.mp3').parent.name, f('etat (2).mp3').parent.name, f('jamais.mp3'), f('../../etat (2).mp3').parent.name)`], { encoding: "utf8" });
    expect(py.stderr).toBe(""); expect(py.stdout.trim()).toBe("retirees musiques None musiques");
    fs.rmSync(D, { recursive: true, force: true });
  });
});

describe("les questions se posent dans la fenêtre de Clap, jamais dans la boîte grise du navigateur", () => {
  it("plus un seul confirm() dans la page", () => { expect(lire("app/page.html")).not.toMatch(/[^a-zA-Z.]confirm\(/); });

  it("« Non » : rien ne part ; « Oui » : la demande part", async () => {
    const CAS: [string, any, string, any][] = [
      ["effacerIdees", { n: "3" }, "/api/demande", { type: "effacer_idees" }],
      ["plutotALire", { id: "v1" }, "/api/demande", { type: "monter", video: "v1", sans_voix: true }],
      ["arreterControle", { id: "v1" }, "/api/controle", { action: "arreter" }],
      ["accepter", { id: "v1" }, "/api/controle", { action: "accepter" }],
      ["revenirHeures", { h: "18h00" }, "/api/horaires/revenir", {}],
      ["retirerVoixEleven", { id: "x", nomv: "Paul" }, "/api/voix-eleven/retirer", { voix: "x" }],
    ];
    for (const [action, dataset, route, corps] of CAS) {
      const o = await ouvrir(avec([montee("v1")]), { reponses: { "/api/demande": { statut: "en_attente" }, "/api/controle": {}, "/api/horaires/revenir": {}, "/api/voix-eleven/retirer": {} } } as any);
      const non = (o.A as any)[action]({ dataset }); await new Promise((f) => setTimeout(f, 0));
      expect(o.lire("G.dialogue"), action).toBe("confirmer");
      o.lire("repondreConfirmation(false)"); await non;
      expect(o.appels.filter((x: any) => x[0] === route), action).toHaveLength(0);
      const oui = (o.A as any)[action]({ dataset }); await new Promise((f) => setTimeout(f, 0));
      o.lire("repondreConfirmation(true)"); await oui;
      expect(o.appels.find((x: any) => x[0] === route)?.[1], action).toMatchObject(corps);
    }
  });
});

describe("rien ne se demande avant que la chaîne existe (Geoffroy, 16 décembre 2026 : ses photos de profil demandées avant sa chaîne)", () => {
  const neuve = (e: any) => { e.lancee = null; e.chaine = {}; e.troupe = []; };

  it("la page dit quoi faire d'abord : Diffusion et Programme renvoient à la création de la chaîne", async () => {
    const o = await ouvrir(base(neuve));
    for (const vue of ["coulisses/diffusion", "programme"]) {
      const h = o.html(vue);
      expect(propre(h), vue).toContain("D’abord, ta chaîne");
      expect(h, vue).toMatch(/data-a="allerVue" data-vue="plateau">Créer ma chaîne/);
      expect(h, vue).not.toMatch(/data-a="(imagesReseaux|prolonger)"/);
    }
    const v = o.html("coulisses/videos");
    expect(v).not.toMatch(/data-a="(creerTroupe|creerStyle|persoProposer)"/);
    expect(propre(v)).toContain("La voix"); expect(propre(v)).toContain("La musique");
    const lancee = await ouvrir(base((e) => { e.chaine.existe = false; }));
    expect(lancee.html("coulisses/diffusion")).toContain('data-a="imagesReseaux"');
    expect(lancee.html("programme")).toContain('data-a="prolonger"');
  });

  it("le serveur refuse aussi, avec la même phrase ; une chaîne lancée, ou d'avant avec ses vidéos, passe", async () => {
    const S = lire("app/serveur.mjs"), i = S.indexOf("\t\tif (['images_reseaux', 'prolonger_programme'"), code = S.slice(i, S.indexOf("\n\t\tif (d.type === 'voix_gratuites')", i));
    const f = (type: string, etat: any) => { const r: any[] = []; new Function("d", "lire", "c", "envoyer", "res", `(() => {${code}})()`)({ type }, () => etat, "c", (_: any, n: number, t: string) => r.push(n, JSON.parse(t).erreur), {}); return r; };
    expect(f("images_reseaux", {})).toEqual([409, "Crée d’abord ta chaîne sur le plateau (« Tourner ma chaîne ») : je m’occupe de ça juste après."]);
    expect(f("nouvelle_video", { ordre_videos: [] })[0]).toBe(409);
    for (const type of ["bande_annonce", "message", "extrait_voix", "tourner_chaine", "gout"]) expect(f(type, {})).toEqual([]);
    expect(f("images_reseaux", { lancee: "2026-12-22" })).toEqual([]);
    expect(f("images_reseaux", { ordre_videos: ["v1"] })).toEqual([]);
  });
});

describe("publier soi-même : jamais « elle part », le fichier porte le titre de la vidéo", () => {
  const decidee = (d: any = {}) => montee("v1", { titre: "Tu fais 4/4 ? Records : la dernière", controle: { valide: true, statut: "ok" }, diffusion: { mode: "telephone", quand: "creneau", prevue: iso(3 * H), creneau: iso(3 * H + 6e5), reseaux: ["youtube", "tiktok"], ...d } });
  it("la salle dit que c'est le client qui la publie, et prévient seulement si les alertes sont allumées", async () => {
    const o = await ouvrir(avec([decidee()])), t = propre(salle(o, "v1"));
    expect(t).toMatch(/C’est toi qui la publies : .*, sur YouTube et TikTok\. Enregistre-la, colle ses textes/);
    expect(t).not.toContain("elle part entre"); expect(t).not.toContain("Je te préviens");
    const p = await ouvrir(avec([decidee()], [], (e) => { e.alertes = { actif: true, quoi: {} }; }));
    expect(propre(salle(p, "v1"))).toContain("Je te préviens sur ton téléphone 10 minutes avant.");
    const m = await ouvrir(avec([decidee({ quand: "maintenant" })]));
    expect(propre(salle(m, "v1"))).toContain("C’est toi qui la publies : dès maintenant, sur YouTube et TikTok");
  });
  it("la même heure partout, celle de son programme : la salle, le plateau, le téléphone ; jamais la minute tirée au hasard, jamais « elle part »", async () => {
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(19, 30, 0, 0); const t47 = new Date(+d + 17 * 60e3);
    const v = decidee({ prevue: t47.toISOString(), creneau: d.toISOString() }), o = await ouvrir(avec([v])), T = [propre(salle(o, "v1")), o.texte("plateau"), o.texte("apublier")];
    for (const t of T) { expect(t).toContain("demain, 19 h 30"); expect(t).not.toMatch(/19 h 47|elle part entre|[Pp]art toute seule/); }
    expect(T[1]).toContain("À publier par toi demain, 19 h 30"); expect(T[1]).toMatch(/Prochaine diffusion demain, 19 h 30.*à publier par toi/);
    // Pilote et ses réseaux reliés : elle part vraiment, et c'est la plage qui est écrite, sur les trois écrans
    const p = await ouvrir(avec([decidee({ mode: "auto", prevue: t47.toISOString(), creneau: d.toISOString() })], [], (e) => { e.offre = "pilote"; }));
    for (const t of [propre(salle(p, "v1")), p.texte("plateau"), p.texte("apublier")]) { expect(t).toContain("demain, 19 h 30 (elle part entre 19 h 10 et 19 h 50)"); expect(t).not.toContain("19 h 47"); }
  });
  it("la fenêtre de Pilote sans réseaux reliés : « je te préviens » seulement si les alertes sont allumées", async () => {
    const f = async (alertes: any) => { const o = await ouvrir(base((e) => { e.offre = "pilote"; e.licence.offre = "pilote"; e.pilote = { actif: false }; e.pilote_pret = { pret: true, manque: [], points: [] }; e.alertes = alertes; })); return propre(o.lire("resumePilote(0, '7h00')")); };
    const t = await f({ actif: false }); expect(t).toContain("c’est toi qui publies : elles t’attendent ici, et dans « À publier » sur ton téléphone."); expect(t).not.toContain("je te préviens");
    expect(await f({ actif: true, quoi: {} })).toContain("c’est toi qui publies, je te préviens 10 minutes avant, avec la vidéo."); expect(await f({ actif: true, quoi: { publier: false } })).not.toContain("je te préviens");
  });
  it("son téléphone le prévient dix minutes avant l'heure écrite ; un départ automatique garde sa vraie minute", () => {
    const N = lire("app/notifier.mjs"), i = N.indexOf("	function heurePrevue(e, v) {"), f = new Function(N.slice(i, N.indexOf("\n	}\n", i) + 3) + "; return heurePrevue;")() as (e: any, v: any) => Date;
    const c = "2027-01-04T19:30:00", p = "2027-01-04T19:47:00", h = (x: Date) => x.getHours() + "h" + x.getMinutes();
    expect(h(f({}, { diffusion: { mode: "telephone", prevue: p, creneau: c } }))).toBe("19h30"); expect(h(f({}, { diffusion: { mode: "auto", prevue: p, creneau: c } }))).toBe("19h47");
    expect(h(f({}, { diffusion: { mode: "telephone", quand: "maintenant", prevue: p } }))).toBe("19h47"); expect(h(f({ plan_debut: "2027-01-04" }, { publier: { jour: 1, heure: "18h30" } }))).toBe("18h30");
  });
  it("le fichier enregistré porte le titre, sans un caractère que Windows refuse ; les cartes se rangent côte à côte sur un ordinateur", async () => {
    const o = await ouvrir(avec([decidee()])), h = o.html("apublier");
    expect(h).toContain('download="Tu fais 4 4 Records la dernière.mp4"');
    expect(h).toContain('download="Tu fais 4 4 Records la dernière (couverture).jpg"');
    expect(h).toContain('<div class="cartes-pub">');
    expect(h).not.toMatch(/download>/);
  });
  it("juste après une mise à jour, l'aide ne dit jamais en rouge que le moteur n'est pas prêt : il va être vérifié ; une vraie panne reste rouge", async () => {
    const m = { ok: false, travail: null, depuis: null, date: "2026-12-23T04:36:00", echec: false, manque: [], messages: [], details: [], erreur: "", reparation: { faite: ["bruitages"], ok: true } };
    const o = await ouvrir(base((e) => { e.moteur = m; })), h = o.html("coulisses/aide"); expect(h).toContain("je vérifie le moteur vidéo dans un instant"); expect(h).not.toContain("Le moteur vidéo n’est pas prêt");
    for (const x of [{ echec: true }, { erreur: "npm ERR!" }, { messages: ["Il manque de la place sur ton disque."] }]) { const p = await ouvrir(base((e) => { e.moteur = { ...m, ...x }; })); expect(p.html("coulisses/aide")).toContain("✗ Le moteur vidéo n’est pas prêt."); }
  });
  it("chaque fichier téléchargé porte un nom qu'on reconnaît : couverture, vidéo longue, photo de profil, bannière", async () => {
    const o = await ouvrir(base((e) => { e.chaine = { ...e.chaine, nom: "Mystères : la suite ?" }; e.compilations = [{ id: "c1", titre: "Les 8 énigmes / du mois", fichier: "compilations/c1/longue.mp4", couverture: "compilations/c1/c.png", videos: ["a", "b"] }]; e.reseaux_visuels = { profils: [{ image: "reseaux/p1.png" }, { image: "reseaux/p2.png" }], bannieres: [{ image: "reseaux/b1.jpg" }] }; }));
    const b = o.html("bobines"), d = o.html("coulisses/diffusion"); expect(b).toContain('download="Les 8 énigmes du mois.mp4"'); expect(b).toContain('download="Les 8 énigmes du mois (couverture).png"');
    for (const x of ["Mystères la suite (photo de profil 1).png", "Mystères la suite (photo de profil 2).png", "Mystères la suite (bannière).jpg"]) expect(d).toContain(`download="${x}"`);
    expect(PAGE.replace(/href="\/api\/agenda[^>]*/g, "")).not.toMatch(/ download(?!="\$)[ >]/);   // plus aucun lien sans nom (l'agenda porte le sien, donné par Clap)
  });
  it("le serveur répond pareil : à toi de la publier, et « je te préviens » seulement avec les alertes", () => {
    const S = lire("app/serveur.mjs"), i = S.indexOf("\t\t\tif (d.moment === 'maintenant') return `C’est à toi"), code = S.slice(i, S.indexOf("\n\t\t});", i));
    const f = (moment: string, alertes: any) => new Function("d", "ou", "quandTxt", "k0", "ALERTES", code)({ moment }, "YouTube", () => "demain à 18 h", 0, alertes);
    expect(f("maintenant", null)).toBe("C’est à toi de la publier, sur YouTube : enregistre-la, colle ses textes, puis dis-moi quand elle est en ligne.");
    expect(f("creneau", null)).toBe("C’est noté : tu la publies demain à 18 h, sur YouTube. Elle t’attend ici, et dans « À publier » sur ton téléphone.");
    expect(f("creneau", { etat: () => ({ actif: true, quoi: {} }) })).toContain("Je te préviens sur ton téléphone 10 minutes avant.");
  });
  it("une seule vidéo d'aide proposée à la fois", async () => {
    const o = await ouvrir(avec([ecrite("v1")]), { stock: { "clap-guide-ouvert": "1" } } as any);
    o.lire("G.guide_propose = 0; try { proposerGuide(); proposerGuide(); } catch (e) {}");
    expect(Object.keys(o.memoire).filter((k) => k.startsWith("clap-guide-propose-")).length).toBeLessThanOrEqual(1);
  });
});
