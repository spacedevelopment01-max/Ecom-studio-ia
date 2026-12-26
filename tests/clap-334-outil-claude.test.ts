// Clap 3.34 : le programme qui relie Clap au compte Claude du client reste à jour (app/outil-claude.mjs). Avant, il s'installait le
// jour de l'achat et ne bougeait plus : les nouveaux modèles n'arrivaient jamais chez les clients déjà installés.
// Ici, la vraie fonction, de vrais dossiers, un faux « npm » et de faux « claude » : rien n'est téléchargé.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const KIT = path.resolve(__dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), PAGE = lire("app/page.html");
const tmps: string[] = [];
afterAll(() => tmps.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const O = () => import(path.join(KIT, "app/outil-claude.mjs")) as Promise<any>;
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a), j = t.indexOf(b, i); expect(i, a).toBeGreaterThan(-1); expect(j, b).toBeGreaterThan(i); return t.slice(i, j); };
const script = (f: string, t: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "#!/bin/sh\n" + t, { mode: 0o755 }); };

/** un faux Clap : `ancien` = la version posée dans systeme/claude ; `sien` = l'outil que le client s'est installé lui-même */
function faux({ ancien = "2.1.300" as string | null, sien = null as string | null, pose = "2.1.358" as string | null, muet = false, muetEnPlace = false, npmCode = 0 } = {}) {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), "clap-outil-")); tmps.push(r);
  const RACINE = path.join(r, "clap"), SYS = path.join(RACINE, "systeme"), bin = path.join(r, "bin"), chezLui = path.join(r, "chez-lui");
  fs.mkdirSync(SYS, { recursive: true });
  if (ancien) script(path.join(SYS, "claude/bin/claude"), `echo "${ancien} (Claude Code)"\n`);
  if (sien) script(path.join(chezLui, "claude"), `echo "${sien} (Claude Code)"\n`);
  // le faux npm : note ce qu'on lui demande, puis pose un faux « claude » dans le dossier donné après --prefix
  script(path.join(bin, "npm"), `echo "$@" >> "${r}/npm.txt"
while [ $# -gt 0 ]; do [ "$1" = "--prefix" ] && P="$2"; D="$1"; shift; done
[ ${npmCode} -ne 0 ] && { echo "npm error network" >&2; exit ${npmCode}; }
mkdir -p "$P/bin"
cat > "$P/bin/claude" <<'EOF'
#!/bin/sh
${muet ? "exit 1" : muetEnPlace ? `case "$0" in *claude-neuf*) echo "${pose} (Claude Code)";; *) exit 1;; esac` : `echo "${pose} (Claude Code)"`}
EOF
chmod +x "$P/bin/claude"
`);
  const env = { ...process.env, PATH: [path.join(SYS, "claude/bin"), bin, chezLui, "/usr/bin", "/bin"].join(":") };
  const journal: string[] = [], etat = { occupe: false, pose: false, t: Date.parse("2026-12-26T10:00:00Z"), place: 50e9 };
  const demandes = () => { try { return fs.readFileSync(path.join(r, "npm.txt"), "utf8").trim().split("\n"); } catch { return []; } };
  const version = () => { const f = path.join(SYS, "claude/bin/claude"); return fs.existsSync(f) ? fs.readFileSync(f, "utf8").match(/(\d+\.\d+\.\d+)/)?.[1] : null; };
  const tenir = async () => (await O()).tenirOutil({ RACINE, WIN: false, lancer: (c: string, a: string[]) => spawn(c, a, { cwd: RACINE, env }), tuer: (p: any) => p.kill(), journal: (...a: any[]) => journal.push(a.join(" ")),
    occupe: () => etat.occupe, pose: () => etat.pose, maintenant: () => etat.t, place: () => etat.place });
  return { r, RACINE, SYS, etat, journal, demandes, version, tenir, contenu: () => fs.readdirSync(SYS).sort() };
}

