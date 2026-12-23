import { assertAdvertising } from "../job-entitlements";
/**
 * Annonces publicitaires d'une campagne (angle, texte principal, titre, bouton) dans la langue des contenus
 * de l'action (`contentLang()`) : une campagne peut être en anglais pour une boutique en français.
 * Avec l'IA si elle est disponible pour le client, sinon modèles locaux honnêtes construits à partir
 * des faits produit confirmés, du nom de marque et des angles de la stratégie (aucun chiffre ni avis inventé).
 * Serveur uniquement.
 */
import { adIntent, skillReference } from "../ai/skills";
import { randomUUID } from "node:crypto";
import { stableKey } from "../ai/keys";
import { currentTrace } from "../ai/trace";
import { z } from "zod";
import { pick, type Lang } from "../i18n";
import { contentLang, L, uiLang, withContentLang } from "../i18n-server";
import { lintClaims, lintHollow, scrubClaims } from "../ai/tasks";
import { areaMentioned, howToBook, unknownText } from "./services-text";
import { llmConfigured, llmJson } from "../ai/llm";
import { brainView } from "../ai/context";
import { charter, langName, placeholder } from "../ai/prompts";
import type { Project } from "../projects";
import { nomDeLOffre } from "../faits-du-projet";
import { META_HEADLINE_MAX, adPolicyIssues, aiCraftReview, audienceIssues, brandCraftBrief, craftLoop, honestTestBudget, type CraftQuality } from "./ad-craft";

export type AdDraft = {
  angle: string;
  primary: string;
  headline: string;
  cta: string;
  /** Accroche des 3 premières secondes : texte à l'écran et première ligne (10 mots au plus). */
  hook?: string;
  /** Description de lien (Meta, 30 caractères au plus). */
  description?: string;
  /** Création à utiliser (format, premier plan, texte à l'écran), dans la langue de l'interface. */
  visual?: string;
  /** Levier testé (démonstration, détail, situation d'usage, objection, curiosité, cadeau). */
  lever?: string;
};

/** Plan de test d'une campagne, rédigé pour le marchand (langue de l'interface). Aucun résultat n'est promis. */
export type AdStrategy = {
  summary: string;
  audiences: { name: string; who: string; signals: string; why: string }[];
  structure: string[];
  budget: { daily: string; duration: string; total: string; rule: string; note: string };
  tests: { variable: string; hypothesis: string }[];
  kpis: string[];
  hooks: { text: string; visual: string; lever: string }[];
  quality?: CraftQuality;
  by: "ai" | "local";
};

/** Boutons d'appel à l'action proposés par les gestionnaires de publicités (même ordre dans les deux langues). */
export const AD_CTAS: Record<Lang, string[]> = {
  fr: ["Découvrir", "Acheter", "En savoir plus", "Voir le produit", "S'inscrire"],
  en: ["Discover", "Shop now", "Learn more", "View product", "Sign up"],
};

/** Boutons des annonces d'une entreprise de services : prendre rendez-vous, demander un devis, appeler… */
export const SERVICE_AD_CTAS: Record<Lang, string[]> = {
  fr: ["Prendre rendez-vous", "Demander un devis", "Appeler", "En savoir plus", "Nous contacter"],
  en: ["Book now", "Get a quote", "Call now", "Learn more", "Contact us"],
};

/** Boutons proposés pour ce projet (produits ou services), dans la langue demandée. */
export const adCtas = (p: Pick<Project, "business">, lang: Lang) => (p.business === "services" ? SERVICE_AD_CTAS : AD_CTAS)[lang];

/** Bouton principal d'une entreprise de services selon son mode de contact. */
function serviceCta(p: Project, lang: Lang): string {
  const ctas = SERVICE_AD_CTAS[lang];
  const mode = p.services?.contactMode;
  return mode === "booking" ? ctas[0] : mode === "quote" ? ctas[1] : mode === "call" ? ctas[2] : ctas[4];
}

const str = z.preprocess((v) => (v == null ? "" : typeof v === "string" ? v : String(v)), z.string());
const list = <T extends z.ZodTypeAny>(item: T, max: number) => z.preprocess((v) => (Array.isArray(v) ? v.slice(0, max) : []), z.array(item));
const AdSchema = z.object({ angle: str, lever: str.optional(), hook: str.optional(), primary: str, headline: str, description: str.optional(), cta: str, visual: str.optional() });
const AdPlanSchema = z.object({
  strategy: z.preprocess((v) => v ?? {}, z.object({
    summary: str,
    audiences: list(z.object({ name: str, who: str, signals: str, why: str }), 3),
    structure: list(str, 6),
    tests: list(z.object({ variable: str, hypothesis: str }), 4),
    kpis: list(str, 5),
  })),
  hooks: list(z.object({ text: str, visual: str, lever: str }), 5),
  ads: z.array(AdSchema).min(1),
});
type AdPlan = z.infer<typeof AdPlanSchema>;

