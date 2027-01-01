// Le moteur de Clap, vérifié par son propre TypeScript, comme chez un client. Le moteur installé (ses `node_modules`) n'est pas dans le dépôt : il se
// trouve à côté du kit, ou là où le dit CLAP_MOTEUR_MODULES (une copie de Clap déjà installée). S'il n'y est pas, le contrôle est marqué « sauté » :
// avant le 1er janvier 2027 il se déclarait bon sans rien vérifier, et une erreur de type est passée jusqu'à une vraie vidéo.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const MOTEUR = path.join(__dirname, "..", "fabrique-videos", "kit", "moteur");
export const MODULES = [process.env.CLAP_MOTEUR_MODULES || "", path.join(MOTEUR, "node_modules")].find((d) => d && fs.existsSync(path.join(d, "typescript", "bin", "tsc"))) || "";

/** les erreurs de TypeScript dans les fichiers vendus à tous (sans les nouveautés vendues à part), plus ceux qu'on ajoute dans `src/<nom>` */
export function erreursDuMoteur(ajouts: Record<string, string> = {}, seulement = "") {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "clap-moteur-"));
  try {
    fs.cpSync(path.join(MOTEUR, "src"), path.join(T, "src"), { recursive: true, filter: (f) => !/[\\/]src[\\/](modules)([\\/]|$)/.test(f) });
    fs.copyFileSync(path.join(MOTEUR, "tsconfig.json"), path.join(T, "tsconfig.json")); fs.symlinkSync(MODULES, path.join(T, "node_modules"), "dir");
    for (const [n, code] of Object.entries(ajouts)) { const f = path.join(T, "src", n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, code); }
    const essai = path.join(T, "essai.json"); fs.writeFileSync(essai, JSON.stringify({ extends: "./tsconfig.json", include: [seulement ? `src/${seulement}` : "src"], exclude: ["node_modules"] }));
    const r = spawnSync(process.execPath, [path.join(MODULES, "typescript", "bin", "tsc"), "--noEmit", "-p", essai], { cwd: T, encoding: "utf8", timeout: 150_000 });
    return { code: r.status, erreurs: (r.stdout + r.stderr).split("\n").filter((l) => l.includes("error TS")) };
  } finally { fs.rmSync(T, { recursive: true, force: true }); }
}
