"use client";
/**
 * « Ta campagne de Noël » (engagement 3) : trois semaines avant chaque grand moment de son métier, le plan entier l'attend sur son
 * tableau de bord, à côté de sa journée. En trois secondes : quel moment, pourquoi il compte pour lui, ses trois publications et
 * leurs jours. Il accepte (la suite se fait avec SINA, qui montre sa carte de prix), change un jour, dit son offre, ou refuse.
 * Le plan vient du serveur (`saison/campagnes.ts`) ; « prête » se lit dans ses vraies publications, jamais dans un bouton coché.
 * En dessous, la suite de son calendrier : les prochains moments de son métier, et ses dates à lui, que lui seul connaît.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, CalendarHeart, Check, ChevronDown, Megaphone, MessageCircle, Printer, Store, Tag, Undo2 } from "lucide-react";
import { api, Badge, Button, cx, Input } from "../ui";
import { useLang, useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { jourEnMots } from "./suivi-du-projet";
import type { CampagneDeSaison as Campagne, PublicationPrevue, SaisonDuProjet } from "@/lib/saison/campagnes";
import { insecables } from "@/lib/typographie";

const petit = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50";
type Envoi = (geste: Record<string, unknown>) => Promise<boolean>;

/** « ven. 29 janv. » : assez court pour tenir à trois sur une ligne. */
const jourCourt = (ymd: string, lang: "fr" | "en") => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));

/** Le jour du moment, sur un petit morceau de ciel : la même nuit que sa constellation. */
function Jour({ c }: { c: Campagne }) {
  const { lang } = useLang(), d = new Date(`${c.debut}T12:00:00Z`), mois = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { month: "short", timeZone: "UTC" }).format(d);
  return (
    <span className="relative grid h-[4.25rem] w-14 shrink-0 content-center justify-items-center overflow-hidden rounded-xl bg-[#0b1636] text-[#f4f6ff]" aria-hidden>
      <span className="absolute left-2 top-1.5 size-0.5 rounded-full bg-white/80" /><span className="absolute right-2.5 top-3 size-[3px] rounded-full bg-[#ffd9a0]" /><span className="absolute bottom-2 left-3 size-0.5 rounded-full bg-white/50" />
      <span className="font-display text-2xl font-semibold leading-none">{d.getUTCDate()}</span>
      <span className="mt-1 text-[11px] leading-none text-[#c9d4ff]">{mois}</span>
    </span>
  );
}

const FAITE = new Set<PublicationPrevue["etat"]>(["datee", "publiee"]);
function useEtats() {
  const t = useT();
  return {
    a_creer: "", en_creation: t("en création", "being created"), a_valider: t("attend ton accord", "waiting for your approval"), a_placer: t("validée", "approved"),
    a_corriger: t("à corriger", "needs fixing"), datee: t("prête", "ready"), publiee: t("publiée", "posted"),
  } satisfies Record<PublicationPrevue["etat"], string>;
}
function Rond({ q }: { q: PublicationPrevue }) {
  return <span className={cx("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold", FAITE.has(q.etat) ? "bg-ok-soft text-ok" : q.etat === "a_corriger" ? "bg-warn-soft text-warn" : q.etat === "a_creer" ? "border border-line text-ink-2" : "bg-signal-soft text-signal")} aria-hidden>{FAITE.has(q.etat) ? <Check className="size-3.5" strokeWidth={3} /> : q.n}</span>;
}