/** Consignes du media buyer et concepteur-rédacteur (produits) ; les entreprises de services gardent leurs règles propres. */
function adSystem(p: Project, lang: Lang, ctas: string[]): string {
  const services = p.business === "services";
  const ui = langName(uiLang());
  return `${charter(lang)}

Rôle : media buyer senior et concepteur-rédacteur d'une agence à la performance (Meta, TikTok, Google, Pinterest). Tu prépares une campagne de TEST prête à monter dans les gestionnaires de publicités : audiences, accroches, annonces et plan de test. ${services ? `ENTREPRISE DE SERVICES (pas de produit, pas de panier, pas de livraison) : l'objectif est de faire prendre rendez-vous, demander un devis ou appeler. Appuie-toi sur les prestations, la zone, les horaires et le mode de contact du contexte ; jamais de tarif, de diplôme, de certification, d'assurance, d'expérience, d'avis ni de délai d'intervention qui n'y figure pas. Le bouton le plus adapté au mode de contact est « ${serviceCta(p, lang)} ».` : "Tu t'appuies sur les angles de la stratégie, les faits confirmés et les observations visuelles du produit."}
Méthode, dans cet ordre :
1. Audiences : 2 ou 3 hypothèses testables ; « who » (des adultes : pour un produit d'enfant, les parents ou l'entourage, jamais des enfants), « signals » (ciblage large Advantage+, centres d'intérêt, comportements, audience similaire quand des acheteurs existent), « why » ; aucune donnée chiffrée inventée sur la cible.
2. Leviers : un levier différent par annonce (démonstration, détail qui intrigue, situation d'usage, objection levée, curiosité, idée cadeau), chacun fondé sur un fait confirmé ou un détail visible.
3. Accroches des 3 premières secondes (« hooks », 3 à 5) : « text » = texte à l'écran, 10 mots au plus, concret et propre au produit ; « visual » = ce qu'on voit dès la première seconde (mouvement, gros plan, geste). Pas de question vague (« Vous cherchez le cadeau idéal ? »), pas de slogan.
4. Annonces (accroche → bénéfice concret → preuve → appel) : « hook » (l'accroche retenue) ; « primary » : PREMIÈRE LIGNE de 125 caractères au plus qui porte l'accroche écrite, puis 1 ou 2 phrases courtes (bénéfice concret, puis preuve : fait confirmé ou détail visible) ; « headline » 3 à 6 mots, ${META_HEADLINE_MAX} caractères au plus (titre Meta), sans « ! » ni « ? » ; « description » 30 caractères au plus ; « cta » choisi exactement dans : ${ctas.join(" | ")} ; « visual » : la création à utiliser (format 9:16 ou 1:1, premier plan, texte à l'écran) ; « lever » ; « angle » 2 à 5 mots.
5. Plan de test : « structure » (une campagne, UN SEUL ensemble d'annonces en ciblage large qui contient toutes les annonces, placements ; jamais un ensemble par audience avec un petit budget ; une seule variable testée à la fois, l'accroche d'abord), « tests » (variable + hypothèse), « kpis » (taux d'arrêt sur 3 s, taux de clic, coût par clic, coût par achat ou par contact) ; aucun résultat promis. Le budget d'essai est un CONSEIL calculé par le studio (donné dans la demande) : ne propose pas d'autre montant, ne promets aucun résultat, et le studio ne dépense jamais rien.
Règles des régies : Meta : aucun attribut personnel affirmé ou sous-entendu (« Vous êtes stressé ? », « votre acné »), pas d'avant / après corporel ; TikTok : texte de 100 caractères au plus, ton natif ; Google : pas de mots en MAJUSCULES, pas de ponctuation répétée (« !! »), pas de « cliquez ici ». Aucune promotion, aucun avis, aucune note, aucun prix barré, aucun chiffre ni délai absent du contexte.
Exemple (gourde fictive, faits supposés confirmés) : excellent : hook « Le bouchon se visse d'un quart de tour », visuel « gros plan, la main visse le bouchon dès la 1re seconde » ; médiocre : « Découvrez notre gourde révolutionnaire ! ».
Langues : « hooks.text », « hook », « angle », « primary », « headline », « description » en ${langName(lang)}, même si le contexte est dans une autre langue (traduis et adapte les faits, sans en ajouter) ; « strategy », « hooks.visual », « hooks.lever », « visual » et « lever » en ${ui} (ils s'adressent au marchand).`;
}

