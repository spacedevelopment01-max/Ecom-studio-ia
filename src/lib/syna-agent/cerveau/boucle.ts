/**
 * LA BOUCLE DE SINA (22 décembre 2026). Le modèle lit le fil, réfléchit, appelle de vrais outils, lit leurs résultats et
 * continue, jusqu'à ce qu'il ait quelque chose à dire au client. Ce qu'il dit est affiché tel quel : le Studio ne réécrit
 * plus ses phrases et n'en remplace plus aucune.
 *
 * Les garde-fous portent sur les ACTIONS, et ils sont tous dans le code, jamais dans la seule consigne :
 *  - un outil n'existe pour elle que si le projet et son étape le permettent, et ses arguments sont vérifiés ;
 *  - ce que le client a validé est verrouillé ; la case « En discuter seulement » ferme tout ce qui écrit ou crée ;
 *  - toute dépense et toute action sensible attendent son clic sur une carte, avec le vrai prix ; une seule carte à la fois ;
 *  - le budget du mois doit couvrir le travail avant la carte ; le budget des réponses borne chaque réflexion ;
 *  - après une écriture ratée, les écritures suivantes du même tour ne partent pas.
 */
import { createHash } from "node:crypto";
import { HttpError, type User } from "../../auth";
import { one, run as sql, tx } from "../../db";
import { appelNatif, FilRefuse, type AppelNatif, type ReponseNative } from "../../ai/llm";
import { CostCapReached, withTrace } from "../../ai/trace";
import { PlafondDeLEssaiAtteint } from "../../ai/plafond-essai";
import { L } from "../../i18n-server";
import { getJob } from "../../jobs";
import { SINA_BRAND_JOB } from "../brand-chain";
import { LOGO_GRAPHISTES_JOB } from "../logo-graphistes-tache";
import { jobSpentMicro, replyAllowanceMicro } from "../budget";
import { attachmentImages } from "../attachments";
import { currentStep, journeyOf } from "../journey";
import { annonceDuDevis, argumentsInvalides, askBudget, askConfirmation, borneDeLaReponse, budgetInsuffisant, conversationOf, execute, schedule, stopEssai, suspend } from "../loop";
import { visibleHistory } from "../recalled-messages";
import { rattraperLActivite } from "../relier-activite";
import { getTool, isSensitive, toolVisible } from "../registry";
import { addMessage, filDeConversation, getRun, lastMessages, updateRun, type SynaMessage, type SynaRun } from "../store";
import { prixJuste } from "../travaux";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { refusVerrou } from "../verrous";
import { avantLaCarte } from "./avant-la-carte";
import { ecrireEnDirect, finDuDirect } from "./direct";
import { cahier, type NomDeCahier } from "./cahiers";
import { etapeDuMoment, RUBRIQUES, sections, TITRES } from "./etat";
import { avecLaMemoire, ceQuiAChange, construire, etatDuFil, FIL_CHAUD_MS, FIL_COURT, FIL_LONG, garderUneVue, lignesDuFil, longueur, noterLEtatDuFil, VERSION_DU_FIL, vosEchanges, type EtatDuFil, type ImageVue } from "./fil";
import { texteDuCahier } from "./gestes";
import { MANDAT } from "./mandat";
import { aFaireVenir, enNatif, lireLAppel, listeNative, nomDuRegistre, outilsDOffice, type OutilNatif } from "./outils";
import { porteeDuFil } from "./portee";
import { cerveauDeSina } from "./reglage";
import { imagesDuMoment, nouvellesVues } from "./regards";

/** Au plus ce nombre de réflexions pour une demande ; un nouveau passage du worker prend le relais tous les 12. */
export const PAS_MAX = 40, PAS_PAR_RELAIS = 12;
const PLACE_D_UNE_REPONSE = 16_000;
/** Les créations de plusieurs minutes : SINA continue avec le client pendant qu'elles se font, au lieu de se taire. */
const LONGUES = new Set<string>([SINA_BRAND_JOB, LOGO_GRAPHISTES_JOB, "syna.site", "syna.dessin", "syna.angles", "syna.angles.v2", "social.v2.produce", "ads.v2", "blog.write", "video.v2.render"]);

/** Remplaçables par les essais (aucun appel réel). */
export type DepsNatives = { penser?: (a: AppelNatif) => Promise<ReponseNative> };

type Bloc = ReponseNative["content"][number];
type Geste = { id: string; natif: string; tool: string | null; args: Record<string, unknown>; mot: string };

// ------------------------------------------------------------------------------------------------ ouvrir et tenir le fil

const signatureDe = (liste: readonly OutilNatif[], c: ReturnType<typeof cerveauDeSina>): string =>
  createHash("sha256").update(JSON.stringify([VERSION_DU_FIL, c.model, c.effort, MANDAT, liste])).digest("hex").slice(0, 24);

