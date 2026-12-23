/**
 * LE BILAN DE L'ANNÉE (référence, partie 15 : « l'anneau d'anniversaire, avec le bilan de l'année et l'affiche à imprimer » ;
 * 23 décembre 2026). À chaque anniversaire de son projet, ce que l'année a donné, en vrais chiffres, chacun avec sa source ; un
 * chiffre illisible est dit « non disponible » avec sa raison, un chiffre compté en partie est dit « au moins ».
 *
 * Compté une fois, le jour de l'anniversaire, puis gardé : les demandes de plus de douze mois s'effacent, et Shopify ne laisse
 * relire que ses soixante derniers jours ; ce que les points du mois ont noté en leur temps complète ce qui ne se relit plus. On
 * garde des nombres, jamais des phrases : elles se composent à la lecture, dans sa langue. Aucun appel à l'IA.
 */
import { formatInTimeZone } from "date-fns-tz";
import { all, json, now, one, run } from "../db";
import { anniversaire } from "../ciel/vie";
import { L, runWithLang, userLang } from "../i18n-server";
import { projectPlan } from "../project-billing";
import { loadProject, notify, type Project } from "../projects";
import { rdvSource, reservationsPrises } from "../rendez-vous";
import { RETENTION_MS } from "../sites/requests";
import { boutiqueLisible, demandesRecues, devisAcceptesEntre, encaisseEntre, estUneBoutique, pourquoiSansDemandes, ventesLues, visitesDuProjet } from "./mesures";
import { debutDuJour, dernierJour, jourDe, jourEnClair, moisDecale, JOUR } from "./mois";

type Ventes = { commandes: number; montant: number | null; devise: string | null; boutique: string; partiel: boolean } | { raison: "muette" | "ancien"; boutique: string } | null;
/** Ce qui est gardé : des nombres. `null` : ça ne se compte pas pour ce projet. */
type Brut = {
  annee: number; du: string; au: string; faitLe: number;
  publications: number; demandes: { n: number; partiel: boolean } | null; ventes: Ventes; visites: { n: number; boutique: boolean } | { raison: "muette" | "aucune" };
  encaisse: number | null; acceptes: number | null; rdv: { n: number; resto: boolean } | null;
  objectifs: { atteints: number; fixes: number }; pages: number | null; changements: number; misesEnLigne: number;
  mois: { month: string; part: number | null; atteint: boolean }[];
};
export type LigneDuBilan = { cle: string; libelle: string; /** « 1 240 », « au moins 214 », « 3 sur 8 » ; null : illisible, et la raison le dit. */ texte: string | null; source?: string; raison?: string };
export type BilanAnnee = { annee: number; du: string; au: string; lignes: LigneDuBilan[]; /** Une lune par mois : l'objectif du mois, ou rien quand il n'en avait pas. */ mois: { month: string; part: number | null; atteint: boolean }[]; faitLe: string };

const sans = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
const compte = (sql: string, ...x: unknown[]) => sans(() => one<{ n: number }>(sql, ...x)?.n ?? 0, 0);

/** L'année n° `annee` du projet : du jour de sa création (ou de son dernier anniversaire) à la veille du suivant. */
export function periodeDeLAnnee(creeLe: number, annee: number): { du: string; au: string; fin: string } {
  const d = new Date(creeLe), jour = (n: number) => Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()), dit = (t: number) => new Date(t).toISOString().slice(0, 10);
  return { du: dit(jour(annee - 1)), au: dit(jour(annee) - JOUR), fin: dit(jour(annee)) };
}
/** La période, mois par mois ; `entier` : le mois y est du premier au dernier jour. */
export function tranches(du: string, au: string): { month: string; du: string; au: string; entier: boolean }[] {
  const out: { month: string; du: string; au: string; entier: boolean }[] = [];
  for (let m = du.slice(0, 7); m <= au.slice(0, 7); m = moisDecale(m, 1)) { const a = `${m}-01` < du ? du : `${m}-01`, b = dernierJour(m) > au ? au : dernierJour(m); out.push({ month: m, du: a, au: b, entier: a === `${m}-01` && b === dernierJour(m) }); }
  return out;
}

