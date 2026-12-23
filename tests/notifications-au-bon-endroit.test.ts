/**
 * UNE NOTIFICATION DIT DE QUOI ELLE PARLE ET Y MÈNE (23 décembre 2026) : une demande ouvre les demandes, une création arrêtée
 * dit pourquoi en mots simples. Et un acheteur qui renonce à sa commande n'est plus seulement annoncé : le remboursement dû
 * sous quatorze jours reste dans Gestion, dans « le plus utile maintenant » et dans ce que SINA sait, jusqu'à ce qu'il soit réglé.
 */
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";
process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

describe("les notifications", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { all, id, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { completeJob, enqueue, failJob, getJob } = await import("@/lib/jobs");
  const { CostCapReached } = await import("@/lib/ai/trace");
  const { loadProject, notify } = await import("@/lib/projects");
  const { nomDeLOnglet } = await import("@/lib/studio-nav");
  const { raisonDeLArret } = await import("@/lib/suivi-taches");
  const { enregistrerLaDemande } = await import("@/lib/sites/requests");
  const { ensureSiteTables } = await import("@/lib/sites/store");
  const { confirmerRetractation } = await import("@/lib/sites/retractation");
  const { resilier } = await import("@/lib/sites/resiliation");
  const { DELAI_DE_REMBOURSEMENT, declarationsARegler, declarationsRecues, noterReglee } = await import("@/lib/sites/declarations");
  const { chosesAFaire } = await import("@/lib/syna-agent/choses-a-faire");
  const { ceQuiBouge } = await import("@/lib/syna-agent/cerveau/moment");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const cloche = (pid: string) => all<{ title: string; body: string; level: string; lien: string | null }>("SELECT title, body, level, lien FROM notifications WHERE project_id=? ORDER BY created_at DESC, rowid DESC", pid);
  const tache = (u: { id: string }, pid: string, type: string, label: string) => {
    run("UPDATE jobs SET status='cancelled' WHERE status='queued'");
    const j = enqueue({ userId: u.id, projectId: pid, type, label, payload: {}, idempotencyKey: id(), maxAttempts: 1 });
    run("UPDATE jobs SET status='running', attempts=1 WHERE id=?", j.id);
    return getJob(j.id)!;
  };

  it("l'onglet porte le nom que le client lit dans son menu, selon son métier", () => {
    expect([nomDeLOnglet("boutique", "services", "fr"), nomDeLOnglet("boutique", "products", "fr"), nomDeLOnglet("boutique", null, "fr")]).toEqual(["Site", "Boutique", "Boutique"]);
    expect([nomDeLOnglet("produit", "services", "fr"), nomDeLOnglet("produit", "products", "en"), nomDeLOnglet("boutique", "services", "en")]).toEqual(["Activité", "Product", "Website"]);
  });

  it("une demande reçue mène aux demandes ; sans endroit précis, au tableau de bord", async () => {
    const u = await account(), pid = project(u, "services") as string;
    ensureSiteTables();
    await fr(() => enregistrerLaDemande(pid, { publicationId: "", hostname: "", page: "/contact", fields: { name: "Une visiteuse", message: "Un devis ?" }, email: "", ipHash: "x" }));
    expect(cloche(pid)[0]).toMatchObject({ title: "Une demande vient d'arriver", lien: "gestion?vue=demandes" });
    fr(() => notify(u.id, pid, "Un mot", "Sans endroit."));
    expect(cloche(pid)[0].lien).toBeNull();
  });

  it("une création arrêtée dit pourquoi en mots simples ; le texte de la machine reste au Studio", async () => {
    const u = await account(), pid = project(u) as string;
    fr(() => failJob(tache(u, pid, "video.v2.scenario", "Scénario vidéo à vérifier"), new CostCapReached(10, 20, 15), { permanent: true }));
    const [plafond] = cloche(pid);
    expect(plafond).toMatchObject({ title: "Pas tout à fait fini : Scénario vidéo à vérifier", level: "error", lien: "videos" });
    expect(plafond.body).toBe("Cette création demandait plus que la dépense prévue : elle s'est arrêtée avant de la dépasser. Tout ce qui était fini est gardé, et rien de plus n'est compté.");
    // Le suivi des tâches dit la même chose que la cloche.
    const arretee = one<{ status: string; error: string; message: string }>("SELECT status, error, message FROM jobs WHERE project_id=? AND type='video.v2.scenario'", pid)!;
    expect(arretee.error).toMatch(/^plafond de dépense atteint/);
    expect(raisonDeLArret(arretee, "fr")).toBe(plafond.body);
    const j = tache(u, pid, "social.v2.produce", "Visuels des publications");
    fr(() => failJob(j, new TypeError("Cannot read properties of undefined (reading 'map')"), { permanent: true }));
    const [panne] = cloche(pid);
    expect(panne.lien).toBe("publications");
    expect(`${panne.title} ${panne.body} ${getJob(j.id)!.message}`).not.toMatch(/undefined|properties|TypeError/);
    // Le Studio, lui, garde de quoi réparer.
    expect(getJob(j.id)!.error).toContain("Cannot read properties");
    expect(one<{ message: string }>("SELECT message FROM error_log ORDER BY created_at DESC LIMIT 1")?.message ?? "").toContain("Cannot read properties");
    // Une raison déjà écrite pour lui reste telle quelle.
    fr(() => failJob(tache(u, pid, "blog.write", "Article"), new Error("Ajoutez d'abord un produit."), { permanent: true }));
    expect(cloche(pid)[0]).toMatchObject({ title: "Échec : Article", body: "Ajoutez d'abord un produit.", lien: "blog" });
  });

  it("ce que SINA vient de finir porte son nom, pas « Reprise d'une création »", async () => {
    const u = await account(), pid = project(u) as string;
    fr(() => completeJob(tache(u, pid, "syna.logos", "Tes esquisses de logo (SINA)").id, { notice: "12 esquisses prêtes, numérotées." }));
    expect(cloche(pid)[0]).toMatchObject({ title: "Tes esquisses de logo", body: "12 esquisses prêtes, numérotées.", lien: "marque" });
    fr(() => completeJob(tache(u, pid, "social.v2.produce", "Visuels").id, { notice: "Une image refaite, comptée 1 %." }));
    expect(cloche(pid)[0].title).toBe("Reprise d'une création par l'IA");
  });

  it("une commande annulée reste à rembourser, avec sa date limite, jusqu'à ce qu'elle soit notée réglée", async () => {
    const u = await account(), pid = project(u) as string, autre = project(await account()) as string, cid = threadFor(u, pid);
    await fr(() => confirmerRetractation(pid, { nom: "Une acheteuse", commande: "1042", email: "a@exemple.invalid" }));
    await fr(() => resilier(pid, { nom: "Un abonné", contrat: "Box du mois", email: "b@exemple.invalid" }));
    const l = declarationsRecues(pid), renonce = l.find((d) => d.sorte === "retractation")!, resilie = l.find((d) => d.sorte === "resiliation")!;
    expect(l).toHaveLength(2);
    expect(renonce.avant! - renonce.recueLe).toBe(DELAI_DE_REMBOURSEMENT);
    expect([renonce.ecritEnvoye, resilie.ecritEnvoye, resilie.avant]).toEqual([false, false, null]);
    // L'écrit daté que l'acheteur doit recevoir est prêt à partir d'un geste.
    expect(renonce.ecrit.texte).toContain("- Commande : 1042");
    expect(resilie.ecrit.texte).toContain("- Abonnement ou commande : Box du mois");
    expect(cloche(pid).map((n) => n.lien)).toEqual(["gestion?vue=demandes", "gestion?vue=demandes"]);

    const jour = new Date(renonce.avant!).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
    const [premiere] = fr(() => chosesAFaire(loadProject(pid)));
    expect(premiere).toMatchObject({ cle: "declarations", onglet: "gestion?vue=demandes", texte: `2 acheteurs renoncent à une commande ou arrêtent un abonnement ; le premier remboursement est dû au plus tard le ${jour}.` });
    const su = ceQuiBouge(cid, pid, null).join("\n");
    expect(su).toContain(`Une acheteuse, commande « 1042 », à rembourser au plus tard le ${jour}`);
    expect(su).toContain("l'accusé de réception n'est pas parti");

    const ctx: ToolContext = { user: u, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: () => null };
    const outil = (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    const lu = await outil("demandes.lire");
    expect((lu.data as { commandesAnnuleesEtResiliations: { id: string }[] }).commandesAnnuleesEtResiliations.map((x) => x.id).sort()).toEqual([renonce.id, resilie.id].sort());
    // « C'est remboursé », dit à SINA ; un autre projet n'y touche jamais.
    expect(noterReglee(autre, renonce.id, true)).toBe(false);
    expect((await outil("demandes.ranger", { id: renonce.id })).summary).toBe("Une acheteuse : commande annulée, remboursement noté.");
    expect(declarationsARegler(pid).map((d) => d.id)).toEqual([resilie.id]);
    expect(fr(() => chosesAFaire(loadProject(pid)))[0].texte).toBe("Un abonné met fin à « Box du mois » : écris-lui la date de fin.");
    await outil("demandes.ranger", { id: resilie.id });
    expect(declarationsARegler(pid)).toEqual([]);
    expect(fr(() => chosesAFaire(loadProject(pid))).some((x) => x.cle === "declarations")).toBe(false);
    // Un geste de trop se reprend.
    await outil("demandes.ranger", { id: renonce.id, aTraiter: true });
    expect(declarationsARegler(pid).map((d) => d.id)).toEqual([renonce.id]);
  });

  it("« j'ai répondu à cette personne » : SINA range la demande, sans rien effacer", async () => {
    const u = await account(), pid = project(u, "services") as string, cid = threadFor(u, pid);
    ensureSiteTables();
    const r = await fr(() => enregistrerLaDemande(pid, { publicationId: "", hostname: "", page: "/contact", fields: { name: "Un visiteur", message: "Êtes-vous ouvert samedi ?" }, email: "v@exemple.invalid", ipHash: "y" }));
    const ctx: ToolContext = { user: u, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: () => null };
    const outil = (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    expect((await outil("demandes.ranger", { id: r.id })).ok).toBe(true);
    expect(one<{ h: number | null }>("SELECT handled_at h FROM site_requests WHERE id=?", r.id)!.h).toBeLessThanOrEqual(now());
    expect((await outil("demandes.lire")).summary).toBe("Aucune demande en attente.");
    expect((await outil("demandes.ranger", { id: "inconnue" })).ok).toBe(false);
  });
});
