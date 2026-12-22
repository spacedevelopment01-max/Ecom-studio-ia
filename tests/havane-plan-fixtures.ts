/**
 * La base réelle de l'essai des publications (Havane, angle « L'appartenance » choisi, 29 novembre 2026), rechargée sans
 * appel : projet, fil (parcours et fiche), mémoire (dossier des angles), stratégie active, réglages non secrets (tarifs,
 * modèles de texte). Copie : tests/fixtures/havane-plan-publications/donnees-du-plan.json (les identifiants de modèles y
 * sont remplacés par « {modele-des-angles} », le modèle de la chaîne des angles lu dans le code).
 */
import fs from "node:fs";
import path from "node:path";

export const HAVANE = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/havane-plan-publications/donnees-du-plan.json"), "utf8"));

/** Le modèle de la chaîne des angles (fournisseur:modèle), à la place de « {modele-des-angles} ». */
async function modeleDesAngles(): Promise<string> {
  const { ANGLES_V2_MODELS } = await import("@/lib/syna-agent/models");
  return `${ANGLES_V2_MODELS.creation.provider}:${ANGLES_V2_MODELS.creation.model}`;
}
const remplace = (v: unknown, m: string): unknown => JSON.parse(JSON.stringify(v).replaceAll("openai:{modele-des-angles}", m).replaceAll("{modele-des-angles}", m.split(":")[1]));

/** Les réglages de la base réelle (tarifs, modèles de texte, réglages de SINA). */
export async function reglagesDeHavane() {
  const { setJsonSetting } = await import("@/lib/settings");
  const m = await modeleDesAngles();
  for (const r of HAVANE.reglages) setJsonSetting(r.key, remplace(r.value, m));
}

/**
 * Le change du Studio (euros pour un dollar) le jour de l'essai, le 29 novembre 2026 : la base réelle n'en avait pas d'autre.
 * Il vaut 0,929887 depuis le 15 décembre 2026 (`USD_TO_EUR_REFERENCE`). Un montant RELEVÉ ce jour-là se recalcule à ce
 * change, au micro-euro près ; tout le reste (chaque appel part sous son plafond) se vérifie au change en vigueur.
 */
export const CHANGE_DU_JOUR_DE_L_ESSAI = 0.86;
export async function auChangeDuJourDeLEssai<R>(fn: () => R | Promise<R>): Promise<R> {
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  setJsonSetting("billing.usdToEur", CHANGE_DU_JOUR_DE_L_ESSAI);
  try { return await fn(); } finally { setSetting("billing.usdToEur", null); }
}

/**
 * Havane dans la base des tests. `enrichir` : la même fiche portée à la taille maximale que la consigne de la stratégie
 * permet (angles-v2/communication.ts : 12 affirmations confirmées, la stratégie au plus long de chaque champ).
 */
export async function chargerHavane(o: { enrichir?: boolean; sansAngle?: boolean } = {}) {
  const { run, id, now } = await import("@/lib/db");
  const { account } = await import("./conversation209-fixtures");
  const { remember } = await import("@/lib/projects");
  const MS = await import("@/lib/marketing-strategy");
  await reglagesDeHavane();
  const m = await modeleDesAngles();
  const u = await account();
  const P = HAVANE.projet, pid = id();
  run("INSERT INTO projects(id,user_id,name,platform,product_json,brand_json,strategy_json,settings_json,business_type,store_type,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
    pid, u.id, P.name, P.platform, JSON.stringify(P.product_json), JSON.stringify(P.brand_json), JSON.stringify(P.strategy_json), JSON.stringify(P.settings_json), P.business_type, P.store_type, now(), now());
  run("UPDATE subscriptions SET project_id=? WHERE user_id=?", pid, u.id);
  const parcours = structuredClone(HAVANE.parcours);
  const memoire = remplace(HAVANE.memoire, m) as { key: string; kind: string; value: any; status: string }[];
  if (o.enrichir) enrichir(parcours, memoire);
  // Sans angle (son choix, méthode du 28 novembre 2026) : aucune stratégie active, les publications parlent de sa marque.
  if (o.sansAngle) { delete parcours.angleChoice; parcours.sansAngle = true; }
  const cid = id();
  run("INSERT INTO agent_conversations(id,user_id,project_id,state_json,created_at,updated_at) VALUES(?,?,?,?,?,?)", cid, u.id, pid, JSON.stringify({ parcours, fiche: HAVANE.fiche }), now(), now());
  for (const x of memoire) remember(pid, { kind: x.kind, key: x.key, value: JSON.stringify(x.value), status: x.status, source: "ai" });
  MS.activeStrategy(pid); // crée les tables de la stratégie
  const choisi = parcours.angles.list.find((a: any) => a.id === parcours.angleChoice?.id);
  if (!o.sansAngle) for (const v of HAVANE.strategie.marketing_strategy_versions) run("INSERT INTO marketing_strategy_versions(id,project_id,version,angle_id,angle_json,input_digest,activated_at) VALUES(?,?,?,?,?,?,?)",
    `${v.id}-${pid}`, pid, v.version, v.angle_id, o.enrichir ? JSON.stringify({ ...JSON.parse(v.angle_json), ...choisi }) : v.angle_json, v.input_digest, v.activated_at);
  if (!o.sansAngle) for (const v of HAVANE.strategie.marketing_strategy_versions) run("INSERT INTO marketing_strategy_active(project_id,strategy_id) VALUES(?,?)", pid, `${v.id}-${pid}`);
  const tache = HAVANE.tachesDuPlan[0].payload;
  return { user: u, pid, cid, payload: { ...tache, projectId: pid, conversationId: cid } as { projectId: string; conversationId: string; capMicro: number; annonceMicro: number; guidance: null; lang: string } };
}

