// Clap 2.61 (fabrique-videos/kit) : les présentations des réseaux respectent leur longueur maximale (YouTube 1000 caractères,
// Instagram 150, TikTok 80, un émoji comptant pour 2) : outils/etat.py refuse une présentation trop longue, la page compte
// les caractères et propose « Raccourcir ».
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
function etat(args: string[]) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-bios-"));
  fs.mkdirSync(path.join(d, "donnees", "comptes", "essai"), { recursive: true });
  fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "essai", comptes: [{ id: "essai", nom: "Essai" }] }));
  fs.writeFileSync(path.join(d, "donnees", "comptes", "essai", "etat.json"), JSON.stringify({ demandes: [], videos: {}, ordre_videos: [] }));
  for (const f of ["outils"]) fs.cpSync(path.join(KIT, f), path.join(d, f), { recursive: true });
  const r = spawnSync("python3", ["outils/etat.py", ...args, "--compte", "essai"], { cwd: d, encoding: "utf8" });
  return { r, e: JSON.parse(fs.readFileSync(path.join(d, "donnees", "comptes", "essai", "etat.json"), "utf8")) };
}

describe("la longueur des présentations", () => {
  it("etat.py refuse une présentation TikTok de plus de 80 caractères ou Instagram de plus de 150", () => {
    const longue = "Des quiz courts, trois secondes pour répondre : cinéma, espace, plantes, records et histoire vraie.";
    const { r, e } = etat(["ecrire", "bande_annonce", JSON.stringify({ theme: "Quiz", bios: { tiktok: longue, instagram: "ok", youtube: "ok" } })]);
    expect(r.status).toBe(2);
    expect(r.stdout).toContain("la présentation TikTok fait");
    expect(r.stdout).toContain("80 au plus");
    expect(e.bande_annonce).toBeUndefined();
    const ig = etat(["ecrire", "chaine.bios.instagram", JSON.stringify("x".repeat(149) + "🎬")]);
    expect(ig.r.status).toBe(2);   // un émoji compte pour 2 : 151
  });
  it("une présentation à la bonne longueur s'écrit", () => {
    const { r, e } = etat(["ecrire", "bande_annonce", JSON.stringify({ bios: { tiktok: "Des quiz de 3 secondes. Tu fais combien ?", instagram: "🎬 Des quiz courts\n✅ Réponses vérifiées", youtube: "y".repeat(900) } })]);
    expect(r.status).toBe(0);
    expect(e.bande_annonce.bios.tiktok).toBe("Des quiz de 3 secondes. Tu fais combien ?");
  });
  it("les consignes, le serveur et la page connaissent les limites", () => {
    expect(fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8")).toContain("YouTube 1000 caractères, Instagram 150, TikTok 80");
    expect(fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8")).toContain("d.bios[k].slice(0, {youtube: 1000, tiktok: 80, instagram: 150}[k])");
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(p).toContain("const BIO_MAX = {youtube: 1000, tiktok: 80, instagram: 150}");
    expect(p).toContain('data-a="raccourcirBio"');
    expect(p).toContain('maxlength="${Math.max(BIO_MAX[r], bio.length)}"');
  });
});
