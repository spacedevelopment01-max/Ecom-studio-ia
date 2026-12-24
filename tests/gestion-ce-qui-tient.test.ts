/**
 * GESTION : CE QU'IL RÈGLE TIENT, SE RETROUVE ET SERT (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »).
 * Sa fiche d'entreprise, ses devis, ses contacts, ses marges. Aucun appel à l'IA.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { account, project } from "./conversation209-fixtures";
import { agendaOf } from "@/lib/agenda";
import { competencesAvec, realise } from "@/components/studio/prestations-editor";
import { readPrestations, savePrestations } from "@/lib/contenus/prestations";
import { id, run } from "@/lib/db";
import { ouvrirAgenda, proCancel, proCreate, rdvOverview, setRdvLive } from "@/lib/rendez-vous";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, type Action, type Entreprise } from "@/lib/gestion/modele";
import { minutesEcrites, nombreEcrit, prixEcrit, valeurEcrite } from "@/lib/nombre-ecrit";
import { envoyerLesRappels } from "@/lib/rappels-rdv";
import { carnet, effacer, leverLeRefus, noterAccord, refuse } from "@/lib/suivi/carnet";
import { lecture, modifier } from "@/lib/gestion/store";
import { loadProject, saveServices, saveThemeVersion } from "@/lib/projects";
import { setSetting } from "@/lib/settings";
import { serviceSpec } from "./fixtures";
import { ouvrirSaisie, relireSaisie, reprendreSaisie, saisieGardee, suivre } from "@/lib/saisie-suivie";
import { poserBrouillon } from "@/components/studio/garde";
import { documentLaisse, preparer } from "@/components/studio/gestion/edition";
import { ficheLegale } from "@/lib/sites/fiche-legale";
import { mentionsLegales } from "@/lib/sites/textes-legaux";
import { companyOf, corrigerCompany } from "@/lib/syna-agent/activity";
import { runWithLang } from "@/lib/i18n-server";
import { salonOf } from "@/lib/salon/booking";
import { PATCH } from "@/app/api/projects/[id]/route";
import { POST as entreprise } from "@/app/api/projects/[id]/entreprise/route";
import { POST as rendezVous } from "@/app/api/projects/[id]/rendez-vous/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
let pid = "";
beforeEach(async () => { state.user = await account(); pid = project(state.user, "services") as string; });
const faire = (a: Action) => fr(() => modifier(pid, action.parse(a)));
const fiche = () => lecture(pid).entreprise;
const ecrire = (valeur: Partial<Entreprise>) => faire({ op: "entreprise", id: pid, version: fiche().version, valeur: { ...fiche().valeur, ...valeur } });
const activite = (s: object) => fr(async () => PATCH(new Request("http://studio.test/x", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ servicesVersion: loadProject(pid).servicesVersion, services: { ...loadProject(pid).services, ...s } }) }), { params: Promise.resolve({ id: pid }) } as any));
/** Un jour de semaine dans deux semaines : assez loin pour réserver, jamais un jour fermé de l'agenda d'essai. */
const jourOuvert = () => { const d = new Date(Date.now() + 14 * 86_400_000); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const COMPLETE = { legalName: "Atelier Fictif", address: "7 rue de Test, 69002 Lyon", phone: "04 72 00 00 01", email: "bonjour@essai.test", siret: "123 456 789 00000", forme: "EI", tva: "FR00123456789" };

describe("ce que Gestion sait déjà", () => {
  it("SINA ne redemande ni son nom officiel, ni son SIRET, ni sa forme ; son téléphone et son adresse, elle ne les reprend pas dans son dos", async () => {
    const { activityPlan } = await import("@/lib/syna-agent/activity"), manque = () => activityPlan(pid, {} as never).missing.map((m) => m.key);
    expect(manque()).toEqual(expect.arrayContaining(["legalName", "siret", "address"]));
    ecrire({ nom: "Atelier Fictif", siret: "12345678900000", forme: "EI", adresse: "1 place du Siège, 75002 Paris" });
    expect(manque()).not.toEqual(expect.arrayContaining(["legalName"])); expect(manque()).not.toContain("siret"); expect(manque()).not.toContain("forme");
    expect(manque()).toContain("address");
    expect(activityPlan(pid, {} as never).company).toMatchObject({ legalName: "Atelier Fictif", siret: "12345678900000" });
  });
});

describe("Gestion › Documents : une réponse notée par erreur", () => {
  const emis = () => {
    ecrire({ nom: "Pro fictif", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test, 64000 Pau", factureTva: false, conditions: "Virement" });
    const clientId = faire({ op: "client", id: "client-erreur-1", version: 0, valeur: { ...nouveauClient, nom: "Cliente Fictive", adresse: "1 rue de Test, 64000 Pau", telephone: "06 00 00 00 09" } })!;
    const id = faire({ op: "brouillon", id: "devis-erreur-1", version: 0, valeur: { ...reglagesDocument, type: "devis", clientId, objet: "Révision", operation: "services", livraison: "", commande: "", execution: jour(), echeance: decalage(jour(), 30), notes: "", lignes: [{ libelle: "Révision", unite: "h", milli: 1000, prixHT: 4500, tva: 0, remise: 0 }], travail: nouveauTravail } as never })!;
    faire({ op: "emettre", id, version: 1 });
    return id;
  };
  const doc = (id: string) => lecture(pid).documents.find((d) => d.id === id)!, repondre = (id: string, accord: boolean | null) => faire({ op: "decision", id, version: doc(id).version, accord });
  it("se retire : le devis attend de nouveau, et la personne redevient ce qu'elle était", () => {
    const id = emis(), origine = () => lecture(pid).clients.find((c) => c.valeur.nom === "Cliente Fictive")!.origine;
    expect(origine()).toBe("ajout");
    repondre(id, true); expect(doc(id).valeur.decision).toBe("accepte"); expect(origine()).toBe("devis-signe");
    repondre(id, null);
    expect(doc(id).valeur).not.toHaveProperty("decision"); expect(doc(id).valeur).not.toHaveProperty("origineAvant");
    expect(origine()).toBe("ajout");
    repondre(id, false); repondre(id, null); repondre(id, true);
    expect(doc(id).valeur.decision).toBe("accepte");
  });
  it("ne se retire plus une fois la facture partie, et rien ne se retire d'un devis sans réponse", () => {
    const id = emis();
    expect(() => repondre(id, null)).toThrow();
    repondre(id, true);
    faire({ op: "acompte", id, version: doc(id).version, taux: 3000, echeance: decalage(jour(), 10) } as never);
    expect(() => repondre(id, null)).toThrow(/facture est déjà partie/);
  });
});

describe("Gestion › Entreprise", () => {
  it("une case vidée reste vide, et le site garde ce qu'il disait", () => {
    fr(() => corrigerCompany(pid, COMPLETE));
    expect(fiche().valeur).toMatchObject({ nom: "Atelier Fictif", telephone: "04 72 00 00 01", siret: "12345678900000", tva: "FR00123456789" });
    ecrire({ telephone: "", siret: "", tva: "" });
    expect(fiche().valeur).toMatchObject({ telephone: "", siret: "", tva: "", nom: "Atelier Fictif", email: "bonjour@essai.test" });
    expect(companyOf(pid)).toMatchObject({ phone: "04 72 00 00 01", siret: "123 456 789 00000", tva: "FR00123456789" });
    // Enregistrée encore, sans y toucher : toujours vide. Réécrite : elle revient.
    ecrire({ iban: "FR76 3000 6000 0112 3456 7890 189" });
    expect(fiche().valeur).toMatchObject({ telephone: "", siret: "", iban: "FR76 3000 6000 0112 3456 7890 189" });
    ecrire({ telephone: "04 72 00 00 09" });
    expect(fiche().valeur.telephone).toBe("04 72 00 00 09");
    expect("vides" in fiche().valeur).toBe(false);
  });
  it("une coordonnée changée suit de l'autre côté, si c'était la même", () => {
    fr(() => corrigerCompany(pid, COMPLETE));
    ecrire({ telephone: "04 72 00 00 02", adresse: "12 rue du Siège, 75001 Paris" });
    expect(companyOf(pid)).toMatchObject({ phone: "04 72 00 00 02", address: "12 rue du Siège, 75001 Paris" });
    fr(() => corrigerCompany(pid, { phone: "04 72 00 00 03" }));
    expect(fiche().valeur.telephone).toBe("04 72 00 00 03");
  });
  it("ce qu'il a voulu différent reste comme il l'a voulu, et rien de personnel ne monte tout seul sur son site", () => {
    ecrire({ nom: "Atelier Fictif", adresse: "1 place du Siège, 75002 Paris", telephone: "06 00 00 00 01", forme: "EI", mediateur: "Médiation de test, 3 rue de Test, Paris, www.mediation.test" });
    // Ses mentions légales le lisent ; ses coordonnées d'activité, celles que ses clients voient, ne se remplissent pas dans son dos.
    expect(ficheLegale(pid)).toMatchObject({ legalName: "Atelier Fictif", forme: "EI", mediateur: "Médiation de test, 3 rue de Test, Paris, www.mediation.test" });
    expect(companyOf(pid)).toEqual({});
    expect(loadProject(pid).services).toMatchObject({ address: "", phone: "" });
    fr(() => corrigerCompany(pid, { address: "3 quai du Port, 69002 Lyon" }));
    fr(() => corrigerCompany(pid, { address: "9 quai du Port, 69002 Lyon" }));
    expect(fiche().valeur.adresse).toBe("1 place du Siège, 75002 Paris");
    // Son nom et sa forme, lus dans Gestion et corrigés dans « Votre entreprise » : ses factures les disent aussi. Un capital ajouté seul n'efface rien.
    fr(() => corrigerCompany(pid, { capital: "10 000 €" }));
    expect(fiche().valeur.forme).toBe("EI");
    fr(() => corrigerCompany(pid, { legalName: "Atelier du Port", forme: "SARL" }));
    expect(fiche().valeur).toMatchObject({ nom: "Atelier du Port", forme: "SARL, capital 10 000 €" });
  });
  it("le médiateur écrit pour ses factures se lit dans ses mentions légales ; une case retirée de « Votre entreprise » n'y revient pas toute seule", () => {
    ecrire({ mediateur: "Médiation de test, www.mediation.test", forme: "SARL au capital de 5 000 €, RCS Lyon", nom: "Atelier Fictif" });
    expect(ficheLegale(pid).mediateur).toBe("Médiation de test, www.mediation.test");
    expect(mentionsLegales(ficheLegale(pid)).join(" ")).toContain("SARL au capital de 5 000 €");
    expect(mentionsLegales(ficheLegale(pid)).join(" ")).not.toContain("À compléter : capital");
    fr(() => corrigerCompany(pid, { mediateur: "", forme: "" }));
    expect(ficheLegale(pid)).toMatchObject({ mediateur: null, forme: null });
    expect(fiche().valeur.mediateur).toBe("Médiation de test, www.mediation.test");
    // Enregistrer Gestion pour autre chose ne le remet pas sur son site.
    ecrire({ iban: "FR76 3000 6000 0112 3456 7890 189" });
    expect(companyOf(pid).mediateur ?? "").toBe("");
    fr(() => corrigerCompany(pid, { mediateur: "Autre médiation, www.autre.test" }));
    expect(ficheLegale(pid).mediateur).toBe("Autre médiation, www.autre.test");
  });
});

describe("ses informations d'activité", () => {
  it("un téléphone ou un e-mail vidés quittent aussi son site ; son adresse ne reste que dans ses mentions légales, et revient s'il la réécrit", async () => {
    expect((await activite({ phone: "04 72 00 00 01", email: "bonjour@essai.test", address: "7 rue de Test, 69002 Lyon" })).status).toBe(200);
    expect(companyOf(pid)).toMatchObject({ phone: "04 72 00 00 01", email: "bonjour@essai.test", address: "7 rue de Test, 69002 Lyon" });
    expect((await activite({ phone: "", email: "", address: "" })).status).toBe(200);
    expect(loadProject(pid).services).toMatchObject({ phone: "", email: "", address: "" });
    const c = companyOf(pid);
    expect([c.phone ?? "", c.email ?? "", c.address, c.addressDiscreet]).toEqual(["", "", "7 rue de Test, 69002 Lyon", true]);
    await activite({ address: "7 rue de Test, 69002 Lyon" });
    expect(companyOf(pid).addressDiscreet).toBeFalsy();
  });
  it("un téléphone différent, voulu pour ses mentions légales, n'est pas retiré", async () => {
    saveServices(pid, { ...loadProject(pid).services, phone: "04 72 00 00 01" });
    run("UPDATE projects SET settings_json=json_set(settings_json,'$.company.phone','01 00 00 00 01') WHERE id=?", pid);
    expect((await activite({ phone: "" })).status).toBe(200);
    expect(companyOf(pid).phone).toBe("01 00 00 00 01");
  });
  it("une adresse qu'il ne veut que dans ses mentions légales ne se lit pas là où l'on réserve", async () => {
    const s = () => loadProject(pid).services, enregistrer = (valeurs: Record<string, string>, adresseDiscrete: boolean) => fr(async () => entreprise(new Request("http://studio.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ valeurs, adresseDiscrete }) }), { params: Promise.resolve({ id: pid }) } as any));
    saveServices(pid, { ...s(), email: "bonjour@essai.test", address: "7 rue de Test, 69002 Lyon", services: [{ key: "a", name: "Révision", description: "", price: "45 €", duration: "30 min" }] as never });
    ouvrirAgenda(pid);
    expect(salonOf(pid).address).toBe("7 rue de Test, 69002 Lyon");
    expect((await enregistrer({}, true)).status).toBe(200);
    expect(salonOf(pid).address).toBe("");
    // Il déménage : la nouvelle adresse n'est pas montrée davantage.
    await enregistrer({ address: "8 rue de Test, 69002 Lyon" }, true);
    expect([companyOf(pid).address, salonOf(pid).address]).toEqual(["8 rue de Test, 69002 Lyon", ""]);
  });
  it("son siège chez lui, son atelier ailleurs : l'adresse où il reçoit reste celle que ses clients lisent", async () => {
    const s = () => loadProject(pid).services, enregistrer = (address: string) => fr(async () => entreprise(new Request("http://studio.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ valeurs: { address }, adresseDiscrete: true }) }), { params: Promise.resolve({ id: pid }) } as any));
    saveServices(pid, { ...s(), email: "bonjour@essai.test", address: "3 quai du Port, 69002 Lyon", services: [{ key: "a", name: "Révision", description: "", price: "45 €", duration: "30 min" }] as never });
    ouvrirAgenda(pid);
    for (const chezLui of ["9 rue de Test, 69002 Lyon", "10 rue de Test, 69002 Lyon"]) {
      expect((await enregistrer(chezLui)).status).toBe(200);
      expect([s().address, salonOf(pid).address, companyOf(pid).address]).toEqual(["3 quai du Port, 69002 Lyon", "3 quai du Port, 69002 Lyon", chezLui]);
    }
  });
  it("l'adresse e-mail où arrivent ses rendez-vous suit la sienne, sauf s'il en a choisi une autre", () => {
    const s = () => loadProject(pid).services, notifie = () => (agendaOf(pid)!.section.settings as any).notify_email;
    saveServices(pid, { ...s(), email: "ancien@essai.test", address: "7 rue de Test, 69002 Lyon", services: [{ key: "a", name: "Révision", description: "", price: "45 €", duration: "30 min" }] as never });
    ouvrirAgenda(pid);
    expect(notifie()).toBe("ancien@essai.test");
    saveServices(pid, { ...s(), email: "nouveau@essai.test" });
    expect(notifie()).toBe("nouveau@essai.test");
  });
});

describe("ses prestations, dans Activité et sur la page où l'on réserve", () => {
  const s = () => loadProject(pid).services, prestation = (nom: string) => readPrestations(pid)!.services.find((x) => x.name === nom);
  beforeEach(() => {
    saveServices(pid, { ...s(), email: "bonjour@essai.test", services: [{ name: "Coupe", description: "Shampoing compris", price: "45 €", duration: "30 min" }, { name: "Devis sur place", description: "", price: "sur devis", duration: "" }] as never });
    ouvrirAgenda(pid);
  });
  const changer = (nom: string, v: object) => activite({ services: s().services.map(({ key, name, description, price, duration }) => ({ key, name, description, price, duration, ...(name === nom ? v : {}) })) });
  it("un prix, une durée ou un nom changés dans Activité se voient là où l'on réserve", async () => {
    expect((await changer("Coupe", { name: "Coupe courte", price: "50,50 €", duration: "1 h 15", description: "Shampoing et soin" })).status).toBe(200);
    expect(prestation("Coupe courte")).toMatchObject({ price: 50.5, priceFrom: false, duration: 75, short: "Shampoing et soin" });
    await changer("Coupe courte", { price: "à partir de 55 €" });
    expect(prestation("Coupe courte")).toMatchObject({ price: 55, priceFrom: true });
  });
  it("ce qu'il a réglé autrement dans l'agenda ne bouge pas, et une durée effacée sur le site n'empêche pas de réserver", async () => {
    savePrestations(pid, { servicePatch: { id: prestation("Devis sur place")!.id, price: 30, duration: 20 } });
    await changer("Devis sur place", { price: "40 €", duration: "1 h" });
    await changer("Coupe", { duration: "" });
    expect(prestation("Devis sur place")).toMatchObject({ price: 30, duration: 20 });
    expect(prestation("Coupe")).toMatchObject({ price: 45, duration: 30 });
  });
  it("un prix ou une durée corrigés dans l'agenda se lisent aussi sur son site, sans y écrire un prix qu'il n'a pas donné", () => {
    const [coupe, devis] = [prestation("Coupe")!, prestation("Devis sur place")!];
    savePrestations(pid, { servicePatch: { id: coupe.id, price: 52, duration: 90 } });
    savePrestations(pid, { servicePatch: { id: devis.id, price: 30, duration: 20 } });
    expect(s().services.map((x) => [x.name, x.price, x.duration])).toEqual([["Coupe", "52 €", "1 h 30"], ["Devis sur place", "sur devis", ""]]);
  });
  it("une prestation retirée d'Activité ne se réserve plus, sauf si un rendez-vous à venir la demande encore", async () => {
    savePrestations(pid, { hours: { mon: "09:00-18:00", tue: "09:00-18:00", wed: "09:00-18:00", thu: "09:00-18:00", fri: "09:00-18:00" } });
    setRdvLive(pid, true);
    const numero = proCreate(pid, "salon", { service: prestation("Coupe")!.id, date: jourOuvert(), time: "10:00", firstName: "Nora", lastName: "", email: "nora@essai.test" });
    expect((await activite({ services: [] })).status).toBe(200);
    expect(readPrestations(pid)!.services.map((x) => x.name)).toEqual(["Coupe"]);
    proCancel(pid, "salon", numero);
    saveServices(pid, { ...s(), services: [{ name: "Coupe", description: "", price: "", duration: "" }] as never });
    await activite({ services: [] });
    expect(readPrestations(pid)!.services).toEqual([]);
  });
});

describe("ses rendez-vous", () => {
  const rdv = (body: object) => fr(async () => rendezVous(new Request("http://studio.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: pid }) } as any));
  let numero = "";
  beforeEach(() => {
    saveServices(pid, { ...loadProject(pid).services, email: "bonjour@essai.test", services: [{ name: "Coupe", description: "", price: "45 €", duration: "30 min" }] as never });
    ouvrirAgenda(pid);
    savePrestations(pid, { hours: { mon: "09:00-18:00", tue: "09:00-18:00", wed: "09:00-18:00", thu: "09:00-18:00", fri: "09:00-18:00" } });
    setRdvLive(pid, true);
    numero = proCreate(pid, "salon", { service: readPrestations(pid)!.services[0].id, date: jourOuvert(), time: "10:00", firstName: "Nora", lastName: "Essai", email: "nora@essai.test", phone: "0600000001" });
  });
  it("« Fiche client » ouvre la fiche où la personne s'est rangée en réservant, et la refait s'il l'avait effacée", async () => {
    const r = await rdv({ action: "fiche", number: numero }), { client } = await r.json();
    expect([r.status, carnet(pid).map((x) => x.id)]).toEqual([200, [client]]);
    effacer(pid, client);
    const refaite = (await (await rdv({ action: "fiche", number: numero })).json()).client;
    expect(carnet(pid)).toMatchObject([{ id: refaite, nom: "Nora Essai", email: "nora@essai.test", origine: "reservation" }]);
  });
  it("réservations fermées : un rendez-vous déjà pris s'annule toujours, et son rappel part quand même", async () => {
    setRdvLive(pid, false);
    run("UPDATE salon_appointments SET created_at=0 WHERE project_id=?", pid);
    const partis: string[] = [], veille = Date.parse(`${jourOuvert()}T10:00:00Z`) - 86_400_000;
    await envoyerLesRappels(veille, (async (m: { to: string }) => { partis.push(m.to); }) as never, true);
    expect(partis).toContain("nora@essai.test");
    expect((await rdv({ action: "move", number: numero, date: jourOuvert(), time: "11:00" })).status).toBe(409);
    const r = await rdv({ action: "cancel", number: numero });
    expect([r.status, (await r.json()).prevenu]).toEqual([200, "non-regle"]);
    expect(rdvOverview(pid, jourOuvert(), jourOuvert())).toMatchObject({ bookings: [{ number: numero, status: "canceled" }] });
  });
  it("un rendez-vous refusé dit ce qu'il faut reprendre : le jour fermé, la personne sans e-mail ni téléphone", async () => {
    const service = readPrestations(pid)!.services[0].id, jour = new Date(`${jourOuvert()}T12:00:00Z`);
    while (jour.getUTCDay()) jour.setUTCDate(jour.getUTCDate() + 1);
    const dimanche = jour.toISOString().slice(0, 10), base = { action: "create", service, date: jourOuvert(), time: "15:00", firstName: "Sami", lastName: "", email: "", phone: "0600000002" };
    const refus = async (v: object) => { const r = await rdv({ ...base, ...v }); return [r.status, (await r.json()).error]; };
    expect(await refus({ date: dimanche })).toEqual([400, "À reprendre : la date (jour fermé, déjà passé ou trop loin). Rien n'a été changé."]);
    expect(await refus({ phone: "" })).toEqual([400, "À reprendre : une adresse e-mail complète ou un téléphone. Rien n'a été changé."]);
    expect(await refus({ firstName: "  " })).toEqual([400, "À reprendre : le prénom. Rien n'a été changé."]);
    const deplace = await rdv({ action: "move", number: numero, date: dimanche, time: "10:00" });
    expect([deplace.status, (await deplace.json()).error]).toEqual([400, expect.stringContaining("la date (jour fermé")]);
    expect((await rdv(base)).status).toBe(200);
  });
  it("un thème de cabinet : une séance donnée seulement en visio s'ajoute aussi", async () => {
    setSetting("app.url", "https://studio.example.com");
    saveThemeVersion(pid, serviceSpec("parenthese" as never), "essai", "user");
    const { upcoming: _u, ...s } = readPrestations(pid)!.services[0];
    savePrestations(pid, { services: [{ ...s, name: "Bilan", price: 60, duration: 60, modes: "visio" }], hours: { mon: "09:00-18:00", tue: "09:00-18:00", wed: "09:00-18:00", thu: "09:00-18:00", fri: "09:00-18:00" } } as never);
    setRdvLive(pid, true);
    const r = await rdv({ action: "create", service: s.id, date: jourOuvert(), time: "10:00", firstName: "Nora", lastName: "Essai", email: "nora@essai.test" });
    expect([r.status, rdvOverview(pid, jourOuvert(), jourOuvert())]).toMatchObject([200, { kind: "cabinet", bookings: [{ modality: "visio" }] }]);
  });
  it("l'adresse vidée dans l'agenda (« je me déplace ») reste vide quand celle de son activité change", async () => {
    saveServices(pid, { ...loadProject(pid).services, address: "7 rue de Test, 69002 Lyon" });
    savePrestations(pid, { address: "" });
    await activite({ address: "8 rue de Test, 69002 Lyon" });
    expect(salonOf(pid).address).toBe("");
  });
  it("les compétences écrites prestation par prestation se lisent dans les cases, et se décochent vraiment", () => {
    const l = [{ id: "coupe-femme", category: "coupe" }, { id: "coupe-homme", category: "coupe" }, { id: "balayage", category: "couleur" }];
    expect([realise(["coupe-femme"], "coupe", l), realise(["coupe-femme", "coupe-homme"], "coupe", l), realise(["couleur"], "couleur", l), realise([], "soin", l)]).toEqual(["en-partie", "oui", "oui", "non"]);
    expect(competencesAvec(["coupe-femme", "balayage"], "coupe", true, l)).toEqual(["balayage", "coupe"]);
    expect(competencesAvec(["coupe-femme", "coupe", "balayage"], "coupe", false, l)).toEqual(["balayage"]);
  });
});

describe("ses contacts", () => {
  const contact = { ...nouveauClient, nom: "Nora Essai", email: "nora@essai.test", telephone: "06 00 00 00 01" };
  const nora = () => lecture(pid).clients.find((x) => x.valeur.email === "nora@essai.test")!;
  it("un accord retiré par « Ne plus contacter » ne revient pas, même en enregistrant la fiche pour autre chose", () => {
    const cle = faire({ op: "client", id: id(), version: 0, valeur: { ...contact, offres: { courriel: true, sms: true, telephone: false, le: "2026-03-12", source: "case cochée" } } });
    expect(nora().valeur.offres).toEqual({ courriel: true, sms: true, telephone: false, le: "2026-03-12", source: "case cochée" });
    refuse(pid, cle); leverLeRefus(pid, cle);
    expect(nora().valeur.offres).toMatchObject({ courriel: false, sms: false, le: "" });
    faire({ op: "client", id: cle, version: nora().version, valeur: { ...nora().valeur, adresse: "3 rue de Test, 69002 Lyon" } });
    expect(carnet(pid)[0].accord_offre_at).toBeNull();
  });
  it("un accord donné depuis sur le site se lit dans la fiche, et l'enregistrer ne l'efface pas", () => {
    const cle = faire({ op: "client", id: id(), version: 0, valeur: contact });
    noterAccord(pid, cle, { le: Date.parse("2026-11-02"), source: "case cochée sur le site", moyens: ["courriel"] });
    expect(nora().valeur.offres).toMatchObject({ courriel: true, sms: false, le: "2026-11-02", source: "case cochée sur le site" });
    faire({ op: "client", id: cle, version: nora().version, valeur: { ...nora().valeur, nom: "Nora E." } });
    expect(carnet(pid)[0]).toMatchObject({ nom: "Nora E.", accord_source: "case cochée sur le site", accord_moyens: "courriel" });
  });
});

describe("un nombre écrit comme il vient", () => {
  it("la virgule, les espaces, le signe euro et les milliers se lisent ; le reste est refusé", () => {
    expect(["74,90", ",5", ",", "1 234,50 €", "1.234,50", "1,234.50", "12\u202f000\u00a0€", "45 euros", ""].map((x) => nombreEcrit(x, 2)).map((x) => x === null ? null : valeurEcrite(x))).toEqual([74.9, 0.5, 0, 1234.5, 1234.5, 1234.5, 12000, 45, 0]);
    expect(["12,345", "abc", "-3", "1,2,3"].map((x) => nombreEcrit(x, 2))).toEqual([null, null, null, null]);
    expect(nombreEcrit("2,5", 0)).toBeNull();
  });
  it("un prix et une durée : « 45,50 » n'est pas 4550, « 50 min » et « 1 h 30 » sont des minutes", () => {
    expect(["45,50", "45,50 €", "", "gratuit"].map(prixEcrit)).toEqual([45.5, 45.5, null, null]);
    expect(["50", "50 min", "1 h 30", "1h", "1,5 h", "2 heures", "bientôt", ""].map(minutesEcrites)).toEqual([50, 50, 90, 60, 90, 120, null, null]);
  });
});

describe("une fiche ouverte pendant que le Studio la relit", () => {
  const fiche = { nom: "Atelier", tel: "01", mail: "" };
  it("ce qu'il écrit reste, le reste suit ce qui a changé ailleurs", () => {
    let e = ouvrirSaisie("a", fiche);
    e = { ...e, saisie: { ...e.saisie, nom: "Atelier du Port" } };
    e = relireSaisie(e, "a", { ...fiche, tel: "02", mail: "x@essai.test" });
    expect(e.saisie).toEqual({ nom: "Atelier du Port", tel: "02", mail: "x@essai.test" });
    // Relue à l'identique, rien ne bouge ; une autre fiche repart de la sienne.
    expect(relireSaisie(e, "a", { ...fiche, tel: "02", mail: "x@essai.test" })).toBe(e);
    expect(relireSaisie(e, "b", { nom: "Autre", tel: "", mail: "" }).saisie.nom).toBe("Autre");
  });
  it("enregistrée, elle garde ce qu'il a écrit pendant l'enregistrement, et une case vidée reste vide", () => {
    let e = ouvrirSaisie("a", fiche);
    e = { ...e, saisie: { ...e.saisie, tel: "" } };
    const envoyee = e;
    e = { ...e, saisie: { ...e.saisie, mail: "tard@essai.test" } };
    // La réponse arrive avant la relecture, puis la relecture.
    const gardee = relireSaisie(saisieGardee(e, envoyee), "a", { ...fiche, tel: "" });
    expect(gardee.saisie).toEqual({ nom: "Atelier", tel: "", mail: "tard@essai.test" });
    expect(gardee.base).toEqual({ ...fiche, tel: "" });
    // La relecture arrive avant la réponse : pareil.
    expect(saisieGardee(relireSaisie(e, "a", { ...fiche, tel: "" }), envoyee).saisie).toEqual({ nom: "Atelier", tel: "", mail: "tard@essai.test" });
  });
  it("partie sans être enregistrée, elle l'attend : son texte revient sur la fiche d'aujourd'hui, et plus rien une fois gardée", () => {
    const base = { nom: "Atelier", telephone: "01", iban: "" }, laissee = { base, saisie: { ...base, iban: "FR76" } };
    expect(reprendreSaisie(laissee, "a", base)?.saisie).toEqual({ ...base, iban: "FR76" });
    // SINA a noté un téléphone entre-temps : il arrive à côté de ce qu'il écrivait.
    expect(reprendreSaisie(laissee, "a", { ...base, telephone: "02" })).toMatchObject({ saisie: { telephone: "02", iban: "FR76" }, base: { telephone: "02", iban: "" } });
    expect([reprendreSaisie(laissee, "a", { ...base, iban: "FR76" }), reprendreSaisie(null, "a", base)]).toEqual([null, null]);
  });
  it("un devis commencé se rouvre au retour ; émis ou effacé entre-temps, il ne revient pas", () => {
    const g = lecture(pid), f = { id: "d1", version: 0, valeur: preparer(g, "devis").valeur }, garder = (version: number) => poserBrouillon(`gestion:document-ouvert:${pid}`, { depart: "", valeur: { ...f, version } });
    expect(documentLaisse(g)).toBeNull();
    garder(0);
    expect(documentLaisse(g)).toEqual(f);
    const avec = (numero: string) => ({ ...g, documents: [{ id: "d1", version: 2, valeur: { numero } }] }) as never;
    expect(documentLaisse(avec(""))).toEqual(f);
    expect(documentLaisse(avec("D-1"))).toBeNull();
    garder(1);
    expect(documentLaisse(g)).toBeNull();
  });
  it("une liste se suit ligne par ligne : une ligne ajoutée ailleurs s'ajoute, une ligne retirée part, la sienne reste", () => {
    const l = (key: string, name: string) => ({ key, name });
    expect(suivre([l("a", "Coupe"), l("b", "Soin")], [l("a", "Coupe courte"), l("b", "Soin")], [l("a", "Coupe"), l("b", "Soin"), l("c", "Couleur")])).toEqual([l("a", "Coupe courte"), l("b", "Soin"), l("c", "Couleur")]);
    expect(suivre([l("a", "Coupe"), l("b", "Soin")], [l("a", "Coupe courte"), l("b", "Soin")], [l("a", "Coupe")])).toEqual([l("a", "Coupe courte")]);
  });
});
