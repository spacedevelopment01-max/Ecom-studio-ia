/**
 * LA CAMPAGNE DE SAISON, pour SINA (23 décembre 2026) : le Studio en prépare le plan entier trois semaines avant chaque grand moment
 * de son métier (`saison/campagnes.ts`). Elle la lui présente, note ce qu'il décide, écrit et crée les publications avec ses gestes
 * habituels (et leur carte de prix), puis les pose à leurs jours. Rien ici n'appelle une IA ni ne coûte.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import type { Project } from "../../projects";
import { accepter, ajouterUneDate, changerLeJour, enFrancais, noterLeSite, orientationDuPlan, refuser, relier, repondreALOffre, reprendre, retirerLaDate, saisonDuProjet, type CampagneDeSaison } from "../../saison/campagnes";
import { journeyOf } from "../journey";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { createdPosts } from "./posts";
import { project } from "./common";

const GESTES = ["voir", "preparer", "refuser", "reprendre", "jour", "offre", "site", "relier", "ajouter", "retirer"] as const;
const args = z.object({
  geste: z.enum(GESTES), cle: z.string().max(60).optional(), publication: z.number().int().min(1).max(3).optional(), jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  offre: z.string().trim().max(300).nullable().optional(), etat: z.enum(["fait", "remis"]).optional(), nom: z.string().trim().max(80).optional(), chaqueAnnee: z.boolean().optional(), date: z.string().max(64).optional(),
}).strict();
type Args = z.infer<typeof args>;

const ETAT = { proposee: "proposée, il n'a pas répondu", en_preparation: "acceptée, en préparation", prete: "prête", refusee: "refusée cette année", passee: "passée" } as const;
const PUB = { a_creer: "à créer", en_creation: "en création", a_valider: "créée, attend son accord", a_placer: "validée, sans date", a_corriger: "retenue, à corriger", datee: "prête et datée", publiee: "publiée" } as const;
/** Ce qu'elle lit : le plan entier, et l'orientation à donner telle quelle au plan de publications. */
const enClair = (c: CampagneDeSaison) => ({
  cle: c.cle, moment: `${c.nom}, ${c.quand}`, jours: c.dans, etat: ETAT[c.etat], pourquoi: c.pourquoi, enAvant: c.avant,
  publications: c.publications.map((q) => ({ n: q.n, jour: q.jour, role: q.titre, contenu: q.quoi, etat: PUB[q.etat], ...(q.post ? { id: q.post.id } : {}), ...(q.raison ? { raison: q.raison } : {}), ...(q.passee ? { jourPasse: true } : {}), ...(q.poseeDes ? { poseeDes: q.poseeDes } : {}) })),
  site: { quoi: c.site.quoi, etat: c.site.etat.replace("_", " ") }, offre: c.offre.reponse === undefined ? { question: c.offre.question, exemple: c.offre.exemple } : c.offre.reponse === null ? "il n'en veut pas" : c.offre.reponse, publicite: c.publicite.dit,
  orientation: orientationDuPlan(c),
});

/** Les publications de son plan du moment, chacune à sa place : le groupe 1 est la première de la campagne. */
function duPlan(ctx: ToolContext, p: Project): (string | null)[] {
  const posts = journeyOf(ctx.conversationId).posts, crees = createdPosts(p.id, posts?.created?.postIds ?? []);
  if (!crees.length) return [];
  const parTitre = (posts?.groups ?? []).map((g) => crees.find((x) => x.title === g.title.slice(0, 120))?.id ?? null);
  // Un titre retouché ne se retrouve plus par son nom : la première déclinaison de chaque publication, dans l'ordre de création.
  return parTitre.some(Boolean) ? parTitre : crees.filter((x) => x.network === crees[0].network).map((x) => x.id);
}