/** Le jour, et de quoi le changer : le calendrier de son téléphone ou de son ordinateur s'ouvre sur place. */
function ChangerLeJour({ q, envoyer, occupe }: { q: PublicationPrevue; envoyer: Envoi; occupe: boolean }) {
  const t = useT(), { lang } = useLang(), [valeur, setValeur] = useState(q.jour), champ = useRef<HTMLInputElement>(null);
  useEffect(() => setValeur(q.jour), [q.jour]);
  if (!q.bornes) return <span className="text-sm font-medium first-letter:uppercase">{jourEnMots(q.jour, lang)}</span>;
  const dedans = (v: string) => v >= q.bornes!.du && v <= q.bornes!.au;
  const poser = (v: string) => { if (v && v !== q.jour) void envoyer({ geste: "jour", publication: q.n, jour: v }).then((ok) => { if (!ok) setValeur(q.jour); }); };
  return (
    <span className={cx(petit, "relative cursor-pointer focus-within:border-ink", occupe && "opacity-50")}>
      <CalendarDays className="size-3.5" aria-hidden /><span className="first-letter:uppercase">{jourEnMots(valeur || q.jour, lang)}</span><span className="text-muted">· {t("changer", "change")}</span>
      <input ref={champ} type="date" value={valeur} min={q.bornes.du} max={q.bornes.au} disabled={occupe} aria-label={t(`Changer le jour de la publication ${q.n}`, `Change the day of post ${q.n}`)}
        onClick={() => { try { champ.current?.showPicker(); } catch { /* ce navigateur ouvre son calendrier lui-même */ } }} onChange={(e) => { setValeur(e.target.value); if (dedans(e.target.value)) poser(e.target.value); }} /* Écrit au clavier, un jour hors du plan part en quittant la case : le Studio répond entre quels jours choisir. */ onBlur={() => { if (valeur && !dedans(valeur)) poser(valeur); setValeur(q.jour); }} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </span>
  );
}

