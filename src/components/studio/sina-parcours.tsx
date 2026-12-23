"use client";
import { useEffect, useRef, useState } from "react";
import type { ParcoursView } from "@/lib/syna-agent/parcours";
import type { ParcoursDecision } from "@/lib/syna-agent/parcours-actions";
import type { Piste } from "@/lib/syna-agent/custom-theme/pistes";
import { useT } from "../i18n";
import { Button, cx } from "../ui";
import { ExportDownload } from "./export-platform";

type Props = { projectId: string; view: ParcoursView; disabled: boolean; /** Conversation refaite : seulement ce qui se décide ou se récupère ici ; où on en est se lit au-dessus, les chiffres sur le tableau de bord. */ sobre?: boolean; onDecision: (d: ParcoursDecision) => void };

function Compare({ projectId, view, disabled, onDecision }: Props) {
  const t = useT(),
    c = view.comparison!;
  const [piste, select] = useState<Piste>("A");
  const [page, show] = useState(c.pages.find((p) => p.key === "home")?.key ?? c.pages[0].key);
  const [target, navigate] = useState(page);
  const frame = useRef<HTMLIFrameElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [width, resize] = useState(0);
  useEffect(() => {
    const area = viewport.current!;
    const obs = new ResizeObserver(() => resize(area.clientWidth));
    obs.observe(area);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    function sync(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.current?.contentWindow ||
        event.data?.source !== "ct-preview" ||
        event.data.type !== "page"
      )
        return;
      if (c.pages.some((p) => p.key === event.data.page)) show(event.data.page);
    }
    window.addEventListener("message", sync);
    return () => window.removeEventListener("message", sync);
  }, [c.pages]);
  const [mobile, phone] = useState(false);
  const url = `/api/projects/${projectId}/custom-theme?piste=${piste}&ticket=${c.ticket}`;
  const anchor = "#" + encodeURIComponent(page);
  return (
    <section data-sina-compare className="space-y-3 rounded-2xl border border-line bg-card p-3 text-sm">
      <div>
        <h3 className="font-semibold">{t("Trois versions de ton site", "Three versions of your site")}</h3>
        <p className="text-xs text-muted">
          {t(
            "Compare la même page dans chaque version. Tes photos et tes textes restent les mêmes.",
            "Compare the same page across versions. Your images and copy stay the same.",
          )}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {(["A", "B", "C"] as const).map((id, i) => (
          <button
            type="button"
            key={id}
            onClick={() => {
              navigate(page);
              select(id);
            }}
            aria-pressed={piste === id}
            data-sina-piste={id}
            className={cx(
              "rounded-xl border px-1 py-2 text-xs",
              piste === id ? "border-signal bg-signal-soft font-semibold" : "border-line hover:bg-signal-soft",
            )}
          >
            <span className="block text-base">{id}</span>
            {[t("Originale", "Original"), t("Épurée", "Minimal"), t("Contrastée", "Bold")][i]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label={t("Page à comparer", "Page to compare")}
          className="min-w-0 max-w-full flex-1 truncate rounded-lg border border-line bg-card p-2"
          value={page}
          onChange={(e) => {
            show(e.target.value);
            navigate(e.target.value);
            if (frame.current?.contentWindow && e.target.value === target)
              frame.current.contentWindow.location.reload();
          }}
        >
          {c.pages.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={mobile}
          className="p-1 underline"
          onClick={() => {
            navigate(page);
            phone(!mobile);
          }}
        >
          {mobile ? t("Ordinateur", "Desktop") : t("Téléphone", "Mobile")}
        </button>
        <a target="_blank" rel="noopener noreferrer" className="p-1 underline" href={url + anchor}>
          {t("Agrandir ↗", "Expand ↗")}
        </a>
      </div>
      <div
        className="mx-auto overflow-hidden rounded-xl border border-line bg-white"
        ref={viewport}
        style={{ maxWidth: mobile ? 390 : "100%" }}
      >
        <div
          style={{
            height: mobile ? Math.min(width * 1.25, 480) : Math.min((width * 880) / 1280, 450),
            overflow: "hidden",
          }}
        >
          <iframe
            key={url + target + mobile}
            ref={frame}
            data-sina-preview
            title={t(`Aperçu ${piste}`, `Preview ${piste}`)}
            src={url + "&embed=1#" + encodeURIComponent(target)}
            style={{
              width: mobile ? "100%" : "1280px",
              maxWidth: "none",
              height: mobile ? "100%" : "880px",
              border: 0,
              transformOrigin: "top left",
              transform: mobile ? "none" : `scale(${width / 1280})`,
            }}
          />
        </div>
      </div>
      <p className="text-xs text-muted">
        {t(
          `${c.pages.length} pages · Brouillon modifiable · Aucune mise en ligne`,
          `${c.pages.length} pages · Editable draft · Nothing goes live`,
        )}
      </p>
      {!!c.remaining && (
        <p className="text-xs">
          {t(
            `Il reste ${c.remaining} point${c.remaining > 1 ? "s" : ""} à compléter sur ton site. Demande à SINA de les régler avec toi.`,
            `${c.remaining} item${c.remaining > 1 ? "s" : ""} left to complete. Ask SINA to go through them with you.`,
          )}
        </p>
      )}
      {c.unchecked && (
        <p className="text-xs">
          {t("Le contrôle visuel initial reste à vérifier.", "The initial visual check needs review.")}
        </p>
      )}
      <Button size="sm" disabled={disabled} onClick={() => onDecision({ action: "pick", ticket: c.ticket, piste })}>
        {t(`Retenir la version ${piste}`, `Keep version ${piste}`)}
      </Button>
    </section>
  );
}

export function SinaParcours(props: Props) {
  const t = useT(),
    { view: v, projectId, disabled, onDecision, sobre } = props;
  if (sobre && !v.reviewPending && !v.delivery && !v.comparison && !(v.choice && v.step === 6) && !v.profiles.length && !v.defer) return null;
  return (
    <div data-sina-parcours className="min-w-0 space-y-3 text-xs">
      {!sobre && <details className="rounded-xl border border-line bg-card px-3 py-2.5">
        <summary className="cursor-pointer font-medium">
          {v.open ? v.title : t(`${v.phase} · Étape en attente d’ouverture`, `${v.phase} · Step not open yet`)}
        </summary>
        <dl className="mt-2 divide-y divide-line">
          {v.stats.map(([label, n]) => (
            <div key={label} className="flex justify-between gap-2 py-1.5">
              <dt className="text-muted">{label}</dt>
              <dd className="font-medium tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
        {v.review.length > 0 && (
          <p className="mt-2">
            {t("À revoir après modification", "Review after changes")} · {v.review.join(", ")}
          </p>
        )}
      </details>}
      {v.reviewPending && <p role="status" className="rounded-xl border border-line p-3">{v.reviewPending}</p>}
      {v.delivery && (
        <section className="space-y-2 rounded-xl border border-line bg-card p-3" data-sina-delivery>
          <h3 className="font-semibold">{v.delivery.enLigne ? t("Ton site est en ligne", "Your site is online") : t("Ton site est validé", "Your site is approved")}</h3>
          <p>{v.delivery.enLigne
            ? t("Tout ce que tu changes ici se met en ligne d'un geste, depuis son onglet.", "Everything you change here goes online in one step, from its tab.")
            : v.delivery.services ? t("Personne ne le voit encore : il part en ligne quand tu le décides. Tes fichiers sont rangés.", "Nobody sees it yet: it goes online when you decide. Your files are sorted.")
            : t("Il part dans ta boutique quand tu le décides. Tes fichiers sont rangés.", "It goes to your store when you decide. Your files are sorted.")}</p>
          <div className="flex flex-wrap gap-3 font-medium underline">
            <a href={`/studio/${projectId}/boutique`}>{v.delivery.services && !v.delivery.enLigne ? t("Voir et mettre en ligne", "View and publish") : t("Voir mon site", "View my site")}</a>
            {/* Le site du jour, jamais la première version livrée : un prix changé depuis y est. */}
            {!v.delivery.services && <ExportDownload url={`/api/projects/${projectId}/theme/export?version=du-jour&platform=shopify`} label={t("Télécharger pour Shopify", "Download for Shopify")} className="inline-flex items-center gap-2 underline disabled:opacity-60" />}
            <a href={`/studio/${projectId}/fichiers`}>{t("Fichiers", "Files")}</a>
          </div>
        </section>
      )}
      {v.comparison && <Compare {...props} key={v.comparison.ticket} />}
      {v.choice && v.step === 6 && (
        <a
          className="inline-block font-medium underline"
          target="_blank"
          rel="noopener noreferrer"
          href={`/api/projects/${projectId}/custom-theme?studio=1`}
        >
          {t(`Relire mon brouillon ${v.choice} ↗`, `Review my draft ${v.choice} ↗`)}
        </a>
      )}
      {v.profiles.length > 0 && (
        <details className="rounded-xl border border-line bg-card px-3 py-2.5">
          <summary className="cursor-pointer font-medium">
            {t("Profils et ligne éditoriale", "Social profiles and content plan")} · {v.profiles.length}
          </summary>
          {v.profiles.map((p) => (
            <div className="mt-3 space-y-1.5 border-t border-line pt-3 [overflow-wrap:anywhere]" key={p.network}>
              <p className="font-semibold capitalize">
                {p.network} · {p.perWeek} {t("par semaine", "per week")}
              </p>
              <p>{p.bio}</p>
              <p className="text-muted">
                {p.audience} · {p.formats.join(" / ")}
              </p>
              <ul className="list-disc space-y-1 pl-4">
                {p.topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      )}
      {v.defer && (
        <button
          type="button"
          className="rounded-xl border border-line px-3 py-2 font-medium hover:bg-signal-soft"
          disabled={disabled}
          onClick={() => onDecision({ action: "later", step: v.defer! })}
        >
          {v.defer === 7
            ? t("Garder le site en privé et continuer", "Keep the site private and continue")
            : v.defer === 10
              ? t("Continuer sans publicité", "Continue without ads")
              : t("Passer le blog pour le moment", "Skip the blog for now")}
        </button>
      )}
    </div>
  );
}
