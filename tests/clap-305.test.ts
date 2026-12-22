// Clap 3.05 (fabrique-videos/kit) : « On as plus la possibilité de faire aussi une voix sur chaque video avec une possibilité
// de décrire ce qu'on veux pour elevenlabs ou une voix gratuite » (propriétaire, 8 décembre 2026, réponse « Oui fait ça »).
// Sur chaque vidéo : toutes les voix de la chaîne (troupe, voix gratuites, voix ElevenLabs), avant la voix comme après le
// montage, ou une voix décrite et créée pour cette vidéo (gratuite, ou 3 voix ElevenLabs au prix affiché). Il écoute avant de
// choisir ; la voix choisie ne lit que cette vidéo ; une voix ElevenLabs se paie toujours sur « Je paie la voix ».
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), H = lire("app/page.html"), C = lire("CLAUDE.md");
const lireJ = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
const ecrireJ = (f: string, o: any) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); };

// voixPossibles, poserVoixVideo, la route /api/voix-video, voixGardeePourVideo et changerVoix, avec de faux outils
function monter(etat: any) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-305-"));
  const bloc = S.slice(S.indexOf("function voixPossibles("), S.indexOf("// « Choisir une voix de Clap » pour la troupe"));
  const routes: any = {}, res: any = {}, prix: string[] = [];
  const P = { clapSansVoix: (v: any) => !!v.sans_voix, clapMontee: (v: any) => !!v?.video?.fichier, clapPendante: (x: any) => ["en_attente", "en_cours"].includes(x.statut) };
  const o = new Function("routes", "corpsJson", "compteDe", "lire", "envoyer", "path", "dossier", "json", "fs", "ecrireJson", "modifier", "voixSurDisque",
    "prixVoixVideo", "P", "idSur", "chef", "voixPayee", "journal", "nouvelId", "reglagesDe", "catalogueVoix",
    bloc + "\nreturn {voixPossibles, poserVoixVideo, voixGardeePourVideo, changerVoix};")(
    routes, async (r: any) => r.corps, (x: string) => x, () => etat, (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    path, () => d, lireJ, fs, ecrireJ, (_c: string, f: any) => f(etat), (_c: string, id: string) => (etat.videos[id]?.disque ? "x" : null),
    (_c: string, id: string) => prix.push(id), P, (x: string) => /^[a-z0-9-]+$/.test(x), { postes: new Map() }, (_c: string, v: any) => !!v.voix, () => {}, () => "d1",
    () => ({ langue: etat.langue }), () => (etat.langue === "fr" ? [{ id: "q-pirate", nom: "Le pirate", genre: "homme", pour: "Aventures" }] : []));
  const voix = (id: string) => ecrireJ(path.join(d, "voix", id, "voix.json"), { moteur: "qwen" });
  const reglages = (id: string) => lireJ(path.join(d, "videos", id, "reglages.json"), null)?.voix;
  return { ...o, routes, res, prix, d, voix, reglages };
}
const etatDe = (): any => ({
  troupe: [{ id: "q-anna", nom: "Anna", role: "les quiz", extrait: "voix/q-anna/extrait.mp3" }],
  voix_chaine: { id: "q-anna", nom: "Anna", moteur: "qwen" },
  voix_proposees: [
    { id: "q-grand-mere", nom: "La grand-mère", moteur: "qwen", gratuite: true, pour_video: "v1" },
    { id: "q-pas-sur-disque", nom: "Fantôme", moteur: "qwen" },
    { id: "AbCdEf123456", nom: "Le chef", sur_mesure: true, pour_video: "v1" },
    { id: "../../mauvais", nom: "Mauvais" }],
  demandes: [] as any[],
  videos: { v1: { id: "v1", texte: ["t"], prix_voix: 0 }, v2: { id: "v2", texte: ["t"], voix: { fichier: "x" }, video: { fichier: "videos/v2/video.mp4" }, voix_video: "q-anna", accroches: [{ conseille: true }] } },
});