/** Un texte porté à `n` signes (une phrase répétée). */
export const long = (base: string, n: number) => `${base} ${"Une phrase de plus, comme le créatif en écrit. ".repeat(Math.ceil(n / 47))}`.slice(0, n);

/** La stratégie choisie et le dossier portés au plus long que la consigne garde. */
function enrichir(parcours: any, memoire: { key: string; value: any }[]) {
  for (const a of parcours.angles.list) {
    const s = a.strategie;
    if (!s) continue;
    Object.assign(s, { titre: long(s.titre, 160), clientele: long(s.clientele, 400), psychologie: long(s.psychologie, 400), pourquoi: long(s.pourquoi, 400), emotion: long(s.emotion, 240), positionnement: long(s.positionnement, 300), signature: long(s.signature, 158) + ".", accroche: long(s.accroche, 198) + ".", campagne: long(s.campagne, 500), conditions: [0, 1, 2].map((k) => long(s.conditions?.[k] ?? "Une condition de plus.", 300)) });
    Object.assign(a, { title: s.titre, audience: s.clientele, motivation: s.psychologie, why: s.pourquoi, emotion: s.emotion, message: s.accroche, goal: s.positionnement, story: s.campagne, show: s.campagne, organicExample: s.campagne, promise: s.positionnement, proofsToConfirm: s.conditions });
  }
  const d = memoire.find((x) => x.key === "angles.v2.dossier")?.value;
  if (d) {
    const url = d.verification?.lignes?.[0]?.url ?? "https://etude.example/maroquinerie";
    d.verification = { ...(d.verification ?? {}), lignes: Array.from({ length: 20 }, (_, k) => ({ affirmation: long(`${40 + k} % des acheteurs de maroquinerie citent un critère numéro ${k}`, 220), url, verdict: "confirme", portee: "mars 2025, 2 000 Français, France", note: "", parLeCode: false })) };
    for (const t of d.tours ?? []) for (const s of t.strategies ?? []) { const a = parcours.angles.list.find((x: any) => x.id === s.id); if (a?.strategie) Object.assign(s, a.strategie); }
  }
}

/** Trois groupes de publications au plus long que le schéma permet (le juge et la reprise les lisent en entier). */
export function planAuPlusLong(angleId: string) {
  const subjects = ["produit", "conseil", "coulisses"] as const;
  const groupe = (i: number) => ({
    angleId, subject: subjects[i], title: long(`Groupe ${i + 1} : une promesse`, 70), points: [0, 1, 2].map((k) => long(`Point ${k + 1} du groupe ${i + 1}`, 80)), cta: long(`Et toi, ${i + 1} ?`, 40),
    caption: long(`Le texte du groupe ${i + 1}, une scène qui se ressent.`, 900), hashtags: [`#cuir${i}`, `#toulouse${i}`, `#maroquinerie${i}`], visual: long(`Une photo du groupe ${i + 1}, cadrée de près, lumière du matin.`, 700),
    look: long(`Cadrage ${i + 1}, palette ${i + 1}`, 200), product: null,
    concept: { idea: long("L'idée de l'image", 400), composition: long("La composition", 400), framing: long("Le cadrage", 200), setting: long("Le lieu", 300), light: long("La lumière", 200), materials: long("Les matières", 200), typography: long("La typographie", 200), effects: long("Aucun effet", 200), rationale: long("Pourquoi cette image", 300), diversity: long("Ce qui la distingue", 300), ctaStyle: "none" as const },
  });
  return { groups: [0, 1, 2].map(groupe) };
}

