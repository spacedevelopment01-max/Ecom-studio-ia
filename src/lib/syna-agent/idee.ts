/** L’idée reste un brouillon privé. Elle ne crée ni projet, ni message, ni appel d’IA. */
import { z } from "zod";
import { id, now, one, run } from "../db";

export const projectIdea = z.string().trim().max(80).refine((s) => !/[\x00-\x1f\x7f]/.test(s));
export const ideaCookie = "ecs-idee";
export const newProjectPath = "/studio?nouveau=1";

export function saveIdea(userId: string, text?: string | null) {
  if (!text?.trim()) return;
  const value = projectIdea.parse(text);
  run("DELETE FROM sina_project_ideas WHERE expires_at<=?", now());
  run(`INSERT INTO sina_project_ideas(user_id,id,text,expires_at) VALUES(?,?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET id=excluded.id,text=excluded.text,expires_at=excluded.expires_at`,
      userId, id(), value, now() + 7 * 86400_000);
}

export function readIdea(userId: string) {
  return one<{ id: string; text: string }>("SELECT id,text FROM sina_project_ideas WHERE user_id=? AND expires_at>?", userId, now());
}

export function clearIdea(userId: string, ideaId: string) {
  // Un ancien onglet ne peut pas effacer l’idée saisie depuis dans un autre.
  run("DELETE FROM sina_project_ideas WHERE user_id=? AND id=?", userId, ideaId);
}

/** À l’inscription, seul l’onglet possédant le repère du formulaire peut reprendre le cookie temporaire. */
export function visitorIdea(key: unknown, cookie?: string) {
  if (typeof key !== "string" || !/^[a-z0-9]{16}$/.test(key) || !cookie?.startsWith(key + ".")) return;
  const parsed = projectIdea.safeParse(Buffer.from(cookie.slice(key.length + 1), "base64url").toString("utf8"));
  if (parsed.success && parsed.data) return { id: key, text: parsed.data };
}
