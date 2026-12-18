// Clap 3.32 (une cliente, 18 décembre 2026 : bandeau « Clap ne répond plus » sur son ordinateur) : dans la fenêtre de Clap, la
// page demande elle-même à la fenêtre de relancer Clap ; et un arrêt sans prévenir est écrit au journal, avec ce qui précédait.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const PAGE = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8");
const S = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const CS = fs.readFileSync(path.join(KIT, "lanceurs", "fenetre", "Clap.cs"), "utf8");
function entre(t: string, a: string, b: string) { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("repère introuvable"); return t.slice(i, j); }

/** la vraie fonction du bandeau, avec un faux document, une fausse fenêtre et des minuteries qu'on déclenche à la main */
function bandeau(E: any, avecFenetre: boolean) {
  const corps: any[] = [], messages: string[] = [], minuteries: { f: () => void; ms: number }[] = [];
  const document = {
    getElementById: (id: string) => corps.find((x) => x.id === id) || null,
    createElement: () => { const el: any = { style: {}, setAttribute() {}, remove() { corps.splice(corps.indexOf(el), 1); } }; return el; },
    body: { appendChild: (x: any) => corps.push(x) },
  };
  const window = avecFenetre ? { chrome: { webview: { postMessage: (m: string) => messages.push(m) } } } : {};
  const f = new Function("document", "window", "E", "setTimeout", entre(PAGE, "function horsLigne(oui) {", "/** 3.29 : un champ rangé") + "\nreturn horsLigne;")(
    document, window, E, (fn: () => void, ms: number) => minuteries.push({ f: fn, ms }));
  return { horsLigne: f, corps, messages, minuteries };
}

describe("Clap 3.32 : Clap se relance tout seul depuis sa fenêtre", () => {
  it("dans la fenêtre de Clap : le bandeau le dit, et au bout de 40 secondes la fenêtre est priée de relancer Clap", () => {
    const b = bandeau({ ici: "ordinateur" }, true);
    b.horsLigne(true);
    expect(b.corps[0].textContent).toBe("Clap ne répond plus : je le relance tout seul dans un instant. Tes demandes ne sont pas perdues.");
    expect(b.minuteries.map((m) => m.ms)).toEqual([40000]);
    b.minuteries[0].f();
    expect(b.messages).toEqual(["reessayer"]);
  });
  it("Clap a répondu entre-temps (le bandeau est parti) : rien n'est relancé", () => {
    const b = bandeau({ ici: "ordinateur" }, true);
    b.horsLigne(true); b.horsLigne(false);
    b.minuteries[0].f();
    expect(b.messages).toEqual([]);
  });
  it("pendant une mise à jour (qui redémarre Clap elle-même), on attend 10 minutes", () => {
    const b = bandeau({ ici: "ordinateur", maj: { travail: { statut: "en_cours" } } }, true);
    b.horsLigne(true);
    expect(b.minuteries.map((m) => m.ms)).toEqual([600000]);
  });
  it("sur le téléphone ou dans un navigateur, rien ne change : on dit quoi faire, sans rien relancer", () => {
    const t = bandeau({ ici: "telephone" }, true); t.horsLigne(true);
    expect(t.corps[0].textContent).toContain("même Wi-Fi"); expect(t.minuteries).toEqual([]);
    const n = bandeau({ ici: "ordinateur" }, false); n.horsLigne(true);
    expect(n.corps[0].textContent).toContain("rouvre-le avec son icône"); expect(n.minuteries).toEqual([]);
  });
  it("la fenêtre de Clap sait déjà relancer Clap quand la page le lui demande (rien à reconstruire chez le client)", () => {
    expect(CS).toContain('if (t == "reessayer") Ouvrir();');
    expect(CS).toContain("try { Programme.Demarrer(); }");
  });
});

describe("Clap 3.32 : un arrêt sans prévenir est écrit au journal", () => {
  function monter(marque: any) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-marche-"));
    const EN_MARCHE = path.join(d, "en-marche.json"), JOURNAL = path.join(d, "chef.log"), lignes: string[] = [];
    fs.writeFileSync(JOURNAL, "[1] contrôle : vidéo a\n[2] voix gratuite : morceau 3\n[3] montage de la vidéo b\n");
    if (marque) fs.writeFileSync(EN_MARCHE, JSON.stringify(marque));
    const f = new Function("fs", "EN_MARCHE", "JOURNAL", "journal", "process", entre(S, "function arretImprevu() {", "process.on('exit'") + "\nreturn arretImprevu;")(
      fs, EN_MARCHE, JOURNAL, (...m: any[]) => lignes.push(m.join(" ")), { pid: 4242 });
    return { arret: f(), lignes };
  }
  it("la marque d'un autre Clap est encore là : on l'écrit, avec les dernières lignes d'avant", () => {
    const r = monter({ pid: 1111, depuis: "2026-12-18T09:00:00.000Z" });
    expect(r.arret).toMatchObject({ pid: 1111 });
    expect(r.lignes[0]).toContain("Clap s’était arrêté sans prévenir");
    expect(r.lignes[0]).toContain("2026-12-18T09:00:00.000Z");
    expect(r.lignes[0]).toContain("[3] montage de la vidéo b");
  });
  it("pas de marque (Clap s'était fermé normalement), ou c'est la nôtre : rien", () => {
    expect(monter(null).lignes).toEqual([]);
    expect(monter({ pid: 4242 }).lignes).toEqual([]);
  });
  it("la marque est posée quand Clap est prêt, et retirée seulement par celui qui l'a posée", () => {
    expect(S).toContain("pret = true;\n\tarretImprevu();\n\ttry { fs.writeFileSync(EN_MARCHE, JSON.stringify({pid: process.pid,");
    expect(S).toContain("process.on('exit', () => { try { if (JSON.parse(fs.readFileSync(EN_MARCHE, 'utf8')).pid === process.pid) fs.unlinkSync(EN_MARCHE); } catch {} });");
  });
});