async function compterLAnnee(p: Project, annee: number, at: number): Promise<Brut> {
  const tz = p.settings.timezone || "Europe/Paris", { du, au, fin } = periodeDeLAnnee(p.row.created_at, annee), a = debutDuJour(du, tz), b = debutDuJour(fin, tz), mois = tranches(du, au);
  const points = new Map(all<{ month: string; point_json: string }>("SELECT month,point_json FROM syna_points_du_mois WHERE project_id=? AND month>=? AND month<=?", p.id, du.slice(0, 7), au.slice(0, 7)).map((r) => [r.month, json<{ chiffres?: { cle: string; libelle: string; valeur: number | null }[] }>(r.point_json, {}).chiffres ?? []]));
  const note = (month: string, cle: string) => points.get(month)?.find((c) => c.cle === cle) ?? null;

  // Les demandes : ce qui a été effacé depuis se retrouve dans le point du mois, quand il y en a eu un.
  const enLigneLe = sans(() => one<{ t: number | null }>("SELECT MIN(created_at) t FROM site_publications WHERE project_id=?", p.id)?.t ?? null, null);
  let demandes: Brut["demandes"] = null;
  if (enLigneLe != null && enLigneLe < b) {
    demandes = { n: 0, partiel: false };
    for (const m of mois) {
      const debut = debutDuJour(m.du, tz), bout = Math.min(b, debutDuJour(new Date(Date.parse(`${m.au}T12:00:00Z`) + JOUR).toISOString().slice(0, 10), tz)), garde = m.entier ? note(m.month, "demandes")?.valeur ?? null : null;
      demandes.n += Math.max(demandesRecues(p.id, debut, bout) ?? 0, garde ?? 0);
      // Effacé : ce qui est arrivé, site en ligne, il y a plus de douze mois. Le matin de l'anniversaire, il n'y a encore rien de perdu.
      if (garde == null && Math.max(debut, enLigneLe) < Math.min(bout, at - RETENTION_MS)) demandes.partiel = true;
    }
  }

  const boutique = boutiqueLisible(p);
  let ventes: Ventes = null;
  if (boutique) {
    const s = { commandes: 0, montant: 0, devise: null as string | null, connus: 0, perdus: 0 }, ancien = jourDe(at - 59 * JOUR, tz);
    let muette = false;
    for (const m of mois) {
      const garde = m.entier ? note(m.month, "commandes") : null, argent = m.entier ? note(m.month, "montant") : null;
      if (garde?.valeur != null) { s.commandes += garde.valeur; s.montant += argent?.valeur ?? 0; s.devise ??= /\(([A-Z]{3})\)$/.exec(argent?.libelle ?? "")?.[1] ?? null; s.connus++; continue; }
      const v = await ventesLues(p, m.du, m.au);
      if (!v) { muette = true; break; }
      if (!v.commandes && boutique.soixanteJours && m.du < ancien) { s.perdus++; continue; }
      s.commandes += v.commandes; s.montant += v.total ?? 0; s.devise ??= v.devise; s.connus++;
    }
    ventes = muette ? { raison: "muette", boutique: boutique.nom } : s.connus ? { commandes: s.commandes, montant: Math.round(s.montant * 100) / 100, devise: s.devise, boutique: boutique.nom, partiel: s.perdus > 0 } : { raison: "ancien", boutique: boutique.nom };
  }

  const vues = await visitesDuProjet(p, du, au), src = sans(() => rdvSource(p.id), null), rdv = src ? sans(() => reservationsPrises(p.id, src.kind, a, b).quand.length, 0) : 0;
  // Ce qui était en ligne au bout de l'année : le dernier geste le dit (mise en ligne, retour à une version d'avant, ou retrait).
  const site = sans(() => one<{ action: string; pages: number | null }>("SELECT h.action, s.pages FROM site_live_history h LEFT JOIN site_publications s ON s.id=h.publication_id WHERE h.project_id=? AND h.at<? ORDER BY h.at DESC, h.rowid DESC LIMIT 1", p.id, b), undefined);
  // Un objectif appartient à l'année où son mois se termine : douze mois par année, et jamais un mois encore en cours compté comme manqué.
  const finis = mois.filter((m) => m.au === dernierJour(m.month)).map((m) => m.month);
  const objectifs = all<{ month: string; cible: number; lu: number | null; atteint_at: number | null }>("SELECT month,cible,lu,atteint_at FROM objectifs_du_mois WHERE project_id=? AND arrete_at IS NULL", p.id).filter((o) => finis.includes(o.month));
  return {
    annee, du, au, faitLe: at,
    publications: compte("SELECT COUNT(DISTINCT COALESCE(group_id,id)) n FROM posts WHERE project_id=? AND status='published' AND published_at>=? AND published_at<?", p.id, a, b),
    demandes, ventes, visites: vues.valeur != null ? { n: vues.valeur, boutique: enLigneLe == null } : { raison: vues.muette ? "muette" : "aucune" },
    encaisse: encaisseEntre(p.id, du, au), acceptes: devisAcceptesEntre(p.id, du, au),
    rdv: src && (rdv || src.section.settings?.booking_mode === "live") ? { n: rdv, resto: src.kind === "restaurant" } : null,
    objectifs: { atteints: objectifs.filter((o) => o.atteint_at).length, fixes: objectifs.length },
    pages: site && site.action !== "unpublish" ? site.pages : null,
    changements: compte("SELECT COUNT(*) n FROM theme_versions WHERE project_id=? AND created_at>=? AND created_at<?", p.id, a, b),
    misesEnLigne: compte("SELECT COUNT(*) n FROM site_live_history WHERE project_id=? AND action='publish' AND at>=? AND at<?", p.id, a, b),
    mois: finis.map((month) => { const o = objectifs.find((x) => x.month === month); return { month, part: o ? Math.min(1, (o.lu ?? 0) / Math.max(1, o.cible)) : null, atteint: !!o?.atteint_at }; }),
  };
}

