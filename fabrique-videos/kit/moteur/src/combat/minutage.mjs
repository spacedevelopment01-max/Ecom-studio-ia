// Les instants des chocs d'un combat, lus par outils/physique/combat.py pour poser les sons et la musique : node minutage.mjs <combat.json>
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url'; import {preparer} from './scene.js';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'combat'), lire = async (n) => { const b = fs.readFileSync(path.join(D, n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const S = await preparer(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), lire, async () => { throw new Error('pas d’image ici'); }, {sec: true});
process.stdout.write(JSON.stringify({duree: S.duree, sons: S.sons, prises: S.prises.map((p) => ({coup: p.s.coup, t: p.t0, d: p.d}))}));
