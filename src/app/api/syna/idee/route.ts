import { cookies } from "next/headers";
import { z } from "zod";
import { currentUser, requireUser } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { id } from "@/lib/db";
import { clearIdea, ideaCookie, newProjectPath, projectIdea, saveIdea } from "@/lib/syna-agent/idee";

export const POST = handle(async (req: Request) => {
  const { text } = await body(req, z.object({ text: projectIdea.refine(Boolean) }).strict());
  const user = await currentUser();
  if (user) {
    saveIdea(user.id, text);
    return ok({ next: newProjectPath });
  }
  // Ni la phrase, ni un identifiant de compte ne doivent apparaître dans une adresse ou un courriel.
  const key = id();
  (await cookies()).set(ideaCookie, key + "." + Buffer.from(text).toString("base64url"), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 1800,
    secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://"),
  });
  return ok({ next: "/inscription?idee=" + key });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const { ideaId } = await body(req, z.object({ ideaId: z.string().length(16) }).strict());
  clearIdea(user.id, ideaId);
  return ok();
});
