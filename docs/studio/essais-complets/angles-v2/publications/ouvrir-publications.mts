/**
 * Préparation À LA MAIN d'une base d'essai (aucun appel, ce n'est pas un geste de SINA) : l'étape 9 (les publications)
 * ouverte par le réglage « sina.etapes_ouvertes », et les étapes 5 à 8 (activité, site…) marquées « passées » dans le
 * parcours du fil donné. Le choix de l'angle (étape 4) et les coordonnées ne sont pas touchés.
 * Usage : DATA_DIR=… FIL=<conversation> node_modules/.bin/tsx docs/studio/essais-complets/angles-v2/publications/ouvrir-publications.mts
 */
import fs from "node:fs"; import path from "node:path";
const dir = path.resolve(process.env.DATA_DIR!);
Object.assign(process.env, { DATA_DIR: dir, APP_SECRET: fs.readFileSync(path.join(dir, "app-secret.txt"), "utf8").trim() });
const R = "../../../../../";
const { getJsonSetting, setJsonSetting } = await import(R + "src/lib/settings");
const { setStep, updateJourney } = await import(R + "src/lib/syna-agent/journey");
const ouvertes = new Set<number>([...(getJsonSetting<number[]>("sina.etapes_ouvertes", []) ?? []), 9]);
setJsonSetting("sina.etapes_ouvertes", [...ouvertes]);
const j = updateJourney(process.env.FIL!, (x) => { for (const n of [5, 6, 7, 8]) setStep(x, n, "skipped"); });
console.log(JSON.stringify({ ouvertes: [...ouvertes], etapes: Object.fromEntries(Object.entries(j.steps).map(([k, v]) => [k, (v as { status: string }).status])) }));