/** La première ligne que SINA n'a pas encore vue : tout ce qui suit sa dernière réponse. */
function aRepondre(lignes: readonly SynaMessage[]): number {
  let i = lignes.length - 1;
  while (i >= 0 && !(lignes[i].role === "assistant" && (lignes[i].content?.natif || lignes[i].content?.message || lignes[i].content?.question))) i--;
  return lignes[i + 1]?.seq ?? (lignes.at(-1)?.seq ?? 0) + 1;
}

/** `site` : son site (ou ses dessins) vient d'arriver, SINA en reçoit les captures. */
type Moment = { user: User; run: SynaRun; ctx: ToolContext; site?: boolean };

/** Un nouveau fil : l'état complet du projet, le cahier de l'étape en cours et vos derniers échanges, en clair. */
async function ouvrirUnFil(m: Moment): Promise<EtatDuFil> {
  const cid = m.run.conversation_id, pid = m.run.project_id, j = journeyOf(cid), scope = porteeDuFil(cid, pid), etape = etapeDuMoment(j), avant = etatDuFil(cid);
  // Un fil trop long s'allège parfois en plein travail (des publications, un devis…) : le cahier qu'elle avait ouvert reste le sien, avec ses outils.
  const repris = avant?.enCours && avant.enCours.etape === etape && Date.now() - avant.dernierAppel <= FIL_CHAUD_MS ? avant.enCours : null, moment = (repris?.cahier as NomDeCahier | undefined) ?? etape;
  const dOffice = outilsDOffice(moment, scope);
  const lignes = filDeConversation(cid).filter(visibleHistory(cid)), aPartirDe = aRepondre(lignes);
  const dit = await sections({ user: m.user, run: m.run, ctx: m.ctx, j });
  const echanges = vosEchanges(lignes.filter((l) => l.seq < aPartirDe));
  const images = await nouvellesVues(cid, await imagesDuMoment(j, pid, { site: m.site }), avant?.vues ?? []);
  const texte = [
    ...RUBRIQUES.filter((r) => dit[r]).map((r) => [TITRES[r], dit[r]].filter(Boolean).join("\n")),
    moment ? `# Le cahier de l'étape en cours\n${texteDuCahier(moment, cid, pid)}` : "",
    echanges,
    // Un fil repris au milieu d'une demande : elle doit savoir laquelle, et que ses résultats sont juste au-dessus.
    echanges && lignes.length && !lignes.some((l) => l.seq >= aPartirDe && l.role === "user") ? "Tu étais en train de répondre à son dernier message ci-dessus. Continue là où tu en es ; ce qui est fait ne se refait pas." : "",
    (avant?.vues.length ?? 0) > 0 ? "Les images que tu avais regardées ne sont plus sous tes yeux ; images.regarder te les remontre." : "",
  ].filter(Boolean).join("\n\n");
  const ligne = addMessage(cid, "event", { kind: "fil", texte: enNatif(texte), aPartirDe, ...(images.images.length ? { images: images.images } : {}) }, m.run.id);
  const etat: EtatDuFil = {
    ligne: ligne.seq, signature: signatureDe(listeNative(scope, dOffice), cerveauDeSina()), dOffice, venus: [], cahiers: moment ? [moment] : [], enCours: repris, ...(repris && etape ? { annoncee: etape } : {}),
    sections: Object.fromEntries(Object.entries(dit)) as Record<string, string>, vues: [...new Set([...(avant?.vues ?? []), ...images.images.map((x) => x.empreinte)])].slice(-400), dernierAppel: Date.now(),
  };
  noterLEtatDuFil(cid, etat);
  return etat;
}

/** Le fil en cours s'il vaut encore son prix, sinon un nouveau. */
async function leFil(m: Moment, forcer = false): Promise<EtatDuFil> {
  const cid = m.run.conversation_id, e = etatDuFil(cid);
  if (!e || forcer) return ouvrirUnFil(m);
  const lignes = lignesDuFil(cid, e.ligne);
  if (!lignes.length) return ouvrirUnFil(m);
  // Un message qu'il a demandé d'oublier est dans ce fil : il n'y reste pas.
  const visible = visibleHistory(cid);
  if (lignes.some((l) => !visible(l))) return ouvrirUnFil(m);
  if (signatureDe(listeNative(porteeDuFil(cid, m.run.project_id), e.dOffice), cerveauDeSina()) !== e.signature) return ouvrirUnFil(m);
  const n = longueur(construire(cid, lignes).messages), froid = Date.now() - e.dernierAppel > FIL_CHAUD_MS;
  return (n > FIL_LONG && lignes.length > 8) || (froid && n > FIL_COURT) ? ouvrirUnFil(m) : e;
}

