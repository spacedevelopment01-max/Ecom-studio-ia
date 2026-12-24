/**
 * LA CAMPAGNE DE SAISON (engagement 3) : les moments qui comptent pour chaque métier, jamais tous pour tous ; le plan entier fait par
 * le code trois semaines avant ; « prête » seulement quand ses vraies publications sont datées. Aucun appel à l'IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import { formatInTimeZone } from "date-fns-tz";
import sharp from "sharp";
import { account, emptySpend, project } from "./conversation209-fixtures";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { saveAsset } from "@/lib/library";
import { loadProject, saveBrand } from "@/lib/projects";
import { planCalendar, readCalendar } from "@/lib/syna-agent/calendar";
import { ceQuiBouge } from "@/lib/syna-agent/cerveau/moment";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { updateJourney, setStep } from "@/lib/syna-agent/journey";
import { threadFor } from "@/lib/syna-agent/thread";
import { getTool } from "@/lib/syna-agent/registry";
import { marquerPubliee } from "@/lib/social-v2/soi-meme";
import { GET, POST } from "@/app/api/projects/[id]/campagne-de-saison/route";
import { accepter, ajouterUneDate, campagneDansLeCiel, campagnesEnClair, changerLeJour, noterLeSite, orientationDuPlan, preparerLesCampagnes, refuser, relier, repondreALOffre, reprendre, retirerLaDate, saisonDuProjet } from "@/lib/saison/campagnes";
import { contient, GENRES, joursPrevus, METIERS, metierDe, MOMENTS_DE_SAISON, occasions, quandEnClair, rolesDe } from "@/lib/saison/moments";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const en = <T,>(fn: () => T) => runWithLang({ ui: "en", content: "en" }, fn);
const cles = (activite: string, business: "products" | "services", o: { pays?: string; secteur?: string } = {}) => occasions({ activite, business, ...o, du: "2027-01-01", au: "2027-12-31" }).filter((x) => x.debut.startsWith("2027")).map((x) => x.moment);

describe("les moments de chaque métier", () => {
  it.each([
    ["Plombier chauffagiste à Lyon, dépannage de fuites", "services", "plombier"], ["Électricien : tableaux électriques, bornes de recharge", "services", "electricien"],
    ["Fleuriste, bouquets de fleurs fraîches et mariages", "services", "fleuriste"], ["Café en grains torréfié à Marseille, notes de chocolat et de noisette", "products", "epicerie"],
    ["Coffee shop, café de spécialité et brunch", "services", "cafe-lieu"], ["Portefeuilles et ceintures en cuir faits main", "products", "cuir"],
    ["Tasses à café en céramique tournées à la main", "products", "fait-main"], ["Couteaux et casseroles en acier pour la cuisine", "products", "maison"],
    ["Leggings et brassières de yoga", "products", "sport"], ["Cours de yoga et de méditation", "services", "bien-etre"], ["Barbier à Nantes", "services", "coiffure-beaute"],
    ["Restaurant de cuisine de saison, service du midi", "services", "restaurant"], ["Architecte, maisons individuelles et extensions, accompagnement complet", "services", "architecte"],
    ["Atelier de réparation de vélos électriques", "services", "velo-atelier"], ["Gîte avec piscine dans le Lot", "services", "hebergement"], ["Portes de garage et volets", "services", "batiment"],
    ["Croquettes et jouets pour chien", "products", "animaux"], ["Peluches d'animaux", "products", "enfants"], ["Bijoux romantiques", "products", "bijoux"], ["Handmade ceramic mugs", "products", "fait-main"],
  ] as const)("%s", (activite, business, attendu) => { expect(metierDe({ activite, business })?.cle).toBe(attendu); });

  it("un plombier n'a pas de Saint-Valentin : il a les premiers froids, et la climatisation seulement s'il en pose", () => {
    expect(cles("Plombier chauffagiste", "services")).toEqual(["departsEnVacances", "premiersFroids"]);
    expect(cles("Plombier, pose de climatisation", "services")).toEqual(["premieresChaleurs", "departsEnVacances", "premiersFroids"]);
    expect(cles("Fleuriste, bouquets", "services")).toEqual(["saintValentin", "feteDesMeres", "toussaint", "noel"]);
    expect(cles("Restaurant du midi", "services")).not.toContain("printemps");
    expect(cles("Restaurant du midi avec terrasse", "services")).toContain("printemps");
  });

  it("les dates de France restent en France, les saisons dans les pays qui ont les mêmes", () => {
    expect(cles("Robes et chemises", "products")).toEqual(expect.arrayContaining(["soldesHiver", "soldesEte", "rentree"]));
    const belge = cles("Robes et chemises", "products", { pays: "BE" });
    expect(belge).toEqual(["vendrediNoir", "noel"]);
    expect(cles("Plombier chauffagiste", "services", { pays: "BE" })).toContain("premiersFroids");
    expect(cles("Plombier chauffagiste", "services", { pays: "SN" })).toEqual([]);
  });

  it("santé, droit et funéraire : jamais ; service inconnu : rien ; boutique inconnue : Noël et le vendredi noir", () => {
    for (const activite of ["Médecin généraliste, médecine du sport", "Avocate en droit du travail", "Pompes funèbres et fleurs"]) expect(cles(activite, "services")).toEqual([]);
    expect(cles("Séances sur rendez-vous", "services", { secteur: "sante" })).toEqual([]);
    expect(cles("Je fais plein de choses", "services")).toEqual([]);
    expect(cles("Trucs et machins", "products")).toEqual(["vendrediNoir", "noel"]);
    // Ses mots ne disent rien : le secteur qu'il a choisi parle pour lui.
    expect(cles("Tout pour vous", "services", { secteur: "restauration" })).toContain("saintValentin");
  });

  it("deux à cinq moments par métier, chacun avec sa raison dans les deux langues, sans aucun chiffre ni mot d'initié", () => {
    for (const x of METIERS.filter((y) => y.cle !== "reserve")) {
      expect(x.moments.length, x.cle).toBeLessThanOrEqual(5);
      expect(x.moments.filter((y) => !y.si).length, x.cle).toBeGreaterThanOrEqual(1);
      expect(new Set(x.moments.map((y) => y.moment)).size, x.cle).toBe(x.moments.length);
      for (const y of x.moments) {
        for (const t of [...y.pourquoi, ...y.avant]) expect(t.trim().length, `${x.cle} ${y.moment}`).toBeGreaterThan(5);
        expect(y.pourquoi.join(" ")).not.toMatch(/\d+ ?%|\bIA\b|\bAI\b/u);
        if (["travaux", "conseil"].includes(y.genre)) expect(y.conseil, `${x.cle} ${y.moment}`).toBeTruthy();
      }
    }
    for (const g of Object.values(GENRES)) for (const r of g.publications) expect([...r.titre, ...r.quoi].every((t) => t.length > 3)).toBe(true);
  });

  it("deux campagnes qui se mélangeraient : une seule, la plus importante du métier ; Noël et la nouvelle année se suivent sans se gêner", () => {
    const traiteur = occasions({ activite: "Traiteur et restaurant, plats à emporter", business: "services", du: "2026-12-01", au: "2027-01-05" }).map((x) => x.cle);
    expect(traiteur).toEqual(["noel-2026"]);
    expect(occasions({ activite: "Leggings de yoga", business: "products", du: "2026-12-01", au: "2027-01-05" }).map((x) => x.cle)).toEqual(["noel-2026", "nouvelleAnnee-2027"]);
  });

  it("les trois jours : ceux du plan, resserrés quand le temps manque, jamais le même jour ; trop tard, rien", () => {
    const x = occasions({ activite: "Fleuriste, bouquets", business: "services", du: "2027-02-01", au: "2027-02-28" })[0];
    expect(x.debut).toBe("2027-02-14");
    expect(joursPrevus(x, "2027-01-24")).toEqual(["2027-01-29", "2027-02-05", "2027-02-09"]);
    expect(joursPrevus(x, "2027-02-04")).toEqual(["2027-02-06", "2027-02-08", "2027-02-10"]);
    expect(joursPrevus(x, "2027-02-08")).toEqual(["2027-02-10", "2027-02-11", "2027-02-12"]);
    expect(joursPrevus(x, "2027-02-09")).toBeNull();
    // Personne ne publie le jour de Noël ni le 1er janvier.
    const soir = occasions({ activite: "Restaurant du midi", business: "services", du: "2026-12-20", au: "2026-12-31" })[0], roi = occasions({ activite: "Boulangerie", business: "services", du: "2027-01-01", au: "2027-01-10" })[0];
    expect(joursPrevus(soir, "2026-12-23")).toEqual(["2026-12-26", "2026-12-28", "2026-12-30"]);
    expect(joursPrevus(roi, "2026-12-16")).toEqual(["2026-12-27", "2027-01-02", "2027-01-05"]);
    // La nouvelle année se prépare autour du 1er janvier, jamais la veille de Noël.
    const an = occasions({ activite: "Coach de vie", business: "services", du: "2026-12-20", au: "2027-01-02" })[0];
    expect(joursPrevus(an, "2026-12-11")).toEqual(["2026-12-28", "2027-01-04", "2027-01-10"]);
    for (const m of METIERS) for (const y of m.moments) { const r = rolesDe(y.moment, y.genre); expect(r[0].ecart < r[1].ecart && r[1].ecart < r[2].ecart && r.every((z) => z.limite >= z.ecart)).toBe(true); }
  });

  it("tous les métiers, tous leurs moments, chaque jour des trois semaines d'avant : trois jours qui se suivent, ou rien", () => {
    const mots: Record<string, string> = {};
    for (const m of METIERS) mots[m.cle] ??= [...m.mots.map((x) => x.replace(/\*/g, "")), ...m.moments.flatMap((y) => y.si?.map((z) => z.replace(/\*/g, "")) ?? [])].join(", ");
    let vus = 0;
    for (const m of METIERS) for (const x of occasions({ activite: mots[m.cle], business: m.pour === "produits" ? "products" : "services", du: "2027-01-01", au: "2028-12-31" })) for (let j = 21; j >= 0; j--) {
      const auj = new Date(Date.parse(`${x.debut}T00:00:00Z`) - j * 86_400_000).toISOString().slice(0, 10), jours = joursPrevus(x, auj);
      if (j === 21) expect(jours, `${m.cle} ${x.cle}`).not.toBeNull();
      if (!jours) continue;
      vus++;
      expect(jours[0] > auj && jours[0] < jours[1] && jours[1] < jours[2], `${m.cle} ${x.cle} ${auj} ${jours}`).toBe(true);
      expect(jours.join(" "), `${m.cle} ${x.cle}`).not.toMatch(/-12-25|-01-01/u);
    }
    expect(vus).toBeGreaterThan(1500);
  });

  it("une saison se dit « vers », une période va d'un jour à l'autre, l'année se dit quand elle change", () => {
    const un = (activite: string, business: "products" | "services", moment: string) => occasions({ activite, business, du: "2027-01-01", au: "2027-12-31" }).find((x) => x.moment === moment)!;
    expect(quandEnClair(un("Plombier", "services", "premiersFroids"), "fr")).toBe("vers le 15 octobre");
    expect(quandEnClair(un("Robes", "products", "soldesHiver"), "fr")).toBe("du 6 janvier au 2 février");
    expect(quandEnClair(un("Robes", "products", "vendrediNoir"), "fr")).toBe("du 26 au 29 novembre");
    expect(quandEnClair(un("Coach de vie", "services", "nouvelleAnnee"), "fr", "2026-12-11")).toBe("le 1er janvier 2027");
    expect(quandEnClair(un("Plombier", "services", "premiersFroids"), "en")).toBe("around 15 October");
  });

  it("un mot se reconnaît sans accent, au pluriel, et l'étoile vaut la suite du mot, jamais son début", () => {
    expect(contient("fete des meres", "fête des mere*")).toBe(true);
    expect(contient("composition florale", "composition* florale*")).toBe(true);
    expect(contient("vingt vins", "vin")).toBe(true);
    expect(contient("vingt", "vin")).toBe(false);
    expect(contient("parachute", "chute")).toBe(false);
  });
});

