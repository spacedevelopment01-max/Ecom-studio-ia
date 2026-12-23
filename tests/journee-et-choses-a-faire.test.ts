/**
 * LA JOURNÉE ENTIÈRE (22 décembre 2026) : ce que SINA a mis au calendrier et ce qu'il a daté lui-même dans l'onglet Publications
 * font une seule journée et un seul rappel ; les choses les plus utiles à faire viennent de son vrai projet, dans l'ordre de ce
 * qui se perd si on attend. Tout par le code : aucun appel à l'IA.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { formatInTimeZone } from "date-fns-tz";
import sharp from "sharp";
import { account, project } from "./conversation209-fixtures";
import { saveAsset } from "@/lib/library";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveBrand } from "@/lib/projects";
import { calendarDeps, publicationsDatees, remindDue } from "@/lib/syna-agent/calendar";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { debutDuJour, journeePrete, suiviDuProjet } from "@/lib/syna-agent/rendez-vous";
import { marquerPubliee } from "@/lib/social-v2/soi-meme";
import { ensureSiteTables } from "@/lib/sites/store";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const photos = new Map<string, string>();
const depart = async (genre: "products" | "services" = "products") => {
  const u = await account(), pid = project(u, genre) as string;
  const photo = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1080, height: 1080, channels: 3, background: "#C98A55" } }).png().toBuffer(), name: "photo.png", mime: "image/png", role: "original", origin: "upload" });
  photos.set(pid, photo.id);
  return { u, pid, p: () => loadProject(pid) };
};
const TZ = "Europe/Paris", ymdDe = (t: number) => formatInTimeZone(t, TZ, "yyyy-MM-dd");
/** Midi, heure de Paris, aujourd'hui : les heures du matin sont passées, celles du soir à venir. */
const midi = () => debutDuJour(ymdDe(now()), TZ) + 12 * 3_600_000;
/** Chaque publication d'essai a son accroche et sa vraie photo : rien ne la retient, sauf ce que l'essai veut montrer. */
let n = 0;
const publication = (pid: string, at: number, o: { status?: string; group?: string; network?: string; titre?: string; texte?: string; sansPhoto?: boolean } = {}) => {
  const x = id();
  run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,group_id,scheduled_at,created_at,updated_at) VALUES('v2',?,?,?,'image',?,?,?,'#cuir',?,?,?,?,?)", x, pid, o.network ?? "instagram", o.status ?? "approved", o.titre ?? "Le geste", o.texte ?? `${MOTS[n++ % MOTS.length]}`, JSON.stringify(o.sansPhoto ? [] : [photos.get(pid)]), o.group ?? null, at, now(), now());
  return x;
};
const MOTS = ["Le geste du matin.", "Une lumière douce entre dans l'atelier.", "Trois coups de brosse suffisent.", "Le cuir se patine avec les années.", "On coud à la main, point après point.", "La semelle craque, puis s'assouplit.", "Dimanche, le marché ouvre à neuf heures."];
const demande = (pid: string, texte: string) => { ensureSiteTables(); run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id(), pid, "pub", "site.test", "/contact", JSON.stringify({ name: "Camille", message: texte }), "camille@exemple.test", "h", now(), 0, "contact"); };
afterEach(() => { delete calendarDeps.sendMail; });

