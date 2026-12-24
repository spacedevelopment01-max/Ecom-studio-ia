"use client";
/**
 * « Gagner autrement » (23 décembre 2026, engagement 13) : un contrat d'entretien, une carte cadeau, pour une entreprise de services. Son prix et ses
 * conditions, ses mots ; la prestation rejoint sa liste et sa page se pose dans son site d'aujourd'hui. Ce que le Studio ne fait pas est écrit là
 * où il décide, pas après. Aucune IA, rien en ligne sans lui.
 */
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Gift, Image as ImageIcon, Wrench } from "lucide-react";
import type { VueEnPlus } from "@/lib/contenus/prestations-en-plus";
import { insecables } from "@/lib/typographie";
import { api, Button, Card, Field, Input, Modal, Textarea, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { MediaPicker, SectionTitle } from "./common";

type Genre = VueEnPlus["genres"][number]["genre"];
type Fait = { nom: string; prix: string; page: { nom: string; adresse: string } | null; nouvelle: boolean };

export function PrestationsEnPlus({ projectId, enAttente, fait }: { projectId: string; /** Il a des changements non enregistrés sur cet écran : la liste ne se touche pas dans son dos. */ enAttente: boolean; fait: () => void }) {
  const t = useT(), url = `/api/projects/${projectId}/prestations-en-plus`, { data, reload, error } = useApi<VueEnPlus>(url);
  const [ouvert, setOuvert] = useState<Genre | null>(null), [dernier, setDernier] = useState<Fait | null>(null);
  const toast = useToast(), [retrait, setRetrait] = useState<Genre | null>(null);
  const retirer = async (genre: Genre) => {
    setRetrait(genre);
    try { await api(url, { method: "DELETE", body: { genre } }); await reload(); toast("ok", t("Page retirée de votre site. Vos visiteurs ne la verront plus à votre prochaine mise en ligne.", "Page removed from your site. Your visitors won't see it after you next go online.")); }
    catch (e) { toast("bad", (e as Error).message); }
    finally { setRetrait(null); }
  };
  if (error && !data) return <p role="alert" className="text-sm text-bad">{error}</p>;
  if (!data?.possible) return null;
  const MOTS: Record<Genre, { icone: typeof Gift; nom: string; dit: string }> = {
    entretien: { icone: Wrench, nom: t("Un contrat d'entretien", "A maintenance plan"), dit: t("Votre client paie à l'année, vous passez aux dates convenues : un revenu qui revient.", "Your customer pays by the year, you come on the agreed dates: income that comes back.") },
    cadeau: { icone: Gift, nom: t("Une carte cadeau", "A gift card"), dit: t("Quelqu'un qui vous connaît l'offre à quelqu'un qui ne vous connaît pas encore.", "Someone who knows you gives it to someone who doesn't know you yet.") },
  };
  return (
    <Card className="min-w-0 p-5 sm:p-7" data-en-plus>
      <SectionTitle title={t("Gagner autrement", "Another way to earn")}>{data.genres.length > 1 ? t("Deux prestations à votre prix, chacune avec sa page sur votre site, où l'on vous la demande. Vous encaissez comme d'habitude.", "Two services at your price, each with its own page on your site, where people ask you for it. You get paid as usual.") : t("Une prestation à votre prix, avec sa page sur votre site, où l'on vous la demande. Vous encaissez comme d'habitude.", "One service at your price, with its own page on your site, where people ask you for it. You get paid as usual.")}</SectionTitle>
      {dernier && <p role="status" className="mb-3 flex items-start gap-2 rounded-2xl bg-ok-soft px-4 py-3 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden /><span>{dernier.page
        ? <>{t(`« ${dernier.nom} » est dans vos prestations, et sa page dans votre site. Vos visiteurs la verront à votre prochaine mise en ligne.`, `“${dernier.nom}” is in your services, and its page on your site. Your visitors will see it next time you go online.`)} <Link href={`/studio/${projectId}/boutique`} className="font-medium underline underline-offset-4">{t("Voir mon site", "See my site")}</Link></>
        : t(`« ${dernier.nom} » est dans vos prestations. Sa page se posera quand votre site sera monté : rouvrez-la d'ici.`, `“${dernier.nom}” is in your services. Its page will be added once your site is built: open it again from here.`)}</span></p>}
      <ul className={data.genres.length > 1 ? "grid gap-3 @2xl:grid-cols-2" : "grid gap-3"}>{data.genres.map(({ genre, deja, page }) => {
        const m = MOTS[genre], Icone = m.icone;
        return <li key={genre} className="flex flex-col rounded-2xl border border-line bg-paper p-4" data-genre={genre} data-deja={deja ? "1" : "0"}>
          <Icone className="size-5 text-ink-2" aria-hidden />
          <h3 className="mt-2.5 font-semibold">{deja?.nom || m.nom}</h3>
          {deja?.prix && <p className="mt-0.5 text-sm">{insecables(deja.prix)}</p>}
          <p className="mt-1 text-sm text-muted">{deja ? (page ? t("Dans vos prestations, avec sa page sur votre site.", "In your services, with its page on your site.") : t("Dans vos prestations. Elle n'a pas encore sa page.", "In your services. It doesn't have its page yet.")) : m.dit}</p>
          {!deja && page && <div className="mt-3 grid gap-2 rounded-xl bg-warn-soft p-3 text-sm" data-page-restee><p>{t("Elle n'est plus dans vos prestations, mais sa page est encore sur votre site.", "It's no longer in your services, but its page is still on your site.")}</p><Button className="justify-self-start" size="sm" variant="secondary" loading={retrait === genre} disabled={enAttente} onClick={() => void retirer(genre)}>{t("Retirer sa page", "Remove its page")}</Button></div>}
          <Button className="mt-4 self-start" size="sm" variant={deja ? "secondary" : "primary"} disabled={enAttente} onClick={() => { setDernier(null); setOuvert(genre); }}>{deja ? (page ? t("Modifier", "Edit") : t("Écrire sa page", "Write its page")) : genre === "cadeau" ? t("La préparer", "Prepare it") : t("Le préparer", "Prepare it")}</Button>
        </li>;
      })}</ul>
      {enAttente && <p className="mt-3 text-sm text-warn">{t("Enregistrez d'abord vos changements, en bas de la page.", "Save your changes first, at the bottom of the page.")}</p>}
      {ouvert && <Formulaire genre={ouvert} deja={!!data.genres.find((x) => x.genre === ouvert)?.deja} r={data.genres.find((x) => x.genre === ouvert)?.reponses ?? {}} url={url} fermer={() => setOuvert(null)} fini={(f) => { setOuvert(null); setDernier(f); void reload(); fait(); }} />}
    </Card>
  );
}

