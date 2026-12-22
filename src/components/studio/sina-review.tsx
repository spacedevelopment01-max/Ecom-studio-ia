"use client";
import type { StudioReviewItem } from "@/lib/syna-agent/types";
import { useT } from "../i18n";

export function StudioReview({ items, undo }: { items: StudioReviewItem[]; undo: boolean }) {
  const t = useT(), changements = items.filter((item) => !item.note), n = changements.length;
  return (
    <section className="mt-2 min-w-0 text-sm" data-sina-studio-review>
      <h4 className="font-semibold">
        {undo
          ? t(n > 1 ? "Revenir en arrière sur ces changements ?" : "Revenir en arrière sur ce changement ?", n > 1 ? "Undo these changes?" : "Undo this change?")
          : t(n > 1 ? `Appliquer ensemble ces ${n} changements ?` : "Appliquer ce changement ?", n > 1 ? `Apply these ${n} changes together?` : "Apply this change?")}
      </h4>
      <ol className="my-3 space-y-2" role="list">
        {changements.map((item, i) => (
          <li key={i} className="min-w-0 rounded-lg border border-line bg-card px-3 py-2.5 [overflow-wrap:anywhere]">
            <div className="flex items-start gap-2">
              <span className="inline-flex min-w-5 shrink-0 justify-center rounded-full bg-signal-soft px-1 text-xs font-medium leading-5 text-ink">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium uppercase tracking-wide text-muted">{item.module}</div>
                <p className="font-semibold leading-snug">{item.label}</p>
              </div>
            </div>
            {(item.logos || item.swatches) && (
              <div className="mt-2 grid grid-cols-2 gap-3">
                {([0, 1] as const).map((index) => {
                  const asset = item.logos?.[index];
                  const label = index === 0 ? t("Avant", "Before") : t("Après", "After");
                  return (
                    <div key={index} className="min-w-0">
                      <p className="mb-1 text-xs text-muted">{label}</p>
                      {item.logos &&
                        (asset ? (
                          <a
                            href={"/api/files/" + encodeURIComponent(asset)}
                            target="_blank"
                            rel="noreferrer"
                            className="block rounded-md border border-line bg-white p-2"
                            title={t("Ouvrir le logo", "Open logo")}
                          >
                            <img
                              alt={label + " · " + item.label}
                              className="h-16 w-full object-contain"
                              src={"/api/files/" + encodeURIComponent(asset) + "?thumb=1"}
                            />
                          </a>
                        ) : (
                          <div className="grid h-20 place-items-center rounded-md border border-dashed border-line text-muted">
                            —
                          </div>
                        ))}
                      {item.swatches && (
                        <div className="flex h-8 overflow-hidden rounded border border-line">
                          {item.swatches[index].map((c, k) => (
                            <span key={k} className="flex-1" title={c} style={{ backgroundColor: c }} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed" dir="auto">
              {item.detail}
            </p>
          </li>
        ))}
      </ol>
      {items.filter((item) => item.note).map((item, i) => (
        <p key={i} className="mb-3 rounded-lg bg-paper-2 px-3 py-2 leading-relaxed [overflow-wrap:anywhere]" data-sina-review-reste>
          {item.detail}
        </p>
      ))}
      <p className="text-xs leading-relaxed text-muted">
        {t(
          "Rien n'est publié ni dépensé. Si un changement échoue, tout reste comme avant.",
          "Nothing is published or spent. If one change fails, everything stays as it was.",
        )}
      </p>
    </section>
  );
}