describe("la journée", () => {
  it("compte aussi ce qu'il a daté lui-même : le texte prêt, l'heure, ce qui attend son accord ; cochée, elle disparaît", async () => {
    const { pid, p } = await depart(), at = midi();
    n = 0;
    const matin = publication(pid, at - 2 * 3_600_000), soir = publication(pid, at + 6 * 3_600_000, { network: "facebook" });
    publication(pid, at + 7 * 3_600_000, { status: "review" });
    publication(pid, at + 30 * 3_600_000);
    const hier = publication(pid, at - 24 * 3_600_000);
    const j = await fr(() => journeePrete(p(), at));
    expect(j.aPublier.map((x) => [x.entryId, x.time, x.networkLabel])).toEqual([[`post:${matin}`, "10:00", "Instagram"], [`post:${soir}`, "18:00", "Facebook"]]);
    expect(j.aPublier[0].copyText).toBe("Le geste du matin.\n\n#cuir");
    expect(j.enRetard).toBe(1);
    expect(j.aValider).toBe(1);
    expect(j.message).toMatch(/^Ta journée est prête : 2 publications \(Instagram à 10 h 00, Facebook à 18 h 00\)\./);
    expect(j.message).toContain("1 publication des jours passés attend encore.");
    expect(j.message).toContain("1 publication prévue aujourd'hui attend ton accord.");
    marquerPubliee(p(), matin); marquerPubliee(p(), hier);
    const k = await fr(() => journeePrete(p(), at));
    expect(k.aPublier.map((x) => x.entryId)).toEqual([`post:${soir}`]);
    expect(k.enRetard).toBe(0);
  });

  it("une publication que l'onglet Publications retient n'est jamais dite prête : elle est nommée, avec sa raison", async () => {
    const { pid, p } = await depart(), at = midi();
    const bonne = publication(pid, at + 3_600_000), nue = publication(pid, at + 2 * 3_600_000, { sansPhoto: true, titre: "Sans photo" });
    const j = await fr(() => journeePrete(p(), at));
    expect(j.aPublier.map((x) => x.entryId)).toEqual([`post:${bonne}`]);
    expect(j.aCorriger).toEqual([{ postId: nue, time: "14:00", networkLabel: "Instagram", title: "Sans photo", raison: "Instagram demande une photo ou une vidéo" }]);
    expect(j.message).toContain("1 publication d'aujourd'hui est à corriger avant de partir.");
    // Seule, elle ne fait pas une journée « prête », ni une journée vide.
    run("DELETE FROM posts WHERE id=?", bonne);
    const k = await fr(() => journeePrete(p(), at));
    expect(k.message).toBe("1 publication d'aujourd'hui est à corriger avant de partir.");
    expect([k.aPublier.length, k.vide]).toEqual([0, false]);
    run("DELETE FROM notifications");
    await fr(() => remindDue(at));
    expect(one<{ body: string }>("SELECT body FROM notifications WHERE project_id=? AND title LIKE 'Aujourd''hui%'", pid)!.body).toContain("14:00 · Instagram (à corriger avant)");
  });

  it("une vieille publication oubliée ne revient pas sans fin ; une publication partie d'elle-même n'est pas la sienne", async () => {
    const { pid } = await depart(), at = midi();
    publication(pid, at - 40 * 86_400_000);
    const partie = publication(pid, at); run("UPDATE posts SET remote_id='x' WHERE id=?", partie);
    expect(publicationsDatees(pid, TZ, at + 86_400_000, at)).toEqual([]);
  });

  it("un seul rappel par jour, sans calendrier de SINA : la notification, puis l'e-mail", async () => {
    const { pid } = await depart(), at = midi(), g = id();
    run("DELETE FROM posts"); // les projets des autres essais ont eux aussi une journée
    publication(pid, at + 3_600_000, { group: g }); publication(pid, at + 3_600_000, { group: g, network: "facebook" });
    const envois: { subject: string; text: string }[] = [];
    calendarDeps.sendMail = async (m) => { envois.push(m); };
    const titres = () => all<{ title: string; body: string }>("SELECT title,body FROM notifications WHERE project_id=? AND title LIKE 'Aujourd''hui%'", pid);
    // Avant 8 h, rien : on ne réveille personne.
    await fr(() => remindDue(debutDuJour(ymdDe(at), TZ) + 6 * 3_600_000)); expect(titres()).toEqual([]);
    await fr(() => remindDue(at)); await fr(() => remindDue(at + 3_600_000));
    expect(titres().map((x) => x.title)).toEqual(["Aujourd'hui : 1 publication à faire (2 envois)"]);
    expect(titres()[0].body).toContain("13:00 · Instagram\n13:00 · Facebook");
    expect(envois.filter((m) => m.subject.startsWith("Aujourd'hui : 1 publication"))).toHaveLength(1);
  });

  it("tant que son projet se monte, la journée se tait ; elle parle dès que quelqu'un lui écrit", async () => {
    const { pid, u } = await depart("services"), cid = id();
    run("INSERT INTO agent_conversations(id,user_id,project_id,state_json,created_at,updated_at) VALUES(?,?,?,?,?,?)", cid, u.id, pid, JSON.stringify({ parcours: { v: 1, steps: { 0: { status: "done", at: 1 }, 1: { status: "doing", at: 1 } } } }), now(), now());
    expect(await fr(() => suiviDuProjet(pid))).toBeNull();
    demande(pid, "Bonjour, un devis pour repeindre une chambre ?");
    expect((await fr(() => suiviDuProjet(pid)))?.journee?.aFaire.map((x) => x.cle)).toEqual(["demandes"]);
  });
});

describe("les choses les plus utiles à faire", () => {
  it("quelqu'un qui attend passe avant tout ; trois au plus ; chacune a sa demande prête pour SINA", async () => {
    const { pid, p } = await depart();
    saveBrand(pid, { ...(p().brand ?? {}), name: "Atelier d'essai" } as never);
    demande(pid, "Bonjour, livrez-vous en Belgique ?"); demande(pid, "Au plus vite s'il vous plaît, ma commande n'est pas arrivée.");
    const l = fr(() => chosesAFaire(p()));
    expect(l).toHaveLength(3);
    expect(l[0]).toEqual({ cle: "demandes", onglet: "gestion?vue=demandes", texte: "2 personnes qui t'ont écrit depuis ton site attendent ta réponse, dont une urgence.", demande: "Prépare-moi une réponse pour chaque demande reçue par mon site." });
    expect(l[1].cle).toBe("vide");
    for (const x of l) { expect(x.texte.length).toBeGreaterThan(20); expect(x.demande.length).toBeGreaterThan(10); expect(`${x.texte} ${x.demande}`).not.toMatch(/undefined|NaN|\(s\)|\|/); }
    expect(one("SELECT 1 FROM ai_calls WHERE project_id=?", pid)).toBeUndefined();
  });

  it("rien ne presse : une date qui arrive ou une nouvelle à raconter, jamais une liste vide ni un faux travail", async () => {
    const { pid, p } = await depart("services");
    const l = fr(() => chosesAFaire(p()));
    expect(l.length).toBeGreaterThan(0);
    expect(l.every((x) => ["date", "nouveau"].includes(x.cle))).toBe(true);
    // Pendant la création, SINA mène : la liste ne distrait pas.
    expect(fr(() => chosesAFaire(p(), now(), { construit: false }))).toEqual([]);
    void pid;
  });
});
