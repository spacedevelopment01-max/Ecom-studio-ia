/**
 * Les publications, le calendrier et les fichiers de deux entreprises qui vivent : une boutique de yoga et un salon de coiffure.
 * Tous les états d'une publication, plusieurs semaines, plusieurs réseaux, une vidéo, un produit retiré, un prix qui a changé, et des
 * fichiers rangés dans des dossiers. Relançable : une base déjà remplie n'est pas remplie deux fois.
 */
import fs from "node:fs";
import path from "node:path";
import type { Client, Contexte } from "../studio.mts";

type Etat = "brouillon" | "a_valider" | "validee" | "publiee" | "ratee";
type Pub = { j: number; h: string; reseau: string; format: string; titre: string; texte: string; mots?: string; medias: string[]; etat: Etat; lien?: string; erreur?: string };
const PUBS: Record<string, Pub[]> = {
  boutique: [
    { j: -20, h: "08:30", reseau: "instagram", format: "image", titre: "Le tapis qui ne glisse pas", texte: "Mains humides, parquet lisse : le tapis reste en place, et vous aussi.\nSouple dessine des accessoires de yoga pour pratiquer chez soi.", mots: "#yoga #tapisdeyoga #yogachezsoi", medias: ["tapis-01"], etat: "publiee", lien: "https://www.instagram.com/p/exemple-1/" },
    { j: -17, h: "18:30", reseau: "facebook", format: "image", titre: "Un coin à soi, même petit", texte: "Deux mètres carrés suffisent. Un tapis, une brique, dix minutes avant que la maison se réveille.", medias: ["ambiance-06"], etat: "publiee" },
    { j: -14, h: "08:30", reseau: "instagram", format: "carousel", titre: "La brique en liège, de près", texte: "Le liège garde la chaleur des mains. On la pose à plat, sur la tranche ou debout, selon la posture.", mots: "#yoga #liege", medias: ["brique-01", "brique-03", "15-brique-texture"], etat: "publiee" },
    { j: -11, h: "12:15", reseau: "pinterest", format: "pin", titre: "Un coin yoga dans le salon", texte: "Une lumière douce, un tapis roulé contre le mur, un plaid : le coin yoga se range en une minute.", medias: ["ambiance-02"], etat: "publiee" },
    { j: -8, h: "18:30", reseau: "instagram", format: "image", titre: "La sangle, pour aller un peu plus loin", texte: "Quand les doigts n'atteignent pas encore les pieds, la sangle fait le lien. Sans forcer.", mots: "#yoga #souplesse", medias: ["sangle-01"], etat: "publiee" },
    { j: -5, h: "08:30", reseau: "facebook", format: "image", titre: "Votre commande part en 24 heures", texte: "Commandé aujourd'hui, expédié demain, dans un carton sans plastique.", medias: ["23-colis-ouvert"], etat: "publiee" },
    { j: -2, h: "18:30", reseau: "instagram", format: "image", titre: "Dimanche matin, tapis déroulé", texte: "Le café attend. Dix minutes d'étirements d'abord, et la journée commence autrement.", mots: "#yoga #dimanche", medias: ["10-tapis-piece"], etat: "validee" },
    { j: -1, h: "12:15", reseau: "instagram", format: "reel", titre: "Dérouler, respirer, recommencer", texte: "Trente secondes de calme, avec le son.", mots: "#yoga #respirer", medias: ["video:vraie-vie"], etat: "ratee", erreur: "Instagram n'a pas reçu la vidéo : la connexion a été coupée pendant l'envoi." },
    { j: 0, h: "18:30", reseau: "instagram", format: "image", titre: "Le rose qui réchauffe le parquet", texte: "Rose poudré le matin, prune le soir : la couleur du tapis change avec la lumière.\nTapis de yoga rose poudré, 69 €.", mots: "#yoga #tapisdeyoga", medias: ["tapis-05"], etat: "validee" },
    { j: 1, h: "08:30", reseau: "facebook", format: "image", titre: "Offrir du calme", texte: "Un tapis roulé, un ruban, et quelqu'un qui souffle enfin. Les colis partent encore sous 24 heures.", medias: ["12-tapis-roule-plaid"], etat: "validee" },
    { j: 2, h: "18:30", reseau: "instagram", format: "image", titre: "La brique sous le bassin", texte: "Allongée, la brique en liège sous le bassin, le dos se dépose tout seul.\nBrique de yoga en liège, 24 €.", mots: "#yoga #relaxation", medias: ["brique-02"], etat: "a_valider" },
    { j: 3, h: "12:15", reseau: "tiktok", format: "video", titre: "Le tapis, vu de tout près", texte: "La matière accroche, la main reste.", mots: "#yoga", medias: ["video:details"], etat: "a_valider" },
    { j: 4, h: "08:30", reseau: "pinterest", format: "pin", titre: "Ranger son tapis sans le cacher", texte: "Roulé, debout contre le mur, il fait partie de la pièce.", medias: ["21-compte-collection-verticale"], etat: "a_valider" },
    { j: 6, h: "18:30", reseau: "instagram", format: "image", titre: "Les soldes commencent en avance", texte: "Nos soldes démarrent aujourd'hui sur toute la collection.", mots: "#yoga", medias: ["ambiance-01"], etat: "a_valider" },
    { j: 7, h: "08:30", reseau: "facebook", format: "image", titre: "Le bolster, pour s'abandonner", texte: "Le bolster en coton soutient le dos pendant les longues respirations.\nBolster en coton, 49 €.", medias: ["ambiance-09"], etat: "a_valider" },
    { j: 10, h: "18:30", reseau: "instagram", format: "image", titre: "Premier janvier, premier souffle", texte: "Aucune grande résolution. Juste le tapis, déroulé, qui attend.", mots: "#yoga #nouvelleannee", medias: ["ambiance-03"], etat: "a_valider" },
    { j: 11, h: "12:15", reseau: "instagram", format: "carousel", titre: "Trois accessoires, trois sensations", texte: "Le liège soutient, la sangle allonge, l'anneau travaille en douceur.", mots: "#yoga #pilates", medias: ["brique-01", "sangle-01", "anneau-01"], etat: "a_valider" },
    { j: 14, h: "08:30", reseau: "facebook", format: "image", titre: "Janvier, les épaules se relâchent", texte: "Il fait nuit à dix-sept heures. Dix minutes au sol, une lampe, et le dos se dénoue.", medias: ["ambiance-07"], etat: "a_valider" },
    { j: 16, h: "18:30", reseau: "instagram", format: "image", titre: "", texte: "", medias: ["anneau-02"], etat: "brouillon" },
    { j: 18, h: "12:15", reseau: "linkedin", format: "text", titre: "Pourquoi le liège ?", texte: "[À compléter : la provenance de notre liège]. Il se récolte sans abattre l'arbre, et l'arbre refait son écorce.", medias: [], etat: "brouillon" },
    { j: 21, h: "18:30", reseau: "instagram", format: "image", titre: "La fin de séance", texte: "Un plaid, une tisane, le silence. C'est souvent le moment qu'on préfère.", mots: "#yoga #calme", medias: ["19-journal-tasse"], etat: "validee" },
    { j: 25, h: "08:30", reseau: "facebook", format: "image", titre: "Choisir l'épaisseur de son tapis", texte: "Genoux sensibles : 5 mm, pas moins. C'est l'épaisseur que nous avons retenue.", medias: ["tapis-04"], etat: "validee" },
  ],
  salon: [
    { j: -18, h: "10:00", reseau: "instagram", format: "image", titre: "La lumière du matin sur les cheveux", texte: "Un balayage se juge à la fenêtre, jamais sous le néon.", mots: "#coiffeurparis #balayage", medias: ["prestation-balayage"], etat: "publiee" },
    { j: -12, h: "17:00", reseau: "facebook", format: "image", titre: "Le salon ouvre à neuf heures", texte: "Un café, un fauteuil face au jardin, et le temps qu'il faut.", medias: ["salon-hero"], etat: "publiee" },
    { j: -6, h: "10:00", reseau: "instagram", format: "carousel", titre: "Courte, mi-longue, longue", texte: "Trois longueurs, trois façons de se coiffer le matin. Venez en parler avant de couper.", mots: "#coupe #coiffeurparis", medias: ["longueur-courte", "longueur-mi-longue", "longueur-longue"], etat: "publiee" },
    { j: -1, h: "10:00", reseau: "instagram", format: "image", titre: "Le bac, ce quart d'heure à soi", texte: "Eau tiède, serviette chaude, personne ne parle.", mots: "#soin #coiffeurparis", medias: ["detail-bac"], etat: "validee" },
    { j: 1, h: "17:00", reseau: "facebook", format: "image", titre: "Un brushing pour le réveillon", texte: "Le 31, le salon coiffe jusqu'à 17 heures. Brushing, 30 €.", medias: ["prestation-brushing"], etat: "validee" },
    { j: 3, h: "10:00", reseau: "instagram", format: "image", titre: "La couleur se prépare au bol", texte: "Deux teintes, mélangées pour vous, à la main.", mots: "#coloration", medias: ["inspiration-couleur-bols"], etat: "a_valider" },
    { j: 6, h: "17:00", reseau: "instagram", format: "story", titre: "Il reste deux fauteuils samedi", texte: "Réservez depuis notre site.", medias: ["article-brosses"], etat: "a_valider" },
    { j: 10, h: "10:00", reseau: "facebook", format: "image", titre: "Après les fêtes, un soin", texte: "Le froid et le chauffage assèchent les pointes. Un soin leur rend leur souplesse.", medias: ["prestation-soin"], etat: "a_valider" },
    { j: 15, h: "10:00", reseau: "instagram", format: "image", titre: "", texte: "", medias: ["journal-coulisses"], etat: "brouillon" },
    { j: 20, h: "17:00", reseau: "instagram", format: "image", titre: "Le miroir du fond", texte: "Celui où l'on se découvre.", mots: "#coiffeurparis", medias: ["detail-miroir"], etat: "validee" },
  ],
};
const DOSSIERS: Record<string, { nom: string; dans?: string; photos: string[] }[]> = {
  boutique: [
    { nom: "Photos prises par Camille pendant le week-end au bord de la mer, septembre 2026", photos: ["ambiance-01", "ambiance-02", "ambiance-03", "ambiance-04", "ambiance-05"] },
    { nom: "Collection d'hiver", photos: ["tapis-03", "brique-04", "sangle-03"] },
    { nom: "À trier", dans: "Collection d'hiver", photos: ["sangle-04", "anneau-04"] },
  ],
  salon: [{ nom: "Le salon, vues larges pour la vitrine et les affiches de la rue de Charonne", photos: ["salon-cadre", "salon-details", "salon-approche"] }, { nom: "Avant ouverture", photos: ["journal-visite"] }],
};

