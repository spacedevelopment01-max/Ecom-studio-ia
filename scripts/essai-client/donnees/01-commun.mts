/** Ce que tous les domaines partagent : le site des thèmes enregistré, des produits complets, les coordonnées de chaque entreprise inventée. */
import type { Contexte } from "../studio.mts";

type P = { titre: string; prix: number; description: string; categorie: string; images: string[]; options?: { name: string; values: string[] }[]; stock?: number };
const PRODUITS: Record<string, P[]> = {
  boutique: [
    { titre: "Tapis de yoga rose poudré", prix: 6900, categorie: "Tapis", description: "Un tapis de 183 × 61 cm, épais de 5 mm. Le dessus accroche même quand les mains sont humides ; le dessous ne glisse pas sur le parquet. Il se roule et se range derrière une porte.", images: ["tapis-01", "tapis-05", "tapis-02", "tapis-04"], options: [{ name: "Couleur", values: ["Rose poudré", "Prune"] }], stock: 24 },
    { titre: "Brique de yoga en liège", prix: 2400, categorie: "Accessoires", description: "Une brique en liège plein, 23 × 15 × 7 cm. Elle soutient sans écraser les doigts et reste stable posée sur la tranche.", images: ["brique-01", "brique-02", "brique-05"], stock: 40 },
    { titre: "Sangle de yoga prune", prix: 1900, categorie: "Accessoires", description: "Une sangle en coton de 2,40 m avec deux anneaux en métal, pour gagner les derniers centimètres d'un étirement sans forcer.", images: ["sangle-01", "sangle-05", "sangle-02"], stock: 3 },
    { titre: "Anneau de Pilates", prix: 3200, categorie: "Accessoires", description: "Un anneau souple de 38 cm avec deux poignées, pour travailler les bras et l'intérieur des cuisses à la maison.", images: ["anneau-01", "anneau-02", "anneau-05"], stock: 0 },
  ],
  cafe: [
    { titre: "Café en grains, torréfaction claire", prix: 1450, categorie: "Café en grains", description: "Un café d'altitude torréfié clair : agrumes, fleurs, une fin légère. Pour les méthodes douces.", images: [], options: [{ name: "Format", values: ["250 g", "1 kg"] }], stock: 60 },
    { titre: "Café en grains, torréfaction foncée", prix: 1350, categorie: "Café en grains", description: "Un café rond et corsé : cacao, noisette grillée. Pour l'espresso et la cafetière italienne.", images: [], options: [{ name: "Format", values: ["250 g", "1 kg"] }], stock: 45 },
    { titre: "Coffret découverte trois cafés", prix: 3600, categorie: "Coffrets", description: "Trois sachets de 250 g, du plus clair au plus foncé, avec une fiche de préparation.", images: [], stock: 12 },
  ],
  cuir: [
    { titre: "Sac besace en cuir", prix: 24500, categorie: "Sacs", description: "Une besace en cuir pleine fleur au tannage végétal, cousue main. Elle tient un ordinateur de 14 pouces.", images: [], options: [{ name: "Teinte", values: ["Naturel", "Cognac", "Noir"] }], stock: 6 },
    { titre: "Ceinture en cuir", prix: 7900, categorie: "Ceintures", description: "Une ceinture de 35 mm coupée dans la partie la plus dense du cuir, boucle en laiton massif.", images: [], options: [{ name: "Taille", values: ["85", "95", "105", "115"] }], stock: 14 },
    { titre: "Portefeuille", prix: 8900, categorie: "Petite maroquinerie", description: "Six cartes, deux poches à billets, une couture au point sellier.", images: [], stock: 18 },
  ],
};
const ENTREPRISES: Record<string, Record<string, string>> = {
  cafe: { legalName: "Braise, entreprise individuelle", email: "bonjour@braise.example", phone: "05 00 00 01 10", address: "12 rue du Four, 64000 Pau", siret: "00000000000011", shipping: "Expédié sous 48 heures, 5,90 €, offert dès 45 €", returns: "14 jours pour changer d'avis, retour à la charge du client" },
  cuir: { legalName: "Atelier Vasco", email: "atelier@vasco.example", phone: "05 00 00 02 20", address: "4 impasse des Tanneurs, 31000 Toulouse", siret: "00000000000029", shipping: "Fabriqué à la commande, expédié sous 10 jours, 7,90 €", returns: "14 jours pour changer d'avis" },
  velo: { legalName: "Bécane, Théo Lambert", email: "bonjour@becane.example", phone: "04 00 00 03 30", address: "27 quai des Brotteaux, 69006 Lyon", siret: "00000000000037" },
  boutique: { legalName: "Souple SAS", email: "bonjour@souple.example", phone: "02 00 00 04 40", address: "8 rue des Lices, 35000 Rennes", siret: "00000000000045", shipping: "Expédié sous 24 heures, 4,90 €, offert dès 60 €", returns: "30 jours pour changer d'avis" },
  salon: { legalName: "Atelier Nuance", email: "contact@nuance.example", phone: "01 00 00 05 50", address: "19 rue de Charonne, 75011 Paris", siret: "00000000000052" },
  restaurant: { legalName: "Table Saison SARL", email: "table@saison.example", phone: "03 00 00 06 60", address: "2 place du Marché, 67000 Strasbourg", siret: "00000000000060" },
  agence: { legalName: "Maison et Horizon", email: "agence@horizon.example", phone: "05 00 00 07 70", address: "31 cours de l'Intendance, 33000 Bordeaux", siret: "00000000000078" },
  electricien: { legalName: "Phase Électricité, Karim Haddad", email: "karim@phase.example", phone: "04 00 00 08 80", address: "5 chemin du Moulin, 13100 Aix-en-Provence", siret: "00000000000086" },
  architecte: { legalName: "Atelier Rive", email: "jeanne@rive.example", phone: "02 00 00 09 90", address: "14 quai de la Fosse, 44000 Nantes", siret: "00000000000094" },
};

