/** Un devis qui se lit comme on parle (22 décembre 2026) : « 2 heures », et pour objet ce que la personne demande, pas sa politesse. */
import { expect, it } from "vitest";
import { objetDeLaDemande, quantiteDite, uniteDevinee } from "@/lib/gestion/dire";

it("l'unité s'accorde, les abréviations ne bougent pas", () => {
  const n = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  expect(quantiteDite(1, "forfait")).toBe("1 forfait");
  expect(quantiteDite(2, "heure")).toBe("2 heures");
  expect(quantiteDite(1.5, "heure")).toBe("1,5 heure");
  expect(quantiteDite(3, "mètre carré")).toBe("3 mètres carrés");
  expect(quantiteDite(12.5, "m²")).toBe("12,5 m²");
  expect(quantiteDite(4, "kg")).toBe("4 kg");
  expect(quantiteDite(2, "mois")).toBe("2 mois");
  expect(quantiteDite(2, "heures")).toBe("2 heures");
  expect(n(quantiteDite(1200, "unité"))).toBe("1 200 unités");
  expect(quantiteDite(2.5, "hour", "en")).toBe("2.5 hours");
});

it("l'unité qu'il n'a pas dite se devine à son mot, jamais « 2 forfaits »", () => {
  expect(uniteDevinee("Main d'œuvre", 2, true)).toBe("heure");
  expect(uniteDevinee("Heure de travail", 1, true)).toBe("heure");
  expect(uniteDevinee("Journée de conseil", 3, true)).toBe("jour");
  expect(uniteDevinee("Déplacement", 1, true)).toBe("forfait");
  expect(uniteDevinee("Disjoncteur", 4, true)).toBe("unité");
  expect(uniteDevinee("Bougie", 1, false)).toBe("unité");
});

it("l'objet du devis est ce que la personne demande", () => {
  const cas: [string, string][] = [
    ["Bonjour, je voudrais un devis pour refaire le tableau électrique d'une maison de 110 m². Quand seriez-vous disponible ?", "Refaire le tableau électrique d'une maison de 110 m²"],
    ["Merci pour votre passage, vous pouvez m'envoyer le devis pour la réparation ?", "Réparation"],
    ["Bonjour, j'aimerais refaire l'éclairage du salon", "Refaire l'éclairage du salon"],
    ["Bonsoir Madame, nous recherchons un traiteur pour 40 personnes. Merci !", "Traiteur pour 40 personnes"],
    ["Pourriez-vous me faire un devis concernant la taille de ma haie ?", "Taille de ma haie"],
    ["J'ai besoin d'une coupe et d'un brushing samedi", "Coupe et d'un brushing samedi"],
    ["Fuite sous l'évier de la cuisine", "Fuite sous l'évier de la cuisine"],
    ["Bonjour !", ""], ["", ""],
  ];
  for (const [message, objet] of cas) expect(objetDeLaDemande(message), message).toBe(objet);
});