/** Propose `count` annonces et leur plan de test dans la langue des contenus de l'exécution en cours. */
export async function draftAds(p: Project, opts: { userId: string; count?: number; objective?: string; audience?: string; networks?: string[] }): Promise<{ ads: AdDraft[]; by: "ai" | "local"; strategy: AdStrategy }> {
  assertAdvertising(p.id);
  const lang = contentLang();
  const count = Math.max(1, Math.min(6, opts.count ?? 3));
  if (llmConfigured()) {
    const services = p.business === "services";
    const ctas = adCtas(p, lang);
    const budget = honestTestBudget(p, uiLang());
    const b = { userId: opts.userId, projectId: p.id };
    // Clés d'usage stables : la tâche en cours (reprise sans double débit), sinon cette demande ; un tour par appel.
    const scope = currentTrace().jobId ?? randomUUID();
    let drafts = 0;
    const adView = brainView(p, "advertising");
    const brief = `${opts.objective ? `Objectif de la campagne : ${opts.objective}.\n` : ""}${opts.audience ? `Audience indiquée par le marchand : ${opts.audience}.\n` : ""}${opts.networks?.length ? `Réseaux : ${opts.networks.join(", ")}.\n` : ""}Budget de test calculé par le studio : ${budget.daily} ; ${budget.duration} ; ${budget.total}. Règle de décision : ${budget.rule}`;
    const ask = (feedback?: string) => llmJson(
      {
        task: "ad_creative",
        ...b,
        usageKey: stableKey("ads", p.id, scope, "draft", drafts++),
        system: adSystem(p, lang, ctas),
        context: `${adView.stable}\n${brandCraftBrief(p, adView.kept)}`,
        // Compétences publicitaires : annonces pour les réseaux sociaux quand des réseaux sont choisis.
        reference: skillReference(adIntent(p, opts.networks?.length ? "social" : undefined)),
        prompt: `Prépare la campagne de test : ${count} annonce(s).\n${brief}${feedback ? `\nCorrections exigées par le directeur de création et le contrôle qualité sur la proposition précédente (à appliquer toutes, sans rien inventer) :\n${feedback}` : ""}
Réponds { "strategy": { "summary": "…", "audiences": [ { "name": "…", "who": "…", "signals": "…", "why": "…" } ], "structure": ["…"], "tests": [ { "variable": "…", "hypothesis": "…" } ], "kpis": ["…"] }, "hooks": [ { "text": "…", "visual": "…", "lever": "…" } ], "ads": [ { "angle": "…", "lever": "…", "hook": "…", "primary": "…", "headline": "…", "description": "…", "cta": "…", "visual": "…" } ] }.`,
        maxTokens: 9000,
      },
      AdPlanSchema,
    );
    const lint = (r: AdPlan) => [...adProblems(r.ads.slice(0, count), p), ...adPolicyIssues(r.ads.slice(0, count), p), ...audienceIssues(r.strategy.audiences, p)];
    const { best: r, quality } = await craftLoop<AdPlan>("ads", {
      draft: ask,
      lint,
      review: (r, round) => aiCraftReview({ ...b, usageKey: stableKey("ads", p.id, scope, "review", round) }, p, "ads", { strategy: r.strategy, hooks: r.hooks, ads: r.ads.slice(0, count) }, `Objectif : ${opts.objective ?? "non précisé"}. Boutons autorisés : ${ctas.join(" | ")}.`),
    });
    const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n + 1).replace(/\s+\S*$/, "").replace(/[\s,;:·-]+$/, "") : t);
    const ads = r.ads.slice(0, count).map((a) => {
      const clean = scrubClaims({ primary: a.primary, headline: a.headline, angle: a.angle, hook: a.hook ?? "", description: a.description ?? "" }, p).content;
      return { ...a, ...clean, headline: cut(clean.headline, META_HEADLINE_MAX), description: cut(clean.description, 30), cta: ctas.includes(a.cta) ? a.cta : services ? serviceCta(p, lang) : ctas[0] };
    });
    const hooks = r.hooks.map((h) => ({ ...h, text: scrubClaims({ text: h.text }, p).content.text }));
    return { ads, by: "ai", strategy: { ...r.strategy, budget, hooks, quality, by: "ai" } };
  }
  return { ads: localAds(p, lang, count), by: "local", strategy: localAdStrategy(p, lang, opts) };
}

