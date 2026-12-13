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
export const campaignEdit = z
  .object({
    kind: z.literal("campaign"),
    campaignId: key,
    name: z.string().trim().min(1).max(120).optional(),
    objective: z.string().trim().min(1).max(80).optional(),
  })
  .strict();
type Campaign = { name: string; objective: string; brief: string; networks: string; plan: string; updated_at: number };
export function campaignTarget(ctx: ToolContext, p: Project, e: z.infer<typeof campaignEdit>, restore?: Restore) {
  assertAdvertising(p.id);
  const { kind, campaignId, ...fields } = e;
  function read() {
    const target = one<Campaign>("SELECT * FROM campaigns WHERE project_id=? AND id=? AND status='draft'", p.id, campaignId);
    requireThat(
      target && strategyContentVisible(p.id, "campaign", campaignId),
      L("Choisis un brouillon de campagne.", "Select a draft campaign."),
    );
    return {
      value: { name: target.name, objective: target.objective },
      guard: { target, strategy: recordedContentStrategy(p.id, "campaign", campaignId) },
    };
  }
  const {
    value: before,
    guard: { target, strategy },
  } = read();
  return change({
    key: "campaign:" + campaignId,
    source: "ads.campaign",
    module: "publicités",
    label: target.name,
    restore,
    before,
    read,
    next: () => ({ ...before, ...fields }),
    describe: (a, b) =>
      rows([
        ["Nom", a.name, b.name],
        ["Objectif", a.objective, b.objective],
      ]),
    write(values) {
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
            plan: JSON.parse(target.plan),
            status: "draft",
          });
        },
        { strategyId: strategy?.id },
      );
    },
  });
}
