"use client";
/**
 * ÉCRIRE SA PUBLICATION SOI-MÊME (22 décembre 2026) : ses photos ou sa vidéo, son texte, ses réseaux, son jour. Aucune IA, aucune
 * dépense. Ce qui est commencé est gardé dans ce navigateur tant que la publication n'est pas créée.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, format } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { ArrowLeft, ArrowRight, CalendarDays, Images, Send, Upload, X } from "lucide-react";
import { api, Button, Card, cx, Field, Input, Ligne, Textarea, useToast } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { AssetThumb, MediaPicker, type AssetView } from "./common";
import { ajouterMedias, Dot, envoyerFichiers, NET, type Envoi } from "./publications-commun";
import type { Data } from "./social-studio";

type Saisie = { cle: string; medias: AssetView[]; reseaux: string[]; titre: string; texte: string; mots: string; lien: string; quand: "maintenant" | "jour"; jour: string; heure: string };
const neuve = (): Saisie => ({ cle: Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join(""), medias: [], reseaux: ["instagram"], titre: "", texte: "", mots: "", lien: "", quand: "jour", jour: format(addDays(new Date(), 1), "yyyy-MM-dd"), heure: "11:30" });
const VIDEO_SEULE = new Set(["tiktok", "youtube"]);
/** Quelque chose est déjà écrit ou choisi : c'est gardé dans ce navigateur. */
const commencee = (x: Saisie) => !!(x.texte || x.medias?.length || x.titre || x.mots || x.lien);