describe("3.05 : toutes les voix de la chaîne, pour chaque vidéo", () => {
  it("les voix possibles : la troupe, la voix de la chaîne, les voix gratuites rangées sur le disque et les voix ElevenLabs gardées", () => {
    const m = monter(etatDe()); m.voix("q-grand-mere");
    const L = m.voixPossibles("c", etatDe());
    expect(L.map((x: any) => [x.id, x.gratuite, x.pour_video])).toEqual([["q-anna", true, null], ["q-grand-mere", true, "v1"], ["AbCdEf123456", false, "v1"]]);
    expect(S).toContain("e.voix_possibles = voixPossibles(c, e);");
  });
  it("3.09 : en français, les 50 voix de Clap s'ajoutent, et une vidéo montée peut être refaite avec l'une d'elles", () => {
    const etat = { ...etatDe(), langue: "fr" }, m = monter(etat);
    const L = m.voixPossibles("c", etat);
    expect(L.at(-1)).toEqual({ id: "q-pirate", nom: "Le pirate", description: "", extrait: null, role: "Aventures", gratuite: true, pour_video: null, clap: true, genre: "homme" });
    expect(m.changerVoix("c", "v2", "q-pirate")).toEqual({ ok: true, nom: "Le pirate", gratuite: true });
    expect(m.reglages("v2")).toEqual({ id: "q-pirate", nom: "Le pirate", moteur: "qwen" });
    expect(etat.demandes.at(-1)).toMatchObject({ type: "payer_voix", video: "v2", prix: 0, source: "changer_voix" });
    expect(H).toContain("groupe('Les voix de Clap · femmes', C.filter((x) => x.genre === 'femme'))");
    expect(H).toContain("${modalRelie() ? 'Refaire sur mon ordinateur' : 'Refaire avec cette voix'}</button>");
  });
  it("avant la voix : une voix gratuite la lit à 0 € ; une voix ElevenLabs sans moteur, son prix recalculé sans rien payer ; son choix est noté", async () => {
    const etat = etatDe(), m = monter(etat); m.voix("q-grand-mere");
    await m.routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v1", voix: "q-grand-mere" } }, {});
    expect(m.res).toEqual({ code: 200, corps: { ok: true, nom: "La grand-mère", gratuite: true } });
    expect(m.reglages("v1")).toEqual({ id: "q-grand-mere", nom: "La grand-mère", moteur: "qwen" });
    expect([etat.videos.v1.voix_video, etat.videos.v1.voix_a_la_main, etat.videos.v1.prix_voix]).toEqual(["q-grand-mere", "q-grand-mere", 0]);
    await m.routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v1", voix: "AbCdEf123456" } }, {});
    expect(m.res.corps).toEqual({ ok: true, nom: "Le chef", gratuite: false });
    expect(m.reglages("v1")).toEqual({ id: "AbCdEf123456", nom: "Le chef" });
    expect(etat.videos.v1.prix_voix).toBeUndefined();
    expect(m.prix).toEqual(["v1"]);
    expect(etat.demandes).toEqual([]);   // rien ne part, rien n'est payé
    await m.routes["POST /api/voix-video"]({ corps: { compte: "c", video: "v1", voix: "q-pas-sur-disque" } }, {});
    expect([m.res.code, m.res.corps.erreur]).toEqual([400, "Cette voix n’est pas dans les voix de ta chaîne."]);
  });
  it("vidéo montée, voix ElevenLabs : l'ancienne voix et la vidéo sont rangées, rien ne part, la carte revient à « Je paie la voix »", () => {
    const etat = etatDe(), m = monter(etat), dv = path.join(m.d, "videos", "v2");
    ecrireJ(path.join(dv, "voix.mp3"), "x"); ecrireJ(path.join(dv, "video.mp4"), "x");
    const r = m.changerVoix("c", "v2", "AbCdEf123456");
    expect(r).toEqual({ ok: true, nom: "Le chef", gratuite: false });
    const v = etat.videos.v2;
    expect(fs.existsSync(path.join(dv, v.ancienne_voix, "voix.mp3"))).toBe(true);
    expect(fs.existsSync(path.join(dv, "voix.mp3"))).toBe(false);
    expect([v.voix, v.video, v.prix_voix, v.voix_video, v.voix_a_la_main]).toEqual([undefined, undefined, undefined, "AbCdEf123456", "AbCdEf123456"]);
    expect(m.reglages("v2")).toEqual({ id: "AbCdEf123456", nom: "Le chef" });
    expect(etat.demandes).toEqual([]);
    expect(m.prix).toEqual(["v2"]);
  });
  it("une voix ElevenLabs gardée pour une vidéo la lit : avant sa voix, choisie ; vidéo montée, elle repasse à « Je paie la voix »", () => {
    const etat = etatDe(), m = monter(etat);
    expect(m.voixGardeePourVideo("c", "v1", { id: "AbCdEf123456", nom: "Le chef" })).toContain("son prix s’affiche sur « Je paie la voix »");
    expect(etat.videos.v1.voix_video).toBe("AbCdEf123456");
    expect(m.voixGardeePourVideo("c", "v2", { id: "AbCdEf123456", nom: "Le chef" })).toContain("l’ancienne voix est gardée de côté");
    expect(etat.videos.v2.voix_video).toBe("AbCdEf123456");
    const G = S.slice(S.indexOf("\tgarder_voix(c, d) {"), S.indexOf("\tchoisir_voix(c, d) {"));
    expect(G).toContain("...(d.video ? {pour_video: String(d.video)} : {})");
    expect(G).toContain("?? voixGardeePourVideo(c, String(d.video), f)");
  });
  it("les voix créées pour une vidéo (gratuite ou ElevenLabs) sont marquées pour elle ; une voix choisie à la main n'est pas réalignée", () => {
    expect(S).toContain("const pourVideo = d.video && (d.type === 'voix_gratuites' || d.type === 'dessiner_voix'), avant = new Set();");
    expect(S).toContain("if (!avant.has(x.id) && !x.pour_video) x.pour_video = d.video;");
    expect(S).toContain("if (v.voix_a_la_main && v.voix_a_la_main === v.voix_video && possibles.has(v.voix_video)) continue;");
  });
});

