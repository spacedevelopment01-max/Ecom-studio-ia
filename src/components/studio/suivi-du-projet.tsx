"use client";
/**
 * « Ta journée est prête » et « le point du mois » (engagements 6 et 1) : tout est composé par le code côté serveur, avec
 * les vrais chiffres et leur source ; un chiffre illisible est écrit « non disponible » avec sa raison. Un mois faible
 * s'affiche dans l'ordre décidé par le code : le chiffre honnête et la raison d'abord, le travail fait à la fin.
 * La journée se finit d'ici, d'un geste : envoyer vers le réseau (les images y sont, le texte est copié), dire « c'est publié ».
 * À côté, l'objectif du mois (engagement 15) ; dans le point, s'il est atteint et pourquoi, et ce que ses clients demandent
 * (engagement 16), avec les messages d'origine.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, Download, ExternalLink, Lightbulb, MessageCircle, Share2 } from "lucide-react";
import { api, cx } from "../ui";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { copier as copierLeTexte } from "./publications-commun";
import { enregistrerTout, useEnvoi } from "./envoi-reseau";
import { ouPublier } from "@/lib/social-v2/ouvrir-reseau";
import { useLang, useT } from "../i18n";
import type { JourneePrete, SuiviVue } from "@/lib/syna-agent/rendez-vous";
import type { ChoseAFaire } from "@/lib/syna-agent/choses-a-faire";
import type { SujetVu } from "@/lib/suivi/ce-qui-revient";
import type { Reussite } from "@/lib/suivi/ce-qui-a-marche";
import type { IdeeDuJour } from "@/lib/suivi/idee-du-jour";
import { Lune, ObjectifDuMois } from "./objectif-du-mois";
import { premierDuMois } from "@/lib/i18n";
import { SiteDansLePoint } from "./relecture-du-site";
import { insecables } from "@/lib/typographie";

/** « mardi 22 décembre » et « novembre 2026 » : jamais une date de machine. */
export const jourEnMots = (ymd: string, lang: "fr" | "en") => premierDuMois(new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`)));
export const moisEnMots = (month: string, lang: "fr" | "en") => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));

const geste = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:px-4";

/**
 * Une publication du jour, à finir d'ici. Sur un téléphone, un seul geste : le réseau s'ouvre avec ses images, le texte est déjà copié.
 * Sur un ordinateur : prendre les images, copier le texte, ouvrir le réseau. Puis « C'est publié ».
 */
export function PublicationAEnvoyer({ x, projectId, deja = false }: { x: JourneePrete["aPublier"][number]; projectId: string; /** Déjà notée « publiée ». */ deja?: boolean }) {
  const t = useT(), router = useRouter();
  const [etat, setEtat] = useState<"" | "envoi" | "publie">(deja ? "publie" : ""), [copie, setCopie] = useState(false), [parti, setParti] = useState(false), [erreur, setErreur] = useState("");
  const post = x.kind === "publication", image = x.files[0], video = image?.kind === "video";
  const envoi = useEnvoi(post ? x.files.map((f) => ({ cle: f.href, url: f.href, nom: f.fileName })) : []);
  const ou = ouPublier(x.network, { video, story: x.format === "story", sansMedia: !x.files.length });
  const copier = async () => {
    setErreur("");
    if (await copierLeTexte(x.copyText)) setCopie(true); else setErreur(t("Ton navigateur n'a pas permis la copie : ouvre le calendrier pour prendre le texte.", "Your browser blocked copying: open the calendar to get the text."));
  };
  const envoyer = async () => {
    // Le texte d'abord, sans attendre : un téléphone n'ouvre le partage que tout de suite après le doigt.
    if (x.copyText) void copier();
    const suite = await envoi.envoyer();
    if (suite === "envoye") setParti(true); else if (suite === "rate") setErreur(t("Le partage n'a pas marché : prends les images, puis ouvre le réseau.", "Sharing didn't work: get the images, then open the network."));
  };
  const publie = async () => {
    setEtat("envoi"); setErreur("");
    // Une publication qu'il a datée lui-même se coche dans l'onglet Publications ; une case du calendrier de SINA, dans le calendrier.
    const sienne = /^post:(.+)$/.exec(x.entryId)?.[1];
    try { await (sienne ? api(`/api/projects/${projectId}/social/v2/posts/${sienne}`, { body: { action: "publiee" } }) : api(`/api/projects/${projectId}/calendrier`, { body: { entryIds: [x.entryId], done: true } })); setEtat("publie"); router.refresh(); }
    catch (e) { setEtat(""); setErreur((e as Error).message); }
  };
  return (
    <li className="@container py-3" data-a-publier>
      {/* Au téléphone, les gestes passent sous l'image, sur toute la largeur : à côté d'elle, ils s'empilaient un par ligne. */}
      <div className={cx("grid gap-x-3", image && "grid-cols-[auto_minmax(0,1fr)]")}>
      {image && <img src={image.thumb} alt="" className="h-24 w-auto max-w-28 self-start rounded-xl bg-paper-2 object-contain @md:row-span-2" />}
      <div className="min-w-0">
        <p className="text-sm">{x.time ? <><span className="font-medium">{x.time.replace(":", " h ")}</span> · {x.networkLabel}</> : <span className="font-medium">{x.networkLabel}</span>}</p>
        {x.title && <p className="mt-0.5 text-sm text-ink-2 [overflow-wrap:anywhere]">{x.title}</p>}
      </div>
      <div className={cx("min-w-0", image && "col-span-2 @md:col-span-1 @md:col-start-2")}>
        <div className="mt-2 flex flex-wrap gap-2">
          {envoi.pret && !parti && <button type="button" onClick={envoyer} className={cx(geste, "border-ink bg-ink text-paper")} data-envoyer><Share2 className="size-3.5" aria-hidden />{t(`Envoyer vers ${x.networkLabel}`, `Send to ${x.networkLabel}`)}</button>}
          {image && !envoi.pret && <button type="button" onClick={() => void enregistrerTout(x.files.map((f) => ({ url: f.href, nom: f.fileName })))} className={geste} data-prendre><Download className="size-3.5" aria-hidden />{video ? t("Prendre la vidéo", "Get the video") : x.files.length > 1 ? t(`Prendre les ${x.files.length} images`, `Get the ${x.files.length} images`) : t("Prendre l'image", "Get the image")}</button>}
          {x.copyText && !envoi.pret && <button type="button" onClick={copier} className={geste}><Copy className="size-3.5" aria-hidden />{copie ? t("Texte copié", "Text copied") : t("Copier le texte", "Copy the text")}</button>}
          {post && !envoi.pret && <a href={ou.adresse} target="_blank" rel="noreferrer" className={geste} data-ouvrir-reseau><ExternalLink className="size-3.5" aria-hidden />{t(`Ouvrir ${x.networkLabel}`, `Open ${x.networkLabel}`)}</a>}
          <button type="button" onClick={publie} disabled={etat === "envoi" || etat === "publie"} className={cx(geste, parti && "border-ink bg-ink text-paper")}><Check className="size-3.5" aria-hidden />{etat === "publie" ? t("Noté", "Noted") : t("C'est publié", "It's posted")}</button>
        </div>
        {envoi.pret && x.copyText && <p className="mt-1.5 text-xs text-muted">{copie ? t("Ton texte est copié : colle-le dans l'application.", "Your text is copied: paste it in the app.") : t("Ton texte se copie tout seul : il te reste à le coller.", "Your text copies itself: just paste it.")}</p>}
        {erreur && <p role="alert" className="mt-1 text-xs text-bad">{erreur}</p>}
      </div>
      </div>
    </li>
  );
}

/** Les choses les plus utiles à faire : SINA écrit la demande, le client l'envoie ; ou il ouvre l'onglet et le fait lui-même. */
function LesPlusUtiles({ liste, projectId, titre }: { liste: ChoseAFaire[]; projectId: string; titre: string }) {
  const t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  if (!liste.length) return null;
  return (
    <div className="mt-4" data-a-faire>
      <h3 className="text-sm font-medium">{titre}</h3>
      <ul className="mt-1 divide-y divide-line">
        {liste.map((x) => (
          <li key={x.cle} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm" data-chose={x.cle}>
            <span className="min-w-0 flex-1 basis-64">{insecables(x.texte)}</span>
            <span className="flex flex-wrap gap-2">
              {agentUi && <button type="button" className={geste} onClick={() => offer({ projectId, text: x.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
              {x.onglet && <Link href={`/studio/${projectId}/${x.onglet}`} className={geste}>{t("Ouvrir", "Open")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Une idée simple pour son métier, à faire aujourd'hui avec son téléphone. */
function LIdeeDuJour({ idee, projectId }: { idee: IdeeDuJour; projectId: string }) {
  const t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-paper-2 px-3.5 py-3 text-sm" data-idee-du-jour={idee.cle}>
      <div className="min-w-0 flex-1 basis-64"><h3 className="flex items-center gap-1.5 text-xs font-medium text-muted"><Lightbulb className="size-3.5" aria-hidden />{t("L'idée du jour", "Idea of the day")}</h3><p className="mt-1">{insecables(idee.texte)}</p></div>
      {agentUi && <button type="button" className={cx(geste, "bg-card")} onClick={() => offer({ projectId, text: idee.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
    </div>
  );
}

function NonDisponibles({ chiffres }: { chiffres: { cle: string; libelle: string; valeur: number | null; raison?: string }[] }) {
  const t = useT(), l = chiffres.filter((c) => c.valeur == null);
  if (!l.length) return null;
  return (
    <details className="mt-3 text-xs text-muted">
      <summary className="cursor-pointer">{t("Ce que je ne peux pas encore compter", "What I can't count yet")}</summary>
      <ul className="mt-1.5 space-y-1">{l.map((c) => <li key={c.cle}>{insecables(`${c.libelle} : ${c.raison}`)}</li>)}</ul>
    </details>
  );
}

/** Ce qui a le mieux marché, avec les chiffres comptés, et le geste pour continuer dans ce sens. */
function CeQuiAMarche({ dit, liste, projectId }: { dit: string; liste: Reussite[]; projectId: string }) {
  const t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  return (
    <div className="mt-4" data-ce-qui-a-marche>
      <h3 className="text-sm font-medium">{t("Ce qui a le mieux marché", "What worked best")}</h3>
      {dit && <p className="mt-1 text-sm">{dit}</p>}
      <ul className="mt-1 divide-y divide-line">
        {liste.map((x) => (
          <li key={x.cle} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm" data-reussite={x.cle}>
            <span className="min-w-0 flex-1 basis-64">{insecables(x.phrase)}</span>
            {agentUi && <button type="button" className={geste} onClick={() => offer({ projectId, text: x.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ce qui revient dans les messages reçus : combien de personnes, ce que j'en ferais, et les messages eux-mêmes. */
function CeQuiRevient({ sujets, lus, mois, projectId }: { sujets: SujetVu[]; lus: number; mois: 1 | 3; projectId: string }) {
  const t = useT(), { lang } = useLang(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  const SORTE = { demande: t("message du site", "site message"), devis: t("devis", "quote"), avis: t("avis", "review") } as const;
  if (!sujets.length) return null;
  return (
    <div className="mt-4 border-t border-line pt-3" data-ce-qui-revient>
      <h3 className="text-sm font-medium">{t("Ce que tes clients demandent", "What your customers ask for")}</h3>
      <p className="mt-0.5 text-xs text-muted">{mois === 3 ? t(`Relu dans ${lus} messages des trois derniers mois.`, `Read across ${lus} messages from the last three months.`) : t(`Relu dans ${lus} messages du mois.`, `Read across ${lus} messages this month.`)} {t("Ce qu'une seule personne a dit n'y est pas.", "What only one person said isn't here.")}</p>
      <ul className="mt-1 divide-y divide-line">
        {sujets.map((x) => (
          <li key={x.cle} className="py-2.5 text-sm" data-sujet={x.cle}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="min-w-0 flex-1 basis-64">
                <b className="block font-medium first-letter:uppercase">{x.nom}</b>
                <span className={cx("text-xs", x.genre === "reproche" ? "text-warn" : "text-muted")}>{x.genre === "absent" ? t(`${x.personnes} personnes t'en demandent, et tu n'en proposes pas`, `${x.personnes} people ask you for it, and you don't offer it`) : t(`${x.personnes} personnes`, `${x.personnes} people`)}</span>
                <span className="mt-0.5 block">{insecables(x.propose)}</span>
              </span>
              {agentUi && <button type="button" className={geste} onClick={() => offer({ projectId, text: x.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>}
            </div>
            {x.messages.length > 0 && <details className="mt-0.5">
              <summary className="w-fit cursor-pointer py-1.5 text-xs text-muted">{x.messages.length > 1 ? t(`Lire les ${x.messages.length} messages`, `Read the ${x.messages.length} messages`) : t("Lire le message", "Read the message")}</summary>
              <ul className="mt-1 space-y-2">
                {x.messages.map((m) => <li key={m.id} className="rounded-xl bg-paper-2 px-3 py-2"><p className="text-xs text-muted">{[m.qui, SORTE[m.genre], premierDuMois(new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(m.at))].filter(Boolean).join(" · ")}</p><p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">{m.texte}</p></li>)}
              </ul>
            </details>}
            {x.effaces > 0 && <p className="mt-1 text-xs text-muted">{t(`${x.effaces} message(s) (a|ont) été effacé(s) depuis.`, `${x.effaces} message(s) (has|have) been deleted since.`)}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** L'objectif du mois écoulé, jugé par le code : atteint ou non, puis pourquoi, avec des faits comptés. */
function ObjectifDuPoint({ b }: { b: NonNullable<NonNullable<SuiviVue["point"]>["objectif"]> }) {
  const t = useT();
  return (
    <div className={cx("mt-3 rounded-xl px-3.5 py-3 text-sm", b.atteint ? "bg-ok-soft" : "bg-paper-2")} data-objectif-du-point={b.atteint ? "atteint" : "pas-atteint"}>
      <div className="flex items-center gap-3"><Lune part={b.fait == null ? 0 : b.fait / b.cible} className="size-8 shrink-0" /><p className="min-w-0 font-medium">{insecables(b.phrase)}</p></div>
      {b.faits.length > 0 && <><p className="mt-2 text-xs text-muted">{t("Ce que disent les chiffres", "What the figures say")}</p><ul className="mt-1 space-y-0.5">{b.faits.map((x) => <li key={x}>{insecables(x)}</li>)}</ul></>}
    </div>
  );
}

export function SuiviDuProjet({ suivi, projectId, children }: { suivi: SuiviVue; projectId: string; /** Ce qui vient juste après sa journée (la campagne de saison). */ children?: ReactNode }) {
  const t = useT(), { lang } = useLang();
  const { journee: j, point: p, objectif: o } = suivi;
  const bloc: Record<string, ReactNode> = p ? {
    lignes: p.lignes?.length ? <ul key="lignes" className="mt-3 space-y-1 text-sm">{p.lignes.map((l) => <li key={l} className="first-letter:uppercase">{insecables(l)}</li>)}</ul> : null,
    raison: p.etat?.etat === "faible" ? <p key="raison" className="mt-3 text-sm text-ink-2 first-letter:uppercase">{insecables(p.etat.raison)}</p> : null,
    bilan: p.ecrit ? <p key="bilan" className="mt-3 text-sm">{insecables(p.ecrit.bilan)}</p> : null,
    mieux: p.ecrit?.mieux || p.reussites?.length ? <CeQuiAMarche key="mieux" dit={p.ecrit?.mieux ?? ""} liste={p.reussites ?? []} projectId={projectId} /> : null,
    // Les siennes, ou celles que le code a choisies pour ce mois-là ; ce que sa journée dit déjà juste au-dessus n'est pas répété.
    actions: <LesPlusUtiles key="actions" titre={t("À faire ce mois-ci", "To do this month")} projectId={projectId} liste={p.ecrit ? p.ecrit.actions.map((x) => ({ cle: x, texte: x, onglet: null, demande: t(`On fait ce que tu me proposes dans le point du mois : « ${x} »`, `Let's do what you suggest in the monthly report: “${x}”`) })) : (p.actions ?? (j ? [] : p.aFaire ?? [])).map((x) => ({ cle: x.texte, texte: x.texte, onglet: x.onglet ?? null, demande: x.demande })).filter((x) => !j?.aFaire?.some((y) => y.texte === x.texte))} />,
    travail: p.travail?.length ? <p key="travail" className="mt-3 text-xs text-muted">{t("Ce que j'ai fait pour toi : ", "What I did for you: ")}{p.travail.join(" · ")}</p> : null,
  } : {};
  const demandes = j?.chiffres.find((c) => c.cle === "demandes")?.valeur ?? 0;
  return (
    <section className="mt-6 space-y-3" data-dashboard-suivi>
      <div className={cx("grid items-start gap-3", j && o && "@4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]")}>
      {j && <div className="rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-journee>
        <h2 className="font-display text-lg font-semibold">{t("Ta journée", "Your day")}<span className="ml-2 text-sm font-normal tracking-normal text-muted">{jourEnMots(j.ymd, lang)}</span></h2>
        <p className="mt-1.5 text-sm">{insecables(j.message)}</p>
        {j.aPublier.length > 0 && <ul className="mt-2 divide-y divide-line border-y border-line">{j.aPublier.map((x) => <PublicationAEnvoyer key={x.entryId} x={x} projectId={projectId} />)}</ul>}
        {(j.aCorriger?.length ?? 0) > 0 && <ul className="mt-2 grid gap-2" data-a-corriger>{j.aCorriger.map((x) => (
          <li key={x.postId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1 basis-52"><b className="font-medium">{x.networkLabel}, {x.time.replace(":", " h ")}</b>{x.title ? ` · ${x.title}` : ""}<span className="block text-xs text-warn first-letter:uppercase">{insecables(x.raison)}</span></span>
            <Link href={`/studio/${projectId}/publications?post=${x.postId}`} className={geste}>{t("Corriger", "Fix it")}<ArrowRight className="size-3.5" aria-hidden /></Link>
          </li>))}</ul>}
        <LesPlusUtiles liste={j.aFaire ?? []} projectId={projectId} titre={t("Le plus utile maintenant", "Most useful right now")} />
        {j.idee && <LIdeeDuJour idee={j.idee} projectId={projectId} />}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/studio/${projectId}/calendrier`} className={geste}>{j.enRetard ? t("Voir ce qui attend", "See what is waiting") : t("Ouvrir le calendrier", "Open the calendar")}<ArrowRight className="size-3.5" aria-hidden /></Link>
          {demandes > 0 && !j.aFaire?.some((x) => x.cle === "demandes") && <Link href={`/studio/${projectId}/gestion?vue=demandes`} className={geste}>{t("Lire les demandes", "Read the requests")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
        </div>
        <NonDisponibles chiffres={j.chiffres} />
      </div>}
      {o && <ObjectifDuMois o={o} projectId={projectId} />}
      </div>
      {children}
      {p && (
        <div className="rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-point-du-mois data-etat={p.etat?.etat ?? ""}>
          <h2 className="font-display text-lg font-semibold">{t("Le point du mois", "Monthly report")}<span className="ml-2 text-sm font-normal tracking-normal text-muted">{moisEnMots(p.month, lang)}</span></h2>
          {p.objectif && <ObjectifDuPoint b={p.objectif} />}
          {(p.ordre ?? ["lignes", "bilan", "mieux", "actions"]).map((k) => bloc[k])}
          {p.revient && <CeQuiRevient sujets={suivi.revient ?? []} lus={p.revient.lus} mois={p.revient.mois} projectId={projectId} />}
          <NonDisponibles chiffres={p.chiffres} />
          {p.relecture && <SiteDansLePoint r={p.relecture} />}
        </div>
      )}
    </section>
  );
}
