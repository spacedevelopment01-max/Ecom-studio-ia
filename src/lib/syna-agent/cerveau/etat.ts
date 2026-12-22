/**
 * CE QUE SINA SAIT EN ARRIVANT (22 décembre 2026) : l'état du projet, rubrique par rubrique. Au début d'un fil elle reçoit
 * tout ; ensuite, seulement ce qui a changé depuis la dernière fois (`ceQuiAChange`). Sa fiche y est ENTIÈRE : on ne lui en
 * choisit plus des morceaux par mots clés, c'est elle qui sait ce qui compte.
 *
 * Aucune consigne ici : des faits. La méthode est dans les cahiers, la façon d'être dans le mandat.
 */
import type { User } from "../../auth";
import { all } from "../../db";
import { planOfProject } from "../../plan-gates";
import { loadProject } from "../../projects";
import { PLANS, type PlanId } from "../../plans";
import { attachmentsOf, describeAttachment, verificationActuelle } from "../attachments";
import { budgetState } from "../budget";
import { routeCountFor } from "../brand-routes";
import { faitsDuFil, lignesDesFaits } from "../faits-a-montrer";
import { ficheDuFil } from "../fiche";
import { currentStep, journeyContext, visiblePhases, phaseStatus, type Journey } from "../journey";
import { prenomDuClient } from "../prenom-du-client";
import { ligneDesPlanchesAFinir } from "../devants";
import { POST_SUBJECT_LABEL } from "../posts-plan";
import { projectSnapshot } from "../snapshot";
import { lastMessages, type SynaRun } from "../store";
import type { ToolContext } from "../types";
import { cahierDuMoment } from "./cahiers";
import { enNatif } from "./outils";

/** Les rubriques, dans l'ordre où SINA les lit. */
export const RUBRIQUES = ["jour", "client", "parcours", "fiche", "projet", "publications", "pieces", "travaux", "budget"] as const;
export type Rubrique = (typeof RUBRIQUES)[number];
export const TITRES: Record<Rubrique, string> = {
  jour: "# Aujourd'hui", client: "# Ton client", parcours: "# Où vous en êtes", fiche: "", projet: "# Le projet dans le Studio", publications: "# Le plan de ses publications, tel qu'il est écrit",
  pieces: "# Ce qu'il a joint à la conversation", travaux: "# Travaux en cours (leur résultat te reviendra tout seul : rien à relancer, rien à présenter avant)", budget: "# Ton budget de réponses",
};

const ETAT: Record<string, string> = { todo: "à faire", doing: "en cours", review: "à lui faire valider", done: "validée", skipped: "passée" };

