"use client";
import Link from "next/link";
import { returnToSky, voirEtape } from "./constellation-navigation";
import { ArrowUp, ArrowDown, ArrowRight, ArrowUpRight, MessageCircle, Sparkles } from "lucide-react";
import { useT } from "../i18n";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { translated } from "./company-memory";
import { branchLabel, sectionFor, type Branch, type Work } from "./constellation-state";
import { useAgentUi } from "./agent-ui-context";
import { useOptionalProject } from "./project-context";

type Props = {
  node: Branch;
  data: DashboardData;
  working?: Work;
  describe: string;
  close: () => void;
  discuss: (draft: string) => void;
};

type T = ReturnType<typeof useT>;
// Le bouton prépare une question dans le même fil. Il ne valide aucune étape.
export const questions: readonly [string, string][] = [
  [
    "Qu’as-tu retenu de mon projet et que te manque-t-il pour commencer ?",
    "What do you know about my project and what do you still need?",
  ],
  [
    "Quels choix restent à faire pour donner une identité à ma marque ?",
    "Which branding decisions do I still need to make?",
  ],
  ["Quel angle parlerait le plus à mes clients, et pourquoi ?", "Which angle would appeal most to my customers, and why?"],
  [
    "Quelles informations manquent pour présenter clairement mon offre ?",
    "What details are missing to explain my offer clearly?",
  ],
  [
    "Quel point de mon site améliorerais-tu en premier, et pourquoi ?",
    "What would you improve on my website first, and why?",
  ],
  ["Que reste-t-il à vérifier avant la mise en ligne de mon site ?", "What should I check before my website goes live?"],
  ["Quelle serait la prochaine publication utile pour mon audience ?", "What should I post next for my audience?"],
  ["Quelle accroche publicitaire testerais-tu en premier, et pourquoi ?", "Which ad hook would you test first, and why?"],
  [
    "Au vu des résultats disponibles, que me conseilles-tu de suivre ?",
    "Based on the available results, what should I track next?",
  ],
];

function summary(node: Branch, data: DashboardData, t: T) {
  const { step, alerts, opportunity, checks } = node;
  const first = alerts[0];
  const count = data.network!.counts;
  if (first) {
    if (!first.linked)
      return t(
        "Ce montant correspond à un ancien prix. Est-ce le même produit ?",
        "This amount matches a previous price. Is it the same product?",
      );
    return t(
      {
        publications: "Une publication affiche encore l’ancien prix.",
        site: "Un ancien prix figure encore sur ton site.",
        blog: "Un ancien prix figure encore dans ton article.",
        publicites: "Un ancien prix figure encore dans ta publicité.",
        videos: "Un ancien prix figure encore dans ta vidéo.",
        fichiers: "Le nom d’un fichier indique encore l’ancien prix.",
      }[first.area],
      "I found a previous price in your content.",
    );
  }
  if (checks.length) return t("Ces contenus sont à relire après tes changements.", "Check these items after your changes.");
  if (opportunity)
    return (
      t("Une publication se démarque sur ", "One post stands out on ") +
      opportunity.top.network.charAt(0).toUpperCase() +
      opportunity.top.network.slice(1) +
      "."
    );
  if (step.n === 1 && !data.started && !node.size)
    return t("Qu’est-ce que tu veux créer ?", "What would you like to create?");
  if (step.n === 2 && data.brand?.slogan) return "« " + data.brand.slogan + " »";
  if (step.n === 3 && data.angle) return data.angle.title;
  if (step.n === 4 && count.offre) return t("Ton offre en un coup d’œil.", "Your offering at a glance.");
  if (step.n === 7 && node.size) return t("Ta communication prend forme.", "Your content is taking shape.");
  return t(step.promise.fr, step.promise.en);
}

function facts(node: Branch, data: DashboardData, t: T) {
  const c = data.network!.counts;
  const items = data.company?.sections.find((s) => s.key === "commerce")?.entries ?? [];
  switch (node.step.n) {
    case 1:
      return data.fiche
        .filter((f) => !f.later)
        .slice(0, 2)
        .map((f) => [t(f.fr, f.en), f.value]);
    case 2:
      return data.brand?.name ? [[t("Marque", "Brand"), data.brand.name]] : [];
    case 3:
      return data.angle?.promise ? [[t("Promesse", "Promise"), data.angle.promise]] : [];
    case 4:
      return items
        .filter((a) => a.source === "catalogue" || a.source === "studio")
        .slice(0, 3)
        .map((a) => [a.label, a.value]);
    case 7:
      return [
        ["publications", c.publications],
        ["videos", c.videos],
        ["calendrier", c.calendrier],
      ]
        .filter(([, n]) => n)
        .map(([name, n]) => [translated(String(name), t), String(n)]);
    case 8:
      return c.publicites ? [[t("Publicités", "Ads"), String(c.publicites)]] : [];
    case 9:
      return c.fichiers ? [[t("Fichiers du projet", "Project files"), String(c.fichiers)]] : [];
    default:
      return [];
  }
}

