// Clap 2.96 (fabrique-videos/kit) : « Supprimer cette chaîne » dans Coulisses › Ta chaîne. Le nom retapé confirme ; la chaîne
// est mise de côté 30 jours (donnees/corbeille/), récupérable d'un clic, puis effacée. Il reste toujours une chaîne ; jamais
// pendant que Clap travaille dessus, ni tant qu'une vidéo est programmée sur ses réseaux.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import { pipeline } from "node:stream";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");

function monter(chaines: Record<string, any>) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-suppr-chaine-"));
  const lireJ = (f: string, d: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
  const ecrireJson = (f: string, o: any) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, JSON.stringify(o)); };
  const dossier = (c: string) => path.join(D, "comptes", c);
  for (const [id, e] of Object.entries(chaines)) { ecrireJson(path.join(dossier(id), "etat.json"), e); fs.mkdirSync(path.join(dossier(id), "videos", "v1"), {recursive: true}); }
  ecrireJson(path.join(D, "comptes.json"), {actif: Object.keys(chaines)[0], comptes: Object.keys(chaines).map((id) => ({id, nom: chaines[id].nom_liste || id}))});
  const liste = () => lireJ(path.join(D, "comptes.json"), {actif: null, comptes: []});
  const lire = (c: string) => lireJ(path.join(dossier(c), "etat.json"), {});
  const nomDe = (c: any, e: any) => e.chaine?.nom || c.nom;
  const chef = {postes: new Map()}, musiquesEnCours = new Map();
  const debut = s.indexOf("const CORBEILLE = "), fin = s.indexOf("function supprimerVoix(");
  const bloque = {oui: false}, fermes: string[] = [];   // « oui » : Windows refuse de déplacer un dossier dont un fichier est ouvert
  const faux = {...fs, renameSync: (a: string, b: string) => { if (bloque.oui) throw Object.assign(new Error("EPERM: operation not permitted, rename"), {code: "EPERM"}); return fs.renameSync(a, b); }};
  const f = new Function("fs", "path", "D", "liste", "lire", "nomDe", "chef", "musiquesEnCours", "journal", "ecrireJson", "json", "dossier", "fermerLectures",
    `${s.slice(debut, fin)}; return {supprimerChaine, reprendreChaine, chainesDeCote, CORBEILLE, essaisDeCote};`)(
    faux, path, D, liste, lire, nomDe, chef, musiquesEnCours, () => {}, ecrireJson, lireJ, dossier, (d: string) => fermes.push(d));
  return {...f, D, liste, dossier, chef, musiquesEnCours, bloque, fermes};
}