/** Le chemin, avec les mots du client, puis où en est l'étape en cours (les faits, sans les consignes de l'ancien cerveau). */
function parcours(j: Journey, o: { identites?: number; faits?: ReturnType<typeof lignesDesFaits> }): string {
  if (j.outside) return "Ce projet existait avant cette conversation : il n'a pas de parcours à suivre. Aide-le sur ce qu'il demande ; ouvre le cahier qu'il te faut.";
  const phases = visiblePhases(j);
  const chemin = phases.map((p) => `${p.n}. ${p.fr} : ${ETAT[phaseStatus(j, p)] ?? "à faire"}`).join(" ; ");
  if (j.delivery) return `${chemin}. Son site est validé et rangé dans ses fichiers ; rien n'a été mis en ligne.`;
  // Les lignes de l'étape : les fixes (consignes) sont dans les cahiers ; les repères numérotés ne servaient qu'à elles.
  const lignes = journeyContext(j, { guideAPart: true, identityCount: o.identites, ...(o.faits ? { faits: o.faits } : {}) }).split("\n")
    .filter((l) => l.trim() && !/^Parcours du client, en |^Repères internes du Studio|^La création initiale s’arrête|^Tout ce qu'il a déjà dit est dans sa fiche/.test(l));
  return [`${chemin}.`, ...lignes].join("\n");
}

/** Ce que son forfait comprend, pour ne rien lui proposer qu'il n'a pas et pouvoir le lui dire. */
function leForfait(plan: PlanId): string {
  const f = PLANS[plan], n = (x: number, un: string, des: string) => (x === 0 ? `aucune ${un}` : `${x} ${x > 1 ? des : un}`);
  return `Son forfait, « ${f.name.fr} », comprend : ${routeCountFor(plan)} identités de marque proposées, ${n(f.postsPerDay, "publication en images par jour", "publications en images par jour")}, ${n(f.videosParMois, "vidéo par mois", "vidéos par mois")}, ${n(f.campaigns, "campagne de publicité préparée", "campagnes de publicité préparées")}, ${f.blog ? "le blog" : "pas de blog"}.`;
}

/** Le plan de publications en entier tant que ses images ne sont pas faites : SINA le lit et le corrige avant de le montrer. */
function publications(j: Journey): string {
  const p = j.posts;
  if (!p || (p.created && !p.created.waitingGroups?.length)) return "";
  return p.groups.map((g, i) => [
    `Publication ${i + 1} (${POST_SUBJECT_LABEL[g.subject]}${g.product ? `, montre « ${g.product} »` : ""}) : ${g.title}`,
    `Points : ${g.points.join(" ; ") || "aucun"}. Pastille : ${g.cta}. Mots-dièse : ${g.hashtags.join(" ") || "aucun"}.`,
    `Texte : ${g.caption.replace(/\s*\n\s*/g, " / ")}`, `Photo prévue : ${g.visual}`,
    g.doubt ? `Doute du relecteur : ${g.doubt}` : p.nonRelu?.includes(i) ? "Personne ne l'a encore relue." : "Relue, rien à redire.",
  ].join("\n")).join("\n");
}

/** Le budget de ses réponses, dit seulement quand il compte : un chiffre à chaque message la distrairait et ferait relire. */
function budget(b: ReturnType<typeof budgetState>): string {
  const total = b.authorizedMicro ?? 0, reste = total > 0 ? b.remainingMicro / total : 1;
  if (reste > 0.3) return "";
  return reste > 0.1 ? "Il reste moins d'un tiers du budget prévu pour tes réponses : va à l'essentiel." : "Il ne reste presque rien du budget prévu pour tes réponses. Finis ce qui compte ; s'il s'épuise, le Studio lui proposera de le relever.";
}

export async function sections(o: { user: User; run: SynaRun; ctx: ToolContext; j: Journey }): Promise<Partial<Record<Rubrique, string>>> {
  const { user, run: r, ctx, j } = o, cid = r.conversation_id, pid = r.project_id;
  const p = pid ? loadProject(pid) : null;
  const plan = pid ? (() => { try { return planOfProject(pid); } catch { return null; } })() : null;
  const prenom = prenomDuClient({ nomDuCompte: user.name, messagesDuClient: lastMessages(cid, 400).filter((m) => m.role === "user").map((m) => String(m.content?.text ?? "")), nomsDeLEntreprise: [p?.name, p?.brand?.name] })?.prenom;
  const faits = currentStep(j) === 0 && !j.outside && !j.delivery ? (() => { try { return lignesDesFaits(j, faitsDuFil(cid)); } catch { return undefined; } })() : undefined;
  const pieces = attachmentsOf(cid);
  const travaux = pid ? all<{ label: string | null; type: string; status: string; id: string }>("SELECT id,label,type,status FROM jobs WHERE project_id=? AND status IN ('queued','running','blocked','paused') AND type<>'syna.agent' ORDER BY created_at DESC LIMIT 8", pid) : [];
  const out: Partial<Record<Rubrique, string>> = {
    jour: new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    client: [prenom ? `Son prénom : ${prenom}.` : "Son prénom n'est pas connu.", plan ? leForfait(plan) : ""].filter(Boolean).join(" "),
    parcours: enNatif([ligneDesPlanchesAFinir(cid, pid).replace(/^#[^\n]*\n/, ""), parcours(j, { identites: plan ? routeCountFor(plan) : undefined, faits })].filter(Boolean).join("\n")),
    fiche: ficheDuFil(cid, pid),
    projet: pid ? enNatif(await projectSnapshot(ctx)).replace(/^Tâches en cours : .*$/m, "").trim() : "Son projet n'est pas encore créé : il se crée tout seul dès que son activité et son offre sont notées dans sa fiche.",
    publications: enNatif(publications(j)),
    pieces: pieces.length ? pieces.slice(-20).map((a) => (a.kind === "image" ? `- ${a.id} : photo « ${a.name} »${a.assetId ? ` (fichier ${a.assetId})` : ""}${(() => { const v = verificationActuelle(a); return v && v.etat !== "verifiee" ? " : gardée de côté, tu ne peux pas la voir" : ""; })()}` : describeAttachment(a))).join("\n") : "",
    travaux: travaux.map((t) => `- ${t.label ?? t.type} : ${t.status === "running" ? "en train de se faire" : t.status === "paused" ? "en pause, attend son accord" : "en attente"}`).join("\n"),
    budget: budget(budgetState(user.id, pid, cid)),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => !!v)) as Partial<Record<Rubrique, string>>;
}

/** L'étape en cours (son cahier) : change quand le client avance. */
export const etapeDuMoment = (j: Journey) => cahierDuMoment(j);
