import type { DashboardData, DashboardStep } from "@/lib/syna-agent/dashboard";
import type { JobView } from "./project-context";

type Memory = DashboardData["company"];
export const signals = {
  later: ["À venir", "Upcoming"],
  active: ["En cours", "In progress"],
  done: ["Validé", "Approved"],
  review: ["À vérifier", "Check"],
  conflict: ["Ancien tarif", "Old price"],
  idea: ["Piste à tester", "Idea to test"],
} as const;
export type Signal = keyof typeof signals;

export function evidenceAt(m: Memory, n: number) {
  const alerts =
    m?.alerts.filter(
      (a) => n === 4 || { site: 5, blog: 7, publications: 7, videos: 7, publicites: 8, fichiers: 9 }[a.area] === n,
    ) ?? [];
  const opportunity = n === 7 || n === 9 ? m?.opportunity : null;
  return { alerts, opportunity };
}

// Les tâches de fond du Studio continuent après la livraison. Une étape choisie à l'écran
// ou une demande en attente d'accord ne constitue jamais une preuve d'exécution.
const jobs: [RegExp, number, string, string][] = [
  [/^project\.prepare$/, 1, "Je prépare ton projet.", "I’m preparing your project."],
  [/^syna\.posts\.plan$/, 7, "Je prépare ton calendrier éditorial.", "I’m planning your posts."],
  [/^syna\.product\.gallery$/, 5, "Je prépare les images de ta fiche produit.", "I’m preparing your product gallery."],
  [/^(syna\.brand|brand\.|logo\.)/, 2, "Je travaille sur ton identité de marque.", "I’m working on your brand identity."],
  [/^(syna\.angles|strategy\.)/, 3, "Je prépare tes angles marketing.", "I’m preparing your marketing angles."],
  [/^(catalogue|product)\./, 4, "Je travaille sur ton catalogue.", "I’m working on your catalogue."],
  [/^(syna\.(site|dessin)|shop\.|theme\.)/, 5, "Je travaille sur ton site.", "I’m working on your website."],
  [/^shopify\.push$/, 6, "Je transfère ton site vers Shopify.", "I’m transferring your site to Shopify."],
  [/^(social\.|posts?\.draft)/, 7, "Je prépare tes publications.", "I’m preparing your posts."],
  [/^post\.publish$/, 7, "Ta publication est en cours de diffusion.", "Your post is being published."],
  [/^blog\./, 7, "Je travaille sur ton article.", "I’m working on your article."],
  [/^calendar\./, 7, "Je prépare ton calendrier.", "I’m preparing your calendar."],
  [/^(video|ugc)\./, 7, "Je prépare ta vidéo.", "I’m working on your video."],
  [/^ads?\./, 8, "Je travaille sur ta publicité.", "I’m working on your ad."],
  [/^syna\.point-du-mois$/, 9, "Je prépare ton bilan du mois.", "I’m preparing your monthly report."],
  [/^files\.classify$/, 9, "Je classe tes fichiers.", "I’m organising your files."],
];

type Activity = Pick<JobView, "type" | "status" | "alive" | "mediaTarget"> &
  Partial<Pick<JobView, "id" | "createdAt" | "startedAt" | "progress">>;
export type Work = { phase: number; fr: string; en: string; progress?: number };

function activity(job: Activity): Work | null {
  if (job.status !== "running" || !job.alive) return null;
  if (job.type.startsWith("image.") && job.mediaTarget) {
    return {
      phase: { brand: 2, site: 5, post: 7, ad: 8, files: 9 }[job.mediaTarget],
      fr: "Je travaille sur ton visuel.",
      en: "I’m working on your image.",
    };
  }
  if (job.type.startsWith("video.") && job.mediaTarget === "ad")
    return { phase: 8, fr: "Je prépare ta vidéo publicitaire.", en: "I’m working on your video ad." };
  const match = jobs.find(([pattern]) => pattern.test(job.type));
  return match ? { phase: match[1], fr: match[2], en: match[3] } : null;
}

