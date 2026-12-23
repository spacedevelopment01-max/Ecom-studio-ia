"use client";
/**
 * Ce que partagent les écrans des publications (22 décembre 2026) : les mots du statut quand le client publie lui-même, le nom des
 * formats, copier un texte, envoyer ses fichiers un par un, se relire quand quelque chose vient d'être enregistré ailleurs.
 */
import { useEffect, useRef } from "react";
import { api, cx } from "../ui";
import type { AssetView } from "./common";
import type { PostV } from "./social-studio";

export const NET: Record<string, { label: string; color: string }> = {
  instagram: { label: "Instagram", color: "#E1306C" },
  facebook: { label: "Facebook", color: "#1877F2" },
  tiktok: { label: "TikTok", color: "#111111" },
  youtube: { label: "YouTube", color: "#FF0000" },
  pinterest: { label: "Pinterest", color: "#E60023" },
  linkedin: { label: "LinkedIn", color: "#0A66C2" },
};
export const Dot = ({ n, className }: { n: string; className?: string }) => <span className={cx("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: NET[n]?.color ?? "#999", boxShadow: "0 0 0 1px color-mix(in srgb, currentColor 30%, transparent)" }} aria-hidden />;

export const FORMATS: Record<string, [string, string]> = { image: ["Photo", "Photo"], carousel: ["Plusieurs photos", "Several photos"], video: ["Vidéo", "Video"], reel: ["Vidéo courte", "Short video"], short: ["Vidéo courte", "Short video"], story: ["Story", "Story"], pin: ["Épingle", "Pin"], text: ["Texte seul", "Text only"], ad: ["Publicité", "Ad"] };

export type Ton = "neutral" | "info" | "warn" | "ok" | "bad" | "ink" | "signal";
export type Etat = { cle: string; fr: string; en: string; ton: Ton; barre: string };
const E = (cle: string, fr: string, en: string, ton: Ton, barre: string): Etat => ({ cle, fr, en, ton, barre });
export const ETATS = {
  idee: E("idee", "Idée", "Idea", "neutral", "bg-line"),
  brouillon: E("brouillon", "Brouillon", "Draft", "neutral", "bg-line"),
  visuel: E("visuel", "Visuel en préparation", "Visual being made", "info", "bg-info"),
  relire: E("relire", "À relire", "To review", "warn", "bg-warn"),
  corriger: E("corriger", "À corriger", "To fix", "bad", "bg-bad"),
  confirmer: E("confirmer", "À confirmer", "To confirm", "warn", "bg-warn"),
  completer: E("completer", "À compléter", "To complete", "warn", "bg-warn"),
  prete: E("prete", "Prête", "Ready", "ok", "bg-ok"),
  publier: E("publier", "À publier", "To post", "signal", "bg-signal"),
  programmee: E("programmee", "Programmée", "Scheduled", "ok", "bg-ok"),
  pause: E("pause", "En pause", "Paused", "neutral", "bg-line"),
  envoi: E("envoi", "En train de partir", "Being sent", "info", "bg-info"),
  publiee: E("publiee", "Publiée", "Posted", "ink", "bg-ink"),
  echec: E("echec", "À reprendre", "To redo", "bad", "bg-bad"),
  verifier: E("verifier", "À vérifier", "To verify", "bad", "bg-bad"),
  annulee: E("annulee", "Annulée", "Cancelled", "neutral", "bg-line"),
} as const;

/**
 * Le statut montré. Sans compte relié (`relie` faux), rien ne part tout seul : une publication validée est « prête », puis
 * « à publier » quand son heure est passée. Une publication retenue dit toujours pourquoi, jamais « prête ».
 */
export function etatDe(p: Pick<PostV, "status" | "blocking" | "scheduledAt" | "horsAngle"> & { aRegarder?: number }, relie: boolean, maintenant = Date.now()): Etat {
  if (p.status === "published") return ETATS.publiee;
  if (p.status === "cancelled") return ETATS.annulee;
  if (p.status === "generating") return ETATS.visuel;
  if (p.status === "publishing") return ETATS.envoi;
  if (p.status === "uncertain") return ETATS.verifier;
  if (p.blocking.some((b) => /compl[ée]ter|to complete/i.test(b))) return ETATS.completer;
  // Validée avant l'angle ou les informations d'aujourd'hui : jamais « prête » tant qu'il n'a pas dit qu'elle convient toujours.
  if (p.horsAngle && !p.blocking.length) return ETATS.confirmer;
  // Une vidéo ou une image qui n'attend que son regard : à relire, pas à corriger.
  const regards = p.aRegarder ?? 0;
  if (regards && p.blocking.length === regards && p.status !== "failed" && p.status !== "planned" && p.status !== "draft") return ETATS.relire;
  if (["approved", "scheduled", "paused"].includes(p.status)) {
    if (p.blocking.length) return ETATS.corriger;
    if (relie && p.status === "scheduled") return ETATS.programmee;
    if (relie && p.status === "paused") return ETATS.pause;
    return p.scheduledAt && p.scheduledAt <= maintenant ? ETATS.publier : ETATS.prete;
  }
  if (p.status === "failed") return ETATS.echec;
  if (p.blocking.length && p.status === "review") return ETATS.corriger;
  return p.status === "planned" ? ETATS.idee : p.status === "draft" ? ETATS.brouillon : ETATS.relire;
}
export const estRelie = (accounts: { status: string }[]) => accounts.some((a) => a.status === "active");

/** Copie un texte, aussi sur un téléphone qui refuse le presse-papiers moderne. */
export async function copier(texte: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* ancienne façon ci-dessous */ }
  try {
    const z = document.createElement("textarea");
    z.value = texte; z.setAttribute("readonly", ""); z.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(z); z.select(); z.setSelectionRange(0, texte.length);
    const ok = document.execCommand("copy"); z.remove(); return ok;
  } catch { return false; }
}

/** Se relire quand un enregistrement a eu lieu dans ce projet (cet écran, un autre, ou SINA). */
export function useRelecture(relire: () => void, concerne: RegExp = /./) {
  const ref = useRef(relire); ref.current = relire;
  const motif = useRef(concerne); motif.current = concerne;
  useEffect(() => {
    let h: ReturnType<typeof setTimeout> | undefined;
    const ecrit = (e: Event) => { const url = String((e as CustomEvent).detail ?? ""); if (!motif.current.test(url)) return; clearTimeout(h); h = setTimeout(() => ref.current(), 250); };
    const agent = () => ref.current();
    window.addEventListener("studio:ecrit", ecrit); window.addEventListener("syna:refresh", agent);
    return () => { clearTimeout(h); window.removeEventListener("studio:ecrit", ecrit); window.removeEventListener("syna:refresh", agent); };
  }, []);
}

const MAXI = 200 * 1024 * 1024;
/** Refusés avant l'envoi : le serveur les refuserait de toute façon, le client attend moins. */
const REFUSES = /\.(html?|xhtml|xml|js|mjs|exe|sh|bat|cmd|php|dmg|msi|apk)$/i;
export type Envoi = { nom: string; ok: boolean; raison?: string; fichier?: AssetView };
type Mots = (fr: string, en: string) => string;
/** Pourquoi ce fichier ne peut pas être importé, ou `null`. `medias` : seulement des photos et des vidéos. */
export function refusDuFichier(f: { name: string; size: number; type: string }, t: Mots, medias = false): string | null {
  if (!f.size) return t("il est vide", "it is empty");
  if (f.size > MAXI) return t(`il pèse ${Math.round(f.size / 1048576)} Mo, le maximum est de 200 Mo`, `it is ${Math.round(f.size / 1048576)} MB, the maximum is 200 MB`);
  if (REFUSES.test(f.name)) return t("ce type de fichier n'est pas accepté", "this type of file is not accepted");
  if (medias && !/^(image|video)\//.test(f.type) && !/\.(jpe?g|png|webp|gif|heic|heif|avif|mp4|mov|webm|m4v)$/i.test(f.name)) return t("ce n'est ni une photo ni une vidéo", "it is neither a photo nor a video");
  return null;
}
/** Envoie les fichiers un par un : un mauvais fichier ne fait jamais perdre les autres, et chacun a sa réponse. */
export async function envoyerFichiers(projectId: string, fichiers: File[], o: { folderId?: string | null; medias?: boolean; t: Mots; avance?: (fait: number, total: number) => void }): Promise<Envoi[]> {
  const out: Envoi[] = [];
  for (const [i, f] of fichiers.entries()) {
    o.avance?.(i, fichiers.length);
    const refus = refusDuFichier(f, o.t, o.medias);
    if (refus) { out.push({ nom: f.name, ok: false, raison: refus }); continue; }
    const form = new FormData(); form.append("files", f); if (o.folderId) form.append("folderId", o.folderId);
    try { const r = await api<{ assets: AssetView[] }>(`/api/projects/${projectId}/files`, { form }); out.push({ nom: f.name, ok: true, fichier: r.assets[0] }); }
    catch (e) { out.push({ nom: f.name, ok: false, raison: (e as Error).message }); }
  }
  o.avance?.(fichiers.length, fichiers.length);
  return out;
}
