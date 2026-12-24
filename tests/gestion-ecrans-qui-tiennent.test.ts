/**
 * GESTION, RENDEZ-VOUS, ACTIVITÉ, TABLEAU DE BORD : CE QUE LES ÉCRANS PROMETTENT (24 décembre 2026, chasse aux défauts). Un lien ouvre le bon endroit,
 * une correction faite dans sa fiche sert tout le projet, un refus dit la vraie raison, une saisie ne repart pas de l'ancienne fiche. Aucun appel à l'IA.
 */
import fs from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { account, project } from "./conversation209-fixtures";
import { encoreRetenues } from "@/components/studio/gestion/carnet";
import { TauxTva } from "@/components/studio/gestion/edition";
import { bancale } from "@/components/studio/horaires-editeur";
import { lecture, modifier } from "@/lib/gestion/store";
import { loadProject, saveServices } from "@/lib/projects";
import { morceaux } from "@/lib/suivi/ma-fiche-google";
import { CIBLE_MAX, fixerObjectif } from "@/lib/suivi/objectif";
import { ensureSiteTables } from "@/lib/sites/store";
import { id, now, run } from "@/lib/db";
import { companyOf, corrigerCompany } from "@/lib/syna-agent/activity";
import { setStep, updateJourney } from "@/lib/syna-agent/journey";
import { threadFor } from "@/lib/syna-agent/thread";
import { runWithLang } from "@/lib/i18n-server";
import { PATCH as fiche } from "@/app/api/projects/[id]/fiche/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const source = (f: string) => fs.readFileSync(`src/components/studio/${f}`, "utf8");
let pid = "";
beforeEach(async () => { state.user = await account(); pid = project(state.user, "services") as string; });

describe("sa fiche, sur le tableau de bord", () => {
  const dit = (value: string) => ({ value, status: "answered" as const, source: "client" as const, at: Date.now() });
  const corriger = (champ: string, value: string) => fr(async () => fiche(new Request("http://studio.test/x", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "reponse", champ, value }) }), { params: Promise.resolve({ id: pid }) } as any));
  beforeEach(() => updateJourney(threadFor(state.user, pid), (j) => { setStep(j, 0, "done"); j.start.business = dit("services"); j.start.offer = dit("Plomberie"); j.start.contact = dit("06 00 00 00 01, ancien@essai.test"); j.start.language = dit("anglais"); }));
  it("ses coordonnées corrigées arrivent dans son projet ; ce qu'il n'a pas touché ne redevient pas celui du premier jour", async () => {
    // Son téléphone a été changé depuis dans « Votre entreprise ».
    fr(() => corrigerCompany(pid, { phone: "06 00 00 00 02", email: "ancien@essai.test" }));
    expect((await corriger("contact", "06 00 00 00 01, neuf@essai.test")).status).toBe(200);
    expect(companyOf(pid)).toMatchObject({ phone: "06 00 00 00 02", email: "neuf@essai.test" });
    expect(loadProject(pid).services.email).toBe("neuf@essai.test");
  });
  it("la langue de son site se corrige dans les deux sens", async () => {
    run("UPDATE projects SET settings_json=json_set(settings_json,'$.language','en') WHERE id=?", pid);
    await corriger("language", "français");
    expect(loadProject(pid).settings.language).toBe("fr");
    await corriger("language", "anglais seulement");
    expect(loadProject(pid).settings.language).toBe("en");
  });
  it("« À garder », que cette fiche ne sait pas corriger, n'offre pas un bouton qui échoue toujours", async () => {
    expect((await corriger("keep", "mon logo")).status).toBe(400);
    expect(source("project-dashboard.tsx")).toContain('r && r.champ !== "keep"');
  });
});

describe("l'objectif du mois", () => {
  it("un nombre trop grand le dit, avec la limite", async () => {
    ensureSiteTables();
    run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,1,'t','h','f','c','ready',3,10,'m','o',?)", id(), pid, state.user.id, now());
    await expect(fr(() => fixerObjectif(loadProject(pid), { but: "demandes", cible: CIBLE_MAX.demandes + 1 }))).rejects.toThrow(/C'est trop pour un mois\. Écris un nombre jusqu'à 10\s000\./);
  });
});