describe("supprimer une chaîne", () => {
  it("le nom retapé confirme (accents et majuscules indifférents) ; la chaîne est mise de côté, l'autre devient ouverte", () => {
    const m = monter({humour: {chaine: {nom: "Les Énigmes du Soir"}}, histoire: {chaine: {nom: "Histoires vraies"}}});
    expect(m.supprimerChaine("humour", "Les énigmes").erreur).toMatch(/retape le nom/);
    const r = m.supprimerChaine("humour", "  les enigmes du soir ");
    expect(r.ok).toBe(true); expect(r.actif).toBe("histoire"); expect(r.message).toMatch(/30 jours/);
    expect(m.liste().comptes.map((c: any) => c.id)).toEqual(["histoire"]);
    expect(fs.existsSync(m.dossier("humour"))).toBe(false);
    const C = m.chainesDeCote(); expect(C).toHaveLength(1); expect(C[0].nom).toBe("Les Énigmes du Soir");
    expect(fs.existsSync(path.join(m.CORBEILLE, C[0].id, "videos", "v1"))).toBe(true);   // rien n'est effacé tout de suite
  });
  it("jamais la seule chaîne, ni pendant que Clap travaille dessus, ni avec une vidéo programmée", () => {
    const seule = monter({a: {chaine: {nom: "A"}}});
    expect(seule.supprimerChaine("a", "A").erreur).toMatch(/seule chaîne/);
    const m = monter({a: {chaine: {nom: "A"}, demandes: [{statut: "en_cours"}]}, b: {chaine: {nom: "B"}, videos: {v: {titre: "Le phare", publication_auto: {statut: "programmee"}}}}, c: {chaine: {nom: "C"}}});
    expect(m.supprimerChaine("a", "A").erreur).toMatch(/travaille sur cette chaîne/);
    expect(m.supprimerChaine("b", "B").erreur).toMatch(/« Le phare » est programmée/);
    m.chef.postes.set("c/video/x", {travail: {compte: "c"}});
    expect(m.supprimerChaine("c", "C").erreur).toMatch(/travaille sur cette chaîne/);
    m.chef.postes.clear(); m.musiquesEnCours.set("c/x", {});
    expect(m.supprimerChaine("c", "C").erreur).toMatch(/travaille sur cette chaîne/);
    expect(m.liste().comptes).toHaveLength(3);
  });
  it("une chaîne mise de côté se reprend avec ses vidéos, même si une nouvelle chaîne a pris son nom", () => {
    const m = monter({a: {chaine: {nom: "A"}}, b: {chaine: {nom: "B"}}});
    m.supprimerChaine("a", "A"); const id = m.chainesDeCote()[0].id;
    fs.mkdirSync(m.dossier("a")); const l = m.liste(); l.comptes.push({id: "a", nom: "A bis"}); fs.writeFileSync(path.join(m.D, "comptes.json"), JSON.stringify(l));
    const r = m.reprendreChaine(id);
    expect(r.ok).toBe(true); expect(r.actif).toBe("a-2");
    expect(fs.existsSync(path.join(m.dossier("a-2"), "videos", "v1"))).toBe(true);
    expect(fs.existsSync(path.join(m.dossier("a-2"), "mise-de-cote.json"))).toBe(false);
    expect(m.liste().comptes.map((c: any) => c.id)).toEqual(["b", "a", "a-2"]);
    expect(m.chainesDeCote()).toHaveLength(0);
    expect(m.reprendreChaine("../comptes").erreur).toBeTruthy();
  });
  it("après 30 jours, la chaîne mise de côté est effacée pour de bon", () => {
    const m = monter({a: {chaine: {nom: "A"}}, b: {chaine: {nom: "B"}}});
    m.supprimerChaine("a", "A"); const id = m.chainesDeCote()[0].id, f = path.join(m.CORBEILLE, id, "mise-de-cote.json");
    const x = JSON.parse(fs.readFileSync(f, "utf8")); x.supprimee_le = new Date(Date.now() - 31 * 864e5).toISOString(); fs.writeFileSync(f, JSON.stringify(x));
    expect(m.chainesDeCote()).toHaveLength(0);
    expect(fs.existsSync(path.join(m.CORBEILLE, id))).toBe(false);
  });
  it("3.35 : un fichier ouvert ailleurs n'empêche plus de supprimer ; le dossier se range dès qu'il est libre", () => {
    const m = monter({a: {chaine: {nom: "A"}}, b: {chaine: {nom: "B"}}}); m.bloque.oui = true;
    const r = m.supprimerChaine("a", "A"); expect(r.erreur).toBeUndefined(); expect(r.ok).toBe(true); expect(r.actif).toBe("b");
    expect(m.fermes).toEqual([m.dossier("a")]);   // Clap referme d'abord ce qu'il lit lui-même
    expect(m.liste().comptes.map((c: any) => c.id)).toEqual(["b"]);
    const C = m.chainesDeCote(); expect(C.map((x: any) => x.nom)).toEqual(["A"]); expect(fs.existsSync(path.join(m.dossier("a"), "videos", "v1"))).toBe(true);
    m.bloque.oui = false; m.essaisDeCote.clear();
    const C2 = m.chainesDeCote(); expect(C2).toEqual(C); expect(fs.existsSync(m.dossier("a"))).toBe(false); expect(fs.existsSync(path.join(m.CORBEILLE, C[0].id, "videos", "v1"))).toBe(true);
    expect(m.reprendreChaine(C[0].id).ok).toBe(true); expect(fs.existsSync(path.join(m.dossier("a"), "videos", "v1"))).toBe(true);
  });
  it("3.35 : elle se reprend aussi pendant que son dossier attend encore à sa place, et s'efface après 30 jours", () => {
    const m = monter({a: {chaine: {nom: "A"}}, b: {chaine: {nom: "B"}}}); m.bloque.oui = true; m.supprimerChaine("a", "A");
    const r = m.reprendreChaine(m.chainesDeCote()[0].id); expect(r.ok).toBe(true); expect(r.actif).toBe("a");
    expect(fs.existsSync(path.join(m.dossier("a"), "mise-de-cote.json"))).toBe(false); expect(m.chainesDeCote()).toHaveLength(0);
    expect(m.liste().comptes.map((c: any) => c.id)).toEqual(["b", "a"]);
    m.supprimerChaine("a", "A"); const f = path.join(m.dossier("a"), "mise-de-cote.json"), x = JSON.parse(fs.readFileSync(f, "utf8"));
    x.supprimee_le = new Date(Date.now() - 31 * 864e5).toISOString(); fs.writeFileSync(f, JSON.stringify(x));
    expect(m.chainesDeCote()).toHaveLength(0); expect(fs.existsSync(m.dossier("a"))).toBe(false);
  });
  it("3.35 : une vidéo quittée en route ne reste plus ouverte (le vrai envoi de Clap, cinq lectures arrêtées)", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-lecture-")), v = path.join(d, "video.mp4"); fs.writeFileSync(v, Buffer.alloc(30_000_000, 7));
    const a = s.indexOf("const LECTURES = "), z = s.indexOf("\n}\n", s.indexOf("function servirFichier("));
    const {servirFichier, fermerLectures, LECTURES} = new Function("fs", "path", "pipeline", "TYPES", "envoyer", `${s.slice(a, z + 3)}; return {servirFichier, fermerLectures, LECTURES};`)(fs, path, pipeline, {".mp4": "video/mp4"}, () => {});
    const srv = http.createServer((q, r) => servirFichier(q, r, d, ["video.mp4"])).listen(0); await new Promise((k) => srv.once("listening", k)); const port = (srv.address() as any).port;
    const lire1 = (tete: string, garde = false) => new Promise<net.Socket>((k) => { const c = net.connect(port, "127.0.0.1", () => c.write(`GET / HTTP/1.1\r\nHost: x\r\n${tete}\r\n`)); c.on("error", () => {}); c.once("data", () => { if (garde) c.pause(); else c.destroy(); k(c); }); });
    const attend = async (n: number) => { for (let i = 0; i < 60 && LECTURES.size !== n; i++) await new Promise((k) => setTimeout(k, 50)); return LECTURES.size; };
    for (let i = 0; i < 5; i++) await lire1(i % 2 ? "Range: bytes=1000-\r\n" : ""); expect(await attend(0)).toBe(0);
    const reste = await lire1("", true); expect(await attend(1)).toBe(1); fermerLectures(d); expect(await attend(0)).toBe(0);   // la vidéo encore à l'écran : refermée avant la suppression
    reste.destroy(); srv.close(); fs.rmSync(d, {recursive: true, force: true});
  }, 20_000);
  it("la page a le bouton, le nom à retaper, la confirmation, l'arrêt des vidéos programmées et « La reprendre »", () => {
    expect(p).toContain('data-a="supprimerChaine"'); expect(p).toContain('data-g="sup_nom"');
    expect(p).toContain("poster('/api/publier/annuler', {video: v.id})");
    expect(p).toContain('data-a="reprendreChaine"');
    expect(s).toContain("e.chaines_de_cote = chainesDeCote();");
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toContain("**Supprimer une chaîne** : le client le fait lui-même");
  });
});
