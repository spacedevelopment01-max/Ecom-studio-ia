"use client";
/** Supprimer un fichier sans mauvaise surprise : s'il sert quelque part, on dit où, et on y va d'un geste (22 décembre 2026). */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { api, Button, Modal } from "../ui";
import { useProject } from "./project-context";
import { useT } from "../i18n";

export type Sert = { type: "publication" | "produit" | "site" | "marque" | "article" | "publicite"; label: string; page: string; parti?: boolean };
const TYPES: Record<Sert["type"], [string, string]> = { publication: ["Publication", "Post"], produit: ["Produit", "Product"], site: ["Site", "Website"], marque: ["Marque", "Brand"], article: ["Article", "Article"], publicite: ["Publicité", "Ad"] };
const GENRES: Record<string, [string, string]> = { image: ["Image", "Image"], video: ["Vidéo", "Video"], audio: ["Son", "Sound"], logo: ["Logo", "Logo"], archive: ["Dossier compressé", "Compressed folder"], theme: ["Site exporté", "Exported website"], document: ["Document", "Document"], font: ["Police", "Font"] };
export const genreDuFichier = (kind: string): [string, string] => GENRES[kind] ?? ["Fichier", "File"];

/** Met des fichiers à la corbeille. Ceux qui servent ailleurs attendent une confirmation, les autres partent tout de suite. */
export async function mettreALaCorbeille(ids: string[], confirme = false) {
  const r = { partis: [] as string[], aConfirmer: [] as string[], sert: [] as Sert[], fautes: [] as string[] };
  for (const id of ids) {
    try {
      const x = await api<{ aConfirmer?: boolean; sert?: Sert[] }>(`/api/files/${id}${confirme ? "" : "?prevenir=1"}`, { method: "DELETE" });
      if (x.aConfirmer) { r.aConfirmer.push(id); r.sert.push(...(x.sert ?? [])); } else r.partis.push(id);
    } catch (e) { r.fautes.push((e as Error).message); }
  }
  return r;
}

export function OuIlSertListe({ sert }: { sert: Sert[] }) {
  const { id } = useProject(); const t = useT();
  const uniques = sert.filter((s, i) => sert.findIndex((x) => x.page === s.page && x.label === s.label) === i);
  return <ul className="grid gap-1" data-sert>{uniques.slice(0, 8).map((s) => <li key={s.page + s.label}><Link href={`/studio/${id}/${s.page}`} className="flex min-h-11 items-center gap-3 rounded-xl bg-paper-2 px-3 py-2 text-sm hover:text-signal"><span className="shrink-0 text-muted">{t(...TYPES[s.type])}</span><span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{s.label}</span><ArrowRight className="size-4 shrink-0" aria-hidden /></Link></li>)}{uniques.length > 8 && <li className="px-3 text-sm text-muted">{t(`et ${uniques.length - 8} autres`, `and ${uniques.length - 8} more`)}</li>}</ul>;
}

export function FichierUtilise({ sert, nombre, busy, onClose, onConfirme }: { sert: Sert[]; nombre: number; busy: boolean; onClose: () => void; onConfirme: () => void }) {
  const t = useT();
  return (
    <Modal open onClose={onClose} title={nombre > 1 ? t(`${nombre} fichiers servent encore`, `${nombre} files are still used`) : t("Ce fichier sert encore", "This file is still used")}>
      <div className="grid gap-4" data-fichier-utilise>
        <p className="text-sm text-ink-2">{sert.some((x) => x.type === "publication" && !x.parti) ? t("Une publication à venir s'en sert : sans lui, elle sera à corriger. Ailleurs, il reste visible.", "A coming post uses it: without it, the post will need fixing. Elsewhere, it stays visible.") : t("Il reste visible là où il est posé. Pour le changer, ouvrez l'endroit.", "It stays visible where it is placed. To change it, open the place.")}</p>
        <OuIlSertListe sert={sert} />
        <div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" loading={busy} onClick={onConfirme} data-supprimer-quand-meme>{t("Supprimer quand même", "Delete anyway")}</Button><Button onClick={onClose}>{t("Garder", "Keep")}</Button></div>
      </div>
    </Modal>
  );
}