/** Le comptage du raté : un jeton pour deux signes (la base réelle a refusé une demande de 79 455 signes : plus de 33 256 jetons). */
export const compteurPrudent = (demande: unknown) => Math.ceil(JSON.stringify(demande ?? "").length / 2);

/**
 * Le plan des publications entier, comme le travailleur le lance (en différé, sous le plafond et l'annonce de la carte),
 * chaque appel mesuré par la formule de llmJson et sa réponse donnée par le test : rien n'est réservé ni envoyé.
 * `depense` : ce que l'appel a coûté pour de vrai (micro-euros), inscrit au journal des appels de la tâche après sa
 * réponse, comme en production (le déjà dépensé compte alors pour les appels suivants). `reprise` : la même tâche reprise
 * (même base, même identifiant, étapes finies gardées, annonce relevée), comme après le oui du client.
 */
export async function rejouerLePlan(o: { enrichir?: boolean; sansAngle?: boolean; compter: (d: unknown) => number; depense?: (m: import("@/lib/ai/llm").AppelMesure) => number | null; repondre?: (m: import("@/lib/ai/llm").AppelMesure) => unknown; reprise?: { t: Awaited<ReturnType<typeof chargerHavane>>; jobId: string; etapes: Map<string, unknown>; annonceMicro: number } }) {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const PP = await import("@/lib/syna-agent/posts-plan");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { id } = await import("@/lib/db");
  const t = o.reprise?.t ?? await chargerHavane(o);
  const { recordCall } = await import("@/lib/ai/trace");
  const jobId = o.reprise?.jobId ?? id(), etapes = o.reprise?.etapes ?? new Map<string, unknown>();
  const appels: import("@/lib/ai/llm").AppelMesure[] = [];
  const angle = o.sansAngle ? "marque" : (HAVANE.parcours.angleChoice.id as string);
  llm.mesureDesAppels.compter = o.compter;
  llm.mesureDesAppels.repondre = (m) => {
    appels.push(m);
    if (m.refus) return undefined;
    const cout = o.depense?.(m);
    if (cout != null) recordCall({ userId: t.user.id, projectId: t.pid, jobId, task: m.tache, provider: "anthropic", requestedModel: "rejeu", unit: "tokens", costMicro: cout, status: "ok", promptKey: m.promptKey });
    if (o.repondre) return o.repondre(m);
    if (m.promptKey === "syna-posts-plan-1") return planAuPlusLong(angle);
    if (m.promptKey === "syna-posts-judge-1") return { groups: [0, 1, 2].map((index) => ({ groupe: index + 1, verdict: "reprendre", why: "Trop proche des deux autres.", fixes: ["Change de scène et de cadrage."] })), overall: "À reprendre." };
    if (m.promptKey === "syna-posts-fix-1") return { groups: planAuPlusLong(angle).groups.map((group, index) => ({ groupe: index + 1, group })) };
    throw new Error(`appel inattendu : ${m.promptKey}`);
  };
  try {
    // Les étapes finies sont gardées comme points de reprise ; une étape arrêtée par la dépense annoncée ne l'est jamais.
    const step = async (k: string, fn: () => Promise<unknown>) => {
      if (etapes.has(k)) return etapes.get(k);
      const v = await tr.withTrace({ jobId, projectId: t.pid, step: k }, fn);
      const arret = tr.arreteeParLAnnonce(jobId);
      if (arret) throw arret;
      etapes.set(k, v);
      return v;
    };
    const annonceMicro = o.reprise?.annonceMicro ?? t.payload.annonceMicro;
    const ctx: any = { job: { id: jobId, project_id: t.pid }, payload: t.payload, progress() {}, step };
    const erreur = await runWithLang({ ui: "fr", content: "fr" } as never, () => tr.withTrace({ jobId, projectId: t.pid, costCapMicro: t.payload.capMicro, annonceMicro }, () => llm.enDiffere(() => PP.runPostsPlanJob(ctx)))).then(() => null, (e: Error) => e);
    return { appels, erreur, payload: t.payload, t, jobId, etapes };
  } finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; }
}
