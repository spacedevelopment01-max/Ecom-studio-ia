"use client";
/** Les deux panneaux de « Votre site » : l'élément cliqué, et les sections de la page. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronDown, Copy, Eye, EyeOff, ImageIcon, Plus, RotateCcw, Send, Trash2, X } from "lucide-react";
import { Button, cx, Input, Select, Spinner, Textarea } from "../ui";
import { useT } from "../i18n";
import { MediaPicker } from "./common";
import { useChoixFini } from "./gestes";
import type { Agir, Designe, Element, EtatDuSite, SectionVue } from "./site-edition-types";

const titreDe = (s: string) => <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{s}</h3>;

function Couleurs({ palette, valeur, choisir, occupe, nom }: { palette: string[]; valeur: string | null; choisir: (c: string | null) => void; occupe: boolean; nom: string }) {
  const t = useT();
  const [libre, setLibre] = useState(valeur ?? palette[0] ?? "#2F5BEA");
  useEffect(() => { if (valeur) setLibre(valeur); }, [valeur]);
  // La couleur part quand le nuancier se referme sur un choix : jamais en l'ouvrant pour regarder, jamais en attendant un clic ailleurs.
  const fini = useChoixFini((c) => { if (c.toLowerCase() !== (valeur ?? "").toLowerCase()) choisir(c); });
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={nom}>
      {[...palette, "#FFFFFF"].filter((c, i, l) => l.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i).map((c) => <button key={c} type="button" disabled={occupe} onClick={() => choisir(c)} aria-label={c} title={c} aria-pressed={valeur?.toLowerCase() === c.toLowerCase()} className={cx("size-8 rounded-full border border-line outline-offset-2", valeur?.toLowerCase() === c.toLowerCase() && "outline outline-2 outline-signal")} style={{ background: c }} />)}
      <label className="relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 text-xs"><span className="size-4 rounded-full border border-line" style={{ background: libre }} />{t("Autre", "Other")}<input type="color" className="absolute inset-0 cursor-pointer opacity-0" ref={fini} value={libre} onChange={(e) => setLibre(e.target.value)} aria-label={t("Une autre couleur", "Another colour")} /></label>
      {valeur && <button type="button" disabled={occupe} onClick={() => choisir(null)} className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs text-muted underline"><RotateCcw className="size-3" />{t("Couleur d'origine", "Original colour")}</button>}
    </div>
  );
}

export function PanneauElement({ projectId, d, ou, etat, lire, agir, occupe, demander, poser, fermer }: {
  projectId: string; d: Designe; ou: string; etat: EtatDuSite | null; lire: (d: Designe) => Promise<unknown>; agir: Agir; occupe: boolean; demander: (q: string) => Promise<boolean>; poser: (() => void) | null; fermer: () => void;
}) {
  const t = useT();
  const [el, setEl] = useState<Element | null>(null), [erreur, setErreur] = useState(""), [textes, setTextes] = useState<Record<number, string>>({});
  const [vers, setVers] = useState(""), [adresse, setAdresse] = useState(""), [ask, setAsk] = useState(""), [envoi, setEnvoi] = useState(false), [photos, setPhotos] = useState(false);
  const relire = () => { setErreur(""); lire(d).then((r) => { const e = r as Element; setEl(e); if ("lien" in e && e.lien !== null) { const dehors = /^(https?:|tel:|mailto:)/.test(e.lien); setVers(dehors ? "dehors" : e.lien); setAdresse(dehors ? e.lien : ""); } }).catch((e) => setErreur((e as Error).message)); };
  useEffect(relire, []); // eslint-disable-line react-hooks/exhaustive-deps
  const vise = { uid: d.uid, path: d.path, tag: d.tag, text: d.text, src: d.src };
  const genres: Record<string, string> = { Section: t("Section", "Section"), Image: t("Photo", "Photo"), Champ: t("Champ", "Field"), Bouton: t("Bouton ou lien", "Button or link"), Titre: t("Titre", "Heading"), Texte: t("Texte", "Text") };
  const section = etat?.pages.flatMap((p) => p.sections).concat(etat.autour).find((s) => s.uid === d.uid) ?? null;
  const libre = el && "champs" in el ? el : null, change = libre?.champs.filter((c) => textes[c.i] !== undefined && textes[c.i] !== c.valeur) ?? [];
  // Un texte écrit et pas encore enregistré ne se perd pas : une couleur choisie, un autre élément touché, une autre page, et il part tout seul.
  // Seule la croix l'abandonne.
  const parti = useRef(false), garderTextes = useRef<(() => Promise<void>) | null>(null);
  garderTextes.current = change.length ? async () => { parti.current = true; if (!(await agir("textes", { ...vise, champs: change.map((c) => ({ i: c.i, avant: c.valeur, valeur: textes[c.i] })) }))) parti.current = false; } : null;
  useEffect(() => () => { if (!parti.current) void garderTextes.current?.(); }, []);
  const surFond = d.tag === "a" || d.tag === "button";
  const lienConnu = !vers || vers === "dehors" || etat?.destinations.some((x) => x.vers === vers);
  return (
    <div className="grid gap-4 p-4" data-ct-picked>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="font-semibold">{genres[d.kind] ?? d.kind}</p><p className="break-words text-xs text-muted">{[section?.titre, ou || section?.place].filter(Boolean).join(" · ")}</p></div>
        <button type="button" onClick={() => { parti.current = true; fermer(); }} className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Fermer", "Close")}><X className="size-4" /></button>
      </div>
      {erreur && <p role="alert" className="text-sm text-bad">{erreur} <button type="button" className="underline" onClick={relire}>{t("Réessayer", "Retry")}</button></p>}
      {!el && !erreur && <Spinner />}
      {el && "origine" in el && <div className="grid gap-2 rounded-xl bg-paper-2 p-3 text-sm" data-ct-origine={el.origine}>
        <p>{el.phrase}</p>
        {el.origine === "catalogue" && <Link className="font-medium underline" href={`/studio/${projectId}/catalogue`}>{t("Ouvrir le catalogue", "Open the catalogue")}</Link>}
        {el.origine === "coordonnees" && <button type="button" className="text-left font-medium underline" onClick={() => window.dispatchEvent(new CustomEvent("studio:entreprise"))}>{t("Ouvrir les informations de l'entreprise", "Open business details")}</button>}
      </div>}
      {libre && d.path && !libre.photo && libre.champs.length > 0 && <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void garderTextes.current?.(); }}>
        {titreDe(libre.champs.length > 1 ? t("Les textes, morceau par morceau", "The text, piece by piece") : t("Le texte", "The text"))}
        {libre.champs.map((c, n) => <Textarea key={c.i} autoGrow rows={1} className="min-h-10 resize-none py-2 text-sm" aria-label={t(`Texte ${n + 1}`, `Text ${n + 1}`)} value={textes[c.i] ?? c.valeur} onChange={(e) => setTextes({ ...textes, [c.i]: e.target.value })} data-ct-champ={n} />)}
        <Button size="sm" type="submit" disabled={!change.length || occupe} loading={occupe} data-ct-enregistrer-texte>{t("Enregistrer le texte", "Save text")}</Button>
      </form>}
      {libre?.photo != null && <div className="grid gap-2">
        {titreDe(t("La photo", "The photo"))}
        {libre.photo.startsWith("/") && <img src={libre.photo} alt="" className="max-h-40 w-full rounded-xl object-cover" />}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon={<ImageIcon className="size-3.5" />} disabled={occupe} onClick={() => setPhotos(true)} data-ct-choisir-photo>{t("Choisir une photo", "Choose a photo")}</Button>
          {poser && <Button size="sm" variant="secondary" loading={occupe} onClick={poser} data-ct-poser-ici>{t("Poser ma création ici", "Place my creation here")}</Button>}
        </div>
        <MediaPicker open={photos} onClose={() => setPhotos(false)} kinds={["image"]} title={t("Votre photo pour cet endroit", "Your photo for this spot")} onPick={(a) => { setPhotos(false); if (a[0]) void agir("photo", { ...vise, assetId: a[0].id }); }} />
      </div>}
      {libre && libre.lien !== null && d.path && <div className="grid gap-2">
        {titreDe(t("Où mène ce lien", "Where this link goes"))}
        <Select className="h-10 py-0 text-sm" value={vers} onChange={(e) => { setVers(e.target.value); if (e.target.value && e.target.value !== "dehors") void agir("lien", { ...vise, vers: e.target.value }).then((r) => { if (!r) relire(); }); }} disabled={occupe} aria-label={t("Destination", "Destination")} data-ct-lien>
          {(!vers || !lienConnu) && <option value={vers}>{t("À choisir", "To choose")}</option>}
          {etat?.destinations.map((x) => <option key={x.vers} value={x.vers}>{x.label}</option>)}
          {(d.tag === "a" || vers === "dehors") && <option value="dehors">{t("Une autre adresse…", "Another address…")}</option>}
        </Select>
        {vers === "dehors" && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void agir("lien", { ...vise, vers: adresse.trim() }); }}>
          <Input className="h-10 text-sm" value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="https://" aria-label={t("Adresse complète", "Full address")} />
          <Button size="sm" type="submit" disabled={occupe || !adresse.trim()}>{t("Valider", "Apply")}</Button>
        </form>}
      </div>}
      {el && !(libre?.photo != null) && <div className="grid gap-2">
        {titreDe(!d.path ? t("Le fond de la section", "Section background") : surFond ? t("La couleur du bouton", "Button colour") : t("La couleur du texte", "Text colour"))}
        <Couleurs palette={etat?.palette ?? []} valeur={libre ? (surFond || !d.path ? libre.fond : libre.couleur) : null} occupe={occupe} nom={t("Couleurs", "Colours")} choisir={(c) => void agir("couleur", { ...vise, ...(surFond || !d.path ? { fond: c } : { couleur: c }) })} />
      </div>}
      {!d.path && section && <PhotosDeSection s={section} agir={agir} occupe={occupe} />}
      {d.path && <Button size="sm" variant="secondary" icon={<EyeOff className="size-3.5" />} disabled={occupe} onClick={() => void agir("masquer", { uid: d.uid, path: d.path })} data-ct-masquer>{t("Masquer cet élément", "Hide this element")}</Button>}
      {!d.path && section && !section.fixe && <Button size="sm" variant="secondary" icon={<EyeOff className="size-3.5" />} disabled={occupe} onClick={() => void agir("cacher", { uid: d.uid, cachee: true })}>{t("Cacher cette section", "Hide this section")}</Button>}
      <form className="grid gap-2 border-t border-line pt-4" onSubmit={async (e) => { e.preventDefault(); if (envoi) return; setEnvoi(true); await demander(ask); setEnvoi(false); }}>
        {titreDe(t("Ou demandez-le à SINA", "Or ask SINA"))}
        <Textarea autoGrow rows={2} className="min-h-16 resize-none text-sm" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={t("Par exemple : une phrase plus courte, une autre photo, un titre plus grand…", "For example: a shorter sentence, another photo, a bigger heading…")} aria-label={t("Ce que vous voulez changer", "What to change")} data-ct-demande />
        <Button size="sm" variant="secondary" type="submit" loading={envoi} disabled={!ask.trim() || envoi} icon={<Send className="size-3.5" />}>{t("Envoyer à SINA", "Send to SINA")}</Button>
      </form>
    </div>
  );
}

export function PanneauSections({ projectId, etat, page, choisie, choisir, agir, occupe, ajouter, fermer }: {
  projectId: string; etat: EtatDuSite; page: string; choisie: string | null; choisir: (u: string | null) => void; agir: Agir; occupe: boolean; ajouter: (apres: string | null) => void; fermer: () => void;
}) {
  const t = useT();
  const pg = etat.pages.find((p) => p.key === page);
  if (!pg) return null;
  const petit = "grid size-8 shrink-0 place-items-center rounded-full hover:bg-paper-2 disabled:opacity-30";
  const ligne = (s: SectionVue) => (
    <li key={s.uid} className={cx("rounded-xl border", choisie === s.uid ? "border-signal" : "border-line", s.cachee && "bg-paper-2")} data-ct-section={s.uid} data-cachee={s.cachee || undefined}>
      <div className="flex items-center gap-1 py-1 pl-3 pr-1">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left text-sm" onClick={() => choisir(choisie === s.uid ? null : s.uid)} aria-expanded={choisie === s.uid}>
          <ChevronDown className={cx("size-3.5 shrink-0 text-muted transition-transform", choisie !== s.uid && "-rotate-90")} /><span className={cx("min-w-0 break-words", s.cachee && "text-muted line-through")}>{s.titre}</span>
        </button>
        {!s.fixe && <>
          <button type="button" className={petit} disabled={s.rang === 0} onClick={() => void agir("deplacer", { uid: s.uid, sens: -1 })} aria-label={t(`Monter « ${s.titre} »`, `Move “${s.titre}” up`)}><ArrowUp className="size-4" /></button>
          <button type="button" className={petit} disabled={s.rang >= s.total - 1} onClick={() => void agir("deplacer", { uid: s.uid, sens: 1 })} aria-label={t(`Descendre « ${s.titre} »`, `Move “${s.titre}” down`)}><ArrowDown className="size-4" /></button>
          <button type="button" className={petit} onClick={() => void agir("cacher", { uid: s.uid, cachee: !s.cachee })} aria-label={s.cachee ? t(`Montrer « ${s.titre} »`, `Show “${s.titre}”`) : t(`Cacher « ${s.titre} »`, `Hide “${s.titre}”`)}>{s.cachee ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
        </>}
      </div>
      {choisie === s.uid && <DetailSection projectId={projectId} s={s} etat={etat} agir={agir} occupe={occupe} ajouter={ajouter} />}
    </li>
  );
  return (
    <div className="grid gap-4 p-4" data-ct-liste-sections>
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-semibold">{t("Les sections", "Sections")}</p><p className="text-xs text-muted">{t(`Page « ${pg.label} », de haut en bas.`, `“${pg.label}” page, top to bottom.`)}</p></div>
        <button type="button" onClick={fermer} className="grid size-8 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Fermer", "Close")}><X className="size-4" /></button>
      </div>
      <ul className="grid gap-1.5">{pg.sections.map(ligne)}</ul>
      <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} disabled={occupe} onClick={() => ajouter(null)} data-ct-ajouter>{t("Ajouter une section", "Add a section")}</Button>
      {etat.autour.length > 0 && <div className="grid gap-1.5">{titreDe(t("Sur toutes les pages", "On every page"))}<ul className="grid gap-1.5">{etat.autour.map(ligne)}</ul></div>}
    </div>
  );
}

/** Les photos d'une section, chacune à toucher pour la remplacer : dans la liste des sections comme au clic sur l'aperçu. */
function PhotosDeSection({ s, agir, occupe }: { s: SectionVue; agir: Agir; occupe: boolean }) {
  const t = useT();
  const [photo, setPhoto] = useState<string | null>(null);
  if (!s.photos.length) return null;
  return (
    <div className="grid gap-1 text-xs text-muted">{t("Photos : touchez-en une pour la remplacer", "Photos: tap one to replace it")}
        <div className="flex flex-wrap gap-2">{s.photos.map((p) => <button key={p} type="button" disabled={occupe} onClick={() => setPhoto(p)} className="size-14 overflow-hidden rounded-lg border border-line bg-paper-2" aria-label={t("Remplacer cette photo", "Replace this photo")} data-ct-photo>{p.startsWith("/api/") ? <img src={p} alt="" className="size-full object-cover" /> : <ImageIcon className="m-auto size-5" />}</button>)}</div>
        <MediaPicker open={!!photo} onClose={() => setPhoto(null)} kinds={["image"]} title={t("Votre photo pour cet endroit", "Your photo for this spot")} onPick={(a) => { const src = photo; setPhoto(null); if (a[0]) void agir("photo", { uid: s.uid, src, assetId: a[0].id }); }} /></div>
  );
}