describe("les liens qui l'envoient remplir quelque chose", () => {
  it("son téléphone écrit dans Gestion, là où « Ma fiche Google » l'envoie, n'y manque plus", () => {
    const manque = () => fr(() => morceaux(loadProject(pid))).filter((m) => ["telephone", "adresse"].includes(m.cle)).map((m) => [m.texte, m.manque?.onglet ?? null]);
    expect(manque()).toEqual([["", "gestion?vue=entreprise"], ["", "gestion?vue=entreprise"]]);
    const e = lecture(pid).entreprise;
    fr(() => modifier(pid, { op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Atelier", telephone: "06 00 00 00 01", adresse: "3 rue de Test, 69002 Lyon" } }));
    expect(manque()).toEqual([["06 00 00 00 01", null], ["3 rue de Test, 69002 Lyon", null]]);
  });
  it("« Dans tes informations légales, il manque… » ouvre la fenêtre qui a toutes ces cases", () => {
    expect(fs.readFileSync("src/lib/sites/relecture.ts", "utf8")).toContain('"boutique?entreprise=1", fiche)');
    expect(source("fenetre-entreprise.tsx")).toContain('if (!u.has("entreprise")) return; setOpen(true); lire(); return ["entreprise"];');
  });
  it("la rubrique de Gestion se garde dans l'adresse, et les liens ?vue=, ?document= et ?client= passent avant elle", () => {
    const s = source("tab-gestion.tsx");
    expect(s).toMatch(/useAdresse\(\(u, rubrique\) => \{[\s\S]{0,400}else if \(c\) choisir\("clients"\); else if \(RUBRIQUES\.includes\(rubrique\)\) choisir\(rubrique\);/);
    expect(s).toContain('history.replaceState(null, "", `#${choisi}`)');
  });
});

describe("une fiche ouverte à l'écran", () => {
  it("part toujours de la version du moment, et sa saisie survit à une relecture", () => {
    for (const f of ["gestion/entreprise.tsx", "gestion/contacts.tsx", "gestion/marges.tsx", "gestion/edition.tsx", "prestations-editor.tsx", "tab-activite.tsx"]) expect(source(f), f).toMatch(/= useSaisie(?:<[^(]+>)?\(/);
    // Redessiner tout l'écran à chaque version effaçait ce qui n'était pas encore enregistré.
    expect(source("tab-gestion.tsx")).not.toContain("entreprise.version");
    expect(source("gestion/documents.tsx")).not.toContain("f.version");
    expect(source("tab-activite.tsx")).not.toContain("setDirty");
  });
  it("ce qu'il écrit sans l'enregistrer l'attend quand il revient d'un autre onglet, et un document demandé par un lien passe devant celui qu'il écrit", () => {
    const noms = { "gestion/entreprise.tsx": '"gestion:entreprise")', "gestion/contacts.tsx": "`gestion:client:${g.entreprise.id}`)", "gestion/marges.tsx": "`gestion:marge:${g.entreprise.id}`)", "gestion/edition.tsx": '"gestion:document")', "tab-activite.tsx": 'id, "activite")' };
    for (const [f, nom] of Object.entries(noms)) expect(source(f), f).toContain(nom);
    // Enregistré ou fermé sans enregistrer : plus rien ne l'attend.
    expect(source("gestion/edition.tsx")).not.toMatch(/[^r] fin\((?:id)?\);/);
    const s = source("tab-gestion.tsx");
    expect(s).toContain("if (d) montrerDocument(d); });");
    expect(s).toContain("if (devis) montrerDocument(cle);");
  });
  it("un message prêt garde sa retouche quand sa liste se relit à l'identique", () => {
    expect(source("message-pret.tsx")).toContain("[message.id, message.texte, message.envoyeLe]");
  });
  it("« Le bon moment » : une personne revenue dans la liste n'y est plus retenue, elle en part si elle refuse ; un message que SINA récrit se montre", () => {
    const vue = { avis: [{ ficheId: "b" }, { ficheId: "c" }], relances: [{ ficheId: "a" }] } as never;
    expect(encoreRetenues({ "avis:a": "parti", "avis:b": "parti", "avis:c": "laisse", "relance:a": "parti" }, vue)).toEqual({ "avis:a": "parti", "avis:c": "laisse" });
    const pareil = { "avis:a": "parti" } as const;
    expect(encoreRetenues(pareil, vue)).toBe(pareil);
    expect(source("gestion/carnet.tsx")).toContain("if (o.message) messages.current.set(k, o.message);");
  });
  it("copier marche aussi quand le navigateur ferme son presse-papiers", () => {
    for (const f of ["gestion/details.tsx", "tab-rendez-vous.tsx", "message-pret.tsx", "site-publication.tsx"]) expect(source(f), f).not.toContain("navigator.clipboard");
  });
  it("une plage d'heures commencée se remarque : il manque une heure, ou elle est à l'envers", () => {
    expect([["09:00", ""], ["", "18:00"], ["18:00", "09:00"], ["09:00", "18:00"], ["", ""]].map(([de, a]) => bancale({ de, a }))).toEqual([true, true, true, false, false]);
    expect(source("prestations-editor.tsx")).toContain("if (souci) return toast(");
    expect(source("prestations-editor.tsx")).toContain("attente ? ecrireFermetures([...fermetures(f!.closures), attente])");
  });
  it("chaque écran dit ce qui lui manque, ce qui ne s'est pas chargé et ce qui n'est pas gardé", () => {
    const dit: Record<string, string[]> = {
      "gestion/documents.tsx": ["{selection && !f && <Avis>", 'getElementById("facture-electronique")'],
      "gestion/entreprise.tsx": ['id="facture-electronique"'],
      "gestion/contacts.tsx": ["{choisi && !f && <Avis>", "{f && !client.email && !client.telephone && (", "<Histoire key={f.id}"],
      "gestion/carnet.tsx": ['if (!vue) return carnet.error ? <p role="alert"', "{!avis.length && vraisClients && !vue.lienAvis && <LienDAvis"],
      "gestion/declarations.tsx": ['return error && !data ? <p role="alert"'],
      // Un article repris avec son prix n'est plus « offert ».
      "gestion/edition.tsx": ["(nette ? 0 : l.tva))), offert: undefined } : {})"],
      "prestations-en-plus.tsx": ['if (error && !data) return <p role="alert"', "Il reste à remplir : "],
      "prestations-editor.tsx": ['if (!f) return error ? <div className="grid gap-3"><p role="alert"'],
      "horaires-editeur.tsx": ["Touchez « Ajouter ces heures » pour les garder."],
      "tab-rendez-vous.tsx": ["if (!data) return error ? <Empty", 'montrer(body.action === "move" || body.action === "create" ? body.date : "");', "Aucune confirmation ne part par e-mail quand vous l'ajoutez vous-même"],
      "tab-activite.tsx": ["const manque = sansNom();", "Cochez au moins une façon de vous contacter pour enregistrer.", "hint={aideAdresse}"],
      "site-publication.tsx": ['window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: url }));'],
      "message-pret.tsx": ['setEssai("copie");'],
      "project-dashboard.tsx": ["Une ligne vide ne s'enregistre pas."],
      "objectif-du-mois.tsx": ['{fini ? <button type="button" className={lien} onClick={fini}'],
    };
    for (const [f, extraits] of Object.entries(dit)) for (const x of extraits) expect(source(f), `${f} : ${x}`).toContain(x);
  });
  it("un taux de TVA hors de la liste se lit tel quel, jamais « 20 % »", () => {
    const h = renderToString(createElement(TauxTva, { v: 850, set: () => {} }));
    expect(h).toContain('value="8,5"');
    expect(h).not.toContain("<select");
    expect(renderToString(createElement(TauxTva, { v: 2000, set: () => {} }))).toContain('<option value="2000" selected="">');
  });
});
