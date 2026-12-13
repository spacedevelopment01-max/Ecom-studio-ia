import { all, db, run } from "../db";
import type { SynaMessage } from "./store";

const plain = (s: string) => " " + s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
export function mentionsOneOf(values: string[]) {
  const phrases = [...new Set(values.map(plain).filter((v) => v.trim()))];
  return (s: string) => {
    if (!phrases.length) return false;
    const value = plain(s);
    return phrases.some((p) => value.includes(p));
  };
}

/** Ne pas réintroduire une ancienne valeur via un extrait, une réponse ou un résultat d'outil.
 * L'original reste lisible par le client. On conserve seulement les identifiants à omettre,
 * jamais une autre copie du texte retiré. Les nouveaux messages ne sont pas concernés. */
export function excludePrevious(cid: string, values: string[], beforeSeq = Number.MAX_SAFE_INTEGER) {
  if (!values.length) return;
  const matches = mentionsOneOf(values);
  const omit: string[] = [];
  const query = db().prepare("SELECT id,content_json FROM syna_messages WHERE conversation_id=? AND seq<?");
  for (const row of query.iterate(cid, beforeSeq) as Iterable<{ id: string; content_json: string }>) {
    if (matches(row.content_json)) omit.push(row.id);
  }
  for (const id of omit) run("INSERT OR IGNORE INTO syna_omitted_messages(message_id) VALUES(?)", id);
}

export function visibleHistory(cid: string) {
  const omitted = new Set(all<{ message_id: string }>(
    "SELECT o.message_id FROM syna_messages m JOIN syna_omitted_messages o ON o.message_id=m.id WHERE m.conversation_id=?", cid,
  ).map((r) => r.message_id));
  return (m: SynaMessage) => !omitted.has(m.id);
}
