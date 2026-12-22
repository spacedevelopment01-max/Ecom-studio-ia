/** Comptes et données fictifs, SMTP simulé ; les preuves navigateur emploient séparément un SMTP loopback. */
import {it,expect,vi,beforeEach,afterEach} from 'vitest';import fs from 'node:fs';import sharp from 'sharp';
const jar={token:''},mail={configured:true,items:[] as any[]};
vi.mock('next/headers',()=>({cookies:async()=>({get:()=>jar.token?{value:jar.token}:undefined,set:()=>{},delete:()=>{}})}));
vi.mock('@/lib/mail',()=>({mailConfigured:()=>mail.configured,sendMailInBackground:(m:any)=>mail.items.push(m)}));
import {createUser,userFromToken} from '@/lib/auth';import {all,id,now,one,run} from '@/lib/db';import {sha256,hmac} from '@/lib/secrets';import {POST as register} from '@/app/api/auth/register/route';import {POST as confirm} from '@/app/api/auth/confirm-registration/route';import {registrationTokenValid} from '@/lib/registration';import {GET as dataExport} from '@/app/api/me/data-export/route';import {POST as privacyRequest} from '@/app/api/me/privacy/route';import {exportAccountData,eraseIsolatedAccountFixture,planAccountErasure} from '@/lib/privacy';import {saveAsset} from '@/lib/library';import {storagePath} from '@/lib/storage';import {signPreview,verifyPreview} from '@/lib/theme/preview-access';import {signMedia,verifyMedia} from '@/lib/public-url';import {enqueue} from '@/lib/jobs';import {themeAssetBinary} from '@/lib/theme/compile';import {libraryLoader} from '@/lib/theme/loader';import {sampleSpec} from './fixtures';import {validateCustomSection,applyOps} from '@/lib/theme/ops';import {cmsExport} from '@/lib/cms-v2/export';import {renderPage} from '@/lib/theme/render';import {peopleAllowed} from '@/lib/people-policy';
import { readIdea } from "@/lib/syna-agent/idee";
const password='Inscription-de-recette-uniquement';
function request(path:string,data:any,ip='127.0.0.1'){return new Request(`http://localhost${path}`,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost','x-forwarded-for':ip},body:JSON.stringify(data)});}
function token(){const text=mail.items.at(-1).text;return new URL(text.match(/https?:\/\/\S+\/confirmer-inscription\?jeton=[\w%-]+/)![0]).searchParams.get('jeton')!;}
function login(uid?:string){jar.token=uid?id():'';if(uid)run('INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)',sha256(jar.token),uid,now()+3600000,now());}
async function fixture(){const u=await createUser(`privacy-${id()}@example.test`,password,'Fictif');run("UPDATE users SET role='client' WHERE id=?",u.id);const pid=id();run('INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)',pid,u.id,'Fictif',now(),now());const a=await saveAsset({userId:u.id,projectId:pid,origin:'upload',mime:'image/png',name:'fictif.png',data:await sharp({create:{width:20,height:20,channels:3,background:'#315294'}}).png().toBuffer()});return{u,pid,a};}
beforeEach(()=>{jar.token='';mail.items=[];mail.configured=true;vi.stubGlobal('fetch',async()=>{throw Error('External calls prohibited');});});afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('inscription : réponse identique pour une adresse connue/inconnue, aucune session avant preuve de contrôle',async()=>{
 const existing=await createUser(`exists-${id()}@example.test`,password,'Existant');const email=`new-${id()}@example.test`;
 const a=await register(request('/api/auth/register',{email:existing.email,password,role:'admin'})),b=await register(request('/api/auth/register',{email,password,name:'Fictif',role:'admin'}));
 expect(a.status).toBe(200);expect(b.status).toBe(200);expect(await a.json()).toEqual(await b.json());expect(one('SELECT 1 FROM users WHERE email=?',email)).toBeUndefined();expect(all('SELECT * FROM sessions')).toHaveLength(0);expect(mail.items).toHaveLength(1);
 const raw=token();expect(registrationTokenValid(raw)).toBe(true);const stored=one<any>('SELECT * FROM pending_registrations WHERE email=?',email)!;expect(stored.token_hash).toBe(hmac(raw));expect(JSON.stringify(stored)).not.toContain(raw);
 const wrong=await confirm(request('/api/auth/confirm-registration',{token:raw,password:'Wrong-password-171'}));expect(wrong.status).toBe(400);expect(registrationTokenValid(raw)).toBe(true);
 const result=await confirm(request('/api/auth/confirm-registration',{token:raw,password}));expect(result.status).toBe(200);expect(one<any>('SELECT role FROM users WHERE email=?',email).role).toBe('client');expect(registrationTokenValid(raw)).toBe(false);
 expect((await confirm(request('/api/auth/confirm-registration',{token:raw,password}))).status).toBe(400);
});
it("l’idée suit la confirmation du compte sans apparaître dans le courriel ni déclencher une création", async () => {
  const email = "idee-" + id() + "@example.test";
  const projectIdea = "Un atelier de céramique pour deux";
  const next = "/studio?nouveau=1";
  const result = await register(request("/api/auth/register", { email, password, projectIdea, next }, "127.0.0.13"));
  expect(result.status).toBe(200);
  expect(JSON.stringify(mail.items)).not.toContain(projectIdea);
  expect(one("SELECT 1 FROM sina_project_ideas WHERE text=?", projectIdea)).toBeUndefined();
  const raw = token();
  const answer = await confirm(request("/api/auth/confirm-registration", { token: raw, password }, "127.0.0.13"));
  expect(answer.status).toBe(200);
  expect(await answer.json()).toMatchObject({ next });
  const uid = one<{id: string}>("SELECT id FROM users WHERE email=?", email)!.id;
  expect(readIdea(uid)?.text).toBe(projectIdea);
  expect(one("SELECT 1 FROM pending_registrations WHERE email=?", email)).toBeUndefined();
  for (const table of ["projects", "jobs", "ai_calls"]) expect(one("SELECT 1 FROM " + table + " WHERE user_id=?", uid)).toBeUndefined();
});
it('inscription : un GET de scanner de courriel ne consomme rien ; confirmations concurrentes une seule création',async()=>{
 const email=`parallel-${id()}@example.test`;await register(request('/api/auth/register',{email,password},'127.0.0.2'));const raw=token();expect(registrationTokenValid(raw)).toBe(true);expect(registrationTokenValid(raw)).toBe(true);
 const results=await Promise.all(Array.from({length:4},()=>confirm(request('/api/auth/confirm-registration',{token:raw,password},'127.0.0.3'))));expect(results.filter(r=>r.status===200)).toHaveLength(1);expect(one<any>('SELECT COUNT(*) n FROM users WHERE email=?',email).n).toBe(1);
});
it('inscription : lien expiré et SMTP absent sans faux succès ni élévation',async()=>{
 const email=`expire-${id()}@example.test`;await register(request('/api/auth/register',{email,password},'127.0.0.4'));const raw=token();run('UPDATE pending_registrations SET expires_at=? WHERE token_hash=?',now()-1,hmac(raw));expect((await confirm(request('/api/auth/confirm-registration',{token:raw,password}))).status).toBe(400);
 mail.configured=false;expect((await register(request('/api/auth/register',{email:`missing-${id()}@example.test`,password},'127.0.0.5'))).status).toBe(503);
});
it('export natif : authentifié, compte courant seul, pas de secrets de sécurité ni donnée du compte B',async()=>{
 const a=await fixture(),b=await fixture();login(a.u.id);const r=await dataExport();expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toContain('no-store');const out=await r.json();const text=JSON.stringify(out);expect(text).toContain(a.a.id);expect(text).not.toContain(b.u.email);expect(text).not.toContain(b.a.id);expect(text).not.toContain(b.pid);expect(text).not.toContain('password_hash');expect(text).not.toContain('storage_key');expect(out.coverage.binaryFilesIncluded).toBe(false);login();expect((await dataExport()).status).toBe(401);
});
it('demande d’effacement : reste désactivée, requête dédupliquée, assistance liée au seul compte courant',async()=>{
 const a=await fixture(),b=await fixture();login(a.u.id);const r=await privacyRequest(request('/api/me/privacy',{action:'request_erasure',confirmed:true,userId:b.u.id}));expect(r.status).toBe(200);const out=await r.json();expect(out.deleted).toBe(false);expect(out.automaticEnabled).toBe(false);await privacyRequest(request('/api/me/privacy',{action:'request_erasure',confirmed:true}));expect(all('SELECT * FROM privacy_requests WHERE user_id=?',a.u.id)).toHaveLength(1);expect(all('SELECT * FROM support_tickets WHERE user_id=?',a.u.id)).toHaveLength(1);expect(all('SELECT * FROM privacy_requests WHERE user_id=?',b.u.id)).toHaveLength(0);expect(fs.existsSync(storagePath(a.a.storage_key))).toBe(true);
});
it('effacement seulement sur copie isolée : fichiers/dérivés/cache A retirés, B intact, tâches/liens/sessions A invalidés et traces conservées',async()=>{
 const a=await fixture(),b=await fixture();const preview=signPreview(a.u.id,a.pid),media=signMedia('asset',a.a.id);login(a.u.id);const session=jar.token;
 await themeAssetBinary({...sampleSpec(),files:{'fixture.png':a.a.id}},'fixture.png',libraryLoader);
 const cache=all<any>('SELECT * FROM asset_cache_entries WHERE user_id=?',a.u.id);expect(cache.length).toBeGreaterThan(0);
 const j=enqueue({userId:a.u.id,projectId:a.pid,type:'canva.send',payload:{assetId:a.a.id}});const bBefore=JSON.stringify(exportAccountData(b.u.id).tables);
 const policy={financial:'retain',support:'retain',backups:'manual_pending',externalProviders:'manual_pending',legacyCaches:'manual_pending'} as const;
 expect(planAccountErasure(a.u.id).automaticEnabled).toBe(false);const result=eraseIsolatedAccountFixture(a.u.id,policy);expect(result.automaticProductionErasure).toBe(false);expect(result.pending).toContain('backups');expect(fs.existsSync(storagePath(a.a.storage_key))).toBe(false);expect(fs.existsSync(storagePath(a.a.thumb_key!))).toBe(false);expect(fs.existsSync(storagePath(b.a.storage_key))).toBe(true);expect(one<any>('SELECT status FROM jobs WHERE id=?',j.id).status).toBe('cancelled');expect(verifyPreview(preview,a.pid)).toBeNull();expect(verifyMedia(media)).toBeNull();expect(userFromToken(session)).toBeNull();expect(JSON.stringify(exportAccountData(b.u.id).tables)).toBe(bBefore);
});
it('effacement : garde dure hors environnement de test même avec une politique explicite',async()=>{const a=await fixture();vi.stubEnv('NODE_ENV','production');expect(()=>eraseIsolatedAccountFixture(a.u.id,{financial:'retain',support:'retain',backups:'manual_pending',externalProviders:'manual_pending',legacyCaches:'manual_pending'})).toThrow(/Fixture-only/);expect(fs.existsSync(storagePath(a.a.storage_key))).toBe(true);});
const schema='{% schema %}{"name":"Recette","settings":[],"presets":[{"name":"Recette"}]}{% endschema %}';
for(const active of ['<script>fetch("/api/me")</script>','<img src="x" onerror="alert(1)">','<a href="&#106;avascript:alert(1)">X</a>','<iframe src="https://untrusted.example.test"></iframe>','{% javascript %}alert(1){% endjavascript %}'])it('section non fiable refusée par les opérations et à la compilation : '+active.slice(0,25),async()=>{
 const spec=sampleSpec();expect(validateCustomSection(active+schema)).not.toBeNull();const applied=applyOps(spec,[{op:'custom_section',type:'es-custom-unsafe',name:'Recette',liquid:active+schema}]);expect(applied.applied).toHaveLength(0);spec.customSections['es-custom-unsafe']={name:'Recette',liquid:active+schema};await expect(renderPage({spec,base:'/preview/fake/v/current',cart:[]},'/',new URLSearchParams())).rejects.toThrow();await expect(cmsExport('shopify',spec,()=>null)).rejects.toThrow();
});
it('texte HTML actif refusé aussi dans les exports non Shopify, CSS et animations natives conservés',async()=>{
 const spec=sampleSpec();spec.store.product.description_html='<p>Fictif</p><script>alert(1)</script>';
 for(const platform of ['shopify','woocommerce','prestashop','wix','squarespace'] as const)await expect(cmsExport(platform,spec,()=>null)).rejects.toThrow();
 expect(validateCustomSection('<style>@keyframes appear{from{opacity:0}to{opacity:1}}.fixture{animation:appear 1s}</style><p class="fixture">Texte propre au projet</p>'+schema)).toBeNull();
});
it('refus explicite de personnes prime sur une ancienne photo avec une personne',async()=>{const a=await fixture();run('UPDATE assets SET meta=? WHERE id=?',JSON.stringify({hasPerson:true}),a.a.id);run('UPDATE projects SET settings_json=? WHERE id=?',JSON.stringify({peopleAllowed:false}),a.pid);expect(peopleAllowed(a.pid)).toBe(false);});

// Nouveaux noms clients, aucune règle applicative fondée sur ces noms de recette.
for(const direction of ['fraise','noctil'] as const)it(`séparation sensible ${direction} : prix, dose, santé et avis de démonstration absents du projet client`,async()=>{const{clientFixture}=await import('./mission154-fixtures');const{buildShop}=await import('@/lib/engine/shop');const{currentTheme}=await import('@/lib/projects');const f=await clientFixture({brand:direction==='fraise'?'Les Terres du Passage':'Atelier des Marées'});await buildShop(null,f.pid,{direction,useAi:false});const spec=currentTheme(f.pid)!.spec;const exposed=JSON.stringify(spec.store);expect(exposed).not.toMatch(/Fraise Gummies|NOCTIL|gummies|mélatonine|melatonin|posologie|2 gommes|69[,.]00|69 €|sommeil réparateur|500 avis/i);expect(exposed).toContain(f.brand);expect(spec.store.product.description_html).toContain(f.copy.product.description_html);expect(Object.values(spec.files).every(asset=>{const a=one<any>('SELECT user_id,project_id FROM assets WHERE id=?',asset);return a.user_id===f.user.id&&a.project_id===f.pid;})).toBe(true);expect(all('SELECT id FROM ai_calls WHERE project_id=? AND id NOT GLOB \'fixture_research_*\'',f.pid)).toHaveLength(0);});
it('liaison de média : aucun écrasement d’un script natif ou traversée de chemin dans aperçu/export',async()=>{const{compileTheme}=await import('@/lib/theme/compile');for(const filename of ['theme.js','editorial.js','purchase-offers.js','theme.css','../layout/theme.liquid','payload.html','.htaccess']){const spec=sampleSpec();spec.files[filename]='fichier-fictif';expect(()=>compileTheme(spec)).toThrow();for(const platform of ['shopify','woocommerce','prestashop','wix','squarespace'] as const)await expect(cmsExport(platform,spec,()=>null)).rejects.toThrow();}const valid=sampleSpec();valid.files['dossier/photo-client.webp']='fichier-fictif';expect(()=>compileTheme(valid)).not.toThrow();});
it('SVG historique et cache : revalidation des octets avant réutilisation ou export',async()=>{const a=await fixture();const svg=await saveAsset({userId:a.u.id,projectId:a.pid,origin:'upload',name:'ancien.svg',mime:'image/svg+xml',data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20"/></svg>')});const spec={...sampleSpec(),files:{'logo.svg':svg.id}};expect((await themeAssetBinary(spec,'logo.svg',libraryLoader))?.mime).toBe('image/svg+xml');fs.writeFileSync(storagePath(svg.storage_key),'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');await expect(themeAssetBinary(spec,'logo.svg',libraryLoader)).rejects.toMatchObject({status:415});await expect(cmsExport('shopify',spec,libraryLoader)).rejects.toThrow();});
