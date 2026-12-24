"use client";
/**
 * Administration › Modèles et tarifs : routage des modèles de TEXTE entre Anthropic, OpenAI et Google Gemini.
 * Fournisseurs disponibles, modèles compatibles (tarif, effort accepté, usage recommandé), confirmation et
 * activation, mode automatique ou manuel, principal et secours par tâche, coûts observés.
 */
import { Badge, Button, Card, cx, useQuestion } from "./ui";
import { useT } from "./i18n";

export type TextRoutingData = {
  mode: "manual" | "auto";
  providers: { id: string; available: boolean }[];
  models: {
    key: string;
    provider: string;
    model: string;
    label: string;
    tier: string;
    vision: boolean;
    effort: { kind: string; values: string[]; default: string | null };
    limits: { context: number; maxOutput: number };
    verified: boolean;
    source: string;
    use: string;
    price: { unit: string; inputPerM?: number; outputPerM?: number } | null;
    usable: boolean;
    confirmed: boolean;
    enabled: boolean;
    autoEligible: boolean;
    reasons: string[];
  }[];
  tasks: {
    task: string;
    label: string;
    tier: string;
    effort: string | null;
    pinned: boolean;
    manual: { provider: string; model: string; effort?: string; estEur: number | null };
    auto: { primary: string | null; primaryEstEur: number | null; backup: string | null; backupEstEur: number | null } | null;
    observed: { key: string; calls: number; failures: number; avgCostEur: number | null; avgLatencyMs: number | null; avgScore: number | null }[];
  }[];
};

type Post = (b: Record<string, unknown>, msg?: string) => Promise<unknown>;

const EFFORT_PARAM: Record<string, string> = { anthropic_effort: "output_config.effort", openai_reasoning: "reasoning.effort", gemini_thinking_level: "thinkingLevel" };
const money = (n: number | null) => (n == null ? "—" : `${n.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} €`);

