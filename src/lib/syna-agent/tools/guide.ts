/**
 * OÙ CLIQUER, DIT AVEC LES MOTS DE L'ÉCRAN (22 décembre 2026) : quand un client veut faire quelque chose lui-même, SINA lit le guide de
 * l'onglet, le même que lui, avant d'expliquer. Elle ne devine plus un bouton : un essai vérifie que chaque bouton cité existe
 * (`tests/guides-des-onglets.test.ts`). Lecture seule, gratuite.
 */
import { z } from "zod";
import { contenusDuProjet } from "../../metier-du-projet";
import { contactModesOf } from "../../project-types";
import { currentTheme } from "../../projects";
import { SPACES, spaceVisible, type SpaceId } from "../../studio-nav";
import { guide, tutorialFor } from "../../tutorials";
import type { AgentTool } from "../types";
import { project } from "./common";

const ONGLETS = SPACES.map((s) => s.id).filter((s) => s !== "pilote") as [SpaceId, ...SpaceId[]];
const guideTool: AgentTool<{ onglet: SpaceId }> = {
  name: "studio.guide", module: "studio", kind: "read", needsProject: true, natif: true,
  description: "Le guide d'un onglet du Studio, celui que lit le client : ce qu'on y fait, dans l'ordre, avec le nom exact de chaque bouton, et ce qui bloque souvent. À lire avant de lui expliquer comment faire quelque chose lui-même.",
  args: z.object({ onglet: z.enum(ONGLETS) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), id = tutorialFor(a.onglet, p.business), direction = currentTheme(p.id)?.spec.direction ?? null;
    if (!id) return { ok: false, internal: true, summary: "Cet onglet n'a pas de guide." };
    const visible = spaceVisible(a.onglet, { business: p.business, direction, contactModes: contactModesOf(p.services), contenus: contenusDuProjet(p, direction) }), g = guide(id);
    return {
      ok: true, summary: `Guide de l'onglet « ${g.title.fr} ».`,
      data: { onglet: g.title.fr, adresse: `/studio/${p.id}/${a.onglet}`, sertA: g.summary.fr, etapes: g.steps.map((x) => x.fr), siCaBloque: (g.faq ?? []).map((x) => `${x.q.fr} ${x.a.fr}`) },
      hint: `Ne récite pas le guide : donne-lui seulement le geste qu'il cherche, avec le nom exact des boutons, en le tutoyant, et le lien vers l'onglet. Si tu peux le faire à sa place, propose-le.${visible ? "" : " Cet onglet n'est pas dans son menu : son métier n'en a pas besoin."}`,
    };
  },
};
export const guideTools: AgentTool[] = [guideTool as AgentTool];
