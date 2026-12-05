// Clap (fabrique-videos/kit) : la voix gratuite naturelle. Depuis 2.81, une seule version (VoxCPM2, 30 étapes de calcul) ; la
// référence préparée, un niveau égal et des raccords adoucis restent. Le passage « grande version » de Qwen n'existe plus.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const v = lire("outils/voix_libre.py"), s = lire("app/serveur.mjs"), p = lire("app/page.html");

describe("la voix gratuite naturelle", () => {
  it("chaque lecture copie la référence préparée de la voix, avec 30 étapes de calcul", () => {
    expect(v).toContain("PAS = 30");
    expect(v).toMatch(/r = str\(reference_prete\(reference\)\)/);
    expect(v).toMatch(/prompt_wav_path=r, prompt_text=texte_reference, reference_wav_path=r/);
    expect(v).toContain("'loudnorm=I=-20:TP=-2:LRA=11,apad=pad_dur=0.5'");
    expect(v).toContain("parts += [fondu(np.asarray(w, dtype='float32'), sr),");
  });
  it("un fondu très court aux raccords", () => {
    const code = `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))}); import voix_libre as V, numpy as np
w = V.fondu(np.ones(2400, dtype='float32'), 24000); print(w[0], w[1200], w[-1])`;
    expect(execFileSync("python3", ["-c", code], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()).toBe("0.0 1.0 0.0");
  });
  it("plus de bouton « grande version » : une seule voix pour tous", () => {
    expect(v).not.toMatch(/RAM_GRANDE_GO|def ameliorer|version_installee/);
    expect(s).not.toContain("'POST /api/voix-libre/ameliorer'");
    expect(p).not.toContain("function blocGrandeVersion(A)");
  });
});
