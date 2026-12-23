/**
 * CE QUE SINA SAIT EN ARRIVANT (22 décembre 2026) : l'état du projet, rubrique par rubrique. Au début d'un fil elle reçoit
 * tout ; ensuite, seulement ce qui a changé depuis la dernière fois (`ceQuiAChange`). Sa fiche y est ENTIÈRE : on ne lui en
 * choisit plus des morceaux par mots clés, c'est elle qui sait ce qui compte.
 *
 * Aucune consigne ici : des faits. La méthode est dans les cahiers, la façon d'être dans le mandat.
 */
import type { User } from "../../auth";
import { all } from "../../db";
import { balance } from "../../billing";
import { pctBaseFor } from "../../ai/budget-pct";
import { planOfProject } from "../../plan-gates";
import { loadProject } from "../../projects";
import { pendingJob } from "../../jobs";
import { PLANS, type PlanId } from "../../plans";
import { attachmentsOf, describeAttachment, verificationActuelle } from "../attachments";
import { budgetState } from "../budget";
import { routeCountFor } from "../brand-routes";
import { faitsDuFil, lignesDesFaits } from "../faits-a-montrer";
import { ficheDuFil, ficheOf } from "../fiche";
import { currentStep, type Journey } from "../journey";
import { prenomDuClient } from "../prenom-du-client";
import { propositionOuverte, repriseEnCours } from "../devants";
import { groupesCrees, POST_SUBJECT_LABEL, produitsDuPlan, type PostGroup } from "../posts-plan";
import { produitDuGroupe } from "../tools/posts";
import { resteMaintenant } from "../custom-theme/install";
import { dessinsPourSina, siteDessine } from "../dessin/etat";
import { projectSnapshot } from "../snapshot";
import { filDeConversation, lastMessages, type SynaRun } from "../store";
import type { ToolContext } from "../types";
import { cahierDuMoment } from "./cahiers";
import { restesEnArriere } from "../partout";
import { DIRE_LE_VIEUX_LOGO, logoAuVieuxNom } from "../planche-qui-suit";
import { leMetier } from "../metiers";
import { ouEnEtesVous } from "./etape";
import { depuisQuand, leMoment, messageDAvant } from "./moment";
import { enNatif } from "./outils";
import { siteEnLigneAJour } from "../../sites/a-jour";

/** Les rubriques, dans l'ordre où SINA les lit. */
export const RUBRIQUES = ["jour", "client", "moment", "parcours", "fiche", "metier", "angle", "projet", "suivre", "publications", "pieces", "travaux", "budget"] as const;
export type Rubrique = (typeof RUBRIQUES)[number];
export const TITRES: Record<Rubrique, string> = {
  jour: "# Aujourd'hui", client: "# Ton client", moment: "# Ce qui bouge, ce qui arrive", parcours: "# Où vous en êtes", fiche: "", metier: "# Son métier, tel qu'un bon bras droit le connaît", angle: "# Son angle, le fil conducteur de ce que tu écris pour lui", projet: "# Le projet dans le Studio", suivre: "# Ce qui a changé, et qui est encore écrit à l'ancienne façon ailleurs", publications: "# Le plan de ses publications, tel qu'il est écrit",
  pieces: "# Ce qu'il a joint à la conversation", travaux: "# Travaux en cours (leur résultat te reviendra tout seul : rien à relancer, rien à présenter avant)", budget: "# Ton budget de réponses",
};

/** Ce que son forfait comprend, pour ne rien lui proposer qu'il n'a pas et pouvoir le lui dire. */
function leForfait(plan: PlanId): string {
  const f = PLANS[plan], n = (x: number, un: string, des: string) => (x === 0 ? `aucune ${un}` : `${x} ${x > 1 ? des : un}`);
  return `Son forfait, « ${f.name.fr} », comprend : ${routeCountFor(plan)} identités de marque proposées, ${n(f.postsPerDay, "publication en images par jour", "publications en images par jour")}, ${n(f.videosParMois, "vidéo par mois", "vidéos par mois")}, ${n(f.campaigns, "campagne de publicité préparée", "campagnes de publicité préparées")}, ${f.blog ? "le blog" : "pas de blog"}.`;
}

