import { describe, expect, it } from "vitest";
import { avec, base, ecrite, ouvrir, pilote, propre, salle } from "./clap-page";

// Refonte (3.33) : un ordinateur très lent pour la voix gratuite. Chez une cliente, une seconde de voix demande 245 secondes de calcul :
// 2 heures pour une vidéo de 30 secondes. La page disait « environ 123 minutes », puis « rien ne presse », et mettait son ordinateur
// en premier. Rejoué dans la vraie page.
const voix = (vitesse: number, modal = false) => (e: any) => { e.voix_gratuite = true; e.voix_libre = { ...(e.voix_libre || {}), prete: true, etat: "prete", vitesse, modal: { reliee: modal, vitesse: modal ? 1.2 : 0 }, cosy: { prete: true, possible: true } }; };
const video = () => ecrite("v1", { prix_voix: 0, duree: "courte" });

describe("3.33 : la voix sur un ordinateur lent", () => {
  it("le temps se dit comme on le dirait : minutes, puis heures", async () => {
    for (const [v, sec, dit] of [[1, 30, "environ une minute"], [6, 40, "environ 4 minutes"], [40, 45, "environ 30 minutes"], [95, 40, "environ 65 minutes"], [150, 40, "environ 1 heure et demie"], [245, 30, "environ 2 heures"], [245, 40, "environ 2 heures et demie"], [0, 40, ""]] as [number, number, string][]) {
      const o = await ouvrir(base(voix(v))); expect([v, sec, o.lire(`tempsVoix(${sec})`)]).toEqual([v, sec, dit]);
    }
  });
  it("un ordinateur habituel : rien ne change (son ordinateur d'abord, « rien ne presse » avec Modal)", async () => {
    const seul = salle(await ouvrir(avec([video()], [], voix(8))), "v1"); expect(propre(seul)).toContain("Je fabrique la voix · gratuit"); expect(propre(seul)).not.toMatch(/lent pour les voix|Modal/);
    const h = salle(await ouvrir(avec([video()], [], voix(8, true))), "v1"), t = propre(h); expect(t).toContain("Rien ne presse"); expect(h.indexOf("Sur mon ordinateur · gratuit")).toBeLessThan(h.indexOf("Avec Modal · plus rapide"));
  });
  it("un ordinateur lent : Clap le dit ; avec Modal relié, Modal passe en premier ; sinon il dit comment faire", async () => {
    const h = salle(await ouvrir(avec([video()], [], voix(245, true))), "v1"), t = propre(h);
    expect(t).toMatch(/Ton ordinateur est lent pour les voix : il mettrait environ \d heures?( et demie)?, et il serait ralenti pendant ce temps\. Modal la fait en quelques minutes : c’est ce que je te conseille\./);
    expect(t).not.toContain("Rien ne presse"); expect(h.indexOf("Avec Modal · quelques minutes")).toBeGreaterThan(0); expect(h.indexOf("Avec Modal · quelques minutes")).toBeLessThan(h.indexOf("Sur mon ordinateur · gratuit"));
    expect(h).toMatch(/btn-craie" data-a="payer" data-modal="1"/);
    const s = salle(await ouvrir(avec([video()], [], voix(245))), "v1"); expect(propre(s)).toContain("Lance-la quand tu n’en as pas besoin, et laisse-le allumé."); expect(s).toContain('<a href="#coulisses/videos">relie Modal</a>'); expect(propre(s)).toContain("Je fabrique la voix · gratuit");
  });
  it("Pilote : le résumé suit le choix (ordinateur ou Modal), et prévient quand les voix du jour ne tiendraient pas dans la journée", async () => {
    const lance = (v: number, modal: boolean, n: number) => ouvrir(base((e) => { pilote(e); voix(v, modal)(e); e.pilote.actif = false; e.horaires = { par_jour: n, heures: ["8h00", "10h00", "12h00", "14h00", "18h00", "20h00"].slice(0, n) }; }));
    let o = await lance(245, false, 6); expect(propre(o.lire("resumePilote(0, '7h00')"))).toMatch(/trop lent pour ce rythme : les voix du jour lui prendraient plus de 10 heures\. Relie Modal/);
    o = await lance(8, false, 6); expect(propre(o.lire("resumePilote(0, '7h00')"))).not.toContain("trop lent");
    o = await lance(245, true, 6); o.G.pilote_modal = false; expect(propre(o.lire("resumePilote(0, '7h00')"))).toContain("Choisis « Avec Modal » plus haut"); o.G.pilote_modal = true;
    const t = propre(o.lire("resumePilote(0, '7h00')")); expect(t).toContain("Chaque voix se fabrique avec Modal en environ 2 minutes"); expect(t).not.toContain("trop lent");
    expect(propre(o.lire("choixModalPilote()"))).toContain("Avec Modal, tes vidéos sont prêtes à l’heure");
  });
});