/**
 * Ce que SINA apprend au début d'une demande, ou quand une création vient de finir : ce qui a changé dans le projet, le
 * cahier de l'étape si elle a changé, les images arrivées depuis. Rien n'a changé : rien n'est écrit.
 */
async function lesNouvelles(m: Moment): Promise<void> {
  const cid = m.run.conversation_id, pid = m.run.project_id, e = etatDuFil(cid);
  if (!e) return;
  const j = journeyOf(cid), dit = await sections({ user: m.user, run: m.run, ctx: m.ctx, j }), moment = etapeDuMoment(j);
  const changes = RUBRIQUES.map((r) => { const c = ceQuiAChange(e.sections[r] ?? "", dit[r] ?? ""); return c ? [TITRES[r], c].filter(Boolean).join("\n") : ""; }).filter(Boolean);
  const jointes: ImageVue[] = [];
  const derniers = lastMessages(cid, 30).filter((x) => x.role === "user" && x.runId === m.run.id);
  for (const im of derniers.length ? attachmentImages(cid, derniers.slice(-1)) : []) { try { jointes.push({ empreinte: await garderUneVue(cid, im.data, 1568), label: im.label ?? "Ce qu'il joint" }); } catch { /* image illisible : sa rubrique le dit */ } }
  const deja = new Set(e.vues), siennes = jointes.filter((x) => !deja.has(x.empreinte)).slice(0, 8);
  const arrivees = await nouvellesVues(cid, await imagesDuMoment(j, pid, { site: m.site }), [...e.vues, ...siennes.map((x) => x.empreinte)]);
  const nouvelleEtape = moment && !e.cahiers.includes(moment) && e.annoncee !== moment ? moment : null;
  const texte = [
    changes.length ? `# Ce qui a changé dans le Studio\n${changes.join("\n\n")}` : "",
    nouvelleEtape ? `L'étape en cours est maintenant « ${cahier(nouvelleEtape).titre} ». Ouvre son cahier (cahier.ouvrir, ${nouvelleEtape}) avant d'y travailler : ses outils arrivent avec.` : "",
    arrivees.reste ? `${arrivees.reste} autre${arrivees.reste > 1 ? "s" : ""} image${arrivees.reste > 1 ? "s" : ""} à regarder avec images.regarder.` : "",
  ].filter(Boolean).join("\n\n");
  const images = [...siennes, ...arrivees.images];
  if (!texte && !images.length) return;
  addMessage(cid, "event", { kind: "etat", texte: enNatif(texte || "Des images à regarder."), ...(images.length ? { images } : {}) }, m.run.id);
  noterLEtatDuFil(cid, { sections: dit as Record<string, string>, vues: [...new Set([...e.vues, ...images.map((x) => x.empreinte)])].slice(-400), ...(nouvelleEtape ? { annoncee: nouvelleEtape } : {}) });
}

/** L'étape vient de changer grâce à ses propres gestes : le nouveau cahier et ses outils arrivent avec leurs résultats. */
function nouvelleEtapeEnRoute(m: Moment, dernier: { seq: number } | null): void {
  const cid = m.run.conversation_id, e = etatDuFil(cid), moment = etapeDuMoment(journeyOf(cid));
  if (!e || !moment || e.cahiers.includes(moment)) return;
  const venus = aFaireVenir(cahier(moment as NomDeCahier).outils, porteeDuFil(cid, m.run.project_id), [...e.dOffice, ...e.venus]);
  // Le dernier résultat de ce tour n'a pas encore été envoyé : les notices des nouveaux outils voyagent avec lui.
  const ligne = dernier && venus.length ? one<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND seq=? AND role='tool'", cid, dernier.seq) : null;
  if (ligne) {
    const c = JSON.parse(ligne.content_json);
    sql("UPDATE syna_messages SET content_json=? WHERE conversation_id=? AND seq=?", JSON.stringify({ ...c, venus: [...new Set([...(c.venus ?? []), ...venus])] }), cid, dernier!.seq);
  }
  addMessage(cid, "event", { kind: "etat", texte: `L'étape en cours est maintenant celle-ci.\n\n${texteDuCahier(moment, cid, m.run.project_id)}` }, m.run.id);
  noterLEtatDuFil(cid, { cahiers: [...e.cahiers, moment], ...(ligne ? { venus: [...new Set([...e.venus, ...venus])] } : {}) });
}

// ------------------------------------------------------------------------------------------------ une réflexion

