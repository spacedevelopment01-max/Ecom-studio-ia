/** Règles françaises d'une publication et photo supprimée qui sert encore (22 décembre 2026). */
import { describe, expect, it } from "vitest";
import { pendantLesSoldes, parleDeSoldes, reductionEcrite, reglesFrancaises } from "@/lib/social-v2/regles-francaises";

const AT = Date.UTC(2026, 11, 28, 17), codes = (o: Partial<Parameters<typeof reglesFrancaises>[0]>) => reglesFrancaises({ texte: "", at: AT, aliments: false, imageCreee: false, ...o }).map((x) => x.code);
describe("Règles d'une publication", () => {
  it("« soldes » seulement pendant les soldes, à la date de parution", () => {
    expect(pendantLesSoldes(AT)).toBe(false); expect(pendantLesSoldes(Date.UTC(2027, 0, 15, 10))).toBe(true);
    expect(codes({ texte: "Nos soldes démarrent" })).toEqual(["soldes_hors_periode"]); expect(codes({ texte: "Nos soldes démarrent", at: Date.UTC(2027, 0, 15, 10) })).toEqual([]);
    expect(parleDeSoldes("Le solde de la commande")).toBe(false);
  });
  it("des aliments jamais au-delà de 34 %", () => {
    expect(codes({ texte: "-40 % sur le miel", aliments: true })).toEqual(["aliments_34"]); expect(codes({ texte: "-34 % sur le miel", aliments: true })).toEqual([]);
    expect(codes({ texte: "-40 % sur les tapis" })).toEqual([]); expect(codes({ texte: "-40 % sur le miel", aliments: true, at: Date.UTC(2028, 5, 1) })).toEqual([]);
    expect(reductionEcrite("Un acheté, un offert")).toBe(50); expect(reductionEcrite("Coton 100 % bio")).toBe(0);
  });
  it("une image créée n'est jamais une preuve", () => { expect(codes({ texte: "Avant / après en trois semaines", imageCreee: true })).toEqual(["image_creee_preuve"]); expect(codes({ texte: "Avant / après en trois semaines" })).toEqual([]); });
});
describe("Fichier qui sert ailleurs", async () => {
  const { createUser } = await import("@/lib/auth"); const { id, now, run } = await import("@/lib/db");
  const { seedImageFixture } = await import("./image-v2-fixtures"); const { ouSertLeFichier } = await import("@/lib/fichiers-utilises");
  it("dit dans quelle publication, avec le lien pour l'ouvrir ; un inconnu ne sert nulle part", async () => {
    const u = await createUser(`fic-${Date.now()}@test.fr`, "motdepasse-test", "A"), pid = seedImageFixture(u.id, "cosmetic"), x = id(), a = id();
    expect(ouSertLeFichier({ id: pid }, a)).toEqual([]);
    run("INSERT INTO posts (id, project_id, network, format, status, timezone, title, caption, media, publish_key, engine, created_at, updated_at) VALUES (?,?,'instagram','image','review','Europe/Paris','Le soir','c',?,?,'v2',?,?)", x, pid, JSON.stringify([a]), `k-${x}`, now(), now());
    expect(ouSertLeFichier({ id: pid }, a)).toMatchObject([{ type: "publication", label: "Le soir", page: `publications?ouvrir=${x}#publications` }]);
    expect(ouSertLeFichier({ id: "autreprojet12345" }, a)).toEqual([]);
  });
});
