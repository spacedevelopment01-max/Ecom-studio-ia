/** Un fichier envoyé en entier, une partie (vidéo), et une lecture coupée en route par le client : aucune erreur, aucun fichier laissé ouvert. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { fluxDuFichier } from "@/lib/flux-fichier";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "flux-")), gros = path.join(dossier, "gros.bin"), octets = Buffer.alloc(3_000_000, 7);
octets[0] = 1; octets[octets.length - 1] = 9;
fs.writeFileSync(gros, octets);

it("le fichier arrive entier, puis une partie seulement", async () => {
  expect(Buffer.compare(Buffer.from(await new Response(fluxDuFichier(gros)).arrayBuffer()), octets)).toBe(0);
  const partie = Buffer.from(await new Response(fluxDuFichier(gros, { start: 2_999_990, end: 2_999_999 })).arrayBuffer());
  expect([partie.length, partie[9]]).toEqual([10, 9]);
});

it("coupé en route, cent fois : rien ne se ferme deux fois", async () => {
  const graves: unknown[] = [], noter = (e: unknown) => graves.push(e);
  process.on("uncaughtException", noter);
  try {
    for (let k = 0; k < 100; k++) {
      const r = new Response(fluxDuFichier(gros)).body!.getReader();
      if (k % 3) await r.read();
      await r.cancel();
    }
    await new Promise((r) => setTimeout(r, 200));
  } finally { process.off("uncaughtException", noter); }
  expect(graves).toEqual([]);
});

it("un fichier disparu se dit à la lecture, sans arrêter le serveur", async () => {
  await expect(new Response(fluxDuFichier(path.join(dossier, "absent.bin"))).arrayBuffer()).rejects.toThrow();
});