async function penser(m: Moment, jobId: string, deps: DepsNatives, selonLePas: <T>(f: () => Promise<T>) => Promise<T>): Promise<{ rep: ReponseNative; vuJusqua: number }> {
  const cid = m.run.conversation_id, c = cerveauDeSina();
  const envoyer = async (e: EtatDuFil, essai: number) => {
    let { messages, vuJusqua } = construire(cid, lignesDuFil(cid, e.ligne));
    // Un fil se termine toujours par autre chose que sa propre réponse : le fournisseur n'en continue pas une.
    if (messages.at(-1)?.role === "assistant") { addMessage(cid, "event", { kind: "etat", texte: "Reprends là où tu en es." }, m.run.id); ({ messages, vuJusqua } = construire(cid, lignesDuFil(cid, e.ligne))); }
    const tools = listeNative(porteeDuFil(cid, m.run.project_id), e.dOffice);
    const appel: AppelNatif = {
      userId: m.user.id, projectId: m.run.project_id, jobId, model: c.model, effort: c.effort, system: enNatif(MANDAT), tools, messages: avecLaMemoire(messages), maxTokens: PLACE_D_UNE_REPONSE,
      // La clé suit la demande exacte : un redémarrage du worker reprend la réponse déjà payée ; un fil changé en est une autre.
      usageKey: `syna:${m.run.id}:${m.run.step}:${createHash("sha256").update(JSON.stringify(messages)).digest("hex").slice(0, 12)}${essai ? `:${essai}` : ""}`, promptKey: "sina-natif-1",
    };
    const cap = replyAllowanceMicro(m.user.id, m.run.project_id, cid, m.run.id) + jobSpentMicro(jobId);
    let rep: ReponseNative;
    // Il la voit écrire : le texte en cours s'affiche, puis s'efface dès que la réponse entière est là.
    try { rep = await selonLePas(() => withTrace({ jobId, projectId: m.run.project_id, step: `syna:etape-${currentStep(journeyOf(cid))}`, costCapMicro: cap, ...borneDeLaReponse(cap) }, () => (deps.penser ?? appelNatif)({ ...appel, enDirect: ecrireEnDirect(m.run.id) }))); }
    catch (e) { finDuDirect(m.run.id); throw e; }
    noterLEtatDuFil(cid, { dernierAppel: Date.now() });
    return { rep, vuJusqua };
  };
  try { return await envoyer(await leFil(m), 0); }
  catch (e) {
    // Le fournisseur refuse ce fil tel qu'il est écrit (rien n'est facturé) : une seule fois, un fil neuf.
    if (!(e instanceof FilRefuse)) throw e;
    console.warn(`[sina] fil refusé, un nouveau commence : ${e.message}`);
    return envoyer(await leFil(m, true), 1);
  }
}

// ------------------------------------------------------------------------------------------------ ce qu'elle dit

const BOUTONS = /<boutons>\s*([\s\S]*?)\s*(?:<\/boutons>|$)/i;
/** Une phrase courte tient dans le cadre des boutons ; un paragraphe entier y serait lourd. */
const CADRE_MAX = 240;
/**
 * Le message affiché : ses mots, tels quels, dans l'ordre. Ses boutons sont à part, dans un cadre qui porte sa question :
 * son dernier paragraphe s'il est court, sinon sa dernière phrase si c'est une question, sinon les boutons seuls.
 */
