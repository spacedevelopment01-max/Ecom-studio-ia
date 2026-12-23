/**
 * L'HISTOIRE DE CHAQUE CLIENT, ET LE BON MOMENT POUR LUI ÉCRIRE (23 décembre 2026, engagements 11 et 12). Tout ce qui s'est passé avec ses dates, à
 * l'écran et pour SINA ; un avis une fois la chose finie ; l'entretien, l'événement ou la fête de l'an dernier au bon moment, une seule fois, et
 * seulement à qui l'on a le droit d'écrire. Le Studio n'envoie rien. Sans IA, sans réseau.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { account, project } from "./conversation209-fixtures";
import { id, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices } from "@/lib/projects";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, type Action, type Brouillon } from "@/lib/gestion/modele";
import { lecture, modifier } from "@/lib/gestion/store";
import { enregistrerLaDemande, markRequestHandled } from "@/lib/sites/requests";
import * as C from "@/lib/suivi/carnet";
import { leBonMoment, raisonDe } from "@/lib/suivi/bon-moment";
import { histoireParId } from "@/lib/suivi/histoire";
import { avisInterdits } from "@/lib/suivi/avis-interdits";
import { aQuiEcrire, preparerLeMot } from "@/lib/suivi/mots-prets";
import { avisPasEnvoye, defautsDuMessage, garderMessage, messageEnvoye, messagePasEnvoye, messagesPrets } from "@/lib/suivi/messages";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { ceQuiBouge } from "@/lib/syna-agent/cerveau/moment";
import { getTool } from "@/lib/syna-agent/registry";
import { addMessage } from "@/lib/syna-agent/store";
import { threadFor } from "@/lib/syna-agent/thread";
import { GET, POST } from "@/app/api/projects/[id]/carnet/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const le = (ymd: string, h = "11:00") => vi.setSystemTime(new Date(`${ymd}T${h}:00Z`));
const LIEN = "https://g.page/r/CXyz/review";
let user: any, pid = "";
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2025, 10, 3, 9) });
  user = await account(); state.user = { ...user, role: "client" };
  pid = project(user, "services") as string;
  saveServices(pid, { ...loadProject(pid).services, address: "3 rue des Lilas, 44000 Nantes", phone: "02 40 00 00 00" });
  const e = lecture(pid).entreprise;
  agir({ op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Chauffage Le Goff", siret: "12345678900000", forme: "EI", adresse: "3 rue des Lilas, Nantes", conditions: "À réception", factureTva: false } });
  return () => { vi.useRealTimers(); };
});
const agir = (a: Action) => modifier(pid, action.parse(a));
const client = (nom: string, plus: object = {}) => agir({ op: "client", id: id(), version: 0, valeur: { ...nouveauClient, nom, email: `${nom.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\W+/g, ".")}@exemple.fr`, adresse: "2 rue du Port", ...plus } });
const document = (clientId: string, objet: string, o: Partial<Brouillon> & { regle?: boolean } = {}) => {
  const { regle = false, ...partie } = o, auj = jour();
  const valeur: Brouillon = { type: "facture", clientId, objet, operation: "services", commande: "", execution: auj, echeance: decalage(auj, 30), livraison: "", notes: "", lignes: [{ libelle: objet, milli: 1000, unite: "forfait", tva: 0, prixHT: 12000, remise: 0 }], travail: nouveauTravail, ...reglagesDocument, ...partie };
  const cle = agir({ op: "brouillon", id: id(), version: 0, valeur });
  agir({ op: "emettre", id: cle, version: 1 });
  if (regle) agir({ op: "paiement", id: cle, version: 2, montant: 12000, date: auj, mode: "virement", reference: "" });
  return cle;
};
const passe = (ymd: string, h: string, nom: string, email: string, prestation: string, statut = "confirmed") => {
  run("CREATE TABLE IF NOT EXISTS salon_appointments (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, number TEXT NOT NULL, status TEXT NOT NULL, service TEXT NOT NULL, service_name TEXT NOT NULL, length TEXT NOT NULL DEFAULT '', staff TEXT NOT NULL, date TEXT NOT NULL, start_min INTEGER NOT NULL, end_min INTEGER NOT NULL, price REAL, price_from INTEGER NOT NULL DEFAULT 0, client_id TEXT NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, note TEXT, newsletter INTEGER NOT NULL DEFAULT 0, idem TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, canceled_at INTEGER)");
  const debut = Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  run("INSERT INTO salon_appointments(id,project_id,number,status,service,service_name,staff,date,start_min,end_min,client_id,first_name,last_name,email,phone,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", id(), pid, `AN-${id().slice(0, 6)}`, statut, "s", prestation, "x", ymd, debut, debut + 45, "c", nom, "", email, "", Date.now(), Date.now());
};
const noms = (l: { nom: string }[]) => l.map((x) => x.nom);

describe("l'histoire d'une personne", () => {
  it("demande, rendez-vous, devis, facture, règlement, message, avis : tout est daté, le plus récent d'abord, et s'ouvre", () => {
    const q = enregistrerLaDemande(pid, { publicationId: "p", hostname: "e.test", page: "/contact", fields: { name: "Anne Roux", email: "anne.roux@exemple.fr", body: "Bonjour, je voudrais un devis pour changer ma chaudière." }, email: "anne.roux@exemple.fr", ipHash: null });
    const anne = C.carnet(pid)[0].id, f = lecture(pid).clients[0];
    agir({ op: "client", id: anne, version: f.version, valeur: { ...f.valeur, adresse: "2 rue du Port" } });
    markRequestHandled(pid, q.id, true);
    le("2025-11-05");
    const devis = document(anne, "Chaudière neuve", { type: "devis", execution: "" });
    agir({ op: "relance", id: devis, version: 2, moyen: "telephone" });
    le("2025-11-12");
    agir({ op: "decision", id: devis, version: 3, accord: true });
    passe("2025-11-20", "09:30", "Anne", "anne.roux@exemple.fr", "Pose");
    passe("2025-12-24", "14:00", "Anne", "anne.roux@exemple.fr", "Contrôle");
    passe("2025-11-18", "09:00", "Anne", "anne.roux@exemple.fr", "Pose", "canceled");
    le("2025-11-21");
    const facture = agir({ op: "convertir", id: devis, version: 4, execution: "2025-11-20", echeance: "2025-12-20" });
    agir({ op: "paiement", id: facture, version: 1, montant: 12000, date: "2025-11-21", mode: "cheque", reference: "" });
    C.garderLeLienDAvis(pid, LIEN);
    le("2025-11-22");
    const avis = fr(() => preparerLeMot(pid, anne, "avis"));
    messageEnvoye(pid, avis.id, { canal: "sms" });
    le("2025-11-30");
    C.marquerAvisRecu(pid, anne, true);
    const h = fr(() => histoireParId(pid, anne))!, d = lecture(pid).documents, num = (type: string) => d.find((x) => x.valeur.type === type)!.valeur.numero, e = "120,00 €";
    expect(h.map((x) => [x.jour, x.texte.replace(/\s/g, " "), x.etat ?? ""])).toEqual([
      ["2025-12-24", "Rendez-vous : Contrôle", "à venir"],
      ["2025-11-30", "A laissé un avis", ""],
      ["2025-11-22", "Demande d'avis : « Votre avis, en deux minutes »", "envoyé par SMS"],
      ["2025-11-21", `Règlement reçu : ${e} (chèque)`, ""],
      ["2025-11-21", `Facture ${num("facture")} : « Chaudière neuve », ${e}`, "réglée"],
      ["2025-11-20", "Rendez-vous : Pose", ""],
      ["2025-11-18", "Rendez-vous : Pose", "annulé"],
      ["2025-11-12", `Devis ${num("devis")} accepté`, ""],
      ["2025-11-05", `Relance pour le devis ${num("devis")}`, ""],
      ["2025-11-05", `Devis ${num("devis")} : « Chaudière neuve », ${e}`, ""],
      ["2025-11-03", "Devis demandé depuis le site : « Bonjour, je voudrais un devis pour changer ma chaudière. »", ""],
    ]);
    expect(h[0]).toMatchObject({ heure: "14:00", vif: true, ouvre: "rendez-vous" });
    expect(h[4].ouvre).toBe(`gestion?vue=documents&document=${facture}`);
    // La même histoire en anglais, et rien sur quelqu'un qui n'est pas là.
    expect(runWithLang({ ui: "en", content: "fr" }, () => histoireParId(pid, anne))![1].texte).toBe("Left a review");
    expect(histoireParId(pid, "personne")).toBeNull();
  });

  it("une relance envoyée depuis un message prêt ne se lit qu'une fois ; une personne ajoutée à la main dit au moins son arrivée", () => {
    const paul = client("Paul Martin"), devis = document(paul, "Entretien", { type: "devis", execution: "" });
    expect(fr(() => histoireParId(pid, client("Luc Sans Rien")))).toEqual([{ jour: "2025-11-03", sorte: "ajout", texte: "Ajout au carnet, à la main" }]);
    le("2025-11-12");
    const m = garderMessage(pid, { pour: "facture", cibleId: devis, objet: "Votre devis", texte: "Bonjour, avez-vous vu mon devis ?", nom: "Paul Martin", email: "paul.martin@exemple.fr", telephone: null });
    messageEnvoye(pid, m.id, { canal: "email" });
    expect(lecture(pid).documents.find((d) => d.id === devis)!.valeur.relances).toEqual([{ le: "2025-11-12", moyen: "courriel" }]);
    expect(fr(() => histoireParId(pid, paul))!.filter((x) => x.sorte === "message").map((x) => [x.texte, x.etat])).toEqual([["Message : « Votre devis »", "envoyé par e-mail"]]);
  });
});

describe("un avis, une fois la chose finie", () => {
  it("travail facturé : oui ; devis seulement accepté, facture en retard, deuil, deux mois passés : non ; jamais deux fois", () => {
    const fait = client("Anne Roux"), promis = client("Paul Promis"), doit = client("Rémi Retard"), deuil = client("Dina Deuil");
    document(fait, "Rénovation du tableau");
    agir({ op: "decision", id: document(promis, "Peinture", { type: "devis", execution: "" }), version: 2, accord: true });
    document(doit, "Dépannage", { echeance: jour() });
    document(deuil, "Couronne de deuil", { regle: true });
    // Facturé et pas encore payé : le travail est fait, mais ce n'est un vrai client du carnet qu'une fois son devis accepté ou sa facture réglée.
    expect(noms(leBonMoment(pid).avis)).toEqual([]);
    C.promouvoir(pid, fait, "devis-signe");
    C.promouvoir(pid, doit, "devis-signe");
    le("2025-11-10");
    const { avis } = leBonMoment(pid);
    expect(noms(avis)).toEqual(["Anne Roux"]);
    expect(fr(() => raisonDe(avis[0]))).toBe("Prestation du 3 novembre : « Rénovation du tableau ».");
    expect(fr(() => chosesAFaire(loadProject(pid), Date.now(), { max: 20 })).find((x) => x.cle === "avis")?.texte).toContain("Un client récent pourrait te laisser un avis");
    le("2026-01-03");
    expect(leBonMoment(pid).avis).toEqual([]);
  });

  it("le message a son lien et ne promet rien ; « Pas encore envoyé » annule vraiment la demande ; « pas cette fois » se reprend", () => {
    const anne = client("Mme Roux");
    document(anne, "Coffret cadeau de Noël", { operation: "biens", regle: true });
    expect(() => fr(() => preparerLeMot(pid, anne, "avis"))).toThrow(/Donnez d'abord le lien/);
    C.garderLeLienDAvis(pid, LIEN);
    const m = fr(() => preparerLeMot(pid, anne, "avis"));
    // Le mot « cadeau » d'un nom de produit n'entre pas dans une demande d'avis : on croirait à un avis acheté.
    expect(m.texte).toBe(`Bonjour Madame Roux,\n\nMerci pour votre commande du 3 novembre. Si vous avez deux minutes, votre avis sur Google aide les personnes qui nous cherchent :\n${LIEN}\n\n02 40 00 00 00`);
    expect(m.moyens).toEqual(["email", "sms", "whatsapp"]);
    // Redemandé, le même message se rouvre.
    expect(fr(() => preparerLeMot(pid, anne, "avis")).id).toBe(m.id);
    expect(aQuiEcrire(pid)).toMatchObject({ lienAvis: LIEN, avis: [{ nom: "Mme Roux", message: { id: m.id } }] });
    messageEnvoye(pid, m.id, { canal: "copie" });
    expect(C.carnet(pid)[0].avis_demande_at).toBeTruthy();
    expect(leBonMoment(pid).avis).toEqual([]);
    messagePasEnvoye(pid, m.id);
    expect(C.carnet(pid)[0].avis_demande_at).toBeNull();
    expect(noms(leBonMoment(pid).avis)).toEqual(["Mme Roux"]);
    // Depuis sa fiche aussi, le message et la demande reviennent ensemble.
    messageEnvoye(pid, m.id, { canal: "sms" });
    expect(avisPasEnvoye(pid, anne)).toBe(true);
    expect([C.carnet(pid)[0].avis_demande_at, messagesPrets(pid)[0].envoyeLe]).toEqual([null, null]);
    C.ecarter(pid, anne, "avis");
    expect(leBonMoment(pid).avis).toEqual([]);
    C.nePlusEcarter(pid, anne, "avis");
    expect(noms(leBonMoment(pid).avis)).toEqual(["Mme Roux"]);
    C.marquerAvisRecu(pid, anne, true);
    expect(leBonMoment(pid).avis).toEqual([]);
    expect(fr(() => C.demandeAvis(C.carnet(pid)[0], { lienAvis: LIEN, prenomPro: "" }))).toMatchObject({ ok: false, raison: "cette personne a déjà laissé un avis" });
  });
});

describe("d'une année sur l'autre", () => {
  /** L'an dernier : un entretien, un anniversaire, une commande juste avant Noël, un premier entretien, un deuil. */
  const lAnDernier = () => {
    le("2025-12-20");
    const chaudiere = client("Paul Martin"), fete = client("Léa Petit"), deuil = client("Dina Deuil"), autre = client("Hugo Roy");
    document(chaudiere, "Entretien de la chaudière", { regle: true });
    document(fete, "Buffet d'anniversaire", { regle: true });
    document(deuil, "Couronne pour des obsèques, entretien de la tombe", { operation: "biens", regle: true });
    document(autre, "Dépannage du ballon", { regle: true });
    const noel = C.noterUnAchat(pid, { nom: "Mina Leroy", email: "mina@exemple.fr" }, { source: "shopify", ref: "#1024", le: Date.now(), fini_le: null, montant: 3400, devise: "EUR", produits: [{ nom: "Bûche trois chocolats", nombre: 1 }] })!;
    return { chaudiere, fete, deuil, autre, noel: noel.id };
  };

  it("au bon moment seulement, avec la vraie raison ; ni un dépannage, ni un deuil", () => {
    lAnDernier();
    le("2026-11-10");
    expect(leBonMoment(pid).relances).toEqual([]);
    le("2026-12-01");
    const { relances } = leBonMoment(pid);
    expect(relances.map((r) => [r.nom, r.genre, r.fete ?? "", r.vise])).toEqual([["Paul Martin", "entretien", "", "2026-12-20"], ["Léa Petit", "evenement", "", "2026-12-20"], ["Mina Leroy", "fete", "noel", "2026-12-25"]]);
    fr(() => {
      expect(raisonDe(relances[0])).toBe("Prestation du 20 décembre 2025 : « Entretien de la chaudière ». Cela fera un an le 20 décembre.");
      expect(raisonDe(relances[2])).toBe("Commande du 20 décembre 2025 : « Bûche trois chocolats ». Noël revient le 25 décembre.");
      expect(chosesAFaire(loadProject(pid), Date.now(), { max: 20 }).find((x) => x.cle === "relances")).toMatchObject({ onglet: "gestion?vue=clients", texte: expect.stringContaining("réécrire à 3 clients de l'an dernier (Paul Martin, Léa Petit, Mina Leroy)") });
    });
    expect(ceQuiBouge(threadFor(user, pid), pid, null).join("\n")).toContain("3 clients de l'an dernier à qui c'est le moment de réécrire : Paul Martin (Prestation du 20 décembre 2025");
    // Après l'événement et après la fête, il est trop tard ; l'entretien se rattrape un mois.
    le("2027-01-10");
    expect(noms(leBonMoment(pid).relances)).toEqual(["Paul Martin"]);
    le("2027-02-01");
    expect(leBonMoment(pid).relances).toEqual([]);
  });

  it("le mot est prêt dans la voix du professionnel, avec de quoi refuser ; une seule fois par an ; « pas cette fois » aussi", () => {
    const x = lAnDernier();
    le("2026-12-01");
    const m = fr(() => preparerLeMot(pid, x.chaudiere, "relance"));
    expect(m).toMatchObject({ pour: "relance", nom: "Paul Martin", objet: "Bientôt un an : Entretien de la chaudière" });
    expect(m.texte).toBe("Bonjour Paul Martin,\n\nLa dernière fois, c'était le 20 décembre 2025 : « Entretien de la chaudière ». Cela fera bientôt un an.\n\nSouhaitez-vous que nous fixions la prochaine date ? Dites-moi les jours qui vous arrangent.\n\n02 40 00 00 00\n\nSi vous ne souhaitez plus recevoir mes messages, dites-le-moi simplement.");
    expect(fr(() => preparerLeMot(pid, x.noel, "relance")).texte).toContain("Noël revient le 25 décembre. L'an dernier, vous aviez commandé « Bûche trois chocolats », le 20 décembre 2025.");
    expect(fr(() => preparerLeMot(pid, x.fete, "relance")).texte).toContain("Le 20 décembre 2025, vous m'aviez confié « Buffet d'anniversaire ». La date revient bientôt.\n\nSouhaitez-vous que nous en parlions dès maintenant ?");
    // Sans la phrase qui permet de refuser, une offre n'est pas montrée comme prête.
    expect(defautsDuMessage(pid, { pour: "relance", cibleId: x.chaudiere, texte: "Bonjour Paul, on refait l'entretien ?" }).join()).toContain("il manque la phrase qui permet de refuser");
    messageEnvoye(pid, m.id, { canal: "email" });
    C.ecarter(pid, x.fete, "relance");
    expect(noms(leBonMoment(pid).relances)).toEqual(["Mina Leroy"]);
    expect(() => fr(() => preparerLeMot(pid, x.chaudiere, "relance"))).toThrow(/Ce n'est plus le moment/);
  });

  it("jamais à qui refuse, à qui revient déjà, ni à qui n'a pas accepté d'offre par un moyen qu'il a", () => {
    const x = lAnDernier();
    le("2026-12-01");
    C.refuse(pid, x.chaudiere);
    passe("2026-12-12", "10:00", "Léa", "lea.petit@exemple.fr", "Rendez-vous");
    C.noterUnAchat(pid, { nom: "Mina Leroy", email: "mina@exemple.fr" }, { source: "shopify", ref: "#2048", le: Date.now(), fini_le: null, montant: 2000, devise: "EUR", produits: [{ nom: "Bougie", nombre: 1 }] });
    expect(leBonMoment(pid).relances).toEqual([]);
    C.leverLeRefus(pid, x.chaudiere);
    expect(noms(leBonMoment(pid).relances)).toEqual(["Paul Martin"]);
    // Son accord ne vaut que pour le SMS, et l'on n'a pas son numéro : il n'y a pas de moyen permis.
    C.noterAccord(pid, x.chaudiere, { le: Date.parse("2026-01-01"), source: "écrit", moyens: ["sms"] });
    expect(leBonMoment(pid).relances).toEqual([]);
  });
});

