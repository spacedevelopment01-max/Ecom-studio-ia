// Clap 2.71 (fabrique-videos/kit) : le programme à la main. Une publication se touche à n'importe quel créneau : la tourner,
// la remplacer par une autre ou la retirer (la vidéo reste dans Clap) ; une case vide à venir reçoit une seule publication
// (un sujet et un style, ou une vidéo déjà prête). Jamais une vidéo partie ou programmée chez Post for Me (« Ne plus la
// publier » d'abord), ni une en train d'être tournée, ni un créneau passé ou déjà pris.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8"), p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const ligne = (debut: string) => s.split("\n").find((l) => l.startsWith(debut))!;
const bloc = (debut: string, fin: string) => s.slice(s.indexOf(debut), s.indexOf(fin));
const F = new Function(["const pad2 = (n) => String(n).padStart(2, '0');", ligne("const jourIso"), ligne("const minutesDe"), ligne("const heureTxt"), ligne("const memeHeure"),
  ligne("function moment("), ligne("const quandTxt"), bloc("function retirerDuProgramme", "function marquerPubliee"), "return {retirerDuProgramme, ajouterAuProgramme};"].join("\n"))();
const demain = () => { const d = new Date(); return d.toISOString().slice(0, 10); };
const etat = () => ({plan_debut: demain(), videos: {v1: {id: "v1", titre: "Prête", video: {fichier: "x.mp4"}}, v2: {id: "v2", publier: {jour: 3, heure: "18h30"}},
  v3: {id: "v3", publication_auto: {statut: "programmee"}}, v4: {id: "v4", publiee: "2026-12-01"}},
  plan: [{jour: 2, heure: "12h30", titre: "A"}, {jour: 3, heure: "18h30", titre: "B", faite: "v2"}, {jour: 4, heure: "12h30", titre: "C"}],
  demandes: [{type: "nouvelle_video", plan: 0, statut: "en_attente"}, {type: "nouvelle_video", plan: 2, statut: "en_cours"}]} as any);

describe("le programme à la main", () => {
  it("retirer : une entrée pas tournée (sa demande en attente est annulée), une vidéo (qui reste dans Clap)", () => {
    const e = etat();
    F.retirerDuProgramme(e, {plan: 0}); expect(e.plan[0].supprimee).toBe(true); expect(e.demandes[0].statut).toBe("annulee");
    F.retirerDuProgramme(e, {plan: 1}); expect(e.plan[1].supprimee).toBe(true); expect(e.videos.v2.publier).toBeUndefined(); expect(e.videos.v2.pas_par_pilote).toBe(true);
    expect(e.videos.v2).toBeDefined();
  });
  it("jamais une entrée en train d'être tournée, ni une vidéo programmée chez Post for Me ou partie", () => {
    const e = etat();
    expect(() => F.retirerDuProgramme(e, {plan: 2})).toThrow(/en ce moment/);
    expect(() => F.retirerDuProgramme(e, {video: "v3"})).toThrow(/Ne plus la publier/);
    expect(() => F.retirerDuProgramme(e, {video: "v4"})).toThrow(/déjà partie/);
  });
  it("ajouter dans une case vide : un sujet et un style, sans sujet (Clap choisit), ou une vidéo prête ; jamais une case prise ou passée", () => {
    const e = etat();
    expect(F.ajouterAuProgramme(e, {jour: 5, heure: "18h30", sujet: "Le chat marin", style: "vraifaux"})).toContain("« Le chat marin »");
    expect(e.plan.at(-1)).toMatchObject({jour: 5, heure: "18h30", titre: "Le chat marin", style: "vraifaux", par: "toi"});
    F.ajouterAuProgramme(e, {jour: 6, heure: "12h30"}); expect(e.plan.at(-1).titre).toBe("");
    F.ajouterAuProgramme(e, {jour: 7, heure: "12h30", video: "v1"}); expect(e.videos.v1.publier).toEqual({jour: 7, heure: "12h30"});
    expect(() => F.ajouterAuProgramme(e, {jour: 4, heure: "12h30", sujet: "x"})).toThrow(/déjà une publication/);
    expect(() => F.ajouterAuProgramme(e, {jour: 3, heure: "18h30", sujet: "x"})).toThrow(/déjà une publication/);
    expect(() => F.ajouterAuProgramme(e, {jour: 1, heure: "0h00", sujet: "x"})).toThrow(/déjà passé/);
  });
  it("remplacer : l'ancienne est retirée, la nouvelle prend sa case", () => {
    const e = etat();
    F.ajouterAuProgramme(e, {jour: 2, heure: "12h30", sujet: "D", remplacer: {plan: 0}});
    expect(e.plan[0].supprimee).toBe(true); expect(e.plan.at(-1)).toMatchObject({jour: 2, heure: "12h30", titre: "D"});
  });
  it("une case lancée mais finie sans vidéo n'est plus « en tournage » : elle est « pas tournée », avec la raison", () => {
    const pick = (nom: string) => { const i = p.indexOf(nom); return p.slice(i, p.indexOf("\n", p.indexOf("\n", i) + 1)); };
    const code = p.slice(p.indexOf("const demandesPlan"), p.indexOf("V.plateau = () =>"));
    const f = new Function("E", code + "\nreturn {planLance, planPasTournee};");
    const E: any = {videos: {v1: {id: "v1"}}, plan: [{titre: "A"}, {titre: "B"}, {titre: "C"}, {titre: "D"}],
      demandes: [{type: "nouvelle_video", plan: 0, statut: "en_attente"}, {type: "nouvelle_video", plan: 1, statut: "faite", video: "v1"},
        {type: "nouvelle_video", plan: 2, statut: "faite", reponse: "Ce sujet est déjà traité sur ta chaîne."}]};
    const F = f(E);
    expect([0, 1, 2, 3].map(F.planLance)).toEqual([true, true, false, false]);
    expect(F.planPasTournee(2)).toBe("Ce sujet est déjà traité sur ta chaîne."); expect(F.planPasTournee(3)).toBeNull();
    expect(p).toContain("st = 'pas tournée'");
    expect(p).toContain("Pilote la prépare la veille");
  });
  it("la page : chaque publication se touche, une case vide aussi ; Pilote saute les entrées retirées et choisit le sujet d'une entrée sans sujet", () => {
    expect(p).toContain("btn('remplacerProg', 'La remplacer par une autre'"); expect(p).toContain("La retirer du programme"); expect(p).toContain("function panneauCaseVide()");
    expect(p).toContain("if (cell && !G.choisie && cell.classList.contains('libre') && !cell.classList.contains('passe'))");
    expect(p).toContain("titre = v?.titre || p?.titre || 'Sujet choisi par Clap'");
    const pi = fs.readFileSync(path.join(KIT, "outils/pilote.py"), "utf8");
    expect(pi).toContain("and not x.get('supprimee')");
    const et = fs.readFileSync(path.join(KIT, "outils/etat.py"), "utf8");
    expect(et).toContain("P[pl]['faite'] = a[1]");
    expect(et).toContain("v.setdefault('publier', {'jour': P[pl]['jour'], 'heure': P[pl]['heure']})"); expect(pi).toContain("champs.update(sujet=None, choisi_par_clap=True)");
  });
});
