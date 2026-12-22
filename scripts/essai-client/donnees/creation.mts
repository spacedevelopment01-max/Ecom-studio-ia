/**
 * PUBLICITÉS, ATELIER, IMAGES ET VIDÉOS du Studio d'essai : une boutique et un restaurant qui ont déjà créé, à tous les
 * états (réussi, à relire, écarté, raté, en attente, texte très long). Tout est composé sur place : aucune IA, aucun réseau.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Contexte } from "../studio.mts";

type Annonce = { cle: string; titre: string; phrase: string; bouton: string; format: "4:5" | "1:1" | "9:16"; photo: number; statut?: "review" | "approved" | "rejected" };
const CAS: Record<string, { photos: string[]; annonces: Annonce[]; campagnes: { nom: string; objectif: string; statut: "draft" | "ready" | "archived"; public: string; annonces: { angle: string; texte: string; titre: string; bouton: string }[] }[] }> = {
  boutique: {
    photos: ["tapis-01", "brique-01", "sangle-01", "anneau-01"],
    annonces: [
      { cle: "matin", titre: "Dix minutes rien qu'à vous", phrase: "Le tapis Souple, 69 €", bouton: "Découvrir le tapis", format: "4:5", photo: 0, statut: "approved" },
      { cle: "brique", titre: "Le geste devient plus doux", phrase: "La brique en liège, 24 €", bouton: "Voir la brique", format: "1:1", photo: 1, statut: "review" },
      { cle: "long", titre: "Quand la journée a été longue, que les épaules tirent et que la maison se tait enfin", phrase: "Une sangle en coton pour gagner les derniers centimètres d'un étirement, sans jamais forcer, même après des années sans bouger", bouton: "Retrouver de l'aisance", format: "9:16", photo: 2, statut: "review" },
      { cle: "ecartee", titre: "Le cercle qui réveille", phrase: "L'anneau de Pilates, 32 €", bouton: "Voir l'anneau", format: "4:5", photo: 3, statut: "rejected" },
    ],
    campagnes: [
      { nom: "Le tapis du matin", objectif: "Ventes", statut: "ready", public: "Celles et ceux qui pratiquent chez eux, avant le travail", annonces: [
        { angle: "Le moment à soi", texte: "Sept heures. La maison dort encore. Vous déroulez votre tapis, et la journée attend. Le tapis Souple est à 69 €.", titre: "Dix minutes rien qu'à vous", bouton: "Découvrir" },
        { angle: "Le confort", texte: "Mains humides, parquet lisse : le tapis reste en place, vous aussi.", titre: "Il ne glisse pas", bouton: "Voir le produit" }] },
      { nom: "Accessoires de rentrée", objectif: "Trafic vers la boutique", statut: "draft", public: "", annonces: [] },
      { nom: "Essai du printemps", objectif: "Notoriété", statut: "archived", public: "Débutants", annonces: [{ angle: "Première fois", texte: "On commence où l'on est.", titre: "Votre premier tapis", bouton: "En savoir plus" }] },
    ],
  },
  restaurant: {
    photos: [],
    annonces: [
      { cle: "soir", titre: "Ce soir, on dîne au marché", phrase: "Le menu de saison, 34 €", bouton: "Réserver une table", format: "4:5", photo: 0, statut: "approved" },
      { cle: "midi", titre: "La table près de la fenêtre", phrase: "Du mardi au samedi", bouton: "Réserver une table", format: "1:1", photo: 1, statut: "review" },
    ],
    campagnes: [{ nom: "Le menu de saison", objectif: "Prises de rendez-vous", statut: "ready", public: "Les habitants du quartier, le soir", annonces: [{ angle: "Le dîner", texte: "Le marché ferme, la cuisine s'allume. Le menu de saison est à 34 €.", titre: "Ce soir, on dîne au marché", bouton: "Prendre rendez-vous" }] }],
  },
};

export async function remplir(c: Contexte): Promise<void> {
  const mod = <T,>(f: string) => import(`${c.repo}/src/lib/${f}`) as Promise<T>;
  const lib = await mod<typeof import("../../../src/lib/library")>("library");
  const { loadProject } = await mod<typeof import("../../../src/lib/projects")>("projects");
  const { composePoster } = await mod<typeof import("../../../src/lib/ads-v2/poster")>("ads-v2/poster");
  const { engineDocKey, saveAndRender, latestDoc } = await mod<typeof import("../../../src/lib/ad-doc/store")>("ad-doc/store");
  const { saveManualCampaign } = await mod<typeof import("../../../src/lib/campaigns/manual")>("campaigns/manual");
  const { inscrireCreation } = await mod<typeof import("../../../src/lib/atelier/journal")>("atelier/journal");
  const { docAvantApres } = await mod<typeof import("../../../src/lib/atelier/avant-apres")>("atelier/avant-apres");
  const video = await mod<typeof import("../../../src/lib/video-v2/store")>("video-v2/store");
  const { db } = c;

  for (const [cle, cas] of Object.entries(CAS)) {
    const x = c.clients[cle];
    if (!x) continue;
    await c.fr(async () => {
      const uid = x.user.id as string, p = loadProject(x.pid);
      const toutes = db.all<{ id: string; name: string }>("SELECT id,name FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL AND role IN ('original','scene','lifestyle','ambiance','detail','packshot') ORDER BY width DESC", x.pid);
      const photos = cas.photos.map((n) => toutes.find((a) => a.name.includes(n))).filter((a) => !!a);
      const liste = (photos.length ? photos : toutes.slice(0, 4)).map((a) => lib.getAsset(a!.id)!);
      if (!liste.length) { console.log(`Création : aucune photo pour ${x.nom}.`); return; }

      // 1. Les publicités à calques.
      const rendus: string[] = [];
      for (const a of cas.annonces) {
        const key = engineDocKey(x.pid, `essai-${a.cle}`, "meta_feed", a.format), deja = latestDoc(x.pid, key);
        if (deja) { if (deja.version.renderedAssetId) rendus.push(deja.version.renderedAssetId); continue; }
        const r = await composePoster(p, { aspect: a.format, headline: a.titre, subline: a.phrase, cta: a.bouton, background: liste[a.photo % liste.length], seed: `essai-${a.cle}` });
        const v = await saveAndRender(x.pid, uid, key, r.doc, "première version");
        if (v.renderedAssetId) { rendus.push(v.renderedAssetId); db.run("UPDATE assets SET name=?, status=? WHERE id=?", `Publicité ${a.titre.slice(0, 60)}.jpg`, a.statut ?? "review", v.renderedAssetId); }
      }

      // 2. Les campagnes.
      for (const k of [...cas.campagnes].sort((a, b) => Number(b.statut === "archived") - Number(a.statut === "archived"))) {
        if (db.one("SELECT 1 FROM campaigns WHERE project_id=? AND name=?", x.pid, k.nom)) continue;
        const media = (i: number) => { const a = rendus[i] ? lib.getAsset(rendus[i]) : null; return a ? [lib.publicAssetSummary(a)] : []; };
        try {
          const r = saveManualCampaign(p, x.user as never, { name: k.nom, objective: k.objectif, networks: ["instagram", "facebook"], brief: { audience: k.public, language: "fr" }, plan: { ads: k.annonces.map((a, i) => ({ angle: a.angle, primary: a.texte, headline: a.titre, cta: a.bouton, media: media(i) })) }, status: "draft" });
          // Une campagne archivée date d'un mois passé : le forfait en comprend un nombre par mois.
          db.run("UPDATE campaigns SET status=?, created_at=? WHERE id=?", k.statut, k.statut === "archived" ? c.jours(-60) : c.jours(0), r.id);
        } catch (e) { console.log(`Campagne « ${k.nom} » : ${(e as Error).message}`); }
      }

      // 3. La banque : une image écartée, une image reprise du site du client.
      if (!db.one("SELECT 1 FROM assets WHERE project_id=? AND name='Photo floue.jpg'", x.pid)) {
        const flou = await (await import("sharp")).default(lib.assetData(liste[0])).resize(900).blur(9).jpeg().toBuffer();
        const a = await lib.saveAsset({ projectId: x.pid, userId: uid, data: flou, name: "Photo floue.jpg", mime: "image/jpeg", role: "original", folderKey: "images", origin: "site" });
        db.run("UPDATE assets SET status='rejected' WHERE id=?", a.id);
      }

      // 4. Les petites vidéos : trois plans animés à partir des photos, puis un vrai montage du Studio.
      const plan = async (i: number, nom: string, statut: string) => {
        const deja = db.one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND name=?", x.pid, nom);
        if (deja) return deja.id;
        const src = path.join(c.dir, `plan-${cle}-${i}.jpg`), out = path.join(c.dir, `plan-${cle}-${i}.mp4`);
        fs.writeFileSync(src, await (await import("sharp")).default(lib.assetData(liste[i % liste.length])).resize(1080, 1920, { fit: "cover" }).jpeg().toBuffer());
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", src, "-vf", "zoompan=z='1+0.0012*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=100:s=540x960:fps=25", "-t", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p", out]);
        const a = await lib.saveAsset({ projectId: x.pid, userId: uid, data: fs.readFileSync(out), name: nom, mime: "video/mp4", role: "clip", folderKey: "videos", origin: "upload", status: statut });
        for (const f of [src, out]) fs.rmSync(f, { force: true });
        return a.id;
      };
      const clip = await plan(0, "Plan rapproché.mp4", "ready");
      await plan(1, "Lumière du matin.mp4", "ready");
      await plan(2, "Plan écarté.mp4", "rejected");
      const cleMontage = `essai-montage:${cle}`;
      let montage = video.latestVideo(x.pid, cleMontage)?.version.renderedAssetId ?? null;
      if (!montage && liste.length > 1) {
        const doc = docAvantApres(p, liste[0].id, liste[1].id, "9:16");
        const ex = await video.renderVideoFile(x.pid, doc, { scale: 0.5 });
        montage = (await video.saveRendered(x.pid, uid, cleMontage, doc, ex, {})).videoId;
        video.saveVideoVersion(x.pid, cleMontage, doc, { note: "montage d'essai", renderedAssetId: montage });
      }

      // 5. Le mur de l'atelier, à tous les états.
      if (!db.one("SELECT 1 FROM atelier_creations WHERE project_id=?", x.pid)) {
        const base = { projectId: x.pid, userId: uid, mode: "sina", provider: "openai", costMicro: 90_000 };
        inscrireCreation({ ...base, assetId: liste[0].id, geste: "scene", kind: "image", model: "gpt-image-2" });
        inscrireCreation({ ...base, assetId: liste[1 % liste.length].id, geste: "fond", kind: "image", model: "gpt-image-2", mentions: ["images_virtuelles"] });
        inscrireCreation({ ...base, assetId: null, geste: "retirer", kind: "image", model: "gpt-image-2", status: "rate" });
        inscrireCreation({ ...base, assetId: liste[2 % liste.length].id, geste: "scene", kind: "image", model: "gpt-image-2", status: "produit_modifie" });
        inscrireCreation({ ...base, assetId: clip, geste: "video", kind: "video", provider: "fal", model: "veo", costMicro: 600_000 });
        if (montage) inscrireCreation({ ...base, assetId: montage, geste: "avant-apres", kind: "video", provider: "studio", model: "montage", costMicro: 0 });
      }

      // 6. Une création ratée, avec sa raison.
      const cleTache = `essai-creation-ratee:${x.pid}`;
      if (!db.one("SELECT 1 FROM jobs WHERE idempotency_key=?", cleTache))
        db.run("INSERT INTO jobs (id,user_id,project_id,type,label,payload,status,progress,message,error,attempts,run_at,idempotency_key,created_at,updated_at,finished_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", db.id(), uid, x.pid, "ai_scene", "Image d'ambiance", JSON.stringify({ projectId: x.pid }), "failed", 0.4, "L'image n'a pas passé la relecture : l'étiquette du produit était illisible.", "L'image n'a pas passé la relecture : l'étiquette du produit était illisible.", 1, db.now(), cleTache, c.jours(-1), c.jours(-1), c.jours(-1));
    });
  }
}
