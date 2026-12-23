// Clap 2.41 (fabrique-videos/kit) : Pilote mis en avant. Une fenêtre « Préparer Pilote » vérifie tout avant d'allumer, dit
// combien de vidéos par jour, à quelles heures, où elles partent et ce que ça coûte ; le serveur refuse d'allumer s'il manque
// l'indispensable ; un bandeau sur le plateau, et une invitation (au plus une fois par semaine, jamais si refusée).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("Préparer Pilote", () => {
  const s = lire("app/serveur.mjs"), a = lire("app/auto.mjs"), p = lire("app/page.html");
  it("le serveur liste l'indispensable et le conseillé, et refuse d'allumer s'il manque l'indispensable", () => {
    const f = s.slice(s.indexOf("function pilotePret("), s.indexOf("function etatDemarrage()"));
    for (const id of ["chaine", "ia", "voix", "moteur", "programme"]) expect(f).toMatch(new RegExp(`id: '${id}', obligatoire: true`));
    for (const id of ["reseaux", "alertes", "demarrage"]) expect(f).toMatch(new RegExp(`id: '${id}', obligatoire: false`));
    expect(s).toMatch(/e\.pilote_pret = pilotePret\(c, e\)/);
    expect(a).toMatch(/if \(actif && !lire\(c\)\.pilote\?\.actif && ctx\.pilotePret\) \{ const pp = ctx\.pilotePret\(c\); if \(!pp\.pret\) return envoyer\(res, 400/);
  });
  it("la fenêtre dit combien, quand, où et combien ça coûte, et le bouton reste grisé tant que c'est rouge", () => {
    expect(p).toMatch(/function resumePilote\(plafond, heure\)/);
    expect(p).toMatch(/je prépare <b>\$\{c\.n === 1 \? 'la vidéo' : `les \$\{c\.n\} vidéos`\} du lendemain<\/b>, une à la fois/);
    expect(p).toMatch(/Elles partent à <b>/);
    // 3.33 : « je te préviens » seulement quand ses alertes sont allumées, et avec le vrai moment (dix minutes avant)
    expect(p).toMatch(/c’est toi qui publies<\/b>\$\{previent\(\) \? ', je te préviens 10 minutes avant, avec la vidéo' : /);
    expect(p).toMatch(/couvre environ <b>\$\{c\.joursPlafond\} jour/);
    expect(p).toMatch(/id="pl_allumer" \$\{pp\.pret \? '' : 'disabled/);
  });
  it("le bandeau du plateau et l'invitation", () => {
    expect(p).toMatch(/function bandeauPilote\(\)/);
    expect(p).toMatch(/Pilote est bloqué :/);
    expect(p).toMatch(/function inviterPilote\(\)/);
    expect(p).toMatch(/k === 'jamais' \|\| \(k && Date\.now\(\) - Number\(k\) < 7 \* 864e5\)/);
    expect(p).toMatch(/Ne plus me le proposer/);
  });
});
