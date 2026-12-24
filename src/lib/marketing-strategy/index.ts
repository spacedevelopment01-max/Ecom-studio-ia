import { L } from "@/lib/i18n-server";
import {stateOf} from "../preparation/store";
import {marketingResearch,researchAngles} from "./research";
import { strategyVisibilitySql, strategyContentVisible } from "./visibility";
/** Persistent project-wide angle identities and atomic activation. No supplier, payment or publishing here. */
import { createHash } from "node:crypto";
import { db, all, one, run, id, now, json, tx } from "../db";
import { loadProject } from "../projects";
import { PLANS } from "../plans";
import { projectPlan } from "../project-billing";
import { HttpError } from "../auth";
import { canonicalJSON } from "../brain/hash";
import {
  proposalAnalysis,
  inputDigest,
  GENERALIST_EXPLANATION,
  GENERALIST_EXPLANATION_EN,
  sameStrategyInputs,
} from "./proposals";
import {
  ANGLE_IDS,
  SINA_ANGLE_IDS,
  angleDeSina,
  type AngleId,
  type ActiveStrategy,
  type MarketingAngle,
  type StrategyContent,
  type StrategyImpact,
  type StrategyPreparation,
  type StrategyState,
} from "./types";
export * from "./types";
export { GENERALIST_EXPLANATION } from "./proposals";
const hash = (v: unknown) =>
  createHash("sha256").update(canonicalJSON(v)).digest("hex");
const installed = new WeakSet<object>();
function schema() {
  const d = db();
  if (installed.has(d)) return;
  d.exec(`
 CREATE TABLE IF NOT EXISTS marketing_strategy_set_history(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,angles_json TEXT NOT NULL,analysis_json TEXT NOT NULL,input_digest TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS marketing_strategy_sets(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE, angles_json TEXT NOT NULL, analysis_json TEXT NOT NULL, input_digest TEXT NOT NULL, created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS marketing_strategy_versions(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,version INTEGER NOT NULL,angle_id TEXT NOT NULL,angle_json TEXT NOT NULL,input_digest TEXT NOT NULL,activated_at INTEGER NOT NULL,UNIQUE(project_id,version));
 CREATE TABLE IF NOT EXISTS marketing_strategy_active(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,strategy_id TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS marketing_strategy_used(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,angle_id TEXT NOT NULL,first_activated_at INTEGER NOT NULL,PRIMARY KEY(project_id,angle_id));
 CREATE TABLE IF NOT EXISTS marketing_strategy_preparations(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,angle_id TEXT NOT NULL,payload TEXT NOT NULL,status TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS marketing_strategy_requests(project_id TEXT NOT NULL,idempotency_key TEXT NOT NULL,angle_id TEXT NOT NULL,strategy_id TEXT NOT NULL,PRIMARY KEY(project_id,idempotency_key));
 CREATE TABLE IF NOT EXISTS marketing_strategy_contents(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,module TEXT NOT NULL,content_id TEXT NOT NULL,strategy_id TEXT,version INTEGER,angle_id TEXT,input_digest TEXT NOT NULL,protected INTEGER NOT NULL DEFAULT 0,published INTEGER NOT NULL DEFAULT 0,scheduled INTEGER NOT NULL DEFAULT 0,content_fingerprint TEXT NOT NULL DEFAULT '',PRIMARY KEY(project_id,module,content_id));
 CREATE TABLE IF NOT EXISTS marketing_strategy_archives(project_id TEXT NOT NULL,module TEXT NOT NULL,content_id TEXT NOT NULL,replaced_by TEXT NOT NULL,PRIMARY KEY(project_id,module,content_id));
 CREATE TABLE IF NOT EXISTS marketing_strategy_staging(preparation_id TEXT NOT NULL,module TEXT NOT NULL,content_ids TEXT NOT NULL,retained_ids TEXT NOT NULL,replacements_json TEXT NOT NULL DEFAULT '[]',PRIMARY KEY(preparation_id,module));
 CREATE TABLE IF NOT EXISTS marketing_strategy_reviews(project_id TEXT NOT NULL,module TEXT NOT NULL,content_id TEXT NOT NULL,strategy_id TEXT NOT NULL,input_digest TEXT NOT NULL,content_fingerprint TEXT NOT NULL DEFAULT '',PRIMARY KEY(project_id,module,content_id,strategy_id));
 `);
  for(const table of ['marketing_strategy_contents','marketing_strategy_reviews'])if(!(d.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).some(c=>c.name==='content_fingerprint'))d.exec(`ALTER TABLE ${table} ADD COLUMN content_fingerprint TEXT NOT NULL DEFAULT ''`);
  installed.add(d);
}
function version(row: any): ActiveStrategy | null {
  return row
    ? {
        id: row.id,
        projectId: row.project_id,
        version: row.version,
        angleId: row.angle_id,
        // Un angle choisi avec SINA avant le 22 décembre 2026 gardait une copie de ses faits, ancien prix compris : elle n'est plus lue.
        angle: angleDeSina(row.angle_id) ? { ...JSON.parse(row.angle_json), proofs: [] } : JSON.parse(row.angle_json),
        inputDigest: row.input_digest,
        activatedAt: row.activated_at,
      }
    : null;
}
export function activeStrategy(projectId: string): ActiveStrategy | null {
  schema();
  return version(
    one(
      "SELECT v.* FROM marketing_strategy_active a JOIN marketing_strategy_versions v ON v.id=a.strategy_id WHERE a.project_id=?",
      projectId,
    ),
  );
}
/** Service websites have a common factual foundation, independent of communication angles. */
export function serviceStrategyProject(projectId:string):boolean {return one<{business_type:string}>('SELECT business_type FROM projects WHERE id=?',projectId)?.business_type==='services';}
/**
 * La stratégie par défaut du projet. Une entreprise de services garde son socle sans angle pour les angles d'avant ; un
 * angle choisi avec SINA (ses trois angles, ou la méthode retenue du 28 novembre 2026) est repris comme pour un client de
 * produits, limites comprises : « toute la communication se construit autour de lui ».
 */
export function defaultStrategy(projectId:string):ActiveStrategy|null {
 schema();return version(one(`SELECT v.* FROM projects p JOIN marketing_strategy_active a ON a.project_id=p.id JOIN marketing_strategy_versions v ON v.id=a.strategy_id WHERE p.id=? AND (p.business_type!='services' OR v.angle_id IN (${SINA_ANGLE_IDS.map(()=>'?').join(',')}))`,projectId,...SINA_ANGLE_IDS));
}
/** Un client de services dont l'angle actif a été choisi avec SINA : son site et sa communication le lisent comme un client de produits. */
export function serviceAvecAngleDeSina(projectId:string):boolean {
 return serviceStrategyProject(projectId)&&!!defaultStrategy(projectId);
}
/** Resolve an already explicitly authorized communication identity; never consumes another slot. */
export function communicationStrategy(projectId:string,options:{angleId?:string;strategyId?:string}={}):ActiveStrategy {
 schema();const s=options.strategyId?version(one('SELECT * FROM marketing_strategy_versions WHERE project_id=? AND id=?',projectId,options.strategyId)):options.angleId?version(one('SELECT * FROM marketing_strategy_versions WHERE project_id=? AND angle_id=? ORDER BY version DESC LIMIT 1',projectId,canonicalAngle(options.angleId))):activeStrategy(projectId);
 if(!s||!one('SELECT 1 FROM marketing_strategy_used WHERE project_id=? AND angle_id=?',projectId,s.angleId))throw new HttpError(409,L("Il manque l'angle de cette communication : à qui elle parle. Il se choisit avec SINA, dans l'onglet Angles, ou dans le menu « Angle de cette communication » quand cet écran l'affiche.", "This communication's angle is missing: who it speaks to. Choose it with SINA, in the Angles tab, or in the \"Angle for this communication\" menu when this screen shows it."),'strategy_communication_choice_required');
 quota(projectId,s.angleId);
 if(!angleDeSina(s.angleId)&&!sameStrategyInputs(s.inputDigest,loadProject(projectId)))throw new HttpError(409,L("Vos informations ont changé depuis le choix de cet angle. Revoyez l'angle dans l'onglet Angles, puis recommencez. Rien n'est perdu.", "Your information changed since you chose this angle. Review the angle in the Angles tab, then try again. Nothing is lost."),'strategy_inputs_stale');
 return s;
}
/**
 * Une entreprise de services qui a choisi de se passer d'angle : sa communication se fait sur sa marque et sa fiche, comme son
 * site. Avant, le Studio lui laissait ce choix puis refusait de préparer la moindre publication (22 décembre 2026).
 */
