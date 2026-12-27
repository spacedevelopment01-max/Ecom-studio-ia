// Clap 3.21 (audit des deux premières secondes) : le juge du début devient aveugle (un spectateur sans le son, un autre avec les
// mots, un relecteur séparé), la note seule ne décide plus, le meilleur montage est gardé, et le vrai nom du sujet d'une
// explication arrive avant 2 s.
import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

describe("Clap 3.21 : le spectateur aveugle", () => {
  it("le spectateur ne reçoit ni le titre, ni l'accroche, ni le texte à l'écran voulu, ni la fin", () => {
    const out = PY(`import juge_debut as J
t = J.consigne_spectateur('/tmp/x/debut.jpg', '/tmp/x/r.json')
print('SANS LE SON' in t, 'inconnu' in t, 'viralité' in t, 'texte écrit à l’écran voulu' in t, 'monteur' in t)
t2 = J.consigne_spectateur('/tmp/x/debut.jpg', '/tmp/x/r.json', ['0,0 s : Et', '0,1 s : si'])
print('0,1 s : si' in t2, 'ne peux pas entendre le ton' in t2)`);
    expect(out.split("\n")).toEqual(["True True True False False", "True True"]);
  });
  it("le relecteur reçoit la promesse, les deux réponses et les mesures", () => {
    const out = PY(`import juge_debut as J
t = J.consigne_relecteur('i.jpg', 'r.json', {'premiere_phrase': 'PHRASE-X', 'fin': 'FIN-Y'}, {'vu': 'MUET-Z'}, {'vu': 'SON-W'}, ['0,0 s : Et'], {'mot_porteur': {'mot': 'titanic'}})
print(all(x in t for x in ('PHRASE-X', 'FIN-Y', 'MUET-Z', 'SON-W', 'titanic', 'UNE seule correction', 'contradiction')))`);
    expect(out).toBe("True");
  });
  it("la note seule ne valide plus : il faut rester, comprendre, attendre la bonne suite, sans contradiction", () => {
    const out = PY(`import juge_debut as J
base = {'note': 9, 'arret': 1, 'compris': 1, 'attente_coherente': 1, 'contradiction': ''}
print(J.valide(base), J.valide({**base, 'compris': 0}), J.valide({**base, 'attente_coherente': 0}), J.valide({**base, 'contradiction': 'le frigo est vide'}),
      J.valide({**base, 'note': 7}), J.valide({'note': 8}), J.valide({'note': 7}))`);
    // un jugement d'avant 3.21 (sans « compris ») garde sa règle : la note
    expect(out).toBe("True False False False False True False");
  });
  it("l'envie de rester se dit de 0 à 4, et la note suit l'envie au lieu de tomber à 0 sur un seul « je passe »", () => {
    const out = PY(`import juge_debut as J
print(J.envie({'envie_2s': 4, 'envie_5s': 4}), J.envie({'envie_2s': 2, 'envie_5s': 1}), J.envie({'envie_2s': 0, 'envie_5s': 4}),
      J.envie({'reste_2s': 1, 'reste': 1}), J.envie({'reste_2s': 1, 'reste': 0}))
c = [1, 1, 1, 1, 0.5]
print(J.compter(c, 1), J.compter(c, 0.75), J.compter(c, 0.375), J.compter(c, 0))
base = {'note': 9, 'compris': 1, 'attente_coherente': 1, 'contradiction': ''}
print(J.valide({**base, 'arret': 0.625}), J.valide({**base, 'arret': 0.5}))
t = J.consigne_spectateur('/tmp/x/debut.jpg', '/tmp/x/r.json')
print('envie_2s' in t, 'envie_5s' in t, "j'hésite" in t)`);
    // partir avant 2 s, c'est partir : la suite ne compte plus ; un ancien « reste » à 0 ou 1 compte comme 0 ou 4
    expect(out.split("\n")).toEqual(["1.0 0.375 0.0 1.0 0.0", "9.0 9.0 5.6 0.0", "True False", "True True True"]);
  });
  it("le juge est lancé dans un dossier vide hors de Clap, sans recherche ni commandes", () => {
    const j = lire("outils/juge_debut.py");
    expect(j).toContain("tempfile.mkdtemp(prefix='clap-aveugle-')");
    expect(j).toContain("'WebSearch,WebFetch,Bash'");
    const s = lire("app/serveur.mjs");
    expect(s).toContain("function dossierAveugle(x)");
    expect(s).toContain("startsWith('clap-aveugle-')");
    expect(s).toContain("claudeTache(consigne, 'debut-' + v, null, 'debut', ici)");
  });
  it("la planche prend 0 ; 0,5 ; 1 ; 1,5 ; 1,97 ; 3 ; 4 et 5 s", () => {
    expect(PY("import juge_debut as J; print(J.TEMPS)")).toBe("(0.0, 0.5, 1.0, 1.5, 1.97, 3.0, 4.0, 5.0)");
    const d = mkdtempSync(join(tmpdir(), "clap-aveugle-essai-"));
    const ff = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=size=360x640:rate=30", "-t", "6", "-pix_fmt", "yuv420p", join(d, "video.mp4")]);
    if (ff.status !== 0) return;
    const out = PY(`import juge_debut as J, pathlib; from PIL import Image
d = pathlib.Path(${JSON.stringify(d)}); f = J.planche(d / 'video.mp4', d, J.TEMPS); print(Image.open(f).size[0] > Image.open(f).size[1] * 0.9)`);
    expect(out).toBe("True");
  });
});

