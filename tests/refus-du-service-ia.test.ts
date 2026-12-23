/**
 * UNE CLÉ REFUSÉE NE SE LIT PAS EN ANGLAIS (23 décembre 2026). Une clé retirée, un modèle introuvable ou une demande refusée par le service d'IA
 * montrait au client le texte du fournisseur (« 401 {"type":"error"… », « Le modèle d'IA … est introuvable. Choisissez-en un autre dans
 * l'administration. »). Il lit maintenant une phrase simple ; le détail reste au journal, dans la tâche et dans l'administration.
 * Les services répondent ici par des refus joués : aucun appel ne sort.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { all, id, one } from "@/lib/db";
import { setSetting } from "@/lib/settings";
import { HttpError } from "@/lib/auth";
import { handle } from "@/lib/http";
import { claimNext, enqueue, failJob, getJob, PermanentError, publicJob, UserFacingError } from "@/lib/jobs";
import { causePourLeClient, defautDuService, detailAuStudio, phraseDuDefaut, pourLeClient } from "@/lib/ai/phrase-pour-le-client";
import { runWithLang } from "@/lib/i18n-server";
import { addMessage, getRun, lastMessages } from "@/lib/syna-agent/store";
import { runAgent, submitMessage, threadView } from "@/lib/syna-agent/loop";
import { threadFor } from "@/lib/syna-agent/thread";

/** Ce qu'un client ne doit jamais lire : un fournisseur, un modèle, un code, une consigne pour l'administrateur, de l'anglais. */
const TECHNIQUE = /anthropic|openai|claude|gpt|gemini|modèle|\bclé\b|administration|HTTP|\b[45]\d\d\b|[{}]|error|invalid|request|not_found|quota/i;
const fr = <T,>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f);