export const communicationSansAngle = (projectId: string): boolean => serviceStrategyProject(projectId) && !activeStrategy(projectId) && sansAngleChoisi(projectId);
/** La stratégie d'une communication ; `null` quand le client a dit s'en passer. Tant qu'il n'a rien choisi, le choix lui est demandé. */
export function strategieDeCommunication(projectId: string, options: { angleId?: string; strategyId?: string } = {}): ActiveStrategy | null {
  return !options.angleId && !options.strategyId && communicationSansAngle(projectId) ? null : communicationStrategy(projectId, options);
}
/** Il ne veut plus d'angle : celui du moment n'est plus suivi. Ses versions et l'historique restent, et ce qui est déjà créé garde le sien. */
export function retirerLAngle(projectId: string): void {
  schema();
  tx(() => {
    if (one("SELECT id FROM posts WHERE project_id=? AND status='publishing' LIMIT 1", projectId))
      throw new HttpError(409, L("Une publication est en train de partir. Il faut attendre qu'elle soit arrivée avant de changer d'angle.", "A post is being sent. Wait until it has arrived before changing angle."), "strategy_publication_in_flight");
    run("DELETE FROM marketing_strategy_active WHERE project_id=?", projectId);
  });
}
export const currentStrategyInputDigest = (projectId: string): string =>
  inputDigest(loadProject(projectId));
/** Empreinte enregistrée encore valable (règle v2 : seuls les changements de l'offre périment un angle, pas les faits). */
export const strategyInputsCurrent = (projectId: string, stored: string | null | undefined, angleId?: string | null): boolean =>
  angleDeSina(angleId) || sameStrategyInputs(stored, loadProject(projectId));
export function strategyContext(projectId: string): string {
  return strategyContextFor(activeStrategy(projectId));
}
export function strategyContextFor(s: ActiveStrategy | null): string {
  return s
    ? `\n<strategie_marketing_active version="${s.version}" id="${s.id}" angle="${s.angleId}">\n${JSON.stringify(s.angle, (_k, v) => (v === "" || (Array.isArray(v) && !v.length) ? undefined : v))}\nCette stratégie est le fil conducteur de cette création et de ses déclinaisons. La portée du moteur reste conservée : un angle de communication de services ne réécrit pas le site général. Les cibles et motivations sont des hypothèses créatives, jamais des personnes ou résultats validés. Préserver les faits, le nom, le logo, les retouches et l’identité. Varier les textes par rôle sans répéter le slogan. Aucun fait nouveau, marque externe ou humain sans autorisation.\n</strategie_marketing_active>`
    : "";
}
/**
 * Le client a choisi, avec SINA, de ne pas faire d'angle marketing (méthode retenue du 28 novembre 2026) : son site et sa
 * communication se font sur sa marque et sa fiche, sans angle actif.
 */
