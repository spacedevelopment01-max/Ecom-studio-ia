/** Aides communes aux routes API liées à un projet. */
import { ownedProject, requireUser, type User } from "./auth";
import { loadProject, type Project } from "./projects";
import { setProjectContentLang } from "./i18n-server";
import { identifyProject } from "./access-scope";
import { laisserFinirSina } from "./syna-agent/construction";

export type Ctx<P extends Record<string, string> = { id: string }> = { params: Promise<P> };

export async function projectFromCtx(ctx: Ctx): Promise<{ user: User; project: Project }> {
  const user = await requireUser();
  const { id } = await ctx.params;
  ownedProject(user, id);
  identifyProject(id);
  // Le Studio reste ouvert pendant que SINA crée ; seul ce qu'elle fabrique à l'instant attend qu'elle ait fini.
  laisserFinirSina(id);
  const project = loadProject(id);
  setProjectContentLang(project.settings.language);
  return { user, project };
}
