/**
 * Où en est le projet ? Étapes concrètes (informations, logo, boutique ou site, visuels, vidéo, publications
 * relues, publications prévues) calculées à partir de ce que le studio a déjà, et la PROCHAINE étape conseillée,
 * avec l'onglet où la faire. Aucune donnée inventée : une étape est faite seulement si son résultat existe.
 */
export type ProgressInput = {
  business?: "products" | "services";
  product: { name?: string; questions?: { required?: boolean; answer?: string }[] };
  /** Produits en vente au Catalogue : une boutique montée avec SINA n'a pas de « produit principal », ses fiches suffisent. */
  enVente?: number;
  /** Vidéos comprises dans son forfait (0 : on ne lui en réclame pas une). Absent : on ne sait pas, on la propose. */
  videosDuForfait?: number;
  /** Nombre d'éléments manquants dans la fiche d'activité (services). */
  missingActivity?: number;
  brand: { logo?: { assetId?: string | null; status?: string; provisional?: boolean } } | null;
  theme: unknown | null;
  /** Le site fait par SINA : il existe avant d'être un thème installable. `valide` : le client l'a gardé. */
  siteDeSina?: { valide: boolean } | null;
  counts: Record<string, number>;
  posts: Record<string, number>;
};

export type ProgressStep = { id: string; label: [fr: string, en: string]; /** Ce qu'il faut faire (bouton « Prochaine étape »). */ action: [fr: string, en: string]; hint: [fr: string, en: string]; tab: string; done: boolean };

export function projectProgress(d: ProgressInput): { steps: ProgressStep[]; done: number; next: ProgressStep | null } {
  const svc = d.business === "services";
  const n = (k: string) => d.counts[k] ?? 0;
  const p = (k: string) => d.posts[k] ?? 0;
  const visuals = n("social") + n("scene") + n("lifestyle") + n("packshot") + n("packshot-v2") + n("banner") + n("ad");
  const posts = Object.values(d.posts).reduce((a, b) => a + b, 0);
  const required = (d.product.questions ?? []).filter((q) => q.required && !q.answer).length;
  const steps: ProgressStep[] = [
    {
      id: "info",
      action: svc ? ["Compléter l'activité", "Complete the business details"] : ["Compléter le produit", "Complete the product details"],
      label: svc ? ["Activité renseignée", "Business details"] : ["Produit renseigné", "Product details"],
      hint: svc ? ["Prestations, zone, contact et horaires.", "Services, area, contact and hours."] : ["Nom du produit et réponses aux questions importantes.", "Product name and answers to the key questions."],
      tab: "produit",
      done: svc ? (d.missingActivity ?? 0) === 0 : (!!d.product.name?.trim() || (d.enVente ?? 0) > 0) && required === 0,
    },
    {
      id: "logo",
      action: ["Choisir le logo", "Choose the logo"],
      label: ["Logo choisi", "Logo chosen"],
      hint: ["Choisissez une proposition : elle devient le logo de toute la marque.", "Pick a proposal: it becomes the logo of the whole brand."],
      tab: "marque",
      done: !!d.brand?.logo?.assetId && !d.brand.logo.provisional,
    },
    {
      id: "site",
      // SINA l'a fait et il attend son avis : on ne lui demande pas de composer un site qu'il a sous les yeux (vu le 23 décembre 2026).
      action: d.siteDeSina
        ? svc ? ["Valider le site", "Approve the website"] : ["Valider la boutique", "Approve the store"]
        : svc ? ["Créer le site avec SINA", "Build the website with SINA"] : ["Créer la boutique avec SINA", "Build the store with SINA"],
      label: svc ? ["Site créé", "Website built"] : ["Boutique créée", "Store built"],
      hint: d.siteDeSina
        ? ["Regardez chaque page, changez ce que vous voulez, puis dites-lui que tout vous va.", "Look at each page, change what you want, then tell her you are happy with it."]
        : svc ? ["SINA crée votre site à partir de votre marque.", "SINA builds your website from your brand."] : ["SINA crée votre boutique à partir de votre marque.", "SINA builds your store from your brand."],
      tab: "boutique",
      done: !!d.theme || !!d.siteDeSina?.valide,
    },
    {
      id: "visuals",
      action: ["Créer des visuels", "Create visuals"],
      label: ["Visuels créés", "Visuals created"],
      hint: ["Au moins trois visuels (photos de mise en scène, publications).", "At least three visuals (staged photos, posts)."],
      tab: "images",
      done: visuals >= 3,
    },
    // Son forfait n'a pas de vidéo : on ne lui réclame pas ce qu'il ne peut pas créer.
    ...(d.videosDuForfait === 0 && !n("video")
      ? []
      : [
          {
            id: "video",
            action: ["Créer une vidéo", "Create a video"],
            label: ["Vidéo créée", "Video created"],
            hint: ["Une première vidéo pour les réseaux sociaux.", "A first video for social media."],
            tab: "videos",
            done: n("video") > 0,
          } satisfies ProgressStep,
        ]),
    {
      id: "review",
      // Rien à relire tant que rien n'est écrit : on ne demande pas de relire des publications qui n'existent pas (vu le 23 décembre 2026).
      action: posts ? ["Relire les publications", "Review the posts"] : ["Préparer la première publication", "Prepare the first post"],
      label: ["Publications relues", "Posts reviewed"],
      hint: posts
        ? ["Rien n'est publié sans votre accord : relisez et approuvez.", "Nothing is posted without your approval: review and approve."]
        : ["Dites à SINA ce que vous voulez annoncer : rien n'est publié sans votre accord.", "Tell SINA what you want to announce: nothing is posted without your approval."],
      tab: "publications",
      done: posts > 0 && p("review") + p("planned") + p("draft") === 0,
    },
    {
      // Une publication validée attend son jour au calendrier : c'est lui qui la publie, d'un geste.
      id: "scheduled",
      action: ["Prévoir les prochaines publications", "Plan the next posts"],
      label: ["Publications prévues", "Posts planned"],
      hint: ["Chaque publication validée attend son jour : vous la publiez d'un geste.", "Each approved post waits for its day: you publish it in one tap."],
      tab: "calendrier",
      done: p("approved") + p("scheduled") + p("published") > 0,
    },
  ];
  const done = steps.filter((s) => s.done).length;
  return { steps, done, next: steps.find((s) => !s.done) ?? null };
}

/** Ce qui manque encore dans CET espace, ou null : jamais l'étape d'un autre onglet. */
export const etapeDeLEspace = (p: { steps: ProgressStep[] }, tab: string): ProgressStep | null => p.steps.find((s) => s.tab === tab && !s.done) ?? null;