describe("Clap 3.34 : l'outil Claude des clients reste à jour", () => {
  it("compare les versions, et dans le doute ne télécharge rien", async () => {
    const { plusVieille, lireVersion, VOULU } = await O();
    expect(plusVieille("2.1.300 (Claude Code)", "2.1.358")).toBe(true);
    expect(plusVieille("2.1.99", "2.1.358")).toBe(true);
    expect(plusVieille("2.1.358", "2.1.358")).toBe(false);
    expect(plusVieille("2.2.0", "2.1.358")).toBe(false);
    expect(plusVieille("3.0.0", "2.9.9")).toBe(false);
    expect(plusVieille("illisible", "2.1.358")).toBe(false);
    // la version voulue sait se servir des modèles d'aujourd'hui
    expect(plusVieille(VOULU, "2.1.354")).toBe(false);
    expect(lireVersion("")).toBe(null);
  });
  it("une vieille version : la nouvelle se pose à côté, répond, puis prend sa place ; rien ne traîne", async () => {
    const f = faux(), o = await f.tenir(), { VOULU } = await O();
    expect(await o.verifier()).toBe("faite");
    expect(f.version()).toBe(VOULU);
    expect(f.contenu()).toEqual(["claude", "claude-essais.json"]);
    expect(f.demandes()).toHaveLength(1);
    expect(f.demandes()[0]).toContain("--prefix " + path.join(f.SYS, "claude-neuf") + " @anthropic-ai/claude-code@" + VOULU);
    expect(o.suivi.version).toBe(VOULU);
    expect(await o.verifier()).toBe("a_jour");
    expect(f.demandes()).toHaveLength(1);   // à jour : plus rien à télécharger
  });
  it("pendant un travail, l'outil ne bouge pas : la nouvelle version attend à côté, puis prend sa place sans se télécharger deux fois", async () => {
    const f = faux(), o = await f.tenir(); f.etat.occupe = true;
    expect(await o.verifier()).toBe("attend");
    expect(f.version()).toBe("2.1.300");
    expect(f.contenu()).toContain("claude-neuf");
    expect(await o.verifier()).toBe("attend");
    f.etat.occupe = false;
    // Clap fermé puis rouvert entre-temps : la version posée à côté sert quand même
    const o2 = await f.tenir(); o2.ranger();
    expect(await o2.verifier()).toBe("faite");
    expect(f.version()).toBe("2.1.358"); expect(f.demandes()).toHaveLength(1);
  });
  it("pas de réseau, ou une version qui ne répond pas : l'ancienne reste, un essai par jour, puis par semaine, puis plus rien", async () => {
    for (const panne of [{ npmCode: 1 }, { muet: true }]) {
      const f = faux(panne), o = await f.tenir(), J = 24 * 3600e3;
      expect(await o.verifier()).toBe("echec");
      expect(f.version()).toBe("2.1.300"); expect(f.contenu()).toEqual(["claude", "claude-essais.json"]);
      f.etat.t += 6 * 3600e3; expect(await o.verifier()).toBe("plus_tard");
      for (const [pas, attendu, n] of [[J, "echec", 2], [J, "echec", 3], [J, "plus_tard", 3], [6 * J, "echec", 4], [7 * J, "echec", 5], [7 * J, "echec", 6], [60 * J, "plus_tard", 6]] as [number, string, number][]) {
        f.etat.t += pas; expect(await o.verifier()).toBe(attendu); expect(f.demandes()).toHaveLength(n);
      }
      expect(f.version()).toBe("2.1.300");
    }
  });
  it("la nouvelle version ne répond plus une fois en place : l'ancienne revient tout de suite", async () => {
    const f = faux({ muetEnPlace: true }), o = await f.tenir();
    expect(await o.verifier()).toBe("echec");
    expect(f.version()).toBe("2.1.300"); expect(f.contenu()).toEqual(["claude", "claude-essais.json"]);
    expect(o.suivi.echange).toBe(false);
  });
  it("disque presque plein, installation des outils en route, copie du vendeur, outil absent : rien n'est touché", async () => {
    const a = faux(); a.etat.place = 0.8e9; expect(await (await a.tenir()).verifier()).toBe("place"); expect(a.demandes()).toEqual([]); expect(a.version()).toBe("2.1.300");
    const b = faux(); b.etat.pose = true; expect(await (await b.tenir()).verifier()).toBe("attend"); expect(b.demandes()).toEqual([]);
    const c = faux(); fs.rmSync(c.SYS, { recursive: true }); expect(await (await c.tenir()).verifier()).toBe("pas_ici"); expect(fs.existsSync(c.SYS)).toBe(false);
    const d = faux({ ancien: null }); expect(await (await d.tenir()).verifier()).toBe("absent"); expect(d.demandes()).toEqual([]);   // la réparation (reparerClaude) s'en charge
  });
  it("le client se sert de son propre outil, trop vieux : Clap pose le sien, sans toucher à celui du client", async () => {
    const f = faux({ ancien: null, sien: "2.1.200" }), o = await f.tenir(), chez = path.join(f.r, "chez-lui/claude"), avant = fs.readFileSync(chez, "utf8");
    expect(await o.verifier()).toBe("faite");
    expect(f.version()).toBe("2.1.358"); expect(fs.readFileSync(chez, "utf8")).toBe(avant);
  });
  it("l'ordinateur s'est éteint au milieu de l'échange : l'ancienne version reprend sa place au démarrage", async () => {
    const f = faux(); fs.renameSync(path.join(f.SYS, "claude"), path.join(f.SYS, "claude-avant"));
    const o = await f.tenir(); o.ranger();
    expect(f.version()).toBe("2.1.300"); expect(f.contenu()).toEqual(["claude"]);
  });
  it("Claude refuse la version d'aujourd'hui : la plus récente se pose tout de suite, même si celle du jour est à jour", async () => {
    const { TROP_VIEUX } = await O();
    const dit = "It looks like your version of Claude Code (2.1.358) needs an update.\nA newer version (2.1.400 or higher) is required to continue.\n\nTo update, please run:\n    claude update\n";
    expect(TROP_VIEUX.test(dit)).toBe(true);
    for (const non of ["Not logged in · Please run /login", "Claude usage limit reached", "API Error: Connection refused", "la vidéo a besoin d'une mise à jour", ""]) expect(TROP_VIEUX.test(non)).toBe(false);
    const f = faux({ ancien: "2.1.358", pose: "2.1.402" }), o = await f.tenir();
    expect(await o.verifier()).toBe("a_jour");
    expect(await o.verifier({ force: true })).toBe("faite");
    expect(f.demandes()[0]).toContain("@anthropic-ai/claude-code@latest"); expect(f.version()).toBe("2.1.402");
    // pas de version plus récente que la sienne : rien ne change
    const g = faux({ ancien: "2.1.402", pose: "2.1.402" }), p = await g.tenir();
    expect(await p.verifier({ force: true })).toBe("echec"); expect(g.version()).toBe("2.1.402"); expect(g.contenu()).toEqual(["claude", "claude-essais.json"]);
  });
  it("Windows : les chemins avec des espaces sont entre guillemets, et l'outil s'appelle claude.cmd", async () => {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), "clap outil ")); tmps.push(r);
    const SYS = path.join(r, "systeme"), appels: [string, string[]][] = [];
    const pose = (d: string, v: string) => { fs.mkdirSync(path.join(SYS, d), { recursive: true }); fs.writeFileSync(path.join(SYS, d, "claude.cmd"), v); };
    pose("claude", "2.1.300");
    const lancer = (c: string, a: string[]) => { appels.push([c, a]);
      if (c === "npm") pose("claude-neuf", "2.1.358");
      const f = c === "claude" ? path.join(SYS, "claude/claude.cmd") : c.replace(/"/g, "");
      return spawn("/bin/sh", ["-c", c === "npm" ? "exit 0" : `cat "${f}"`]); };
    const o = (await O()).tenirOutil({ RACINE: r, WIN: true, lancer, tuer: () => {}, journal: () => {}, occupe: () => false, place: () => 50e9 });
    expect(await o.verifier()).toBe("faite");
    const n = appels.find(([c]) => c === "npm")![1];
    expect(n[n.indexOf("--prefix") + 1]).toBe(`"${path.join(SYS, "claude-neuf")}"`);
    expect(appels.some(([c]) => c === `"${path.join(SYS, "claude-neuf", "claude.cmd")}"`)).toBe(true);
    expect(fs.readFileSync(path.join(SYS, "claude/claude.cmd"), "utf8")).toBe("2.1.358");
  });
});