/**
 * Le plan de publications en entier tant qu'une image reste à demander : SINA le lit et le corrige avant de le montrer. Une
 * seule vérité par publication, la même que celle du prix et du lancement (`produitDuGroupe`) : son image est demandée, elle
 * attend une photo du client, ou elle peut se créer tout de suite.
 */
function publications(j: Journey, projet: { id: string; userId: string } | null, cid: string): string {
  const p = j.posts, faits = new Set(groupesCrees(p));
  if (!p || (faits.size && faits.size >= p.groups.length)) return "";
  const produits = projet ? (() => { try { return produitsDuPlan(projet.id, cid); } catch { return []; } })() : [];
  const image = (g: PostGroup, i: number) => {
    if (faits.has(i + 1)) return "Son image a été demandée : posts.list la montre, posts.edit la retouche.";
    if (!projet) return "";
    try { const a = produitDuGroupe(projet, g, produits).attente; return a ? `Son image ne peut pas encore se créer : ${a}.` : "Son image peut se créer tout de suite."; } catch { return ""; }
  };
  return ["Il les a sous les yeux, sur une carte dans le fil.", ...p.groups.map((g, i) => [
    `Publication ${i + 1} (${POST_SUBJECT_LABEL[g.subject]}${g.product ? `, montre « ${g.product} »` : ""}) : ${g.title}`,
    `Points : ${g.points.join(" ; ") || "aucun"}. Pastille : ${g.cta}. Mots-dièse : ${g.hashtags.join(" ") || "aucun"}.`,
    `Texte : ${g.caption.replace(/\s*\n\s*/g, " / ")}`, `Photo prévue : ${g.visual}`,
    [g.doubt ? `Doute du relecteur : ${g.doubt}` : p.nonRelu?.includes(i) ? "Personne ne l'a encore relue." : "Relue, rien à redire.", image(g, i)].filter(Boolean).join(" "),
  ].join("\n"))].join("\n");
}

/**
 * Son angle, en entier : le fil conducteur de tout ce qui s'écrit pour lui. Le titre seul ne disait ni à qui on parle, ni ce
 * qui les fait craquer (conversation jouée du 22 décembre : SINA réécrivait ses publications sans le savoir).
 */
function angle(j: Journey): string {
  const id = j.angleChoice?.ids?.[0] ?? j.angleChoice?.id, a = j.angles?.list.find((x) => x.id === id), s = a?.strategie;
  if (!a) return "";
  return [`« ${a.title} »`, `À qui il parle : ${s?.clientele ?? a.audience}`, s?.psychologie ? `Ce qui les touche : ${s.psychologie}` : a.motivation ? `Ce qui les touche : ${a.motivation}` : "", a.emotion ? `L'émotion : ${a.emotion}` : "",
    `L'accroche : « ${a.message} »`, s?.signature ? `La signature : « ${s.signature} »` : "", a.proofsToConfirm.length ? `À confirmer par lui avant de l'écrire : ${a.proofsToConfirm.join(" ; ")}` : ""].filter(Boolean).join("\n");
}

/**
 * Son budget d'IA du mois, en clair (22 décembre 2026, conversation jouée : « 12 % de mon budget ia je comprends pas ce que
 * c'est, je vais payer un truc en plus ? », et SINA ne le savait pas). Arrondi : il ne se redit pas à chaque dépense.
 */
function leBudgetDuMois(userId: string, pid: string | null): string {
  try {
    const b = balance(userId, pid), base = pctBaseFor(userId, pid);
    if (!(base > 0)) return "";
    const reste = Math.max(0, Math.min(100, Math.round((100 * b.available) / base / 10) * 10));
    return `Son budget d'IA du mois est compris dans son abonnement : tes créations y puisent, il ne paie rien en plus. Il en reste ${reste >= 100 ? "la totalité" : reste > 0 ? `environ ${reste} %` : "presque rien"} ; il se recharge le ${new Date(b.periodEnd).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`;
  } catch { return ""; }
}

