/** Native HTTP/SQLite/worker. Only auth and provider transport are synthetic. */
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {account,project} from './conversation209-fixtures';
import {all,run,now} from '@/lib/db';
import {loadProject,saveProduct} from '@/lib/projects';
import {validatedBrand} from './preparation-mission-fixtures';
import {setSetting} from '@/lib/settings';

import {enqueue,JobContext,claimNext} from '@/lib/jobs';
import {runForUser} from '@/lib/ai/access';
import {withTrace} from '@/lib/ai/trace';
const trap=vi.hoisted(()=>({user:null as any,sdk:0}));
vi.mock('@/lib/auth',async o=>{const real=await o<any>();return{...real,requireUser:async()=>{if(!trap.user)throw new real.HttpError(401,'Connexion requise');return trap.user;}};});
vi.mock('@anthropic-ai/sdk',async o=>{const real=await o<any>();const stream=()=>{trap.sdk++;throw Object.assign(Error('SYNTHETIC_TRANSPORT_ONLY'),{status:400});};class Fake{messages={countTokens:async()=>({input_tokens:100}),stream};beta={messages:{stream}};}Object.assign(Fake,{AuthenticationError:real.default.AuthenticationError,BadRequestError:real.default.BadRequestError,NotFoundError:real.default.NotFoundError});return{...real,default:Fake};});
import {POST} from '@/app/api/projects/[id]/blog/route';
beforeEach(()=>{trap.sdk=0;vi.stubEnv('ANTHROPIC_API_KEY','synthetic-only');for(const k of ['OPENAI_API_KEY','GOOGLE_API_KEY','DASHSCOPE_API_KEY','FAL_KEY'])vi.stubEnv(k,'');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_EXTERNAL_NETWORK');}));setSetting('ai.prices.checkedAt',String(now()));});
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();run("UPDATE jobs SET status='cancelled' WHERE status IN ('queued','running')");vi.unstubAllEnvs();vi.unstubAllGlobals();});
async function fixture(){const u=await account(),pid=project(u);trap.user=u;saveProduct(pid,{...loadProject(pid).product,name:'Outil fictif',summary:'Un outil manuel.'});validatedBrand(pid);return{u,pid};}
const ctx=(pid:string)=>({params:Promise.resolve({id:pid})});
const req=(body:unknown)=>new Request('http://localhost/api',{method:'POST',headers:{origin:'http://localhost','content-type':'application/json'},body:JSON.stringify(body)});
it.each([undefined,false])('native Blog refuses missing or false financial consent %s before enqueue/quota/provider',async confirmation=>{const f=await fixture(),r=await POST(req({topic:'Sujet fictif',confirmation}),ctx(f.pid));expect(r.status).toBe(409);expect(all('SELECT id FROM jobs WHERE project_id=?',f.pid)).toHaveLength(0);expect(trap.sdk).toBe(0);});
it('a legacy native Blog job without economic proof cannot buy a provider call',async()=>{const f=await fixture(),j=enqueue({userId:f.u.id,projectId:f.pid,type:'content.v2',payload:{projectId:f.pid,request:{type:'blog_article',request:'Sujet fictif sans accord'}}}),{handlers}=await import('../worker/handlers');await expect(runForUser(f.u.id,()=>withTrace({jobId:j.id,projectId:f.pid},()=>handlers[j.type](new JobContext(j))),'normal',f.pid)).rejects.toMatchObject({status:409});expect(trap.sdk).toBe(0);});

