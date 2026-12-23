// Clap (fabrique-videos/kit) : la voix gratuite naturelle. Depuis 2.90, Qwen de nouveau (VoxCPM2 de 2.81 à 2.89) : la grande
// version avec une carte graphique, la petite sur le processeur, choisie toute seule ; la référence préparée, un niveau égal et des
// raccords adoucis restent. Le bouton « grande version » de 2.80 ne revient pas.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const v = lire("outils/voix_libre.py"), s = lire("app/serveur.mjs"), p = lire("app/page.html");

describe("la voix gratuite naturelle", () => {
  it("chaque lecture copie la référence préparée de la voix, préparée une fois par vidéo", () => {
    expect(v).toMatch(/create_voice_clone_prompt\(ref_audio=str\(reference_prete\(reference\)\), ref_text=texte_reference\)/);
    expect(v).toMatch(/generate_voice_clone\(text=t, language=LANGUES\.get\(code, 'French'\), voice_clone_prompt=_prompts\[cle\],\s+\*\*\{\*\*LECTURE, 'max_new_tokens': jetons_max\(t\)\}\)/);
    expect(v).toContain("LECTURE = dict(temperature=0.75, subtalker_temperature=0.75, top_p=0.95)");
    expect(v).toContain("'loudnorm=I=-20:TP=-2:LRA=11,apad=pad_dur=0.5'");
    expect(v).toContain("w = fondu(np.asarray(w, dtype='float32'), sr); parts += [w, np.zeros(int(sr0 * pause), dtype='float32')]");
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
