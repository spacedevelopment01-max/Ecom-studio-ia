// Pilote prépare les vidéos une à la fois, et seulement celles du jour (en retard) et du lendemain. 3.37, la règle du propriétaire du
// 2 janvier 2027 : « clap ne doit faire que les vidéo du jour où du lendemain au plus tard jamais les autres avant ». Elle remplace
// celle du 3 décembre 2026 (« toutes les vidéos du lendemain et pas les autres »), où une vidéo du jour en retard restait à faire.
import { describe, expect, it } from "vitest";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const simuler = `
import sys, json, datetime
sys.path.insert(0, 'outils'); import pilote as P
aujourdhui = datetime.date.today().isoformat()
plan = [{'jour': 1, 'heure': '12h30', 'titre': 'A1'}, {'jour': 1, 'heure': '18h30', 'titre': 'A2'},
        {'jour': 2, 'heure': '12h30', 'titre': 'B1'}, {'jour': 2, 'heure': '18h30', 'titre': 'B2'}] + [{'jour': j, 'heure': '12h30', 'titre': 'X'} for j in range(3, 9)]
e = {'pilote': {'actif': True, 'heure': sys.argv[1], 'depuis': aujourdhui}, 'plan_debut': aujourdhui, 'plan': plan, 'demandes': []}
lancees = []
for tour in range(8):
    P.pilote({'id': 'c'}, e)
    nv = [d for d in e['demandes'] if d['type'] == 'nouvelle_video']
    en_cours = [d for d in nv if d['statut'] == 'en_attente']
    if len(en_cours) > 1: print(json.dumps({'erreur': 'plusieurs en même temps'})); sys.exit()
    for d in en_cours: lancees.append(d['sujet']); d['statut'] = 'faite'
print(json.dumps({'lancees': lancees}))
`;
const lancer = (heure: string) => JSON.parse(execFileSync("python3", ["-c", simuler, heure], { cwd: KIT, encoding: "utf8" }));

describe("Pilote prépare le jour même en retard, puis le lendemain, une vidéo à la fois", () => {
  it("celles d'aujourd'hui pas encore faites, puis celles de demain, jamais un jour plus loin, jamais deux en même temps", () => {
    expect(lancer("0h00").lancees).toEqual(["A1", "A2", "B1", "B2"]);
  });
  it("avant l'heure choisie : celles d'aujourd'hui en retard seulement", () => {
    const h = new Date().getHours();
    if (h >= 23) return;   // le test n'a de sens qu'avant 23 h
    expect(lancer("23h59").lancees).toEqual(["A1", "A2"]);
  });
  const un = (demandes: unknown[]) => JSON.parse(execFileSync("python3", ["-c", `
import sys, json, datetime
sys.path.insert(0, 'outils'); import pilote as P
hier = (datetime.date.today() - datetime.timedelta(days=1)).isoformat()
e = {'pilote': {'actif': True, 'heure': '0h00'}, 'plan_debut': hier, 'plan': [{'jour': j, 'heure': '12h30', 'titre': 'J%d' % j} for j in range(1, 12)], 'demandes': json.loads(sys.argv[1])}
P.pilote({'id': 'c'}, e); print(json.dumps([[d.get('plan'), d['statut']] for d in e['demandes']]))`, JSON.stringify(demandes)], { cwd: KIT, encoding: "utf8" }));
  const dem = (plan: number, o = {}) => ({ id: "d" + plan, type: "nouvelle_video", source: "pilote", plan, statut: "en_attente", ...o });
  it("une demande restée d'hier (ordinateur éteint) est retirée, celle d'aujourd'hui part ; une vidéo déjà commencée hier se termine d'abord", () => {
    expect(un([dem(0)])).toEqual([[0, "annulee"], [1, "en_attente"]]);
    expect(un([dem(0, { lancements: 1 })])).toEqual([[0, "en_attente"]]);
  });
  it("une demande pour un jour lointain (case déplacée depuis) ne bloque pas celle d'aujourd'hui", () => {
    expect(un([dem(8)])).toEqual([[8, "en_attente"], [1, "en_attente"]]);
  });
});