async function quoted(f:Awaited<ReturnType<typeof fixture>>,input:Record<string,unknown>={topic:'Sujet fictif'},operationId=crypto.randomUUID()){
 const response=await POST(req({...input,action:'quote',operationId}),ctx(f.pid));expect(response.status).toBe(200);const quote=await response.json();return{quote,operationId,input,confirm:(extra:Record<string,unknown>={})=>POST(req({...input,operationId,approvalToken:quote.approvalToken,confirmation:true,...extra}),ctx(f.pid))};
}
it('included article: quote has no job/quota/spend; explicit confirmation is durable and idempotent',async()=>{
 const f=await fixture(),q=await quoted(f);expect(q.quote).toMatchObject({maximumMicro:600000,confirmationRequired:true});expect(all('SELECT id FROM jobs WHERE project_id=?',f.pid)).toHaveLength(0);
 const r=await q.confirm();expect(r.status).toBe(200);const value=await r.json(),again=await(await q.confirm()).json();expect(again.jobId).toBe(value.jobId);const jobs=all<{payload:string;max_attempts:number}>('SELECT payload,max_attempts FROM jobs WHERE project_id=?',f.pid);expect(jobs).toHaveLength(1);expect(jobs[0].max_attempts).toBe(1);expect(JSON.parse(jobs[0].payload)).toMatchObject({costCapMicro:600000,nativeBlogQuote:{operationId:q.operationId,token:q.quote.approvalToken}});expect(trap.sdk).toBe(0);
});
it.each(['token','request','false','operation','source'] as const)('confirmation rejects changed %s before any job or provider',async kind=>{
 const f=await fixture(),q=await quoted(f);if(kind==='source')saveProduct(f.pid,{...loadProject(f.pid).product,name:'Ma correction humaine'});
 const extra=kind==='token'?{approvalToken:q.quote.approvalToken+'x'}:kind==='request'?{topic:'Autre sujet'}:kind==='false'?{confirmation:false}:kind==='operation'?{operationId:crypto.randomUUID()}:{};
 expect((await q.confirm(extra)).status).toBe(409);expect(all('SELECT id FROM jobs WHERE project_id=?',f.pid)).toHaveLength(0);expect(trap.sdk).toBe(0);
});
it('pending native V2 Blog task blocks another operation; replay of the same confirmation remains readable',async()=>{const f=await fixture(),a=await quoted(f);expect((await a.confirm()).status).toBe(200);const b=await POST(req({action:'quote',operationId:crypto.randomUUID(),topic:'Autre article'}),ctx(f.pid));expect(b.status).toBe(409);expect((await a.confirm()).status).toBe(200);expect(all('SELECT id FROM jobs WHERE project_id=?',f.pid)).toHaveLength(1);});
it('native worker saves the included article once and reuses its acquired result without fresh budget',async()=>{
 const f=await fixture(),q=await quoted(f),confirmed=await(await q.confirm()).json(),{getJob}=await import('@/lib/jobs'),{runNativeBlog}=await import('@/lib/seo-v2/native-blog-consent'),{mockSeoDeps}=await import('./seo-v2-mock'),{getArticle}=await import('@/lib/engine/blog'),{blogIdFor}=await import('@/lib/seo-v2/blog'),{projectAccountKey}=await import('@/lib/project-billing');
 const j=claimNext(['content.v2'])!;expect(j.id).toBe(confirmed.jobId);const m=mockSeoDeps(),execute=()=>runForUser(f.u.id,()=>withTrace({jobId:j.id,projectId:f.pid},()=>runNativeBlog(new JobContext(getJob(j.id)!),m.deps)),'normal',f.pid),first=await execute();expect(first.docKey).toBeTruthy();expect(getArticle(f.pid,blogIdFor(first.docKey!))).toBeTruthy();const calls=m.log.writes.length,versions=all('SELECT id FROM content_documents WHERE project_id=?',f.pid);
 run('UPDATE wallets SET monthly_used=monthly_allowance,topup_balance=0 WHERE user_id=?',projectAccountKey(f.pid));const second=await execute();expect(second.docKey).toBe(first.docKey);expect(m.log.writes).toHaveLength(calls);expect(all('SELECT id FROM content_documents WHERE project_id=?',f.pid)).toEqual(versions);expect(trap.sdk).toBe(0);
});
it('interrupted acquisition cannot send again even after a lost result checkpoint',async()=>{
 const f=await fixture(),q=await quoted(f),confirmed=await(await q.confirm()).json(),{getJob}=await import('@/lib/jobs'),{runNativeBlog}=await import('@/lib/seo-v2/native-blog-consent'),j=getJob(confirmed.jobId)!;
 new JobContext(j).save('nativeBlogStartedAt',Date.now());await expect(runForUser(f.u.id,()=>runNativeBlog(new JobContext(getJob(j.id)!)),'normal',f.pid)).rejects.toMatchObject({status:409});expect(trap.sdk).toBe(0);
});
it('local quote stays zero-provider after a budget refill; no implicit upgrade to paid generation',async()=>{
 const f=await fixture(),{projectAccountKey}=await import('@/lib/project-billing');run('UPDATE wallets SET monthly_used=monthly_allowance,topup_balance=0 WHERE user_id=?',projectAccountKey(f.pid));const q=await quoted(f);expect(q.quote.maximumMicro).toBe(0);const confirmed=await(await q.confirm()).json(),{getJob}=await import('@/lib/jobs'),j=getJob(confirmed.jobId)!,{handlers}=await import('../worker/handlers');run('UPDATE wallets SET monthly_used=0 WHERE user_id=?',projectAccountKey(f.pid));const result=await runForUser(f.u.id,()=>withTrace({jobId:j.id,projectId:f.pid},()=>handlers[j.type](new JobContext(j))),'normal',f.pid);expect(result).toMatchObject({by:'local'});expect(trap.sdk).toBe(0);expect(all('SELECT id FROM usage_events WHERE project_id=?',f.pid)).toHaveLength(0);
});
it('expiry, plan without blog, wrong owner and CSRF refuse without supplier',async()=>{
 const f=await fixture(),q=await quoted(f),realNow=Date.now();vi.spyOn(Date,'now').mockReturnValue(realNow+16*60000);expect((await q.confirm()).status).toBe(409);vi.restoreAllMocks();
 const other=await fixture();trap.user=other.u;expect((await POST(req({action:'quote',operationId:crypto.randomUUID(),topic:'Autre compte'}),ctx(f.pid))).status).toBe(404);trap.user=f.u;
 const foreign=new Request('http://localhost/api',{method:'POST',headers:{origin:'https://foreign.invalid','content-type':'application/json'},body:JSON.stringify({action:'quote',operationId:crypto.randomUUID()})});expect((await POST(foreign,ctx(f.pid))).status).toBe(403);
 // Plus de compte d'articles par mois (15 décembre 2026) : un forfait sans blog est refusé, le reste suit le budget.
 run("UPDATE subscriptions SET plan='creer' WHERE project_id=?",f.pid);expect((await POST(req({action:'quote',operationId:crypto.randomUUID()}),ctx(f.pid))).status).toBe(402);expect(trap.sdk).toBe(0);
});
it('rewrite uses its own signed consent; acquired article quota and manual edits remain intact',async()=>{
 const f=await fixture(),q=await quoted(f),created=await(await q.confirm()).json(),{getJob,completeJob}=await import('@/lib/jobs'),{runNativeBlog}=await import('@/lib/seo-v2/native-blog-consent'),{mockSeoDeps}=await import('./seo-v2-mock'),{blogIdFor}=await import('@/lib/seo-v2/blog'),{getArticle}=await import('@/lib/engine/blog');
 const m=mockSeoDeps(),result=await runForUser(f.u.id,()=>runNativeBlog(new JobContext(claimNext(['content.v2'])!),m.deps),'normal',f.pid);completeJob(created.jobId,result);const aid=blogIdFor(result.docKey!),route=await import('@/app/api/projects/[id]/blog/[aid]/rewrite/route'),articleRoute=await import('@/app/api/projects/[id]/blog/[aid]/route'),c={params:Promise.resolve({id:f.pid,aid})},input={instruction:'Reformule sans inventer',operationId:crypto.randomUUID()};
 expect((await route.POST(req(input),c)).status).toBe(409);const quotedResponse=await route.POST(req({...input,action:'quote'}),c);expect(quotedResponse.status,await quotedResponse.clone().text()).toBe(200);const rewriteQuote=await quotedResponse.json();expect(rewriteQuote.maximumMicro).toBe(600000);const accepted=await route.POST(req({...input,confirmation:true,approvalToken:rewriteQuote.approvalToken}),c);expect(accepted.status,await accepted.clone().text()).toBe(200);const rewritten=await accepted.json(),second=await runForUser(f.u.id,()=>runNativeBlog(new JobContext(claimNext(['content.v2'])!),m.deps),'normal',f.pid);completeJob(rewritten.jobId,second);
 const manualRequest=new Request('http://localhost/api',{method:'PATCH',headers:{origin:'http://localhost','content-type':'application/json'},body:JSON.stringify({bodyHtml:'<p>Ma correction humaine gratuite.</p>'})}),baseline=m.log.writes.length;expect((await articleRoute.PATCH(manualRequest,c)).status).toBe(200);expect(getArticle(f.pid,aid)!.body_html).toContain('Ma correction humaine gratuite');expect(m.log.writes).toHaveLength(baseline);expect(trap.sdk).toBe(0);
});
it.each([false,true])('budget is checked again before confirmation for admin=%s, without an exemption',async admin=>{const f=await fixture(),q=await quoted(f),{projectAccountKey}=await import('@/lib/project-billing');if(admin){run("UPDATE users SET role='admin' WHERE id=?",f.u.id);trap.user={...f.u,role:'admin'};}run('UPDATE wallets SET monthly_used=monthly_allowance,topup_balance=0 WHERE user_id=?',projectAccountKey(f.pid));expect((await q.confirm()).status).not.toBe(200);expect(all('SELECT id FROM jobs WHERE project_id=?',f.pid)).toHaveLength(0);expect(trap.sdk).toBe(0);});
it('worker rechecks revoked plan before any provider even with a valid signed authorization',async()=>{const f=await fixture(),q=await quoted(f),confirmed=await(await q.confirm()).json(),{runNativeBlog}=await import('@/lib/seo-v2/native-blog-consent'),j=claimNext(['content.v2'])!;expect(j.id).toBe(confirmed.jobId);run("UPDATE subscriptions SET plan='creer' WHERE project_id=?",f.pid);await expect(runForUser(f.u.id,()=>runNativeBlog(new JobContext(j)),'normal',f.pid)).rejects.toMatchObject({status:402});expect(trap.sdk).toBe(0);});