describe("SINA lit la même chose et note ce qu'il lui dit", () => {
  const ctx = () => ({ user, projectId: pid, conversationId: threadFor(user, pid), runId: id(), natif: true, attachment: () => null }) as any;
  const outil = (nom: string, args: object) => fr(async () => { const t = getTool(nom)!; return t.run(ctx(), t.args.parse(args)); });
  it("la personne avec son histoire ; à qui écrire et pourquoi ; le lien d'avis vient de lui, jamais d'elle", async () => {
    const anne = client("Anne Roux");
    document(anne, "Rénovation du tableau", { regle: true });
    const vu = (await outil("gestion.lire", {})).data as any;
    expect(vu.avisADemander).toEqual([{ id: anne, nom: "Anne Roux", pourquoi: "Prestation du 3 novembre : « Rénovation du tableau »." }]);
    expect(vu.lienOuLaisserUnAvis).toContain("pas encore donné");
    const une = (await outil("gestion.lire", { id: anne })).data as any;
    expect(une.client).toMatchObject({ nom: "Anne Roux", origine: "travail fait et réglé", dernierContact: "03/11/2025" });
    expect(une.histoire.map((h: any) => [h.le, h.quoi.split(" :")[0].split(" F-")[0]])).toEqual([["03/11/2025", "Règlement reçu"], ["03/11/2025", "Facture"]]);
    // Un lien qu'il n'a pas écrit est refusé ; collé par lui, il est gardé une fois pour toutes.
    expect(await outil("carnet.noter", { lienAvis: LIEN })).toMatchObject({ ok: false, internal: true });
    const cid = threadFor(user, pid);
    addMessage(cid, "user", { text: `Voilà le lien : ${LIEN}` }, null as any);
    expect(await outil("carnet.noter", { lienAvis: LIEN })).toMatchObject({ ok: true, summary: "Le lien où l'on te laisse un avis est gardé.", data: { lienAvis: LIEN } });
    const pret = await outil("message.preparer", { pour: "avis", id: anne, objet: "Votre avis", texte: "Bonjour Anne, votre avis nous aiderait beaucoup.\n\nYann" });
    expect((pret.data as any).messagePret.texte).toBe(`Bonjour Anne, votre avis nous aiderait beaucoup.\n\nYann\n\nPour laisser votre avis : ${LIEN}`);
    expect((await outil("carnet.noter", { id: anne, avisRecu: true, nePlusContacter: true })).summary).toBe("Anne Roux a laissé un avis : noté. Anne Roux ne recevra plus de messages.");
    expect((await outil("message.preparer", { pour: "client", id: anne, objet: "Bonjour", texte: "Bonjour Anne, tout va bien ?" })).summary).toContain("a demandé à ne plus être contactée");
    expect(getTool("carnet.noter")!.args.safeParse({ id: anne }).success).toBe(false);
  });
});