/** Défauts d'annonces rédigées par l'IA, formulés comme consignes de correction. */
export function adProblems(ads: AdDraft[], p: Project): string[] {
  const out: string[] = [];
  ads.forEach((a, i) => {
    for (const c of lintClaims({ primary: a.primary, headline: a.headline }, p)) out.push(L(`Annonce ${i + 1}, ${c.path} : « ${c.term} » (${c.label}) n'est pas confirmé, retire-le.`, `Ad ${i + 1}, ${c.path}: "${c.term}" (${c.label}) is not confirmed, remove it.`));
    for (const h of lintHollow({ primary: a.primary, headline: a.headline })) out.push(L(`Annonce ${i + 1}, ${h.path} : formule creuse « ${h.term} », remplace-la par un fait concret.`, `Ad ${i + 1}, ${h.path}: empty phrase "${h.term}", replace it with a concrete fact.`));
    if (a.headline.length > META_HEADLINE_MAX) out.push(L(`Annonce ${i + 1} : titre de ${a.headline.length} caractères, ${META_HEADLINE_MAX} au plus (titre Meta).`, `Ad ${i + 1}: headline is ${a.headline.length} characters, ${META_HEADLINE_MAX} at most (Meta headline).`));
  });
  return out;
}

/**
 * Modèles locaux FR/EN, construits comme ceux d'un concepteur-rédacteur : accroche des 3 premières secondes en
 * première ligne, bénéfice ou détail concret, preuve (fait confirmé), bouton ; un levier différent par annonce.
 * Les angles et faits de la stratégie sont rédigés dans la langue du projet : ils ne sont repris tels quels que si
 * la campagne est dans cette langue ; sinon le texte reste générique, avec des espaces réservés à compléter.
 */