/** Les phrases du bilan, composées à la lecture dans la langue de celui qui lit. */
function dire(b: Brut, projectId: string): BilanAnnee {
  const n = (x: number) => new Intl.NumberFormat(L("fr-FR", "en-GB")).format(x), argent = (x: number, devise = "EUR") => new Intl.NumberFormat(L("fr-FR", "en-IE"), { style: "currency", currency: devise, minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(x);
  const auMoins = (partiel: boolean, x: string) => (partiel ? L(`au moins ${x}`, `at least ${x}`) : x), v = b.ventes, lues = v && !("raison" in v) ? v : null, deLaBoutique = lues ? L(`ta boutique ${lues.boutique}`, `your ${lues.boutique} store`) : "";
  const pasLues = !v ? L("aucune boutique reliée dont je puisse lire les commandes", "no linked store whose orders I can read") : "raison" in v ? (v.raison === "muette" ? L(`ta boutique ${v.boutique} n'a pas répondu ; je réessaie`, `your ${v.boutique} store didn't answer; I'll try again`) : L("Shopify ne laisse relire que les soixante derniers jours", "Shopify only lets me read the last sixty days")) : "";
  const morceaux = L("les mois qui se lisent encore", "the months that can still be read"), gestion = L("tes devis et factures dans le Studio", "your quotes and invoices in the Studio"), sansDoc = L("aucun devis ni aucune facture dans Gestion", "no quote or invoice in Business");
  const lignes: LigneDuBilan[] = [
    { cle: "publications", libelle: L("publications parues", "posts published"), texte: n(b.publications), source: L("tes publications dans le Studio", "your posts in the Studio") },
    b.demandes ? { cle: "demandes", libelle: L("demandes reçues", "requests received"), texte: auMoins(b.demandes.partiel, n(b.demandes.n)), source: L("les formulaires de ton site", "your site's forms") + (b.demandes.partiel ? L(` ; ${morceaux}, car elles s'effacent au bout de douze mois`, `; ${morceaux}, as they're deleted after twelve months`) : "") }
      : { cle: "demandes", libelle: L("demandes reçues", "requests received"), texte: null, raison: pourquoiSansDemandes(projectId) },
    ...(lues ? [
      { cle: "commandes", libelle: L("commandes", "orders"), texte: auMoins(lues.partiel, n(lues.commandes)), source: deLaBoutique + (lues.partiel ? ` ; ${morceaux}` : "") },
      ...(lues.montant != null ? [{ cle: "montant", libelle: L("montant des commandes", "order total"), texte: auMoins(lues.partiel, argent(lues.montant, lues.devise ?? "EUR")), source: deLaBoutique + (lues.partiel ? ` ; ${morceaux}` : "") }] : []),
    ] : [{ cle: "commandes", libelle: L("commandes et leur montant", "orders and their total"), texte: null, raison: pasLues }]),
    b.encaisse == null ? { cle: "encaisse", libelle: L("argent encaissé et devis acceptés", "money received and accepted quotes"), texte: null, raison: sansDoc } : { cle: "encaisse", libelle: L("argent encaissé", "money received"), texte: argent(b.encaisse / 100), source: gestion },
    ...(b.acceptes == null ? [] : [{ cle: "acceptes", libelle: L("devis acceptés", "quotes accepted"), texte: n(b.acceptes), source: gestion }]),
    ...(b.rdv ? [{ cle: "rendez-vous", libelle: b.rdv.resto ? L("réservations prises", "bookings taken") : L("rendez-vous pris", "appointments booked"), texte: n(b.rdv.n), source: L("ton agenda, sans les annulations", "your schedule, cancellations excluded") }] : []),
    "n" in b.visites ? { cle: "visites", libelle: b.visites.boutique ? L("visites de ta boutique", "visits to your store") : L("pages vues sur ton site", "page views on your site"), texte: n(b.visites.n), source: b.visites.boutique ? L("ta boutique Shopify", "your Shopify store") : L("le compteur du Studio, sans suivre personne", "the Studio's counter, tracking no one") }
      : { cle: "visites", libelle: L("visites de ton site", "visits to your site"), texte: null, raison: b.visites.raison === "muette" ? L("ta boutique n'a pas répondu ; je réessaie", "your store didn't answer; I'll try again") : L("ton site n'est pas hébergé par le Studio, et aucune boutique ne donne ses visites", "your site isn't hosted by the Studio, and no store gives its visits") },
    { cle: "objectifs", libelle: L("objectifs du mois atteints", "monthly goals reached"), texte: b.objectifs.fixes ? L(`${b.objectifs.atteints} sur ${b.objectifs.fixes}`, `${b.objectifs.atteints} of ${b.objectifs.fixes}`) : null, ...(b.objectifs.fixes ? { source: L("tes objectifs, comptés dans tes données", "your goals, counted from your data") } : { raison: L("tu n'en as pas fixé cette année", "you didn't set any this year") }) },
    b.pages == null ? { cle: "pages", libelle: L("pages de ton site", "pages on your site"), texte: null, raison: estUneBoutique(projectId) ? L("ta boutique est tenue par sa plateforme, qui seule compte ses pages", "your store is run by its platform, which alone counts its pages") : L("ton site n'est pas en ligne", "your site isn't online") } : { cle: "pages", libelle: L("pages sur ton site", "pages on your site"), texte: n(b.pages), source: b.misesEnLigne ? L(`ton site, mis en ligne ${b.misesEnLigne} fois`, `your site, put online ${b.misesEnLigne} time(s)`) : L("ton site en ligne", "your live site") },
    { cle: "changements", libelle: L("changements sur ton site", "changes to your site"), texte: n(b.changements), source: L("les versions enregistrées dans le Studio", "the versions saved in the Studio") },
  ];
  return { annee: b.annee, du: jourEnClair(b.du, true), au: jourEnClair(b.au, true), lignes, mois: b.mois, faitLe: jourEnClair(jourDe(b.faitLe, "Europe/Paris"), true) };
}

/** Une boutique qui n'avait pas répondu ce jour-là : on ne la redemande pas plus d'une fois par heure. */
const aReprendre = (b: Brut, at: number) => at - b.faitLe > 3_600_000 && ((!!b.ventes && "raison" in b.ventes && b.ventes.raison === "muette") || ("raison" in b.visites && b.visites.raison === "muette"));
/** Le bilan de l'année n° `annee`, déjà gardé ou compté maintenant ; null : cette année-là n'est pas finie. */
export async function bilanDeLAnnee(p: Project, annee: number, at = now()): Promise<BilanAnnee | null> {
  if (annee < 1 || annee > anniversaire(p.row.created_at, at).annees) return null;
  const r = one<{ bilan_json: string }>("SELECT bilan_json FROM bilans_annee WHERE project_id=? AND annee=?", p.id, annee), garde = r ? json<Brut | null>(r.bilan_json, null) : null;
  if (garde && !aReprendre(garde, at)) return dire(garde, p.id);
  const neuf = await compterLAnnee(p, annee, at), brut = garde ? { ...garde, ventes: neuf.ventes, visites: neuf.visites, faitLe: at } : neuf;
  run("INSERT INTO bilans_annee(project_id,annee,bilan_json,created_at) VALUES(?,?,?,?) ON CONFLICT(project_id,annee) DO UPDATE SET bilan_json=excluded.bilan_json", p.id, annee, JSON.stringify(brut), at);
  return dire(brut, p.id);
}

/**
 * Le matin de l'anniversaire, le travail de fond compte le bilan et le lui annonce, une seule fois. Un anniversaire passé depuis plus
 * de quinze jours (un ancien projet) se compte aussi, sans être annoncé comme une nouvelle.
 */
export async function preparerLesBilans(at = now()): Promise<number> {
  let faits = 0;
  for (const x of all<{ id: string; user_id: string; created_at: number; settings_json: string }>("SELECT id,user_id,created_at,settings_json FROM projects WHERE archived=0 AND hidden=0 AND created_at<=?", at - 364 * JOUR)) {
    try {
      const { annees, prochain } = anniversaire(x.created_at, at), tz = json<{ timezone?: string }>(x.settings_json, {}).timezone || "Europe/Paris";
      if (annees < 1 || Number(formatInTimeZone(at, tz, "H")) < 8 || one("SELECT 1 FROM bilans_annee WHERE project_id=? AND annee=?", x.id, annees) || !projectPlan(x.id)) continue;
      await runWithLang({ ui: userLang(x.user_id) }, async () => {
        const p = loadProject(x.id);
        await bilanDeLAnnee(p, annees, at); faits++;
        if (prochain - at > 350 * JOUR) notify(p.userId, p.id, annees > 1 ? L(`${p.name} a ${annees} ans : ton bilan de l'année est prêt`, `${p.name} is ${annees}: your year in review is ready`) : L(`${p.name} a un an : ton bilan de l'année est prêt`, `${p.name} is one year old: your year in review is ready`), L("Tes vrais chiffres de l'année, à lire et à imprimer, sous ta constellation.", "Your real figures for the year, to read and print, under your constellation."), "success", "pilote?bilan=1");
      });
    } catch { /* un projet illisible n'arrête pas les autres */ }
  }
  return faits;
}