/** Le budget de ses réponses, dit seulement quand il compte : un chiffre à chaque message la distrairait et ferait relire. */
function budget(b: ReturnType<typeof budgetState>): string {
  const total = b.authorizedMicro ?? 0, reste = total > 0 ? b.remainingMicro / total : 1;
  if (reste > 0.3) return "";
  return reste > 0.1 ? "Il reste moins d'un tiers du budget prévu pour tes réponses : va à l'essentiel." : "Il ne reste presque rien du budget prévu pour tes réponses. Finis ce qui compte ; s'il s'épuise, le Studio lui proposera de le relever.";
}

/** Ce qui est en ligne est figé : un plat retiré, un horaire changé ne s'y voient qu'après une mise en ligne, avec son accord. */
export function siteDepasse(pid: string): string {
  const e = siteEnLigneAJour(pid);
  if (e.aValider) return "- Son nouveau site attend sa validation ; ses visiteurs voient toujours l'ancien. Rien ne part en ligne avant son oui.";
  return e.enLigne && !e.aJour ? `- Son site en ligne ne montre pas encore ses derniers changements${e.retouches ? " (dont des retouches du site lui-même)" : ""}. Propose de le mettre à jour (site_enligne, publier) quand c'est le bon moment.` : "";
}

/** Les dessins de son site : ce qui se fait en ce moment, ou ce qui attend sa réponse. */
const CE_QUI_SE_FAIT: Record<string, string> = { dessins: "Son accueil est en train de se dessiner.", pages: "Toutes ses autres pages sont en train de se dessiner.", site: "Son vrai site est en train de se construire, d'après les dessins qu'il a validés.", ajout: "Ce qu'il veut ajouter à son site est en train de se dessiner.", pose: "Ce qu'il ajoute à son site est en train de se construire ; le reste ne bouge pas.", fiches: "Les fiches de ses nouveaux produits sont en train de s'écrire ; le reste de son site ne bouge pas." };
function sesDessins(pid: string, services: boolean): { enCours: string | null; lignes: string[] } {
  const t = pendingJob(pid, "syna.dessin"), a = (() => { try { return JSON.parse(t?.payload || "{}") as { phase?: string; change?: boolean; ajoutSeul?: boolean; fiches?: string[] }; } catch { return {}; } })();
  return { enCours: !t ? null : a.change ? "Ses dessins sont en train d'être refaits avec le changement qu'il a demandé." : CE_QUI_SE_FAIT[a.fiches?.length ? "fiches" : a.ajoutSeul ? "pose" : a.phase ?? "dessins"] ?? CE_QUI_SE_FAIT.dessins, lignes: dessinsPourSina(siteDessine(pid), services) };
}

