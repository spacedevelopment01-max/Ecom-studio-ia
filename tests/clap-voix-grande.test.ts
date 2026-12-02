// Clap 2.66 (fabrique-videos/kit) : la voix gratuite plus vivante (version « D » choisie à l'écoute par le propriétaire le
// 2 décembre 2026). La grande version dès 16 Go de mémoire, même sans carte graphique ; un ordinateur déjà installé en petite
// version peut y passer d'un bouton, sans arrêter sa voix ; la référence préparée, une lecture plus égale, des raccords adoucis.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const v = lire("outils/voix_libre.py"), s = lire("app/serveur.mjs"), p = lire("app/page.html");

describe("la voix gratuite plus vivante", () => {
  it("la grande version dès 16 Go de mémoire, même sans carte graphique", () => {
    expect(v).toContain("RAM_GRANDE_GO = 15");
    expect(v).toContain("grand = sur_carte or (ram is not None and ram >= RAM_GRANDE_GO)");
  });
  it("chaque lecture prend la référence préparée, les réglages choisis et un fondu aux raccords", () => {
    expect(v).toContain("LECTURE = dict(temperature=0.75, subtalker_temperature=0.75, top_p=0.95)");
    expect(v.match(/voice_clone_prompt=p(rompts\[v\])?, \*\*LECTURE\)/g)?.length).toBe(2);
    expect(v.match(/ref_audio=str\(reference_prete\(/g)?.length).toBe(2);
    expect(v).toContain("'loudnorm=I=-20:TP=-2:LRA=11,apad=pad_dur=0.5'");
    expect(v).toContain("parts += [fondu(np.asarray(w, dtype='float32'), sr),");
  });
  it("la version installée se lit sur le modèle, et le passage à la grande version garde la petite en marche", () => {
    const code = `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import voix_libre as V, numpy as np
print(V.version_installee({'modeles': {'copie': V.MODELES['copie_grand']}}), V.version_installee({'modeles': {'copie': V.MODELES['copie_petit']}}), V.version_installee({}))
w = V.fondu(np.ones(2400, dtype='float32'), 24000); print(w[0], w[1200], w[-1])`;
    const out = execFileSync("python3", ["-c", code], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n");
    expect(out[0]).toBe("grande petite petite");
    expect(out[1]).toBe("0.0 1.0 0.0");
    expect(v).toContain("if E.get('etat') != 'prete': print('Installe d’abord la voix gratuite.')");
    expect(v).toContain("amelioration={'etat': 'faite'");
    expect(v).toContain("En attendant, ta voix gratuite marche comme avant.");
  });
  it("la page propose le passage seulement quand il est possible, et montre l'avancement", () => {
    expect(s).toContain("const possible = f.etat === 'prete' && f.modeles?.copie !== 'Qwen/Qwen3-TTS-12Hz-1.7B-Base' && materielVoix?.version_possible === 'grande';");
    expect(s).toContain("async 'POST /api/voix-libre/ameliorer'");
    expect(s).toContain("spawn(PY, [VOIX_LIBRE, '--ameliorer']");
    expect(p).toContain("function blocGrandeVersion(A)");
    expect(p).toContain('data-a="ameliorerVoixLibre"');
    expect(p).toContain("Ta voix marche comme avant pendant ce temps.");
  });
});
