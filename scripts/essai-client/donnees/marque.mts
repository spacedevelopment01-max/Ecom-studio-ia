/** La carte du restaurant, les biens de l'agence, les réalisations des artisans et les prestations : ce que montrent les onglets propres à chaque métier. Tout est inventé. */
import type { Contexte } from "../studio.mts";

export async function remplir(c: Contexte): Promise<void> {
  const carte = await import(`${c.repo}/src/lib/contenus/carte`) as typeof import("../../../src/lib/contenus/carte");
  const biens = await import(`${c.repo}/src/lib/biens`) as typeof import("../../../src/lib/biens");
  const reals = await import(`${c.repo}/src/lib/contenus/realisations`) as typeof import("../../../src/lib/contenus/realisations");
  const photos = (pid: string, n: number, dep = 0) => c.db.all<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND kind='image' AND role!='logo' AND deleted_at IS NULL AND width>=600 ORDER BY name LIMIT ? OFFSET ?", pid, n, dep).map((a) => a.id);
  const essai = (quoi: string, f: () => void) => { try { f(); } catch (e) { console.log(`${quoi} : ${(e as Error).message.slice(0, 200)}`); } };
  await c.fr(() => {
    const r = c.clients.restaurant;
    if (r && !carte.listCarte(r.pid).categories.length) {
      const CARTE: [string, [string, string, number | null, string, boolean][]][] = [
        ["Entrées", [["Œuf parfait, crème de champignons", "Champignons de Paris rôtis, pain de seigle.", 9.5, "Œufs, lait, gluten", true], ["Velouté de potimarron", "Graines de courge torréfiées.", 8, "", true]]],
        ["Plats", [["Volaille fermière, jus corsé", "Purée de céleri, noisettes.", 21, "Lait, céleri, fruits à coque", false], ["Poisson du marché", "Beurre blanc, légumes de saison.", null, "", false]]],
        ["Desserts", [["Tarte aux pommes", "Pâte feuilletée, crème crue.", 8.5, "", true]]],
      ];
      for (const [titre, plats] of CARTE) {
        const cat = carte.addCategory(r.pid, titre);
        for (const [name, description, price, allergens, vegetarian] of plats) essai(`Plat ${name}`, () => { const i = carte.createItem(r.pid, { categoryId: cat.id, name, description, price, allergens, vegetarian }); if (price !== null && allergens) carte.setItemStatus(r.pid, i.id, "published"); });
      }
    }
    const a = c.clients.agence;
    if (a && !biens.listBiens(a.pid).length) {
      const ph = photos(a.pid, 6);
      const base = { city: "Bordeaux", photos: ph.slice(0, 3).map((assetId) => ({ assetId, alt: "" })) };
      essai("Maison", () => { biens.createBien(a.user.id, a.pid, { transaction: "vente", data: { ...base, title: "Maison de ville avec patio", type: "maison", sector: "Chartrons", summary: "Trois chambres autour d'un patio calme.", description: "Une maison en pierre sur deux niveaux.\nLe séjour ouvre sur le patio, la cuisine a été refaite.", price: 545000, surface: 118, rooms: 5, bedrooms: 3, exteriors: ["cour"], dpe: "D", ges: "C" } }); });
      essai("Appartement", () => { biens.createBien(a.user.id, a.pid, { transaction: "location", data: { ...base, photos: ph.slice(3, 6).map((assetId) => ({ assetId, alt: "" })), title: "Deux pièces sous les toits", type: "appartement", sector: "Saint-Michel", rent: 890, charges: 60, deposit: 890, surface: 42, rooms: 2, bedrooms: 1, dpe: "E", ges: "B" } }); });
    }
    for (const [cle, liste] of Object.entries({
      electricien: [["Cuisine ouverte", "Suspensions au-dessus de l'îlot, spots encastrés.", "Intérieur", "Aix-en-Provence", true], ["Tableau électrique remis aux normes", "Tableau remplacé, circuits repérés un par un.", "Mise aux normes", "Marseille", false], ["Allée du jardin", "Bornes basses et appliques, allumage au crépuscule.", "Extérieur", "", false]],
      architecte: [["Une longère rouverte sur le jardin", "Deux murs ouverts, une grande baie, un sol en pierre.", "Rénovation", "Nantes", true]],
    } as Record<string, [string, string, string, string, boolean][]>)) {
      const x = c.clients[cle];
      if (!x || reals.listRealisations(x.pid).length) continue;
      const ph = photos(x.pid, 8);
      liste.forEach(([title, summary, category, location, avant], i) => essai(title, () => {
        const q = reals.createRealisation(x.pid, { title, summary, category, location, need: "", work: summary, period: "", photos: ph[i * 2] ? [{ assetId: ph[i * 2], alt: "" }] : [], before: avant && ph[i * 2 + 1] ? { assetId: ph[i * 2 + 1], alt: "" } : null });
        if (i < 2) reals.setRealisationStatus(x.pid, q.id, "published");
      }));
    }
  });
}