export function TextRoutingPanel({ data, post }: { data: TextRoutingData; post: Post }) {
  const demander = useQuestion();
  const t = useT();
  const tierLabel = (x: string) => (x === "strong" ? t("fort", "strong") : x === "standard" ? t("standard", "standard") : t("léger", "light"));
  return (
    <>
      <Card className="grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <p className="font-display text-lg font-semibold">{t("Choix des modèles de texte", "Text model selection")}</p>
            <p className="text-sm text-ink-2">
              {t(
                "Ces choix valent pour les articles, les publicités, les publications et les textes courants. La conversation de SINA, la marque, les angles, le site et les relectures gardent leur propre modèle : voir Réglages de SINA. Manuel : chaque tâche utilise le modèle choisi ci-dessous. Automatique : le Studio prend, pour chaque tâche, le modèle le moins cher du niveau de qualité demandé, parmi ceux qui sont confirmés et activés, en regardant les résultats passés, la rapidité et le budget qui reste au client. Jamais un niveau inférieur à celui de la tâche.",
                "These choices apply to articles, ads, posts and everyday copy. SINA's conversation, the brand, the angles, the website and the checks keep their own model: see SINA's settings. Manual: each task uses the model chosen below. Automatic: for each task, the Studio takes the cheapest model at the required quality level, among those confirmed and enabled, looking at past results, speed and the client's remaining budget. Never a level below the task's.",
              )}
            </p>
          </div>
          <div className="flex gap-1.5" role="radiogroup" aria-label={t("Choix des modèles", "Choice of models")}>
            {(["manual", "auto"] as const).map((m) => (
              <button key={m} role="radio" aria-checked={data.mode === m} onClick={() => data.mode !== m && post({ routingMode: m }, m === "auto" ? t("Le Studio choisit maintenant les modèles.", "The Studio now chooses the models.") : t("Vous choisissez de nouveau les modèles.", "You choose the models again."))} className={cx("min-h-11 rounded-full border px-4 text-sm", data.mode === m ? "border-ink bg-ink text-paper" : "border-line bg-card")}>
                {m === "manual" ? t("Manuel", "Manual") : t("Automatique", "Automatic")}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {data.providers.map((p) => (
            <Badge key={p.id} tone={p.available ? "ok" : "warn"} dot={p.available}>
              {p.id} · {p.available ? t("clé active", "key active") : t("clé absente ou désactivée", "key missing or disabled")}
            </Badge>
          ))}
        </div>
      </Card>

      <Card className="overflow-x-auto p-5">
        <p className="font-display text-lg font-semibold">{t("Modèles de texte compatibles", "Compatible text models")}</p>
        <p className="mb-4 text-sm text-ink-2">
          {t(
            "Chaque modèle a besoin d'une clé active et d'un tarif correct. Pour ceux à confirmer, vérifiez leur nom exact, leur prix et leurs limites sur le site du service. Laisser le Studio choisir reste un réglage à part.",
            "Each model needs an active key and a correct price. For those to confirm, check their exact name, price and limits on the service's site. Letting the Studio choose remains a separate setting.",
          )}
        </p>
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr><th className="py-2">{t("Modèle", "Model")}</th><th>{t("Niveau", "Tier")}</th><th>{t("Tarif (USD / M jetons)", "Price (USD / M tokens)")}</th><th>{t("Effort accepté", "Accepted effort")}</th><th>{t("Usage recommandé", "Recommended use")}</th><th>{t("État", "Status")}</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.models.map((m) => (
              <tr key={m.key} className="align-top">
                <td className="py-2 pr-2">
                  <span className="font-medium">{m.label}</span>
                  <span className="block font-mono text-xs text-muted">{m.key}</span>
                  <a href={m.source} target="_blank" rel="noreferrer" className="text-xs underline">{t("Source", "Source")}</a>
                </td>
                <td className="pr-2">{tierLabel(m.tier)}</td>
                <td className="pr-2 font-mono text-xs">{m.price && m.price.unit === "tokens" ? `${m.price.inputPerM} / ${m.price.outputPerM}` : <Badge tone="warn">{t("à renseigner", "to enter")}</Badge>}</td>
                <td className="pr-2 text-xs">
                  {m.effort.values.length ? (
                    <>
                      <span className="font-mono">{EFFORT_PARAM[m.effort.kind]}</span>
                      <span className="block">{m.effort.values.join(", ")}</span>
                    </>
                  ) : (
                    <span className="text-muted">{t("aucun réglage", "no setting")}</span>
                  )}
                </td>
                <td className="max-w-[260px] pr-2 text-xs text-ink-2">{m.use}</td>
                <td className="pr-2 text-xs">
                  {m.autoEligible ? <Badge tone="ok" dot>{t("utilisé en automatique", "used in automatic")}</Badge> : m.usable ? <Badge>{t("utilisable, non activé", "usable, not enabled")}</Badge> : <Badge tone="warn">{t("verrouillé", "locked")}</Badge>}
                  {m.reasons.length > 0 && <span className="mt-1 block text-muted">{m.reasons.join(" · ")}</span>}
                </td>
                <td className="whitespace-nowrap">
                  <div className="flex flex-col gap-1.5">
                    {!m.verified && (m.confirmed ? (
                      <Button size="sm" variant="ghost" onClick={() => post({ textModel: { key: m.key, confirm: false } }, t("Confirmation retirée.", "Confirmation removed."))}>{t("Retirer la confirmation", "Remove confirmation")}</Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={async () => (await demander({ titre: t(`Confirmer ${m.label} ?`, `Confirm ${m.label}?`), texte: t("Son nom exact, son tarif et ses limites sont à vérifier sur la page officielle, avant.", "Check its exact name, price and limits on the official page first."), bouton: t("C'est vérifié", "It's checked") })) && post({ textModel: { key: m.key, confirm: true } }, t("Modèle confirmé.", "Model confirmed."))}>{t("Confirmer", "Confirm")}</Button>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => post({ textModel: { key: m.key, enabled: !m.enabled } }, m.enabled ? t("Le Studio ne choisira plus ce modèle.", "The Studio will no longer choose this model.") : t("Le Studio peut choisir ce modèle.", "The Studio can choose this model."))}>{m.enabled ? t("Désactiver", "Disable") : t("Activer", "Enable")}</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-x-auto p-5">
        <p className="font-display text-lg font-semibold">{t("Modèle par tâche", "Model per task")}</p>
        <p className="mb-4 text-sm text-ink-2">
          {t(
            "Coût estimé d'une demande ordinaire. Le modèle de secours n'apparaît que si son tarif est connu. Une tâche réglée à la main garde son modèle, même quand le Studio choisit les autres.",
            "Estimated cost of an ordinary request. The backup model only shows if its price is known. A task set by hand keeps its model, even when the Studio chooses the others.",
          )}
        </p>
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr><th className="py-2">{t("Tâche", "Task")}</th><th>{t("Manuel (actuel)", "Manual (current)")}</th><th>{t("Automatique : principal", "Automatic: primary")}</th><th>{t("Secours", "Backup")}</th><th>{t("Coûts observés (90 j)", "Observed costs (90 d)")}</th><th>{t("Mode", "Mode")}</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.tasks.map((k) => (
              <tr key={k.task} className="align-top">
                <td className="py-2 pr-2">{k.label}<span className="block text-xs text-muted">{tierLabel(k.tier)}{k.effort ? ` · effort ${k.effort}` : ""}</span></td>
                <td className="pr-2 font-mono text-xs">{k.manual.provider}:{k.manual.model}{k.manual.effort ? ` · ${k.manual.effort}` : ""}<span className="block text-muted">{money(k.manual.estEur)}</span></td>
                <td className="pr-2 font-mono text-xs">{k.auto?.primary ?? <span className="text-muted">{t("aucun modèle utilisable", "no usable model")}</span>}{k.auto?.primary && <span className="block text-muted">{money(k.auto.primaryEstEur)}</span>}</td>
                <td className="pr-2 font-mono text-xs">{k.auto?.backup ?? <span className="text-muted">{t("aucun (coût non couvert)", "none (cost not covered)")}</span>}{k.auto?.backup && <span className="block text-muted">{money(k.auto.backupEstEur)}</span>}</td>
                <td className="pr-2 text-xs">
                  {k.observed.length ? k.observed.map((o) => (
                    <span key={o.key} className="block"><span className="font-mono">{o.key}</span> · {o.calls} {t("appels", "calls")} · {money(o.avgCostEur)}{o.avgLatencyMs != null ? ` · ${(o.avgLatencyMs / 1000).toFixed(1)} s` : ""}{o.failures ? ` · ${o.failures} ${t("échecs", "failures")}` : ""}{o.avgScore != null ? ` · ${t("note", "score")} ${o.avgScore}` : ""}</span>
                  )) : <span className="text-muted">{t("aucun appel", "no calls")}</span>}
                </td>
                <td>
                  <Button size="sm" variant="ghost" onClick={() => post({ pinTask: { task: k.task, pinned: !k.pinned } })}>{k.pinned ? t("Maintenu en manuel", "Kept manual") : t("Suit le mode", "Follows mode")}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
