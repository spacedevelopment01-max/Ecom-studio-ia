/**
 * CE QUE SINA SAIT DE CHAQUE MÉTIER (22 décembre 2026) : la bonne fiche, choisie par les mots de l'activité ; le calendrier du
 * métier, seulement ce qui approche ; ce qui attend une réponse passe avant le reste. Aucune IA.
 */
import { describe, expect, it } from "vitest";
import type { Journey } from "@/lib/syna-agent/journey";

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA — le métier de son client", async () => {
  const M = await import("@/lib/syna-agent/metiers");
  const { leMoment, ceQuiBouge } = await import("@/lib/syna-agent/cerveau/moment");
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject, saveServices } = await import("@/lib/projects");
  const { ensureSiteTables } = await import("@/lib/sites/store");
  const { garderMessage } = await import("@/lib/suivi/messages");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { journeyOf } = await import("@/lib/syna-agent/journey");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());

  it("le cahier se lit : une fiche commune, une par métier, courte, avec un calendrier juste", () => {
    const c = M.cahierDesMetiers();
    expect(c.map((f) => f.nom)).toEqual(["Tous", "Ce que la loi demande à ceux qui vendent", "Boutique en ligne", "Artisanat d'art, création", "Alimentaire", "Mode", "Coiffure et beauté", "Restaurant, café", "Bâtiment, dépannage", "Agence immobilière", "Coach, thérapeute", "Réparation", "Photographe"]);
    for (const f of c) {
      expect(f.texte.length, f.nom).toBeLessThan(1_700);
      expect(f.texte.length, f.nom).toBeGreaterThan(500);
      expect(f.calendrier.length, f.nom).toBeGreaterThan(2);
      // Pas de page, de note de lecture ni de marque d'incertitude : ce qui n'est pas sûr reste dans la recherche.
      expect(f.texte, f.nom).not.toMatch(/https?:|\[\d+\]|\(résumé\)|\(métier\)/);
      if (f.quand !== "toujours") for (const partie of ["Ce qu'il te demandera", "Ce qui coûte cher", "Ses mots", "À lui demander", "Le chiffre à suivre"]) expect(f.texte, f.nom).toContain(partie);
    }
    expect(() => M.lireLesMetiers("## Métier : Essai (quand : peut-être)\ntexte")).toThrow(/sans « quand »/);
    expect(() => M.lireLesMetiers("## Métier : Essai (quand : toujours)\ntexte\n### Calendrier\n- 13 | rien")).toThrow(/date illisible/);
  });

  it("chaque offre tombe dans la bonne fiche, ou dans la commune quand aucune ne convient", () => {
    const de = (business: string, activite: string) => M.fichesPour({ business, activite }).map((f) => f.nom).filter((n) => !["Tous", "Ce que la loi demande à ceux qui vendent", "Boutique en ligne"].includes(n));
    for (const [business, offre, attendu] of [
      ["services", "Je suis coiffeuse à domicile, coupes et balayages", ["Coiffure et beauté"]],
      ["services", "Plombier chauffagiste, dépannage de fuites", ["Bâtiment, dépannage"]],
      ["services", "Agence immobilière en bord de mer", ["Agence immobilière"]],
      ["services", "Sophrologue, séances individuelles", ["Coach, thérapeute"]],
      ["services", "Photographe de mariage", ["Photographe"]],
      ["services", "Un garage qui répare toutes les marques", ["Réparation"]],
      ["services", "Pizzeria au feu de bois, plats à emporter", ["Restaurant, café"]],
      ["products", "Des bijoux en argent faits main dans mon atelier", ["Artisanat d'art, création"]],
      ["products", "Confitures et miels de montagne", ["Alimentaire"]],
      ["products", "Prêt-à-porter pour femmes, robes et manteaux", ["Mode"]],
      ["products", "Des vélos pliants et leurs accessoires", []],
      ["products", "Des accessoires de téléphone", []],
      ["services", "Garde d'enfants à domicile", []],
    ] as const) expect(de(business, offre), offre).toEqual(attendu);
    // Deux métiers au plus, et la fiche des boutiques pour tous ceux qui vendent des produits.
    expect(M.fichesPour({ business: "products", activite: "Un traiteur qui vend ses conserves, ses sauces et ses vêtements en atelier" }).length).toBeLessThanOrEqual(5);
    expect(M.fichesPour({ business: "products", activite: "Des vélos pliants" }).map((f) => f.nom)).toEqual(["Tous", "Ce que la loi demande à ceux qui vendent", "Boutique en ligne"]);
  });

  it("elle reçoit la fiche et, du calendrier, ce qui se prépare ce mois-ci et le suivant", async () => {
    const user = await account(), pid = project(user, "services") as string, cid = threadFor(user, pid);
    const p0 = loadProject(pid);
    saveServices(pid, { ...p0.services, services: [{ key: "coupe", name: "Coupe et balayage au salon de coiffure", description: "", price: "", duration: "" }] } as never);
    const p = loadProject(pid), j = journeyOf(cid) as Journey;
    const texte = M.leMetier(p, j);
    expect(texte).toMatch(/^Des repères, à vérifier avec lui/);
    expect(texte).toContain("## Coiffure et beauté");
    expect(texte).not.toContain("## Restaurant");
    const moment = await fr(() => leMoment({ cid, pid, j, depuis: null, at: Date.parse("2026-11-20T09:00:00Z") }));
    expect(moment).toContain("Dans son métier, en novembre : ouvrir les rendez-vous des jours d'avant Noël");
    expect(moment).toContain("en décembre : la cotisation foncière");
    expect(moment).not.toContain("creux à la mi-août");
  });

  it("une demande sans réponse passe avant tout, avec ce qu'elle dit ; un message prêt qui dort se rappelle", async () => {
    const user = await account(), pid = project(user, "services") as string, cid = threadFor(user, pid);
    ensureSiteTables();
    const demande = (body: string, nom: string, le: number) => run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id(), pid, "p", "essai.test", "/contact", JSON.stringify({ name: nom, email: "x@exemple.fr", body }), "x@exemple.fr", "x", le, "queued", "contact");
    demande("Quels sont vos horaires ?", "Luc", now() - 3 * 86_400_000);
    demande("C'est urgent, une fuite dans la cuisine", "Mina", now() - 1_000);
    const m = garderMessage(pid, { pour: "autre", cibleId: null, objet: "Votre devis", texte: "Bonjour, avez-vous pu regarder le devis ?", nom: "Mme Petit", email: null, telephone: null });
    run("UPDATE messages_prets SET cree_le=? WHERE id=?", now() - 3 * 86_400_000, m.id);
    const lignes = await fr(() => ceQuiBouge(cid, pid, now() - 86_400_000));
    expect(lignes[0]).toBe("2 demandes reçues par son site attendent une réponse, dont 1 depuis son message d'avant. Une urgence : Mina, « C'est urgent, une fuite dans la cuisine ». Tout se lit avec demandes.lire.");
    expect(lignes[1]).toContain("1 message que tu lui as préparé n'est pas encore noté comme envoyé (Mme Petit)");
  });
});