describe("ce que le service d'IA refuse, dit au client", () => {
  beforeEach(() => { vi.stubEnv("ANTHROPIC_API_KEY", "cle-inventee-pour-l-essai"); vi.stubEnv("STUDIO_SYNA_AGENT", "1"); setSetting("ai.prices.checkedAt", String(Date.now())); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("chaque message technique est reconnu, et sa phrase ne nomme ni fournisseur, ni modèle, ni réglage à faire", () => {
    const cas: [string, ReturnType<typeof defautDuService>][] = [
      ["La clé Anthropic configurée est refusée. Vérifiez-la dans l'administration.", "reglage"],
      ["Le modèle d'IA claude-x est introuvable. Choisissez-en un autre dans l'administration.", "reglage"],
      ["La clé openai est absente ou désactivée dans l'administration.", "reglage"],
      ["Aucune clé OpenAI configurée pour la génération d'images.", "reglage"],
      ["Tarif inconnu pour openai:x : renseignez-le dans l'administration (Modèles et tarifs) avant d'utiliser ce modèle.", "reglage"],
      ["La longueur de réponse permise pour claude-x est mal réglée. À corriger dans l'administration.", "reglage"],
      ["Impossible de mesurer cette demande avant de l'envoyer : par sécurité, rien n'a été lancé (HTTP 401 — 401 {\"type\":\"error\"}). Réessayez dans quelques minutes.", "reglage"],
      ['404 {"type":"error","error":{"type":"not_found_error","message":"model: claude-x"}}', "reglage"],
      ["401 Incorrect API key provided: sk-xxx.", "reglage"],
      ["429 You exceeded your current quota, please check your plan and billing details.", "sature"],
      ['529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}', "sature"],
      ["Le service d'IA a refusé la demande : 400 messages: at least one message is required", "refus"],
      ["Requête refusée par OpenAI : 400 Invalid value: 'size'.", "refus"],
      ["Requête refusée par OpenAI : 400 Your request was rejected as a result of our safety system.", "contenu"],
    ];
    fr(() => { for (const [texte, attendu] of cas) {
      expect(defautDuService(new Error(texte)), texte).toBe(attendu);
      expect(detailAuStudio(texte), texte).toBe(true);
      for (const lu of [pourLeClient(new Error(texte)), causePourLeClient(new Error(texte)), pourLeClient(texte)]) expect(lu, texte).not.toMatch(TECHNIQUE);
    } });
  });

  it("ce que le client peut suivre reste dit tel quel", () => {
    fr(() => { for (const texte of ["Les vidéos filmées par l'IA sont incluses dans les forfaits Développer et Dominer.", "Il manque une photo de ce produit : la vidéo part du vrai produit, l'IA ne l'invente pas.", "Le modèle a décliné cette demande. Reformulez-la ou retirez l'élément en cause.", "Accès réservé à l'administration.", "Stripe refuse cette clé : vérifiez que vous l'avez copiée en entier.", "Les créations payantes sont en pause au Studio : ses tarifs n'ont jamais été confirmés. Rien n'est compté.", "Commande 404 introuvable dans ce projet."]) {
      expect(defautDuService(new Error(texte)), texte).toBeNull();
      expect(pourLeClient(new Error(texte))).toBe(texte);
    } });
  });

  it.each([
    ["la clé est refusée dès la mesure", 401, { type: "authentication_error", message: "invalid x-api-key" }, "partout"],
    ["la clé est refusée à l'envoi", 401, { type: "authentication_error", message: "invalid x-api-key" }, "envoi"],
    ["le modèle n'existe pas", 404, { type: "not_found_error", message: "model: claude-inconnu" }, "envoi"],
    ["la demande est refusée", 400, { type: "invalid_request_error", message: "messages.0.content: Input should be a valid list" }, "envoi"],
  ] as const)("la conversation, quand %s : une phrase dans le fil, le détail au journal, rien de compté", async (_nom, status, error, ou) => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (ou === "envoi" && url.includes("count_tokens")) return Response.json({ input_tokens: 900 });
      return Response.json({ type: "error", error }, { status });
    });
    await fr(async () => {
      const user = await account(), cid = threadFor(user, project(user));
      const r = submitMessage(user, cid, { requestId: id(), text: "Je prépare ma marque de confitures. Comment démarrer ?", discussion: true });
      await expect(runAgent(r.id, r.job_id!)).rejects.toThrow();
      const arret = lastMessages(cid, 20).find((m) => m.role === "event" && m.content?.kind === "error")!.content.message as string;
      for (const lu of [arret, getRun(r.id)!.error!, threadView(user, cid).run!.error!]) { expect(lu).not.toMatch(TECHNIQUE); expect(lu.length).toBeGreaterThan(20); }
      if (status !== 400) expect(arret).toMatch(/^Ton message est enregistré/);
      // Le détail est au journal des erreurs, lu dans l'administration.
      const journal = one<{ message: string }>("SELECT message FROM error_log WHERE user_id = ? AND scope LIKE 'sina:%' ORDER BY created_at DESC, rowid DESC LIMIT 1", user.id)!;
      expect(journal.message).toMatch(/clé Anthropic|HTTP 401|introuvable|Input should be/);
      expect(all("SELECT id FROM usage_events WHERE user_id = ?", user.id)).toEqual([]);
    });
  });

  it("une tâche arrêtée par une clé refusée : la phrase dans le suivi et la notification, le détail gardé pour le Studio", async () => {
    const u = await account(), type = `test.refus.${Math.random().toString(36).slice(2, 7)}`, DETAIL = "Clé OpenAI refusée : vérifiez-la dans l'administration.";
    const j = enqueue({ userId: u.id, type, label: "Changer le fond", payload: {} });
    claimNext([type]);
    fr(() => failJob(getJob(j.id)!, new PermanentError(DETAIL)));
    const apres = getJob(j.id)!, note = one<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE user_id = ?", u.id)!, dite = fr(() => phraseDuDefaut("reglage"));
    expect([apres.status, apres.message, fr(() => publicJob(apres).error), note.body]).toEqual(["failed", dite, dite, dite]);
    expect(apres.error).toBe(DETAIL);
    expect(one<{ message: string }>("SELECT message FROM error_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 1", u.id)!.message).toBe(DETAIL);
  });

  it("une réponse d'écran : la phrase pour le client, le détail pour l'administration", async () => {
    const lever = (e: Error) => handle(async (_req: Request) => { throw e; }), DETAIL = "Le modèle d'IA x est introuvable. Choisissez-en un autre dans l'administration.";
    for (const [e, statut] of [[new UserFacingError(DETAIL), 422], [new HttpError(409, DETAIL), 409]] as const) {
      const client = await lever(e)(new Request("http://localhost/api/projects/p/atelier"));
      expect(client.status).toBe(statut);
      expect((await client.json()).error).not.toMatch(TECHNIQUE);
      expect((await (await lever(e)(new Request("http://localhost/api/admin/settings"))).json()).error).toBe(DETAIL);
    }
    expect((await (await lever(new HttpError(402, "Les 3 vidéos du mois sont faites."))(new Request("http://localhost/api/projects/p/atelier"))).json()).error).toBe("Les 3 vidéos du mois sont faites.");
  });

  it("un arrêt enregistré avant ce jour avec son texte brut se relit en mots simples", async () => {
    const user = await account(), cid = threadFor(user, project(user)), r = fr(() => submitMessage(user, cid, { requestId: id(), text: "Bonjour, je veux un logo.", discussion: true }));
    addMessage(cid, "event", { kind: "error", message: '401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}' }, r.id);
    const lu = fr(() => threadView(user, cid)).messages.find((m) => m.role === "event" && m.content?.kind === "error")!.content.message as string;
    expect(lu).not.toMatch(TECHNIQUE);
    expect(lu).toMatch(/un réglage du Studio est à corriger/);
  });
});