export function localAds(p: Project, lang: Lang, count = 3): AdDraft[] {
  if (p.business === "services") return withContentLang(lang, () => localServiceAds(p, lang, count));
  const sameLang = (p.settings.language ?? "fr") === lang;
  const en = lang === "en";
  const brand = p.brand?.name?.trim() || "";
  const product = nomDeLOffre(p) || (en ? "our product" : "notre produit");
  const who = brand && brand.toLowerCase() !== product.toLowerCase() ? `${brand} · ${product}` : product;
  const ph = (what: string) => placeholder(lang, what);
  const tagline = sameLang ? p.brand?.tagline?.trim() : "";
  const confirmed = sameLang ? p.product.facts.filter((f) => f.status === "confirmed" && f.value.trim()) : [];
  const facts = confirmed.map((f) => (en ? `${f.label}: ${f.value}` : `${f.label} : ${f.value}`));
  const angles = sameLang ? (p.strategy?.angles ?? []).filter((a) => a.title.trim()) : [];
  const ctas = AD_CTAS[lang];
  const words = (t: string, n: number) => t.split(/\s+/).filter(Boolean).slice(0, n).join(" ");
  const firstSentence = (t: string) => t.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, "").trim();
  const short = (t: string, n: number) => (t.length > n ? t.slice(0, n + 1).replace(/\s+\S*$/, "") : t);
  const description = short(brand || product, 30);
  const visuals = [
    L("9:16 : le produit en main en gros plan dès la première image, texte de l'accroche en haut ; coupe sur un détail à 2 s.", "9:16: close-up of the product in hand from the very first frame, hook text at the top; cut to a detail at 2 s."),
    L("1:1 : photo en situation plein cadre, accroche en bas ; deuxième image : le détail cité dans le texte.", "1:1: full-frame lifestyle photo, hook at the bottom; second frame: the detail quoted in the copy."),
    L("9:16 : le produit seul sous une lumière franche, rotation lente, accroche en 6 mots au plus.", "9:16: the product alone under crisp light, slow turn, hook in 6 words max."),
    L("4:5 : carrousel, une carte par fait confirmé, le produit sur chaque carte.", "4:5: carousel, one card per confirmed fact, the product on every card."),
  ];
  const out: AdDraft[] = [];

  angles.slice(0, count).forEach((a, i) => {
    const fact = facts[i % Math.max(1, facts.length)];
    const idea = a.idea.trim();
    const hook = words(idea ? firstSentence(idea) : en ? `${product}: ${a.title.toLowerCase()}` : `${product} : ${a.title.toLowerCase()}`, 10);
    out.push({
      angle: a.title,
      lever: a.title,
      hook,
      primary: [idea || (en ? `Meet ${product}.` : `Découvrez ${product}.`), fact ? `${fact}.` : ""].filter(Boolean).join("\n\n"),
      headline: short(tagline || (en ? `${product}, up close` : `Découvrez ${product}`), META_HEADLINE_MAX),
      description,
      cta: ctas[i % 3 === 0 ? 0 : i % 3 === 1 ? 2 : 3],
      visual: visuals[i % visuals.length],
    });
  });

  const v0 = confirmed[0]?.value.trim();
  const v1 = confirmed[1]?.value.trim();
  const lower = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  const generic: AdDraft[] = en
    ? [
        { angle: "The detail", lever: L("Détail qui intrigue", "Intriguing detail"), hook: v0 && v0.split(/\s+/).length <= 7 ? `Up close: ${lower(v0)}` : `${product}, up close`, primary: `${v0 && v0.split(/\s+/).length <= 7 ? `Up close: ${lower(v0)}.` : `${product}, up close.`}\n\n${(v0 && v0.split(/\s+/).length <= 7 ? facts.slice(1, 3) : facts.slice(0, 1)).map((f) => `${f}.`).join("\n") || ph("key benefit, confirmed")}\n\n${who}.`, headline: short(`${product}, up close`, META_HEADLINE_MAX), description, cta: ctas[3], visual: visuals[0] },
        { angle: "Everyday use", lever: L("Situation d'usage", "Use case"), hook: short(`${product}, in real life`, 60), primary: `${product}, in real life.\n\n${ph("how and when it is used")}${facts[1] ? `\n\n${facts[1]}.` : ""}`, headline: short(brand ? `${brand}, every day` : "Made for every day", META_HEADLINE_MAX), description, cta: ctas[2], visual: visuals[1] },
        { angle: "Meet it", lever: L("Découverte", "Discovery"), hook: short(tagline || `This is ${product}`, 60), primary: `${tagline ? `${tagline.replace(/[.!]+$/, "")}.` : `Meet ${who}.`}\n\n${v1 ? `${facts[1]}.` : ph("what sets it apart, confirmed")}`, headline: short(`Meet ${product}`, META_HEADLINE_MAX), description, cta: ctas[0], visual: visuals[2] },
        { angle: "Why choose it", lever: L("Objection levée", "Objection handled"), hook: `${product}: the essentials`, primary: `${product}: the essentials.\n\n${facts.slice(0, 3).map((f) => `• ${f}`).join("\n") || ph("what sets it apart, confirmed")}\n\nAvailable now${brand ? ` from ${brand}` : ""}.`, headline: short(`${product}, the essentials`, META_HEADLINE_MAX), description, cta: ctas[1], visual: visuals[3] },
      ]
    : [
        { angle: "Le détail", lever: L("Détail qui intrigue", "Intriguing detail"), hook: v0 && v0.split(/\s+/).length <= 7 ? `De près : ${lower(v0)}` : `${product}, de près`, primary: `${v0 && v0.split(/\s+/).length <= 7 ? `De près : ${lower(v0)}.` : `${product}, de près.`}\n\n${(v0 && v0.split(/\s+/).length <= 7 ? facts.slice(1, 3) : facts.slice(0, 1)).map((f) => `${f}.`).join("\n") || ph("bénéfice principal, confirmé")}\n\n${who}.`, headline: short(`${product}, de près`, META_HEADLINE_MAX), description, cta: ctas[3], visual: visuals[0] },
        { angle: "Au quotidien", lever: L("Situation d'usage", "Use case"), hook: short(`${product}, dans la vraie vie`, 60), primary: `${product}, dans la vraie vie.\n\n${ph("comment et quand il s'utilise")}${facts[1] ? `\n\n${facts[1]}.` : ""}`, headline: short(brand ? `${brand}, au quotidien` : "Pensé pour tous les jours", META_HEADLINE_MAX), description, cta: ctas[2], visual: visuals[1] },
        { angle: "La découverte", lever: L("Découverte", "Discovery"), hook: short(tagline || `Voici ${product}`, 60), primary: `${tagline ? `${tagline.replace(/[.!]+$/, "")}.` : `Voici ${who}.`}\n\n${v1 ? `${facts[1]}.` : ph("ce qui le distingue, confirmé")}`, headline: short(`Voici ${product}`, META_HEADLINE_MAX), description, cta: ctas[0], visual: visuals[2] },
        { angle: "L'essentiel", lever: L("Objection levée", "Objection handled"), hook: `${product} : l'essentiel`, primary: `${product} : l'essentiel.\n\n${facts.slice(0, 3).map((f) => `• ${f}`).join("\n") || ph("ce qui le distingue, confirmé")}\n\nDisponible dès maintenant${brand ? ` chez ${brand}` : ""}.`, headline: short(`${product}, l'essentiel`, META_HEADLINE_MAX), description, cta: ctas[1], visual: visuals[3] },
      ];
  for (const g of generic) if (out.length < count) out.push(g);
  return out.slice(0, count);
}

