import { describe, expect, it } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { one, run } from "@/lib/db";
import { agendaOf, avecRendezVous, creerAgenda, lienRdv, minutes, pageRdv } from "@/lib/agenda";
import { loadProject, saveServices } from "@/lib/projects";
import { emptyServiceProfile } from "@/lib/project-types";
import { readPrestations, savePrestations } from "@/lib/contenus/prestations";
import { listBookings, ouvrirAgenda, proCreate, proMove, rdvOverview, setRdvLive } from "@/lib/rendez-vous";
import { availability, cancelAppointment, createAppointment, me, moveAppointment } from "@/lib/salon/booking";
import { envoyerLesRappels } from "@/lib/rappels-rdv";
import { spaceVisible } from "@/lib/studio-nav";
import { lecture, modifier } from "@/lib/gestion/store";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, type Action } from "@/lib/gestion/modele";
import { ensureSiteTables } from "@/lib/sites/store";

const H = 3600_000;
/** Un jour de semaine, dans dix jours ou un peu plus : toujours ouvert dans nos horaires d'essai. */
const mardi = (() => { const d = new Date(Date.now() + 10 * 24 * H); while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
async function services() {
  const pid = project(await account()) as string;
  run("UPDATE projects SET business_type='services', archived=0 WHERE id=?", pid);
  saveServices(pid, { ...emptyServiceProfile(), address: "3 rue de Test, 64000 Pau", email: "pro@example.invalid", contactMode: "quote", services: [
    { name: "Révision", description: "Contrôle complet", price: "45 €", duration: "1 h" },
    { name: "Visite", description: "", price: "sur devis" },
  ] });
  return pid;
}
async function ouvert(pid?: string) {
  pid ??= await services();
  ouvrirAgenda(pid);
  const p = readPrestations(pid)!;
  savePrestations(pid, { services: p.services.map((s) => ({ id: s.id, name: s.name, short: s.short, duration: s.duration ?? 30, price: s.price, priceFrom: s.priceFrom })), hours: { mon: "09:00-12:00", tue: "09:00-12:00", wed: "09:00-12:00", thu: "09:00-12:00", fri: "09:00-12:00" } });
  setRdvLive(pid, true);
  return pid;
}
const client = (x = {}) => ({ service: "revision", staff: "any", date: mardi, time: "10:00", firstName: "Client", lastName: "Fictif", email: "un@example.invalid", phone: "06 00 00 00 00", terms: true, ...x });

describe("l'agenda du Studio, sans thème de réservation", () => {
  it("reprend les prestations sans rien inventer et ne s'ouvre pas sans horaires", async () => {
    const pid = await services();
    expect(rdvOverview(pid, mardi, mardi).kind).toBeNull();
    expect(creerAgenda(pid)).toEqual(creerAgenda(pid));
    const p = readPrestations(pid)!;
    expect(p.origine).toBe("studio");
    expect(p.services.map((s) => [s.name, s.duration, s.price])).toEqual([["Révision", 60, 45], ["Visite", null, null]]);
    expect(p.open).toBe(false);
    expect(() => setRdvLive(pid, true)).toThrow(/horaires/);
    expect(lienRdv(pid)).toBeNull();
    expect([minutes("1 h 30"), minutes("45 min"), minutes("2h"), minutes("environ une heure")]).toEqual([90, 45, 120, null]);
  });
  it("ouvre la page, relie le site et le retire à la fermeture", async () => {
    const pid = await ouvert();
    expect(loadProject(pid).services).toMatchObject({ bookingUrl: pageRdv(pid), contactMode: "quote", contactModes: ["quote", "booking"] });
    const html = avecRendezVous("<footer>x</footer>", lienRdv(pid));
    expect(html).toContain("Prendre rendez-vous");
    expect(avecRendezVous(html, lienRdv(pid))).toBe(html);
    setRdvLive(pid, false);
    expect(loadProject(pid).services!.bookingUrl).toBe("");
    expect(avecRendezVous("<footer>x</footer>", lienRdv(pid))).toBe("<footer>x</footer>");
    expect(() => createAppointment(pid, client())).toThrow("not_live");
  });
  it("deux réservations au même moment : une seule passe, même quand elles se chevauchent", async () => {
    const pid = await ouvert();
    const a = createAppointment(pid, client());
    expect(() => createAppointment(pid, client({ email: "deux@example.invalid" }))).toThrow("unavailable");
    expect(() => createAppointment(pid, client({ email: "deux@example.invalid", time: "09:30" }))).toThrow("unavailable");
    const libres = () => availability(pid, { date: mardi, service: "revision" }).slots.filter((s) => s.available).map((s) => s.time);
    expect(libres()).toEqual(["09:00", "11:00"]);
    expect(moveAppointment(pid, a.clientToken!, a.appointment.number, { date: mardi, time: "11:00" }).time).toBe("11:00");
    expect(libres()).toEqual(["09:00", "09:30", "10:00"]);
    expect(cancelAppointment(pid, a.clientToken!, a.appointment.number).status).toBe("canceled");
    expect(libres()).toContain("11:00");
    expect(me(pid, a.clientToken!).past).toHaveLength(1);
  });
  it("respecte les fermetures et le changement concurrent des règles", async () => {
    const pid = await ouvert();
    savePrestations(pid, { closures: mardi });
    expect(availability(pid, { date: mardi, service: "revision" }).status).toBe("closed");
    expect(() => createAppointment(pid, client())).toThrow();
    expect(agendaOf(pid)!.version).toBeGreaterThan(2);
  });
  it("un client au téléphone, sans e-mail, n'est jamais confondu avec un autre", async () => {
    const pid = await ouvert();
    const base = { service: "revision", date: mardi, lastName: "", email: "", phone: "06 11 11 11 11" };
    const n = proCreate(pid, "salon", { ...base, time: "09:00", firstName: "Premier" });
    proCreate(pid, "salon", { ...base, time: "10:00", firstName: "Second", phone: "06 22 22 22 22" });
    expect(listBookings(pid, "salon", mardi, mardi).map((b) => [b.client.name, b.client.email])).toEqual([["Premier", ""], ["Second", ""]]);
    proMove(pid, "salon", n, { date: mardi, time: "11:00" });
    expect(() => proCreate(pid, "salon", { ...base, time: "09:00", firstName: "Sans rien", phone: "" })).toThrow("invalid");
    expect(one<{ n: number }>("SELECT COUNT(DISTINCT client_id) n FROM salon_appointments WHERE project_id=?", pid)!.n).toBe(2);
  });
});

describe("le rappel de la veille", () => {
  it("part une seule fois, la veille, aux heures de bureau, jamais pour un rendez-vous annulé ou sans e-mail", async () => {
    const pid = await ouvert(), envois: string[] = [];
    const a = createAppointment(pid, client({ time: "09:00" }));
    const b = createAppointment(pid, client({ time: "10:00", email: "annule@example.invalid" }));
    proCreate(pid, "salon", { service: "revision", date: mardi, time: "11:00", firstName: "Téléphone", lastName: "", email: "", phone: "06 00 00 00 01" });
    cancelAppointment(pid, b.clientToken!, b.appointment.number);
    const veille = Date.parse(`${mardi}T10:00:00Z`) - 24 * H;
    const envoyer = async (m: { to: string; text: string }) => { envois.push(m.to); expect(m.text).toContain("Révision"); return undefined; };
    expect(await envoyerLesRappels(veille, envoyer as never, false)).toBe(0);
    expect(await envoyerLesRappels(veille - 24 * H, envoyer as never, true)).toBe(0);
    expect(await envoyerLesRappels(veille - 6 * H, envoyer as never, true)).toBe(0);
    await envoyerLesRappels(veille, envoyer as never, true);
    await envoyerLesRappels(veille + H, envoyer as never, true);
    expect(envois).toEqual([a.appointment.email]);
    expect(rdvOverview(pid, mardi, mardi)).toMatchObject({ rappels: [{ etat: "envoye", date: mardi }] });
  });
});

describe("l'onglet et la gestion", () => {
  it("ne se montre qu'à ceux qui en ont l'usage", () => {
    expect(spaceVisible("rendez-vous", { business: "products", direction: "souple" })).toBe(false);
    expect(spaceVisible("rendez-vous", { business: "services", direction: null, contactModes: ["quote", "booking"] })).toBe(true);
  });
  it("une demande reçue devient un client et un devis, une seule fois, avec les prestations proposées", async () => {
    const pid = await services();
    ensureSiteTables();
    run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?)", "dem-1-" + pid, pid, "p", "x.example", "/contact", JSON.stringify({ name: "Nadia Fictive", phone: "06 33 33 33 33", ville: "Pau", message: "Bonjour, refaire l'éclairage du salon. Merci !" }), "nadia@example.invalid", Date.now(), "queued", "devis");
    const faire = (devis: boolean, demande = "dem-1-" + pid) => modifier(pid, action.parse({ op: "demande", id: demande, version: 0, devis } satisfies Action));
    const cle = faire(true);
    expect(faire(true)).toEqual(cle);
    faire(false);
    const g = lecture(pid);
    expect(g.clients).toHaveLength(1);
    expect(g.clients[0].valeur).toMatchObject({ nom: "Nadia Fictive", email: "nadia@example.invalid", adresse: "Pau" });
    expect(g.documents).toHaveLength(1);
    expect(g.documents[0].valeur).toMatchObject({ type: "devis", numero: "", date: jour(), objet: "Refaire l'éclairage du salon", client: { nom: "Nadia Fictive" } });
    expect(g.produits).toEqual([expect.objectContaining({ nom: "Révision", prix: 4500, service: true }), expect.objectContaining({ nom: "Visite", prix: 0 })]);
    expect(() => faire(true, "inconnue")).toThrow(/introuvable/);
  });
});

describe("chacun est prévenu", () => {
  it("le client par e-mail quand le professionnel change le rendez-vous, le professionnel dans son Studio quand c'est le client", async () => {
    const { prevenirLeClient, prevenirLeProfessionnel } = await import("@/lib/rdv-messages");
    const { proCancel } = await import("@/lib/rendez-vous");
    const pid = await ouvert(), a = createAppointment(pid, client()).appointment, textes: string[] = [];
    const envoyer = (async (m: { to: string; text: string }) => { textes.push(`${m.to} ${m.text}`); }) as never;
    prevenirLeProfessionnel(pid, a, "nouveau");
    expect(one<{ title: string; body: string }>("SELECT title, body FROM notifications WHERE project_id=? ORDER BY created_at DESC", pid)).toMatchObject({ title: "Nouveau rendez-vous", body: expect.stringContaining("Client Fictif · Révision") });
    expect(lecture(pid).clients.map((c) => c.valeur.nom)).toEqual(["Client Fictif"]);
    proMove(pid, "salon", a.number, { date: mardi, time: "11:00" });
    expect(await prevenirLeClient(pid, "salon", a.number, "deplace", envoyer, false)).toBe("non-regle");
    expect(await prevenirLeClient(pid, "salon", a.number, "deplace", envoyer, true)).toBe("envoye");
    proCancel(pid, "salon", a.number);
    expect(await prevenirLeClient(pid, "salon", a.number, "annule", envoyer, true)).toBe("envoye");
    expect(textes).toHaveLength(2);
    expect(textes[0]).toMatch(/un@example\.invalid[\s\S]*11h00/);
    expect(textes[1]).toContain("est annulé");
  });
});

describe("une prestation ajoutée dans son activité", () => {
  it("se réserve aussi quand sa durée est écrite ; sinon l'écran propose de l'ajouter ; retirée de l'agenda, elle n'y revient pas toute seule", async () => {
    const { pasReservables } = await import("@/lib/agenda"), pid = await ouvert(), ajouter = (x: object) => { const s = loadProject(pid).services; saveServices(pid, { ...s, services: [...s.services, x as never] }); };
    const noms = () => readPrestations(pid)!.services.map((s) => s.name);
    ajouter({ name: "Pose d'une borne", description: "Borne de recharge", price: "890 €", duration: "3 h" });
    expect(readPrestations(pid)!.services.find((s) => s.name === "Pose d'une borne")).toMatchObject({ duration: 180, price: 890, short: "Borne de recharge" });
    ajouter({ name: "Devis sur place", description: "", price: "", duration: "" });
    expect(noms()).not.toContain("Devis sur place");
    expect(pasReservables(pid)).toEqual([{ name: "Devis sur place", short: "", duration: null, price: null, priceFrom: false }]);
    // Il ne veut plus qu'on la réserve : elle reste dans son activité, et ne revient pas ici au prochain enregistrement.
    const p = readPrestations(pid)!;
    savePrestations(pid, { services: p.services.filter((s) => s.name !== "Pose d'une borne").map((s) => ({ id: s.id, name: s.name, short: s.short, duration: s.duration ?? 30, price: s.price, priceFrom: s.priceFrom })), hours: p.hours, closures: p.closures });
    const s = loadProject(pid).services; saveServices(pid, { ...s, phone: "05 59 00 00 01" });
    expect(noms()).not.toContain("Pose d'une borne");
    expect(pasReservables(pid).map((x) => x.name)).toEqual(["Pose d'une borne", "Devis sur place"]);
  });
});

describe("les réservations fermées", () => {
  it("un rendez-vous déjà pris se retrouve et s'annule ; rien de nouveau ne se prend, et la page le dit", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server"), Page = (await import("@/app/rdv/[projectId]/page")).default, { GET, POST } = await import("@/app/api/public/salon/[projectId]/[[...path]]/route");
    const page = async (projectId: string) => renderToStaticMarkup((await Page({ params: Promise.resolve({ projectId }) })) as never);
    const pid = await ouvert(), jamais = await ouvert(), { appointment, clientToken } = createAppointment(pid, client()), path = (...x: string[]) => ({ params: Promise.resolve({ projectId: pid, path: x }) }) as never, jeton = { "x-client-token": clientToken!, "content-type": "application/json" };
    setRdvLive(pid, false); setRdvLive(jamais, false);
    expect((await (await GET(new Request("http://studio.test/x", { headers: jeton }), path("me"))).json()).upcoming[0].number).toBe(appointment.number);
    const geste = (quoi: string, corps: object) => POST(new Request("http://studio.test/x", { method: "POST", headers: jeton, body: JSON.stringify(corps) }), path("appointments", appointment.number, quoi));
    expect((await geste("move", { date: mardi, time: "11:00" })).status).toBe(403);
    expect((await (await geste("cancel", {})).json()).appointment.status).toBe("canceled");
    expect(() => createAppointment(pid, client({ time: "11:00" }))).toThrow("not_live");
    const html = await page(pid);
    expect(html).toContain("Les réservations en ligne sont fermées pour le moment.");
    expect(html).not.toContain("De quoi avez-vous besoin");
    // Une page qui n'a jamais servi à personne reste introuvable.
    await expect(page(jamais)).rejects.toThrow();
    setRdvLive(pid, true);
    expect(await page(pid)).toContain("De quoi avez-vous besoin");
  });
});