// L’API renvoie les tâches récentes en premier. Garder la plus ancienne en tête
// jusqu’à son arrêt, sans déplacer SINA à chaque arrivée d’une tâche parallèle.
export function liveBranches(active: readonly Activity[]) {
  const started = (job: Activity) => job.startedAt ?? job.createdAt ?? 0;
  const byPhase = new Map<number, Work>();
  for (const job of [...active].sort((a, b) => started(a) - started(b) || (a.id ?? "").localeCompare(b.id ?? ""))) {
    const work = activity(job);
    if (!work || byPhase.has(work.phase)) continue;
    if (job.progress && job.progress > 0 && job.progress < 1) work.progress = job.progress;
    byPhase.set(work.phase, work);
  }
  return [...byPhase.values()];
}

export function liveBranch(active: readonly Activity[]) {
  return liveBranches(active)[0] ?? null;
}

export function branches(data: DashboardData) {
  if (!data.network) return [];
  const { counts: c, reviews } = data.network;
  const brand = data.brand;
  const sizes = [
    data.fiche.filter((f) => !f.later).length + data.notes.length,
    Math.max(
      c.marque,
      Number(!!brand?.name) + Number(!!brand?.logo) + Number(!!brand?.colors.length) + Number(!!brand?.slogan),
    ),
    Math.max(c.angles, Number(!!data.angle)),
    c.offre,
    c.site,
    Number(data.steps.some((step) => step.n === 6 && step.status === "done")),
    c.publications + c.videos + c.calendrier,
    c.publicites,
    c.fichiers,
  ];
  return data.steps.map((step) => {
    const { n, status } = step;
    const size = sizes[n - 1] ?? 0;
    const { alerts, opportunity } = evidenceAt(data.company, n);
    const checks = reviews.filter((r) => r.phase === n);
    const state: Signal = alerts.some((a) => a.linked)
      ? "conflict"
      : checks.length || alerts.length || status === "review"
        ? "review"
        : opportunity
          ? "idea"
          : status === "done"
            ? "done"
            : status === "doing" || size
              ? "active"
              : "later";
    return { step, size, state, checks, alerts, opportunity };
  });
}
export type Branch = ReturnType<typeof branches>[number];
export function defaultBranch(list: Branch[], data: DashboardData) {
  const find = (state: Signal) => list.find((b) => b.state === state);
  const current = list.find((b) => b.step.n === data.current);
  // Privilégier le support à relire quand le même écart apparaît dans l'offre et dans le support.
  return (
    list.find((b) => b.state === "conflict" && b.step.n !== 4) ??
    find("conflict") ??
    find("review") ??
    (data.building ? current : null) ??
    find("idea") ??
    (data.started ? current : null) ??
    find("active") ??
    current ??
    list[0]
  );
}

export function branchLabel(branch: Branch, t: (fr: string, en: string) => string) {
  const { step, state } = branch;
  if (state === "later") {
    // Une étape que le client a choisi de passer (les angles, par exemple) est sans objet, jamais « en retard ».
    if (step.status === "skipped") return t("Sans objet", "Not needed");
    if (!step.ready) return t("Indisponible", "Unavailable");
  }
  if (state === "review" && step.status === "review") return t("À valider", "Awaiting approval");
  if (state === "active" && step.status !== "doing") return t("Commencé", "Started");
  if (state === "conflict") return t("Ancien tarif repéré", "Previous price found");
  return t(signals[state][0], signals[state][1]);
}

/** Ce que « Ce que SINA sait de toi » a à montrer : ses réponses, ses notes, ses choix, ses mots, ses faits. */
export function lignesDeSaFiche(d: Pick<DashboardData, "fiche" | "notes" | "savoir">): number {
  const v = d.savoir;
  return d.fiche.length + (v ? v.notes.length + v.choix.length + v.mots.length + (v.faits?.length ?? 0) : d.notes.length);
}

export function sectionFor(step: DashboardStep, services: boolean) {
  return [
    null,
    null,
    "marque",
    "strategie",
    services ? "produit" : "catalogue",
    "boutique",
    "connexions",
    "publications",
    "publicites",
    "fichiers",
  ][step.n];
}

/** Le nom court de chaque étape, pour les petits écrans et la barre du bas. */
export const short: readonly (readonly [string, string])[] = [
  ["Rencontre", "Intro"],
  ["Marque", "Brand"],
  ["Angles", "Angles"],
  ["Activité", "Business"],
  ["Site", "Website"],
  ["Mise en ligne", "Go live"],
  ["Publications", "Posts"],
  ["Publicité", "Ads"],
  ["Suivi", "Insights"],
] as const;
