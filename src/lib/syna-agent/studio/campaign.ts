import { z } from "zod";
import { one } from "../../db";
import { L } from "../../i18n-server";
import { assertAdvertising } from "../../job-entitlements";
import { saveManualCampaign } from "../../campaigns/manual";
import { strategyContentVisible } from "../../marketing-strategy/visibility";
import { recordedContentStrategy, withCommunicationStrategy, strategyStamp } from "../../strategy-consumption";
import type { Project } from "../../projects";
import type { ToolContext } from "../types";
import { change, key, rows, requireThat, type Restore } from "./core";
/** Les mots de SINA, et le champ de l'annonce qu'ils désignent. */
const CHAMPS = { pour: "angle", accroche: "hook", texte: "primary", titre: "headline", description: "description", bouton: "cta" } as const;
type Champ = keyof typeof CHAMPS;
const annoncesDe = (plan: string) => (JSON.parse(plan) as { ads?: Record<string, unknown>[] }).ads ?? [];
const textesDe = (plan: string): Record<string, string> => Object.fromEntries(annoncesDe(plan).flatMap((a, i) => (Object.keys(CHAMPS) as Champ[]).map((k) => [`${i + 1}.${k}`, String(a[CHAMPS[k]] ?? "")])));
export const campaignEdit = z
  .object({
    kind: z.literal("campaign"),
    campaignId: key,
    name: z.string().trim().min(1).max(120).optional(),
    objective: z.string().trim().min(1).max(80).optional(),
    /** Les textes d'une annonce, par son numéro (ads.list). */
    annonces: z.array(z.object({ n: z.number().int().min(1).max(40), mots: z.partialRecord(z.enum(["pour", "accroche", "texte", "titre", "description", "bouton"]), z.string().trim().max(3000)) }).strict()).min(1).max(12).optional(),
  })
  .strict();
type Campaign = { name: string; objective: string; brief: string; networks: string; plan: string; status: "draft" | "ready"; updated_at: number };
export function campaignTarget(ctx: ToolContext, p: Project, e: z.infer<typeof campaignEdit>, restore?: Restore) {
  assertAdvertising(p.id);
  const { kind, campaignId, annonces, ...fields } = e;
  function read() {
    const target = one<Campaign>("SELECT * FROM campaigns WHERE project_id=? AND id=? AND status<>'archived'", p.id, campaignId);
    requireThat(
      target && strategyContentVisible(p.id, "campaign", campaignId),
      L("Cette campagne n'est plus là, ou elle est rangée.", "This campaign is gone, or archived."),
    );
    return {
      value: { name: target.name, objective: target.objective, textes: textesDe(target.plan) },
      guard: { target, strategy: recordedContentStrategy(p.id, "campaign", campaignId) },
    };
  }
  const {
    value: before,
    guard: { target, strategy },
  } = read();
  const nombre = annoncesDe(target.plan).length, trop = annonces?.find((a) => a.n > nombre);
  requireThat(!trop, L(`Cette campagne n'a que ${nombre} annonce(s) : pas de numéro ${trop?.n}.`, `This campaign only has ${nombre} ad(s).`));
  const neufs = Object.fromEntries((annonces ?? []).flatMap(({ n, mots }) => Object.entries(mots).map(([k, v]) => [`${n}.${k}`, v as string])));
  return change({
    key: "campaign:" + campaignId,
    source: "ads.campaign",
    module: "publicités",
    label: target.name,
    restore,
    before,
    read,
    next: () => ({ ...before, ...fields, textes: { ...before.textes, ...neufs } }),
    describe: (a, b) =>
      rows([
        ["Nom", a.name, b.name],
        ["Objectif", a.objective, b.objective],
        ...Object.keys(b.textes ?? {}).map((k): [string, string, string] => { const [n, champ] = k.split("."); return [`Annonce ${n}, ${champ === "pour" ? "à qui elle parle" : champ}`, a.textes?.[k] ?? "", b.textes[k]]; }),
      ]),
    write({ textes, ...values }) {
      const plan = JSON.parse(target.plan) as { ads?: Record<string, unknown>[] };
      for (const [k, v] of Object.entries(textes ?? {})) {
        const [n, champ] = k.split(".") as [string, Champ], a = plan.ads?.[Number(n) - 1];
        if (a && String(a[CHAMPS[champ]] ?? "") !== v) a[CHAMPS[champ]] = v;
      }
      withCommunicationStrategy(
        p.id,
        () => {
          requireThat(
            (strategyStamp(p.id)?.id ?? null) === (strategy?.id ?? null),
            L("La stratégie de cette campagne a changé.", "Campaign strategy has changed."),
          );
          saveManualCampaign(p, ctx.user, {
            ...values,
            id: campaignId,
            networks: JSON.parse(target.networks),
            brief: JSON.parse(target.brief),
            plan,
            status: target.status,
          });
        },
        { strategyId: strategy?.id },
      );
    },
  });
}
