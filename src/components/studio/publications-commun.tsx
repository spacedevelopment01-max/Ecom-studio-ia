"use client";
/**
 * Ce que partagent les écrans des publications (22 décembre 2026) : les mots du statut quand le client publie lui-même, le nom des
 * formats, copier un texte, envoyer ses fichiers un par un, se relire quand quelque chose vient d'être enregistré ailleurs.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, cx } from "../ui";
import { apresEnvoi } from "./saisie-publication";
import type { AssetView } from "./common";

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

export { ETATS, etatDe, aFaire, type Etat, type Ton } from "@/lib/social-v2/etat";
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

/** Dix photos au plus ; une vidéo se publie seule : elle prend la place des photos, et une photo prend la sienne. `mot` : ce qui n'a pas été gardé, à dire. */
export function ajouterMedias<T extends { id: string; kind: string }>(deja: T[], neufs: T[], t: Mots): { medias: T[]; mot: string | null } {
  const film = neufs.find((m) => m.kind === "video");
  if (film) return { medias: [film], mot: deja.some((m) => m.id !== film.id) || neufs.length > 1 ? t("Une vidéo se publie seule : elle prend la place du reste.", "A video goes alone: it takes the place of the rest.") : null };
  const photos = deja.filter((m) => m.kind !== "video"), tout = [...photos, ...neufs.filter((m) => m.kind === "image" && !deja.some((d) => d.id === m.id))];
  return { medias: tout.slice(0, 10), mot: tout.length > 10 ? t("Dix photos au plus : les suivantes ne sont pas ajoutées.", "Ten photos at most: the next ones aren't added.") : photos.length < deja.length && neufs.length ? t("Une vidéo se publie seule : les photos prennent sa place.", "A video goes alone: the photos take its place.") : null };
}

const enCours = new Map<string, object>(), nomEnCours = (cle: string) => `ecs-en-cours:${cle}`, UNE_JOURNEE = 86_400_000;
/** Après une page rechargée (un téléphone le fait tout seul) : ce qui s'écrivait dans la journée. Plus ancien ou illisible, on repart du début de l'écran. */
const relire = (cle: string): object | null => { try { const v = JSON.parse(sessionStorage.getItem(nomEnCours(cle)) ?? "null") as { le: number; ecrit: object } | null; return v && Date.now() - v.le < UNE_JOURNEE && v.ecrit && !Array.isArray(v.ecrit) ? v.ecrit : null; } catch { return null; } };
const retenir = (cle: string, ecrit: object) => { try { if (Object.keys(ecrit).length) sessionStorage.setItem(nomEnCours(cle), JSON.stringify({ le: Date.now(), ecrit })); else sessionStorage.removeItem(nomEnCours(cle)); } catch { /* mémoire indisponible : le temps de la visite */ } };
/**
 * Ce qui s'écrit dans une rubrique y est encore quand on va voir ailleurs et qu'on revient, page rechargée comprise. Seulement ce qui a été
 * touché : le reste vient du départ de l'écran, ou du serveur. `oublier` : c'est créé ou enregistré ; avec ce qui est parti, garde ce qui
 * a été écrit pendant l'envoi.
 */
export function useEnCours<T extends object>(cle: string): readonly [ecrit: Partial<T>, changer: (x: Partial<T>) => void, oublier: (parti?: Partial<T>) => void] {
  const [ecrit, setEcrit] = useState<Partial<T>>(() => (enCours.get(cle) ?? {}) as Partial<T>), ref = useRef(ecrit);
  const poser = useCallback((x: Partial<T>) => { ref.current = x; enCours.set(cle, x); retenir(cle, x); setEcrit(x); }, [cle]);
  // Après le premier dessin : celui du serveur ne connaît pas cet appareil.
  useEffect(() => { const v = enCours.has(cle) ? null : relire(cle); if (v) poser(v as Partial<T>); }, [cle, poser]);
  return [ecrit, useCallback((x) => poser({ ...ref.current, ...x }), [poser]), useCallback((parti) => poser(parti ? apresEnvoi(ref.current, parti) : {}), [poser])];
}

/** Fermer ou recharger la page en pleine écriture : le navigateur demande d'abord, au lieu d'emporter le texte. */
export function useAvantDeFermer(ecrit: boolean) {
  useEffect(() => {
    if (!ecrit) return;
    const retenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", retenir);
    return () => window.removeEventListener("beforeunload", retenir);
  }, [ecrit]);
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
export async function envoyerFichiers(projectId: string, fichiers: File[], o: { folderId?: string | null; /** Rangé comme une photo ou une vidéo du client (« original »). */ role?: string; medias?: boolean; t: Mots; avance?: (fait: number, total: number) => void }): Promise<Envoi[]> {
  const out: Envoi[] = [];
  for (const [i, f] of fichiers.entries()) {
    o.avance?.(i, fichiers.length);
    const refus = refusDuFichier(f, o.t, o.medias);
    if (refus) { out.push({ nom: f.name, ok: false, raison: refus }); continue; }
    const form = new FormData(); form.append("files", f); if (o.folderId) form.append("folderId", o.folderId); if (o.role) form.append("role", o.role);
    try { const r = await api<{ assets: AssetView[] }>(`/api/projects/${projectId}/files`, { form }); out.push({ nom: f.name, ok: true, fichier: r.assets[0] }); }
    catch (e) { out.push({ nom: f.name, ok: false, raison: (e as Error).message }); }
  }
  o.avance?.(fichiers.length, fichiers.length);
  return out;
}
