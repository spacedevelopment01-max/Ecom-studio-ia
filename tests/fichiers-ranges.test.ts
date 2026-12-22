/**
 * LES FICHIERS SE RANGENT TOUT SEULS (22 décembre 2026). « Ranger les fichiers · 85 en attente » s'affichait dans la
 * conversation d'un projet fini : une corvée pour le client. Chaque fichier va dans le dossier de son rôle dès sa création ;
 * ce que le client laisse exprès à la racine y reste. Aucune IA.
 */
import { describe, expect, it } from "vitest";
import sharp from "sharp";

describe("Fichiers — rangés dès leur création", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { folderByKey, rangerLesAnciensFichiers, saveAsset } = await import("@/lib/library");
  const { looseFiles } = await import("@/lib/syna-agent/parcours-preuves");
  const { setSetting } = await import("@/lib/settings");
  const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#336699" } }).png().toBuffer();

  it("un fichier sans dossier va dans celui de son rôle ; « à la racine » reste un choix du client", async () => {
    const u = await account(), pid = project(u) as string;
    const de = async (name: string, role: string, extra: object = {}) => (await saveAsset({ projectId: pid, userId: u.id, name, role, mime: "image/png", data: png, origin: "generated", ...extra })).folder_id;
    expect(await de("planche-A-hero.png", "brand-board")).toBe(folderByKey(pid, "brand.guide"));
    expect(await de("logo-principal.png", "logo")).toBe(folderByKey(pid, "brand.logos"));
    expect(looseFiles(pid)).toBe(0);
    expect(await de("posé là exprès.png", "original", { folderId: null })).toBeNull();
  });

  it("les fichiers d'avant sont rangés une seule fois, sans rien supprimer ni renommer", async () => {
    const u = await account(), pid = project(u) as string, vieux = id();
    run("INSERT INTO assets(id,project_id,user_id,folder_id,name,kind,role,mime,size,storage_key,origin,created_at) VALUES(?,?,?,NULL,'packshot 1.png','image','packshot','image/png',1,?,'upload',?)", vieux, pid, u.id, id(), now());
    setSetting("fichiers.anciens_ranges", null);
    expect(rangerLesAnciensFichiers()).toBeGreaterThan(0);
    expect(one("SELECT name, folder_id, deleted_at FROM assets WHERE id=?", vieux)).toEqual({ name: "packshot 1.png", folder_id: folderByKey(pid, "images.packshots"), deleted_at: null });
    expect(rangerLesAnciensFichiers()).toBe(0);
  });
});
