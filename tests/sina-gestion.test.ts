/**
 * SINA ET LA GESTION (22 décembre 2026) : lire ses comptes, préparer un devis d'après quelques mots ou une demande reçue, relancer
 * un impayé, noter un règlement, garder un calcul de prix. Elle prépare, il émet. Aucune IA, rien n'est envoyé.
 */
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — la gestion", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { getTool, isSensitive } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { threadView } = await import("@/lib/syna-agent/loop");
  const { addMessage } = await import("@/lib/syna-agent/store");
  const { ceQuiBouge } = await import("@/lib/syna-agent/cerveau/moment");
  const { lecture, modifier, obtenir } = await import("@/lib/gestion/store");
  const { action, decalage, jour, suivi } = await import("@/lib/gestion/modele");
  const { documentsDuFil } = await import("@/lib/gestion/brouillon");
  const { messageEnvoye, messagePasEnvoye } = await import("@/lib/suivi/messages");
  const { ensureSiteTables } = await import("@/lib/sites/store");
  const { loadProject, saveServices } = await import("@/lib/projects");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  async function setup(o: { tva?: boolean | null } = {}) {
    const user = await account(), pid = project(user, "services") as string, cid = threadFor(user, pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: () => null };
    const outil = (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    const agir = (a: object) => modifier(pid, action.parse(a));
    const entreprise = (x: object = {}) => agir({ op: "entreprise", id: pid, version: lecture(pid).entreprise.version, valeur: { ...lecture(pid).entreprise.valeur, nom: "Atelier fictif", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test, 64000 Pau", email: "pro@example.invalid", tva: "FR00123456789", conditions: "Virement à 30 jours", factureTva: true, ...x } });
    if (o.tva !== undefined) entreprise({ factureTva: o.tva, ...(o.tva ? {} : { tva: "" }) });
    return { user, pid, cid, ctx, outil, agir, entreprise, version: (k: string) => lecture(pid).documents.find((x) => x.id === k)!.version };
  }
  const PAUL = { nom: "Paul Durand", email: "paul.durand@example.invalid", adresse: "4 rue du Test, 69160 Tassin" };

  it("« fais un devis à Paul, 1 450 € » : un brouillon, son client dans le carnet, et tout ce qui manque dit d'un coup", async () => {
    const s = await setup();
    const r = await s.outil("gestion.preparer", { client: PAUL, lignes: [{ libelle: "Remplacement du tableau électrique", prix: 1450 }] });
    expect(r.ok, r.summary).toBe(true);
    expect(isSensitive(getTool("gestion.preparer")!, {}, s.ctx)).toBe(false);
    const d = lecture(s.pid).documents[0];
    expect(d.valeur).toMatchObject({ type: "devis", numero: "", objet: "Remplacement du tableau électrique", client: PAUL });
    expect(suivi(d.valeur, jour())).toMatchObject({ statut: "brouillon", total: 145000 });
    // Il n'a pas encore dit s'il facture la TVA : elle le sait, et ce qui manque lui est rendu en entier, pas au premier manque.
    const data = r.data as { manquePourEmettre: string[]; documentPret: { id: string } };
    expect(data.manquePourEmettre.length).toBeGreaterThanOrEqual(2);
    expect(data.manquePourEmettre.join(" ")).toMatch(/Complétez l’entreprise.*Facturez-vous la TVA/);
    expect(r.hint).toMatch(/pas encore dit s'il facture la TVA/);
    // Corrigé : le même brouillon, la même personne, jamais un doublon.
    const suite = await s.outil("gestion.preparer", { id: data.documentPret.id, client: { nom: "Paul Durand", telephone: "06 12 34 56 78" }, lignes: [{ libelle: "Remplacement du tableau", prix: 1450 }, { libelle: "Mise à la terre", quantite: 2, unite: "h", prix: 55, remise: 10 }], jours: 60, acompte: 30 });
    expect(suite.ok, suite.summary).toBe(true);
    expect(lecture(s.pid).documents).toHaveLength(1);
    expect(lecture(s.pid).clients).toHaveLength(1);
    expect(lecture(s.pid).clients[0].valeur).toMatchObject({ email: PAUL.email, telephone: "0612345678", adresse: PAUL.adresse });
    expect(obtenir(s.pid, data.documentPret.id)).toMatchObject({ echeance: decalage(jour(), 60), acompte: 3000 });
    // Sans nom ni moyen de le joindre, elle le demande au lieu d'inventer.
    await expect(s.outil("gestion.preparer", { lignes: [{ libelle: "Dépannage", prix: 80 }], client: { nom: "Inconnue" } })).rejects.toThrow(/e-mail ou un téléphone/);
    await expect(s.outil("gestion.preparer", { client: PAUL })).rejects.toThrow(/au moins une ligne/);
  });

  it("sans TVA, le prix dit est le prix payé ; un prix hors taxes se dit ; ses prestations servent de départ", async () => {
    const s = await setup({ tva: false });
    saveServices(s.pid, { ...loadProject(s.pid).services, services: [{ name: "Forfait dépannage", price: "90 €", duration: "", description: "" } as never] });
    const cle = loadProject(s.pid).services.services[0].key!;
    const a = await s.outil("gestion.preparer", { client: PAUL, lignes: [{ article: cle }, { libelle: "Pièce", prix: 12.5 }] });
    expect((a.data as { total: number }).total).toBe(102.5);
    s.entreprise({ factureTva: true });
    const b = await s.outil("gestion.preparer", { client: PAUL, type: "facture", lignes: [{ libelle: "Heure de travail", prix: 50, horsTaxe: true, quantite: 2 }, { libelle: "Fourniture", prix: 110, tva: 10 }] });
    expect(b.data).toMatchObject({ total: 230, lignes: [{ montantHorsTaxe: 100, quantite: "2 heures" }, { montantHorsTaxe: 100, quantite: "1 forfait" }] });
  });

  it("une demande du site devient un devis d'un geste ; relancée, elle rouvre le même", async () => {
    const s = await setup({ tva: true }), x = id();
    ensureSiteTables();
    run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", x, s.pid, "p", "essai.test", "/contact", JSON.stringify({ name: "Paul Durand", email: PAUL.email, ville: "Tassin", body: "Bonjour, je voudrais refaire mon tableau électrique." }), PAUL.email, "x", now(), "queued", "devis");
    const a = await s.outil("gestion.preparer", { demande: x, lignes: [{ libelle: "Tableau électrique", prix: 1450 }] }), b = await s.outil("gestion.preparer", { demande: x, notes: "Travaux en janvier." });
    const doc = (r: typeof a) => (r.data as { documentPret: { id: string } }).documentPret.id;
    expect(doc(a)).toBe(doc(b));
    expect(obtenir(s.pid, doc(a))).toMatchObject({ demande: x, notes: "Travaux en janvier.", client: { nom: "Paul Durand", email: PAUL.email } });
  });

  it("elle voit ce qui est dû et ce qui dort ; la relance envoyée se note, un document émis ne change plus", async () => {
    const s = await setup({ tva: true });
    const f = ((await s.outil("gestion.preparer", { type: "facture", client: PAUL, lignes: [{ libelle: "Intervention", prix: 240 }], execution: jour(), travail: { metier: "autre" } })).data as { documentPret: { id: string } }).documentPret.id;
    s.agir({ op: "emettre", id: f, version: s.version(f) });
    const q = ((await s.outil("gestion.preparer", { client: PAUL, objet: "Rénovation", lignes: [{ libelle: "Rénovation", prix: 900 }], travail: { metier: "autre" } })).data as { documentPret: { id: string } }).documentPret.id;
    s.agir({ op: "emettre", id: q, version: s.version(q) });
    await expect(s.outil("gestion.preparer", { id: f, notes: "changé" })).rejects.toThrow(/déjà émis/);
    // Le temps passe : la facture est en retard, le devis attend depuis dix jours.
    run("UPDATE gestion_fiches SET valeur=json_set(valeur,'$.date',?,'$.echeance',?) WHERE id=?", decalage(jour(), -40), decalage(jour(), -10), f);
    run("UPDATE gestion_fiches SET valeur=json_set(valeur,'$.date',?) WHERE id=?", decalage(jour(), -10), q);
    const r = await s.outil("gestion.lire");
    expect(r.data).toMatchObject({ aEncaisser: 240, dontEnRetard: 240, enRetard: [{ client: "Paul Durand", resteDu: 240, joursDeRetard: 10 }], devisSansReponse: [{ objet: "Rénovation", emisDepuisJours: 10 }] });
    expect(ceQuiBouge(s.cid, s.pid, null).join("\n")).toMatch(/Une facture est en retard de paiement, 240,00\s€ à récupérer.*\n.*Un devis attend une réponse depuis une semaine ou plus/);
    // La relance part de sa boîte à lui ; l'adresse vient de la facture, et Gestion retient qu'elle est partie.
    const m = await s.outil("message.preparer", { pour: "facture", id: f, objet: "Votre facture", texte: "Bonjour Paul,\n\nSauf erreur, la facture de 240 € reste à régler. Peut-être un simple oubli ?\n\nBonne journée,\nAtelier fictif" });
    const message = (m.data as { messagePret: { id: string; email: string; nom: string } }).messagePret;
    expect(message).toMatchObject({ nom: "Paul Durand", email: PAUL.email });
    await fr(() => messageEnvoye(s.pid, message.id, { canal: "email" }));
    expect((await s.outil("gestion.lire", { id: f })).data).toMatchObject({ relances: 1 });
    await fr(() => messagePasEnvoye(s.pid, message.id));
    expect(obtenir(s.pid, f).relances).toEqual([]);
  });

  it("« Paul m'a payé hier par virement » : la phrase exacte à confirmer, puis c'est noté au registre", async () => {
    const s = await setup({ tva: true });
    const f = ((await s.outil("gestion.preparer", { type: "facture", client: PAUL, lignes: [{ libelle: "Intervention", prix: 240 }], execution: jour(), travail: { metier: "autre" } })).data as { documentPret: { id: string } }).documentPret.id;
    s.agir({ op: "emettre", id: f, version: s.version(f) });
    const t = getTool("gestion.noter")!, args = t.args.parse({ document: f, quoi: "paiement", montant: 100, mode: "virement" });
    expect(isSensitive(t, args, s.ctx)).toBe(true);
    const numero = obtenir(s.pid, f).numero;
    expect(await fr(() => t.preview!(s.ctx, args))).toMatch(new RegExp(`^Noter 100,00\\s€ reçus par virement le ${jour().split("-").reverse().join("/")} sur la facture ${numero} \\(Paul Durand\\)$`));
    expect((await s.outil("gestion.noter", { document: numero, quoi: "paiement", montant: 100, mode: "virement" })).data).toMatchObject({ resteDu: 140, etat: "facture payée en partie" });
    // Sans montant : tout ce qui reste.
    expect((await s.outil("gestion.noter", { document: f, quoi: "paiement", mode: "especes" })).data).toMatchObject({ etat: "facture payée" });
    expect((await s.outil("gestion.lire")).data).toMatchObject({ ceMois: { encaisse: 240, facture: 240 }, aEncaisser: 0 });
    await expect(s.outil("gestion.noter", { document: f, quoi: "paiement", montant: 1 })).rejects.toThrow();
  });

  it("un calcul de prix se garde une fois, avec son temps, et sert de départ au suivant", async () => {
    const s = await setup({ tva: false }), donne = { nom: "Taille de haie", prix: 120, minutes: 90, heure: 30, achat: 8, cotisations: 21.2 };
    const a = await s.outil("prix.garder", donne), b = await s.outil("prix.garder", donne);
    expect(a.ok, a.summary).toBe(true);
    expect((b.data as { parVente: { reste: number } }).parVente.reste).toBe((a.data as { parVente: { reste: number } }).parVente.reste);
    expect(lecture(s.pid).simulations).toHaveLength(1);
    expect(lecture(s.pid).simulations[0].valeur).toMatchObject({ nom: "Taille de haie", minutes: 90, heure: 3000, autres: 0 });
    // « Et si je la vends 140 ? » : les coûts ne sont pas redemandés.
    const c = await s.outil("prix.calculer", { nom: "Taille de haie", prix: 140 });
    expect(c.data).toMatchObject({ partiel: false, parVente: { couts: expect.arrayContaining([{ quoi: "son temps", montant: 45 }, { quoi: "achat ou matières", montant: 8 }]) } });
    expect((await s.outil("prix.garder", { nom: "Sans prix" })).ok).toBe(false);
  });

  it("la carte du fil dit l'état du moment, et disparaît avec le brouillon", async () => {
    const s = await setup({ tva: true });
    const r = await s.outil("gestion.preparer", { client: PAUL, lignes: [{ libelle: "Intervention", prix: 240 }], travail: { metier: "autre" } }), d = (r.data as { documentPret: { id: string } }).documentPret.id;
    addMessage(s.cid, "tool", { tool: "gestion.preparer", ok: true, summary: r.summary, data: { documentPret: { id: d } } }, null as never);
    const vue = await fr(() => threadView(s.user, s.cid));
    expect(vue.prets?.documents?.[d]).toMatchObject({ statut: "brouillon", client: "Paul Durand", total: 24000, manque: [] });
    s.agir({ op: "emettre", id: d, version: s.version(d) });
    expect(documentsDuFil(s.pid, [{ content: { data: { documentPret: { id: d } } } }])[d]).toMatchObject({ statut: "ouvert", numero: expect.stringMatching(/^D-/) });
    run("DELETE FROM gestion_fiches WHERE id=?", d);
    expect(documentsDuFil(s.pid, [{ content: { data: { documentPret: { id: d } } } }])).toEqual({});
    expect(one("SELECT 1 FROM ai_calls WHERE project_id=?", s.pid)).toBeUndefined();
  });
});
