import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";
import type { SynaMessage } from "@/lib/syna-agent/store";
import type { StepOutput } from "@/lib/syna-agent/loop";
import type { LlmCall } from "@/lib/ai/llm";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), usePathname: () => "/studio/essai/pilote" }));

describe("SINA, continuité d'un projet réel avec un raisonnement simulé", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { getProduct, createProduct, updateProduct } = await import("@/lib/products/catalog");
  const { loadProject } = await import("@/lib/projects");
  const { saveAsset, getAsset, createFolder } = await import("@/lib/library");
  const { getTool, allTools, toolVisible } = await import("@/lib/syna-agent/registry");
  const { addNotes, ficheOf, ficheDuFil, corrigerFiche } = await import("@/lib/syna-agent/fiche");
  const { lookup } = await import("@/lib/syna-agent/recall");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getRun, addMessage, lastMessages, pendingOf } = await import("@/lib/syna-agent/store");
  const { runAgent, submitMessage, decidePending, stopRun } = await import("@/lib/syna-agent/loop");
  const { simpleInventory, economical, inventoryModel } = await import("@/lib/syna-agent/inventory-reply");
  const { dashboardOf } = await import("@/lib/syna-agent/dashboard");
  const { ProjectDashboard } = await import("@/components/studio/project-dashboard");
  const { noteImpact } = await import("@/lib/syna-agent/impact");
  const { projectSnapshot } = await import("@/lib/syna-agent/snapshot");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  async function setup(kind: "services" | "products" = "products") {
    const user = await account(), pid = project(user, kind) as string;
    const cid = threadFor(user, pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), attachment: () => null };
    const tool = (name: string, args: object = {}) => fr(async () => {
      const t = getTool(name)!;
      return t.run(ctx, t.args.parse(args));
    });
    const send = async (text: string, discussion: boolean, fn: (n: number, call: LlmCall) => StepOutput) => {
      const r = submitMessage(user, cid, { requestId: id(), text, discussion });
      let n = 0;
      await fr(() => runAgent(r.id, r.job_id!, { reason: async (call) => fn(n++, call) }));
      return getRun(r.id)!;
    };
    const revisions = async () => ((await tool("project.history")).data as { revisions: { revisionId: string; tool: string }[] }).revisions;
    return { user, pid, cid, ctx, tool, send, revisions };
  }
  const done = { message: "Je t’écoute.", actions: [], done: true };
  const action = (tool: string, args: Record<string, unknown> = {}) => ({ message: "", actions: [{ tool, args }], done: false });

  it("retrouve une parole très ancienne, sépare une idée de SINA, une discussion et les deux clients", async () => {
    const a = await setup(), b = await setup("services");
    addMessage(a.cid, "user", { text: "Le premier prototype du défroisseur était en céramique." });
    addMessage(a.cid, "assistant", { message: "Je propose un défroisseur rouge." });
    addMessage(a.cid, "user", { text: "Un défroisseur jaune ?", discussion: true });
    addMessage(b.cid, "user", { text: "Je répare les défroisseurs en acier." });
    for (let i=0; i<160; i++) addMessage(a.cid, "user", { text: "Reprenons le projet " + i });
    const hits = lookup(a.ctx, { query: "defroisseur" });
    expect(hits.map((x) => x.source).sort()).toEqual(["SINA","client","discussion"]);
    expect(lookup({ ...a.ctx, user: b.user }, { query: "defroisseur" })).toEqual([]);
    expect(lookup({ ...a.ctx, projectId: b.pid }, { query: "defroisseur" })).toEqual([]);
    let context = "";
    const r = await a.send("Tu te souviens du premier prototype du défroisseur ?", true, (_, call) => { context = call.context ?? ""; return done; });
    expect(r.status).toBe("done");
    expect(context).toContain("en céramique");
    expect(context).not.toMatch(/jaune|en acier|défroisseur rouge/);
  });

  it("conserve plus de 80 sujets, donne la priorité aux refus et aux corrections et retrouve les notes hors contexte", async () => {
    const s = await setup();
    addNotes(s.cid, [{ sujet: "Visages", value: "Aucune personne en photo", genre: "refuse" },
      { sujet: "Poignée", value: "Galuchat" }, ...Array.from({ length: 95 }, (_, i) => ({ sujet: "Finition " + i, value: "Indigo " + i }))]);
    expect(ficheOf(s.cid).notes).toHaveLength(97);
    expect(ficheDuFil(s.cid, s.pid)).toContain("Aucune personne en photo");
    expect(ficheDuFil(s.cid, s.pid)).not.toContain("Galuchat");
    expect(JSON.stringify((await s.tool("memory.search", { query: "poignee" })).data)).toContain("Galuchat");
    corrigerFiche(s.pid, { type:"note", sujet: "poignée", value:"Bois verni" });
    expect(ficheDuFil(s.cid, s.pid)).toContain("Bois verni");
    corrigerFiche(s.pid, { type:"note", sujet: "Poignée", value: null });
    expect(lookup(s.ctx, { query:"poignee" })).toEqual([]);
    addMessage(s.cid,"user",{ text: "Garantie sur le moteur." });
    expect((await s.tool("start.note", { notes: [{ sujet: "Moteur", value: "Garantie de 10 ans sur le moteur" }] })).ok).toBe(false);
  });

  it("retire les anciennes valeurs de la recherche et du contexte sans effacer le fil du client", async () => {
    const s = await setup();
    addMessage(s.cid,"user",{text:"Pour la garniture j’aime l’Églantine."});
    addMessage(s.cid,"assistant",{message:"Je retiens l’églantine."});
    addMessage(s.cid,"user",{text:"Le manche reste bleu."});
    addNotes(s.cid,[{sujet:"Garniture",value:"Églantine"}]);
    corrigerFiche(s.pid,{type:"note",sujet:"Garniture",value:"Cassis"});
    expect(lookup(s.ctx,{query:"églantine"})).toEqual([]);
    expect(lookup(s.ctx,{query:"garniture"})[0].extrait).toContain("Cassis");
    expect(lookup(s.ctx,{query:"manche"})[0].extrait).toContain("bleu");
    const { enregistrerLesFaits } = await import("@/lib/syna-agent/faits-a-montrer");
    enregistrerLesFaits(s.cid,[{sujet:"noms",etat:"donne",noms:["Borealis"]}]);
    addMessage(s.cid,"user",{text:"Borealis, c'est le nom."});
    corrigerFiche(s.pid,{type:"fait",sujet:"noms",value:null});
    expect(JSON.stringify(await s.tool("start.state"))).not.toContain("Borealis");
    expect(lookup(s.ctx,{query:"Borealis"})).toEqual([]);
    let sent = "";
    await s.send("Résume nos derniers choix",true,(_,call)=>{ sent=JSON.stringify(call); return done; });
    expect(sent).toContain("Cassis");
    expect(sent).not.toMatch(/glantine|Borealis/i);
    expect(JSON.stringify(lastMessages(s.cid,50))).toContain("Églantine");
    addMessage(s.cid,"user",{text:"Reparlons de l’églantine."});
    expect(lookup(s.ctx,{query:"eglantine"})).toHaveLength(1);
  });

  it("empêche une écriture et un faux succès même si le modèle tente une modification en mode discussion", async () => {
    const s = await setup(), p = createProduct(s.pid, { title:"Brosse", price:2300 });
    const st = () => one("SELECT state_json FROM agent_conversations WHERE id=?", s.cid);
    const initial = st();
    let ref = "";
    const r = await s.send("Si on baissait le prix, tu en penserais quoi ?", true, (n, call) => {
      ref = call.reference ?? "";
      return n ? { ...action("catalogue.update", { productId:p.id, fields:{ price:17 } }), message:"C’est fait." } : action("catalogue.list");
    });
    expect(r.status).toBe("done");
    expect(ref).toContain("catalogue.list");
    expect(ref).not.toContain("catalogue.update");
    expect(lastMessages(s.cid, 1)[0].content.message).toMatch(/rien modifié/);
    expect(st()).toEqual(initial);
    expect(getProduct(s.pid, p.id).data.price).toBe(2300);
    for (const t of allTools().filter((t) => toolVisible(t.name, { discussion:true, inJourney:false, legacyMockups:true }))) {
      expect(t.kind).toBe("read"); expect(t.estimate).toBeUndefined();
    }
  });

  it("annule une modification de prix après accord, sans perdre les variantes ni publier le post lié", async () => {
    const s = await setup();
    const p = createProduct(s.pid, { title: "Rasoir textile", price: 2500, options: [{ name:"Taille", values:["Petit","Grand"] }] });
    await s.tool("posts.draft", { title:"Guide", network:"instagram", format:"image", caption:"Conseils d’entretien" });
    const avantPost = one("SELECT * FROM posts WHERE project_id=?",s.pid);
    expect(["draft","review"]).toContain(avantPost.status);
    const r = await s.send("Mets le prix à 29 €", false, (n) => n ? done : action("catalogue.update", { productId:p.id, expectedVersion:p.version, fields:{price:29} }));
    expect(r.status).toBe("done");
    expect(getProduct(s.pid,p.id).data.price).toBe(2900);
    const d = dashboardOf(s.pid)!;
    expect(d.network?.reviews.some((x) => x.zone === "publications")).toBe(true);
    expect(d.network?.reviews.some((x) => x.zone === "publicites")).toBe(false);
    expect(renderToStaticMarkup(h(ProjectDashboard, { data:d }))).toContain("data-constellation");
    expect(await projectSnapshot(s.ctx)).toContain("Cohérence à vérifier");
    const [{ revisionId }] = await s.revisions();
    const request = await s.send("Annule ce prix", false, () => action("project.undo", { revisionId }));
    const pending = pendingOf(request)!;
    expect(pending.preview).toContain("Rasoir textile");
    expect(() => submitMessage(s.user, s.cid, { requestId:id(),text:"Avis ?",discussion:true })).toThrow();
    expect(pendingOf(getRun(request.id)!)?.id).toBe(pending.id);
    expect(getProduct(s.pid,p.id).data.price).toBe(2900);
    decidePending(s.user,s.cid,{pendingId:pending.id,approve:true});
    await fr(() => runAgent(request.id,getRun(request.id)!.job_id!,{ reason:async()=>done }));
    const restored = getProduct(s.pid,p.id);
    expect(restored.data.price).toBe(2500);
    expect(restored.variants.map((v) => v.id)).toEqual(p.variants.map((v) => v.id));
    expect(await s.revisions()).toHaveLength(0);
    expect(one("SELECT * FROM posts WHERE project_id=?",s.pid)).toEqual(avantPost);
    expect(one("SELECT COUNT(*) AS n FROM ai_calls WHERE project_id=?",s.pid).n).toBe(0);
  });

  it("protège un autre projet et une saisie récente, y compris après ouverture d'une carte d'accord", async () => {
    const s = await setup(), b = await setup();
    const p = createProduct(s.pid, {title:"Pot",price:650});
    await s.tool("catalogue.update", {productId:p.id,fields:{price:7}});
    const [{revisionId}] = await s.revisions();
    await expect(b.tool("project.undo",{revisionId})).rejects.toThrow();
    const request = await s.send("Reviens au prix précédent",false,()=>action("project.undo",{revisionId}));
    updateProduct(s.pid,p.id,{price:950});
    decidePending(s.user,s.cid,{pendingId:pendingOf(request)!.id,approve:true});
    await fr(() => runAgent(request.id,getRun(request.id)!.job_id!,{reason:async()=>done}));
    expect(getProduct(s.pid,p.id).data.price).toBe(950);
    expect(lastMessages(s.cid,3).some((m)=>m.role==="tool"&&m.content.ok===false)).toBe(true);
  });

  it("relit le profil d'un prestataire et conserve la décision du client s’il refuse le retour", async () => {
    const s = await setup("services");
    await s.tool("services.profile", {hours:"Du lundi au vendredi", services:[{name:"Remise en état", price:"Sur devis"}]});
    await s.tool("services.profile", {hours:"Le lundi uniquement"});
    const [{revisionId}] = await s.revisions();
    const r = await s.send("Annule", false,()=>action("project.undo",{revisionId}));
    decidePending(s.user,s.cid,{pendingId:pendingOf(r)!.id,approve:false});
    await fr(() => runAgent(r.id,getRun(r.id)!.job_id!,{reason:async()=>done}));
    expect(loadProject(s.pid).services.hours).toBe("Le lundi uniquement");
    expect((await s.tool("project.undo",{revisionId})).ok).toBe(true);
    expect(loadProject(s.pid).services.hours).toBe("Du lundi au vendredi");
    await expect(s.tool("project.undo",{revisionId})).rejects.toThrow();
  });

  it("retouche un brouillon sans le publier, refuse une lecture périmée ou une publication programmée", async () => {
    const s = await setup();
    await s.tool("posts.draft", {network:"facebook", format:"text", title:"Conseils", caption:"Ébauche"});
    const current = async()=> ((await s.tool("posts.list")).data as {id:string;version:string;caption:string}[])[0];
    const x = await current(), args = {postId:x.id,version:x.version,caption:"Trois gestes pour entretenir la laine"};
    expect((await s.tool("posts.edit",args)).ok).toBe(true);
    expect((await current()).caption).toMatch(/Trois gestes/);
    await expect(s.tool("posts.edit",args)).rejects.toThrow();
    await s.tool("project.undo",{revisionId:(await s.revisions())[0].revisionId});
    expect((await current()).caption).toBe("Ébauche");
    run("UPDATE posts SET status='scheduled' WHERE id=?",x.id);
    await expect(s.tool("posts.edit",{...args,version:(await current()).version})).rejects.toThrow();
  });

  it("déplace et restaure le nom et le dossier d'un fichier sans modifier ses octets", async () => {
    const s = await setup();
    const a = await saveAsset({ userId:s.user.id,projectId:s.pid,role:"document",origin:"upload",mime:"text/plain",name:"fiche.txt",data:Buffer.from("Essai") });
    const f = createFolder(s.pid,"Lancement",null);
    const row = ((await s.tool("files.list",{assetId:a.id})).data as {version:string}[])[0];
    expect((await s.tool("files.folders")).ok).toBe(true);
    await s.tool("files.edit",{assetId:a.id,name:"offre.txt",folderId:f.id,version:row.version});
    expect(getAsset(a.id)).toMatchObject({name:"offre.txt",folder_id:f.id});
    await s.tool("project.undo",{revisionId:(await s.revisions())[0].revisionId});
    expect(getAsset(a.id)).toMatchObject({name:a.name,folder_id:a.folder_id,version:a.version});
  });

  it("ne transforme ni une erreur ni une ancienne confirmation en validation des supports", async () => {
    const s=await setup();
    await s.tool("posts.draft",{network:"facebook",format:"text",caption:"Test"});
    const change = {module:"offre",object:"Prix",summary:"nouveau prix",verified:true};
    const log = (ok:boolean)=>noteImpact(s.pid,s.cid,"catalogue.update",{ok,summary:"",changes:[change]});
    expect(log(false)).toBe("");
    expect(dashboardOf(s.pid)?.network?.reviews).toEqual([]);
    log(true);
    const {reviewId}=dashboardOf(s.pid)!.network!.reviews[0];
    log(true);
    expect((await s.tool("project.review",{reviewId})).ok).toBe(false);
    expect((await s.tool("project.review",{reviewId:dashboardOf(s.pid)!.network!.reviews[0].reviewId})).ok).toBe(true);
    expect(dashboardOf(s.pid)!.network!.reviews).toEqual([]);
  });

  it("sépare restitution et raisonnement, refuse les tarifs absents ou plus chers", () => {
    const turn = [{role:"user",content:{text:"Mes fichiers ?"}},{role:"assistant",content:{inventoryOnly:true,actions:[{tool:"files.list"}]}},
      {role:"tool",content:{ok:true,tool:"files.list",data:[{name:"logo.png"}]}}].map((x)=>({...x,runId:"x"})) as SynaMessage[];
    expect(simpleInventory(turn,"x")?.data).toContain("logo.png");
    expect(simpleInventory(turn,"y")).toBeNull();
    turn[2].content.ok=false;
    expect(simpleInventory(turn,"x")).toBeNull();
    const rate = { inputPerM:5,outputPerM:10 };
    expect(economical(rate,{ inputPerM:2,outputPerM:8 })).toBe(true);
    expect(economical(rate,{ inputPerM:2,outputPerM:12 })).toBe(false);
    expect(economical(rate,{ inputPerM:0,outputPerM:2 })).toBe(false);
    expect(inventoryModel()).toBeNull();
  });

  it("garde une image jointe pour discuter hors de la bibliothèque, et interdit la retouche d'un autre projet", async () => {
    const s = await setup(), b = await setup();
    const sharp = (await import("sharp")).default;
    const { saveAttachment } = await import("@/lib/syna-agent/attachments");
    const data = await sharp({create:{width:96,height:96,channels:3,background:"#287463"}}).png().toBuffer();
    const file = await saveAttachment(s.user,s.cid,{type:"image/png",name:"test.png",data},true);
    expect(file.assetId).toBeNull();
    expect(file.analysis.discussion).toBe(true);
    expect((await s.tool("files.list")).data).toEqual([]);
    const media = await saveAsset({userId:s.user.id,projectId:s.pid,role:"original",origin:"upload",mime:"image/png",name:"test.png",data});
    const {fileMetadataFingerprint} = await import("@/lib/library-local-change");
    const a = {assetId:media.id,version:fileMetadataFingerprint(media),instruction:"Éclaircis le fond."};
    await expect(b.tool("images.edit",a)).rejects.toThrow();
    await expect(s.tool("images.edit",a)).rejects.toThrow();
    const t = getTool("images.edit")!;
    expect(t.estimate).toBeDefined();
    await expect(fr(()=>t.estimate!(s.ctx,a))).rejects.toThrow(/règles de l'atelier/);
    expect(one("SELECT COUNT(*) AS n FROM jobs WHERE project_id=? AND type='image.edit'",s.pid).n).toBe(0);
  });

  it("bloque une modification dépendante si la première écriture a échoué",async()=>{
    const s = await setup(), p = createProduct(s.pid,{ title:"Coffret",price:2400 });
    const first = action("catalogue.update",{productId:p.id,expectedVersion:p.version+1,fields:{price:31}});
    const second = action("posts.draft",{network:"facebook",format:"text",caption:"Coffret à 31 €"});
    await s.send("Change le prix, puis rédige une publication.",false,(n)=>n ? done : {...first,actions:[...first.actions,...second.actions]});
    expect(getProduct(s.pid,p.id).data.price).toBe(2400);
    expect(one("SELECT COUNT(*) AS n FROM posts WHERE project_id=?",s.pid).n).toBe(0);
  });

  it("relit la fiche d'un projet déjà créé et ne réinjecte pas une ancienne décision rejetée", async () => {
    const s = await setup();
    run("UPDATE projects SET created_at=? WHERE id=?", Date.now()-3600000, s.pid);
    const {remember} = await import("@/lib/projects");
    addNotes(s.cid,[{sujet:"Livraison",value:"Remise au marché"}]);
    const { journeyContext, journeyOf } = await import("@/lib/syna-agent/journey");
    const j = journeyOf(s.cid);
    expect(j.outside).toBe(true);
    expect(journeyContext(j,{fiche:ficheDuFil(s.cid,s.pid)})).toContain("Remise au marché");
    expect(dashboardOf(s.pid)?.savoir?.notes[0].sujet).toBe("Livraison");
    remember(s.pid,{ key:"syna.Provenance",value:"Détail obsolète",kind:"fact",source:"user",status:"confirmed" });
    corrigerFiche(s.pid,{type:"note",sujet:"provenance",value:null});
    expect(await projectSnapshot(s.ctx)).not.toContain("Détail obsolète");
  });

  it("restitue une liste avec le modèle économique seulement après la lecture par le modèle principal", async () => {
    const s = await setup();
    const settings = await import("@/lib/settings"), cfg = await import("@/lib/ai/config");
    const { sinaModels } = await import("@/lib/syna-agent/models");
    const { craft, strong } = sinaModels();
    const saved = settings.getJsonSetting("ai.textModels", {}), date = settings.getSetting("ai.prices.checkedAt");
    const mock = vi.spyOn(cfg,"activeProviderKey").mockReturnValue("SIMULATION");
    try {
      settings.setSetting("ai.prices.checkedAt",String(Date.now()));
      settings.setJsonSetting("ai.textModels",{[`${craft.provider}:${craft.model}`]:{enabled:true,confirmedAt:Date.now()}});
      expect(inventoryModel()).toEqual(craft);
      const calls: LlmCall[] = [];
      await s.send("Liste les fichiers.", true,(n,call)=>{
        calls.push(call);
        return n ? done : {...action("files.list"), inventoryOnly:true};
      });
      expect(calls.map(c=>c.routing?.prefer?.model)).toEqual([strong.model,craft.model]);
      expect(calls[1].history).toBeUndefined();
      expect(calls[1].reference).toBeUndefined();
      settings.setJsonSetting("ai.textModels",{[`${craft.provider}:${craft.model}`]:{enabled:false,confirmedAt:Date.now()}});
      expect(inventoryModel()).toBeNull();
    } finally {
      settings.setJsonSetting("ai.textModels",saved);
      settings.setSetting("ai.prices.checkedAt",date ?? "");
      mock.mockRestore();
    }
  });

  it("ne met en file une retouche que sur le devis et la source confirmés, sans lancer le fournisseur",async()=>{
    const s = await setup();
    const settings = await import("@/lib/settings"), cfg = await import("@/lib/ai/config");
    const { MEDIA_MODELS } = await import("@/lib/ai/media-models");
    const { remplacerModeration, accepterConditions } = await import("@/lib/atelier/service");
    const { fileMetadataFingerprint } = await import("@/lib/library-local-change");
    const saved = settings.getJsonSetting("ai.media.models",{}), date = settings.getSetting("ai.prices.checkedAt");
    const mock = vi.spyOn(cfg,"activeProviderKey").mockReturnValue("SIMULATION");
    vi.stubGlobal("fetch",vi.fn(()=>{ throw Error("Aucun appel réseau"); }));
    try {
      remplacerModeration(async()=>({results:[{flagged:false,categories:{}}]}));
      accepterConditions(s.user.id);
      settings.setSetting("ai.prices.checkedAt",String(Date.now()));
      settings.setJsonSetting("ai.media.models",Object.fromEntries(MEDIA_MODELS.map(m=>[m.provider+":"+m.model,{enabled:true,confirmedAt:Date.now()}])));
      const sharp = (await import("sharp")).default;
      const data = await sharp({create:{width:160,height:160,channels:3,background:"#287463"}}).png().toBuffer();
      const f=await saveAsset({userId:s.user.id,projectId:s.pid,role:"original",origin:"upload",mime:"image/png",name:"source.png",data});
      const a={assetId:f.id,version:fileMetadataFingerprint(f),instruction:"Éclaircis le fond."};
      const jobs=()=>one("SELECT COUNT(*) AS n FROM jobs WHERE project_id=? AND type='image.edit'",s.pid).n;
      const r=await s.send(a.instruction,false,n=>n?done:action("images.edit",a));
      const pending=pendingOf(r);
      expect(pending,JSON.stringify(lastMessages(s.cid,3).map(m=>m.content.summary))).toMatchObject({reason:"cost",tool:"images.edit"});
      expect(pending!.costMaxMicro).toBeGreaterThan(0);
      expect(jobs()).toBe(0);
      expect(JSON.stringify(lastMessages(s.cid,10))).not.toContain("approvalToken");
      const tool=getTool("images.edit")!;
      const ctx={...s.ctx,runId:r.id};
      await expect(tool.run(ctx,a)).rejects.toThrow();
      decidePending(s.user,s.cid,{pendingId:pending!.id,approve:true});
      await expect(tool.run(ctx,{...a,instruction:"Efface le fond."})).rejects.toThrow();
      expect(jobs()).toBe(0);
      await fr(()=>runAgent(r.id,getRun(r.id)!.job_id!,{reason:async()=>done}));
      expect(jobs()).toBe(1);
      expect(one("SELECT 1 FROM syna_image_quotes WHERE run_id=?",r.id)).toBeUndefined();
      expect(getAsset(f.id)?.version).toBe(f.version);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      run("UPDATE jobs SET status='cancelled' WHERE project_id=? AND status IN ('queued','running')",s.pid);
      mock.mockRestore(); vi.unstubAllGlobals(); remplacerModeration(null);
      settings.setJsonSetting("ai.media.models",saved);
      settings.setSetting("ai.prices.checkedAt",date ?? "");
    }
  });

  it("ne poste aucune réponse tardive après l’arrêt", async () => {
    const s=await setup();
    const r=submitMessage(s.user,s.cid,{requestId:id(),text:"On réfléchit ?",discussion:true});
    await fr(()=>runAgent(r.id,r.job_id!,{reason:async()=>{stopRun(s.user,s.cid);return done;}}));
    expect(getRun(r.id)?.status).toBe("cancelled");
    expect(lastMessages(s.cid,1)[0].content.kind).toBe("stopped");
  });
});