describe("« recevoir les nouvelles », coché en réservant", () => {
  it("se lit dans le carnet du professionnel, se retire quand la personne le décoche, et ne touche pas ce qu'il a noté lui-même", async () => {
    const { prevenirLeProfessionnel } = await import("@/lib/rdv-messages"), { accordParLaPersonne, noterAccord, refuse } = await import("@/lib/suivi/carnet");
    const pid = await ouvert(), offres = () => lecture(pid).clients[0].valeur.offres;
    prevenirLeProfessionnel(pid, createAppointment(pid, client()).appointment, "nouveau");
    expect(offres()).toMatchObject({ courriel: false });
    prevenirLeProfessionnel(pid, createAppointment(pid, client({ time: "11:00", newsletter: true })).appointment, "nouveau");
    expect(offres()).toMatchObject({ courriel: true, sms: false, telephone: false, source: "case cochée en réservant sur le site" });
    const qui = { email: "un@example.invalid" }, fid = lecture(pid).clients[0].id;
    accordParLaPersonne(pid, qui, false, "espace client du site");
    expect(offres()).toMatchObject({ courriel: false });
    // Son accord écrit pour être appelé reste : elle n'a décoché que la lettre.
    noterAccord(pid, fid, { le: Date.now() - 1000, source: "bon signé", moyens: ["courriel", "telephone"] });
    accordParLaPersonne(pid, qui, false, "espace client du site");
    expect(offres()).toMatchObject({ courriel: false, telephone: true, source: "bon signé" });
    // « Ne plus me contacter » l'emporte sur une case cochée ensuite.
    refuse(pid, fid); accordParLaPersonne(pid, qui, true, "espace client du site");
    expect(offres()).toMatchObject({ courriel: false });
  });
});

