import { z } from "zod";
import { all, now, run } from "@/lib/db";
import { body, handle, ok } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = handle(async () => {
  const user = await requireUser();
  return ok({ items: all("SELECT id, project_id, level, title, body, lien, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30", user.id) });
});

/** Lues : celles qu'il a sous les yeux (`jusqua`, l'heure de la plus récente affichée), jamais une arrivée entre-temps. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { jusqua } = await body(req, z.object({ jusqua: z.number().int().positive() }));
  run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL AND created_at <= ?", now(), user.id, jusqua);
  return ok();
});