function DetailSection({ projectId, s, etat, agir, occupe, ajouter }: { projectId: string; s: SectionVue; etat: EtatDuSite; agir: Agir; occupe: boolean; ajouter: (apres: string | null) => void }) {
  const t = useT();
  return (
    <div className="grid gap-3 border-t border-line p-3" data-projet={projectId}>
      {s.constructions.length > 1 && <label className="grid gap-1 text-xs text-muted">{t("Disposition", "Layout")}
        <Select className="h-9 py-0 text-sm text-ink" value={s.construction ?? ""} disabled={occupe} onChange={(e) => void agir("disposition", { uid: s.uid, construction: e.target.value })} data-ct-disposition>{s.constructions.map((c) => <option key={c.cle} value={c.cle}>{c.titre}</option>)}</Select></label>}
      <div className="grid gap-1 text-xs text-muted">{t("Fond de la section", "Section background")}<Couleurs palette={etat.palette} valeur={s.fond} occupe={occupe} nom={t("Fond de la section", "Section background")} choisir={(c) => void agir("couleur", { uid: s.uid, fond: c })} /></div>
      <PhotosDeSection s={s} agir={agir} occupe={occupe} />
      {s.masques.length > 0 && <Button size="sm" variant="ghost" icon={<Eye className="size-3.5" />} disabled={occupe} onClick={() => void agir("remontrer", { uid: s.uid, path: s.masques.at(-1) })} data-ct-remontrer>{t(`Remontrer un élément masqué (${s.masques.length})`, `Show a hidden element (${s.masques.length})`)}</Button>}
      {!s.fixe && <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant="ghost" icon={<Plus className="size-3.5" />} disabled={occupe} onClick={() => ajouter(s.uid)}>{t("Ajouter en dessous", "Add below")}</Button>
        <Button size="sm" variant="ghost" icon={<Copy className="size-3.5" />} disabled={occupe} onClick={() => void agir("dupliquer", { uid: s.uid })}>{t("Copier", "Duplicate")}</Button>
        <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} disabled={occupe} onClick={() => void agir("retirer", { uid: s.uid })} data-ct-retirer>{t("Retirer", "Remove")}</Button>
      </div>}
    </div>
  );
}