const saisonTool: AgentTool<Args> = {
  name: "saison.campagne", module: "saison", kind: "write", needsProject: true, natif: true,
  description: "La campagne du prochain grand moment de son métier, dont le Studio a préparé le plan. geste : voir, preparer, refuser, reprendre, jour, offre, site, relier, ajouter, retirer.",
  args,
  run: (ctx, a): ToolResult => {
    const p = project(ctx), saison = enFrancais(() => saisonDuProjet(p));
    const c = a.cle ? saison?.campagnes.find((x) => x.cle === a.cle) : saison?.campagnes[0], suite = saison?.calendrier ?? [], aVenir = suite.map((x) => ({ moment: `${x.leMoment}, ${x.quand}`, tuLaPresentesLe: x.presentee, ...(x.aLui ? { dateALui: x.aLui } : {}) }));
    const deCote = saison?.deCote?.length ? { sansCampagne: saison.deCote.map((x) => ({ cle: x.cle, moment: `${x.leMoment}, ${x.quand}`, pourquoi: x.etat === "refusee" ? "refusée : le geste « reprendre », avec cette clé, la propose de nouveau" : "trop proche pour la préparer", ...(x.aLui ? { dateALui: x.aLui } : {}) })) } : {};
    if (a.geste === "ajouter" || a.geste === "retirer") {
      if (a.geste === "ajouter") { if (!a.nom || !a.jour) return { ok: false, internal: true, summary: "Il manque nom et jour (AAAA-MM-JJ)." }; enFrancais(() => ajouterUneDate(p, { nom: a.nom!, jour: a.jour!, chaqueAnnee: a.chaqueAnnee ?? true })); }
      else { if (!a.date) return { ok: false, internal: true, summary: "Il manque date : l'identifiant « dateALui » donné par le geste voir." }; enFrancais(() => retirerLaDate(p, a.date!)); }
      const proche = a.geste === "ajouter" && saisonDuProjet(p)?.deCote?.some((x) => x.etat === "trop_tard" && x.nom === a.nom!.replace(/\s+/g, " ").replace(/[«»"]/g, "").trim());
      const summary = proche ? L(`« ${a.nom} » est dans son calendrier, mais trop proche pour préparer sa campagne cette fois.`, `“${a.nom}” is in the calendar, but too close to prepare its campaign this time.`) : a.geste === "ajouter" ? L(`« ${a.nom} » est dans son calendrier : sa campagne se présentera trois semaines avant.`, `“${a.nom}” is in the calendar: its campaign will be presented three weeks before.`) : L("Cette date n'est plus dans son calendrier.", "This date is no longer in the calendar.");
      return { ok: true, summary, changes: [{ module: "saison", object: L("calendrier de ses moments", "calendar of key moments"), summary, verified: true }] };
    }
    if (a.geste === "voir") {
      if (!c) return { ok: true, summary: suite.length ? L(`Aucune campagne à préparer pour l'instant. Le prochain grand moment : ${suite[0].leMoment}, ${suite[0].quand}.`, `Nothing to prepare yet. Next: ${suite[0].nom}, ${suite[0].quand}.`) : saison?.metier === "reserve" ? L("Aucune campagne pour ce métier : sa communication est encadrée.", "No campaign for this trade: its communication is regulated.") : L("Le Studio ne connaît pas de grand moment pour ce métier.", "The Studio knows no key moment for this trade."), data: { aVenir, ...deCote }, ...(saison?.metier === "reserve" ? {} : { hint: "Sa région, c'est lui qui la connaît : une foire, un marché, une braderie, l'anniversaire de sa boutique ? Le geste « ajouter » (nom, jour, chaqueAnnee) la met dans son calendrier." }) };
      return { ok: true, summary: `${c.titre} (${c.quand}) : ${ETAT[c.etat]}.`, data: { campagne: enClair(c), autres: saison!.campagnes.filter((x) => x !== c).map((x) => ({ cle: x.cle, moment: `${x.nom}, ${x.quand}`, etat: ETAT[x.etat] })), aVenir, ...deCote },
        hint: c.etat === "proposee" ? "Présente-la en quelques phrases : le moment, pourquoi il compte pour lui, les trois publications, son site. Demande ce que lui seul sait (l'offre, une date limite, ses vraies places). S'il dit oui : geste « preparer »." : c.etat === "passee" ? "Propose de remettre son accueil comme avant ; une fois fait, geste « site », etat « remis »." : "Pour les publications qui manquent : posts.plan avec « orientation » recopiée d'ici (redo s'il a déjà un plan), puis posts.create, puis geste « relier » : elles prennent leurs jours." };
    }
    // Refusée, elle n'est plus dans la liste : seule sa clé permet de la reprendre.
    const cle = c?.cle ?? a.cle;
    if (!cle) return { ok: false, summary: L("Aucune campagne à préparer pour l'instant.", "No campaign to prepare right now.") };
    const manque = (quoi: string): ToolResult => ({ ok: false, internal: true, summary: `Il manque ${quoi}.` });
    const fini = (v: CampagneDeSaison, summary: string, hint?: string): ToolResult => ({ ok: true, summary, data: { campagne: enClair(v) }, changes: [{ module: "saison", object: v.titre, summary, verified: true }], ...(hint ? { hint } : {}) });
    return enFrancais(() => {
      switch (a.geste) {
        case "preparer": { const v = accepter(p, cle); return fini(v, `${v.titre} est lancée : ses trois jours sont gardés.`, "Pose-lui d'abord la question de l'offre s'il n'a pas répondu. Puis posts.plan avec « orientation » (redo s'il a déjà un plan), posts.create, et geste « relier » quand elles existent. La mise en avant sur son site se fait à part, avec son accord. S'il reçoit du monde (boutique, stand, vitrine), propose-lui son affiche : imprimes.preparer, support « affiche », moment:true, avec le nom du moment, sa date et son offre."); }
        case "refuser": { const titre = c?.titre ?? "Cette campagne"; refuser(p, cle); return { ok: true, summary: `${titre} : pas cette fois. Elle ne reviendra pas cette année.`, changes: [{ module: "saison", object: titre, summary: "refusée cette année", verified: true }] }; }
        case "reprendre": { const v = reprendre(p, cle); return fini(v, `${v.titre} est de nouveau proposée.`); }
        case "jour": { if (!a.publication || !a.jour) return manque("publication (1 à 3) et jour (AAAA-MM-JJ)"); const v = changerLeJour(p, cle, a.publication as 1 | 2 | 3, a.jour); return fini(v, `Publication ${a.publication} : ${v.publications[a.publication - 1].jour}.`); }
        case "offre": { if (a.offre === undefined) return manque("offre : ses mots, ou null s'il n'en veut pas"); const v = repondreALOffre(p, cle, a.offre); return fini(v, a.offre ? `Son offre est gardée : « ${a.offre} ».` : "Sans offre : c'est noté.", a.offre ? "Vérifie qu'elle lui laisse de quoi vivre (prix.calculer) avant de l'écrire partout." : undefined); }
        case "site": { if (!a.etat) return manque("etat : « fait » ou « remis »"); return fini(noterLeSite(p, cle, a.etat), a.etat === "fait" ? "Son site met la campagne en avant : c'est noté, tu penseras à le remettre comme avant." : "Son accueil est revenu comme avant."); }
        default: {
          const v = relier(p, cle, duPlan(ctx, p)), dues = v.publications.filter((q) => q.poseeDes);
          return fini(v, `Ses publications sont dans la campagne : ${v.publications.map((q) => `${q.n}, ${q.jour} (${PUB[q.etat]})`).join(" ; ")}.`, `${dues.length ? "Son calendrier s'arrête avant certains jours : elles s'y poseront toutes seules à temps, dis-le-lui simplement. " : ""}Elles ont leurs jours : calendar.plan n'est pas nécessaire. Une fois ses images bonnes à ses yeux, posts.validate les rend prêtes.`);
        }
      }
    });
  },
};
export const saisonTools: AgentTool[] = [saisonTool as AgentTool];
