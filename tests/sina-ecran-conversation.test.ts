/**
 * L'ÉCRAN DE LA CONVERSATION (22 décembre 2026) : ce que SINA écrit se voit arriver ; ses réponses se comptent au mois et non
 * pour toute la vie du projet ; « Oui, continue » suffit ; ses textes se lisent bien et n'interprètent aucun code ; on lui
 * parle à un seul endroit, commandes d'affichage comprises. Faux fournisseur : aucun appel réel, aucune dépense.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dit, fournisseur, pense, type Script } from "./sina-cerveau-fournisseur";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — l'écran de la conversation", async () => {
  const { id, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setSetting } = await import("@/lib/settings");
  const { aiPctBaseMicro, currentPeriod } = await import("@/lib/billing");
  const { accountKeyFor } = await import("@/lib/project-billing");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { askBudget, decidePending, pouls, runAgent, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const B = await import("@/lib/syna-agent/budget");
  const { blocsDuTexte, RichText } = await import("@/components/studio/sina-texte");
  const { SinaEtapes, SinaAccueil } = await import("@/components/studio/sina-conversation");
  const { useCommandeDAffichage } = await import("@/components/studio/syna-command");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const html = (texte: string) => renderToStaticMarkup(h(RichText, { text: texte }));
  let n = 0;
  const projet = async () => { const user = await account(), pid = project(user), cid = threadFor(user, pid); return { user, pid, cid, base: aiPctBaseMicro(accountKeyFor(user.id, pid)) }; };
  /** Une réponse passée de SINA, déjà facturée. */
  const reponse = (user: { id: string }, pid: string, cid: string, micro: number, le: number, runId = id()) => {
    const job = id();
    run("INSERT INTO jobs (id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES (?,?,?,'syna.agent','x','{}','done',?,?,?)", job, user.id, pid, le, le, le);
    run("INSERT INTO ai_calls (id,user_id,project_id,job_id,provider,requested_model,unit,task,status,cost,created_at) VALUES (?,?,?,?,'anthropic','essai','tokens','agent_conversation','ok',?,?)", id(), user.id, pid, job, micro, le);
    run("INSERT INTO syna_jobs(conversation_id,job_id,run_id,kind,created_at) VALUES(?,?,?,'agent',?)", cid, job, runId, le);
  };
  afterEach(() => setSetting("sina.cerveau", null));

  it("ses réponses du mois passé ne lui prennent plus rien : le compteur repart avec son mois", async () => {
    const { user, pid, cid, base } = await projet();
    const debut = currentPeriod(accountKeyFor(user.id, pid)).start;
    reponse(user, pid, cid, Math.round(base * 0.9), debut - 86_400_000);
    expect(B.budgetState(user.id, pid, cid).repliesPct).toBe(0);
    reponse(user, pid, cid, Math.round(base * 0.02), debut + 1000);
    expect(Math.round(B.budgetState(user.id, pid, cid).repliesPct!)).toBe(2);
    // Trois dixièmes du mois tant qu'il n'a rien choisi ; ce qu'il fixe lui-même n'est jamais relevé dans son dos.
    expect(Math.round(B.budgetState(user.id, pid, cid).authorizedPct!)).toBe(B.PART_DES_REPONSES_PCT);
    B.authorizeBudgetPct(user.id, pid, cid, 5, true);
    expect(Math.round(B.budgetState(user.id, pid, cid).authorizedPct!)).toBe(5);
  });

  it("la part est prise : une phrase, deux boutons ; « Oui, continue » la laisse finir, et seulement ce mois-ci", async () => {
    const { user, pid, cid, base } = await projet();
    reponse(user, pid, cid, Math.round(base * 0.31), now());
    const f = fournisseur([[pense(), dit("Voilà ce que je ferais cette semaine.")]] as Script);
    const r = submitMessage(user, cid, { requestId: `ecran-${++n}`, text: "Et maintenant, on fait quoi ?" });
    expect(B.replyAllowanceMicro(user.id, pid, cid, r.id)).toBe(0);
    await fr(() => askBudget(getRun(r.id)!));
    const carte = getRun(r.id)!, p = JSON.parse(carte.pending_json!);
    expect(carte.status).toBe("waiting_confirmation");
    expect(p.preview).toContain("J'ai gardé le reste pour tes créations");
    expect(p.preview).not.toMatch(/€|budget autorisé|Augmente/);
    await fr(() => decidePending(user, cid, { pendingId: p.id, approve: true }));
    const apres = getRun(r.id)!;
    expect(apres.status).toBe("queued");
    expect(B.replyAllowanceMicro(user.id, pid, cid, r.id)).toBeGreaterThan(base * 0.09);
    await fr(() => runAgent(r.id, apres.job_id!, { natif: f.penser }));
    expect(threadView(user, cid).messages.at(-1)!.content.message).toBe("Voilà ce que je ferais cette semaine.");
    // La rallonge vaut pour ce mois-ci : au suivant, sa part habituelle.
    run("UPDATE syna_budgets SET plus_periode=plus_periode-1 WHERE conversation_id=?", cid);
    expect(Math.round(B.budgetState(user.id, pid, cid).authorizedPct!)).toBe(B.PART_DES_REPONSES_PCT);
  });

  it("« Non, garde-le pour mes créations » : elle le dit simplement, avec la date, et n'appelle personne", async () => {
    const { user, cid } = await projet();
    const r = submitMessage(user, cid, { requestId: `ecran-${++n}`, text: "Bonjour" });
    await fr(() => askBudget(getRun(r.id)!));
    await fr(() => decidePending(user, cid, { pendingId: JSON.parse(getRun(r.id)!.pending_json!).id, approve: false }));
    expect(getRun(r.id)!.status).toBe("done");
    const dernier = threadView(user, cid).messages.at(-1)!;
    expect(dernier.content.message).toMatch(/^D'accord, je garde le reste pour tes créations\. On reprend le \d/);
  });

  it("il la voit écrire : le texte arrive en cours de route, puis laisse la place à la réponse enregistrée", async () => {
    const { user, cid } = await projet(), texte = "Je regarde tes prix, puis je te dis lequel changer en premier. Le plus rentable est ton coffret.";
    const vus: string[] = [], r = submitMessage(user, cid, { requestId: `ecran-${++n}`, text: "Mes prix sont bons ?" });
    const f = fournisseur([[pense(), dit(texte)]] as Script);
    await fr(() => runAgent(r.id, r.job_id!, { natif: async (a) => {
      const enDirect = a.enDirect!;
      return f.penser({ ...a, enDirect: (t) => { enDirect(t); vus.push(pouls(user, cid).ecrit ?? ""); } });
    } }));
    expect(vus[0].length).toBeGreaterThan(5);
    expect(texte.startsWith(vus[0])).toBe(true);
    const apres = pouls(user, cid);
    expect(apres.run).toBeNull();
    expect(one("SELECT 1 FROM syna_direct WHERE run_id=?", r.id)).toBeUndefined();
    expect(apres.ligne).toBe(threadView(user, cid).ligne);
  });

  it("la ponctuation française ne se retrouve jamais seule au début d'une ligne ; une adresse web n'est pas touchée", async () => {
    const { insecables, espacesSimples } = await import("@/lib/typographie");
    expect(insecables("Ton prix : 24 € ; on garde « Léon » ?")).toBe("Ton prix\u00a0: 24\u00a0€\u00a0; on garde «\u00a0Léon\u00a0»\u00a0?");
    expect(espacesSimples(insecables("Ton prix : 24 € ; on garde « Léon » ?"))).toBe("Ton prix : 24 € ; on garde « Léon » ?");
    expect(html("Voir https://exemple.fr/a?b=1 ; merci")).toContain('href="https://exemple.fr/a?b=1"');
  });

  it("ses textes : listes à puces et numérotées, sous-points, titres, tableaux, gras et liens", () => {
    const b = blocsDuTexte("## Cette semaine\nDeux choses :\n1. **Ton prix** : 24 €\n   - sur le site\n   - dans la publicité\n2. Ta photo\n\n| Produit | Prix |\n|---|---|\n| Coffret | 24 € |\n\nVoir [ton onglet](/studio/abc/catalogue).");
    expect(b.map((x) => x.t)).toEqual(["titre", "p", "liste", "table", "p"]);
    const x = html("1. **Ton prix** : 24 €\n   - sur le site\n2. Ta photo\n\n| Produit | Prix |\n|---|---|\n| Coffret | 24 € |\n\nVoir [ton onglet](/studio/abc/catalogue) ou https://www.service-public.fr/pro.");
    expect(x).toMatch(/<ol[^>]*><li[^>]*><strong[^>]*>Ton prix<\/strong>\s:\s24\s€<ul/);
    expect(x).toContain("<th");
    expect(x).toContain('href="/studio/abc/catalogue"');
    expect(x).toMatch(/href="https:\/\/www\.service-public\.fr\/pro"[^>]*rel="noreferrer nofollow"/);
    expect(x).not.toMatch(/\*\*|\|---/);
  });

  it("aucun code d'un message n'est jamais interprété, et un lien douteux redevient du texte", () => {
    const x = html("<img src=x onerror=alert(1)> [clique](javascript:alert(1)) **<script>alert(2)</script>**");
    expect(x).not.toMatch(/<img|<script|javascript:/);
    expect(x).toContain("clique");
    // Une multiplication ou une note entre étoiles n'est pas de l'italique.
    expect(html("3 * 4 * 5")).not.toContain("<em>");
  });

  it("les étapes : une ligne pendant la création, rien quand le projet est déjà fait", () => {
    const steps = (s: string[]) => s.map((status, i) => ({ n: i + 1, fr: `Étape ${i + 1}`, en: `Step ${i + 1}`, status }));
    const rendu = (s: string[], current: number) => renderToStaticMarkup(h(SinaEtapes, { journey: { current, mode: "creation", keep: [], steps: steps(s) } }));
    expect(rendu(["done", "doing", "todo"], 2)).toContain("Étape 2 sur 3");
    expect(rendu(["skipped", "skipped", "skipped"], 3)).toBe("");
    expect(rendu(["done", "done", "done"], 3)).toBe("");
  });

  it("le premier écran parle au client, sans vocabulaire du Studio", () => {
    const x = renderToStaticMarkup(h(SinaAccueil, { projet: false, idees: [], compact: false, disabled: false, onSend: () => undefined }));
    expect(x).toContain("Raconte-moi ton projet, même en vrac.");
    expect(x).not.toMatch(/budget|outil|module|mission/i);
  });

  it("hors du Studio, aucune commande d'affichage n'est inventée : tout va à SINA", () => {
    let rendu: unknown = "?";
    const Essai = () => { rendu = useCommandeDAffichage()("Grand écran"); return null; };
    renderToStaticMarkup(h(Essai));
    expect(rendu).toBeNull();
  });
});
