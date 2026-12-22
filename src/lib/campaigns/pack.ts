/** Le pack d'une régie en un fichier : créations rangées par annonce, textes à copier, tableau, mode d'emploi. Gratuit, sans IA. */
import { strToU8, zipSync } from "fflate";
import { assetData, getAsset } from "../library";
import { HttpError } from "../auth";
import { json, one } from "../db";
import type { Project } from "../projects";
import { adressePubliqueDuSite } from "../sites/store";
import type { Lang } from "../i18n";
import { modeDEmploi, regiesDe, REGIES, tableauCsv, textesACopier, type CampagnePack, type RegieId } from "./regies";
import { L } from "../i18n-server";

const NOMS: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", google: "Google", pinterest: "Pinterest", linkedin: "LinkedIn" };
const propre = (s: string) => s.replace(/[^\p{L}\p{N}.]+/gu, "-").replace(/^[-.]+|-+$/g, "").slice(0, 70) || "fichier";

export function campagneDuPack(p: Project, campaignId: string): CampagnePack {
  const r = one<{ name: string; objective: string; networks: string; brief: string; plan: string }>("SELECT name,objective,networks,brief,plan FROM campaigns WHERE id=? AND project_id=?", campaignId, p.id);
  if (!r) throw new HttpError(404, L("Cette campagne n'existe plus.", "This campaign no longer exists."));
  const brief = json<{ audience?: string; kpis?: string; language?: Lang }>(r.brief, {}), plan = json<{ ads?: CampagnePack["annonces"] }>(r.plan, {});
  let siteUrl: string | null = null;
  try { siteUrl = adressePubliqueDuSite(p.id); } catch {}
  return { nom: r.name, objectif: r.objective, reseaux: json<string[]>(r.networks, []), audience: brief.audience, kpis: brief.kpis, lang: brief.language ?? p.settings.language ?? "fr", siteUrl, annonces: (plan.ads ?? []).map((a) => ({ ...a, primary: a.primary ?? "", headline: a.headline ?? "", cta: a.cta ?? "", angle: a.angle ?? "", media: a.media ?? [] })) };
}

export function packDeRegie(p: Project, campaignId: string, regie: RegieId): { zip: Buffer; name: string } {
  const c = campagneDuPack(p, campaignId);
  if (!regiesDe(c.reseaux).includes(regie)) throw new HttpError(409, L(`${REGIES[regie].nom} n'est pas coché dans cette campagne : cochez-le, enregistrez, puis préparez son pack.`, `${REGIES[regie].nom} isn't ticked in this campaign: tick it, save, then prepare its pack.`));
  if (!c.annonces.length) throw new HttpError(409, L("Cette campagne n'a encore aucune annonce : ajoutez-en une avant de préparer le pack.", "This campaign has no ad yet: add one before preparing the pack."));
  const files: Record<string, Uint8Array> = {}, absents: string[] = [];
  let mentionIA = false;
  c.annonces.forEach((a, i) => a.media.forEach((m, k) => {
    const asset = getAsset(m.id);
    if (!asset || asset.project_id !== p.id || asset.deleted_at || asset.status === "rejected") return void absents.push(m.name);
    try {
      files[`annonce-${i + 1}/${String(k + 1).padStart(2, "0")}-${propre(asset.name)}`] = new Uint8Array(assetData(asset));
      if (json<{ mentions?: string[] }>(asset.meta, {}).mentions?.length) mentionIA = true;
    } catch { absents.push(m.name); }
  }));
  files["1-mode-d-emploi.txt"] = strToU8("\ufeff" + modeDEmploi(c, regie, { mentionIA, absents }));
  files["2-textes-a-copier.txt"] = strToU8("\ufeff" + textesACopier(c, regie));
  files["3-tableau-des-annonces.csv"] = strToU8(tableauCsv(c, (n) => NOMS[n] ?? n, c.reseaux.filter((n) => REGIES[regie].reseaux.includes(n))));
  return { zip: Buffer.from(zipSync(files, { level: 0 })), name: `${propre(c.nom)}-${propre(REGIES[regie].nom)}.zip` };
}