/**
 * Plan de test sans IA (version du studio) : audiences de départ honnêtes, structure de campagne, budget de test,
 * variable testée, indicateurs et accroches reprises des annonces. Rédigé pour le marchand (langue de l'interface).
 */
export function localAdStrategy(p: Project, lang: Lang, opts: { count?: number; objective?: string; audience?: string; networks?: string[]; /** Les types de clients de ses angles (le choisi d'abord) : une publicité pour chacun. */ clientTypes?: { name: string; who: string }[] } = {}): AdStrategy {
  const ui = uiLang();
  const t = (fr: string, en: string) => pick(ui, fr, en);
  const services = p.business === "services";
  const kids = p.product.sector === "enfants";
  const declared = (opts.audience || p.brand?.audience || "").trim();
  const n = Math.max(1, Math.min(6, opts.count ?? 3));
  const nets = opts.networks?.length ? opts.networks : ["instagram", "facebook"];
  const meta = nets.some((x) => x === "instagram" || x === "facebook");
  const tiktok = nets.includes("tiktok");
  const ads = localAds(p, lang, n);
  const broad: AdStrategy["audiences"][number] = { name: t("Ciblage large", "Broad targeting"), who: kids ? t("Adultes de 18 ans et plus (parents, entourage), sans autre critère", "Adults 18+ (parents, family circle), no other criteria") : t("Adultes du pays de livraison, sans autre critère", "Adults in the shipping country, no other criteria"), signals: t(`Ciblage automatique (« Advantage+ » chez Meta) : la régie cherche elle-même, d'après l'image et le texte, qui a des chances ${services ? "de vous contacter" : "d'acheter"}`, `Automatic targeting ("Advantage+" at Meta): the platform works out, from the image and the copy, who is likely to ${services ? "contact you" : "buy"}`), why: t("Un seul ensemble, ouvert : avec un petit budget, chaque annonce a le temps de se montrer, et la régie trouve elle-même qui répond à quelle annonce.", "One open ad set: with a small budget, every ad gets time to show, and the platform finds who responds to which ad.") };
  if (services && p.services?.area?.trim()) broad.who = t(`Adultes dans la zone : ${p.services.area.trim()}`, `Adults in the area: ${p.services.area.trim()}`);
  // Une publicité par type de client (décision du 22 novembre 2026) : les types de clients sont ceux des angles, le
  // choisi d'abord ; ils disent à qui parle chaque annonce, sans découper le ciblage. Avant : deux audiences, deux ensembles.
  const types = (opts.clientTypes ?? []).slice(0, n);
  const audiences: AdStrategy["audiences"] = [
    ...(types.length
      ? types.map((c, k) => ({ name: c.name, who: c.who, signals: t("Parlez à ce type de client dans son annonce ; ciblage large, sans le découper", "Spoken to in its own ad; broad targeting, not split"), why: t(k === 0 ? "Le type de client de ton angle choisi." : "Un type de client de tes angles en réserve.", k === 0 ? "The customer type of your chosen angle." : "A customer type from your angles in reserve.") }))
      : [{ name: t("Audience décrite", "Described audience"), who: declared || t("[À compléter : qui achète, âge, situation, centres d'intérêt]", "[To complete: who buys, age, situation, interests]"), signals: t("Centres d'intérêt et comportements correspondant à cette description", "Interests and behaviors matching this description"), why: t("Point de départ tiré de votre marque : à confirmer avec vos propres chiffres.", "Starting point taken from your brand: to be confirmed with your own numbers.") }]),
    broad,
  ];
  const structure = [
    meta ? t(`Meta : une campagne « ${opts.objective || (services ? "Prospects" : "Ventes")} », un seul ensemble d'annonces, un seul budget pour l'essai`, `Meta: one "${opts.objective || (services ? "Leads" : "Sales")}" campaign, a single ad set, a single test budget`) : "",
    t(`Un seul ensemble d'annonces en ciblage large, avec les ${n} annonces dedans${types.length ? " (une par type de client)" : ""} : la régie trouve elle-même qui répond à quelle annonce`, `A single broad ad set holding the ${n} ads${types.length ? " (one per customer type)" : ""}: the platform finds who responds to which ad`),
    t("Emplacements automatiques ; images en hauteur (9:16) pour Reels et Stories, carrées (1:1) ou en portrait (4:5) pour le fil", "Automatic placements; tall images (9:16) for Reels and Stories, square (1:1) or portrait (4:5) for the feed"),
    tiktok ? t("TikTok : un groupe d'annonces en ciblage large, 3 vidéos en hauteur, dans le ton du réseau (pas d'image fixe)", "TikTok: one broad ad group, 3 native-style 9:16 videos (no static image)") : "",
    t("Après 7 jours sans toucher : on garde l'annonce qui apporte des demandes ou des ventes, on coupe le reste ; bilan à 14 jours. Monter le budget reste votre choix", "After 7 untouched days: keep the ad bringing requests or sales, pause the rest; review at 14 days. Raising the budget stays your call"),
  ].filter(Boolean);
  return {
    summary: t("Plan d'essai de départ préparé par le Studio : ce sont des conseils, à confirmer par vos propres chiffres ; aucun résultat n'est promis.", "Starter test plan prepared by the studio: advice to confirm with your own numbers; no result is promised."),
    audiences,
    structure,
    budget: honestTestBudget(p, ui),
    tests: [
      { variable: t("Accroche (3 premières secondes)", "Hook (first 3 seconds)"), hypothesis: t("L'accroche fait l'essentiel de l'écart entre deux annonces : on la teste en premier, le reste identique.", "The hook drives most of the gap between two ads: test it first, everything else equal.") },
      { variable: t("Type de client", "Customer type"), hypothesis: t("Quel type de client répond le mieux ? Chaque annonce parle à un type de client différent, dans le même ensemble.", "Which customer type responds best? Each ad speaks to a different customer type, in the same ad set.") },
    ],
    kpis: services
      ? [t("Taux d'arrêt sur 3 s (vidéo)", "3-second hold rate (video)"), t("Taux de clic", "Click-through rate"), t("Coût par contact", "Cost per lead"), t("Demandes reçues", "Requests received")]
      : [t("Taux d'arrêt sur 3 s (vidéo)", "3-second hold rate (video)"), t("Taux de clic (lien)", "Link click-through rate"), t("Coût par clic", "Cost per click"), t("Coût par achat", "Cost per purchase")],
    hooks: ads.map((a) => ({ text: a.hook ?? a.primary.split("\n")[0], visual: a.visual ?? "", lever: a.lever ?? a.angle })),
    by: "local",
  };
}

