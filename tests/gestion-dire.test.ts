/** Un devis qui se lit comme on parle (22 décembre 2026) : « 2 heures », et pour objet ce que la personne demande, pas sa politesse. */
import { expect, it } from "vitest";
import { demandeRedite, objetDeLaDemande, quantiteDite, uniteDevinee } from "@/lib/gestion/dire";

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
    ["Bonjour, j'ai une fuite sous l'évier, au plus vite svp.", "Fuite sous l'évier, au plus vite"],
    ["Bonjour !", ""], ["", ""],
  ];
  for (const [message, objet] of cas) expect(objetDeLaDemande(message), message).toBe(objet);
});

it("dans une réponse, sa demande se redit : l'objet quand il est nommé, sinon ses mots à elle, entiers", () => {
  const cas: [string, object | null][] = [
    ["Bonjour, j'aimerais refaire l'éclairage du salon et de la cuisine. Pouvez-vous me faire un devis ?", { objet: "Refaire l'éclairage du salon et de la cuisine" }],
    ["Nous voudrions un devis pour douze tapis et douze briques.", { objet: "Douze tapis et douze briques" }],
    ["Je voudrais prendre rendez-vous pour deux prises.", { objet: "Prendre rendez-vous pour deux prises" }],
    ["Bonjour, le tapis rose est-il encore disponible ? Je voudrais l'offrir samedi.", { phrase: "Le tapis rose est-il encore disponible ?" }],
    ["Ma commande est arrivée abîmée.", { phrase: "Ma commande est arrivée abîmée" }],
    ["Urgent : plus de courant dans la maison, le disjoncteur saute.", { phrase: "Plus de courant dans la maison, le disjoncteur saute" }],
    ["Je voudrais savoir si vous livrez en Belgique, merci d'avance", { phrase: "Je voudrais savoir si vous livrez en Belgique" }],
    ["J'ai besoin d'une coupe et d'un brushing samedi", { phrase: "J'ai besoin d'une coupe et d'un brushing samedi" }],
    ["Pouvez-vous me dire vos délais ?", { phrase: "Pouvez-vous me dire vos délais ?" }],
    ["Bonjour !", null], ["", null],
  ];
  for (const [message, attendu] of cas) expect(demandeRedite(message), message).toEqual(attendu);
  const long = demandeRedite(`Bonjour, ${"notre maison ancienne ".repeat(12)}`) as { phrase: string };
  expect(long.phrase.length).toBeLessThanOrEqual(140); expect(long.phrase).toMatch(/^Notre maison .*…$/);
  expect(demandeRedite("Hello, do you deliver to Belgium?", "en")).toEqual({ phrase: "Do you deliver to Belgium?" });
});