describe("la route du carnet", () => {
  const poster = async (corps: object) => { const r = await POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }), { params: Promise.resolve({ id: pid }) } as never); return { status: r.status, json: await r.json() as any }; };
  const lire = async (q = "") => { const r = await GET(new Request(`http://localhost/x${q}`), { params: Promise.resolve({ id: pid }) } as never); return { status: r.status, json: await r.json() as any }; };
  it("le lien vérifié, un message d'un geste, « Ne plus contacter » et « A laissé un avis », chacun se reprend", async () => {
    const anne = client("Anne Roux");
    document(anne, "Rénovation du tableau", { regle: true });
    expect((await lire()).json).toMatchObject({ lienAvis: null, avis: [{ ficheId: anne, message: null }], relances: [], envoiGeste: true });
    expect(await poster({ action: "lien", lien: "https://exemple.fr" })).toMatchObject({ status: 400, json: { error: expect.stringContaining("Ce n'est pas un lien d'avis Google") } });
    expect((await poster({ action: "lien", lien: "g.page/r/CXyz" })).json.lienAvis).toBe(LIEN);
    const m = await poster({ action: "preparer", client: anne, quoi: "avis" });
    expect(m.json).toMatchObject({ message: { nom: "Anne Roux", texte: expect.stringContaining(LIEN) }, avis: [{ message: { id: m.json.message.id } }] });
    await poster({ action: "contact", client: anne, refuse: true });
    expect(lecture(pid).clients[0].refus).toBe("2025-11-03");
    expect((await lire()).json.avis).toEqual([]);
    await poster({ action: "contact", client: anne, refuse: false });
    await poster({ action: "avis-recu", client: anne, recu: true });
    expect(lecture(pid).clients[0]).toMatchObject({ avisRecu: "2025-11-03" });
    await poster({ action: "avis-recu", client: anne, recu: false });
    expect((await poster({ action: "laisser", client: anne, quoi: "avis", laisse: true })).json.avis).toEqual([]);
    expect((await poster({ action: "laisser", client: anne, quoi: "avis", laisse: false })).json.avis).toHaveLength(1);
    expect((await lire(`?client=${anne}`)).json.histoire[0]).toMatchObject({ sorte: expect.any(String), jour: "2025-11-03" });
    expect((await lire("?client=personne")).status).toBe(404);
    expect((await poster({ action: "contact", client: "personne", refuse: true })).status).toBe(404);
    expect((await poster({ action: "avis-recu", client: anne })).status).toBe(400);
  });
});