// ------------------------------------------------------------------------------------------------ dans son projet

/** Dix heures du matin à Paris, ce jour-là. */
const le = (ymd: string) => Date.parse(`${ymd}T09:00:00Z`);
const photos = new Map<string, string>();
const client = async (activite: string, business: "products" | "services" = "services") => {
  const u = await account(), pid = project(u, business) as string;
  run("UPDATE projects SET product_json=? WHERE id=?", JSON.stringify({ name: activite, summary: "" }), pid);
  saveBrand(pid, { name: "Essai", tagline: "", palette: {} } as never);
  const a = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#C98A55" } }).png().toBuffer(), name: "photo.png", mime: "image/png", role: "original", origin: "upload" });
  photos.set(pid, a.id);
  return { u, pid, p: () => loadProject(pid) };
};
const TEXTES = ["Un matin clair dans la boutique, les premières tiges arrivent.", "La lumière passe entre les branches et se pose sur la table.", "Trois couleurs, un ruban, et le silence de l'atelier avant l'ouverture.", "Dehors il fait froid, ici tout sent bon."];
let k = 0;
const publication = (pid: string, jour: string | null, o: { titre?: string; status?: string; sansPhoto?: boolean; tour?: number; cree?: number; group?: string } = {}) => {
  const x = id(), quand = jour ? Date.parse(`${jour}T10:30:00Z`) : null;
  run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,group_id,scheduled_at,brief,created_at,updated_at) VALUES('v2',?,?,'instagram','image',?,?,?,'#fleurs',?,?,?,?,?,?)", x, pid, o.status ?? "approved", o.titre ?? "Ton bouquet de la Saint-Valentin", `${TEXTES[k % TEXTES.length]} ${k++}`, JSON.stringify(o.sansPhoto ? [] : [photos.get(pid)]), o.group ?? null, quand, JSON.stringify(o.tour ? { synaPlan: o.tour } : {}), o.cree ?? now(), now());
  return x;
};
const jourDe = (postId: string) => { const r = one<{ s: number | null }>("SELECT scheduled_at s FROM posts WHERE id=?", postId)!; return r.s ? formatInTimeZone(r.s, "Europe/Paris", "yyyy-MM-dd") : null; };
const auJour = (ymd: string) => vi.setSystemTime(le(ymd));

