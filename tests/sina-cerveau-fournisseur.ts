/**
 * Un faux fournisseur pour le nouveau cerveau de SINA : il joue des réponses écrites par l'essai, et il refuse, comme le
 * vrai, toute demande mal formée. Règles recopiées de la documentation du fournisseur (relue le 22 décembre 2026) :
 *  - chaque appel d'outil reçoit son résultat dans le message suivant, tous ensemble et en premier ;
 *  - une référence d'outil ne vit que dans un résultat, seule de son genre, et désigne un outil en réserve de la liste ;
 *  - au moins un outil n'est pas en réserve ; un outil en réserve ne porte pas de point de mémoire ;
 *  - les tours alternent, commencent et finissent par l'utilisateur ; aucun texte vide ; quatre points de mémoire au plus ;
 *  - un fil déjà envoyé ne change plus : le nouveau envoi le prolonge, ou c'est un autre fil.
 * Aucun appel réel, aucune dépense.
 */
import fs from "node:fs";
import path from "node:path";
import { expect } from "vitest";
import type { AppelNatif, ReponseNative } from "@/lib/ai/llm";

type Bloc = Record<string, any>;
export type Reponse = Bloc[] | { blocs: Bloc[]; stop?: string } | Error;
export type Script = (Reponse | ((a: AppelNatif, n: number) => Reponse))[];

let suivant = 0;
/** Un appel d'outil, avec un identifiant comme ceux du fournisseur. */
export const geste = (name: string, input: Record<string, unknown> = {}): Bloc => ({ type: "tool_use", id: `toolu_essai${String(++suivant).padStart(4, "0")}`, name, input });
export const dit = (text: string): Bloc => ({ type: "text", text });
export const pense = (n = 1): Bloc => ({ type: "thinking", thinking: "", signature: `sig-${n}-${++suivant}` });

const sansMemoire = (v: unknown): string => JSON.stringify(v, (k, x) => (k === "cache_control" ? undefined : x));

/** Une demande telle que le vrai fournisseur l'accepterait ; sinon l'essai échoue ici, avec la règle qui n'est pas tenue. */
export function verifierLaDemande(a: AppelNatif): void {
  const tools = a.tools as Bloc[], messages = a.messages as Bloc[];
  // Les outils.
  expect(tools.length, "au moins un outil").toBeGreaterThan(0);
  expect(new Set(tools.map((t) => t.name)).size, "deux outils portent le même nom").toBe(tools.length);
  expect(tools.some((t) => !t.defer_loading), "au moins un outil n'est pas en réserve").toBe(true);
  for (const t of tools) {
    expect(t.name, "nom d'outil refusé").toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
    expect(t.description, `notice vide : ${t.name}`).toBeTruthy();
    expect(t.input_schema?.type, `arguments de ${t.name}`).toBe("object");
    for (const k of ["anyOf", "oneOf", "allOf"]) expect(t.input_schema, `${t.name} : ${k} au premier niveau`).not.toHaveProperty(k);
    if (t.defer_loading) expect(t, `${t.name} : point de mémoire sur un outil en réserve`).not.toHaveProperty("cache_control");
  }
  const enReserve = new Set(tools.filter((t) => t.defer_loading).map((t) => t.name)), connus = new Set(tools.map((t) => t.name));
  // Les tours.
  expect(messages[0]?.role, "le fil commence par l'utilisateur").toBe("user");
  expect(messages.at(-1)?.role, "le fil finit par l'utilisateur").toBe("user");
  let points = 1; // celui de la consigne
  const utilisables = new Set([...connus].filter((n) => !enReserve.has(n)));
  messages.forEach((m, i) => {
    if (i) expect(m.role, `tour ${i} : les rôles alternent`).not.toBe(messages[i - 1].role);
    expect(Array.isArray(m.content) && m.content.length > 0, `tour ${i} vide`).toBe(true);
    const attendus = i ? (messages[i - 1].content as Bloc[]).filter((b) => b.type === "tool_use").map((b) => b.id) : [];
    const blocs = m.content as Bloc[];
    if (m.role === "user") {
      const n = blocs.findIndex((b) => b.type !== "tool_result"), tete = blocs.slice(0, n < 0 ? blocs.length : n);
      expect(tete.map((b) => b.tool_use_id).sort(), `tour ${i} : chaque appel a son résultat, tous en premier`).toEqual([...attendus].sort());
      expect(blocs.slice(tete.length).some((b) => b.type === "tool_result"), `tour ${i} : un résultat après autre chose`).toBe(false);
    } else for (const b of blocs) if (b.type === "tool_use") expect(utilisables.has(b.name), `${b.name} est appelé sans que sa notice soit arrivée`).toBe(true);
    for (const b of blocs) {
      if (b.cache_control) { points++; expect(b.type, "point de mémoire sur une réflexion").not.toBe("thinking"); expect(b.cache_control).toEqual({ type: "ephemeral", ttl: "1h" }); }
      if (b.type === "text") expect(String(b.text).trim(), `tour ${i} : texte vide`).not.toBe("");
      if (b.type === "tool_reference") throw new Error("une référence d'outil hors d'un résultat");
      if (b.type === "image") { expect(b.source.type).toBe("base64"); expect(Buffer.from(b.source.data, "base64").subarray(0, 2).toString("hex"), "une image JPEG").toBe("ffd8"); }
      if (b.type !== "tool_result" || !Array.isArray(b.content)) continue;
      expect(b.content.length, "résultat vide").toBeGreaterThan(0);
      const refs = b.content.filter((x: Bloc) => x.type === "tool_reference");
      if (!refs.length) continue;
      expect(refs.length, "références mêlées à autre chose").toBe(b.content.length);
      for (const x of refs) { expect(enReserve.has(x.tool_name), `${x.tool_name} : référence vers un outil absent ou déjà là`).toBe(true); utilisables.add(x.tool_name); }
    }
  });
  expect(points, "quatre points de mémoire au plus").toBeLessThanOrEqual(4);
}

