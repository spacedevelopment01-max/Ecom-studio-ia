/**
 * LUI ÉCRIRE PENDANT QU'ELLE TRAVAILLE (22 décembre 2026). Avant, un message envoyé pendant qu'elle réfléchissait était refusé
 * (« Attends sa réponse ou arrête-la »). Maintenant il rejoint la même demande : elle le lit à son prochain pas, rien n'est
 * perdu, rien n'est refait, et aucune carte ne s'affiche sur une demande qui vient de changer. Aucun appel réel.
 */
import { describe, expect, it, vi } from "vitest";
import { dit, fournisseur, geste, type Script } from "./sina-cerveau-fournisseur";

process.env.STUDIO_SYNA_AGENT = "1";
const cle = vi.hoisted(() => ({ anthropic: true }));
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" && cle.anthropic ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — un message pendant qu'elle travaille", async () => {
  const { all, json } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { decidePending, runAgent, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { createProduct, getProduct } = await import("@/lib/products/catalog");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  let n = 0;
  const depart = async () => { const user = await account(), pid = project(user) as string, cid = threadFor(user, pid); return { user, pid, cid }; };
  const dire = (user: any, cid: string, texte: string, requestId = `route-${++n}`) => submitMessage(user, cid, { requestId, text: texte });
  const tourner = async (id: string, f: ReturnType<typeof fournisseur>) => { for (let i = 0; i < 6; i++) { const r = getRun(id)!; if (r.status !== "queued") return; await runAgent(id, r.job_id!, { natif: f.penser }); } };
  const vus = (user: any, cid: string) => threadView(user, cid).messages.filter((m: any) => (m.role === "assistant" && (m.content.message || m.content.question)) || m.role === "user").map((m: any) => (m.role === "user" ? `lui : ${m.content.text}` : m.content.message));
  const demandes = (cid: string) => all<{ id: string }>("SELECT id FROM syna_runs WHERE conversation_id=?", cid).length;

  it("il ajoute quelque chose pendant qu'elle répond : sa réponse reste, puis elle lit la suite, dans la même demande", async () => {
    const { user, cid } = await depart();
    const script: Script = [
      () => { dire(user, cid, "Ah, et j'aimerais aussi des bougies plus petites."); return [dit("Pour Noël, je mettrais ton coffret en avant.")]; },
      [dit("Des petites, bonne idée : elles se glissent dans une chaussette de Noël.")],
    ];
    const f = fournisseur(script), r = await fr(() => dire(user, cid, "Quoi mettre en avant pour Noël ?"));
    await fr(() => tourner(r.id, f));
    expect(f.appels).toHaveLength(2);
    // Une seule demande, terminée ; rien n'est perdu ni répété.
    expect(demandes(cid)).toBe(1);
    expect(getRun(r.id)!.status).toBe("done");
    expect(vus(user, cid)).toEqual(["lui : Quoi mettre en avant pour Noël ?", "lui : Ah, et j'aimerais aussi des bougies plus petites.", "Pour Noël, je mettrais ton coffret en avant.", "Des petites, bonne idée : elles se glissent dans une chaussette de Noël."]);
    // Pour elle, l'ordre est celui de ce qu'elle a vraiment lu : sa réponse d'abord, le nouveau message ensuite.
    expect(f.dernier()).toContain("des bougies plus petites");
    expect(f.lu(0)).not.toContain("des bougies plus petites");
  });

  it("pendant un geste : le résultat arrive d'abord, puis son message ; et un double envoi n'écrit qu'une fois", async () => {
    const { user, cid } = await depart();
    const f = fournisseur([
      () => { dire(user, cid, "En fait plutôt du lin.", "deux-fois"); dire(user, cid, "En fait plutôt du lin.", "deux-fois"); return [geste("fiche_noter", { notes: [{ genre: "aime", sujet: "matière", value: "le coton" }] })]; },
      (a) => {
        const dernier = a.messages.at(-1)!.content as any[];
        expect(dernier[0].type).toBe("tool_result");
        expect(JSON.stringify(dernier.slice(1))).toContain("En fait plutôt du lin.");
        return [geste("fiche_noter", { notes: [{ genre: "aime", sujet: "matière", value: "lin" }] })];
      },
      [dit("Du lin, c'est noté.")],
    ]);
    const r = await fr(() => dire(user, cid, "J'aime le coton."));
    await fr(() => tourner(r.id, f));
    expect(getRun(r.id)!.status).toBe("done");
    expect(all<{ c: string }>("SELECT content_json c FROM syna_messages WHERE conversation_id=? AND role='user'", cid).map((x) => json<any>(x.c, {}).text)).toEqual(["J'aime le coton.", "En fait plutôt du lin."]);
  });

  it("aucune carte sur une demande qui vient de changer : elle lit d'abord, puis propose ce qu'il veut vraiment", async () => {
    const { user, pid, cid } = await depart(), x = createProduct(pid, { title: "Bougie", price: 2000 });
    const prix = (n2: number) => geste("studio_apply", { edits: [{ kind: "price", productId: x.id, price: n2 }], mot_au_client: `Je passe la bougie à ${n2} €.` });
    const f = fournisseur([
      () => { dire(user, cid, "Non, attends : 22 € plutôt."); return [geste("outils_chercher", { mots: "studio.apply changer un prix" })]; },
      () => [prix(22)],
      [dit("C'est fait : 22 €.")],
    ]);
    const r = await fr(() => dire(user, cid, "Mets la bougie à 25 €."));
    await fr(() => tourner(r.id, f));
    const p = threadView(user, cid).run!.pending!;
    expect(p.preview).toContain("22");
    await fr(async () => { const y = decidePending(user, cid, { pendingId: p.id, approve: true }); await runAgent(y.id, getRun(y.id)!.job_id!, { natif: f.penser }); });
    expect(getProduct(pid, x.id).data.price).toBe(2200);
    expect(demandes(cid)).toBe(1);
  });

  it("il écrit juste quand la carte allait s'afficher : elle n'apparaît pas, son message est lu", async () => {
    const { user, pid, cid } = await depart(), x = createProduct(pid, { title: "Bougie", price: 2000 });
    const f = fournisseur([
      [geste("outils_chercher", { mots: "studio.apply changer un prix" })],
      () => { dire(user, cid, "Laisse tomber, on garde 20 €."); return [geste("studio_apply", { edits: [{ kind: "price", productId: x.id, price: 25 }], mot_au_client: "Je passe la bougie à 25 €." })]; },
      (a) => { expect(JSON.stringify(a.messages.at(-1))).toMatch(/il vient de t'écrire pendant que tu travaillais.*Laisse tomber/s); return [dit("On garde 20 €, je n'ai rien changé.")]; },
    ]);
    const r = await fr(() => dire(user, cid, "Mets la bougie à 25 €."));
    await fr(() => tourner(r.id, f));
    expect(threadView(user, cid).run!.pending).toBeFalsy();
    expect(getRun(r.id)!.status).toBe("done");
    expect(getProduct(pid, x.id).data.price).toBe(2000);
  });
});
