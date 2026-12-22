/** Horaires et fermetures : le client choisit et lit des heures et des dates, la réservation garde son écriture à elle (22 décembre 2026). */
import fs from "node:fs";
import { expect, it } from "vitest";
import { creneaux, creneauxEntre, ecrireCreneaux, ecrireFermetures, ecrirePlages, fermetureDite, fermetures, heureDite, plages } from "@/lib/contenus/horaires-dits";

it("les heures : aller et retour, une plage à l'envers ne s'enregistre pas, deux qui se touchent se rejoignent", () => {
  expect(plages("09:00-12:00, 14:00-18:00")).toEqual([{ de: "09:00", a: "12:00" }, { de: "14:00", a: "18:00" }]);
  expect(ecrirePlages([{ de: "14:00", a: "18:00" }, { de: "09:00", a: "12:00" }])).toBe("09:00-12:00, 14:00-18:00");
  expect(ecrirePlages([{ de: "09:00", a: "" }, { de: "15:00", a: "14:00" }])).toBe("");
  expect(ecrirePlages([{ de: "09:00", a: "12:00" }, { de: "12:00", a: "18:00" }])).toBe("09:00-18:00");
  expect([heureDite(540), heureDite("09:30"), heureDite("09:30", "en")]).toEqual(["9 h", "9 h 30", "9:30"]);
});

it("les fermetures : un jour, une période, des jours de suite réunis ; jamais « Invalid Date »", () => {
  const l = fermetures("2026-12-24..2026-12-26, 2027-01-01");
  expect(l.map((f) => fermetureDite(f))).toEqual(["du 24 au 26 décembre 2026", "1er janvier 2027"]);
  expect(fermetures(["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"]).map((f) => fermetureDite(f))).toEqual(["du 24 au 26 décembre 2026", "du 31 décembre 2026 au 1er janvier 2027"]);
  expect(fermetureDite({ du: "2026-07-28", au: "2026-08-15" })).toBe("du 28 juillet au 15 août 2026");
  expect(fermetureDite({ du: "2026-12-24", au: "2026-12-26" }, "en")).toBe("24 to 26 December 2026");
  expect(ecrireFermetures([{ du: "2027-01-01", au: "2027-01-01" }, { du: "2026-12-24", au: "2026-12-26" }])).toBe("2026-12-24..2026-12-26, 2027-01-01");
  expect(fermetures("n'importe quoi, 2026-13")).toEqual([]);
});

it("les créneaux d'un service se posent d'un coup et s'enlèvent un par un", () => {
  expect(creneauxEntre("12:00", "13:30", 30)).toEqual(["12:00", "12:30", "13:00", "13:30"]);
  expect(creneauxEntre("20:00", "19:00", 30)).toEqual([]);
  expect(ecrireCreneaux([...creneaux("19:30, 19:00"), "19:00", "20:00"])).toBe("19:00, 19:30, 20:00");
});

it("ce qui s'enregistre est accepté par la réservation, et l'écran ne demande plus d'écrire un code", async () => {
  const regles = fs.readFileSync("src/lib/contenus/prestations.ts", "utf8");
  const motif = (n: string) => new RegExp(new RegExp(`const ${n} = /(.+)/;`).exec(regles)![1]);
  expect(motif("CLOSURES").test(ecrireFermetures(fermetures("2026-12-24..2026-12-26, 2027-01-01")))).toBe(true);
  expect(motif("HOURS").test(ecrirePlages(plages("09:00-12:00, 14:00-18:00")))).toBe(true);
  expect(motif("SLOTS").test(ecrireCreneaux(["12:00", "12:30"]))).toBe(true);
  const ecran = fs.readFileSync("src/components/studio/prestations-editor.tsx", "utf8");
  expect(ecran).not.toMatch(/Format :|2026-12-24\.\./);
  expect(fs.readFileSync("src/components/studio/tab-rendez-vous.tsx", "utf8")).toContain("fermetures(r.closures).map((x) => fermetureDite(x, lang))");
});