function Plan({ c, projectId, envoyer, occupe, idPlan }: { c: Campagne; projectId: string; envoyer: Envoi; occupe: boolean; idPlan: string }) {
  const t = useT(), { lang } = useLang(), etats = useEtats(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  const [offre, setOffre] = useState(c.offre.reponse ?? ""), [ecrire, setEcrire] = useState(false);
  useEffect(() => { setOffre(c.offre.reponse ?? ""); }, [c.offre.reponse]);
  const repondue = c.offre.reponse !== undefined, titre = "flex items-center gap-2 text-sm font-medium";
  const bloc = "border-t border-line pt-4";
  return (
    <div id={idPlan} className="mt-4 grid gap-4" data-plan>
      <ol className="grid gap-4">
        {c.publications.map((q) => (
          <li key={q.n} className="flex gap-3" data-publication={q.n} data-etat={q.etat}>
            <Rond q={q} />
            <div className="min-w-0 flex-1">
              <p className="text-sm"><span className="font-medium">{q.titre}</span>{etats[q.etat] && <span className={cx("ml-2 text-xs font-medium", FAITE.has(q.etat) ? "text-ok" : q.etat === "a_corriger" ? "text-warn" : "text-signal")}>{etats[q.etat]}</span>}</p>
              <p className="mt-0.5 text-sm text-ink-2 [overflow-wrap:anywhere]">{insecables(q.post?.titre ? `« ${q.post.titre} »` : q.quoi)}</p>
              {q.raison && <p className="mt-0.5 text-xs text-warn first-letter:uppercase">{q.raison}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ChangerLeJour q={q} envoyer={envoyer} occupe={occupe} />
                {q.post && <Link href={`/studio/${projectId}/publications?post=${q.post.id}`} className={petit}>{q.etat === "a_valider" ? t("Relire", "Review") : q.etat === "a_corriger" ? t("Corriger", "Fix it") : t("Voir", "View")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
              </div>
              {q.passee && !FAITE.has(q.etat) && <p className="mt-1.5 text-xs text-warn">{q.bornes ? t("Ce jour est passé : choisis-en un autre.", "This day has passed: choose another one.") : t("Ce jour est passé.", "This day has passed.")}</p>}
              {q.poseeDes && c.etat !== "proposee" && <p className="mt-1.5 text-xs text-muted">{t(`Ton calendrier la prendra à partir du ${jourEnMots(q.poseeDes, "fr")} : elle s'y posera toute seule.`, `Your calendar takes it from ${jourEnMots(q.poseeDes, "en")}: it will be placed on its own.`)}</p>}
            </div>
          </li>
        ))}
      </ol>

      <div className={bloc} data-plan-site>
        <p className={titre}><Store className="size-4 text-muted" aria-hidden />{t("Sur ton site", "On your site")}</p>
        <p className="mt-1 text-sm text-ink-2">{insecables(c.site.quoi)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {c.site.etat === "a_faire" && agentUi && <button type="button" className={petit} onClick={() => offer({ projectId, text: c.site.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
          <button type="button" className={petit} disabled={occupe} aria-pressed={c.site.etat === "fait"} onClick={() => void envoyer({ geste: "site", etat: c.site.etat === "fait" ? null : "fait" })}><Check className={cx("size-3.5", c.site.etat === "fait" && "text-ok")} aria-hidden />{c.site.etat === "fait" ? t("C'est fait", "Done") : t("Je l'ai fait", "I've done it")}</button>
        </div>
      </div>

      <div className={bloc} data-plan-offre>
        <p className={titre}><Tag className="size-4 text-muted" aria-hidden />{c.offre.question}</p>
        {repondue && !ecrire ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="min-w-0 flex-1 basis-40 text-sm text-ink-2 [overflow-wrap:anywhere]">{c.offre.reponse ? <>«&nbsp;{c.offre.reponse}&nbsp;»</> : t("Sans offre : c'est noté.", "No offer: noted.")}</p>
            <button type="button" className={petit} onClick={() => setEcrire(true)}>{t("Changer", "Change")}</button>
          </div>
        ) : (
          <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (offre.trim()) void envoyer({ geste: "offre", offre: offre.trim() }).then((ok) => ok && setEcrire(false)); }}>
            <p className="-mt-1 text-sm text-ink-2">{c.offre.exemple}.</p>
            <Input value={offre} maxLength={300} onChange={(e) => setOffre(e.target.value)} placeholder={t("Ton offre, avec tes mots", "Your offer, in your own words")} aria-label={c.offre.question} className="h-10 text-sm" />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={petit} disabled={occupe || !offre.trim()}><Check className="size-3.5" aria-hidden />{t("Garder cette offre", "Keep this offer")}</button>
              <button type="button" className={petit} disabled={occupe} onClick={() => void envoyer({ geste: "offre", offre: null }).then((ok) => ok && setEcrire(false))}>{t("Sans offre", "No offer")}</button>
            </div>
          </form>
        )}
      </div>

      <div className={bloc} data-plan-affiche>
        <p className={titre}><Printer className="size-4 text-muted" aria-hidden />{t("Ton affiche", "Your poster")}</p>
        <p className="mt-1 text-sm text-ink-2">{t("Pour ta vitrine, ton stand ou les commerces d'à côté : le moment, la date et ton offre y sont déjà, à ta marque. Elle est gratuite, il te reste à l'imprimer.", "For your window, your stand or the shops nearby: the occasion, the date and your offer are already on it, in your brand. It's free, you just have to print it.")}</p>
        <Link href={c.affiche} className={cx(petit, "mt-2")}>{t("Voir mon affiche", "See my poster")}<ArrowRight className="size-3.5" aria-hidden /></Link>
      </div>

      <div className={bloc} data-plan-publicite>
        <p className={titre}><Megaphone className="size-4 text-muted" aria-hidden />{t("La publicité", "Advertising")}</p>
        <p className="mt-1 text-sm text-ink-2">{c.publicite.dit}</p>
        {c.publicite.comprise && agentUi && <button type="button" className={cx(petit, "mt-2")} onClick={() => offer({ projectId, text: c.publicite.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
      </div>
    </div>
  );
}

function Carte({ c, projectId, onSaison, onRefusee }: { c: Campagne; projectId: string; onSaison: (s: SaisonDuProjet | null) => void; onRefusee: (c: Campagne) => void }) {
  const t = useT(), { lang } = useLang(), etats = useEtats(), agentUi = useAgentUi(), { offer } = useAgentPanel(), router = useRouter(), idPlan = useId();
  const [ouvert, setOuvert] = useState(false), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const envoyer: Envoi = async (geste) => {
    setOccupe(true); setErreur("");
    try { const r = await api<{ saison: SaisonDuProjet | null }>(`/api/projects/${projectId}/campagne-de-saison`, { body: { cle: c.cle, ...geste } }); onSaison(r.saison); router.refresh(); return true; }
    catch (e) { setErreur((e as Error).message); return false; }
    finally { setOccupe(false); }
  };
  const faites = c.publications.filter((q) => FAITE.has(q.etat)).length, suivante = c.publications.find((q) => q.etat === "datee");
  const quand = c.etat === "passee" ? c.quand : c.dans > 1 ? t(`${c.quand}, dans ${c.dans} jours`, `${c.quand}, in ${c.dans} days`) : c.dans === 1 ? t(`${c.quand}, c'est demain`, `${c.quand}, that's tomorrow`) : c.dans === 0 ? t(`${c.quand}, c'est aujourd'hui`, `${c.quand}, that's today`) : c.quand;
  const passee = c.etat === "passee";
  // Accepter ne dépense rien : le plan est gardé, et la phrase attend dans la conversation. SINA montre son prix avant de créer.
  const preparer = async () => { if (await envoyer({ geste: "preparer" })) { if (agentUi) offer({ projectId, text: c.demande }); else router.push(`/studio/${projectId}/publications`); } };
  return (
    <article className="rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-campagne={c.cle} data-etat={c.etat}>
      <div className="flex gap-3.5 @md:gap-4">
        <Jour c={c} />
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="font-display text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{insecables(c.titre)}</h2>
            <p className="mt-0.5 text-sm text-muted first-letter:uppercase">{quand}</p>
          </div>
          <Badge tone={c.etat === "prete" ? "ok" : c.etat === "en_preparation" ? "signal" : "neutral"}>{c.etat === "prete" ? t("Prête", "Ready") : c.etat === "en_preparation" ? t(`En préparation, ${faites} sur 3`, `In progress, ${faites} of 3`) : passee ? t("Terminée", "Over") : t("À préparer", "To prepare")}</Badge>
        </div>
      </div>
      <p className="mt-3 text-sm">{passee ? t(`L'accueil de ton site met encore ${c.leMoment} en avant : on le remet comme avant ?`, `Your home page still highlights ${c.nom}: shall we put it back as before?`)
        : c.etat === "prete" ? <>{t("Tes trois publications sont prêtes et datées.", "Your three posts are ready and dated.")}{suivante && ` ${t(`La prochaine : ${jourEnMots(suivante.jour, "fr")}.`, `Next one: ${jourEnMots(suivante.jour, "en")}.`)}`}{c.site.etat === "a_faire" && ` ${t("Il reste ton site à mettre à jour.", "Your site still needs updating.")}`}</>
        : insecables(c.pourquoi)}</p>
      {c.etat === "proposee" && !ouvert && <p className="mt-3 text-xs text-muted">{t("Le plan que je te propose :", "The plan I suggest:")}</p>}

      {!passee && (ouvert ? <Plan c={c} projectId={projectId} envoyer={envoyer} occupe={occupe} idPlan={idPlan} /> : (
        <ol className={cx("grid gap-2.5 @2xl:grid-cols-3 @2xl:gap-3", c.etat === "proposee" ? "mt-2" : "mt-3.5")} aria-label={t("Les trois publications prévues", "The three planned posts")}>
          {c.publications.map((q) => (
            <li key={q.n} className="flex items-center gap-2.5" data-publication={q.n} data-etat={q.etat}>
              <Rond q={q} />
              <span className="min-w-0 text-sm leading-snug"><span className="block font-medium">{q.titre}</span><span className={cx("block text-xs", q.passee && !FAITE.has(q.etat) ? "text-warn" : "text-muted")}><span className="inline-block first-letter:uppercase">{jourCourt(q.jour, lang)}</span>{etats[q.etat] ? ` · ${etats[q.etat]}` : q.passee ? ` · ${t("jour passé", "day passed")}` : ""}</span></span>
            </li>
          ))}
        </ol>
      ))}

      {erreur && <p role="alert" className="mt-3 text-sm text-bad">{erreur}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {passee ? <>
          {agentUi && <Button size="sm" icon={<MessageCircle className="size-3.5" aria-hidden />} onClick={() => offer({ projectId, text: c.demande })}>{t("Avec SINA", "With SINA")}</Button>}
          <button type="button" className={petit} disabled={occupe} onClick={() => void envoyer({ geste: "site", etat: "remis" })}><Undo2 className="size-3.5" aria-hidden />{t("C'est remis comme avant", "It's back as before")}</button>
        </> : <>
          {c.etat === "proposee" && <Button size="sm" loading={occupe} icon={<MessageCircle className="size-3.5" aria-hidden />} onClick={() => void preparer()} data-preparer>{t("Prépare-la avec moi", "Prepare it with me")}</Button>}
          {c.etat === "en_preparation" && agentUi && <Button size="sm" icon={<MessageCircle className="size-3.5" aria-hidden />} onClick={() => offer({ projectId, text: c.demande })}>{t("Continuer avec SINA", "Continue with SINA")}</Button>}
          {c.etat === "prete" && <Link href={`/studio/${projectId}/calendrier`} className={petit}>{t("Ouvrir le calendrier", "Open the calendar")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
          <button type="button" className={petit} aria-expanded={ouvert} aria-controls={idPlan} onClick={() => setOuvert(!ouvert)} data-voir-le-plan>{ouvert ? t("Replier le plan", "Hide the plan") : t("Voir tout le plan", "See the whole plan")}<ChevronDown className={cx("size-3.5 transition-transform", ouvert && "rotate-180")} aria-hidden /></button>
          {c.etat !== "prete" && <button type="button" className="inline-flex min-h-9 items-center px-2 text-xs text-muted underline-offset-2 hover:text-ink hover:underline disabled:opacity-50" disabled={occupe} onClick={() => void envoyer({ geste: "refuser" }).then((ok) => ok && onRefusee(c))} data-refuser>{t("Pas cette fois", "Not this time")}</button>}
        </>}
      </div>
    </article>
  );
}

/** La suite de son calendrier : les prochains grands moments de son métier, et ses dates à lui, qu'il ajoute et retire ici. */
function MomentsAVenir({ saison, projectId, onSaison }: { saison: SaisonDuProjet; projectId: string; onSaison: (s: SaisonDuProjet | null) => void }) {
  const t = useT(), { lang } = useLang(), router = useRouter(), [nom, setNom] = useState(""), [jour, setJour] = useState(""), [chaqueAnnee, setChaqueAnnee] = useState(true), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const envoyer = async (geste: Record<string, unknown>) => {
    setOccupe(true); setErreur("");
    try { onSaison((await api<{ saison: SaisonDuProjet | null }>(`/api/projects/${projectId}/campagne-de-saison`, { body: geste })).saison); router.refresh(); return true; }
    catch (e) { setErreur((e as Error).message); return false; }
    finally { setOccupe(false); }
  };
  const premier = saison.calendrier[0];
  return (
    <details className="group rounded-2xl border border-line bg-card px-4 text-sm sm:px-5" data-moments-a-venir>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <CalendarHeart className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="min-w-0 flex-1">{premier ? <>{t("Ton prochain grand moment : ", "Your next big moment: ")}<b className="font-medium">{premier.leMoment}, {premier.quand}</b></> : t("Un marché, une foire, un anniversaire ? Ajoute ta date : trois semaines avant, je te présente le plan de sa campagne.", "A market, a fair, an anniversary? Add your date: three weeks before, I'll show you the plan for its campaign.")}</span>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-4 border-t border-line py-4">
        {saison.calendrier.length > 0 && (
          <ul className="grid gap-x-6 gap-y-2.5 @xl:grid-cols-2">
            {saison.calendrier.map((x) => (
              <li key={x.cle} className="flex items-start justify-between gap-3" data-moment-a-venir={x.aLui ? "a-lui" : "metier"}>
                <span className="min-w-0"><span className="block font-medium [overflow-wrap:anywhere]">{x.nom}</span><span className="block text-xs text-muted"><span className="inline-block first-letter:uppercase">{x.quand}</span> · {t(`je te la présente le ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${x.presentee}T12:00:00Z`))}`, `I'll present it on ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${x.presentee}T12:00:00Z`))}`)}</span></span>
                {x.aLui && <button type="button" className={petit} disabled={occupe} onClick={() => void envoyer({ geste: "retirer", date: x.aLui })} aria-label={t(`Retirer ${x.nom}`, `Remove ${x.nom}`)}>{t("Retirer", "Remove")}</button>}
              </li>
            ))}
          </ul>
        )}
        {!!saison.deCote?.length && (
          <ul className="grid gap-x-6 gap-y-2.5 @xl:grid-cols-2" data-moments-de-cote>
            {saison.deCote.map((x) => (
              <li key={x.cle} className="flex items-start justify-between gap-3" data-moment-de-cote={x.etat}>
                <span className="min-w-0"><span className="block font-medium [overflow-wrap:anywhere]">{x.nom}</span><span className="block text-xs text-muted"><span className="inline-block first-letter:uppercase">{x.quand}</span> · {x.etat === "refusee" ? t("pas de campagne cette fois", "no campaign this time") : t("trop proche pour préparer sa campagne", "too close to prepare its campaign")}</span></span>
                <span className="flex shrink-0 flex-wrap justify-end gap-2">
                  {x.etat === "refusee" && <button type="button" className={petit} disabled={occupe} onClick={() => void envoyer({ cle: x.cle, geste: "reprendre" })} aria-label={t(`Reprendre la campagne : ${x.nom}`, `Resume the campaign: ${x.nom}`)} data-reprendre-campagne>{t("Reprendre", "Resume")}</button>}
                  {x.aLui && <button type="button" className={petit} disabled={occupe} onClick={() => void envoyer({ geste: "retirer", date: x.aLui })} aria-label={t(`Retirer ${x.nom}`, `Remove ${x.nom}`)}>{t("Retirer", "Remove")}</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
        <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); if (nom.trim() && jour) void envoyer({ geste: "ajouter", nom: nom.trim(), jour, chaqueAnnee }).then((ok) => { if (ok) { setNom(""); setJour(""); } }); }}>
          <p className="font-medium">{t("Ajouter une date à toi", "Add a date of your own")}</p>
          <div className="grid gap-2 @md:grid-cols-[minmax(0,1fr)_11rem]">
            <Input value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} placeholder={t("Le marché de printemps, la braderie…", "The spring market, the street sale…")} aria-label={t("Le nom de cette date", "This date's name")} className="h-10 text-sm" />
            <Input type="date" lang={lang} value={jour} onChange={(e) => setJour(e.target.value)} aria-label={t("Le jour", "The day")} className="h-10 text-sm" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-ink-2"><input type="checkbox" checked={chaqueAnnee} onChange={(e) => setChaqueAnnee(e.target.checked)} className="size-4 accent-[var(--ink)]" />{t("Elle revient chaque année, le même jour", "It comes back every year, on the same day")}</label>
            <button type="submit" className={petit} disabled={occupe || !nom.trim() || !jour}>{t("Ajouter", "Add")}</button>
          </div>
          {erreur && <p role="alert" className="text-xs text-bad">{erreur}</p>}
        </form>
      </div>
    </details>
  );
}

export function CampagneDeSaison({ saison: lue, projectId }: { saison: SaisonDuProjet; projectId: string }) {
  const t = useT(), router = useRouter(), [saison, setSaison] = useState<SaisonDuProjet | null>(lue), [refusee, setRefusee] = useState<Campagne | null>(null), [erreur, setErreur] = useState("");
  useEffect(() => setSaison(lue), [lue]);
  const annuler = async () => {
    if (!refusee) return;
    setErreur("");
    try { const r = await api<{ saison: SaisonDuProjet | null }>(`/api/projects/${projectId}/campagne-de-saison`, { body: { cle: refusee.cle, geste: "reprendre" } }); setSaison(r.saison); setRefusee(null); router.refresh(); } catch (e) { setErreur((e as Error).message); }
  };
  const campagnes = saison?.campagnes ?? [], ecartee = refusee && !campagnes.some((c) => c.cle === refusee.cle) ? refusee : null, calendrier = saison && saison.metier !== "reserve" ? saison : null;
  if (!campagnes.length && !ecartee && !calendrier) return null;
  return (
    <div id="campagne-de-saison" className="@container scroll-mt-24 space-y-3" data-saison>
      {ecartee && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-ink-2" role="status" data-campagne-refusee>
          <span className="min-w-0 flex-1 basis-56">{t(`C'est noté : pas de campagne pour ${ecartee.leMoment} cette année.`, `Noted: no ${ecartee.nom} campaign this year.`)}</span>
          <button type="button" className={petit} onClick={() => void annuler()}><Undo2 className="size-3.5" aria-hidden />{t("Annuler", "Undo")}</button>
          {erreur && <span role="alert" className="basis-full text-xs text-bad">{erreur}</span>}
        </p>
      )}
      {campagnes.map((c) => <Carte key={c.cle} c={c} projectId={projectId} onSaison={setSaison} onRefusee={setRefusee} />)}
      {calendrier && <MomentsAVenir saison={calendrier} projectId={projectId} onSaison={setSaison} />}
    </div>
  );
}
