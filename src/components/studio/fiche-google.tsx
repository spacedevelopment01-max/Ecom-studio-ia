"use client";
/**
 * « Fiche Google » (23 décembre 2026, engagement 4) : ce qu'il a à coller sur sa fiche, morceau par morceau, prêt et à jour ; ce qui a changé depuis ;
 * ses publications à venir, à leur date ; ses avis et leurs réponses. Google ne se branche pas au Studio : tout se fait en copiant. Aucune IA
 * ici ; la réponse à un avis se demande à SINA, qui annonce son prix avant.
 */
import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Copy, Download, ExternalLink, MessageCircle, Star, Trash2 } from "lucide-react";
import type { Morceau, VueFicheGoogle } from "@/lib/suivi/ma-fiche-google";
import { api, Button, Card, cx, Empty, Field, formatDate, Input, Modal, Spinner, Textarea, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { Rate } from "./contenus-commun";
import { useGestes } from "./gestes";
import { copier, useRelecture } from "./publications-commun";
import { useProject } from "./project-context";

type Ouverte = Extract<VueFicheGoogle, { ouvert: true }>;
type Faire = (corps: Record<string, unknown>) => Promise<boolean>;

/** Le geste le plus fréquent de l'écran : copier, voir que c'est copié. En petit, le bouton dit ce qu'il copie : trois « Copier » côte à côte ne se distinguent pas. */
function Copier({ texte, nom, petit }: { texte: string; nom: string; petit?: boolean }) {
  const t = useT(), toast = useToast(), [fait, setFait] = useState(false);
  const go = async () => {
    if (await copier(texte)) { setFait(true); setTimeout(() => setFait(false), 2000); }
    else toast("bad", t("La copie n'a pas marché : sélectionnez le texte, puis copiez-le.", "Copying didn't work: select the text, then copy it."));
  };
  return <button type="button" onClick={go} data-copier-google={nom} aria-label={`${t("Copier :", "Copy:")} ${nom}`} className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-card font-medium transition hover:border-ink", petit ? "min-h-8 px-2.5 text-xs" : "min-h-10 px-4 text-sm")}>{fait ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}{fait ? t("Copié", "Copied") : petit ? nom : t("Copier", "Copy")}</button>;
}

/** Le prix seul, tel que Google le demande : « De 45 à 60 € » donne 45, « 1 h 30 : 60 € » donne 60. Sans nombre à prendre, ses mots tels quels (« Sur devis »). */
export function prixACopier(prix: string): string {
  const x = prix.replace(/(\d)[\s.](?=\d{3}(?!\d))/g, "$1"), nombres = x.match(/\d+(?:[.,]\d{1,2})?/g) ?? [];
  return /\d+(?:[.,]\d{1,2})?(?=\s*(?:€|eur|(?:à|et|to|-|–)\s*\d))/i.exec(x)?.[0] ?? (nombres.length === 1 ? nombres[0]! : prix);
}

export function FicheGoogle() {
  const t = useT(), { id } = useProject(), toast = useToast();
  const { data: v, reload, error, setData } = useApi<VueFicheGoogle>(`/api/projects/${id}/fiche-google`);
  // Chaque réponse porte tout l'écran : les gestes passent l'un après l'autre, et le dernier fait est celui qui se voit.
  const { busy, faire: aSonTour } = useGestes(() => {}), occupe = busy !== null;
  useRelecture(() => void reload(), /entreprise|prestations|\/products|brand|\/posts|social|partout|tache-finie/);
  if (!v) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-24 text-muted"><Spinner className="size-6" /></div>;
  if (!v.ouvert) return <Empty title={t("La fiche Google est fermée pour l'instant", "The Google profile is closed for now")}>{t("Cette partie est éteinte dans les réglages du Studio.", "This part is turned off in the Studio settings.")}</Empty>;
  const f = v;
  const faire: Faire = async (corps) => {
    try { setData(await aSonTour("geste", () => api<Ouverte>(`/api/projects/${id}/fiche-google`, { body: corps }))); return true; }
    catch (e) { toast("bad", (e as Error).message); return false; }
  };
  const changes = f.morceaux.filter((m) => m.etat === "change"), aColler = f.morceaux.filter((m) => m.texte);
  return (
    <div role="region" aria-label={t("Fiche Google", "Google profile")} className="@container grid min-w-0 gap-8" data-fiche-google data-changements={f.changements}>
      <Card className="p-5 @xl:p-7">
        <h2 className="font-display text-2xl font-semibold">{t("Votre fiche Google", "Your Google profile")}</h2>
        {changes.length ? <>
          <p className="mt-1 text-sm">{t(changes.length > 1 ? `${changes.length} choses ont changé depuis que vous avez mis Google à jour :` : "Une chose a changé depuis que vous avez mis Google à jour :", changes.length > 1 ? `${changes.length} things have changed since you updated Google:` : "One thing has changed since you updated Google:")} <b>{changes.map((m) => m.nom.toLowerCase()).join(", ")}</b>.</p>
          <p className="mt-1 text-sm text-muted">{t("Un horaire ou un numéro faux sur Google, c'est quelqu'un qui vient ou qui appelle pour rien.", "A wrong time or number on Google means someone comes or calls for nothing.")}</p>
        </> : <p className="mt-1 max-w-2xl text-sm text-muted">{f.jamaisCollee
          ? t("C'est là que vos clients vous trouvent en premier. Tout est écrit d'après vos informations : copiez chaque morceau, collez-le sur Google, puis dites-le ici. Le Studio vous préviendra quand quelque chose changera.", "This is where customers find you first. Everything is written from your information: copy each piece, paste it on Google, then say so here. The Studio will tell you when something changes.")
          : t("Ce que vous avez collé est à jour. Le Studio compare à chaque changement chez vous.", "What you pasted is up to date. The Studio compares it with every change on your side.")}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a href="https://business.google.com/" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper">{t("Ouvrir ma fiche Google", "Open my Google profile")}<ExternalLink className="size-4" aria-hidden /></a>
          <Button variant="secondary" loading={occupe} disabled={occupe || (!changes.length && aColler.every((m) => m.etat === "a-jour"))} onClick={() => void faire({ action: "colle", cles: (changes.length ? changes : aColler).map((m) => m.cle) }).then((ok) => { if (ok) toast("ok", t("Noté. Le Studio vous dira quand ça ne sera plus pareil.", "Noted. The Studio will tell you when it's no longer the same.")); })} data-tout-colle>{changes.length ? t("J'ai mis Google à jour", "I've updated Google") : t("J'ai tout collé", "I've pasted everything")}</Button>
        </div>
      </Card>

      <section>
        <h3 className="font-display text-xl font-semibold">{t("À coller sur votre fiche", "To paste on your profile")}</h3>
        <div className="mt-3 grid grid-cols-1 gap-3">{f.morceaux.map((m) => <UnMorceau key={m.cle} m={m} projet={id} faire={faire} occupe={occupe} />)}</div>
      </section>

      <Photos f={f} />
      <Publications f={f} faire={faire} projet={id} />
      <Avis f={f} faire={faire} occupe={occupe} />
      <Guide f={f} />
    </div>
  );
}

function UnMorceau({ m, projet, faire, occupe }: { m: Morceau; projet: string; faire: Faire; occupe: boolean }) {
  const t = useT(), [ecrire, setEcrire] = useState(false), [texte, setTexte] = useState(""), [long, setLong] = useState(false);
  // Une seule de plus se montre avec les autres : « voir l'autre » ferait un geste pour rien.
  const lignes = m.lignes ?? [], court = lignes.length > 5 ? 4 : 5, vues = long ? lignes : lignes.slice(0, court);
  return <Card className={cx("min-w-0 p-4 @xl:p-5", m.etat === "change" && "border-warn/60")} data-morceau={m.cle} data-etat={m.etat}>
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2"><h4 className="font-semibold">{m.nom}</h4>
        {m.etat === "change" && <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs text-warn">{t("A changé", "Changed")}</span>}
        {m.etat === "a-jour" && <span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2.5 py-0.5 text-xs text-ok"><Check className="size-3" aria-hidden />{t("Sur Google", "On Google")}{m.colleLe ? ` · ${formatDate(m.colleLe, { day: "numeric", month: "long" })}` : ""}</span>}
      </div>
      {m.texte && !ecrire && <div className="flex flex-wrap gap-2"><Copier texte={m.texte} nom={m.nom} />{m.etat !== "a-jour" && <button type="button" onClick={() => void faire({ action: "colle", cles: [m.cle] })} className="min-h-10 rounded-full px-3 text-sm text-muted underline underline-offset-4" data-colle={m.cle}>{t("C'est collé", "It's pasted")}</button>}</div>}
    </div>
    {m.manque ? <p className="mt-2 text-sm text-muted">{m.manque.dit} <Link href={`/studio/${projet}/${m.manque.onglet}`} className="font-medium text-ink underline underline-offset-4">{m.cle === "site" ? t("Voir mon site", "See my site") : t("Compléter", "Fill it in")}</Link></p>
      : ecrire ? <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); void faire({ action: "description", texte }).then((ok) => ok && setEcrire(false)); }}>
        <Textarea autoGrow value={texte} onChange={(e) => setTexte(e.target.value)} aria-label={m.nom} />
        <p className={cx("text-xs", m.max && texte.length > m.max ? "text-bad" : "text-muted")} aria-live="polite">{texte.length} / {m.max} {t("signes", "characters")}</p>
        <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" loading={occupe} disabled={!!m.max && texte.length > m.max}>{t("Garder ma version", "Keep my version")}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setEcrire(false)}>{t("Annuler", "Cancel")}</Button><button type="button" className="min-h-8 px-2 text-xs text-muted underline underline-offset-4" onClick={() => void faire({ action: "description", texte: "" }).then((ok) => ok && setEcrire(false))}>{t("Revenir à celle du Studio", "Back to the Studio's version")}</button></div>
      </form>
      : lignes.length ? <><ul className="mt-3 divide-y divide-line">{vues.map((l, i) => <li key={i} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1 basis-56 text-sm"><p className="font-medium">{l.nom}{l.prix && <span className="font-normal text-muted"> · {l.prix}</span>}</p>{l.texte && <p className="mt-0.5 line-clamp-2 text-muted">{l.texte}</p>}</div>
          <div className="flex flex-wrap gap-1.5"><Copier petit texte={l.nom} nom={t("Nom", "Name")} />{l.prix && <Copier petit texte={prixACopier(l.prix)} nom={t("Prix", "Price")} />}{l.texte && <Copier petit texte={l.texte} nom={t("Texte", "Text")} />}</div>
        </li>)}</ul>{lignes.length > court && <button type="button" className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-medium" aria-expanded={long} onClick={() => setLong((x) => !x)}>{long ? t("Montrer moins", "Show less") : t(`Voir les ${lignes.length - court} autres`, `See the other ${lignes.length - court}`)}<ChevronDown className={cx("size-4 transition", long && "rotate-180")} aria-hidden /></button>}</>
        : <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere]" data-texte-google>{m.texte}</p>}
    {m.avant && <details className="mt-2 text-sm text-muted"><summary className="cursor-pointer">{t("Ce qui est encore sur Google", "What's still on Google")}</summary><p className="mt-1 whitespace-pre-line line-through decoration-1">{m.avant}</p></details>}
    {(m.aide || m.aLui) && !ecrire && !m.manque && <p className="mt-2 text-xs text-muted">{m.aide}{m.aLui && <>{m.max ? `${m.texte.length} / ${m.max} ${t("signes", "characters")}. ` : ""}<button type="button" className="font-medium text-ink underline underline-offset-4" onClick={() => { setTexte(m.texte); setEcrire(true); }}>{t("L'écrire à ma façon", "Write it my way")}</button></>}</p>}
  </Card>;
}

function Photos({ f }: { f: Ouverte }) {
  const t = useT();
  return <section>
    <h3 className="font-display text-xl font-semibold">{t("Les photos à y mettre", "Photos to add")}</h3>
    <p className="mt-1 max-w-2xl text-sm text-muted">{t("Vos vraies photos seulement : vos clients doivent reconnaître l'endroit et ce que vous vendez. Une image créée n'y a pas sa place.", "Your real photos only: customers should recognise the place and what you sell. A generated image doesn't belong there.")}</p>
    {f.photos.some((p) => !p.logo) ? <div className="mt-3 grid grid-cols-2 gap-3 @xl:grid-cols-4" data-photos-google={f.photos.length}>{f.photos.map((p) => <figure key={p.id} className="overflow-hidden rounded-2xl border border-line bg-card"><img src={p.url} alt={p.dit} className="aspect-square w-full bg-paper-2 object-cover" loading="lazy" /><figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs"><span>{p.dit}</span><a href={p.download} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={`${t("Télécharger :", "Download:")} ${p.dit}`}><Download className="size-4" /></a></figcaption></figure>)}</div>
      : <div className="mt-3 rounded-2xl bg-paper-2 p-4 text-sm"><p>{t("Aucune vraie photo dans vos fichiers pour l'instant. Avec votre téléphone, en plein jour, il en faut quatre :", "No real photo in your files yet. With your phone, in daylight, four are enough:")}</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>{t("votre devanture, vue de la rue ;", "your front, seen from the street;")}</li><li>{t("l'intérieur, comme un client le découvre ;", "the inside, as a customer discovers it;")}</li><li>{t("ce que vous vendez, ou un travail fini ;", "what you sell, or a finished job;")}</li><li>{t("vous au travail, si vous êtes d'accord.", "you at work, if you're happy with that.")}</li></ul></div>}
  </section>;
}

function Publications({ f, faire, projet }: { f: Ouverte; faire: Faire; projet: string }) {
  const t = useT();
  return <section data-publications-google={f.publications.length}>
    <h3 className="font-display text-xl font-semibold">{t("Vos publications à venir", "Your upcoming posts")}</h3>
    <p className="mt-1 max-w-2xl text-sm text-muted">{t("Une par semaine, reprise de celles que vous avez déjà acceptées, à leur propre date. Sur Google, elles se programment d'avance : « Posts », « Ajouter un post », puis « Programmer ce post ».", "One a week, taken from those you've already accepted, on their own date. On Google, they can be scheduled ahead: “Posts”, “Add post”, then “Schedule this post”.")}</p>
    {f.publications.length ? <ul className="mt-3 grid grid-cols-1 gap-3">{f.publications.map((p) => <li key={p.ref}><Card className="grid gap-4 p-4 @lg:grid-cols-[7rem_minmax(0,1fr)]">
      {p.image ? <a href={p.image} target="_blank" rel="noreferrer" className="block"><img src={p.image} alt="" className="aspect-square w-28 rounded-xl bg-paper-2 object-cover" loading="lazy" /></a> : <span className="hidden @lg:block" />}
      <div className="min-w-0"><p className="font-semibold first-letter:uppercase">{p.jour}, {p.heure.replace(":", " h ").replace(/ h 00$/, " h")}</p><p className="mt-1 line-clamp-4 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{p.texte}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2"><Copier texte={p.texte} nom={t("Le texte", "The text")} />{p.image && <a href={p.image.includes("?") ? `${p.image}&download=1` : `${p.image}?download=1`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium hover:border-ink"><Download className="size-4" aria-hidden />{t("L'image", "The image")}</a>}
          <button type="button" aria-pressed={p.faite} onClick={() => void faire({ action: "publiee", ref: p.ref, faite: !p.faite })} className={cx("inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm", p.faite ? "bg-ok-soft text-ok" : "text-muted underline underline-offset-4")}>{p.faite && <Check className="size-4" aria-hidden />}{p.faite ? t("Programmée sur Google", "Scheduled on Google") : t("C'est programmé", "It's scheduled")}</button></div></div>
    </Card></li>)}</ul>
      : <div className="mt-3 rounded-2xl bg-paper-2 p-4 text-sm"><p>{t("Aucune publication acceptée n'est à venir. Dès que vous en validez une avec une date, elle se retrouve ici, prête pour Google.", "No accepted post is coming up. As soon as you approve one with a date, it appears here, ready for Google.")}</p><Link href={`/studio/${projet}/publications#planifier`} className="mt-2 inline-block font-medium underline underline-offset-4">{t("Préparer mes publications", "Prepare my posts")}</Link></div>}
  </section>;
}

const Etoiles = ({ n }: { n: number }) => <span className="inline-flex gap-0.5" role="img" aria-label={`${n} / 5`}>{[1, 2, 3, 4, 5].map((x) => <Star key={x} className={cx("size-4", x <= n ? "fill-[var(--or-2,#d9a441)] text-[var(--or-2,#d9a441)]" : "text-line")} aria-hidden />)}</span>;

function Avis({ f, faire, occupe }: { f: Ouverte; faire: Faire; occupe: boolean }) {
  const t = useT(), { id } = useProject(), sina = useAgentUi(), { offer } = useAgentPanel();
  const [nouveau, setNouveau] = useState(false), [a, setA] = useState({ auteur: "", note: 0, texte: "" }), [ecrit, setEcrit] = useState<{ id: string; texte: string } | null>(null);
  const demander = (x: Ouverte["avis"][number]) => offer({ projectId: id, text: t(`Prépare ma réponse à cet avis Google.\nDe ${x.auteur}${x.note ? `, ${x.note} étoile${x.note > 1 ? "s" : ""} sur 5` : ""} :\n« ${x.avis} »`, `Prepare my reply to this Google review.\nFrom ${x.auteur}${x.note ? `, ${x.note} star${x.note > 1 ? "s" : ""} out of 5` : ""}:\n“${x.avis}”`) });
  const attente = f.avis.filter((x) => !x.reponduLe), finis = f.avis.filter((x) => x.reponduLe);
  const un = (x: Ouverte["avis"][number]) => <li key={x.id}><Card className="p-4 @xl:p-5" data-avis={x.reponse ? "avec-reponse" : "sans-reponse"}>
    <div className="flex items-start justify-between gap-2"><p className="flex min-h-9 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1"><b>{x.auteur}</b>{x.note ? <Etoiles n={x.note} /> : null}<span className="text-xs text-muted">{t("collé le", "pasted on")} {formatDate(x.colle, { day: "numeric", month: "long" })}</span></p>
      <button type="button" className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-paper-2 hover:text-ink" aria-label={t(`Retirer l'avis de ${x.auteur}`, `Remove ${x.auteur}'s review`)} onClick={() => void faire({ action: "retirer_avis", id: x.id })}><Trash2 className="size-4" /></button></div>
    <p className="mt-2 whitespace-pre-line text-sm">{`«\u00a0${x.avis}\u00a0»`}</p>
    {(x.note ?? 5) <= 3 && !x.reponduLe && <p className="mt-2 text-xs text-warn">{t("Vos futurs clients liront aussi cet avis : une réponse calme, le jour même, les rassure.", "Your future customers will read this review too: a calm reply, the same day, reassures them.")}</p>}
    {ecrit?.id === x.id ? <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); void faire({ action: "reponse", id: x.id, reponse: ecrit.texte }).then((ok) => ok && setEcrit(null)); }}><Textarea autoGrow rows={3} autoFocus value={ecrit.texte} onChange={(e) => setEcrit({ id: x.id, texte: e.target.value })} aria-label={t("Votre réponse", "Your reply")} /><div className="flex gap-2"><Button type="submit" size="sm" loading={occupe} disabled={!ecrit.texte.trim()}>{t("Garder cette réponse", "Keep this reply")}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setEcrit(null)}>{t("Annuler", "Cancel")}</Button></div></form>
      : x.reponse ? <div className="mt-3 rounded-2xl bg-paper-2 p-4"><p className="text-xs font-semibold text-muted">{t("Votre réponse", "Your reply")}</p><p className="mt-1 whitespace-pre-line text-sm">{x.reponse}</p><div className="mt-3 flex flex-wrap items-center gap-2"><Copier texte={x.reponse} nom={t("La réponse", "The reply")} /><button type="button" aria-pressed={!!x.reponduLe} onClick={() => void faire({ action: "repondu", id: x.id, fait: !x.reponduLe })} className={cx("inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm", x.reponduLe ? "bg-ok-soft text-ok" : "text-muted underline underline-offset-4")}>{x.reponduLe && <Check className="size-4" aria-hidden />}{x.reponduLe ? t("Publiée sur Google", "Posted on Google") : t("Je l'ai publiée", "I've posted it")}</button><button type="button" className="min-h-10 px-2 text-sm text-muted underline underline-offset-4" onClick={() => setEcrit({ id: x.id, texte: x.reponse })}>{t("La changer", "Change it")}</button></div></div>
      : <div className="mt-3 flex flex-wrap items-center gap-2">{sina && <Button icon={<MessageCircle className="size-4" />} onClick={() => demander(x)} data-reponse-sina>{t("Demander la réponse à SINA", "Ask SINA for the reply")}</Button>}<Button variant="secondary" onClick={() => setEcrit({ id: x.id, texte: "" })}>{t("L'écrire moi-même", "Write it myself")}</Button></div>}
  </Card></li>;
  return <section data-avis-google={f.avis.length}>
    <div className="flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><h3 className="font-display text-xl font-semibold">{t("Vos avis et vos réponses", "Your reviews and replies")}</h3><p className="mt-1 max-w-2xl text-sm text-muted">{t("Collez un avis reçu sur Google. SINA en prépare la réponse et vous dit son prix avant ; ou vous l'écrivez vous-même, c'est gratuit.", "Paste a review you received on Google. SINA prepares the reply and tells you its price first; or you write it yourself, for free.")}</p></div><Button variant="secondary" onClick={() => setNouveau(true)} data-coller-avis>{t("Coller un avis", "Paste a review")}</Button></div>
    {attente.length > 0 && <ul className="mt-3 grid grid-cols-1 gap-3">{attente.map(un)}</ul>}
    {!f.avis.length && <p className="mt-3 rounded-2xl bg-paper-2 p-4 text-sm">{t("Aucun avis collé pour l'instant. Vos réponses resteront ici, pour ne jamais écrire deux fois la même.", "No review pasted yet. Your replies will stay here, so you never write the same one twice.")}</p>}
    {finis.length > 0 && <details className="mt-3"><summary className="min-h-10 cursor-pointer text-sm font-medium">{t(`Les avis déjà répondus (${finis.length})`, `Reviews already answered (${finis.length})`)}</summary><ul className="mt-2 grid grid-cols-1 gap-3">{finis.map(un)}</ul></details>}
    <Modal open={nouveau} onClose={() => setNouveau(false)} title={t("Coller un avis", "Paste a review")}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void faire({ action: "avis", auteur: a.auteur, texte: a.texte, note: a.note || null }).then((ok) => { if (ok) { setNouveau(false); setA({ auteur: "", note: 0, texte: "" }); } }); }}>
        <Field label={t("Le nom affiché sur Google", "The name shown on Google")}><Input required maxLength={80} value={a.auteur} onChange={(e) => setA({ ...a, auteur: e.target.value })} /></Field>
        <div><p className="mb-1.5 text-sm font-medium">{t("Les étoiles", "The stars")}</p><div className="flex gap-1" role="radiogroup" aria-label={t("Les étoiles", "The stars")}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={a.note === n} aria-label={`${n} / 5`} onClick={() => setA({ ...a, note: a.note === n ? 0 : n })} className="grid size-11 place-items-center rounded-full hover:bg-paper-2"><Star className={cx("size-6", n <= a.note ? "fill-[var(--or-2,#d9a441)] text-[var(--or-2,#d9a441)]" : "text-muted")} aria-hidden /></button>)}</div></div>
        <Field label={t("Son avis, tel quel", "Their review, word for word")}><Textarea autoGrow rows={4} required maxLength={4000} value={a.texte} onChange={(e) => setA({ ...a, texte: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setNouveau(false)}>{t("Annuler", "Cancel")}</Button><Button type="submit" loading={occupe} disabled={!a.auteur.trim() || !a.texte.trim()}>{t("Garder cet avis", "Keep this review")}</Button></div>
      </form>
    </Modal>
  </section>;
}

function Guide({ f }: { f: Ouverte }) {
  const t = useT();
  return <section>
    <h3 className="font-display text-xl font-semibold">{t("Comment faire sur Google", "How to do it on Google")}</h3>
    <div className="mt-3 grid gap-2">{f.guide.map((g) => <details key={g.cle} className="rounded-2xl border border-line bg-card px-4 py-3"><summary className="cursor-pointer font-medium">{g.titre}</summary><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{g.chemin.map((c, i) => <li key={i}>{c}</li>)}</ol><a href={g.source} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm underline underline-offset-4">{t("La page d'aide de Google", "Google's help page")}<ExternalLink className="size-3.5" aria-hidden /></a></details>)}</div>
  </section>;
}