describe("Clap 3.21 : le meilleur montage est gardé", () => {
  it("un montage moins bon fait revenir le meilleur, vidéo, plans et réglages compris", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-versions-"));
    const out = PY(`import juge_debut as J, pathlib
d = pathlib.Path(${JSON.stringify(d)}); V = d / 'video.mp4'
def monter(contenu, note, compris):
    V.write_bytes(contenu); (d / 'plans.tsx').write_text(contenu.decode())
    j = {'empreinte': J.empreinte(V), 'note': note, 'arret': 1, 'compris': compris, 'attente_coherente': 1, 'contradiction': ''}
    return J.ranger_version(d, V, j), j
n1, j1 = monter(b'bon', 9, 1)
n2, j2 = monter(b'moins-bon', 6, 0.5)
m = J.meilleure_version(d, sauf=n2)
print(m['n'], J.rang(j2) < J.rang({**m['jugement'], 'note': m['note']}))
J.restaurer(d, V, m)
print(V.read_bytes().decode(), (d / 'plans.tsx').read_text(), J.jugement(d, V)[0]['note'])
for k in range(3): monter(b'autre%d' % k, 5, 0)
print(sorted(int(p.name) for p in (d / 'versions').iterdir() if p.is_dir()))`);
    const L = out.split("\n");
    expect(L[0]).toBe("1 True");
    expect(L[1]).toBe("bon bon 9");
    // le meilleur (1) et les deux derniers seulement
    expect(L[2]).toBe("[1, 4, 5]");
  });
});

describe("Clap 3.21 : le vrai nom du sujet avant 2 s", () => {
  it("le mot qui donne le sens : dit dans la voix, ou écrit dès 0 s dans le texte à l'écran", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-mot-"));
    writeFileSync(join(d, "minutage.json"), JSON.stringify({ duree: 5, mots: [
      { w: "Et", s: 0, e: 0.1 }, { w: "si", s: 0.1, e: 0.2 }, { w: "tu", s: 0.2, e: 0.3 }, { w: "tombais", s: 0.3, e: 0.6 },
      { w: "dans", s: 0.6, e: 0.8 }, { w: "la", s: 2.4, e: 2.5 }, { w: "mer", s: 2.5, e: 2.7 }, { w: "du", s: 2.7, e: 2.8 }, { w: "Titanic", s: 2.9, e: 3.3 }] }));
    const out = PY(`import debut_mesures as M, pathlib
d = pathlib.Path(${JSON.stringify(d)}); v = {'titre': "Et si tu tombais dans l'eau du Titanic ?"}
m = M.mot_porteur(d, v); print(m['mot'], m['dit_a'], m['ecrit_a'], m['compris_a'])
m = M.mot_porteur(d, v, "L'eau du Titanic : -2 °C"); print(m['ecrit_a'], m['compris_a'])
m = M.mot_porteur(d, {**v, 'mot_cle': 'mer glacée'}); print(m['mot'], m['source'], m['dit_a'])`);
    expect(out.split("\n")).toEqual(["titanic 2.9 None 2.9", "0.0 0.0", "mer mot_cle 2.5"]);
  });
  it("un titre fixe en haut de l'écran compte comme écrit dès 0 s", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-mot-"));
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, "minutage.json"), JSON.stringify({ duree: 5, mots: [{ w: "En", s: 0, e: 0.1 }, { w: "Noël", s: 2.4, e: 2.8 }] }));
    writeFileSync(join(d, "plans.tsx"), "<TitreSujetSat texte=\"Les décorations de Noël de chaque pays\" />");
    expect(PY(`import debut_mesures as M, pathlib
m = M.mot_porteur(pathlib.Path(${JSON.stringify(d)}), {'titre': 'Les décorations de Noël de chaque pays'}); print(m['mot'], m['compris_a'])`)).toBe("noel 0.0");
  });
  it("le contrôleur le demande aux explications de 3.21 seulement", () => {
    const v = lire("outils/verifier.py");
    expect(v).toContain("import debut_mesures as DM");
    expect(v).toContain("DATE_321 = '2026-12-12'");
    expect(v).toMatch(/style in EXPLICATIONS and not v\.get\('sans_voix'\)/);
    expect(v).toContain("JD.valide(jd)");
  });
});

