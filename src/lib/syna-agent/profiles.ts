import { z } from "zod";
import { tx } from "../db";
import { L } from "../i18n-server";
import { PLATFORMS, platformSpec } from "../social-v2/platforms";
import { acquis, currentStep, journeyOf, stepReady, updateJourney } from "./journey";
import type { AgentTool } from "./types";
import { project } from "./tools/common";

const profile = z
  .object({
    network: z.enum(PLATFORMS),
    bio: z.string().trim().min(5).max(280),
    audience: z.string().trim().min(3).max(160),
    formats: z
      .array(z.enum(["image", "carousel", "story", "reel", "video", "pin", "short", "text"]))
      .min(1)
      .max(4),
    topics: z.array(z.string().trim().min(4).max(170)).min(2).max(5),
    perWeek: z.number().int().min(1).max(14),
  })
  .strict();
export type Profile = z.infer<typeof profile>;
const args = z
  .object({ profiles: z.array(profile).min(1).max(PLATFORMS.length), revision: z.number().int().nonnegative() })
  .strict();

export const profilesTool: AgentTool<z.infer<typeof args>> = {
  name: "posts.profiles",
  module: "publications",
  kind: "write",
  needsProject: true,
  description:
    "Prépare les brouillons de profils et la ligne éditoriale des réseaux choisis, sans créer de compte. Bio adaptée à la marque, cible, formats du réseau, sujets concrets dont conseil et coulisses, fréquence par semaine. Révision 0 au départ, ensuite la révision relue et seulement les réseaux à modifier à sa demande. Jamais de publication.",
  args,
  sensitive: (a, ctx) =>
    !!journeyOf(ctx.conversationId).profiles?.list.some((old) => a.profiles.some((p) => p.network === old.network)),
  preview: (_ctx, a) =>
    a.profiles.map((p) => platformSpec(p.network).label + " · " + p.bio + " · " + p.topics.join(" / ")).join("\n"),
  run(ctx, a) {
    project(ctx);
    return tx(() => {
      const j = journeyOf(ctx.conversationId);
      // Le nouveau cerveau les prépare dès que la marque est finie : il peut vouloir ses publications avant son site.
      if (!stepReady(9) || (ctx.natif ? !acquis(j, 3) : currentStep(j) < 9))
        return {
          ok: false,
          summary: L(
            "Les profils ne sont pas encore disponibles à cette étape.",
            "Profiles aren’t available at this step yet.",
          ),
        };
      if (
        new Set(a.profiles.map((p) => p.network)).size !== a.profiles.length ||
        a.profiles.some(
          (p) =>
            new Set(p.topics.map((t) => t.toLowerCase())).size !== p.topics.length ||
            new Set(p.formats).size !== p.formats.length ||
            p.formats.some((f) => !platformSpec(p.network).formats.includes(f)),
        )
      )
        return {
          ok: false,
          summary: L(
            "Vérifie les formats de chaque réseau et retire les doublons.",
            "Check each network’s formats and remove duplicates.",
          ),
        };
      if ((j.profiles?.revision ?? 0) !== a.revision)
        return {
          ok: false,
          summary: L(
            "Les profils ont changé. Relis-les avant toute modification.",
            "Profiles changed. Read the latest version first.",
          ),
        };
      const byNetwork = new Map(j.profiles?.list.map((p) => [p.network, p]));
      for (const p of a.profiles) byNetwork.set(p.network, p);
      const data = { revision: a.revision + 1, list: [...byNetwork.values()] };
      updateJourney(ctx.conversationId, (x) => {
        x.profiles = data;
      });
      const summary = L(
        "Brouillons enregistrés dans le projet. Aucun compte créé ni relié.",
        "Drafts saved in the project. No accounts created or connected.",
      );
      return {
        ok: true,
        summary,
        data,
        changes: [
          {
            module: "publications",
            object: "Profils",
            summary,
            verified: journeyOf(ctx.conversationId).profiles?.revision === data.revision,
          },
        ],
      };
    });
  },
};
