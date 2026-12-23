/**
 * LES EXEMPLES DU STUDIO DANS LE CIEL : seul l'administrateur en marque, et seulement parmi SES projets ; tout le monde les voit à leur
 * place, avec sa phrase, et les visite sans rien modifier. Aucun exemple : rien n'apparaît. Aucune IA.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => { const vrai = await orig<typeof import("@/lib/auth")>(); return { ...vrai, requireUser: async () => personne, requireAdmin: async () => { if (personne?.role !== "admin") throw new vrai.HttpError(403, "Accès réservé"); return personne; } }; });
import { account, project } from "./conversation209-fixtures";
import { all, run } from "@/lib/db";
import { aLaUne } from "@/lib/ciel/a-la-une";
import { cielCommun, cleDuProjet, ouvrirAuxVisites, visiteDepuisLeBadge, visiteDuProjet } from "@/lib/ciel/ciel-commun";
import { lesExemples, marquerExemple, PHRASE_MAX } from "@/lib/ciel/exemples";
import { projetEtLesAutres } from "@/lib/ciel/projet-et-les-autres";
import { placesCommun } from "@/lib/ciel/vue";
import { POST } from "@/app/api/ciel/exemple/route";

process.env.STUDIO_SYNA_AGENT = "1";
const client = async (nom: string, role: "client" | "admin" = "client") => { const u = await account(), pid = project(u) as string; run("UPDATE users SET role=? WHERE id=?", role, u.id); run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: nom, tagline: "Une phrase.", palette: { primary: "#D9A066" } }), pid); return { u: { ...u, role } as typeof u, pid }; };
const envoyer = (corps: unknown) => POST(new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }));
beforeEach(() => { run("UPDATE projects SET ciel_exemple=NULL, ciel_ouvert=0"); run("DELETE FROM ciel_une"); });

describe("les exemples du Studio", () => {
  it("aucun exemple : rien n'apparaît", async () => {
    const c = await client("Copeau");
    expect(cielCommun(c.u.id).exemples).toEqual([]);
    expect(projetEtLesAutres(c.u, c.pid)).not.toHaveProperty("exemple");
  });

  it("seul l'administrateur en marque, parmi ses propres projets ; la phrase est la sienne, coupée si elle est trop longue", async () => {
    const admin = await client("Studio", "admin"), c = await client("Copeau");
    expect(marquerExemple(c.u, c.pid, "Moi aussi")).toBe(false);
    expect(marquerExemple(admin.u, c.pid, "Le projet d'un client")).toBe(false);
    personne = c.u;
    expect((await envoyer({ projectId: c.pid, phrase: "Moi aussi" })).status).toBe(403);
    personne = admin.u;
    expect((await envoyer({ projectId: c.pid, phrase: "Le projet d'un client" })).status).toBe(404);
    expect((await envoyer({ projectId: admin.pid, phrase: "x".repeat(PHRASE_MAX + 1) })).status).toBe(400);
    expect(await (await envoyer({ projectId: admin.pid, phrase: "Du nom au site en ligne." })).json()).toEqual({ exemple: "Du nom au site en ligne." });
    expect(lesExemples()).toEqual([{ id: admin.pid, phrase: "Du nom au site en ligne." }]);
    expect(projetEtLesAutres(admin.u, admin.pid)!.exemple).toEqual({ phrase: "Du nom au site en ligne." });
    // Écrite à la main dans la base d'un client, la mention ne vaut rien ; un administrateur qui ne l'est plus non plus.
    run("UPDATE projects SET ciel_exemple='Faux' WHERE id=?", c.pid);
    expect(cielCommun(admin.u.id).exemples.map((e) => e.nom)).toEqual(["Studio"]);
    expect(visiteDuProjet(cleDuProjet(c.pid), admin.u.id)).toBeNull();
    run("UPDATE users SET role='client' WHERE id=?", admin.u.id);
    expect(cielCommun(c.u.id).exemples).toEqual([]);
    personne = null;
  });

  it("tout le monde les voit à leur place, avec leur phrase, et les visite, même fermés aux visites ; ils ne comptent pas parmi « les autres »", async () => {
    const admin = await client("Studio", "admin"), c = await client("Copeau"), cle = cleDuProjet(admin.pid);
    const avant = cielCommun(c.u.id).total;
    expect(visiteDuProjet(cle, c.u.id)).toBeNull();
    marquerExemple(admin.u, admin.pid, "Du nom au site en ligne.");
    const ciel = cielCommun(c.u.id);
    expect(ciel.exemples).toEqual([{ cle, nom: "Studio", phrase: "Du nom au site en ligne.", forme: expect.any(Array), couleurs: expect.any(Array), etats: expect.any(Array) }]);
    expect(ciel.autres.some((a) => a.cle === cle)).toBe(false);
    expect(ciel.total).toBe(avant - 1);
    expect(JSON.stringify(ciel)).not.toContain(admin.pid);
    expect(visiteDuProjet(cle, c.u.id)).toMatchObject({ nom: "Studio", exemple: "Du nom au site en ligne." });
    // Sans badge allumé, un exemple ne s'ouvre pas depuis Internet pour autant.
    expect(visiteDepuisLeBadge(cle)).toBeNull();
    marquerExemple(admin.u, admin.pid, null);
    expect(cielCommun(c.u.id).exemples).toEqual([]);
    expect(visiteDuProjet(cle, c.u.id)).toBeNull();
  });

  it("un exemple ne prend jamais la une d'un client, et leur amas ne se mélange à aucun autre", async () => {
    const admin = await client("Studio", "admin"), c = await client("Copeau");
    ouvrirAuxVisites(admin.u.id, admin.pid, true); marquerExemple(admin.u, admin.pid, "Du nom au site en ligne.");
    expect(aLaUne()).toBeNull();
    ouvrirAuxVisites(c.u.id, c.pid, true);
    expect(aLaUne()!.projectId).toBe(c.pid);
    expect(all("SELECT 1 FROM notifications WHERE project_id=?", admin.pid)).toHaveLength(0);
    const { places, amas } = placesCommun([...Array.from({ length: 12 }, (_, i) => ({ cle: `e${i}`, metier: " exemples" })), ...Array.from({ length: 30 }, (_, i) => ({ cle: `a${i}`, metier: ["gout", "style", "maison"][i % 3] }))]);
    expect(amas[0]).toMatchObject({ metier: " exemples", n: 12 });
    const pts = Object.values(places);
    for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(260);
  });
});