async function remplirUn(c: Contexte, x: Client) {
  const { one, run, now } = c.db;
  if (one("SELECT 1 FROM posts WHERE project_id=?", x.pid)) return;
  const importer = async <T,>(f: string) => await import(`${c.repo}/src/lib/${f}`) as T;
  const { createManualPost } = await importer<typeof import("../../../src/lib/social-v2/manual")>("social-v2/manual");
  const { produitsCites } = await importer<typeof import("../../../src/lib/social-v2/soi-meme")>("social-v2/soi-meme");
  const { contentHash } = await importer<typeof import("../../../src/lib/social-v2/approval")>("social-v2/approval");
  const { loadProject } = await importer<typeof import("../../../src/lib/projects")>("projects");
  const { saveAsset, createFolder } = await importer<typeof import("../../../src/lib/library")>("library");
  const p = loadProject(x.pid), videos: Record<string, string> = {};
  const media = async (n: string): Promise<string[]> => {
    if (n.startsWith("video:")) {
      const v = n.slice(6);
      videos[v] ??= (await saveAsset({ projectId: x.pid, userId: x.user.id, data: fs.readFileSync(path.join(c.repo, `public/atelier-demos/${v}.mp4`)), name: `${v}.mp4`, mime: "video/mp4", origin: "upload", folderKey: "videos.social", meta: {} } as never)).id;
      return [videos[v]];
    }
    const a = one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND name LIKE ? AND deleted_at IS NULL", x.pid, `%${n}.%`);
    return a ? [a.id] : [];
  };
  const jour = new Date(now()); jour.setHours(0, 0, 0, 0);
  for (const q of PUBS[x.cle] ?? []) {
    const d = new Date(jour.getTime() + q.j * 86_400_000), [h, m] = q.h.split(":").map(Number); d.setHours(h, m, 0, 0);
    const items = produitsCites(p, `${q.titre} ${q.texte}`);
    // Le bolster a quitté le catalogue, et la brique coûtait 24 € quand le texte a été écrit.
    if (/bolster/i.test(q.texte)) items.push({ key: "bolster-retire", name: "Bolster en coton", price: 4900 });
    const { id } = createManualPost(p, x.user.id, { network: q.reseau as never, format: q.format as never, title: q.titre, caption: q.texte, hashtags: q.mots ?? "", media: (await Promise.all(q.medias.map(media))).flat(), scheduledAt: d.getTime() }, { brief: { items } }) as unknown as { id: string };
    if (q.etat === "brouillon") run("UPDATE posts SET status='draft' WHERE id=?", id);
    if (q.etat === "validee" || q.etat === "publiee" || q.etat === "ratee") {
      const r = one<any>("SELECT * FROM posts WHERE id=?", id), e = contentHash(r);
      run("UPDATE posts SET status='approved', approved_hash=?, content_hash=?, approved_at=?, approved_by=? WHERE id=?", e, e, d.getTime() - 86_400_000, x.user.id, id);
    }
    if (q.etat === "publiee") run("UPDATE posts SET status='published', published_at=?, remote_url=?, brief=json_set(brief,'$.publieAlaMain',json(?)) WHERE id=?", d.getTime() + 600_000, q.lien ?? null, JSON.stringify({ avant: "approved", le: d.getTime() }), id);
    if (q.etat === "ratee") run("UPDATE posts SET status='failed', error=? WHERE id=?", q.erreur ?? "", id);
  }
  const faits = new Map<string, string>();
  for (const f of DOSSIERS[x.cle] ?? []) {
    const d = createFolder(x.pid, f.nom, f.dans ? faits.get(f.dans) ?? null : null);
    faits.set(f.nom, d.id);
    for (const n of f.photos) run("UPDATE assets SET folder_id=? WHERE project_id=? AND name LIKE ?", d.id, x.pid, `%${n}.%`);
  }
  const papier = async (nom: string, mime: string, texte: string) => { await saveAsset({ projectId: x.pid, userId: x.user.id, data: Buffer.from(texte), name: nom, mime, origin: "upload", folderKey: "docs", meta: {} } as never); };
  await papier("Conditions de vente.txt", "text/plain", "Conditions générales de vente (brouillon). [À compléter]");
  await papier("Fournisseurs.csv", "text/csv", "nom;ville\nLiège du Sud;Vivès\n");
}

export async function remplir(c: Contexte): Promise<void> {
  await c.fr(async () => { for (const cle of ["boutique", "salon"]) if (c.clients[cle]) await remplirUn(c, c.clients[cle]); });
}