/** `r` : ce qu'il a déjà répondu, remis en place ; changer un prix ne lui fait pas tout réécrire. */
function Formulaire({ genre, deja, r, url, fermer, fini }: { genre: Genre; deja: boolean; r: VueEnPlus["genres"][number]["reponses"]; url: string; fermer: () => void; fini: (f: Fait) => void }) {
  const t = useT(), toast = useToast(), e = genre === "entretien", [photo, setPhoto] = useState<string | null>(r.photo ?? null), [choix, setChoix] = useState(false);
  const [v, setV] = useState({ nom: r.nom ?? (e ? t("Contrat d'entretien", "Maintenance plan") : t("Carte cadeau", "Gift card")), prix: r.prix ?? "", montants: (r.montants ?? []).join("\n"), phrase: r.phrase ?? "", compris: (r.compris ?? []).join("\n"), duree: r.duree ?? "", fin: r.fin ?? "", validite: r.validite ?? "", reglement: r.reglement ?? "", remise: r.remise ?? "" }), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const lignes = (x: string) => x.split("\n").map((y) => y.replace(/^[-•·\s]+/, "").trim()).filter(Boolean), pose = (k: keyof typeof v) => (x: { target: { value: string } }) => setV((y) => ({ ...y, [k]: x.target.value }));
  // Ce qui manque encore, nommé à côté du bouton éteint : au téléphone, la case vide est plus haut, hors de l'écran.
  const manque = [!v.nom.trim() && t("son nom", "its name"), ...(e
    ? [!v.prix.trim() && t("votre prix", "your price"), !lignes(v.compris).length && t("ce qui est compris", "what's included"), !v.duree.trim() && t("sa durée", "how long it lasts"), !v.fin.trim() && t("comment on y met fin", "how it ends")]
    : [!lignes(v.montants).length && t("les montants", "the amounts"), !v.validite.trim() && t("combien de temps elle est valable", "how long it's valid"), !v.reglement.trim() && t("comment on vous la règle", "how people pay you"), !v.remise.trim() && t("comment on la reçoit", "how people get it")])].filter(Boolean);
  const envoyer = async (x: FormEvent) => {
    x.preventDefault(); setOccupe(true); setErreur("");
    try {
      const rep = await api<{ fait: Fait }>(url, { body: e ? { genre, nom: v.nom, prix: v.prix, photo, phrase: v.phrase, compris: lignes(v.compris).slice(0, 8), duree: v.duree, fin: v.fin } : { genre, nom: v.nom, montants: lignes(v.montants).slice(0, 8), photo, phrase: v.phrase, validite: v.validite, reglement: v.reglement, remise: v.remise } });
      toast("ok", deja ? t("C'est à jour.", "Up to date.") : t("C'est ajouté à vos prestations.", "Added to your services.")); fini(rep.fait);
    } catch (y) { setErreur((y as Error).message); } finally { setOccupe(false); }
  };
  return <Modal open onClose={fermer} title={e ? t("Votre contrat d'entretien", "Your maintenance plan") : t("Votre carte cadeau", "Your gift card")}>
    <form className="grid gap-4" onSubmit={envoyer} data-formulaire-en-plus={genre}>
      <p className="text-sm text-muted">{t("Vos mots, tels quels : ils s'écrivent dans vos prestations et sur sa page.", "Your words, as they are: they go into your services and onto its page.")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Son nom", "Its name")}><Input value={v.nom} maxLength={60} required onChange={pose("nom")} /></Field>
        {e && <Field label={t("Votre prix", "Your price")}><Input value={v.prix} maxLength={40} required onChange={pose("prix")} placeholder={t("… € par an", "€… a year")} /></Field>}
      </div>
      {!e && <Field label={t("Les montants, ou les prestations à offrir", "The amounts, or the services to give")} hint={t("Une par ligne.", "One per line.")}><Textarea rows={3} autoGrow value={v.montants} required onChange={pose("montants")} placeholder={t("… €\n… €\nUne prestation à vous, avec son prix", "€…\n€…\nOne of your services, with its price")} /></Field>}
      <Field label={e ? t("Ce qu'il change pour votre client, en une phrase (facultatif)", "What it changes for your customer, in one sentence (optional)") : t("Une phrase pour donner envie de l'offrir (facultatif)", "A sentence that makes people want to give it (optional)")}><Input value={v.phrase} maxLength={200} onChange={pose("phrase")} /></Field>
      {e ? <>
        <Field label={t("Ce qui est compris", "What's included")} hint={t("Une chose par ligne.", "One thing per line.")}><Textarea rows={3} autoGrow value={v.compris} required onChange={pose("compris")} /></Field>
        <Field label={t("Combien de temps il dure", "How long it lasts")}><Input value={v.duree} maxLength={160} required onChange={pose("duree")} placeholder={t("Un an, à partir de la signature", "One year from signing")} /></Field>
        <Field label={t("Comment on y met fin", "How it ends")} hint={t("S'il se renouvelle tout seul, la loi vous demande de prévenir un particulier par écrit avant l'échéance.", "If it renews by itself, French law asks you to tell private customers in writing before it does.")}><Input value={v.fin} maxLength={300} required onChange={pose("fin")} placeholder={t("Il s'arrête au bout de l'année, sans rien à faire", "It stops after the year, nothing to do")} /></Field>
      </> : <>
        <Field label={t("Combien de temps elle est valable", "How long it's valid")}><Input value={v.validite} maxLength={120} required onChange={pose("validite")} placeholder={t("Un an, à partir de l'achat", "One year from purchase")} /></Field>
        <Field label={t("Comment on vous la règle", "How people pay you for it")}><Input value={v.reglement} maxLength={200} required onChange={pose("reglement")} placeholder={t("Sur place, ou par téléphone", "On site, or by phone")} /></Field>
        <Field label={t("Comment on la reçoit", "How people get it")}><Input value={v.remise} maxLength={200} required onChange={pose("remise")} placeholder={t("À venir chercher, ou envoyée par la poste", "To collect, or sent by post")} /></Field>
      </>}
      <div className="flex flex-wrap items-center gap-3" data-photo-en-plus={photo ? "1" : "0"}>
        {photo ? <img src={`/api/files/${photo}`} alt={t("La photo de la page", "The page's photo")} className="h-20 w-28 rounded-xl object-cover" /> : <span className="grid h-20 w-28 place-items-center rounded-xl bg-paper-2 text-muted"><ImageIcon className="size-6" aria-hidden /></span>}
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-sm font-medium">{t("Une photo à vous (facultatif)", "One of your photos (optional)")}</p>
          <p className="text-sm text-muted">{t("En grand sous le titre de la page. Vos vraies photos seulement, jamais une image inventée.", "Large, under the page title. Your real photos only, never a made-up picture.")}</p>
          <div className="mt-1.5 flex flex-wrap gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => setChoix(true)}>{photo ? t("Changer la photo", "Change the photo") : t("Choisir une photo", "Choose a photo")}</Button>{photo && <Button type="button" size="sm" variant="ghost" onClick={() => setPhoto(null)}>{t("Sans photo", "No photo")}</Button>}</div>
        </div>
      </div>
      <p className="rounded-2xl bg-paper-2 px-4 py-3 text-sm text-ink-2" data-ce-que-le-studio-ne-fait-pas>{e ? t("Le Studio pose la page et reçoit les demandes. Il ne prélève rien et ne renouvelle rien : le devis à signer et la facture de chaque année se préparent dans Gestion.", "The Studio sets up the page and receives the requests. It doesn't charge or renew anything: prepare the quote to sign and each year's invoice in Management.") : t("Le Studio pose la page et reçoit les demandes. Il n'encaisse pas la carte et n'en suit pas le solde : vous la remettez et vous la notez vous-même.", "The Studio sets up the page and receives the requests. It doesn't take payment for the card or track its balance: you hand it over and keep track of it yourself.")}</p>
      {erreur && <p role="alert" className="text-sm text-bad">{erreur}</p>}
      {manque.length > 0 && <p className="text-sm text-muted">{t(`Il reste à remplir : ${manque.join(", ")}.`, `Still to fill in: ${manque.join(", ")}.`)}</p>}
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={occupe} disabled={occupe || manque.length > 0} icon={<ArrowRight className="size-4" />}>{deja ? t("Mettre à jour", "Update") : t("L'ajouter à mes prestations", "Add it to my services")}</Button><Button type="button" variant="ghost" onClick={fermer}>{t("Annuler", "Cancel")}</Button></div>
    </form>
    <MediaPicker open={choix} onClose={() => setChoix(false)} kinds={["image"]} title={t("Choisir la photo de la page", "Choose the page's photo")} onPick={([a]) => { if (a) setPhoto(a.id); setChoix(false); }} />
  </Modal>;
}