/** Une accroche tient en dix mots, sans finir sur un petit mot qui attend la suite (« de », « et », « à »…). */
const enDixMots = (t: string) => t.trim().split(/\s+/).slice(0, 10).join(" ").replace(/(?:[\s,;:·]+(?:d[eu]s?|la|les?|l'|un|une|et|ou|à|au|aux|en|pour|sur|avec|the|an?|of|and|or|for|in|to|with))*[\s,;:.!·]*$/iu, "").trim();
/** « Recherche de fuite » se glisse dans une liste en minuscule ; un sigle (« WC », « PVC ») garde ses capitales. */
const premiereEnBas = (t: string) => (/^\p{Lu}(?:\p{Lu}|\d)/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/** Les premières prestations qui tiennent entières en dix mots ; aucune n'est coupée au milieu. */
const plusieursNoms = (noms: string[]) => noms.reduce((a, n) => (!a ? enDixMots(n) : `${a} ${n}`.split(/\s+/).length > 10 ? a : `${a}, ${premiereEnBas(n)}`), "");

/**
 * Annonces locales d'une entreprise de services : appel à prendre rendez-vous, demander un devis ou appeler.
 * Prestations, zone et horaires repris tels que saisis (traduits seulement s'ils l'ont été) ; sinon espaces réservés.
 */
function localServiceAds(p: Project, lang: Lang, count: number): AdDraft[] {
  const sameLang = (p.settings.language ?? "fr") === lang;
  const en = lang === "en";
  const ctas = SERVICE_AD_CTAS[lang];
  const main = serviceCta(p, lang);
  const brand = p.brand?.name?.trim() || p.product.name?.trim() || "";
  const activity = (sameLang ? p.product.category?.trim() || p.product.name?.trim() : "") || brand || (en ? "our services" : "nos prestations");
  const tagline = sameLang ? p.brand?.tagline?.trim() : "";
  const offer = sameLang ? (p.services?.services ?? []).filter((x) => x.name.trim()) : [];
  const where = p.services?.area?.trim() || p.services?.address?.trim() || "";
  const book = howToBook(p.services);
  const out: AdDraft[] = [];
  const noDot = (t?: string) => (t ?? "").trim().replace(/[.!]+$/, "");
  // Une annonce par prestation décrite (au plus count - 2), puis les modèles génériques.
  offer.filter((x) => x.description?.trim()).slice(0, Math.max(0, count - 2)).forEach((x, i) => {
    out.push({ angle: x.name, hook: enDixMots(x.name), primary: [`${noDot(x.description)}.`, where ? (en ? `Where: ${where}.` : `Où : ${where}.`) : "", book].filter(Boolean).join("\n\n"), headline: x.name.slice(0, META_HEADLINE_MAX), cta: i % 2 ? ctas[3] : main });
  });
  const svc = offer[0];
  // L'accroche se lit seule, en grand, avant le texte : la prestation, l'offre ou l'endroit, jamais une phrase qui attend la suite.
  const offre = enDixMots(svc?.name ?? tagline ?? "") || enDixMots(activity), noms = plusieursNoms(offer.map((x) => x.name.trim()));
  const lead = (sep: string) => {
    const who = brand && brand !== activity ? `${brand}${sep}${activity}` : activity;
    return `${who}${svc && svc.name !== activity ? `, ${svc.name.toLowerCase()}` : ""}${where && !areaMentioned(who, where) ? `, ${where}` : ""}.`;
  };
  const generic: AdDraft[] = en
    ? [
        { angle: main, hook: offre, primary: `${lead(": ")}\n\n${book}`, headline: (tagline || (where ? `${activity}, ${where}` : activity)).slice(0, META_HEADLINE_MAX), cta: main },
        { angle: "Our services", hook: noms || undefined, primary: offer.length ? `What we offer:\n${offer.slice(0, 4).map((x) => `• ${x.name}`).join("\n")}` : unknownText("liste des prestations", "list of services"), headline: brand ? `${brand}'s services`.slice(0, META_HEADLINE_MAX) : "Our services", cta: ctas[3] },
        { angle: "Close to you", hook: where ? enDixMots(`We work in ${where}`) : undefined, primary: `${where ? `We work in ${where}.` : unknownText("zone d'intervention", "service area")}${p.services?.hours?.trim() ? `\nHours: ${p.services.hours.trim()}.` : ""}\n\n${book}`, headline: where ? `In ${where}`.slice(0, META_HEADLINE_MAX) : `Near you`, cta: p.services?.phone?.trim() ? ctas[2] : main },
        { angle: "Why choose us", primary: `${unknownText("ce qui vous distingue, confirmé", "what sets you apart, confirmed")}\n\n${book}`, headline: brand ? `Why ${brand}?`.slice(0, META_HEADLINE_MAX) : "Why choose us?", cta: ctas[1] },
      ]
    : [
        { angle: main, hook: offre, primary: `${lead(" · ")}\n\n${book}`, headline: (tagline || (where ? `${activity}, ${where}` : activity)).slice(0, META_HEADLINE_MAX), cta: main },
        { angle: "Nos prestations", hook: noms || undefined, primary: offer.length ? `Ce que nous proposons :\n${offer.slice(0, 4).map((x) => `• ${x.name}`).join("\n")}` : unknownText("liste des prestations", "list of services"), headline: brand ? `Les prestations ${brand}`.slice(0, META_HEADLINE_MAX) : "Nos prestations", cta: ctas[3] },
        { angle: "Près de chez vous", hook: where ? enDixMots(`Nous intervenons : ${where}`) : undefined, primary: `${where ? `Nous intervenons : ${where}.` : unknownText("zone d'intervention", "service area")}${p.services?.hours?.trim() ? `\nHoraires : ${p.services.hours.trim()}.` : ""}\n\n${book}`, headline: where ? `${where}`.slice(0, META_HEADLINE_MAX) : "Près de chez vous", cta: p.services?.phone?.trim() ? ctas[2] : main },
        { angle: "Pourquoi nous choisir", primary: `${unknownText("ce qui vous distingue, confirmé", "what sets you apart, confirmed")}\n\n${book}`, headline: brand ? `Pourquoi ${brand} ?`.slice(0, META_HEADLINE_MAX) : "Pourquoi nous choisir ?", cta: ctas[1] },
      ];
  for (const g of generic) if (out.length < count) out.push(g);
  // Un projet sur devis garde « Demander un devis » ; sinon le bouton de devis cède la place au bouton principal.
  return out.slice(0, count).map((a) => (a.cta === ctas[1] && p.services?.contactMode !== "quote" ? { ...a, cta: main } : a));
}
