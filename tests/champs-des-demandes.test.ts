/**
 * Les champs d'une demande reçue, rangés sous un seul nom (22 décembre 2026) : un site monté par SINA nomme ses champs avec les mots de la
 * marque ; le Studio disait « non donné » d'une ville pourtant écrite. Aucune IA, aucune base.
 */
import { describe, expect, it } from "vitest";
import { champDeLaBibliotheque, nomDuChamp, reponseDite } from "@/lib/sites/champs";
import { contactFields } from "@/lib/sites/requests";
import { fieldLabel, fieldLabelEn } from "@/lib/sites/field-label";
import { resumerDemande } from "@/lib/suivi/demandes";
import { TENUE_SECTIONS } from "@/lib/syna-agent/custom-theme/tenue";

describe("les champs d'une demande", () => {
  it("l'étiquette lue par le visiteur devient le nom que tout le Studio lit ; une inconnue reste telle quelle", () => {
    for (const [label, nom] of [["Votre nom", "name"], ["Ton prénom et ton nom", "name"], ["Ton téléphone", "phone"], ["Votre e-mail", "email"], ["La ville du chantier", "ville"], ["La ville", "ville"], ["Le jour souhaité", "jour"], ["La date choisie", "date"], ["Le matin ou l'après-midi", "moment"], ["La prestation", "prestation"], ["Les travaux", "prestation"], ["L'atelier", "prestation"], ["Quelques mots sur votre projet (facultatif)", "body"], ["Votre message", "body"], ["Votre e-mail ou votre téléphone", "contact"], ["Votre animal préféré", "Votre animal préféré"]] as const) expect(nomDuChamp(label), label).toBe(nom);
    // Les codes des thèmes du Studio ne bougent pas.
    for (const code of ["service", "message", "subject", "photos", "adresse", "date"]) expect(nomDuChamp(code)).toBe(code);
  });

  it("chaque vrai champ de la bibliothèque dit ce qu'il demande, quels que soient les mots de son étiquette", () => {
    const noms = new Set(TENUE_SECTIONS.filter((s) => s.pour === "services").flatMap((s) => [...s.html.matchAll(/<(?:input|select|textarea)\b[^>]*\sname="([^"]+)"/g)].map((m) => m[1])));
    // Les quantités d'un plat à emporter gardent le nom du plat ; « projet » et « type » filtrent la liste des biens, ils ne s'envoient pas.
    const reste = [...noms].filter((n) => !champDeLaBibliotheque(n) && !["poisson", "carottes", "projet", "type", "tn-pt-type"].includes(n));
    expect(reste).toEqual([]);
  });

  it("une demande entière : qui, quoi, où, quand, la prestation, et rien de « non donné » à tort", () => {
    const f = contactFields({ form_type: "contact", "contact[Ton prénom et ton nom]": "Camille Fictive", "contact[Votre e-mail ou votre téléphone]": "06 00 00 00 00", "contact[La prestation]": "Fuite", "contact[La ville]": "Bron", "contact[Le jour souhaité]": "2027-01-12", "contact[Le matin ou l'après-midi]": "apres-midi" })!;
    expect(f).toEqual({ name: "Camille Fictive", phone: "06 00 00 00 00", prestation: "Fuite", ville: "Bron", jour: "2027-01-12", moment: "l'après-midi" });
    expect(resumerDemande(f)).toEqual({ qui: "Camille Fictive", quoi: "Fuite", ou: "Bron", quand: "2027-01-12, l'après-midi", coordonnees: "06 00 00 00 00" });
    expect(resumerDemande({ ...f, body: "Une fuite sous l'évier." })).toMatchObject({ quoi: "Une fuite sous l'évier.", prestation: "Fuite" });
    expect(Object.keys(f).map(fieldLabel)).toEqual(["Nom", "Téléphone", "Prestation", "Ville", "Jour souhaité", "Plutôt"]);
    // L'écran en anglais : les mêmes champs, dans sa langue.
    expect(Object.keys(f).map(fieldLabelEn)).toEqual(["Name", "Phone", "Service", "Town", "Preferred day", "Time of day"]);
    expect([reponseDite("moment", "soir"), reponseDite("body", "soir")]).toEqual(["le soir", "soir"]);
  });
});
