/**
 * LES DEMANDES, JUSQU'À LA RÉPONSE (23 décembre 2026, engagement 7). Une urgence se dit dans l'alerte et dans le titre de l'e-mail ; la réponse prête
 * reprend ce que la personne a demandé, dit ce que le professionnel a vraiment donné, et laisse à compléter ce qu'il est seul à savoir ; avec un
 * trou, elle ne part pas ; envoyée, elle est gardée et la demande est traitée. Sans IA, sans envoi réel.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
import { account, project } from "./conversation209-fixtures";
import { all, id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices } from "@/lib/projects";
import { setSetting } from "@/lib/settings";
import { buildNotification } from "@/lib/sites/notify";
import { enregistrerLaDemande, siteRequests } from "@/lib/sites/requests";
import { numeroDit, trousDe } from "@/lib/suivi/liens-envoi";
import { trierDemande } from "@/lib/suivi/demandes";
import { reponsePrete } from "@/lib/suivi/mots-prets";
import { messagesPrets } from "@/lib/suivi/messages";
import { POST as messages } from "@/app/api/projects/[id]/messages/route";
import { GET as demandes } from "@/app/api/projects/[id]/site-publication/route";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
let user: any, pid = "";
beforeEach(async () => { user = await account(); state.user = { ...user, role: "client" }; pid = project(user, "services") as string; return () => setSetting("suivi.demandes", null); });
const FUITE = { name: "Mina Leroy", email: "mina@exemple.fr", phone: "06 11 22 33 44", body: "Bonjour, j'ai une fuite sous l'évier, au plus vite svp." };
const recevoir = (fields: Record<string, string>, genre?: "devis" | "contact") => enregistrerLaDemande(pid, { publicationId: "p", hostname: "essai.test", page: "/contact", fields, email: fields.email ?? "", ipHash: null, ...(genre ? { genre } : {}) }).id;
const pro = (plus: object = {}) => { run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Atelier Nuance", fonts: { heading: "lora_n4", body: "inter_n4" } }), pid); saveServices(pid, { ...loadProject(pid).services, phone: "02 40 00 00 00", hours: "du mardi au samedi, 9 h à 18 h", area: "Nantes et alentours", services: [{ key: "coupe", name: "Coupe et couleur", description: "", price: "85 €", duration: "2 h" }], ...plus } as never); };

describe("une urgence le prévient tout de suite", () => {
  it("l'alerte et le titre de l'e-mail la disent, avec le mot et le numéro à rappeler ; une demande ordinaire, non", () => {
    recevoir(FUITE);
    recevoir({ name: "Paul", email: "paul@exemple.fr", body: "Bonjour, merci pour votre travail." });
    const alertes = all<{ title: string; body: string; level: string }>("SELECT title, body, level FROM notifications WHERE project_id=? ORDER BY rowid", pid);
    expect(alertes[0]).toMatchObject({ title: "Urgent : une demande vient d'arriver", level: "warning", body: expect.stringMatching(/^Mina Leroy, 06 11 22 33 44 : Bonjour, j'ai une fuite/) });
    expect(alertes[1]).toMatchObject({ title: "Une demande vient d'arriver", level: "info" });
    const rang = (fields: object, kind = "contact") => buildNotification({ id: "r", project_id: pid, hostname: "essai.test", page: "/contact", fields: JSON.stringify(fields), email: null, created_at: now(), kind }, "pro@exemple.fr", "o");
    const urgent = rang(FUITE);
    expect(urgent.subject).toMatch(/^Urgent : nouveau message de Mina Leroy — /);
    expect(urgent.text).toContain("Pourquoi c'est urgent : le message dit « fuite » ; à rappeler au 06 11 22 33 44");
    expect(urgent.headers).toMatchObject({ Importance: "high" });
    expect(rang(FUITE, "devis").subject).toMatch(/^Urgent : nouvelle demande de devis de Mina Leroy/);
    const ordinaire = rang({ name: "Paul", body: "Bonjour, un renseignement." });
    expect(ordinaire.subject).toMatch(/^Nouveau message de Paul — /);
    expect(ordinaire.text).not.toContain("urgent");
    expect(ordinaire.headers).not.toHaveProperty("Importance");
    // Le tri fermé dans les réglages, plus rien n'est dit urgent.
    setSetting("suivi.demandes", "0");
    expect(rang(FUITE).subject).toMatch(/^Nouveau message/);
  });
});

describe("la réponse prête", () => {
  const lire = (fields: Record<string, string>, kind?: "contact" | "devis") => fr(() => reponsePrete(pid, { fields, kind }));
  it("reprend la prestation, la date en toutes lettres et le lieu ; donne son prix et ses horaires ; laisse la date à confirmer", () => {
    pro();
    const m = lire({ prenom: "Julie", nom: "Martin", email: "j@exemple.fr", prestation: "Coupe et couleur", jour: "2027-01-16", heure: "14:30", ville: "Nantes", body: "Je voudrais un rendez-vous." });
    expect(m.objet).toBe("Votre demande : Coupe et couleur");
    expect(m.texte).toBe("Bonjour Julie,\n\nMerci pour votre message. J'ai bien noté :\n- Votre demande : Coupe et couleur\n- Date souhaitée : samedi 16 janvier 2027, 14 h 30\n- Lieu : Nantes\n\nPour cette date : [À compléter : c'est possible, ou un autre créneau à proposer].\nNos horaires : du mardi au samedi, 9 h à 18 h.\nLe tarif : 85 €, 2 h.\n\nBien à vous,\nAtelier Nuance\n02 40 00 00 00");
    expect(trousDe(m.texte)).toEqual(["c'est possible, ou un autre créneau à proposer"]);
  });

  it("avec son agenda ouvert, le lien pour réserver remplace le trou ; une question sur ses horaires est déjà répondue", () => {
    pro({ bookingUrl: "https://studio.test/rdv/abc" });
    const rdv = lire({ name: "Luc", email: "l@exemple.fr", body: "Je voudrais prendre rendez-vous." });
    expect(rdv.texte).toContain("Vous pouvez choisir votre créneau ici : https://studio.test/rdv/abc");
    expect(trousDe(rdv.texte)).toEqual([]);
    const horaires = lire({ name: "Luc", email: "l@exemple.fr", body: "Bonjour, quels sont vos horaires ?" });
    expect(horaires.texte).toContain("Nos horaires : du mardi au samedi, 9 h à 18 h.");
    expect(trousDe(horaires.texte)).toEqual([]);
    // Deux questions : le Studio en connaît une, il lui laisse l'autre.
    const deux = lire({ name: "Luc", email: "l@exemple.fr", body: "Quels sont vos horaires ? Et peut-on venir avec un chien ?" });
    expect(trousDe(deux.texte)).toEqual(["le reste de votre réponse"]);
  });

  it("urgence, devis, message sans question : ce qu'il est seul à savoir reste à compléter, jamais inventé", async () => {
    pro();
    const u = lire(FUITE);
    expect(u.texte).toContain("J'ai bien compris que c'est urgent : [À compléter : quand vous pouvez intervenir ou rappeler].\nVous pouvez me joindre tout de suite au 02 40 00 00 00.");
    const d = lire({ name: "Paul", email: "p@exemple.fr", body: "Bonjour, je voudrais un devis pour refaire ma salle de bains." }, "devis");
    expect(d.texte).toContain("Merci pour votre message au sujet de « Refaire ma salle de bains ».");
    expect(trousDe(d.texte)).toEqual(["dimensions, photos, adresse… ce qu'il vous faut pour chiffrer"]);
    expect(trousDe(lire({ name: "Paul", email: "p@exemple.fr", body: "Bravo pour votre travail." }).texte)).toEqual(["votre réponse"]);
    // Rien de connu de l'entreprise : ni téléphone, ni horaires, ni prix ne s'inventent.
    pid = project(await account(), "services") as string;
    expect(lire(FUITE).texte).toBe("Bonjour Mina,\n\nMerci pour votre message : « J'ai une fuite sous l'évier, au plus vite ».\n\nJ'ai bien compris que c'est urgent : [À compléter : quand vous pouvez intervenir ou rappeler].\n\nBien à vous,");
  });

  it("une question se redit avec ses mots, entiers ; la personne est appelée comme elle s'appelle", () => {
    pro();
    const redit = (name: string, body: string) => lire({ name, email: "x@exemple.fr", body }).texte.split("\n\n").slice(0, 2);
    expect(redit("Julie Morin", "Bonjour, le tapis rose est-il encore disponible ? Je voudrais l'offrir samedi.")).toEqual(["Bonjour Julie,", "Merci pour votre message : « Le tapis rose est-il encore disponible ? »"]);
    expect(redit("Studio Asana", "Ma commande est arrivée abîmée.")).toEqual(["Bonjour,", "Merci pour votre message : « Ma commande est arrivée abîmée »."]);
    expect(redit("MARTIN Julie", "x")[0]).toBe("Bonjour Julie,");
    expect(redit("Mme Roux", "x")[0]).toBe("Bonjour Madame Roux,");
  });

  it("dans la langue de ses clients ; ce qui reste à compléter est dit dans la sienne", () => {
    pro();
    run("UPDATE projects SET settings_json='{\"language\":\"en\"}' WHERE id=?", pid);
    const m = lire({ name: "Julie Martin", email: "j@exemple.fr", prestation: "Coupe et couleur", jour: "2027-01-16", body: "I would like un rendez-vous." });
    expect(m.texte).toMatch(/^Hello Julie,\n\nThank you for your message\. I have noted:\n- Your request: Coupe et couleur\n- Preferred date: Saturday,? 16 January 2027\n/);
    expect(m.texte).toContain("The price: 85 €, 2 h.");
    expect(m.texte).toContain("[À compléter : c'est possible, ou un autre créneau à proposer]");
  });
});

describe("elle part d'un geste, et le Studio s'en souvient", () => {
  const params = () => ({ params: Promise.resolve({ id: pid }) }) as never;
  const poster = async (corps: object) => { const r = await messages(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }), params()); return { status: r.status, json: await r.json() as any }; };
  it("l'écran reçoit la réponse prête ; envoyée, elle est gardée, la demande est traitée, et « Pas encore envoyé » la remet à traiter", async () => {
    pro();
    const q = recevoir(FUITE), vue = async () => ((await (await demandes(new Request("http://localhost/x"), params())).json()) as any).requests[0];
    const avant = await vue();
    expect(avant).toMatchObject({ tri: { case: "urgence" }, message: null, reponse: { objet: "Votre demande : J'ai une fuite sous l'évier, au plus vite" } });
    const texte = avant.reponse.texte.replace(/\[[^\]]+\]/, "je passe dans l'heure");
    const r = await poster({ action: "repondre", demande: q, objet: avant.reponse.objet, texte, canal: "sms" });
    expect(r.json.message).toMatchObject({ nom: "Mina Leroy", telephone: "06 11 22 33 44", canal: "sms", envoyeLe: expect.any(Number) });
    expect(siteRequests(pid)[0].handled_at).not.toBeNull();
    expect((await vue()).message).toMatchObject({ texte });
    await poster({ action: "pas-envoye", id: r.json.message.id });
    expect(siteRequests(pid)[0].handled_at).toBeNull();
    expect(messagesPrets(pid)).toHaveLength(1);
    expect((await poster({ action: "repondre", demande: id(), objet: "x", texte: "y", canal: "email" })).status).toBe(404);
  });

  it("la date souhaitée se lit en toutes lettres, le numéro par deux chiffres, et la raison du tri en entier", async () => {
    recevoir({ name: "Olivier", email: "o@exemple.fr", date: "2027-01-09", heure: "14:30", body: "Je voudrais prendre rendez-vous pour deux prises." });
    const [r] = ((await (await demandes(new Request("http://localhost/x"), params())).json()) as any).requests;
    expect(r.resume.quand).toBe("samedi 9 janvier 2027, 14 h 30");
    expect(r.tri.raison).toBe("le message parle de « prendre rendez-vous »");
    expect(fr(() => trierDemande({ body: "Je voudrais prendre un rendez-vous." })).raison).toContain("« prendre un rendez-vous »");
    expect(["0612345678", "+33612345678", "06 12 34 56 78", "+32 470 12 34 56"].map(numeroDit)).toEqual(["06 12 34 56 78", "+33 6 12 34 56 78", "06 12 34 56 78", "+32 470 12 34 56"]);
  });

  it("à l'écran, un trou arrête l'envoi et se montre ; le bouton ouvre la fiche déjà créée", () => {
    const ecran = readFileSync("src/components/studio/site-publication.tsx", "utf8");
    expect(ecran).toMatch(/if \(trous\.length\) \{ e\.preventDefault\(\); versLeTrou\(\);/);
    for (const k of ["email", "sms", "whatsapp"]) expect(ecran).toContain(`onClick={(e) => partir(e, "${k}")} data-geste="${k}"`);
    expect(ecran).toContain('t("Voir sa fiche client", "See the customer")');
    // Effacer emporte aussi la fiche née de cette seule demande : il le lit et le confirme avant.
    expect(ecran).toMatch(/if \(oui\) void act\("request-delete"/);
    expect(ecran).toContain("sa fiche quitte aussi vos clients");
  });
});