describe("les métiers qui ne demandent pas d'avis", () => {
  const metier = (nom: string) => saveServices(pid, { ...loadProject(pid).services, services: [{ name: nom, description: nom, source: "client" }] } as never);
  it("un kinésithérapeute, une infirmière, un dentiste : jamais proposé, jamais écrit, et la raison est dite ; un ostéopathe garde le geste", async () => {
    const lea = client("Léa Morvan"); le("2025-11-03"); document(lea, "Séance", { regle: true }); C.garderLeLienDAvis(pid, LIEN); le("2025-11-06");
    metier("Ostéopathie, séance d'une heure");
    expect(avisInterdits(pid)).toBeNull();
    expect(noms(fr(() => leBonMoment(pid)).avis)).toEqual(["Léa Morvan"]);
    for (const m of ["Cabinet de kinésithérapie", "Soins infirmiers à domicile, infirmière libérale", "Chirurgien-dentiste"]) {
      metier(m);
      expect(fr(() => avisInterdits(pid)), m).toContain("le code de déontologie interdit");
      expect(fr(() => leBonMoment(pid)).avis, m).toEqual([]);
      expect(fr(() => aQuiEcrire(pid)), m).toMatchObject({ avis: [], sansAvis: expect.stringContaining("témoignages") });
      expect(fr(() => defautsDuMessage(pid, { pour: "avis", cibleId: lea, texte: `Bonjour, votre avis : ${LIEN}` })), m).toEqual([expect.stringMatching(/^pas de demande d'avis : dans les métiers de la santé/)]);
      expect(() => fr(() => preparerLeMot(pid, lea, "avis")), m).toThrow("Pas de demande d'avis");
    }
    const cid = threadFor(user, pid), ctx = { user, projectId: pid, conversationId: cid, runId: id(), natif: true } as never, outil = (nom: string, a: object) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(a)) as any; });
    expect((await outil("gestion.lire", {})).data.pasDeDemandeDAvis).toContain("témoignages");
    expect(await outil("carnet.noter", { lienAvis: LIEN })).toMatchObject({ ok: false, internal: true, hint: expect.stringContaining("google.avis") });
    const { demandesDuProjet } = await import("@/lib/demandes-du-projet");
    expect(fr(() => demandesDuProjet(user, loadProject(pid))).demandes.map((d) => d.id)).not.toContain("demander-un-avis");
  });
});
