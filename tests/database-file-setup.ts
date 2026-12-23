/** Each test file owns settings, accounts and media. Tests spawning concurrent
 * workers still share their own file's DB; independent suites cannot reroute it. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {afterAll} from 'vitest';

// Aucun essai ne dépense : le relais du conteneur, où des accès payants peuvent être branchés, leur est fermé. Un essai du relais pose le sien.
for(const k of ['HTTPS_PROXY','https_proxy','HTTP_PROXY','http_proxy','ALL_PROXY','all_proxy','NODE_USE_ENV_PROXY'])delete process.env[k];

const root=process.env.DATA_DIR;
if(!root||path.dirname(path.resolve(root))!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('ecs-test-'))throw new Error('Only an isolated test root may be used');
const dir=fs.mkdtempSync(path.join(root,'case-'));
fs.copyFileSync(path.join(root,'studio.db'),path.join(dir,'studio.db'));
process.env.DATA_DIR=dir;
// Never inherit selectors pointing at a live database/storage or a sibling fixture.
delete process.env.DATABASE_FILE;
delete process.env.STORAGE_DIR;
// HTTP responses may expose a lazy file stream after their headers were tested.
// Keep their files until the worker exits, after pending filesystem callbacks.
// The root is also removed by vitest.config.ts when the complete run exits.
process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
afterAll(()=>{
 const globals=globalThis as typeof globalThis&{__ecomDb?:{close:()=>void}};
 try{globals.__ecomDb?.close();}catch{/* A test may already have closed its own connection. */}
 // Pour ouvrir ensuite le Studio sur ce qu'un parcours entier a créé (`scripts/essai-client/parcours.mts`) : une copie, hors du dépôt.
 if(process.env.GARDER_LA_BASE)fs.cpSync(dir,process.env.GARDER_LA_BASE,{recursive:true});
 delete globals.__ecomDb;
 process.env.DATA_DIR=root;
});

// Toute photo déposée passe par la vérification gratuite d'OpenAI (22 novembre 2026) : dans les essais, une fausse
// vérification qui laisse passer, jamais un appel réel. Un essai qui veut un refus ou une panne la remplace
// (`remplacerModeration`).
import {vi} from 'vitest';
vi.mock('@/lib/atelier/moderation-appel',()=>({appelModeration:async()=>({results:[{flagged:false,categories:{}}]})}));