export function ConstellationDetail({ node, data, working, describe, close, discuss }: Props) {
  const t = useT(),
    agent = useAgentUi(),
    project = useOptionalProject();
  const { step, alerts, opportunity, checks, state } = node;
  const current = working?.phase === step.n;
  const percent = working?.progress ? Math.max(1, Math.min(99, Math.round(working.progress * 100))) : null;
  const first = alerts[0];
  const photo = first?.linked ? data.alertPhotos?.[first.productId] : undefined;
  const text = summary(node, data, t);
  const title = t(step.fr, step.en);
  const price = (c: number, unit: string) =>
    (c / 100).toLocaleString(t("fr-FR", "en-GB"), { style: "currency", currency: unit });
  const href = sectionFor(step, project?.data?.business === "services");
  const values = facts(node, data, t);
  const dest = "/studio/" + data.projectId + "/";
  const message = first
    ? t(
        "Peux-tu vérifier le prix dans « " + first.label + " » et me proposer une correction sans rien publier ?",
        "Can you check the price in “" + first.label + "” and suggest a correction without publishing anything?",
      )
    : opportunity
      ? t(
          "Compare les publications « " +
            opportunity.top.title +
            " » et « " +
            opportunity.other.title +
            " ». Que pourrait-on tester ?",
          "Compare “" + opportunity.top.title + "” and “" + opportunity.other.title + "”. What could we test?",
        )
      : t(...questions[step.n - 1]);
  return (
    <section className="cs-detail" id={describe + "-detail"} tabIndex={-1} data-tone={state} aria-label={title}>
      <div className="cs-caption">
        <span className="cs-mark">
          <i />
          SINA
        </span>
        <span className="cs-state" data-running={current || undefined}>
          {current ? t("En cours", "In progress") : branchLabel(node, t)}
        </span>
      </div>
      <div className="cs-copy" aria-live="polite">
        <p className="cs-topic">{title}</p>
        <h3 id={describe}>{current ? t(working.fr, working.en) : text}</h3>
      </div>
      {current && percent && (
        <div className="cs-progress">
          <progress value={working.progress} max={1} aria-label={title} />
          <span>
            {percent}
            {t(" %", "%")}
          </span>
        </div>
      )}
      {photo && <img className="cs-preview" key={photo} src={"/api/files/" + encodeURIComponent(photo)} alt={first.title} />}
      {!first && step.n === 2 && data.brand && (
        <div className="cs-identity">
          {data.brand.logo && <img src={data.brand.logo} alt={t("Ton logo", "Your logo")} />}
          {data.brand.colors.map((c, i) => (
            <span key={i} style={{ backgroundColor: c }} title={c} />
          ))}
        </div>
      )}
      {alerts.length > 0 && (
        <div className="cs-prices">
          {alerts.map((a, i) => (
            <div key={a.id + i} className="cs-quote">
              <p>{a.linked ? a.title : t("Lien à confirmer avec ", "Possible match for ") + a.title}</p>
              {a.linked ? (
                <div className="cs-comparison">
                  <span>{price(a.previous, a.currency)}</span>
                  <ArrowRight size={17} aria-label={t("Tarif actuel", "Current price")} />
                  <strong>{price(a.current, a.currency)}</strong>
                </div>
              ) : (
                <p>
                  {t("Montant repéré", "Amount found")} · {price(a.previous, a.currency)}
                </p>
              )}
              {data.building ? (
                <span>{a.label}</span>
              ) : (
                <Link prefetch={false} href={dest + (a.area === "site" ? "boutique" : a.area)} className="cs-open">
                  <span>{a.label}</span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              )}
              {a.date && <p>{a.date}</p>}
            </div>
          ))}
          <p className="cs-quiet">
            {t(
              "J’ai vérifié le texte. Pense aussi à contrôler le prix dans les images et le son.",
              "I checked the text. Remember to check prices in images and audio too.",
            )}
          </p>
        </div>
      )}
      {checks.length > 0 && (
        <p className="cs-notice">
          {t("À revoir", "Check")} · {checks.map((v) => t(v.fr, v.en)).join(" · ")}
        </p>
      )}
      {!!opportunity && (
        <div className="cs-metrics">
          {alerts.length > 0 && (
            <p className="cs-notice">
              {t("Piste à tester", "Idea to test")} · {opportunity.top.network}
            </p>
          )}
          {[opportunity.top, opportunity.other].map((m) => (
            <div key={m.id}>
              <p>
                {m.title || m.format}{" "}
                <strong>
                  {m.value} {translated(m.metric, t)}
                </strong>
              </p>
              <b>
                <i style={{ width: (100 * m.value) / opportunity.top.value + "%" }} />
              </b>
            </div>
          ))}
          <p className="cs-quiet">
            {t(
              "Vérifie la durée et la portée avant de comparer ces deux publications.",
              "Check duration and reach before comparing these posts.",
            )}
          </p>
        </div>
      )}
      {!first && !opportunity && !!values.length && (
        <dl className="cs-facts">
          {values.map(([k, v], i) => (
            <div key={i}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {step.n === 1 && !first && !data.started && !node.size && (
        <p className="cs-tip">
          {t(
            "Décris ton activité à SINA. Les étoiles s’allumeront au fil de tes choix.",
            "Describe your business to SINA. The stars light up as you make choices.",
          )}
        </p>
      )}
      {data.company?.resume.question && step.n === data.current && !first && (
        <p className="cs-notice">{data.company.resume.question}</p>
      )}
      <div className="cs-actions">
        {agent && !first && !opportunity && (
          <div className="cs-question" id={describe + "-question"}>
            <p className="cs-topic">{t("Question suggérée", "Suggested question")}</p>
            <p>{message}</p>
          </div>
        )}
        {agent && (
          <button
            type="button"
            className="cs-primary"
            aria-controls="syna-panel"
            aria-describedby={!first && !opportunity ? describe + "-question" : undefined}
            onClick={() => discuss(message)}
          >
            {first || opportunity ? <Sparkles size={17} aria-hidden /> : <MessageCircle size={17} aria-hidden />}
            <span>
              {first
                ? first.linked
                  ? t("Préparer une demande de correction", "Draft a correction request")
                  : t("Vérifier avec SINA", "Check with SINA")
                : opportunity
                  ? t("Comparer avec SINA", "Compare with SINA")
                  : t("Préparer cette question", "Draft this question")}
            </span>
            <ArrowRight size={19} aria-hidden />
          </button>
        )}
        {agent && (
          <button type="button" className="cs-chat" aria-controls="syna-panel" onClick={() => discuss("")}>
            <MessageCircle size={18} aria-hidden />
            <span>{t("Écrire à SINA", "Talk to SINA")}</span>
            <ArrowUpRight size={17} aria-hidden />
          </button>
        )}
        <div className="cs-actions-row">
          {href && !data.building && (
            <Link prefetch={false} className="cs-open" href={dest + href}>
              {step.n === 7 ? t("Publications", "Posts") : t("Ouvrir l’espace", "Open workspace")}
              <ArrowUpRight size={15} aria-hidden />
            </Link>
          )}
          {step.n === 7 && !data.building && (
            <>
              <Link prefetch={false} className="cs-open" href={dest + "calendrier"}>
                {t("Calendrier", "Calendar")}
                <ArrowUpRight size={15} aria-hidden />
              </Link>
              {!!data.network?.counts.videos && (
                <Link prefetch={false} className="cs-open" href={dest + "videos"}>
                  {t("Vidéos", "Videos")}
                  <ArrowUpRight size={15} aria-hidden />
                </Link>
              )}
            </>
          )}
          <a className="cs-more" href={"#sina-phase-" + step.n} onClick={(event) => voirEtape(event, close)}>
            {t("Voir l’étape", "View step")}
            <ArrowDown size={14} aria-hidden />
          </a>
          <button type="button" className="cs-back" onClick={(e) => returnToSky(e.currentTarget.closest(".cs-map"))}>
            <ArrowUp size={15} aria-hidden />
            {t("Retour aux étoiles", "Back to stars")}
          </button>
        </div>
      </div>
    </section>
  );
}