export async function sections(o: { user: User; run: SynaRun; ctx: ToolContext; j: Journey }): Promise<Partial<Record<Rubrique, string>>> {
  const { user, run: r, ctx, j } = o, cid = r.conversation_id, pid = r.project_id;
  const p = pid ? loadProject(pid) : null;
  const plan = pid ? (() => { try { return planOfProject(pid); } catch { return null; } })() : null;
  const prenom = prenomDuClient({ nomDuCompte: user.name, messagesDuClient: lastMessages(cid, 400).filter((m) => m.role === "user").map((m) => String(m.content?.text ?? "")), nomsDeLEntreprise: [p?.name, p?.brand?.name] })?.prenom;
  const faits = currentStep(j) <= 6 && !j.outside && !j.delivery ? (() => { try { return lignesDesFaits(j, faitsDuFil(cid)); } catch { return undefined; } })() : undefined;
  const pieces = attachmentsOf(cid), avant = messageDAvant(cid, r.id), jointes = (filDeConversation(cid).filter((m) => m.role === "user" && m.runId === r.id).at(-1)?.content?.attachments ?? []) as string[];
  const travaux = pid ? all<{ label: string | null; type: string; status: string; id: string }>("SELECT id,label,type,status FROM jobs WHERE project_id=? AND status IN ('queued','running','blocked','paused') AND type<>'syna.agent' ORDER BY created_at DESC LIMIT 8", pid) : [];
  const out: Partial<Record<Rubrique, string>> = {
    jour: [new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), depuisQuand(avant)].filter(Boolean).join("\n"),
    client: [prenom ? `Son prénom : ${prenom}.` : "Son prénom n'est pas connu.", plan ? leForfait(plan) : "", leBudgetDuMois(user.id, pid)].filter(Boolean).join(" "),
    moment: enNatif(leMoment({ cid, pid, j, depuis: avant, photo: jointes.some((x) => pieces.some((a) => a.id === x && a.kind === "image")) })),
    parcours: enNatif(ouEnEtesVous(j, { ...(plan ? { identites: routeCountFor(plan) } : {}), ...(faits ? { faits } : {}), notes: ficheOf(cid).notes, refusDeFinir: propositionOuverte(cid, pid)?.ouverte === false && !repriseEnCours(cid, pid), reporte: p ? ((p.settings as { companyLater?: string[] }).companyLater ?? []) : [], ...(pid && j.site && j.steps[6]?.status === "review" ? { resteDuSite: resteMaintenant(pid) } : {}), ...(pid ? { dessins: sesDessins(pid, p?.business === "services") } : {}) })),
    fiche: ficheDuFil(cid, pid),
    // Ses travaux en cours ont leur rubrique ; une offre que le Studio ne connaît pas encore ne s'écrit pas « ? ».
    projet: pid ? enNatif(await projectSnapshot(ctx)).split("\n").filter((l) => l.trim() && !/^Tâches en cours : |^Offre : \? /.test(l)).join("\n").replace(/ — boutique \((?:mono|multi|niche)\)/, " — boutique") : "Son projet n'est pas encore créé : il se crée tout seul dès que son activité et son offre sont notées dans sa fiche.",
    // Une information changée et encore écrite à l'ancienne façon ; un logo dessiné avec l'ancien nom de sa marque ; un site en ligne dépassé.
    suivre: pid ? (() => { try { const v = logoAuVieuxNom(pid, j, p?.brand); return [restesEnArriere(pid), v ? `- ${enNatif(DIRE_LE_VIEUX_LOGO(v))}` : "", siteDepasse(pid)].filter(Boolean).join("\n"); } catch { return ""; } })() : "",
    // Avant l'étape des angles, sa marque a ses propres cahiers : la vie du métier sert à partir du moment où l'on vend.
    metier: currentStep(j) >= 4 || j.outside || j.delivery ? (() => { try { return leMetier(p, j); } catch { return ""; } })() : "",
    angle: angle(j),
    publications: enNatif(publications(j, p ? { id: p.id, userId: p.userId } : null, cid)),
    pieces: pieces.length ? pieces.slice(-20).map((a) => (a.kind === "image" ? `- ${a.id} : photo « ${a.name} »${a.assetId ? ` (fichier ${a.assetId})` : ""}${(() => { const v = verificationActuelle(a); return v && v.etat !== "verifiee" ? " : gardée de côté, tu ne peux pas la voir" : ""; })()}` : describeAttachment(a))).join("\n") : "",
    travaux: travaux.map((t) => `- ${t.label ?? t.type} : ${t.status === "running" ? "en train de se faire" : t.status === "paused" ? "en pause, attend son accord" : "en attente"}`).join("\n"),
    budget: budget(budgetState(user.id, pid, cid)),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => !!v)) as Partial<Record<Rubrique, string>>;
}

/** L'étape en cours (son cahier) : change quand le client avance. */
export const etapeDuMoment = (j: Journey) => cahierDuMoment(j);