describe("le catalogue et les documents", () => {
  it("un prix changé au catalogue vaut pour les prochains devis, jamais pour une facture émise", async () => {
    const pid = await services();
    const faire = (a: Action) => modifier(pid, action.parse(a));
    const e = lecture(pid).entreprise;
    faire({ op: "entreprise", id: pid, version: e.version, valeur: { ...e.valeur, nom: "Pro fictif", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test, 64000 Pau", factureTva: false, conditions: "Virement" } });
    const clientId = faire({ op: "client", id: "client-fictif-1", version: 0, valeur: { ...nouveauClient, nom: "Cliente", adresse: "1 rue de Test, 64000 Pau", telephone: "06 00 00 00 09" } });
    const doc = (n: string, prixHT: number) => faire({ op: "brouillon", id: "document-fictif-" + n, version: 0, valeur: { ...reglagesDocument, type: "facture", clientId, objet: "Révision", operation: "services", livraison: "", commande: "", execution: jour(), echeance: decalage(jour(), 30), notes: "", travail: nouveauTravail, lignes: [{ libelle: "Révision", milli: 1000, unite: "u", tva: 0, prixHT, remise: 0 }] } });
    const f = doc("1", lecture(pid).produits[0].prix);
    faire({ op: "emettre", id: f, version: 1 });
    const avant = JSON.stringify(lecture(pid).documents.find((d) => d.id === f)!.valeur);
    const s = loadProject(pid).services!;
    saveServices(pid, { ...s, services: s.services.map((x) => ({ ...x, price: x.price === "45 €" ? "52 €" : x.price })) });
    expect(lecture(pid).produits[0].prix).toBe(5200);
    expect(JSON.stringify(lecture(pid).documents.find((d) => d.id === f)!.valeur)).toBe(avant);
    expect(JSON.parse(avant).lignes[0].prixHT).toBe(4500);
    expect(() => faire({ op: "brouillon", id: f, version: 2, valeur: { ...JSON.parse(avant), clientId } as never })).toThrow();
  });
});

describe("le site monté par SINA", () => {
  it("porte « Prendre rendez-vous » dans son pied de page quand l'agenda est ouvert, et seulement là", async () => {
    process.env.STUDIO_SYNA_AGENT = "1";
    const S = await import("@/lib/syna-agent/custom-theme/theme");
    const { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render");
    const pid = await services();
    const vide = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
    const t = S.applyStructure(vide as never, [
      { op: "page", key: "accueil", label: "Accueil" },
      { op: "add", page: "accueil", section: "tn-ouverture" },
      { op: "shell", slot: "header", section: "tn-entete" },
      { op: "shell", slot: "footer", section: "tn-pied" },
    ] as never);
    const rendu = () => renderCustomTheme(loadProject(pid), t, { embed: true });
    const lien = `/rdv/${pid}`;
    expect(rendu()).not.toContain(lien);
    await ouvert(pid);
    const html = rendu();
    expect(html.split(lien).length - 1).toBe(1);
    expect(html.indexOf(lien)).toBeLessThan(html.lastIndexOf("</footer>"));
    expect(html.indexOf(lien)).toBeGreaterThan(html.lastIndexOf("<footer"));
    // Le site qui part en ligne le porte aussi, pas seulement l'aperçu.
    S.saveCustomTheme(pid, t);
    const { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install");
    const pieds = Object.values(customThemeExport(pid).spec.customSections).filter((x) => x.liquid.includes("</footer>"));
    expect(pieds.length).toBeGreaterThan(0);
    for (const x of pieds) expect(x.liquid).toContain(lien);
  });
  it("ses boutons « Prendre rendez-vous » mènent à l'agenda ouvert ; un lien choisi par le client et le menu restent", async () => {
    const { boutonsVersAgenda } = await import("@/lib/agenda");
    const url = "https://studio.test/rdv/p1";
    const bouton = `<a class="tn-bt" href="#" onclick="return false" data-go="reservation"><span>Prendre rendez-vous</span></a>`;
    const r = boutonsVersAgenda(bouton, url);
    expect(r).toContain(`href="${url}"`); expect(r).not.toContain("data-go"); expect(r).toContain("<span>Prendre rendez-vous</span>");
    expect(boutonsVersAgenda(`<a class="tn-bt" href="{{ routes.root_url }}pages/reservation">Réserver un créneau</a>`, url)).toContain(url);
    for (const reste of [`<a href="#" data-go="reservation">Rendez-vous</a>`, `<a class="tn-bt" href="https://ailleurs.test">Prendre rendez-vous</a>`, `<a class="tn-bt" href="tel:0400000000">Réserver par téléphone</a>`, `<a class="tn-bt" href="#" data-go="devis">Demander un devis</a>`, `<a class="tn-bt" href="#">Annuler mon rendez-vous</a>`]) expect(boutonsVersAgenda(reste, url)).toBe(reste);
    expect(boutonsVersAgenda(bouton, null)).toBe(bouton);
  });
  it("une prestation sans description n'empêche pas d'ouvrir l'agenda", async () => {
    const { creerAgenda } = await import("@/lib/agenda");
    const pid = await services(), p = loadProject(pid);
    const { run } = await import("@/lib/db");
    run("UPDATE projects SET business_json=? WHERE id=?", JSON.stringify({ ...p.services, services: [{ name: "Révision" }] }), pid);
    expect(creerAgenda(pid).section.block_order).toContain("service-revision");
  });
});