export function SoiMemePanel({ data, onCree, reload, preparer, jour }: { /** Le jour touché dans le calendrier. */ jour?: string; data: Data; onCree: (ids: string[], publier: boolean) => void; reload: () => void; /** Une photo choisie ailleurs (Fichiers, Images). */ preparer?: AssetView | null }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const rangement = `publication-commencee:${id}`;
  const depart = () => ({ ...neuve(), ...(jour ? { jour } : {}) });
  const [f, setF] = useState<Saisie>(depart);
  const [reprise, setReprise] = useState(false);
  const [choix, setChoix] = useState(false);
  const [envoi, setEnvoi] = useState<{ fait: number; total: number } | null>(null);
  const [refus, setRefus] = useState<Envoi[]>([]);
  const [depot, setDepot] = useState(false);
  const [occupe, setOccupe] = useState<"valider" | "brouillon" | null>(null);
  const [manque, setManque] = useState<string | null>(null);
  const [plus, setPlus] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const pret = useRef(false);
  const change = (x: Partial<Saisie>) => { setManque(null); setF((y) => ({ ...y, ...x })); };

  useEffect(() => {
    try { const garde = JSON.parse(localStorage.getItem(rangement) ?? "null") as Saisie | null; if (garde?.cle && commencee(garde)) { setF({ ...neuve(), ...garde, ...(jour ? { quand: "jour" as const, jour } : {}) }); setReprise(true); if (garde.titre || garde.mots || garde.lien) setPlus(true); } } catch { /* navigateur sans mémoire */ }
    pret.current = true;
  }, [rangement]);
  useEffect(() => { if (preparer) setF((y) => y.medias.some((m) => m.id === preparer.id) ? y : { ...y, medias: ajouterMedias(y.medias, [preparer], t).medias }); }, [preparer?.id]);
  useEffect(() => { if (!pret.current) return; try { if (commencee(f)) localStorage.setItem(rangement, JSON.stringify(f)); else localStorage.removeItem(rangement); } catch { /* rien */ } }, [f, rangement]);

  const video = f.medias[0]?.kind === "video";
  const poser = (neufs: AssetView[]) => {
    const { mot } = ajouterMedias(f.medias, neufs, t);
    setManque(null); setF((y) => ({ ...y, medias: ajouterMedias(y.medias, neufs, t).medias }));
    if (mot) toast("info", mot);
  };
  const importer = async (liste: FileList | File[] | null) => {
    const fichiers = Array.from(liste ?? []); if (!fichiers.length || envoi) return;
    setRefus([]); setEnvoi({ fait: 0, total: fichiers.length });
    const r = await envoyerFichiers(id, fichiers, { medias: true, t, avance: (fait, total) => setEnvoi({ fait, total }) });
    setEnvoi(null); setRefus(r.filter((x) => !x.ok));
    const neufs = r.flatMap((x) => (x.fichier ? [x.fichier] : []));
    if (neufs.length) poser(neufs);
  };
  const glisse = (i: number, sens: -1 | 1) => setF((y) => { const m = [...y.medias], j = i + sens; if (j < 0 || j >= m.length) return y; [m[i], m[j]] = [m[j], m[i]]; return { ...y, medias: m }; });
  const reseaux = data.platforms;
  const long = useMemo(() => reseaux.filter((r) => f.reseaux.includes(r.id) && f.texte.length > r.captionMax), [f.reseaux, f.texte, reseaux]);
  // Au-delà de ce que le réseau accepte, les derniers mots-clés ne sont pas repris : c'est dit avant, jamais découvert après.
  const nombreDeMots = f.mots.split(/[\s,;]+/).filter(Boolean).length, tropDeMots = reseaux.filter((r) => f.reseaux.includes(r.id) && nombreDeMots > r.hashtags[1]);
  const sansVideo = !video ? f.reseaux.filter((r) => VIDEO_SEULE.has(r)) : [];
  const creer = async (brouillon: boolean) => {
    if (occupe) return;
    if (!f.reseaux.length) return setManque(t("Choisissez au moins un réseau.", "Choose at least one network."));
    if (!brouillon && !f.texte.trim()) return setManque(t("Écrivez un texte : c'est lui qui accompagne votre image.", "Write some text: it goes with your image."));
    if (brouillon && !f.texte.trim() && !f.medias.length) return setManque(t("Ajoutez une photo ou écrivez un texte.", "Add a photo or write some text."));
    if (!brouillon && sansVideo.length) return setManque(t(`${sansVideo.map((x) => NET[x].label).join(" et ")} : il faut une vidéo. Ajoutez-la, ou retirez ce réseau.`, `${sansVideo.map((x) => NET[x].label).join(" and ")}: a video is needed. Add one, or remove this network.`));
    if (!brouillon && f.reseaux.includes("instagram") && !f.medias.length) return setManque(t("Instagram demande une photo ou une vidéo.", "Instagram needs a photo or a video."));
    const at = f.quand === "maintenant" ? Date.now() : fromZonedTime(`${f.jour}T${f.heure}:00`, data.timezone || "Europe/Paris").getTime();
    if (!Number.isFinite(at)) return setManque(t("Choisissez un jour et une heure.", "Choose a day and a time."));
    if (f.quand === "jour" && at < Date.now() - 60_000) return setManque(t("Ce moment est déjà passé : choisissez-en un à venir, ou « Tout de suite ».", "This moment has passed: choose a coming one, or “Right now”."));
    setOccupe(brouillon ? "brouillon" : "valider");
    try {
      const r = await api<{ ids: string[]; aCorriger: { id: string; raison: string }[] }>(`/api/projects/${id}/social/v2`, { body: { action: "soi_meme", cle: f.cle, networks: f.reseaux, title: f.titre.trim(), caption: f.texte.trim(), hashtags: f.mots, link: f.lien.trim() || null, media: f.medias.map((m) => m.id), at, brouillon } });
      try { localStorage.removeItem(rangement); } catch { /* rien */ }
      setF(neuve()); setReprise(false); setPlus(false); reload();
      if (r.aCorriger.length) toast("info", t("Votre publication est gardée. Un point est à corriger avant de la publier.", "Your post is saved. One thing needs fixing before you post it."));
      else toast("ok", brouillon ? t("Brouillon gardé.", "Draft saved.") : f.quand === "maintenant" ? t("Elle est prête : publiez-la.", "It's ready: post it.") : t("Elle est prête, à sa date dans le calendrier.", "It's ready, on its date in the calendar."));
      onCree(r.ids, !brouillon && f.quand === "maintenant" && !r.aCorriger.length);
    } catch (e) { setManque((e as Error).message); } finally { setOccupe(null); }
  };

  return (
    <Card className="grid min-w-0 gap-6 p-5 sm:p-7" data-soi-meme>
      <div>
        <h3 className="font-display text-xl font-semibold">{t("Écrire ma publication", "Write my post")}</h3>
        <p className="mt-1 text-sm text-muted">{t("Vos photos, vos mots. Gratuit, sans l'IA.", "Your photos, your words. Free, without AI.")}</p>
        {reprise && <p className="mt-3 flex flex-wrap items-center gap-x-3 rounded-2xl bg-info-soft px-4 py-2 text-sm text-info" role="status">{t("Voici ce que vous aviez commencé.", "Here is what you had started.")}<button type="button" className="min-h-11 underline underline-offset-4" onClick={() => (setF(depart()), setReprise(false))}>{t("Repartir de zéro", "Start over")}</button></p>}
      </div>

      <section className="grid min-w-0 gap-3">
        <p className="text-sm font-medium">{t("Photos ou vidéo", "Photos or video")}</p>
        <div
          onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDepot(true); } }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDepot(false); }}
          onDrop={(e) => { e.preventDefault(); setDepot(false); void importer(e.dataTransfer.files); }}
          className={cx("grid gap-3 rounded-3xl border border-dashed p-4 transition", depot ? "border-signal bg-signal-soft" : "border-line")}
        >
          {f.medias.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {f.medias.map((m, i) => (
                <li key={m.id} className="w-28">
                  <div className="relative"><AssetThumb a={m} className="aspect-square w-full rounded-2xl" />
                    <button type="button" onClick={() => change({ medias: f.medias.filter((x) => x.id !== m.id) })} className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-card shadow" aria-label={t(`Retirer ${m.name}`, `Remove ${m.name}`)}><X className="size-4" /></button></div>
                  {f.medias.length > 1 && <div className="mt-1 flex items-center justify-between"><button type="button" disabled={!i} onClick={() => glisse(i, -1)} className="grid size-9 place-items-center rounded-full disabled:opacity-25" aria-label={t("Mettre avant", "Move earlier")}><ArrowLeft className="size-4" /></button><span className="text-xs tabular-nums text-muted">{i + 1}</span><button type="button" disabled={i === f.medias.length - 1} onClick={() => glisse(i, 1)} className="grid size-9 place-items-center rounded-full disabled:opacity-25" aria-label={t("Mettre après", "Move later")}><ArrowRight className="size-4" /></button></div>}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant={f.medias.length ? "secondary" : "primary"} icon={<Upload className="size-4" />} loading={!!envoi} onClick={() => champ.current?.click()} data-action="importer-photo">{envoi ? t(`Envoi ${Math.min(envoi.fait + 1, envoi.total)} sur ${envoi.total}`, `Uploading ${Math.min(envoi.fait + 1, envoi.total)} of ${envoi.total}`) : t("Importer", "Upload")}</Button>
            <Button type="button" variant="secondary" icon={<Images className="size-4" />} onClick={() => setChoix(true)}>{t("Choisir dans mes fichiers", "Choose from my files")}</Button>
            <span className="hidden text-sm text-muted lg:inline">{t("ou déposez-les ici", "or drop them here")}</span>
          </div>
          <input ref={champ} type="file" accept="image/*,video/*" multiple className="hidden" data-champ-photo onChange={(e) => { void importer(e.target.files); e.target.value = ""; }} />
          {refus.map((r) => <p key={r.nom} role="alert" className="break-words text-sm text-bad">{t(`« ${r.nom} » n'a pas été importé : ${r.raison}`, `“${r.nom}” was not uploaded: ${r.raison}`)}</p>)}
        </div>
      </section>

      <Field label={t("Texte", "Text")} htmlFor="soi-texte" hint={long.length ? undefined : t("Dites l'essentiel dès la première ligne : c'est la seule que tout le monde lit.", "Say the essential in the first line: it's the only one everybody reads.")} error={long.length ? t(`Trop long pour ${long.map((x) => x.label).join(" et ")} (${long[0].captionMax} signes au plus, vous en êtes à ${f.texte.length}).`, `Too long for ${long.map((x) => x.label).join(" and ")} (${long[0].captionMax} characters at most, you have ${f.texte.length}).`) : null}>
        <Textarea id="soi-texte" rows={5} autoGrow className="min-h-32" maxLength={12000} value={f.texte} onChange={(e) => change({ texte: e.target.value })} placeholder={t("Ce que vous voulez dire à vos clients", "What you want to tell your customers")} />
      </Field>
      {plus ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Mots-clés", "Keywords")} htmlFor="soi-mots" hint={tropDeMots.length ? t(`${tropDeMots.map((r) => `${r.label} en garde ${r.hashtags[1]}`).join(", ")} : les suivants ne seront pas repris.`, `${tropDeMots.map((r) => `${r.label} keeps ${r.hashtags[1]}`).join(", ")}: the next ones won't be used.`) : t("Séparés par un espace. Le # est ajouté tout seul.", "Separated by a space. The # is added for you.")}><Ligne id="soi-mots" value={f.mots} maxLength={500} onChange={(e) => change({ mots: e.target.value })} /></Field>
          <Field label={t("Lien", "Link")} htmlFor="soi-lien"><Input id="soi-lien" type="url" inputMode="url" value={f.lien} maxLength={500} onChange={(e) => change({ lien: e.target.value })} placeholder="https://" /></Field>
          <Field label={t("Titre", "Title")} htmlFor="soi-titre" hint={t("Pour la retrouver ici ; sert aussi de titre sur Pinterest et YouTube.", "To find it here; also used as the title on Pinterest and YouTube.")}><Ligne id="soi-titre" value={f.titre} maxLength={200} onChange={(e) => change({ titre: e.target.value })} /></Field>
        </div>
      ) : <button type="button" onClick={() => setPlus(true)} className="min-h-11 justify-self-start text-sm underline underline-offset-4">{t("Ajouter des mots-clés, un lien ou un titre", "Add keywords, a link or a title")}</button>}

      <section className="grid gap-2">
        <p className="text-sm font-medium">{t("Où la publier", "Where to post it")}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("Réseaux", "Networks")}>
          {reseaux.map((r) => { const oui = f.reseaux.includes(r.id); return <button key={r.id} type="button" aria-pressed={oui} data-reseau={r.id} onClick={() => change({ reseaux: oui ? f.reseaux.filter((x) => x !== r.id) : [...f.reseaux, r.id] })} className={cx("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm", oui ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}><Dot n={r.id} />{r.label}</button>; })}
        </div>
      </section>

      <section className="grid gap-3">
        <p className="text-sm font-medium">{t("Quand", "When")}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Quand la publier", "When to post it")}>
          {([["jour", t("Un jour précis", "On a day"), CalendarDays], ["maintenant", t("Tout de suite", "Right now"), Send]] as const).map(([k, mot, Icone]) => <button key={k} type="button" role="radio" aria-checked={f.quand === k} data-quand={k} onClick={() => change({ quand: k })} className={cx("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm", f.quand === k ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}><Icone className="size-4" aria-hidden />{mot}</button>)}
        </div>
        {f.quand === "jour" && <div className="grid max-w-md grid-cols-2 gap-3"><Field label={t("Jour", "Day")} htmlFor="soi-jour"><Input id="soi-jour" type="date" value={f.jour} min={format(new Date(), "yyyy-MM-dd")} onChange={(e) => change({ jour: e.target.value })} /></Field><Field label={t("Heure", "Time")} htmlFor="soi-heure"><Input id="soi-heure" type="time" value={f.heure} onChange={(e) => change({ heure: e.target.value })} /></Field></div>}
      </section>

      <div className="grid gap-3 border-t border-line pt-5">
        {manque && <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{manque}</p>}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" loading={occupe === "brouillon"} disabled={!!occupe || !!envoi} onClick={() => creer(true)} data-action="garder-brouillon">{t("Garder en brouillon", "Keep as a draft")}</Button>
          <Button type="button" variant="signal" loading={occupe === "valider"} disabled={!!occupe || !!envoi || long.length > 0} onClick={() => creer(false)} data-action="valider-soi-meme">{f.quand === "maintenant" ? t("Continuer pour publier", "Continue to post") : f.reseaux.length > 1 ? t(`Mettre au calendrier (${f.reseaux.length} réseaux)`, `Add to the calendar (${f.reseaux.length} networks)`) : t("Mettre au calendrier", "Add to the calendar")}</Button>
        </div>
      </div>
      <MediaPicker open={choix} onClose={() => setChoix(false)} multiple kinds={["image", "video"]} onPick={poser} />
    </Card>
  );
}
