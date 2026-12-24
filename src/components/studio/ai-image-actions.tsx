"use client";
/**
 * Publication ou publicité faite par l'IA : « Autre format » gratuit (l'image entière sur un fond tiré d'elle-même)
 * ou « Nouvelle version par l'IA » (format recomposé et/ou modification demandée), prix affiché avant le clic.
 */
import { useEffect, useState, useRef } from "react";
import { Copy, Wand2 } from "lucide-react";
import { api, Button, cx, Input, useToast } from "../ui";
import { useT } from "../i18n";
import { useBudgetPct } from "../billing-client";

const ASPECTS = [
  "4:5",
  "1:1",
  "2:3",
  "9:16",
  "16:9",
  "3:2",
  "1.91:1",
  "3:1",
  "4:1",
] as const;
type Aspect = (typeof ASPECTS)[number];

export function AiImageActions({
  projectId,
  assetId,
  aspect,
  onChanged,
  compact,
}: {
  projectId: string;
  assetId: string;
  aspect: string | null;
  onChanged?: () => void;
  compact?: boolean;
}) {
  const t = useT();
  const budget = useBudgetPct();
  const toast = useToast();
  const base = `/api/projects/${projectId}/creative/image/${assetId}`;
  const [to, setTo] = useState<Aspect>(
    (ASPECTS.find((a) => a !== aspect) ?? "1:1") as Aspect,
  );
  const [instruction, setInstruction] = useState("");
  const [quote, setQuote] = useState<{
    ai: boolean;
    estimateMicro: number;
    mode?: string;
    reason?: string | null;
  } | null>(null);
  const operation = useRef<string | null>(null);
  useEffect(() => {
    operation.current = null;
  }, [assetId, to, instruction]);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(!compact);
  const [ko, setKo] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    // Le prix montré est celui du format choisi : celui d'avant disparaît, et une réponse en retard ne le remet pas.
    let live = true;
    setQuote(null);
    setKo(null);
    api<{
      ai: boolean;
      estimateMicro: number;
      mode?: string;
      reason?: string | null;
    }>(base, { body: { action: "quote", aspect: to } }).then(
      (q) => live && setQuote(q),
      (e) => live && setKo((e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [base, to, open]);
  const run = async (action: "reformat" | "redo") => {
    setBusy(action);
    try {
      await api(base, {
        body: {
          action,
          operationId:
            operation.current ?? (operation.current = crypto.randomUUID()),
          aspect: to,
          instruction: instruction.trim() || undefined,
          approvedEstimateMicro: quote?.estimateMicro,
        },
      });
      operation.current = null;
      toast(
        "ok",
        action === "reformat"
          ? t(
              `Aperçu au format ${to} enregistré dans Fichiers (à recomposer).`,
              `${to} preview saved in Files (recomposition needed).`,
            )
          : t(
              "Nouvelle version en préparation : elle apparaîtra à côté de l'originale.",
              "New version being prepared: it will appear next to the original.",
            ),
      );
      onChanged?.();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-paper-2"
        data-ai-image-open
      >
        <Wand2 className="size-3.5" />{" "}
        {t("Modifier / autre format", "Edit / other format")}
      </button>
    );
  return (
    <div className="grid gap-2 text-xs" data-ai-image-actions>
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="radiogroup"
        aria-label={t("Format", "Format")}
      >
        {ASPECTS.map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={to === a}
            onClick={() => setTo(a)}
            className={cx(
              "h-7 rounded-full border px-2.5",
              to === a ? "border-ink bg-ink text-paper" : "border-line",
            )}
          >
            {a}
          </button>
        ))}
      </div>
      <Button
        size="sm"
        className="h-auto min-h-8 w-full py-2"
        variant="secondary"
        icon={<Copy className="size-3.5" />}
        loading={busy === "reformat"}
        disabled={to === aspect}
        title={to === aspect ? t("L'image est déjà à ce format : choisissez-en un autre.", "The image already has this format: pick another one.") : undefined}
        onClick={() => run("reformat")}
        data-ai-image-reformat
      >
        <span className="min-w-0 whitespace-normal text-center">
          {t(
            `Aperçu avec marges en ${to} (gratuit)`,
            `Letterboxed preview as ${to} (free)`,
          )}
        </span>
      </Button>
      <Input
        value={instruction}
        maxLength={400}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder={t(
          "Modification souhaitée (ex. « fond plus clair », « titre : Nouvelle collection »)",
          'Change wanted (e.g. "lighter background", "headline: New collection")',
        )}
        aria-label={t("Modification souhaitée", "Change wanted")}
      />
      <Button
        size="sm"
        className="h-auto min-h-8 w-full py-2"
        icon={<Wand2 className="size-3.5" />}
        loading={busy === "redo"}
        disabled={!quote?.ai || (to === aspect && !instruction.trim())}
        title={quote?.ai && to === aspect && !instruction.trim() ? t("Choisissez un autre format, ou écrivez ce qu'il faut changer.", "Pick another format, or write what should change.") : (ko ?? undefined)}
        onClick={() => run("redo")}
        data-ai-image-redo
      >
        <span className="min-w-0 whitespace-normal text-center">
          {t("Nouvelle version par l'IA", "New version by AI")}
          {quote?.ai ? ` · ${budget.label(quote.estimateMicro)}` : ""}
        </span>
      </Button>
      {ko && <p className="text-[11px] text-bad" role="alert">{ko}</p>}
      {quote?.reason && (
        <p className="text-[11px] text-muted">{quote.reason}</p>
      )}
      <p className="text-[11px] text-muted">
        {quote && !quote.ai
          ? t(
              "L'IA ne peut pas refaire cette image pour ce projet : seul un aperçu provisoire, avec des bords ajoutés, peut être créé.",
              "AI can't redo this image for this project: only a temporary preview, with added borders, can be created.",
            )
          : t(
              "Aperçu gratuit : l'image d'aujourd'hui posée sur un fond flou, pour se faire une idée. Nouvelle version : même produit ou service, refaite par l'IA ; son prix est sur le bouton, et l'originale est gardée.",
              "Free preview: today's image on a blurred background, to get an idea. New version: same product or service, redone by AI; its price is on the button, and the original is kept.",
            )}
      </p>
    </div>
  );
}
