import { afterEach, describe, expect, it } from "vitest";
import { openThread } from "@/lib/syna-agent/thread";
import { id, now, one, run } from "@/lib/db";
import { activeSiteScope, assertSiteCap, committedSiteMicro, plafondDeCreation, REGLAGE_PLAFOND_DE_CREATION, SiteCapReached } from "@/lib/ai/site-cap";
import { setJsonSetting } from "@/lib/settings";
import { reserve, release } from "@/lib/billing";
import { folderByKey, folderForAsset, sortProjectFiles } from "@/lib/library";
import { currentStep, emptyJourney, journeyOf, setStep, updateJourney, type Journey } from "@/lib/syna-agent/journey";
import { recordDelivery } from "@/lib/syna-agent/site-delivery";
import { deliveryBlocker } from "@/lib/syna-agent/site-checks";
import { finishSlots } from "@/lib/syna-agent/brand-finish";
import { finishSlotsForSite } from "@/lib/syna-agent/brand-images";
import { devisDeLaPlancheEnVrai } from "@/lib/syna-agent/planche-en-vrai-tache";
import { MODELES_VIDEOS, lienVideoGuidee } from "@/lib/atelier/modeles-videos";
import { account, project } from "./conversation209-fixtures";

const montage = { sections: 12, relecture: { reprises: 0 }, regards: { pages: ["home"] } };
const ready = (): Journey => {
  const j = emptyJourney();
  j.siteFirst = true;
  for (let i = 0; i < 6; i++) setStep(j, i, "done");
  setStep(j, 6, "review");
  j.site = { at: now(), comparaison: true, choix: "B", report: {
    pages: ["home"], montage, concept: null, signe: null, aRevoir: [], aCompleter: [], pret: true, photosPagesLimitees: null,
  } };
  return j;
};
async function setup(draft = false) {
  const u = await account(), pid = project(u), cid = id(), job = id(), rid = id();
  run("INSERT INTO agent_conversations(id,user_id,project_id,state_json,created_at,updated_at) VALUES(?,?,?,?,?,?)",
    cid, u.id, draft ? null : pid, JSON.stringify({ synaAgent: 1, parcours: ready() }), now(), now());
  run("INSERT INTO syna_jobs(conversation_id,job_id,run_id,kind,created_at) VALUES(?,?,?,'agent',?)", cid, job, rid, now());
  const receipt = (cost: number, billed: number, projectId: string | null, jobId: string | null) => {
    const key = id();
    run("INSERT INTO usage_events(id,user_id,project_id,job_id,task,provider,model,unit,cost,billed,created_at) VALUES(?,?,?,?,'test','test','test','request',?,?,?)",
      key, u.id, projectId, jobId, cost, billed, now());
    return key;
  };
  return { uid: u.id, pid, cid, job, rid, receipt };
}

const PLAFOND = 15_000_000, poser = () => setJsonSetting(REGLAGE_PLAFOND_DE_CREATION, 15);
afterEach(() => setJsonSetting(REGLAGE_PLAFOND_DE_CREATION, null));