export function lireLeMessage(texte: string): { message: string; question?: { text: string; choices: string[] } } {
  const b = BOUTONS.exec(texte), net = texte.replace(BOUTONS, "").replace(/<\/?boutons>/gi, "").replace(/\n{3,}/g, "\n\n").trim();
  const choix = (b?.[1] ?? "").split("\n").map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter((x) => x && x.length <= 200 && !/\[[^\]]*\]|(?:…|\.\.\.)\s*$/.test(x));
  const choices = [...new Set(choix)].slice(0, 8);
  if (!choices.length) return { message: net };
  const parts = net.split(/\n\s*\n/), derniere = (parts.at(-1) ?? "").trim(), avant = parts.slice(0, -1).join("\n\n").trim();
  if (!derniere || /^\s*(?:[-•*#]|\d+[.)])/m.test(derniere)) return { message: net, question: { text: "", choices } };
  if (derniere.length <= CADRE_MAX) return { message: avant, question: { text: derniere, choices } };
  const coupe = /^([\s\S]*[.!?…»)])\s+([^\n]+\?)$/u.exec(derniere), phrase = coupe?.[2].split(/(?<=[.!?…])\s+(?=[\p{Lu}«"“(])/u).at(-1) ?? "";
  if (!phrase || phrase.length > CADRE_MAX || !/\?$/.test(phrase)) return { message: net, question: { text: "", choices } };
  return { message: [avant, derniere.slice(0, derniere.length - phrase.length).trim()].filter(Boolean).join("\n\n"), question: { text: phrase, choices } };
}

/** Les blocs à garder d'une réponse coupée faute de place : ni un geste inachevé, ni une réflexion sans sa signature. */
const blocsEntiers = (content: readonly Bloc[], coupee: boolean): Bloc[] => (coupee ? content.filter((b) => b.type !== "tool_use" && !(b.type === "thinking" && !b.signature) && !(b.type === "text" && !b.text.trim())) : [...content]);
const texteDe = (content: readonly Bloc[]): string => content.flatMap((b) => (b.type === "text" && b.text.trim() ? [b.text.trim()] : [])).join("\n\n");
const gestesDe = (content: readonly Bloc[]): Geste[] => content.flatMap((b) => { if (b.type !== "tool_use") return []; const { args, mot } = lireLAppel(b.input); return [{ id: b.id, natif: b.name, tool: nomDuRegistre(b.name), args, mot }]; });

// ------------------------------------------------------------------------------------------------ la boucle

/** Ce qu'il a écrit pendant qu'elle travaillait, et qu'elle n'a pas encore lu (`loop.ts`, `submitMessage`). */
const aEcritDepuis = (cid: string, runId: string, vuJusqua: number): boolean => !!one("SELECT 1 FROM syna_messages WHERE conversation_id=? AND run_id=? AND role='user' AND seq>?", cid, runId, vuJusqua);

export type Fin = { runId: string; steps?: number; waiting?: unknown; cancelled?: boolean; continued?: boolean; stopped?: string };

export async function bouclerNatif(o: { user: User; run: SynaRun; jobId: string; ctx: ToolContext; deps: DepsNatives; selonLePas: <T>(f: () => Promise<T>) => Promise<T>; /** Des créations finies juste avant : leurs résultats viennent d'arriver. */ retour: boolean; /** Le site ou ses dessins viennent d'arriver : SINA les regarde. */ site: boolean; /** Des créations lancées par la carte que le client vient d'accepter. */ lancees: string[] }): Promise<Fin> {
  const { user, jobId, ctx, deps } = o, runId = o.run.id, debut = o.run.step;
  let r = o.run, coupures = 0, vides = 0;
  /** Les créations qui tournent en arrière-plan pour cette demande : SINA y revient quand elle a fini de parler. */
  let enAttente = [...o.lancees];
  const moment = (): Moment => ({ user, run: r, ctx, site: o.site });
  if (enAttente.length && !enAttente.some(estLongue)) return suspend(r, enAttente);
  if (enAttente.length) pendantLAttente(r, enAttente);
  // Au début d'une demande ou au retour d'une création : ce qui a changé, ce qu'il joint, ce qui vient d'arriver.
  if (r.step === 0) rattraperLActivite(r.project_id, r.conversation_id);
  if (r.step === 0 || o.retour) { await leFil(moment()); await lesNouvelles(moment()); }
  for (;;) {
    r = getRun(runId)!;
    if (r.status === "cancelled") return { runId, cancelled: true };
    if (r.step >= PAS_MAX) {
      addMessage(r.conversation_id, "assistant", { message: L("J'ai beaucoup avancé sur cette demande sans en voir le bout. Dis-moi si je continue, ou précise ce qui compte le plus pour toi.", "I made a lot of progress on this request but it is not finished. Tell me if I should continue."), actions: [], done: true }, r.id);
      if (enAttente.length) return suspend(r, enAttente);
      updateRun(r.id, { status: "done" });
      return { runId, steps: r.step };
    }
    if (r.step > debut && r.step % PAS_PAR_RELAIS === 0 && !enAttente.length) { schedule(r); return { runId, continued: true }; }
    let pensee: Awaited<ReturnType<typeof penser>>;
    try { pensee = await penser(moment(), jobId, deps, o.selonLePas); }
    catch (e) {
      if (e instanceof PlafondDeLEssaiAtteint) return stopEssai(r);
      if (e instanceof CostCapReached) {
        // La création payée tourne : elle se finit, et SINA en parlera à son retour. Sinon, sa carte de budget.
        if (enAttente.length) return suspend(r, enAttente);
        const carte = askBudget(r);
        updateRun(r.id, { step: r.step });
        return carte;
      }
      throw e;
    }
    if (getRun(runId)?.status === "cancelled") return { runId, cancelled: true };
    const { rep, vuJusqua } = pensee, step = r.step, coupee = rep.stop === "max_tokens";
    const content = blocsEntiers(rep.content, coupee), gestes = coupee ? [] : gestesDe(content), texte = texteDe(content);

    // Le modèle décline (rare) : une phrase simple, et la conversation continue.
    if (rep.stop === "refusal") {
      finDuDirect(r.id);
      addMessage(r.conversation_id, "assistant", { message: L("Là-dessus, je ne peux pas t'aider. Dis-moi ce que tu cherches à obtenir pour ta marque, et je trouve une autre façon d'y arriver.", "I can't help with that. Tell me what you want to achieve for your brand and I will find another way."), actions: [], done: true, step }, r.id);
      updateRun(r.id, enAttente.length ? { step: step + 1 } : { step: step + 1, status: "done" });
      return enAttente.length ? suspend(getRun(runId)!, enAttente) : { runId, steps: step + 1 };
    }

    if (!gestes.length) {
      const lu = lireLeMessage(texte), suite = coupee && coupures < 2, vide = !texte && !suite;
      // Lu et conclu d'un seul tenant : un mot arrivé à cet instant trouve la demande encore ouverte, ou déjà finie.
      const ajout = tx(() => {
        finDuDirect(r.id);
        if (content.length || lu.message || lu.question) addMessage(r.conversation_id, "assistant", { ...lu, ...(lu.question ? {} : { question: null }), actions: [], ...(content.length ? { brut: content } : {}), vuJusqua, natif: true, step, done: !suite && !vide }, r.id);
        if (suite) addMessage(r.conversation_id, "event", { kind: "suite" }, r.id);
        // Une réponse sans un mot : elle doit parler au client, une fois demandé.
        else if (vide) addMessage(r.conversation_id, "event", { kind: "etat", texte: "Le client n'a rien reçu de toi. Écris-lui maintenant ce que tu veux lui dire." }, r.id);
        const ecrit = !suite && aEcritDepuis(r.conversation_id, r.id, vuJusqua);
        updateRun(r.id, { step: step + 1, ...(suite || vide || ecrit || enAttente.length ? {} : { status: lu.question ? "waiting_user" as const : "done" as const }) });
        return ecrit;
      });
      if (suite) { coupures++; continue; }
      // Il a ajouté quelque chose pendant qu'elle répondait : elle le lit, avec ses pièces jointes, et continue.
      if (ajout) { r = getRun(runId)!; await lesNouvelles(moment()); continue; }
      if (vide && vides++ < 1) continue;
      if (vide) addMessage(r.conversation_id, "assistant", { message: L("Je suis là. Dis-moi ce que tu veux qu'on fasse, et je m'en occupe.", "I'm here. Tell me what you want us to do."), actions: [], done: true }, r.id);
      if (enAttente.length) {
        const pause = tx(() => (aEcritDepuis(r.conversation_id, r.id, vuJusqua) ? null : suspend(getRun(runId)!, enAttente)));
        if (!pause) { r = getRun(runId)!; await lesNouvelles(moment()); continue; }
        return pause;
      }
      if (vide) updateRun(r.id, { status: "done" });
      return { runId, steps: step + 1 };
    }

    // Ses gestes. La réponse entière est gardée d'abord : chaque résultat s'y rattache.
    const ligne = tx(() => {
      finDuDirect(r.id);
      const l = addMessage(r.conversation_id, "assistant", { message: "", question: null, ...(texte ? { note: texte } : {}), actions: gestes.map((g) => ({ tool: g.tool ?? g.natif, args: g.args, id: g.id })), brut: content, vuJusqua, natif: true, step, done: false }, r.id);
      updateRun(r.id, { step: step + 1 });
      return l;
    });
    r = getRun(runId)!;
    const tour = await faireLesGestes({ m: moment(), gestes, step, ligne, enAttente, vuJusqua });
    r = getRun(runId)!;
    if (r.status === "cancelled") return { runId, cancelled: true };
    if (tour.carte) return tour.carte;
    if (tour.lancees.length) {
      enAttente = [...new Set([...enAttente, ...tour.lancees])];
      // Une création courte : elle se tait et revient avec le résultat, qui arrive dans la minute.
      if (!enAttente.some(estLongue)) return suspend(r, enAttente);
      pendantLAttente(r, enAttente);
    }
    nouvelleEtapeEnRoute(moment(), tour.dernier);
  }
}

const estLongue = (id: string): boolean => LONGUES.has(getJob(id)?.type ?? "");
/** Une longue création vient de partir : notée (un redémarrage l'attend quand même), et SINA continue avec lui. */
function pendantLAttente(r: SynaRun, jobs: string[]): void {
  updateRun(r.id, { waiting_jobs: JSON.stringify(jobs) });
  addMessage(r.conversation_id, "event", { kind: "etat", texte: "C'est parti, en arrière-plan : cela prend plusieurs minutes, et le résultat te reviendra tout seul. Dis-lui en une phrase ce qui se prépare, puis profite de l'attente pour avancer avec lui : la question ou le conseil le plus utile pour la suite, sur ce que lui seul sait. S'il n'a pas envie, n'insiste pas. Ne présente rien que tu n'as pas encore reçu." }, r.id);
}
/** Le message d'une ligne déjà écrite (ce que voit le client) ; ce que le modèle relit, `brut`, ne change jamais. */
function direAuClient(cid: string, seq: number, message: string): void {
  if (message.trim()) sql("UPDATE syna_messages SET content_json=json_set(content_json,'$.message',?) WHERE conversation_id=? AND seq=?", message.trim(), cid, seq);
}

/**
 * Ce qui dépend des gestes d'avant dans un même tour : valider, choisir, confirmer, installer, et toute dépense. Les autres
 * sont indépendants : une note refusée n'empêche pas d'enregistrer ses coordonnées (conversation jouée du 22 décembre : un
 * refus sur un mot bloquait trois gestes gratuits à la suite).
 */
const DEPEND_DU_RESTE = /\.(?:validate|kit_validate|choose|choisir|nom|confirm|install|undo|apply)$/;
/** Ses notes et ses rappels : les rater n'empêche rien d'autre. */
const SANS_SUITE = /^(?:start\.(?:answer|note|fait)|client\.wording|rappel\.)/;

type Carte = { geste: Geste; t: AgentTool; args: unknown; raison: "sensitive" | "cost"; est?: Awaited<ReturnType<NonNullable<AgentTool["estimate"]>>> };

/**
 * Les gestes d'un tour. D'abord tous ceux qui sont gratuits et sans accord, dans l'ordre ; puis, s'il y en a un, celui qui
 * demande un accord : sa carte s'affiche sous le mot de SINA. Chaque geste reçoit un résultat, même celui qui ne part pas.
 */
async function faireLesGestes(o: { m: Moment; gestes: Geste[]; step: number; ligne: SynaMessage; enAttente: string[]; vuJusqua: number }): Promise<{ lancees: string[]; carte?: Fin; dernier: { seq: number } | null }> {
  const { m, gestes, step } = o, cid = m.run.conversation_id, ctx = m.ctx, lancees: string[] = [];
  let r = m.run, ecritureRatee = false, dernier: { seq: number } | null = null;
  const discussion = !!lastMessages(cid, 200).find((x) => x.role === "user" && x.runId === r.id)?.content?.discussion;
  const rendre = (g: Geste, i: number, res: Partial<ToolResult> & { ok: boolean; summary: string }, args?: unknown) => { dernier = addMessage(cid, "tool", { key: `${step}:${i}`, tool: g.tool ?? g.natif, ...(args !== undefined ? { args } : {}), toolUseId: g.id, ...res }, r.id); };
  const cartes: { i: number; c: Carte }[] = [];
  for (const [i, g] of gestes.entries()) {
    if (getRun(r.id)?.status === "cancelled") return { lancees, dernier };
    const scope = porteeDuFil(cid, r.project_id), t = g.tool ? getTool(g.tool) : undefined;
    if (!t || !toolVisible(t.name, scope)) { rendre(g, i, { ok: false, internal: true, summary: `L'outil « ${g.natif} » n'existe pas ou n'est pas ouvert à ce projet. Cherche le bon avec outils.chercher.` }); continue; }
    if (discussion && !toolVisible(t.name, { ...scope, discussion: true })) { rendre(g, i, { ok: false, internal: true, summary: "Rien n'est fait : il a coché « En discuter seulement ». Donne-lui ton avis ; s'il veut que ce soit fait, il décoche la case et te le redit." }); continue; }
    const lu = t.args.safeParse(g.args);
    if (!lu.success) { ecritureRatee ||= t.kind !== "read" && !SANS_SUITE.test(t.name); rendre(g, i, { ok: false, internal: true, summary: argumentsInvalides(lu.error.issues) }); continue; }
    if (t.needsProject && !r.project_id) { rendre(g, i, { ok: false, internal: true, summary: "Son projet n'est pas encore créé : il se crée tout seul dès que son activité et son offre sont notées dans sa fiche." }); continue; }
    if (ecritureRatee && DEPEND_DU_RESTE.test(t.name)) { rendre(g, i, { ok: false, internal: true, summary: "Pas lancé : un geste d'avant, dans ce même tour, n'a pas abouti. Règle-le d'abord, puis relance celui-ci si c'est toujours utile." }); continue; }
    const verrou = refusVerrou(cid, t.name, t.neRefaitRien?.(ctx, lu.data));
    if (verrou) { ecritureRatee = true; rendre(g, i, verrou, lu.data); continue; }
    if (isSensitive(t, lu.data, ctx)) { cartes.push({ i, c: { geste: g, t, args: lu.data, raison: "sensitive" } }); continue; }
    if (t.estimate) { cartes.push({ i, c: { geste: g, t, args: lu.data, raison: "cost" } }); continue; }
    r = await agir(m, g, i, t, lu.data, step, (res, seq) => { dernier = { seq }; if (t.kind !== "read" && !SANS_SUITE.test(t.name) && (!res.ok || res.changes?.some((x) => !x.verified))) ecritureRatee = true; if (res.jobs?.length) lancees.push(...res.jobs); });
  }
  let affichee: Carte | null = null;
  for (const { i, c } of cartes) {
    if (getRun(r.id)?.status === "cancelled") return { lancees, dernier };
    // Un accord ne se demande pas sur une demande qui vient de changer.
    if (aEcritDepuis(cid, r.id, o.vuJusqua)) { rendre(c.geste, i, { ok: false, internal: true, summary: "Pas encore proposé : il vient de t'écrire pendant que tu travaillais. Lis son message, puis propose de nouveau ce geste si c'est toujours ce qu'il veut." }); continue; }
    if (affichee) { rendre(c.geste, i, { ok: false, internal: true, summary: "Pas encore proposé : une seule carte à la fois. Relance-le après sa réponse à celle qui s'affiche, si c'est toujours utile." }); continue; }
    if (ecritureRatee) { rendre(c.geste, i, { ok: false, internal: true, summary: "Pas proposé : un geste d'avant, dans ce même tour, n'a pas abouti. Règle-le d'abord." }); continue; }
    if (o.enAttente.length || lancees.length) { rendre(c.geste, i, { ok: false, internal: true, summary: "Pas proposé : une création que tu viens de lancer est encore en cours. Propose celle-ci quand elle sera arrivée." }); continue; }
    if (c.raison === "cost") {
      // Un refus du moteur pendant le devis (une étape préalable, un droit, un tarif) est un résultat : elle le lit et s'adapte.
      try { c.est = prixJuste(c.t.name, await c.t.estimate!(ctx, c.args)); }
      catch (e) { rendre(c.geste, i, { ok: false, ...((e as { internal?: boolean } | null)?.internal === true ? { internal: true } : {}), summary: `Refusé avant toute dépense : ${String(e instanceof Error ? e.message : e).slice(0, 1600)}` }, c.args); continue; }
      const sansCarte = async () => { r = await agir(m, c.geste, i, c.t, c.args, step, (res, seq) => { dernier = { seq }; if (!res.ok) ecritureRatee = true; if (res.jobs?.length) lancees.push(...res.jobs); }); };
      if (!(c.est.maxMicro > 0)) { await sansCarte(); continue; }
      // Une carte qu'il accepte part toujours : ce que l'outil refuserait après son clic se règle maintenant, sans carte.
      const avant = await avantLaCarte(c.t, c.args, ctx);
      if (avant.refus) { rendre(c.geste, i, { ...avant.refus, summary: `Pas proposé, rien n'est dépensé : ${avant.refus.summary}` }, c.args); continue; }
      if (avant.rienALancer) { await sansCarte(); continue; }
      const manque = budgetInsuffisant(r.user_id, r.project_id, c.est.maxMicro, annonceDuDevis(c.est), !!c.est.seReprend);
      if (manque) { rendre(c.geste, i, { ok: false, summary: manque }, c.args); continue; }
    }
    affichee = c;
  }
  if (!affichee) return { lancees, dernier };
  // Le mot de SINA au-dessus de la carte ; à défaut, ce qu'elle a écrit à côté de son geste.
  const c = affichee, texte = String((o.ligne.content as { note?: string }).note ?? "");
  try {
    const carte = await askConfirmation(r, c.t, c.args, ctx, c.raison, c.est?.maxMicro, c.est, { toolUseId: c.geste.id });
    direAuClient(cid, o.ligne.seq, c.geste.mot || lireLeMessage(texte).message);
    return { lancees, carte, dernier };
  } catch (e) {
    if (!(e instanceof HttpError) && !c.t.name.startsWith("studio.")) throw e;
    rendre(c.geste, gestes.indexOf(c.geste), { ok: false, summary: L("Cette proposition n'a pas pu être préparée. Relis les éléments avant de continuer.", "This proposal could not be prepared.") + (e instanceof HttpError ? ` ${e.message.slice(0, 480)}` : "") }, c.args);
    return { lancees, dernier };
  }
}

/** Un geste gratuit, exécuté par le même moteur que toujours (idempotent, vérifié, noté) ; rend la demande relue. */
async function agir(m: Moment, g: Geste, i: number, t: AgentTool, args: unknown, step: number, fait: (res: ToolResult, seq: number) => void): Promise<SynaRun> {
  const cid = m.run.conversation_id, r = getRun(m.run.id)!;
  const res = await execute(t, args, { ...m.ctx, toolUseId: g.id }, `${step}:${i}`, r);
  fait(res, one<{ s: number }>("SELECT MAX(seq) s FROM syna_messages WHERE conversation_id=? AND role='tool'", cid)?.s ?? 0);
  // Un projet créé pendant l'exécution devient le projet de la suite (droits relus à chaque outil).
  const pid = conversationOf(cid)?.project_id ?? null;
  if (pid !== r.project_id) { sql("UPDATE syna_runs SET project_id=? WHERE id=?", pid, r.id); m.ctx.projectId = pid; }
  m.run = getRun(r.id)!;
  return m.run;
}
