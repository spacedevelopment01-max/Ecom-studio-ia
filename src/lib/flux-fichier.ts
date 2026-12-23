/**
 * ENVOYER UN FICHIER SANS FAUX PAS (23 décembre 2026). Un client qui change d'onglet coupe les images encore en route : le serveur fermait alors deux
 * fois le même flux et notait une erreur grave à chaque fois. Ici, la coupure arrête la lecture, ferme le fichier, et rien d'autre.
 */
import fs from "node:fs";

export function fluxDuFichier(file: string, o: { start?: number; end?: number } = {}): ReadableStream<Uint8Array> {
  const lecture = fs.createReadStream(file, o);
  let fini = false;
  return new ReadableStream<Uint8Array>({
    start(c) {
      lecture.on("data", (d) => {
        if (fini) return;
        c.enqueue(new Uint8Array(d as Buffer));
        // Le navigateur ne suit pas : on attend qu'il redemande.
        if ((c.desiredSize ?? 1) <= 0) lecture.pause();
      });
      lecture.once("end", () => { if (!fini) { fini = true; c.close(); } });
      lecture.once("error", (e) => { if (!fini) { fini = true; c.error(e); } });
    },
    pull() { lecture.resume(); },
    cancel() { fini = true; lecture.destroy(); },
  }, { highWaterMark: 4 });
}