describe("Clap 3.21 : un profil de début pour chaque style", () => {
  it("chaque style de la page et chaque nouveauté a son profil ; un style inconnu reçoit un repli, jamais rien", () => {
    const choix = lire("app/choix.js");
    const bloc = choix.slice(choix.indexOf("var CLAP_STYLES = ["), choix.indexOf("var CLAP_SANS_SUJET"));
    const styles = [...bloc.matchAll(/^\s*\['([a-z0-9_]+)'/gm)].map((m) => m[1]);
    expect(styles.length).toBeGreaterThanOrEqual(34);
    const out = PY(`import profils_debut as P
S = json.loads(${JSON.stringify(JSON.stringify(styles))}) + ['corps3d', '3d', 'boutique']
print([s for s in S if s not in P.PROFILS])
print(P.profil('style-inconnu').get('repli'), P.profil('style-inconnu', 'resoudre')['ouverture'])
print(all(set(p) >= {'debut', 'suite', 'travail', 'ouverture', 'immobile', 'premier_changement'} for p in P.PROFILS.values()))`);
    expect(out.split("\n")).toEqual(["[]", "True jeu", "True"]);
  });
  it("une illusion, un intrus ou un quiz peuvent rester immobiles au début ; une course part tout de suite", () => {
    expect(PY("import profils_debut as P; print(P.profil('illusion')['immobile'], P.profil('intrus')['immobile'], P.profil('quiz')['immobile'], P.profil('course')['premier_changement'])"))
      .toBe("True True True 0.5");
  });
});

describe("Clap 3.21 : comparer des débuts sans refaire la vidéo", () => {
  it("le rendu peut ne faire que les 5 premières secondes, avec d'autres plans pris dans le dossier de la vidéo", () => {
    const r = lire("outils/rendu.py");
    expect(r).toContain("f'--frames=0-{n - 1}'");
    // rejoué : des plans pris ailleurs que dans le dossier de la vidéo sont refusés avant d'attendre son tour ; les siens passent
    const D = mkdtempSync(join(tmpdir(), "clap-debut-")), V = join(D, "video"), code = "export const PLANS = [];\n";
    try {
      mkdirSync(join(V, "debuts/b"), { recursive: true }); for (const x of [join(V, "plans.tsx"), join(V, "debuts/b/plans.tsx"), join(D, "ailleurs.tsx")]) writeFileSync(x, code);
      const essai = (plans: string) => PY(`import sys, rendu, systeme
def tour(*a, **k): raise SystemExit('ATTEND SON TOUR')
systeme.tour_moteur = tour
sys.argv = ['rendu.py', ${JSON.stringify(V)}, '--debut', '5', '--plans', ${JSON.stringify(plans)}]
try: rendu.main()
except SystemExit as e: print(e)`);
      expect(essai(join(V, "debuts/b/plans.tsx"))).toBe("ATTEND SON TOUR"); expect(essai(join(D, "ailleurs.tsx"))).toMatch(/^Plans refusés : .*ils doivent être dans le dossier de la vidéo/); expect(essai(join(V, "debuts/../../ailleurs.tsx"))).toMatch(/^Plans refusés/);
    } finally { rmSync(D, { recursive: true, force: true }); }
  });
  it("un début ne gagne que s'il est préféré dans les deux ordres ; sinon le témoin reste", () => {
    const d = lire("outils/debuts.py");
    expect(d).toContain("for ordre in (('temoin', nom), (nom, 'temoin')):");
    expect(d).toContain("gagnant = nom if choix == {nom} else 'temoin' if choix == {'temoin'} else 'indecis'");
    expect(d).toContain("requires_voice");
    const out = PY(`import debuts as D
t = D.consigne_comparer('a.jpg', 'b.jpg', 'r.json', [])
print('indecis' in t, 'viralité' in t, 'titre' not in t.split('Deux débuts')[0])`);
    expect(out).toBe("True True True");
  });
});

describe("Clap 3.21 : le dessin vectoriel « explication »", () => {
  const v = lire("moteur/src/vectoriel.tsx");
  it("le moteur a les personnes en poses, les décors complets et le titre en bandes", () => {
    for (const x of ["export const Personne", "export const PersonneAllongee", "export const Bureau", "export const DecorBureau", "export const DecorDesert",
      "export const DecorVille", "export const TitreBandes", "export const TitreBandesPlan", "export const gensAuHasard"]) expect(v).toContain(x);
    // jamais de contour noir sur les personnes : des aplats et leur ombre
    expect(v).not.toMatch(/<Personne[^>]*stroke=/);
  });
  it("chaque pose du moteur est décrite dans la recette du dessin, et l'exemple s'en sert", () => {
    const poses = (v.match(/export type Pose = ([^;]+);/) as RegExpMatchArray)[1].match(/'([a-z_]+)'/g)!.map((p) => p.slice(1, -1));
    expect(poses.length).toBeGreaterThanOrEqual(10);
    const recette = lire("recettes/styles/dessin.md");   // 3.33 : les personnages dessinés sont dans la fiche du style « dessin »
    for (const p of poses) expect(recette).toContain("`" + p + "`");
    const ex = lire("exemples/vectoriel.tsx");
    expect(ex).toContain("from '../vectoriel'");
    expect(ex).toContain("sansEntree");
    expect(lire("exemples/LISEZMOI.md")).toContain("vectoriel.tsx");
  });
  it("une personne tirée d'une graine est toujours la même", () => {
    expect(v).toContain("export const hasard = (g: number) =>");
    expect(v).toMatch(/gensAuHasard = \(g: number\): Gens =>/);
  });
});

describe("Clap 3.21 : « Le début » dans la salle de montage", () => {
  it("un montage choisi revient (--n) ; un montage qui contredit la voix ne revient jamais, ni à la main ni tout seul", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-restaurer-"));
    const out = PY(`import juge_debut as J, pathlib
d = pathlib.Path(${JSON.stringify(d)}); V = d / 'video.mp4'
def monter(contenu, note, contradiction=''):
    V.write_bytes(contenu)
    j = {'empreinte': J.empreinte(V), 'note': note, 'arret': 1, 'compris': 1, 'attente_coherente': 1, 'contradiction': contradiction}
    return J.ranger_version(d, V, j)
monter(b'faux-mais-beau', 10, 'image qui contredit la voix'); monter(b'bon', 8); monter(b'dernier', 5)
print(J.meilleure_version(d)['n'])`);
    expect(out).toBe("2");   // le montage 1, mieux noté mais contradictoire, n'est jamais choisi
    const s = lire("outils/juge_debut.py");
    expect(s).toMatch(/--restaurer --n <n>/);
    expect(s).toMatch(/Ce montage contredit la voix : il ne peut pas revenir/);
  });
  it("la page montre le bloc « Le début », ses montages gardés et deux boutons gratuits qui ne touchent jamais à la voix", () => {
    const page = lire("app/page.html"), srv = lire("app/serveur.mjs"), regles = lire("CLAUDE.md");
    expect(page).toMatch(/function blocDebut\(v\)/);
    expect(page).toMatch(/blocDebut\(v\) \+ blocPhrase\(v\) \+ blocMusique\(v\) \+ blocChangerVoix\(v\)/);   // 3.33 : dans « Retoucher cette vidéo »
    expect((page.match(/retouches\(v, /g) || []).length).toBeGreaterThanOrEqual(4);   // publier, à revoir, en tournage
    expect(page).toMatch(/data-a="restaurerDebut"/);
    expect(page).toMatch(/data-mode="image"/);
    expect(page).toMatch(/data-mode="comparer"/);
    expect(page).toMatch(/data-cle="debuts_compares"/);
    expect(srv).toMatch(/'POST \/api\/restaurer-debut'/);
    expect(srv).toMatch(/'debuts_compares'[^\]]*\]\.includes\(cle\)/);
    expect(srv).toMatch(/refaire_debut: MONTAGE/);
    expect(srv).toMatch(/Cette vidéo est déjà partie : son montage ne change plus/);
    expect(regles).toMatch(/\| `refaire_debut` \{video, mode/);
    expect(regles).toMatch(/\*\*jamais une nouvelle voix\*\*/);
    expect(regles).toMatch(/\*\*Trois débuts comparés\*\*/);
  });
});