/** Le second envoi prolonge-t-il exactement le premier ? (la mémoire est reprise, la réflexion reste valable) */
export const prolonge = (avant: AppelNatif, apres: AppelNatif): boolean =>
  sansMemoire([avant.system, avant.tools]) === sansMemoire([apres.system, apres.tools]) && avant.messages.every((m, i) => sansMemoire(m) === sansMemoire(apres.messages[i]));

/** Le faux fournisseur : `appels` garde chaque demande reçue ; un appel de trop fait échouer l'essai. */
export function fournisseur(script: Script) {
  const appels: AppelNatif[] = [];
  const penser = async (a: AppelNatif): Promise<ReponseNative> => {
    verifierLaDemande(a);
    // Un fil prolongé ne change jamais ce qui est déjà parti ; sinon c'est un fil neuf, qui n'a rien de l'ancien.
    const avant = appels.at(-1);
    if (avant && !prolonge(avant, a)) expect(sansMemoire(a.messages[0]) === sansMemoire(avant.messages[0]) && sansMemoire([avant.system, avant.tools]) === sansMemoire([a.system, a.tools]), "un fil déjà envoyé a été réécrit").toBe(false);
    const { enDirect, ...envoye } = a;
    appels.push(structuredClone(envoye) as AppelNatif);
    // Pour faire relire ces demandes par le vrai service, gratuitement (il compte les mots d'une demande sans y répondre) : un fichier par demande.
    if (process.env.DEMANDES_DE_SINA) fs.writeFileSync(path.join(process.env.DEMANDES_DE_SINA, `${String(Date.now()).padStart(14, "0")}-${appels.length}.json`), JSON.stringify(envoye));
    const x = script[appels.length - 1];
    if (x === undefined) throw new Error(`appel ${appels.length} imprévu ; dernier tour : ${JSON.stringify(a.messages.at(-1)).slice(0, 700)}`);
    const r = typeof x === "function" ? x(a, appels.length) : x;
    if (r instanceof Error) throw r;
    const blocs = Array.isArray(r) ? r : r.blocs;
    // Comme le vrai fournisseur : le texte arrive morceau par morceau, avant la réponse entière.
    for (const b of blocs) if (b.type === "text" && enDirect) { const t = String((b as { text: string }).text); for (const part of [0.3, 0.7, 1]) enDirect(t.slice(0, Math.ceil(t.length * part))); }
    return { content: blocs as never, stop: Array.isArray(r) ? (blocs.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn") : r.stop ?? "end_turn", model: a.model };
  };
  return { penser, appels, /** Tout le texte lu par SINA dans ce fil, appel `n` (le dernier par défaut). */ lu: (n = -1) => JSON.stringify(appels.at(n)?.messages ?? []), /** Le dernier tour seulement. */ dernier: (n = -1) => JSON.stringify(appels.at(n)?.messages.at(-1) ?? null) };
}
