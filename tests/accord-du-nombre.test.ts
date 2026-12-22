/** « 3 photo(s) » ne se montre plus à un client : le pluriel suit le nombre, sur chaque écran et dans chaque réponse. */
import { expect, it } from "vitest";
import { accorder, pick } from "../src/lib/i18n";
import { L, runWithLang } from "../src/lib/i18n-server";

it("la marque du pluriel suit le nombre qui la précède, dans la même phrase", () => {
  for (const [a, b] of [
    ["1 publication(s) prête(s).", "1 publication prête."],
    ["3 publication(s) prête(s).", "3 publications prêtes."],
    ["0 photo(s) posée(s)", "0 photo posée"],
    ["2 logo(s), 1 image(s) et 4 essai(s)", "2 logos, 1 image et 4 essais"],
    ["Image(s) mise(s) de côté", "Images mises de côté"],
    ["1 site prêt. Photo(s) à revoir.", "1 site prêt. Photos à revoir."],
    ["3 visuel(s) dans 1 dossier(s)", "3 visuels dans 1 dossier"],
    ["Il manque 1,5 kg de tissu(s)", "Il manque 1,5 kg de tissu"],
    ["fn(s) et map(x) restent du code (s)", "fns et mapx restent du code (s)"],
    ["Le prix (TTC) ne change pas.", "Le prix (TTC) ne change pas."],
    ["1 bien(s) (est|sont) visible(s)", "1 bien est visible"],
    ["3 photo(s) n'(a|ont) pas pu être reprise(s)", "3 photos n'ont pas pu être reprises"],
  ]) expect(accorder(a, "fr"), a).toBe(b);
  expect(accorder("0 post(s), 1 image(s), 2 box(es)", "en")).toBe("0 posts, 1 image, 2 boxes");
});
it("chaque texte passe par là : l'écran, le serveur", () => {
  expect(pick("fr", "2 essai(s)", "2 test(s)")).toBe("2 essais");
  expect(runWithLang({ ui: "en" }, () => L("1 essai(s)", "1 test(s)"))).toBe("1 test");
  expect(L({ a: 1 }, { a: 2 })).toEqual({ a: 1 });
});