describe("la campagne dans son projet", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: le("2027-01-24") }); });
  afterEach(() => { vi.useRealTimers(); });

  it("se propose trois semaines avant, à la date de son fuseau, avec tout son plan ; avant, elle dit quand elle viendra", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), avant = emptySpend();
    auJour("2027-01-23");
    const veille = fr(() => saisonDuProjet(p()))!;
    expect(veille).toMatchObject({ campagnes: [], metier: "connu" });
    expect(veille.calendrier.map((x) => [x.leMoment, x.quand, x.presentee])).toEqual([["la Saint-Valentin", "le 14 février", "2027-01-24"], ["la fête des mères", "le 30 mai", "2027-05-09"], ["la Toussaint", "le 1er novembre", "2027-10-11"], ["Noël", "le 25 décembre", "2027-12-04"], ["la Saint-Valentin", "le 14 février 2028", "2028-01-24"]]);
    // À Nouméa, on est déjà le lendemain.
    vi.setSystemTime(Date.parse("2027-01-23T20:00:00Z"));
    expect(fr(() => saisonDuProjet(p()))!.campagnes).toHaveLength(0);
    run("UPDATE projects SET settings_json=json_set(settings_json,'$.timezone','Pacific/Noumea') WHERE id=?", pid);
    expect(fr(() => saisonDuProjet(p()))!.campagnes).toHaveLength(1);
    run("UPDATE projects SET settings_json=json_set(settings_json,'$.timezone','Europe/Paris') WHERE id=?", pid);
    auJour("2027-01-24");
    const c = fr(() => saisonDuProjet(p()))!.campagnes[0];
    expect(c).toMatchObject({ cle: "saintValentin-2027", etat: "proposee", nom: "Saint-Valentin", titre: "Ta campagne de la Saint-Valentin", quand: "le 14 février", dans: 21 });
    expect(c.publications.map((q) => [q.titre, q.jour, q.etat])).toEqual([["L'idée cadeau", "2027-01-29", "a_creer"], ["L'envie", "2027-02-05", "a_creer"], ["Le dernier jour pour commander", "2027-02-09", "a_creer"]]);
    expect(c.publications[0].quoi).toBe("On montre tes bouquets de la Saint-Valentin, et à qui ça fera plaisir.");
    expect(c.publications.map((q) => q.bornes)).toEqual([{ du: "2027-01-25", au: "2027-02-04" }, { du: "2027-01-30", au: "2027-02-08" }, { du: "2027-02-06", au: "2027-02-14" }]);
    expect(c.site).toEqual({ demande: "Mets mes bouquets de la Saint-Valentin en premier sur l'accueil de mon site, pour la Saint-Valentin.", quoi: "On met tes bouquets de la Saint-Valentin en premier sur l'accueil, du 29 janvier au 14 février. Ensuite, tout revient comme avant.", etat: "a_faire" });
    expect(c.publicite.comprise).toBe(true);
    expect(c.demande).toBe("Prépare avec moi ma campagne de la Saint-Valentin (le 14 février), comme sur ton plan.");
    expect(en(() => saisonDuProjet(p()))!.campagnes[0]).toMatchObject({ titre: "Your Valentine's Day campaign", quand: "on 14 February" });
    expect(emptySpend()).toEqual(avant);
  });

  it("rien sans forfait, sans marque, sur un métier sans moment, ou pendant que SINA monte encore le projet", async () => {
    const a = await client("Fleuriste, bouquets");
    run("UPDATE subscriptions SET status='canceled' WHERE project_id=?", a.pid);
    expect(saisonDuProjet(a.p())).toBeNull();
    const b = await client("Fleuriste, bouquets");
    run("UPDATE projects SET brand_json='{}' WHERE id=?", b.pid);
    expect(saisonDuProjet(b.p())).toBeNull();
    const avocate = await client("Avocate en droit du travail");
    expect(saisonDuProjet(avocate.p())).toEqual({ campagnes: [], calendrier: [], metier: "reserve" });
    // Et la date de tout le monde ne lui est pas proposée non plus.
    expect(fr(() => chosesAFaire(avocate.p())).some((x) => x.cle === "date")).toBe(false);
    expect(() => fr(() => ajouterUneDate(avocate.p(), { nom: "Portes ouvertes", jour: "2027-04-03", chaqueAnnee: false }))).toThrow();
    const inconnu = await client("Je fais plein de choses");
    expect(saisonDuProjet(inconnu.p())).toEqual({ campagnes: [], calendrier: [], metier: "inconnu" });
    expect(fr(() => chosesAFaire(inconnu.p())).find((x) => x.cle === "date")?.texte).toContain("Bientôt :");
    const d = await client("Fleuriste, bouquets");
    updateJourney(threadFor(d.u, d.pid), (j) => { j.start.offer = { value: "Fleuriste, bouquets", status: "answered", source: "client", at: 1 }; });
    expect(saisonDuProjet(d.p())).toBeNull();
    updateJourney(threadFor(d.u, d.pid), (j) => { for (let i = 0; i <= 8; i++) setStep(j, i, "done"); });
    expect(saisonDuProjet(d.p())!.campagnes).toHaveLength(1);
  });

  it("acceptée, ses jours ne bougent plus ; proposée, ils se resserrent ; trop tard, elle ne se propose plus", async () => {
    const { p } = await client("Fleuriste, bouquets"), { p: autre } = await client("Fleuriste, bouquets");
    fr(() => accepter(p(), "saintValentin-2027"));
    auJour("2027-02-04");
    const a = fr(() => saisonDuProjet(p()))!.campagnes[0], b = fr(() => saisonDuProjet(autre()))!.campagnes[0];
    expect([a.etat, ...a.publications.map((q) => q.jour)]).toEqual(["en_preparation", "2027-01-29", "2027-02-05", "2027-02-09"]);
    expect(a.publications.map((q) => !!q.passee)).toEqual([true, false, false]);
    expect([b.etat, ...b.publications.map((q) => q.jour)]).toEqual(["proposee", "2027-02-06", "2027-02-08", "2027-02-10"]);
    auJour("2027-02-11");
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].etat).toBe("en_preparation");
    const tard = fr(() => saisonDuProjet(autre()))!;
    expect(tard.campagnes).toHaveLength(0);
    expect(tard.calendrier[0]).toMatchObject({ nom: "Fête des mères", quand: "le 30 mai", presentee: "2027-05-09" });
    expect(() => fr(() => accepter(autre(), "saintValentin-2027"))).toThrow("Il est trop tard pour bien la préparer");
    expect(() => fr(() => accepter(autre(), "noel-2027"))).toThrow("Cette campagne n'existe pas");
    auJour("2027-02-15");
    expect(fr(() => saisonDuProjet(p()))!.campagnes).toHaveLength(0);
  });

  it("n'est prête que quand ses trois vraies publications sont datées et prêtes à partir ; une supprimée, et elle ne l'est plus", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), voir = () => fr(() => saisonDuProjet(p()))!.campagnes[0];
    fr(() => accepter(p(), "saintValentin-2027"));
    publication(pid, "2027-01-30"); publication(pid, "2027-02-06", { titre: "Autre chose, sans rapport" });
    expect(voir().publications.map((q) => q.etat)).toEqual(["datee", "a_creer", "a_creer"]);
    expect(voir().publications[0]).toMatchObject({ jour: "2027-01-30", post: { titre: "Ton bouquet de la Saint-Valentin" } });
    const deux = publication(pid, "2027-02-04"), trois = publication(pid, "2027-02-08", { sansPhoto: true });
    expect(voir()).toMatchObject({ etat: "en_preparation" });
    expect(voir().publications[2]).toMatchObject({ etat: "a_corriger", raison: "Instagram demande une photo ou une vidéo" });
    run("UPDATE posts SET media=? WHERE id=?", JSON.stringify([photos.get(pid)]), trois);
    expect(voir().etat).toBe("prete");
    expect(fr(() => campagneDansLeCiel(p(), ["saintValentin"]))).toBe("Saint-Valentin : ta campagne est prête");
    expect(fr(() => campagneDansLeCiel(p(), ["soldes"]))).toBeNull();
    marquerPubliee(p(), deux);
    expect(voir()).toMatchObject({ etat: "prete" });
    expect(voir().publications.map((q) => q.etat)).toContain("publiee");
    run("DELETE FROM posts WHERE id=?", trois);
    expect(voir().etat).toBe("en_preparation");
    // Une publication à relire existe, mais n'est pas datée : elle attend son accord.
    publication(pid, "2027-02-08", { status: "review" });
    expect(voir().publications[2].etat).toBe("a_valider");
  });

  it("« Pas cette fois » : elle ne revient pas cette année, mais l'année d'après ; il peut changer d'avis", async () => {
    const { pid, p } = await client("Fleuriste, bouquets");
    fr(() => repondreALOffre(p(), "saintValentin-2027", "Le ruban offert"));
    fr(() => refuser(p(), "saintValentin-2027"));
    auJour("2027-02-02");
    expect(saisonDuProjet(p())!.campagnes).toHaveLength(0);
    preparerLesCampagnes();
    expect(all("SELECT 1 FROM notifications WHERE project_id=?", pid)).toHaveLength(0);
    expect(fr(() => reprendre(p(), "saintValentin-2027"))).toMatchObject({ etat: "proposee", offre: { reponse: "Le ruban offert" } });
    fr(() => refuser(p(), "saintValentin-2027"));
    vi.setSystemTime(le("2028-01-25"));
    expect(saisonDuProjet(p())!.campagnes.map((c) => c.cle)).toEqual(["saintValentin-2028"]);
  });

  it("il change un jour : dans l'ordre des trois, jamais dans le passé ; une publication déjà datée se déplace pour de vrai", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), cle = "saintValentin-2027", changer = (n: 1 | 2 | 3, j: string) => fr(() => changerLeJour(p(), cle, n, j));
    expect(changer(2, "2027-02-03").publications.map((q) => q.jour)).toEqual(["2027-01-29", "2027-02-03", "2027-02-09"]);
    expect(() => changer(1, "2027-01-24")).toThrow("Choisis un jour entre le 25 janvier et le 2 février.");
    expect(() => changer(2, "2027-02-09")).toThrow("Choisis un jour entre le 30 janvier et le 8 février.");
    expect(() => changer(3, "2027-02-15")).toThrow("Choisis un jour entre le 4 février et le 14 février.");
    // Pas encore acceptée, le temps passe : la première rattrape le jour qu'il avait choisi pour la deuxième, qui recule.
    auJour("2027-02-01");
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].publications.map((q) => q.jour)).toEqual(["2027-02-03", "2027-02-05", "2027-02-09"]);
    auJour("2027-01-24");
    const post = publication(pid, "2027-01-30");
    expect(changer(1, "2027-02-01").publications[0]).toMatchObject({ jour: "2027-02-01", etat: "datee" });
    expect(jourDe(post)).toBe("2027-02-01");
    expect(formatInTimeZone(one<{ s: number }>("SELECT scheduled_at s FROM posts WHERE id=?", post)!.s, "Europe/Paris", "HH:mm")).toBe("11:30");
    marquerPubliee(p(), post);
    expect(() => changer(1, "2027-02-02")).toThrow("Elle est déjà publiée");
  });

  it("une publication rangée dans le calendrier de SINA se déplace dans sa case", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), post = publication(pid, "2027-01-26");
    fr(() => planCalendar(p(), { startDate: "2027-01-27", days: 7, perDay: 1 }));
    const jour = readCalendar(pid)!.entries.find((e) => e.ref === post)!.ymd;
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].publications[0]).toMatchObject({ jour, etat: "datee" });
    fr(() => changerLeJour(p(), "saintValentin-2027", 1, "2027-02-01"));
    expect(readCalendar(pid)!.entries.find((e) => e.ref === post)!.ymd).toBe("2027-02-01");
  });

  it("l'offre se garde avec ses mots, ou sans offre ; un forfait sans publicité le dit au lieu d'en promettre une", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), cle = "saintValentin-2027";
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].offre).not.toHaveProperty("reponse");
    expect(fr(() => repondreALOffre(p(), cle, "  Le ruban offert  ")).offre.reponse).toBe("Le ruban offert");
    expect(fr(() => repondreALOffre(p(), cle, null)).offre.reponse).toBeNull();
    run("UPDATE subscriptions SET plan='creer' WHERE project_id=?", pid);
    const c = fr(() => saisonDuProjet(p()))!.campagnes[0];
    expect(c.publicite).toMatchObject({ comprise: false, dit: "Ton forfait Créer ne comprend pas la publicité : cette campagne se fait sans." });
    // Son calendrier va sept jours devant : les deux dernières s'y poseront plus tard.
    expect(c.publications.map((q) => q.poseeDes ?? null)).toEqual([null, "2027-01-29", "2027-02-02"]);
  });

  it("les publications que SINA relie prennent leurs jours ; au-delà de son calendrier elles attendent, puis se posent ; jamais contre lui", async () => {
    const { pid, p } = await client("Fleuriste, bouquets"), cle = "saintValentin-2027";
    run("UPDATE subscriptions SET plan='creer' WHERE project_id=?", pid);
    const posts = ["2027-01-25", "2027-01-26", "2027-01-27"].map((j, i) => publication(pid, j, { titre: `Publication ${i + 1}`, tour: 2 }));
    const c = fr(() => relier(p(), cle, posts));
    expect(posts.map(jourDe)).toEqual(["2027-01-29", null, null]);
    expect(c.publications.map((q) => [q.jour, q.etat])).toEqual([["2027-01-29", "datee"], ["2027-02-05", "a_placer"], ["2027-02-09", "a_placer"]]);
    expect(c.etat).toBe("en_preparation");
    auJour("2027-01-30");
    expect(preparerLesCampagnes().posees).toBeGreaterThanOrEqual(1);
    expect(posts.map(jourDe)).toEqual(["2027-01-29", "2027-02-05", null]);
    // Il la déplace lui-même : le passage suivant ne la ramène pas à l'ancien jour.
    run("UPDATE posts SET scheduled_at=? WHERE id=?", Date.parse("2027-02-04T10:30:00Z"), posts[1]);
    auJour("2027-02-03");
    preparerLesCampagnes();
    expect(posts.map(jourDe)).toEqual(["2027-01-29", "2027-02-04", "2027-02-09"]);
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].etat).toBe("prete");
  });

  it("deux déclinaisons d'une même publication ne comptent qu'une fois, et les sœurs du même plan suivent celle qui nomme le moment", async () => {
    const { pid, p } = await client("Fleuriste, bouquets");
    fr(() => accepter(p(), "saintValentin-2027"));
    const groupe = id();
    publication(pid, "2027-01-29", { group: groupe, tour: 3 }); publication(pid, "2027-01-29", { group: groupe, tour: 3 });
    publication(pid, "2027-02-05", { titre: "Le geste du matin", tour: 3 });
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].publications.map((q) => q.etat)).toEqual(["datee", "datee", "a_creer"]);
  });

  it("une seule notification, trois semaines avant ; et rien pour un projet qui n'a pas de moment", async () => {
    const { pid } = await client("Fleuriste, bouquets"), sans = await client("Avocate en droit du travail");
    auJour("2027-01-24");
    preparerLesCampagnes();
    vi.setSystemTime(le("2027-01-24") + 2 * 3_600_000);
    preparerLesCampagnes();
    const n = all<{ title: string; body: string; lien: string }>("SELECT title, body, lien FROM notifications WHERE project_id=?", pid);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ title: "La Saint-Valentin arrive : ta campagne t'attend", lien: "pilote" });
    expect(all("SELECT 1 FROM notifications WHERE project_id=?", sans.pid)).toHaveLength(0);
  });

  it("une fois le moment passé, l'accueil de son site ne reste pas en fête : elle le rappelle, puis se tait", async () => {
    const { p } = await client("Fleuriste, bouquets"), cle = "saintValentin-2027";
    fr(() => accepter(p(), cle)); fr(() => noterLeSite(p(), cle, "fait"));
    auJour("2027-02-20");
    const c = fr(() => saisonDuProjet(p()))!.campagnes;
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ etat: "passee", site: { etat: "a_remettre" }, demande: "Remets l'accueil de mon site comme il était avant la Saint-Valentin." });
    fr(() => noterLeSite(p(), cle, "remis"));
    expect(fr(() => saisonDuProjet(p()))!.campagnes).toHaveLength(0);
  });

  it("SINA la connaît : ce qui bouge, l'orientation du plan (assez courte pour l'outil), et la chose utile à faire qui suit son métier", async () => {
    const { u, pid, p } = await client("Fleuriste, bouquets"), cid = threadFor(u, pid);
    updateJourney(cid, (j) => { for (let i = 0; i <= 8; i++) setStep(j, i, "done"); });
    expect(ceQuiBouge(cid, pid, null).join("\n")).toContain("Sa campagne de la Saint-Valentin (le 14 février) : tu en as préparé le plan");
    fr(() => repondreALOffre(p(), "saintValentin-2027", "Le ruban offert"));
    const o = orientationDuPlan(fr(() => saisonDuProjet(p()))!.campagnes[0]);
    expect(o).toContain("1. L'idée cadeau (vendredi 29 janvier)");
    expect(o).toContain("« Le ruban offert »");
    auJour("2027-05-01");
    expect(campagnesEnClair(p())).toEqual([]);
    // Son métier a son calendrier : la date de tout le monde ne se dit plus à côté.
    expect(fr(() => chosesAFaire(p())).some((x) => x.cle === "date")).toBe(false);
  });

  it("l'orientation tient dans l'outil pour tous les métiers et tous leurs moments", async () => {
    const { p } = await client("Fleuriste, bouquets"), c = fr(() => saisonDuProjet(p()))!.campagnes[0];
    for (const m of METIERS) for (const y of m.moments) {
      const g = GENRES[y.genre], mo = MOMENTS_DE_SAISON[y.moment as keyof typeof MOMENTS_DE_SAISON];
      const o = orientationDuPlan({ ...c, titre: `Ta campagne ${mo.de}`, nom: mo.nom[0], quand: "du 26 septembre au 29 septembre", avant: y.avant[0], offre: { ...c.offre, reponse: "x".repeat(160) }, publications: g.publications.map((r, i) => ({ ...c.publications[i], jour: "2027-09-22", titre: r.titre[0], quoi: r.quoi[0].replace("{avant}", y.avant[0]).replace("{Avant}", y.avant[0]).replace("{conseil}", y.conseil?.[0] ?? "") })) });
      expect(o.length, `${m.cle} ${y.moment}`).toBeLessThan(900);
      expect(o, `${m.cle} ${y.moment}`).not.toMatch(/\{/u);
    }
  });

  it("l'outil de SINA : elle voit tout le plan, note ce qu'il décide, et relie les publications de son plan à leurs jours, sans rien dépenser", async () => {
    const { u, pid, p } = await client("Fleuriste, bouquets"), cid = threadFor(u, pid), avant = emptySpend();
    updateJourney(cid, (j) => { for (let i = 0; i <= 8; i++) setStep(j, i, "done"); });
    const outil = getTool("saison.campagne")!, ctx = { user: u, projectId: pid, conversationId: cid, runId: "saison", natif: true, attachment: () => null } as never;
    const faire = (args: unknown) => fr(() => outil.run(ctx, outil.args.parse(args))) as { ok: boolean; summary: string; data?: any; hint?: string; internal?: boolean };
    const vu = faire({ geste: "voir" });
    expect(vu.summary).toBe("Ta campagne de la Saint-Valentin (le 14 février) : proposée, il n'a pas répondu.");
    expect(vu.data.campagne).toMatchObject({ cle: "saintValentin-2027", etat: "proposée, il n'a pas répondu", site: { etat: "a faire" }, offre: { question: "Une attention pour l'occasion ?" } });
    expect(vu.data.aVenir[0]).toMatchObject({ moment: "la fête des mères, le 30 mai" });
    expect(faire({ geste: "offre", offre: "Le ruban offert" }).summary).toBe("Son offre est gardée : « Le ruban offert ».");
    expect(faire({ geste: "preparer" }).data.campagne.etat).toBe("acceptée, en préparation");
    expect(faire({ geste: "jour" })).toMatchObject({ ok: false, internal: true });
    expect(() => faire({ geste: "relier" })).toThrow("Aucune de ces publications n'est dans ton projet.");
    // Le groupe 2 attend encore sa photo : les deux autres prennent la première et la troisième place.
    const ids = [publication(pid, "2027-01-25", { titre: "L'idée qui fait plaisir", status: "review" }), publication(pid, "2027-01-27", { titre: "Jusqu'au dernier jour", status: "review" })];
    updateJourney(cid, (j) => { j.posts = { round: 1, at: 1, groups: ["L'idée qui fait plaisir", "Le ruban", "Jusqu'au dernier jour"].map((title) => ({ title, caption: "", hashtags: [], points: [], cta: "", visual: "", subject: "produit", angleId: "a" })), created: { postIds: ids, jobId: "x", networks: ["instagram"], at: 1, groupes: [1, 3], waitingGroups: [2] } } as never; });
    const relie = faire({ geste: "relier" });
    expect(relie.data.campagne.publications.map((q: any) => [q.jour, q.etat])).toEqual([["2027-01-29", "créée, attend son accord"], ["2027-02-05", "à créer"], ["2027-02-09", "créée, attend son accord"]]);
    expect(ids.map(jourDe)).toEqual(["2027-01-29", "2027-02-09"]);
    expect(faire({ geste: "refuser" }).summary).toContain("pas cette fois");
    expect(faire({ geste: "voir" }).summary).toContain("Aucune campagne à préparer pour l'instant.");
    expect(faire({ geste: "reprendre", cle: "saintValentin-2027" }).ok).toBe(true);
    expect(emptySpend()).toEqual(avant);
    expect(p().id).toBe(pid);
  });

  it("ses dates à lui, que lui seul connaît : une fois ou chaque année, avec leur campagne trois semaines avant ; il les retire", async () => {
    const { u, pid, p } = await client("Je fais plein de choses"), ajouter = (nom: string, jour: string, chaqueAnnee = true) => fr(() => ajouterUneDate(p(), { nom, jour, chaqueAnnee }));
    ajouter("Marché de printemps", "2027-02-14"); ajouter("Portes ouvertes", "2027-06-05", false); ajouter("Marché de printemps", "2027-02-14");
    const s = fr(() => saisonDuProjet(p()))!, c = s.campagnes[0];
    expect(c).toMatchObject({ etat: "proposee", titre: "Ta campagne « Marché de printemps »", quand: "le 14 février", demande: "Prépare avec moi ma campagne « Marché de printemps » (le 14 février), comme sur ton plan." });
    expect(c.publications.map((q) => [q.titre, q.jour])).toEqual([["L'annonce", "2027-01-29"], ["L'avant-goût", "2027-02-05"], ["C'est bientôt", "2027-02-12"]]);
    expect(c.publications[1].quoi).toBe("Un aperçu de ce que tu prépares pour « Marché de printemps », en vrai.");
    expect(s.calendrier.map((x) => [x.nom, x.quand, !!x.aLui])).toEqual([["Portes ouvertes", "le 5 juin", true], ["Marché de printemps", "le 14 février 2028", true]]);
    // Une publication qui parle du marché en fait partie.
    publication(pid, "2027-01-30", { titre: "On se retrouve au marché" });
    expect(fr(() => saisonDuProjet(p()))!.campagnes[0].publications[0].etat).toBe("datee");
    expect(orientationDuPlan(fr(() => saisonDuProjet(p()))!.campagnes[0]).length).toBeLessThan(900);
    expect(fr(() => chosesAFaire(p())).some((x) => x.cle === "date")).toBe(false);
    for (const [nom, jour, mot] of [["Hier", "2027-01-23", "Cette date est passée"], ["Le", "2027-05-01", "Donne un nom court"], ["Impossible", "2027-02-30", "Cette date n'existe pas"]] as const) expect(() => ajouter(nom, jour, false)).toThrow(mot);
    fr(() => retirerLaDate(p(), s.calendrier[0].aLui!));
    expect(fr(() => saisonDuProjet(p()))!.calendrier.map((x) => x.nom)).toEqual(["Marché de printemps"]);
    expect(() => fr(() => retirerLaDate(p(), "inconnue"))).toThrow("Cette date n'est plus dans ton calendrier.");
    for (let i = 1; i < 12; i++) ajouter(`Fête numéro ${i}`, `2027-08-${String(i).padStart(2, "0")}`);
    expect(() => ajouter("Une de trop", "2027-09-01")).toThrow("Tu as déjà 12 dates à toi");
    // Par SINA, avec le même calendrier.
    const f = await client("Fleuriste, bouquets"), outil = getTool("saison.campagne")!, ctx = { user: f.u, projectId: f.pid, conversationId: threadFor(f.u, f.pid), runId: "x", natif: true, attachment: () => null } as never;
    updateJourney(threadFor(f.u, f.pid), (j) => { for (let i = 0; i <= 8; i++) setStep(j, i, "done"); });
    expect((fr(() => outil.run(ctx, outil.args.parse({ geste: "ajouter", nom: "Braderie de septembre", jour: "2027-09-04" }))) as any).summary).toBe("« Braderie de septembre » est dans son calendrier : sa campagne se présentera trois semaines avant.");
    const lu = fr(() => outil.run(ctx, outil.args.parse({ geste: "voir" }))) as any, la = lu.data.aVenir.find((x: any) => x.dateALui);
    expect(la.moment).toBe("« Braderie de septembre », le 4 septembre");
    expect((fr(() => outil.run(ctx, outil.args.parse({ geste: "retirer", date: la.dateALui }))) as any).ok).toBe(true);
    expect(u.id).not.toBe(f.u.id);
  });

  it("rien ne disparaît de son calendrier : ses dates lointaines ou trop proches se voient et se retirent, un refus se reprend", async () => {
    const { p } = await client("Fleuriste, bouquets"), ajouter = (nom: string, jour: string, chaqueAnnee = false) => fr(() => ajouterUneDate(p(), { nom, jour, chaqueAnnee })), lire = (at?: number) => fr(() => saisonDuProjet(p(), at))!;
    // Au-delà des prochains moments de son métier, sa date à lui se montre quand même : sinon il ne pourrait plus la retirer.
    for (let i = 1; i <= 7; i++) ajouter(`Vente privée ${i}`, `2027-03-${String(i * 3).padStart(2, "0")}`);
    ajouter("Fête du village", "2028-02-20");
    expect(lire().calendrier.filter((x) => x.aLui).map((x) => x.nom)).toEqual([...Array.from({ length: 7 }, (_, i) => `Vente privée ${i + 1}`), "Fête du village"]);
    // Trop proche pour préparer sa campagne : elle est là, avec la raison, et se retire.
    ajouter("Portes ouvertes", "2027-01-26");
    const proche = lire().deCote!;
    expect(proche.map((x) => [x.nom, x.quand, x.etat, !!x.aLui])).toEqual([["Portes ouvertes", "le 26 janvier", "trop_tard", true]]);
    fr(() => retirerLaDate(p(), proche[0].aLui!)); expect(lire().deCote).toBeUndefined();
    // Refusée hier, elle se reprend aujourd'hui, à l'écran comme avec SINA.
    const cle = lire().campagnes[0].cle; fr(() => refuser(p(), cle));
    expect(lire().campagnes.some((x) => x.cle === cle)).toBe(false); expect(lire().deCote).toMatchObject([{ cle, etat: "refusee" }]);
    fr(() => reprendre(p(), cle)); expect(lire().campagnes[0]).toMatchObject({ cle, etat: "proposee" }); expect(lire().deCote).toBeUndefined();
    // Une date d'une seule fois déjà passée ne prend plus la place d'une nouvelle.
    for (let i = 1; i <= 4; i++) ajouter(`Brocante ${i}`, `2027-04-0${i}`);
    expect(() => ajouter("Une de trop", "2027-09-01")).toThrow("Tu as déjà 12 dates à toi");
    const plusTard = Date.parse("2027-04-10T10:00:00Z");
    expect(() => fr(() => ajouterUneDate(p(), { nom: "Une de plus", jour: "2027-09-01", chaqueAnnee: false }, plusTard))).not.toThrow();
  });

  it("l'adresse : à lui seul ; un geste inconnu ou une campagne d'un autre est refusé", async () => {
    const { u, pid } = await client("Fleuriste, bouquets"), autre = await account(), ctx = { params: Promise.resolve({ id: pid }) };
    const envoyer = (corps: unknown) => POST(new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }), ctx);
    personne = autre;
    expect((await GET(new Request("http://localhost/api"), ctx)).status).toBe(404);
    expect((await envoyer({ geste: "refuser", cle: "saintValentin-2027" })).status).toBe(404);
    personne = u;
    expect((await (await GET(new Request("http://localhost/api"), ctx)).json()).saison.campagnes[0].etat).toBe("proposee");
    expect((await envoyer({ geste: "effacer", cle: "saintValentin-2027" })).status).toBe(400);
    expect((await envoyer({ geste: "preparer", cle: "noel-1999" })).status).toBe(404);
    expect((await (await envoyer({ geste: "preparer", cle: "saintValentin-2027" })).json()).saison.campagnes[0].etat).toBe("en_preparation");
    personne = null;
  });
});
