// 3.33 : la fabrique des paquets (emballer.sh) vérifie qu'aucune consigne ne part en clair. En rejouant une vraie fabrication, elle
// s'arrêtait pour rien : une ligne de code d'une fiche (« <AvantApres titre=… ») est aussi, exprès, dans exemples/ livré en clair.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import path from "node:path";

const KIT = path.join(__dirname, "../fabrique-videos/kit");
const PY = String.raw`
import json, pathlib, random, re, sys, tempfile, zipfile
s = pathlib.Path('emballer.sh').read_text(encoding='utf-8'); code = s[s.index('def verifier_rien_en_clair(z, textes):'):s.index('def archive_clap(')]
INSTALLEUR = {}; lire_archive = sortir_archive = None; exec(code)
T = {p.as_posix(): p.read_text(encoding='utf-8') for p in [pathlib.Path('CLAUDE.md'), *sorted(pathlib.Path('recettes').rglob('*.md'))]}
clairs = [p for d in ('exemples', 'outils', 'app') for p in sorted(pathlib.Path(d).rglob('*')) if p.is_file() and p.suffix in ('.tsx', '.py', '.mjs', '.js', '.html', '.json') and 'licence' not in p.name and '__pycache__' not in p.parts]
def essai(plus=()):
    z = pathlib.Path(tempfile.mkdtemp()) / 'clap.zip'
    with zipfile.ZipFile(z, 'w') as f:
        for p in clairs: f.write(p, 'clap/' + p.as_posix())
        for n, t in plus: f.writestr(n, t)
    try: return verifier_rien_en_clair(z, T)
    except SystemExit as e: return str(e)
print(json.dumps({'recettes': len(T), 'normal': essai(), 'fuite': essai([('clap/recettes/accroche.md', T['recettes/accroche.md'])]),
    'fuite_style': essai([('clap/outils/oubli.py', '"""' + T['recettes/styles/vraifaux.md'] + '"""')]), 'fuite_claude': essai([('clap/app/oubli.mjs', T['CLAUDE.md'])])}, ensure_ascii=False))`;

describe("3.33 : les consignes ne partent jamais en clair, et la fabrique ne s'arrête pas pour rien", () => {
  it("les vrais fichiers livrés en clair passent ; une fiche, une recette ou les consignes oubliées en clair arrêtent la fabrication", () => {
    const r = JSON.parse(execFileSync("python3", ["-c", PY], { cwd: KIT, encoding: "utf8", maxBuffer: 1e7, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }));
    expect(r.recettes).toBeGreaterThan(55); expect(typeof r.normal).toBe("number"); expect(r.normal).toBeGreaterThan(r.recettes * 4);   // assez de phrases témoins
    expect(r.fuite).toMatch(/^ARRÊT : une phrase des consignes est en clair .*recettes\/accroche\.md/); expect(r.fuite_style).toMatch(/^ARRÊT .*oubli\.py/); expect(r.fuite_claude).toMatch(/^ARRÊT .*oubli\.mjs/);
  });
});