describe("3.05 : la salle de montage", () => {
  it("avant la voix (gratuite ou payante) et sur une vidéo montée, le même bloc de voix, avec les voix à écouter", () => {
    const sv = H.slice(H.indexOf("function salleVoix("), H.indexOf("function blocControle("));
    expect(sv).toContain("g += accroches(v, true) + storyboard(v) + blocVoixVideo(v, false) + commentFaite(");
    expect(sv).toContain("s += accroches(v, true) + storyboard(v) + blocVoixVideo(v, false) + commentFaite(");   // 3.33 : les faits se déplient
    expect(sv).toContain("Je calcule son prix…");
    expect(sv).not.toContain("const T = E.troupe || [];");
    expect(H).toContain("\treturn blocVoixVideo(v, true);");
    expect(H).toContain("const voixPossibles = () => (E.voix_possibles || []).filter((x) => x.gratuite || E.cle?.enregistree);");
    expect(H).toContain("${x.gratuite ? '' : ' · payante'}${x.pour_video === v.id ? ' · créée pour cette vidéo' : ''}");
    expect(H).toContain("${ecouterVoix(choix.filter((x) => !x.clap))}");
    expect(H).toContain('data-a="ecouterChoisie" data-sel="nv_${h(v.id)}">▶ Écouter la voix choisie</button>');
  });
  it("« Ou décris la voix que tu veux » : une voix gratuite, ou 3 voix ElevenLabs avec le prix sur le bouton et un « Oui » qui vaut accord", () => {
    expect(H).toContain("<summary>Ou décris la voix que tu veux pour cette vidéo</summary>");
    expect(H).toContain(">Créer une voix gratuite · gratuit</button>");
    expect(H).toContain(">Créer 3 voix ElevenLabs · environ ${euros(prixVoixSurMesure())}</button>");
    expect(H).toContain("await demander('voix_gratuites', {idee: t, nombre: 1, video: id});");
    expect(H).toContain("demander('dessiner_voix', {description: t, prix, confirme: true, video: id});");
    expect(H).toContain("demander('garder_voix', {voix: b.dataset.v, nom: b.dataset.nom || 'Ma voix sur mesure', video: b.dataset.id})");
    expect(H).toContain("attente(['voix_gratuites', 'dessiner_voix', 'garder_voix'], v.id)");
    // les voix sur mesure d'une vidéo ne s'affichent pas dans les coulisses
    expect(H).toContain("const D = (E.voix_dessinees || []).filter((x) => !x.pour_video);");
    expect(H).toContain("dessiner_voix: 'Je crée 3 voix sur mesure'");
  });
  it("changer la voix d'une vidéo montée : gratuite, elle part aussitôt ; ElevenLabs, rien n'est payé maintenant", () => {
    const f = H.slice(H.indexOf("async function changerVoixVideo("), H.indexOf("/** 3.05 : les voix qu'une vidéo peut prendre"));
    expect(f).toContain("C’est gratuit.");
    expect(f).toContain("rien n’est payé maintenant");
    expect(f).toContain("oui: 'Oui, sans rien payer'");
  });
});

describe("3.05 : la consigne de Clap, la version", () => {
  it("Clap crée une seule voix pour la vidéo, sans toucher à la vidéo ni à la troupe", () => {
    expect(C).toContain("**Avec `video`** (depuis 3.05 : « Ou décris la voix que tu veux », dans la salle de montage d'une vidéo ; `nombre` = 1) : **une seule** voix");
    expect(C).toContain("ne touche ni à la vidéo, ni à la troupe, ni à la voix de la chaîne");
    expect(C).toContain("Mot de fin : « Tes 3 voix sont prêtes : écoute-les dans la salle de montage de la vidéo et prends celle qui te plaît. »");
    expect(C).toContain("**une vidéo dont il a choisi la voix la garde** (`voix_a_la_main`)");
  });
  it("la version et sa note", () => {
    expect(lire("VERSION").trim()).toMatch(/^3\.(0[5-9]|[1-9])/);
    expect(lire("vendeur/notes.txt")).toMatch(/^3\.05 — Sur chaque vidéo, choisis sa voix/m);
  });
});
