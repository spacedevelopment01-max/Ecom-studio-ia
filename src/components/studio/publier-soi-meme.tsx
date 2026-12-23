"use client";
/**
 * PUBLIER D'UN GESTE (22 décembre 2026). Le Studio n'envoie rien sur les réseaux : il prépare, le client publie. Tout tient ici, dans
 * l'ordre, pensé d'abord pour le téléphone : l'image et le texte sous les yeux, un bouton qui copie le texte et passe l'image à
 * l'application du réseau, puis « C'est publié ». Sur ordinateur, les mêmes gestes : enregistrer, copier, ouvrir le réseau.
 */
import { useALEcran } from "./a-l-ecran";
import { useEffect, useMemo, useState } from "react";
import { Check, ClipboardCopy, Download, ExternalLink, PartyPopper, Pencil, Share2, TriangleAlert } from "lucide-react";
import { api, Button, cx, Input, Modal, Spinner, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { copier, Dot, NET } from "./publications-commun";
import { ouPublier, texteAColler } from "@/lib/social-v2/ouvrir-reseau";
import type { PostV } from "./social-studio";

const estVideo = (p: PostV) => p.media[0]?.kind === "video";
const Etape = ({ n, fait, titre, children }: { n: number; fait?: boolean; titre: string; children: React.ReactNode }) => (
  <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
    <span className={cx("grid size-7 place-items-center rounded-full text-sm font-semibold", fait ? "bg-ok text-white" : "bg-ink text-paper")}>{fait ? <Check className="size-4" aria-hidden /> : n}</span>
    <div className="grid min-w-0 gap-2 pb-1"><p className="pt-0.5 font-medium">{titre}</p>{children}</div>
  </li>
);

export function PublierSoiMeme({ postId, onClose, onChanged, onModifier }: { postId: string; onClose: () => void; onChanged: () => void; onModifier: () => void }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const base = `/api/projects/${id}/social/v2/posts/${postId}`;
  const { data, reload, error } = useApi<{ post: PostV }>(base);
  useALEcran("publication", postId);
  const p = data?.post;
  const [fichiers, setFichiers] = useState<File[] | null>(null);
  const [fait, setFait] = useState<{ copie?: boolean; image?: boolean; ouvert?: boolean }>({});
  const [occupe, setOccupe] = useState<string | null>(null);
  const [lien, setLien] = useState(""), [chiffres, setChiffres] = useState<Record<string, string>>({});
  const texte = useMemo(() => (p ? texteAColler(p) : ""), [p]);
  const ou = useMemo(() => ouPublier(p?.network ?? "", { video: !!p && estVideo(p), story: p?.format === "story", sansMedia: !p?.media.length }), [p]);
  const medias = p?.media ?? [];
  // Le partage d'un téléphone exige que le fichier soit déjà là au moment où le doigt touche le bouton : il est préparé avant.
  const partageable = typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function" && window.matchMedia("(pointer: coarse)").matches;
  const cle = medias.map((m) => m.id).join(",");
  useEffect(() => {
    if (!partageable || !cle) return;
    let fini = false;
    void Promise.all(medias.map(async (m) => { const r = await fetch(m.url); if (!r.ok) throw new Error(); const b = await r.blob(); return new File([b], nomDe(m), { type: b.type || m.mime }); }))
      .then((f) => { if (!fini && navigator.canShare({ files: f })) setFichiers(f); }).catch(() => { /* il reste « Enregistrer » */ });
    return () => { fini = true; };
  }, [cle, partageable]);
  if (!p) return <Modal open onClose={onClose} title={t("Publier", "Post")}>{error ? <p role="alert" className="text-sm text-bad">{error}</p> : <div className="grid place-items-center py-12"><Spinner className="size-6" /></div>}</Modal>;

  const reseau = NET[p.network]?.label ?? p.network;
  const retenue = p.blocking.length > 0 && p.status !== "published";
  const copie = async () => { const ok = await copier(texte); setFait((f) => ({ ...f, copie: ok })); if (!ok) toast("bad", t("Votre navigateur refuse la copie : sélectionnez le texte à la main.", "Your browser refuses to copy: select the text by hand.")); return ok; };
  const partager = async () => {
    if (!fichiers) return;
    // Le texte est copié d'abord : la plupart des applications ne reprennent que l'image.
    if (texte) void copie();
    try { await navigator.share({ files: fichiers }); setFait((f) => ({ ...f, image: true, ouvert: true })); }
    catch (e) { if ((e as Error).name !== "AbortError") toast("bad", t("Le partage n'a pas marché : enregistrez le fichier, puis ouvrez le réseau.", "Sharing didn't work: save the file, then open the network.")); }
  };
  const enregistrer = async () => {
    for (const m of medias) { const a = document.createElement("a"); a.href = m.downloadUrl; a.download = nomDe(m); document.body.appendChild(a); a.click(); a.remove(); await new Promise((r) => setTimeout(r, 350)); }
    setFait((f) => ({ ...f, image: true }));
  };
  const noter = async () => {
    const lu = Object.fromEntries(Object.entries(chiffres).map(([k, v]) => [k, v.trim() ? Number(v.replace(/\D/g, "")) : null]));
    setOccupe("chiffres");
    try { await api(base, { body: { action: "chiffres", ...lu } }); setChiffres({}); await reload(); onChanged(); toast("ok", t("Noté. SINA s'en servira pour savoir quoi refaire.", "Noted. SINA will use it to know what to repeat.")); }
    catch (e) { toast("bad", (e as Error).message); } finally { setOccupe(null); }
  };
  const dire = async (action: "publiee" | "annuler_publiee", corps: Record<string, unknown> = {}) => {
    if (occupe) return;
    setOccupe(action);
    try { await api(base, { body: { action, ...corps } }); await reload(); onChanged(); if (corps.lien) toast("ok", t("Lien enregistré.", "Link saved.")); }
    catch (e) { toast("bad", (e as Error).message); } finally { setOccupe(null); }
  };

  if (p.status === "published") return (
    <Modal open onClose={onClose} title={t("C'est publié", "It's posted")}>
      <div className="grid gap-5" data-publiee>
        <div className="flex items-center gap-3 rounded-2xl bg-ok-soft p-4 text-ok"><PartyPopper className="size-6 shrink-0" aria-hidden /><p className="text-sm font-medium">{t(`Publiée sur ${reseau}. Elle passe dans « Publiées ».`, `Posted on ${reseau}. It moves to “Posted”.`)}</p></div>
        <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void dire("publiee", { lien: lien.trim() }); }}>
          <label htmlFor="lien-publication" className="text-sm font-medium">{t("Son lien, pour la retrouver (facultatif)", "Its link, to find it again (optional)")}</label>
          <div className="flex gap-2"><Input id="lien-publication" type="url" inputMode="url" value={lien || p.remoteUrl || ""} onChange={(e) => setLien(e.target.value)} placeholder="https://" /><Button type="submit" variant="secondary" loading={occupe === "publiee"} disabled={!lien.trim()}>{t("Garder", "Keep")}</Button></div>
        </form>
        <form className="grid gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); void noter(); }} data-ses-chiffres>
          <p className="text-sm font-medium">{t("Comment a-t-elle marché ? (facultatif)", "How did it do? (optional)")}</p>
          <p className="text-sm text-muted">{t(`Ces chiffres se lisent dans ${reseau}, sous la publication, un ou deux jours après. SINA s'en sert pour savoir ce qui plaît.`, `You'll find these figures in ${reseau}, under the post, a day or two later. SINA uses them to see what people like.`)}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {([["vues", t("Vues", "Views")], ["reactions", t("J'aime et commentaires", "Likes and comments")], ["clics", t("Clics ou messages", "Clicks or messages")]] as const).map(([k, nom]) => <label key={k} className="grid content-between gap-1 text-sm">{nom}<Input inputMode="numeric" pattern="[0-9\s.,]*" value={chiffres[k] ?? (p.chiffres?.[k] != null ? String(p.chiffres[k]) : "")} onChange={(e) => setChiffres((x) => ({ ...x, [k]: e.target.value }))} data-chiffre={k} /></label>)}
          </div>
          <div><Button type="submit" variant="secondary" loading={occupe === "chiffres"} disabled={!Object.keys(chiffres).length}>{t("Garder ces chiffres", "Keep these figures")}</Button></div>
        </form>
        <div className="flex flex-wrap justify-between gap-2"><Button variant="ghost" loading={occupe === "annuler_publiee"} onClick={() => dire("annuler_publiee")} data-action="annuler-publiee">{t("Annuler, je ne l'ai pas publiée", "Undo, I haven't posted it")}</Button><Button onClick={onClose}>{t("Terminé", "Done")}</Button></div>
      </div>
    </Modal>
  );

  return (
    <Modal open onClose={onClose} title={t(`Publier sur ${reseau}`, `Post on ${reseau}`)} wide>
      <div className="grid gap-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" data-publier={p.id}>
        <div className="grid min-w-0 content-start gap-3">
          {medias.length > 0 ? (
            <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-2xl bg-paper-2" aria-label={t("Ce qui sera publié", "What will be posted")}>
              {medias.map((m) => m.kind === "video"
                ? <video key={m.id} src={m.url} poster={m.thumbUrl ?? undefined} controls playsInline className="max-h-[38vh] w-full shrink-0 snap-center bg-black object-contain md:max-h-[56vh]" />
                : <img key={m.id} src={m.url} alt={m.name} className="max-h-[38vh] w-full shrink-0 snap-center object-contain md:max-h-[56vh]" />)}
            </div>
          ) : <div className="rounded-2xl bg-paper-2 p-5 text-sm text-muted">{t("Cette publication est un texte, sans image.", "This post is text only, with no image.")}</div>}
          {medias.length > 1 && <p className="text-xs text-muted">{t(`${medias.length} photos, à choisir dans cet ordre.`, `${medias.length} photos, to pick in this order.`)}</p>}
        </div>
        {retenue ? (
          <div className="grid content-start gap-4" data-publier-retenue>
            <div className="rounded-2xl bg-warn-soft p-4 text-sm text-warn"><p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" aria-hidden />{p.blocking.length === (p.aRegarder ?? 0) ? t("À valider avant de publier", "To approve before posting") : t("À corriger avant de publier", "To fix before posting")}</p><ul className="mt-2 list-disc space-y-1 pl-5">{p.blocking.map((b) => <li key={b} className="first-letter:uppercase">{b}</li>)}</ul></div>
            <div><Button icon={<Pencil className="size-4" />} onClick={onModifier}>{p.blocking.length === (p.aRegarder ?? 0) ? t("Regarder et valider", "Look and approve") : t("Corriger", "Fix it")}</Button></div>
          </div>
        ) : (
          <ol className="grid content-start gap-4">
            {fichiers ? (
              <Etape n={1} fait={fait.ouvert} titre={t(`Envoyer vers ${reseau}`, `Send to ${reseau}`)}>
                <Button className="w-full sm:w-auto" icon={<Share2 className="size-4" />} onClick={partager} data-action="partager">{t(`Partager ${medias.length > 1 ? "les photos" : estVideo(p) ? "la vidéo" : "l'image"}`, `Share the ${medias.length > 1 ? "photos" : estVideo(p) ? "video" : "image"}`)}</Button>
                <p className="text-sm text-muted">{t(`Choisissez ${reseau} dans la liste. Le texte est déjà copié : il vous reste à le coller.`, `Pick ${reseau} in the list. The text is already copied: just paste it.`)}</p>
                <button type="button" onClick={enregistrer} className="min-h-11 justify-self-start text-sm underline underline-offset-4">{t("Plutôt l'enregistrer sur le téléphone", "Save it on the phone instead")}</button>
              </Etape>
            ) : medias.length > 0 && (
              <Etape n={1} fait={fait.image} titre={estVideo(p) ? t("Enregistrer la vidéo", "Save the video") : medias.length > 1 ? t("Enregistrer les photos", "Save the photos") : t("Enregistrer l'image", "Save the image")}>
                <div><Button variant={fait.image ? "secondary" : "primary"} icon={<Download className="size-4" />} onClick={enregistrer} data-action="enregistrer-media">{fait.image ? t("Enregistrer à nouveau", "Save again") : t("Enregistrer", "Save")}</Button></div>
              </Etape>
            )}
            <Etape n={medias.length ? 2 : 1} fait={fait.copie} titre={t("Copier le texte", "Copy the text")}>
              <p className="max-h-40 select-all overflow-y-auto whitespace-pre-line break-words rounded-2xl bg-paper-2 p-3 text-sm" data-texte-a-coller>{texte || t("Aucun texte : l'image part seule.", "No text: the image goes alone.")}</p>
              {texte && <div><Button variant={fait.copie || fichiers ? "secondary" : "primary"} icon={fait.copie ? <Check className="size-4" /> : <ClipboardCopy className="size-4" />} onClick={copie} data-action="copier-texte">{fait.copie ? t("Copié", "Copied") : t("Copier le texte", "Copy the text")}</Button></div>}
            </Etape>
            <Etape n={medias.length ? 3 : 2} fait={fait.ouvert} titre={t(`Dans ${reseau}`, `In ${reseau}`)}>
              <ul className="grid gap-1 text-sm text-ink-2">{(t("fr", "en") === "en" ? ou.gestes.en : ou.gestes.fr).map((g) => <li key={g}>{g}</li>)}</ul>
              <a href={ou.adresse} target="_blank" rel="noreferrer" onClick={() => setFait((f) => ({ ...f, ouvert: true }))} className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full border border-line px-4 text-sm font-medium hover:border-ink" data-action="ouvrir-reseau"><Dot n={p.network} />{t(`Ouvrir ${reseau}`, `Open ${reseau}`)}<ExternalLink className="size-4" aria-hidden /></a>
            </Etape>
          </ol>
        )}
      </div>
      {!retenue && <div className="sticky -bottom-5 -mx-5 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-card px-5 py-4 sm:-bottom-7 sm:-mx-7 sm:px-7"><Button variant="ghost" icon={<Pencil className="size-4" />} onClick={onModifier}>{t("Modifier", "Edit")}</Button><Button variant="signal" icon={<Check className="size-4" />} loading={occupe === "publiee"} onClick={() => dire("publiee")} data-action="publiee">{t("C'est publié", "It's posted")}</Button></div>}
    </Modal>
  );
}
const nomDe = (m: { name: string; mime: string }) => /\.\w{2,5}$/.test(m.name) ? m.name : `${m.name}.${m.mime.split("/")[1]?.replace("jpeg", "jpg").replace("quicktime", "mov") ?? "jpg"}`;