describe("Création privée du brief au thème", () => {
  it("n'annonce ni une mise en ligne ni des publications incluses dans le brief guidé", async () => {
    const { systemeDeSina } = await import("@/lib/syna-agent/prompt");
    for (const v2 of [false, true]) {
      const guided = systemeDeSina(v2, true);
      expect(guided).toContain("avance en cinq étapes");
      expect(guided).not.toContain("avance en neuf étapes");
      expect(guided).not.toContain("trois publications");
      expect(guided).toContain("Aucune mise en ligne automatique");
      expect(systemeDeSina(v2)).toContain("avance en neuf étapes");
    }
  });

  it("inscrit le fil du Studio dans le plafond avant la première réponse et le retrouve après réouverture", async () => {
    const user = await account();
    openThread(user, null);
    const cid = one<{ id: string }>("SELECT id FROM agent_conversations WHERE user_id=? AND project_id IS NULL", user.id)!.id;
    const job = id();
    run("INSERT INTO syna_jobs(conversation_id,job_id,run_id,kind,created_at) VALUES(?,?,?,'agent',?)", cid, job, id(), now());
    expect(activeSiteScope(null, job)).toEqual({ cid, pid: null });
    updateJourney(cid, (j) => { j.keep = ["logo"]; });
    openThread(user, null);
    expect(journeyOf(cid).keep).toEqual(["logo"]);
    expect(journeyOf(cid).siteFirst).toBe(true);
  });

  it("compte le brief, le coût des reprises, les engagements et un reçu une seule fois", async () => {
    poser();
    const { uid, pid, cid, job, receipt } = await setup(true);
    receipt(1_000_000, 1_500_000, null, job);
    expect(committedSiteMicro(activeSiteScope(null, job)!)).toBe(1_000_000);
    run("UPDATE agent_conversations SET project_id=? WHERE id=?", pid, cid);
    const evt = receipt(12_000_000, 0, pid, job);
    run("INSERT INTO ai_reservations(id,user_id,project_id,amount,status,usage_event_id,created_at) VALUES(?,?,?,14000000,'settled',?,?)", id(), uid, pid, evt, now());
    const held = id();
    run("INSERT INTO ai_reservations(id,user_id,project_id,amount,status,created_at) VALUES(?,?,?,1000000,'held',?)", held, uid, pid, now());
    const scope = activeSiteScope(pid)!;
    expect(committedSiteMicro(scope)).toBe(14_000_000);
    expect(() => assertSiteCap(1_000_000, pid)).not.toThrow();
    expect(() => assertSiteCap(1_000_001, pid)).toThrow(SiteCapReached);
    run("UPDATE ai_reservations SET status='released' WHERE id=?", held);
    expect(committedSiteMicro(scope)).toBe(13_000_000);
    expect(activeSiteScope(id())).toBeUndefined();
  });

  it("bloque une seconde réservation avant son envoi et rend le disponible après libération", async () => {
    poser();
    const { uid, pid, receipt } = await setup();
    receipt(PLAFOND - 100, 0, pid, null);
    const meta = { projectId: pid, task: "image_generation", provider: "openai", model: "test" };
    const held = reserve(uid, 100, meta);
    expect(() => reserve(uid, 1, meta)).toThrow(SiteCapReached);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_reservations WHERE project_id=?", pid)?.n).toBe(1);
    release(held);
    const next = reserve(uid, 100, meta);
    release(next);
  });

  it("sans plafond fixe, la limite est le budget du forfait : une création entière ne s'arrête plus au milieu du site ; un plafond posé vaut aussitôt", async () => {
    const { uid, pid, receipt } = await setup();
    expect(plafondDeCreation()).toBeNull();
    receipt(19_000_000, 0, pid, null);
    const meta = { projectId: pid, task: "image_generation", provider: "openai", model: "test" };
    release(reserve(uid, 1_000_000, meta));
    // Le budget du forfait, lui, tient toujours : au-delà, rien n'est réservé.
    expect(() => reserve(uid, 1_000_000_000, meta)).toThrow();
    setJsonSetting(REGLAGE_PLAFOND_DE_CREATION, 25);
    expect(plafondDeCreation()).toBe(25_000_000);
    release(reserve(uid, 6_000_000, meta));
    expect(() => reserve(uid, 6_000_001, meta)).toThrow(SiteCapReached);
    expect(() => assertSiteCap(6_000_001, pid)).toThrow(/Je m'arrête ici : la suite dépasserait ce que le Studio a prévu pour ta création\. Tout ce qui est fait est gardé/);
  });

  it("refuse un choix prématuré, conserve les dossiers manuels et valide une seule fois", async () => {
    const { uid, pid, cid, job, rid } = await setup();
    const version = id(), logo = id(), manual = id();
    const folder = folderByKey(pid, "docs");
    for (const [asset, dest] of [[logo, null], [manual, folder]]) {
      run("INSERT INTO assets(id,project_id,user_id,folder_id,name,kind,role,mime,size,storage_key,origin,created_at) VALUES(?,?,?,?,'logo.png','image','logo','image/png',1,?,'upload',?)",
        asset, pid, uid, dest, id(), now());
    }
    const where = (asset: string) => one<{ folder_id: string | null }>("SELECT folder_id FROM assets WHERE id=?", asset)?.folder_id;
    updateJourney(cid, (j) => { delete j.site!.choix; });
    expect(() => recordDelivery(cid, pid, uid, version, rid)).toThrow();
    expect(where(logo)).toBeNull();
    updateJourney(cid, (j) => { j.site!.choix = "B"; j.siteReviewPending = "Contrôle en cours"; });
    expect(() => recordDelivery(cid, pid, uid, version, rid)).toThrow();
    updateJourney(cid, (j) => { delete j.siteReviewPending; });
    expect(() => recordDelivery(cid, pid, id(), version, rid)).toThrow();
    const first = recordDelivery(cid, pid, uid, version, rid);
    expect(first.sorted).toBe(1);
    expect(where(logo)).toBe(folderByKey(pid, "brand.logos"));
    expect(where(manual)).toBe(folder);
    expect(recordDelivery(cid, pid, uid, version, rid)).toEqual(first);
    expect(sortProjectFiles(pid, uid).moved).toBe(0);
    const j = journeyOf(cid);
    expect(currentStep(j)).toBe(13);
    for (let n = 7; n <= 12; n++) expect(j.steps[n].status).toBe("skipped");
    expect(j.steps[13].status).toBe("done");
    expect(activeSiteScope(pid, job)).toBeDefined();
    expect(activeSiteScope(pid, id())).toBeUndefined();
  });

  it("ne livre jamais sans relecture des textes et contrôle des pages en image", () => {
    expect(deliveryBlocker({ montage })).toBeNull();
    for (const fault of [{ reviewIncomplete: true }, { sections: 0 }, { relecture: null }, { regards: null },
      { photosLeft: 1 }, { photosFailed: 1 }, { failedEdits: 1 }, { regardNonFait: "mobile" }]) {
      expect(deliveryBlocker({ montage: { ...montage, ...fault } })).toBeTruthy();
    }
    expect(deliveryBlocker({ montage, ressemblance: "trop proche" })).toBeTruthy();
    expect(deliveryBlocker({ montage, photosPagesLimitees: ["home"] })).toBeTruthy();
  });

  it("écarte les publications du devis et de la fabrication, y compris en haute définition", () => {
    const j = ready();
    expect(finishSlotsForSite(true)).toEqual(["object", "signs"]);
    expect(finishSlots(j, ["object", "post0", "post1", "post2"])).toEqual(["object"]);
    expect(finishSlots(emptyJourney(), ["post1"])).toEqual(["post1"]);
    const full = devisDeLaPlancheEnVrai(), guided = devisDeLaPlancheEnVrai([], true);
    expect(guided.images).toBe(full.images - 3);
    expect(guided.maxMicro).toBeLessThan(full.maxMicro);
    expect(folderForAsset({ kind: "video", name: "publicité.mp4", role: null })).toBe("videos.ads");
    expect(folderForAsset({ kind: "text", name: "Article de blog", role: null })).toBe("content.texts");
    // Chaque création va d'elle-même dans son dossier : la marque, le site, les images demandées à SINA.
    expect(folderForAsset({ kind: "image", name: "planche-en-vrai-objet.png", role: "brand-envrai" })).toBe("brand.guide");
    expect(folderForAsset({ kind: "image", name: "dessin-accueil-1.png", role: "dessin" })).toBe("shop");
    expect(folderForAsset({ kind: "image", name: "photo-accueil-section-2.png", role: "site" })).toBe("images.banners");
    expect(folderForAsset({ kind: "image", name: "Un atelier au matin.png", role: "creation" })).toBe("images.scenes");
  });

  it("ouvre la section vidéo sur tous les modèles guidés, y compris les deux publicités", () => {
    for (const m of MODELES_VIDEOS.filter((m) => !m.sansIa)) {
      const url = new URL(lienVideoGuidee("p", m, "fr"), "https://studio.invalid");
      expect(url.pathname).toBe(m.as === "ad" ? "/studio/p/publicites" : "/studio/p/publications");
      expect(url.searchParams.get("atelierModele")).toBe(m.id);
      expect(url.hash).toBe("#video");
    }
  });
});