describe("Clap 3.34 : Claude refuse de travailler avec un outil trop vieux", () => {
  const REFUS = 'echo "It looks like your version of Claude Code (2.1.358) needs an update."; echo "A newer version (2.1.400 or higher) is required to continue."; echo; echo "To update, please run:"; echo "    claude update"; exit 1';
  /** la vraie fonction claudeTache du serveur, avec un faux programme « claude » */
  async function tache(programme: string) {
    const chef: any = { postes: new Map(), connecte: true }, journal: string[] = [];
    const corps = entre(S, "function claudeTache(", "// 3.29 : une demande coupée en route");
    const f = new Function("chef", "faireConfiance", "lancer", "ENV_CLAUDE", "journal", "tuer", "attendSonTour", "suivre", "RECETTES", "consignesPour", "claudePresent", "MODELE_FORFAIT", "DEJA_COMMENCEE", "internetLa", "PANNE_PAUSE_MIN", "PANNE_MAX_H", "TROP_VIEUX", corps + "\nreturn claudeTache;")(
      chef, () => {}, () => spawn("/bin/sh", ["-c", "cat > /dev/null; " + programme]), {}, (...a: any[]) => journal.push(a.join(" ")), (p: any) => p.kill(), () => false,
      (m: any, ctx: any) => { if (m.type === "result") { ctx.resultat = m.result; ctx.erreur = !!m.is_error; ctx.conso = { tours: m.num_turns }; } }, { consignesClaude: () => "" }, () => null, () => true, "opus", "", async () => true, 5, 2, (await O()).TROP_VIEUX);
    return { ctx: await f("La demande", "d1", null, "message"), chef, journal };
  }
  it("la demande attend (elle ne tombe pas en erreur, le compte n'est pas dit déconnecté) et l'outil est à renouveler", async () => {
    for (const sortie of [REFUS, `(${REFUS}) >&2; exit 1`]) {
      const { ctx, chef, journal } = await tache(sortie);
      expect(chef.outilVieux).toBe(true); expect(ctx.panne).toBe(true); expect(ctx.limite.getTime()).toBeGreaterThan(Date.now());
      expect(ctx.deconnecte).toBeFalsy(); expect(ctx.introuvable).toBeFalsy(); expect(chef.connecte).toBe(true); expect(chef.claudeAbsent).toBeFalsy();
      expect(journal.join()).toContain("je le mets à jour");
    }
  });
  it("une demande normale, même qui parle de versions, ne déclenche rien", async () => {
    const m = JSON.stringify({ type: "result", result: "A newer version (3.35 or higher) is required : c’est le texte du client", is_error: false, num_turns: 3 });
    const { ctx, chef } = await tache(`echo '${m}'`);
    expect(chef.outilVieux).toBeUndefined(); expect(ctx.limite).toBeUndefined(); expect(ctx.resultat).toContain("newer version");
  });
  it("le serveur renouvelle l'outil une fois à la fois, lève la pause et laisse repartir les demandes ; raté : il réessaie une minute après", async () => {
    const chef: any = { outilVieux: true, pauseJusqua: "2099-01-01T00:00:00Z", pausePanne: true }, demandes: any[] = [], fins: ((r: string) => void)[] = [];
    const f = new Function("chef", "outilClaude", "journal", entre(S, "function renouvelerOutil() {", "const ACTIONS = [[") + "\nreturn renouvelerOutil;")(
      chef, { verifier: (o: any) => { demandes.push(o); return new Promise((ok) => fins.push(ok)); } }, () => {});
    f(); f(); f();
    expect(demandes).toEqual([{ force: true }]);
    fins[0]("echec"); await new Promise((r) => setTimeout(r, 5));
    expect(chef.outilVieux).toBe(true); expect(chef.outilRevoirA).toBeGreaterThan(Date.now() + 50000); f(); expect(demandes).toHaveLength(1);
    chef.outilRevoirA = 0; f(); expect(demandes).toHaveLength(2);
    fins[1]("faite"); await new Promise((r) => setTimeout(r, 5));
    expect(chef.outilVieux).toBe(false); expect(chef.pauseJusqua).toBe(null); expect(chef.pausePanne).toBe(false);
  });
  it("la page dit ce qui se passe, sans mot compliqué", () => {
    const f = new Function("E", "heureReprise", entre(PAGE, "function raisonAttente() {", "\n}\n") + "\n}\nreturn raisonAttente();");
    expect(f({ chef: { actif: true, connecte: true, outil_maj: true, pause_jusqua: "2099-01-01T00:00:00Z", panne: true } }, () => "")).toBe("En attente : je mets à jour le programme qui me relie à ton compte Claude (quelques minutes), puis je m’y mets");
    expect(PAGE).toContain("Je mets à jour le programme qui me relie à ton compte Claude.</b>");
    expect(S).toContain("outil_maj: !!chef.outilVieux,");
  });
});