export function sansAngleChoisi(projectId: string): boolean {
  try { return all<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE project_id=?", projectId).some((r) => { const p = json<any>(r.state_json ?? "{}", {})?.parcours; return !!p?.sansAngle && !p?.angleChoice; }); } catch { return false; }
}
export function assertStrategyChosen(projectId: string) {
  if (!serviceStrategyProject(projectId) && !activeStrategy(projectId) && !sansAngleChoisi(projectId))
    throw new HttpError(
      409,
      L("Choisissez d'abord votre angle marketing, ou dites à SINA que vous n'en voulez pas : votre site se construit ensuite.", "First choose your marketing angle, or tell SINA you don't want one: your site is built next."),
      "strategy_choice_required",
    );
}
function canonicalAngle(value: string): AngleId {
  if (!(ANGLE_IDS as readonly string[]).includes(value) && !(SINA_ANGLE_IDS as readonly string[]).includes(value))
    throw new HttpError(
      400,
      L("Cet angle ne fait pas partie de ceux proposés pour ce projet.", "This angle isn't one of those proposed for this project."),
      "strategy_angle_unknown",
    );
  return value as AngleId;
}
function quota(projectId: string, angleId: AngleId) {
  const plan = projectPlan(projectId);
  if (!plan)
    throw new HttpError(
      402,
      "Le projet doit disposer de son forfait actif pour activer un angle.",
      "plan_required",
    );
  const used = all<{ angle_id: AngleId }>(
    "SELECT angle_id FROM marketing_strategy_used WHERE project_id=?",
    projectId,
  ).map((r) => r.angle_id)
    // Les trois angles de SINA ne sont pas comptés par forfait : le client en voit trois et peut changer d'angle principal.
    .filter((a) => !(SINA_ANGLE_IDS as readonly string[]).includes(a));
  const limit = PLANS[plan].marketingAngles;
  const active = activeStrategy(projectId);
  // No commercial reset on renewal or replacement subscription. Unspecified downgrade switching is frozen, history retained.
  if (active?.angleId === angleId) return { plan, limit, used };
  if (used.length > limit)
    throw new HttpError(
      409,
      "Votre historique d’angles et votre angle actif sont préservés. La bascule après baisse de forfait nécessite une règle commerciale validée ; aucun historique n’est effacé.",
      "strategy_plan_transition_review",
    );
  if (!used.includes(angleId) && used.length >= limit)
    throw new HttpError(
      402,
      `Ce forfait permet ${limit} angle${limit > 1 ? "s" : ""} distinct${limit > 1 ? "s" : ""} sur la durée du forfait. Le renouvellement ne remet pas ce choix à zéro.`,
      "strategy_angle_limit",
    );
  return { plan, limit, used };
}
function proposalSet(projectId:string){
 schema();const p=loadProject(projectId);
 return {p,a:proposalAnalysis(p),digest:inputDigest(p),set:one<any>('SELECT * FROM marketing_strategy_sets WHERE project_id=?',projectId)};
}
/** Reuse the sourced native preparation; this endpoint never generates local proposals or spends. */
export function proposeStrategies(projectId:string):StrategyState{
 const {p,set,digest}=proposalSet(projectId),ready=marketingResearch(p);
 if(!ready.data){const saved=getStrategyState(projectId);if(saved.angles.length)return saved;throw new HttpError(409,ready.research.message,'strategy_research_required');}
 const angles=researchAngles(ready.data,p);
 for(const old of authorizedAngles(projectId)){
  const fresh=angles.find(a=>a.id===old.id);
  if(fresh&&(fresh.audience!==old.audience||fresh.motivation!==old.motivation))throw new HttpError(409,L("Cette proposition change un angle déjà utilisé. Rien n'est remplacé ; la recherche est à refaire.", "This suggestion changes an angle already in use. Nothing is replaced; the research must be redone."),'strategy_identity_changed');
 }
 const analysis={evidence:{brief:stateOf(projectId)!.stages.brief!.data,research:ready.data},method:'sourced_ai_research',inputDigest:digest,researchDigest:ready.digest,simulation:ready.research.simulation,sources:angles.flatMap(a=>a.sources),marketSourcesVerified:!ready.research.simulation,limits:ready.data.coverage?.limits??[],recommendation:{angleId:ready.data.recommendedId,reason:ready.data.recommendation}};
 if(set?.input_digest===digest&&json<any>(set.analysis_json,{}).researchDigest===ready.digest)return getStrategyState(projectId);
 tx(()=>{
  if(inputDigest(loadProject(projectId))!==digest||marketingResearch(loadProject(projectId)).digest!==ready.digest)throw new HttpError(409,L("Le projet a changé pendant la recherche. Ce qui existait est gardé.", "The project changed during the research. What existed is kept."),'strategy_research_stale');
  const prior=one<any>('SELECT * FROM marketing_strategy_sets WHERE project_id=?',projectId);
  if(prior)run('INSERT INTO marketing_strategy_set_history VALUES(?,?,?,?,?,?)',id(),projectId,prior.angles_json,prior.analysis_json,prior.input_digest,prior.created_at);
  run('INSERT INTO marketing_strategy_sets VALUES(?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET angles_json=excluded.angles_json,analysis_json=excluded.analysis_json,input_digest=excluded.input_digest,created_at=excluded.created_at',projectId,JSON.stringify(angles),JSON.stringify(analysis),digest,now());
 });
 return getStrategyState(projectId);
}
function authorizedAngles(projectId:string):MarketingAngle[]{
 return all<{angle_json:string}>("SELECT v.angle_json FROM marketing_strategy_versions v JOIN marketing_strategy_used u ON u.project_id=v.project_id AND u.angle_id=v.angle_id WHERE v.project_id=? AND v.version=(SELECT MAX(n.version) FROM marketing_strategy_versions n WHERE n.project_id=v.project_id AND n.angle_id=v.angle_id)",projectId).map(r=>JSON.parse(r.angle_json));
}
function selectableAngle(state:StrategyState,angleId:AngleId):MarketingAngle{
 const fresh=state.angles.find(a=>a.id===angleId);if(fresh)return fresh;
 const old=all<any>('SELECT * FROM marketing_strategy_versions WHERE project_id=? AND angle_id=? ORDER BY version DESC LIMIT 1',state.projectId,angleId)[0];
 if(state.usedAngleIds.includes(angleId)&&sameStrategyInputs(old?.input_digest,loadProject(state.projectId)))return JSON.parse(old.angle_json);
 throw new HttpError(409,L("La recherche n'a pas trouvé de nouvel angle avec ces informations. Les choix d'avant sont gardés.", "The research found no new angle with this information. Your previous choices are kept."),'strategy_research_required');
}
/** Mutable native records need a content identity as well as a stable database ID. */
function contentFingerprint(projectId:string,module:string,contentId:string):string {
 const tables:Record<string,{table:string;keys:string[]}>= {
  post:{table:'posts',keys:['title','caption','hashtags','link','media','brief']},
  blog:{table:'blog_articles',keys:['title','body_html','excerpt','meta_title','meta_description']},
  campaign:{table:'campaigns',keys:['name','objective','networks','brief','plan']},
  calendar:{table:'content_plans',keys:['params','strategy']},
 };
 const def=tables[module];if(!def)return '';const row=one<Record<string,unknown>>(`SELECT * FROM ${def.table} WHERE project_id=? AND id=?`,projectId,contentId);return row?hash(Object.fromEntries(def.keys.map(k=>[k,row[k]??null]))):'';
}
function producedRows(projectId: string) {
  return all<any>(
    "SELECT * FROM marketing_strategy_contents WHERE project_id=?",
    projectId,
  );
}
/** Existing native contents are inventoried read-only: absence of a stamp is never proof of alignment. */
function nativeInventory(projectId: string): {
  module: string;
  contentId: string;
  protected: boolean;
  published: boolean;
  scheduled: boolean;
  unreviewed?: boolean;
  retainedPaths?: string[];
}[] {
  const items: {
    module: string;
    contentId: string;
    protected: boolean;
    published: boolean;
    scheduled: boolean;
    unreviewed?: boolean;
    retainedPaths?: string[];
  }[] = [];
  const add = (
    module: string,
    rows: any[],
    manual: (r: any) => boolean,
    pub: (r: any) => boolean = () => false,
    sched: (r: any) => boolean = () => false,
  ) =>
    rows.forEach((r) =>
      items.push({
        module,
        contentId: r.id,
        protected: manual(r),
        published: pub(r),
        scheduled: sched(r),
        ...(module === "theme"
          ? {
              unreviewed: !!json<any>(r.spec, {}).meta?.strategy?.retainedPaths
                ?.length,
              retainedPaths:
                json<any>(r.spec, {}).meta?.strategy?.retainedPaths ?? [],
            }
          : {}),
      }),
    );
  // User-authored upstream copy is protected independently of a theme. Its identity changes on edit.
  const manualCopy=one<{id:string;value:string}>("SELECT id,value FROM memory WHERE project_id=? AND kind='artifact' AND key='shop_copy' AND source='user'",projectId);
  if(manualCopy)items.push({module:'copy',contentId:`${manualCopy.id}:${createHash('sha256').update(manualCopy.value).digest('hex').slice(0,16)}`,protected:true,published:false,scheduled:false});
  add(
    "theme",
    all(
      "SELECT v.id,v.author,v.spec FROM projects p JOIN theme_versions v ON v.id=p.current_theme_version_id WHERE p.id=?",
      projectId,
    ),
    (r) => r.author === "user",
  );
  add(
    "asset",
    all(
      "SELECT id,origin,role FROM assets WHERE project_id=? AND kind IN ('image','video') AND deleted_at IS NULL AND status!='rejected' AND COALESCE(role,'') NOT IN ('export','original','logo','brand-board','identity-board')",
      projectId,
    ),
    (r) => r.origin === "upload",
  );
  add(
    "seo",
    all(
      `SELECT c.id,c.source FROM content_documents c WHERE c.project_id=? AND c.version=(SELECT MAX(n.version) FROM content_documents n WHERE n.project_id=c.project_id AND n.doc_key=c.doc_key AND ${strategyVisibilitySql(projectId,"seo","n.id",true)})`,
      projectId,
    ),
    (r) => r.source !== "engine",
  );
  add(
    "video",
    all(
      `SELECT c.id,c.source FROM video_documents c WHERE c.project_id=? AND c.version=(SELECT MAX(n.version) FROM video_documents n WHERE n.project_id=c.project_id AND n.doc_key=c.doc_key AND ${strategyVisibilitySql(projectId,"video","n.id",true)})`,
      projectId,
    ),
    (r) => r.source === "user",
  );
  add(
    "ad",
    all(
      `SELECT c.id,c.source FROM ad_documents c WHERE c.project_id=? AND c.version=(SELECT MAX(n.version) FROM ad_documents n WHERE n.project_id=c.project_id AND n.doc_key=c.doc_key AND ${strategyVisibilitySql(projectId,"ad","n.id",true)})`,
      projectId,
    ),
    (r) => r.source === "user",
  );
  add(
    "post",
    all(
      "SELECT id,status,approved_by FROM posts WHERE project_id=? AND status NOT IN ('cancelled','failed')",
      projectId,
    ),
    (r) => !!r.approved_by,
    (r) => r.status === "published",
    (r) => ["scheduled", "publishing"].includes(r.status),
  );
  add(
    "blog",
    all(
      "SELECT id,status FROM blog_articles WHERE project_id=? AND deleted_at IS NULL",
      projectId,
    ),
    (r) => !one("SELECT 1 FROM marketing_strategy_contents WHERE project_id=? AND module='blog' AND content_id=? AND content_fingerprint!=''",projectId,r.id),
    (r) => r.status === "published",
  );
  add(
    "campaign",
    all(
      "SELECT id,status FROM campaigns WHERE project_id=? AND status NOT IN ('cancelled','archived')",
      projectId,
    ),
    () => true,
    (r) => r.status === "active",
  );
  add(
    "calendar",
    all(
      "SELECT id FROM content_plans WHERE project_id=? AND status NOT IN ('cancelled','archived')",
      projectId,
    ),
    () => false,
  );
  return items.filter(c=>strategyContentVisible(projectId,c.module,c.contentId,true));
}
function inventory(
  projectId: string,
  target: ActiveStrategy | null = activeStrategy(projectId),
): StrategyContent[] {
  schema();
  const digest = inputDigest(loadProject(projectId)), tient = angleDeSina(target?.angleId);
  const stamped = producedRows(projectId);
  const natives = nativeInventory(projectId);
  const nativeKeys = new Set(natives.map((c) => `${c.module}:${c.contentId}`));
  // Only latest native versions, plus module records unknown to the old schema. Historical native versions remain in the ledger, not in the current impact.
  const nativeModules = new Set([
    "theme",
    "copy",
    "asset",
    "seo",
    "video",
    "ad",
    "post",
    "blog",
    "campaign",
    "calendar",
  ]);
  const rows = [
    ...natives,
    ...stamped
      .filter(
        (c) =>
          !nativeModules.has(c.module) &&
          !nativeKeys.has(`${c.module}:${c.content_id}`),
      )
      .map((c) => ({
        module: c.module,
        contentId: c.content_id,
        protected: !!c.protected,
        published: !!c.published,
        scheduled: !!c.scheduled,
      })),
  ];
  return rows.map((c) => {
    const r = stamped.find(
      (s) => s.module === c.module && s.content_id === c.contentId,
    );
    const fingerprint=contentFingerprint(projectId,c.module,c.contentId);
    const contentChanged=!!fingerprint&&!!r&&r.content_fingerprint!==fingerprint;
    const review =
      target &&
      one(
        "SELECT 1 FROM marketing_strategy_reviews r LEFT JOIN marketing_strategy_versions v ON v.id=r.strategy_id WHERE r.project_id=? AND r.module=? AND r.content_id=? AND (r.input_digest=? OR ?) AND r.content_fingerprint=? AND (r.strategy_id=? OR (v.angle_id=? AND (v.input_digest=? OR ?)))",
        projectId,
        c.module,
        c.contentId,
        digest,
        +tient,
        fingerprint,
        target.id,
        target.angleId,
        digest,
        +tient,
      );
    const unreviewed = "unreviewed" in c && !!c.unreviewed;
    const protectedUnreviewed=c.protected||!!r?.protected||contentChanged;
    const aligned =
      !unreviewed &&
      !!target &&
      ((!protectedUnreviewed && !!r && r.angle_id === target.angleId && (tient || r.input_digest === digest)) ||
        !!review);
    return {
      ...c,
      protected: c.protected || !!r?.protected || unreviewed || contentChanged,
      published: c.published || !!r?.published,
      scheduled: c.scheduled || !!r?.scheduled,
      strategyId: r?.strategy_id ?? null,
      version: r?.version ?? null,
      angleId: r?.angle_id ?? null,
      inputDigest: r?.input_digest ?? "",
      contentFingerprint:fingerprint,
      aligned,
      reason: unreviewed
        ? "protected_unreviewed"
        : aligned
          ? "aligned"
          : !r
            ? "legacy_unreviewed"
            : r.angle_id !== target?.angleId
              ? "previous_angle"
              : protectedUnreviewed&&!review?"protected_unreviewed":"project_changed",
    };
  });
}
export function getStrategyState(projectId: string): StrategyState {
  const { p, a, set, digest } = proposalSet(projectId),
    plan = projectPlan(projectId);
  const stored=json<any>(set?.analysis_json,{}),current=marketingResearch(p);
  const acquired=current.data?current:stored.method==='sourced_ai_research'&&stored.evidence?marketingResearch(p,stored.evidence):current;
  const {evidence:privateReceipt,...publicAnalysis}=stored;
  const ready=!!acquired.data&&stored.method==='sourced_ai_research'&&sameStrategyInputs(set?.input_digest,p)&&stored.researchDigest===acquired.digest;
  const angles = ready?json<MarketingAngle[]>(set.angles_json, []):[];
  const active = activeStrategy(projectId);
  const usedAngleIds = all<{ angle_id: AngleId }>(
    "SELECT angle_id FROM marketing_strategy_used WHERE project_id=? ORDER BY first_activated_at,angle_id",
    projectId,
  ).map((r) => r.angle_id);
  const pending = one<any>(
    "SELECT payload FROM marketing_strategy_preparations WHERE project_id=? AND status IN ('prepared','failed') ORDER BY created_at DESC LIMIT 1",
    projectId,
  );
  return {
    projectId,
    scope:serviceStrategyProject(projectId)?'service_communication':'project',
    offerLabel:p.product.name||p.services.services.map(s=>s.name).join(", "),
    plan,
    limit: plan ? PLANS[plan].marketingAngles : 0,
    angles,
    active,
    usedAngleIds,
    sansAngle: !active && sansAngleChoisi(projectId),
    missingQuestions: a.missingQuestions,
    recommendation: angles.length&&!a.missingQuestions.length?stored.recommendation??null:null,
    legacyAngles: ready?[]:json<MarketingAngle[]>(set?.angles_json,[]),
    authorizedAngles: authorizedAngles(projectId),
    research:{...acquired.research,...ready?{status:'ready' as const}:{}},
    generalistExplanation:
      loadProject(projectId).settings.language === "en"
        ? GENERALIST_EXPLANATION_EN
        : GENERALIST_EXPLANATION,
    analysis: {
      method:stored.method??'local_project_evidence',
      inputDigest:set?.input_digest??digest,
      sources:stored.sources??[],
      limits:stored.limits??[],
      ...publicAnalysis,
      marketSourcesVerified:ready&&stored.marketSourcesVerified===true,
      currentInputDigest: digest,
    },
    alignment: serviceStrategyProject(projectId)?[]:inventory(projectId, active),
    pending: pending ? JSON.parse(pending.payload) : null,
  };
}
function impactOf(contents: StrategyContent[]): StrategyImpact[] {
  const modules = [...new Set(contents.map((c) => c.module))];
  return modules.map((module) => {
    const rows = contents.filter((c) => c.module === module);
    return {
      module,
      total: rows.length,
      reusable: rows.filter((c) => c.aligned).length,
      protected: rows.filter((c) => c.protected).length,
      published: rows.filter((c) => c.published).length,
      scheduled: rows.filter((c) => c.scheduled).length,
      needsReview: rows.filter((c) => !c.aligned && !c.published).length,
    };
  });
}
function readPreparation(
  projectId: string,
  preparationId: string,
): StrategyPreparation {
  schema();
  const r = one<any>(
    "SELECT payload,status FROM marketing_strategy_preparations WHERE id=? AND project_id=?",
    preparationId,
    projectId,
  );
  if (!r)
    throw new HttpError(
      404,
      "Préparation stratégique introuvable pour ce projet.",
      "strategy_preparation_missing",
    );
  return { ...JSON.parse(r.payload), status: r.status };
}
export function preparationStrategy(
  projectId: string,
  preparationId: string,
): ActiveStrategy {
  const prep = readPreparation(projectId, preparationId),
    state = getStrategyState(projectId),
    angle = selectableAngle(state,prep.angleId);
  return {
    id: `draft-${prep.id}`,
    projectId,
    version:
      (one<{ v: number }>(
        "SELECT MAX(version) v FROM marketing_strategy_versions WHERE project_id=?",
        projectId,
      )?.v ?? 0) + 1,
    angleId: prep.angleId,
    angle,
    inputDigest: prep.inputDigest,
    activatedAt: 0,
  };
}
export function prepareStrategyChange(
  projectId: string,
  value: string,
): StrategyPreparation {
  const angleId = canonicalAngle(value);
  schema();
  return tx(() => {
    quota(projectId, angleId);
    const state = getStrategyState(projectId);
    if (state.missingQuestions.length)
      throw new HttpError(
        409,
        state.missingQuestions.map((q) => q.question).join(" "),
        "strategy_context_missing",
      );
    const digest = inputDigest(loadProject(projectId));
    const target: ActiveStrategy = {
      id: "pending",
      projectId,
      version: 0,
      angleId,
      angle: selectableAngle(state,angleId),
      inputDigest: digest,
      activatedAt: 0,
    };
    const contents = serviceStrategyProject(projectId)?[]:inventory(projectId, target),
      inventoryDigest = hash(contents);
    const existing = all<any>(
      "SELECT payload FROM marketing_strategy_preparations WHERE project_id=? AND angle_id=? AND status='prepared'",
      projectId,
      angleId,
    )
      .map((r) => JSON.parse(r.payload) as StrategyPreparation)
      .find(
        (p) =>
          p.inputDigest === digest &&
          p.researchDigest === target.angle.researchDigest &&
          p.baseStrategyId === (state.active?.id ?? null) &&
          p.inventoryDigest === inventoryDigest,
      );
    if (existing) return existing;
    const p: StrategyPreparation = {
      researchDigest: target.angle.researchDigest,
      scope:serviceStrategyProject(projectId)?"service_communication":"project",
      id: id(),
      projectId,
      angleId,
      inputDigest: digest,
      baseStrategyId: state.active?.id ?? null,
      inventoryDigest,
      status: "prepared",
      impact: impactOf(contents),
      contents,
      createdAt: now(),
      cost: {
        localPercent: 0,
        paidWork: "none_authorized",
        explanation:
          "Préparation locale sans dépense ni remplacement. Les générations manquantes nécessitent leur devis et votre consentement existants ; aucune régénération automatique.",
      },
    };
    run(
      "INSERT INTO marketing_strategy_preparations VALUES(?,?,?,?,?,?)",
      p.id,
      projectId,
      angleId,
      JSON.stringify(p),
      "prepared",
      p.createdAt,
    );
    return p;
  });
}
/** Resolve native versions by ownership, including inactive staged versions; deleted assets cannot be blessed. */
function contentExists(
  projectId: string,
  module: string,
  contentId: string,
): boolean {
  if(module === "copy")return nativeInventory(projectId).some(c=>c.module===module&&c.contentId===contentId);
  const tables: Record<string, string> = {
    theme: "theme_versions",
    asset: "assets",
    seo: "content_documents",
    video: "video_documents",
    ad: "ad_documents",
    post: "posts",
    blog: "blog_articles",
    campaign: "campaigns",
    calendar: "content_plans",
  };
  const table = tables[module];
  return table
    ? !!one(
        `SELECT id FROM ${table} WHERE project_id=? AND id=?${module === "asset" || module === "blog" ? " AND deleted_at IS NULL" : ""}`,
        projectId,
        contentId,
      )
    : !!one(
        "SELECT 1 FROM marketing_strategy_contents WHERE project_id=? AND module=? AND content_id=?",
        projectId,
        module,
        contentId,
      );
}
/** Stage complete, checked module output IDs. Retaining engine output is an explicit choice, never a claim of alignment. */
export function stageStrategyModule(
  projectId: string,
  preparationId: string,
  module: string,
  options: {
    contentIds: string[];
    retainedContentIds?: string[];
    replacements?: { oldId: string; newId: string }[];
  },
) {
  if(serviceStrategyProject(projectId))throw new HttpError(409,L("Chaque contenu garde l'angle avec lequel il a été fait : rien n'est remplacé d'un coup.", "Each piece of content keeps the angle it was made with: nothing is replaced all at once."),'strategy_service_no_global_revision');
  schema();
  const prep = readPreparation(projectId, preparationId);
  if (prep.status !== "prepared")
    throw new HttpError(
      409,
      "Cette préparation n’est plus ouverte.",
      "strategy_preparation_closed",
    );
  const target = preparationStrategy(projectId, preparationId);
  if (options.contentIds.some((cid) => !contentExists(projectId, module, cid)))
    throw new HttpError(
      404,
      L("Une des versions préparées n'appartient pas à ce projet.", "One of the prepared versions doesn't belong to this project."),
      "strategy_content_missing",
    );
  for(const cid of options.contentIds){const before=prep.contents.find(c=>c.module===module&&c.contentId===cid);if(before?.contentFingerprint&&before.contentFingerprint!==contentFingerprint(projectId,module,cid))throw new HttpError(409,L("Ce contenu a changé entre-temps. Il faut le relire avant de le confirmer.", "This content changed in the meantime. Review it before confirming it."),'strategy_content_changed');}
  const retained = options.retainedContentIds ?? [];
  if (
    retained.some(
      (cid) =>
        !prep.contents.some((c) => c.module === module && c.contentId === cid),
    )
  )
    throw new HttpError(
      400,
      "Conservation hors de l’inventaire confirmé.",
      "strategy_retention_invalid",
    );
  const replacements = options.replacements ?? [];
  if (
    replacements.some(
      (r) =>
        !prep.contents.some(
          (c) => c.module === module && c.contentId === r.oldId,
        ) || !options.contentIds.includes(r.newId),
    )
  )
    throw new HttpError(
      400,
      "Chaque remplacement doit relier une ancienne version inventoriée à une nouvelle version vérifiée.",
      "strategy_replacement_invalid",
    );
  const previous = one<any>(
    "SELECT * FROM marketing_strategy_staging WHERE preparation_id=? AND module=?",
    preparationId,
    module,
  );
  const priorIds = json<string[]>(previous?.content_ids, []),
    priorRetained = json<string[]>(previous?.retained_ids, []),
    priorReplacements = json<{ oldId: string; newId: string }[]>(
      previous?.replacements_json,
      [],
    );
  run(
    "INSERT OR REPLACE INTO marketing_strategy_staging VALUES(?,?,?,?,?)",
    preparationId,
    module,
    JSON.stringify([
      ...new Set([
        ...priorIds.filter((cid) => !retained.includes(cid)),
        ...options.contentIds,
      ]),
    ]),
    JSON.stringify([
      ...new Set([
        ...priorRetained.filter((cid) => !options.contentIds.includes(cid)),
        ...retained,
      ]),
    ]),
    JSON.stringify([
      ...priorReplacements.filter(
        (r) => !replacements.some((n) => n.oldId === r.oldId),
      ),
      ...replacements,
    ]),
  );
  return {
    ...target,
    module,
    contentIds: options.contentIds,
    retainedContentIds: retained,
  };
}
export function failStrategyPreparation(
  projectId: string,
  preparationId: string,
  reason: string,
) {
  const prep = readPreparation(projectId, preparationId);
  if (prep.status === "activated")
    throw new HttpError(
      409,
      "La stratégie est déjà activée.",
      "strategy_preparation_closed",
    );
  run(
    "UPDATE marketing_strategy_preparations SET status=?,payload=? WHERE id=? AND project_id=?",
    "failed",
    JSON.stringify({ ...prep, status: "failed", failure: reason }),
    preparationId,
    projectId,
  );
}
export function activateStrategy(
  projectId: string,
  options: {
    angleId: string;
    preparationId: string;
    idempotencyKey: string;
    confirmed: true;
    retainUnaligned?: boolean;
    commitPrepared?: (strategy: ActiveStrategy) => void;
  },
): ActiveStrategy {
  schema();
  if (options.confirmed !== true || !options.idempotencyKey?.trim())
    throw new HttpError(
      400,
      "Votre confirmation explicite et une clé de reprise sont nécessaires.",
      "strategy_confirmation_required",
    );
  const angleId = canonicalAngle(options.angleId);
  return tx(() => {
    const prior = one<any>(
      "SELECT * FROM marketing_strategy_requests WHERE project_id=? AND idempotency_key=?",
      projectId,
      options.idempotencyKey,
    );
    if (prior) {
      if (prior.angle_id !== angleId)
        throw new HttpError(
          409,
          "Cette clé de reprise correspond à un autre angle.",
          "strategy_idempotency_conflict",
        );
      return version(
        one(
          "SELECT * FROM marketing_strategy_versions WHERE id=?",
          prior.strategy_id,
        ),
      )!;
    }
    quota(projectId, angleId);
    if (
      !serviceStrategyProject(projectId) && one(
        "SELECT id FROM posts WHERE project_id=? AND status='publishing' LIMIT 1",
        projectId,
      )
    )
      throw new HttpError(
        409,
        "Une publication est en cours d’envoi. Attendez son résultat avant de changer de stratégie.",
        "strategy_publication_in_flight",
      );
    const prep = readPreparation(projectId, options.preparationId);
    if (prep.angleId !== angleId)
      throw new HttpError(
        409,
        "La préparation correspond à un autre angle.",
        "strategy_preparation_conflict",
      );
    if (prep.status === "activated") {
      const saved = activeStrategy(projectId);
      if (
        saved?.angleId === angleId &&
        saved.inputDigest === prep.inputDigest
      ) {
        run(
          "INSERT INTO marketing_strategy_requests VALUES(?,?,?,?)",
          projectId,
          options.idempotencyKey,
          angleId,
          saved.id,
        );
        return saved;
      }
    }
    if (prep.status !== "prepared")
      throw new HttpError(
        409,
        "La préparation a échoué ou est déjà clôturée ; reprenez sa vérification.",
        "strategy_preparation_closed",
      );
    const current = activeStrategy(projectId);
    if((prep.scope??'project')!==(serviceStrategyProject(projectId)?'service_communication':'project'))throw new HttpError(409,L("Le projet a changé entre-temps : ce choix est à refaire. Rien n'est remplacé.", "The project changed in the meantime: this choice must be made again. Nothing is replaced."),'strategy_preparation_stale');
    if (
      prep.researchDigest !== selectableAngle(getStrategyState(projectId),angleId).researchDigest ||
      !sameStrategyInputs(prep.inputDigest, loadProject(projectId)) ||
      prep.baseStrategyId !== (current?.id ?? null)
    )
      throw new HttpError(
        409,
        "Le projet ou l’angle actif a changé depuis la préparation. Actualisez l’impact avant confirmation.",
        "strategy_preparation_stale",
      );
    if(one("SELECT 1 FROM sqlite_master WHERE name='marketing_strategy_bundles'")&&one("SELECT 1 FROM marketing_strategy_bundles b JOIN jobs j ON j.id=b.job_id WHERE b.project_id=? AND b.preparation_id=? AND j.status IN ('queued','running','paused','blocked')",projectId,options.preparationId))throw new HttpError(409,L("Les nouvelles versions se préparent encore. Celles d'avant restent en place.", "The new versions are still being prepared. The previous ones stay in place."),'strategy_revision_in_flight');
    const stages = all<any>(
      "SELECT * FROM marketing_strategy_staging WHERE preparation_id=?",
      prep.id,
    ).map((r) => ({
      module: r.module,
      contentIds: json<string[]>(r.content_ids, []),
      retainedIds: json<string[]>(r.retained_ids, []),
      replacements: json<{ oldId: string; newId: string }[]>(
        r.replacements_json,
        [],
      ),
    }));
    if (
      stages.some((stage) =>
        stage.contentIds.some(
          (cid) => !contentExists(projectId, stage.module, cid),
        ),
      )
    )
      throw new HttpError(
        409,
        "Une version préparée manque ou a été supprimée ; la stratégie précédente est conservée.",
        "strategy_staged_content_missing",
      );
    const target = preparationStrategy(projectId, prep.id);
    const freshInventory = serviceStrategyProject(projectId)?[]:inventory(projectId, target);
    if(freshInventory.some(c=>{const before=prep.contents.find(old=>old.module===c.module&&old.contentId===c.contentId);return before&&before.contentFingerprint!==c.contentFingerprint;}))throw new HttpError(409,L("Un contenu a été retouché pendant la préparation. Tout est gardé ; il faut recharger la page et le relire.", "A piece of content was edited during the preparation. Everything is kept; reload the page and review it."),'strategy_content_changed');
    const concurrent = freshInventory.filter(
      (c) =>
        !prep.contents.some(
          (old) => old.module === c.module && old.contentId === c.contentId,
        ) &&
        !stages.some(
          (s) => s.module === c.module && s.contentIds.includes(c.contentId),
        ),
    );
    if (concurrent.length)
      throw new HttpError(
        409,
        "De nouveaux contenus sont apparus pendant la préparation ; actualisez l’inventaire avant activation.",
        "strategy_inventory_stale",
      );
    const uncovered = prep.contents.filter(
      (c) =>
        !c.aligned &&
        !c.published &&
        !(
          (c.protected && options.retainUnaligned) ||
          stages.some(
            (s) =>
              s.module === c.module &&
              (s.contentIds.includes(c.contentId) ||
                s.retainedIds.includes(c.contentId) ||
                s.replacements.some(
                  (r) =>
                    r.oldId === c.contentId && s.contentIds.includes(r.newId),
                )),
          )
        ),
    );
    if (uncovered.length)
      throw new HttpError(
        409,
        L(`Avant de changer d'angle, dites ce que deviennent vos contenus : à refaire ou à garder (${[...new Set(uncovered.map((c) => c.module))].join(", ")}). L'angle actuel reste en place.`, `Before changing angle, say what happens to your content: redo or keep (${[...new Set(uncovered.map((c) => c.module))].join(", ")}). The current angle stays in place.`),
        "strategy_modules_unprepared",
      );
    const candidate = preparationStrategy(projectId, prep.id);
    const active: ActiveStrategy =
      current?.angleId === angleId &&
      current.inputDigest === candidate.inputDigest &&
      hash(current.angle) === hash(candidate.angle)
        ? current
        : { ...candidate, id: `strategy-${id()}`, activatedAt: now() };
    // The synchronous commit only moves pointers to already saved/acquired module versions. A thrown error rolls everything back.
    options.commitPrepared?.(active);
    if (active !== current)
      run(
        "INSERT INTO marketing_strategy_versions VALUES(?,?,?,?,?,?,?)",
        active.id,
        projectId,
        active.version,
        angleId,
        JSON.stringify(active.angle),
        active.inputDigest,
        active.activatedAt,
      );
    run(
      "INSERT OR IGNORE INTO marketing_strategy_used VALUES(?,?,?)",
      projectId,
      angleId,
      now(),
    );
    run(
      "INSERT OR REPLACE INTO marketing_strategy_active VALUES(?,?)",
      projectId,
      active.id,
    );
    run(
      "UPDATE marketing_strategy_contents SET strategy_id=?,version=? WHERE project_id=? AND strategy_id=? AND EXISTS (SELECT 1 FROM marketing_strategy_staging staged, json_each(staged.content_ids) ids WHERE staged.preparation_id=? AND staged.module=marketing_strategy_contents.module AND ids.value=marketing_strategy_contents.content_id)",
      active.id,
      active.version,
      projectId,
      `draft-${prep.id}`,
      prep.id,
    );
    // Replacement archives are preserved and explicitly readable, but no longer offered as current output.
    for(const stage of stages){
      for(const replacement of stage.replacements)if(replacement.oldId!==replacement.newId)run('INSERT OR REPLACE INTO marketing_strategy_archives VALUES(?,?,?,?)',projectId,stage.module,replacement.oldId,replacement.newId);
      for(const cid of stage.contentIds)run('DELETE FROM marketing_strategy_archives WHERE project_id=? AND module=? AND content_id=?',projectId,stage.module,cid);
    }
    // A→B→A makes previously acquired, semantically compatible A versions available again, without relabelling them.
    run('DELETE FROM marketing_strategy_archives WHERE project_id=? AND EXISTS (SELECT 1 FROM marketing_strategy_contents c WHERE c.project_id=marketing_strategy_archives.project_id AND c.module=marketing_strategy_archives.module AND c.content_id=marketing_strategy_archives.content_id AND c.angle_id=? AND c.input_digest=?)',projectId,active.angleId,active.inputDigest);
    for (const scheduled of prep.contents.filter(
      (c) => c.module === "post" && c.scheduled && !c.aligned,
    )) {
      const checked = stages.some(
        (s) =>
          s.module === "post" && s.contentIds.includes(scheduled.contentId),
      );
      if (!checked)
        run(
          "UPDATE posts SET status='review',error=?,updated_at=? WHERE id=? AND project_id=? AND status='scheduled'",
          "Stratégie modifiée : adaptez cette publication ou confirmez sa compatibilité avant de reprogrammer.",
          now(),
          scheduled.contentId,
          projectId,
        );
    }
    for (const stage of stages)
      for (const cid of stage.contentIds) {
        run(
          "INSERT OR REPLACE INTO marketing_strategy_reviews (project_id,module,content_id,strategy_id,input_digest,content_fingerprint) VALUES(?,?,?,?,?,?)",
          projectId,
          stage.module,
          cid,
          active.id,
          active.inputDigest,
          contentFingerprint(projectId,stage.module,cid),
        );
      }
    run(
      "INSERT INTO marketing_strategy_requests VALUES(?,?,?,?)",
      projectId,
      options.idempotencyKey,
      angleId,
      active.id,
    );
    run(
      "UPDATE marketing_strategy_preparations SET status=? WHERE id=?",
      "activated",
      prep.id,
    );
    return active;
  });
}
/**
 * L'angle choisi par le client dans le fil de SINA (lot 3) devient l'angle actif du projet. L'angle vient de la chaîne
 * de SINA (trois stratèges, un juge), pas de la recherche de l'ancienne préparation : il est enregistré tel quel, comme
 * une nouvelle version. Aucun nombre d'angles par forfait ici : le client voit trois angles et en choisit un.
 */
export function activateSinaAngle(projectId: string, angle: MarketingAngle, idempotencyKey: string): ActiveStrategy {
  schema();
  if (!(SINA_ANGLE_IDS as readonly string[]).includes(angle.id) || !idempotencyKey.trim())
    throw new HttpError(400, L("Cet angle ne fait pas partie de ceux du projet.", "This angle isn't one of the project's."), "strategy_angle_unknown");
  return tx(() => {
    const prior = one<any>("SELECT * FROM marketing_strategy_requests WHERE project_id=? AND idempotency_key=?", projectId, idempotencyKey);
    if (prior) return version(one("SELECT * FROM marketing_strategy_versions WHERE id=?", prior.strategy_id))!;
    if (one("SELECT id FROM posts WHERE project_id=? AND status='publishing' LIMIT 1", projectId))
      throw new HttpError(409, L("Une publication est en train de partir. Il faut attendre qu'elle soit arrivée avant de changer d'angle.", "A post is being sent. Wait until it has arrived before changing angle."), "strategy_publication_in_flight");
    const current = activeStrategy(projectId), digest = inputDigest(loadProject(projectId));
    const active: ActiveStrategy = current && current.angleId === angle.id && current.inputDigest === digest && hash(current.angle) === hash(angle)
      ? current
      : { id: `strategy-${id()}`, projectId, version: (one<{ v: number }>("SELECT MAX(version) v FROM marketing_strategy_versions WHERE project_id=?", projectId)?.v ?? 0) + 1, angleId: angle.id, angle, inputDigest: digest, activatedAt: now() };
    if (active !== current) run("INSERT INTO marketing_strategy_versions VALUES(?,?,?,?,?,?,?)", active.id, projectId, active.version, active.angleId, JSON.stringify(active.angle), active.inputDigest, active.activatedAt);
    run("INSERT OR IGNORE INTO marketing_strategy_used VALUES(?,?,?)", projectId, active.angleId, now());
    run("INSERT OR REPLACE INTO marketing_strategy_active VALUES(?,?)", projectId, active.id);
    run("INSERT INTO marketing_strategy_requests VALUES(?,?,?,?)", projectId, idempotencyKey, active.angleId, active.id);
    return active;
  });
}
export function recordStrategyContent(
  projectId: string,
  module: string,
  contentId: string,
  options: {
    strategy?: Pick<
      ActiveStrategy,
      "id" | "version" | "angleId" | "inputDigest"
    > | null;
    protected?: boolean;
    published?: boolean;
    scheduled?: boolean;
  } = {},
) {
  schema();
  const s = Object.hasOwn(options, "strategy")
    ? options.strategy
    : defaultStrategy(projectId);
  run(
    "INSERT OR REPLACE INTO marketing_strategy_contents (project_id,module,content_id,strategy_id,version,angle_id,input_digest,protected,published,scheduled,content_fingerprint) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    projectId,
    module,
    contentId,
    s?.id ?? null,
    s?.version ?? null,
    s?.angleId ?? null,
    s?.inputDigest ?? "",
    options.protected ? 1 : 0,
    options.published ? 1 : 0,
    options.scheduled ? 1 : 0,
    contentFingerprint(projectId,module,contentId),
  );
  return s ?? null;
}
/** L'angle auquel une communication se compare. `libre` : validée avant tout choix d'angle, elle n'en dépend pas. */
function angleDeReference(projectId:string,module:string,contentId:string,publish:boolean):ActiveStrategy|null|'libre' {
  if(serviceStrategyProject(projectId)){
   const row=one<{strategy_id:string|null}>('SELECT strategy_id FROM marketing_strategy_contents WHERE project_id=? AND module=? AND content_id=?',projectId,module,contentId);
   if(!row?.strategy_id&&module==='post'&&publish){
    const legacy=one<{created_at:number;engine:string;approved_at:number|null;approved_hash:string|null;content_hash:string|null}>('SELECT created_at,engine,approved_at,approved_hash,content_hash FROM posts WHERE project_id=? AND id=?',projectId,contentId);
    const first=one<{at:number|null}>('SELECT MIN(first_activated_at) at FROM marketing_strategy_used WHERE project_id=?',projectId)?.at;
    // Existing approvals are not retroactively invalidated by introducing campaign angles.
    // The native scheduler still verifies the real content hash, rights, claims and media before sending.
    if(legacy?.approved_at&&(legacy.engine!=='v2'||legacy.approved_hash&&legacy.approved_hash===legacy.content_hash)&&(!first||legacy.created_at<first))return 'libre';
   }
   // Créée sans angle, à sa demande : elle n'en dépend pas, tant qu'il n'en choisit pas un.
   if(row&&!row.strategy_id&&communicationSansAngle(projectId))return 'libre';
   if(!row?.strategy_id)throw new HttpError(409,L("Cette publication a été faite pour un ancien angle. Il faut la relire et dire qu'elle convient encore avant de l'utiliser.", "This post was made for an old angle. Review it and confirm it still suits before using it."),'strategy_content_unaligned');
   return communicationStrategy(projectId,{strategyId:row.strategy_id});
  }
  return activeStrategy(projectId);
}
export function assertContentAlignment(
  projectId: string,
  module: string,
  contentId: string,
  options:{operation?:"generation"|"publish"}={},
) {
  schema();
  const active = angleDeReference(projectId,module,contentId,options.operation==='publish');
  if (!active || active === 'libre') return;
  const content = inventory(projectId, active).find(
    (c) => c.module === module && c.contentId === contentId,
  );
  if (!content?.aligned)
    throw new HttpError(
      409,
      "Ce contenu relève d’un ancien angle ou n’a pas été vérifié. Adaptez-le ou confirmez sa compatibilité avec la stratégie active avant l’envoi.",
      "strategy_content_unaligned",
    );
}

export type HorsAngle = { /** Le nom de l'angle avec lequel elle a été créée, s'il est connu. */ depuis: string | null; /** L'angle lui-même est à revoir avant de pouvoir confirmer. */ angleARevoir: boolean };
/**
 * Les publications déjà validées que l'envoi refuserait parce que l'angle ou les informations ont changé depuis (la même
 * règle que `assertContentAlignment`), et celles qu'il a déjà retenues. Le client dit lui-même si elles conviennent toujours.
 */
export function publicationsHorsAngle(projectId: string, seule?: string): Map<string, HorsAngle> {
  schema();
  const out = new Map<string, HorsAngle>(), actif = activeStrategy(projectId);
  if (!actif) return out;
  const posts = all<{ id: string; nom: string | null }>("SELECT p.id, json_extract(v.angle_json,'$.title') nom FROM posts p LEFT JOIN marketing_strategy_contents c ON c.project_id=p.project_id AND c.module='post' AND c.content_id=p.id LEFT JOIN marketing_strategy_versions v ON v.id=c.strategy_id WHERE p.project_id=? AND (p.status IN ('approved','scheduled','paused') OR (p.status='review' AND p.approved_at IS NOT NULL AND p.approved_hash IS NULL AND p.error IS NOT NULL)) AND (? IS NULL OR p.id=?)", projectId, seule ?? null, seule ?? null);
  if (!posts.length) return out;
  let angleARevoir = false;
  if (serviceStrategyProject(projectId)) try { communicationStrategy(projectId); } catch { angleARevoir = true; }
  const lus = new Map<string, Map<string, boolean>>();
  for (const x of posts) {
    let convient = false;
    try {
      const s = angleDeReference(projectId, "post", x.id, true);
      if (!s || s === "libre") continue;
      if (!lus.has(s.id)) lus.set(s.id, new Map(inventory(projectId, s).filter((c) => c.module === "post").map((c) => [c.contentId, c.aligned])));
      convient = lus.get(s.id)!.get(x.id) ?? false;
    } catch { /* L'envoi la refuserait : elle est à confirmer. */ }
    if (!convient) out.set(x.id, { depuis: x.nom, angleARevoir });
  }
  return out;
}
/**
 * « Elle convient toujours » : relue par le client avec l'angle et les informations d'aujourd'hui. L'angle de départ et les
 * relectures d'avant restent enregistrés. Ne valide rien, ne programme rien, n'envoie rien.
 */
export function confirmerPublication(projectId: string, postId: string): void {
  schema();
  if (!contentExists(projectId, "post", postId)) throw new HttpError(404, L("Ce contenu n'est plus là.", "This content is gone."));
  const s = serviceStrategyProject(projectId) ? strategieDeCommunication(projectId) : activeStrategy(projectId);
  if (!s) { if (serviceStrategyProject(projectId)) recordStrategyContent(projectId, "post", postId, { strategy: null, protected: true }); return; }
  if (serviceStrategyProject(projectId)) recordStrategyContent(projectId, "post", postId, { strategy: s, protected: true });
  run("INSERT OR REPLACE INTO marketing_strategy_reviews VALUES(?,?,?,?,?,?)", projectId, "post", postId, s.id, serviceStrategyProject(projectId) ? s.inputDigest : currentStrategyInputDigest(projectId), contentFingerprint(projectId, "post", postId));
}

/** Recheck angle rights and facts before a preparation can spend or acquire more work. */
export function assertStrategyPreparationCurrent(projectId:string,preparationId:string){
 schema();const prep=readPreparation(projectId,preparationId);quota(projectId,prep.angleId);
 if((prep.scope??'project')!==(serviceStrategyProject(projectId)?'service_communication':'project'))throw new HttpError(409,L("Le projet a changé entre-temps : ce choix est à refaire.", "The project changed in the meantime: this choice must be made again."),'strategy_preparation_stale');
 if(prep.status!=='prepared')throw new HttpError(409,L("Ce choix est déjà fait.", "This choice is already made."),'strategy_preparation_closed');
 if(!sameStrategyInputs(prep.inputDigest,loadProject(projectId))||prep.baseStrategyId!==(activeStrategy(projectId)?.id??null))throw new HttpError(409,L("Le projet ou son angle a changé entre-temps : ce choix est à refaire. Rien n'est lancé.", "The project or its angle changed in the meantime: this choice must be made again. Nothing was started."),'strategy_preparation_stale');
 return prep;
}

export function reviewServiceCommunication(projectId:string,module:string,contentId:string,angleId?:string){
 if(!serviceStrategyProject(projectId)){
  // Boutique : valider une publication après l'avoir relue vaut pour l'angle du moment. Sans cette trace, une publication
  // retenue parce qu'elle datait de l'ancien angle ne pouvait plus jamais partir, même revalidée (22 décembre 2026).
  if(module==='post'&&contentExists(projectId,module,contentId))confirmerPublication(projectId,contentId);
  return;
 }
 schema();const row=one<{strategy_id:string|null}>('SELECT strategy_id FROM marketing_strategy_contents WHERE project_id=? AND module=? AND content_id=?',projectId,module,contentId);
 const s=strategieDeCommunication(projectId,row?.strategy_id?{strategyId:row.strategy_id}:{angleId});
 if(!s){if(!contentExists(projectId,module,contentId))throw new HttpError(404,L("Ce contenu n'est plus là.", "This content is gone."));recordStrategyContent(projectId,module,contentId,{strategy:null,protected:true});return;}
 if(module==='post'){
  const media=one<{media:string}>('SELECT media FROM posts WHERE project_id=? AND id=?',projectId,contentId);
  for(const aid of json<string[]>(media?.media??'[]',[])){const asset=one<{angle_id:string|null;input_digest:string}>("SELECT angle_id,input_digest FROM marketing_strategy_contents WHERE project_id=? AND module='asset' AND content_id=?",projectId,aid);if(asset?.angle_id&&(asset.angle_id!==s.angleId||!angleDeSina(s.angleId)&&asset.input_digest!==s.inputDigest))throw new HttpError(409,L("L'image de cette publication a été faite pour un autre angle, ou avec d'anciennes informations. Il faut la refaire ou en choisir une autre avant de valider.", "This post's image was made for another angle, or with old information. Redo it or choose another one before approving."),'strategy_media_unaligned');}
 }

 if(!contentExists(projectId,module,contentId))throw new HttpError(404,L("Ce contenu n'est plus là.", "This content is gone."));
 if(!row?.strategy_id)recordStrategyContent(projectId,module,contentId,{strategy:s,protected:true});
 run('INSERT OR REPLACE INTO marketing_strategy_reviews VALUES(?,?,?,?,?,?)',projectId,module,contentId,s.id,s.inputDigest,contentFingerprint(projectId,module,contentId));
}

/** Compatibility of the actual source delivered into a prepared theme, including explicit draft review. */
export function strategySourceCompatible(projectId:string,module:string,contentId:string,target:ActiveStrategy):boolean {
 schema();const c=one<any>('SELECT * FROM marketing_strategy_contents WHERE project_id=? AND module=? AND content_id=?',projectId,module,contentId);
 const fingerprint=contentFingerprint(projectId,module,contentId);
 if(c&&!c.protected&&c.content_fingerprint===fingerprint&&c.angle_id===target.angleId&&(angleDeSina(target.angleId)||c.input_digest===target.inputDigest))return true;
 if(one('SELECT 1 FROM marketing_strategy_reviews r LEFT JOIN marketing_strategy_versions v ON v.id=r.strategy_id WHERE r.project_id=? AND r.module=? AND r.content_id=? AND (r.input_digest=? OR ?) AND r.content_fingerprint=? AND (r.strategy_id=? OR (v.angle_id=? AND (v.input_digest=? OR ?)))',projectId,module,contentId,target.inputDigest,+angleDeSina(target.angleId),fingerprint,target.id,target.angleId,target.inputDigest,+angleDeSina(target.angleId)))return true;
 if(target.id.startsWith('draft-')){
  const prep=assertStrategyPreparationCurrent(projectId,target.id.slice(6));
  const before=prep.contents.find(c=>c.module===module&&c.contentId===contentId);
  if(before?.contentFingerprint===fingerprint&&one('SELECT 1 FROM marketing_strategy_staging s,json_each(s.content_ids) ids WHERE s.preparation_id=? AND s.module=? AND ids.value=?',prep.id,module,contentId))return true;
 }
 return false;
}