export async function remplir(c: Contexte): Promise<void> {
  const { saveThemeVersion } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  const { createProduct, listProducts } = await import(`${c.repo}/src/lib/products/catalog`) as typeof import("../../../src/lib/products/catalog");
  const { saveCompany } = await import(`${c.repo}/src/lib/syna-agent/activity`) as typeof import("../../../src/lib/syna-agent/activity");
  await c.fr(() => {
    // Sans clé de fournisseur, la vérification gratuite des photos ne peut pas se faire ici : celles des clients inventés le sont d'avance.
    c.db.run("UPDATE assets SET meta=json_set(CASE WHEN json_valid(meta) THEN meta ELSE '{}' END,'$.verification',json('{\"etat\":\"verifiee\",\"at\":1}')) WHERE origin IN ('upload','site','link') AND json_extract(CASE WHEN json_valid(meta) THEN meta ELSE '{}' END,'$.verification.etat') IS NOT 'verifiee'");
    for (const x of Object.values(c.clients)) {
      const e = ENTREPRISES[x.cle];
      if (e) try { saveCompany(x.pid, e as never); } catch (err) { console.log(`Coordonnées de ${x.nom} : ${(err as Error).message}`); }
      const spec = x.spec;
      if (spec && !c.db.one("SELECT 1 FROM theme_versions WHERE project_id=?", x.pid)) saveThemeVersion(x.pid, spec as never, "Site composé", "system");
      const liste = PRODUITS[x.cle];
      if (!liste || listProducts(x.pid).length) continue;
      for (const p of liste) {
        const images = p.images.flatMap((n) => { const a = c.db.one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND name LIKE ? AND deleted_at IS NULL", x.pid, `%${n}.%`); return a ? [{ assetId: a.id, alt: p.titre }] : []; });
        const premiere = p.options?.[0];
        createProduct(x.pid, { title: p.titre, price: p.prix, description_html: `<p>${p.description}</p>`, productType: p.categorie, categories: [p.categorie], images, status: "active", options: p.options ?? [], ...(premiere ? { variants: premiere.values.map((v, i) => ({ options: [v], price: p.prix + (premiere.name === "Format" && i ? p.prix * 2 + 500 : 0), stock: p.stock ?? null })) } : { variants: [{ options: [], price: p.prix, stock: p.stock ?? null }] }) } as never);
      }
    }
  });
}
