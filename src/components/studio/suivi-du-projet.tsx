"use client";
/**
 * « Ta journée est prête » et « le point du mois » (engagements 6 et 1) : tout est composé par le code côté serveur, avec
 * les vrais chiffres et leur source ; un chiffre illisible est écrit « non disponible » avec sa raison. Un mois faible
 * s'affiche dans l'ordre décidé par le code : le chiffre honnête et la raison d'abord, le travail fait à la fin.
 * La journée se finit d'ici : prendre l'image, copier le texte, dire « c'est publié ».
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, Download, MessageCircle } from "lucide-react";
import { api } from "../ui";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useLang, useT } from "../i18n";
import type { JourneePrete, SuiviVue } from "@/lib/syna-agent/rendez-vous";
import type { ChoseAFaire } from "@/lib/syna-agent/choses-a-faire";
import { premierDuMois } from "@/lib/i18n";
import { SiteDansLePoint } from "./relecture-du-site";

/** « mardi 22 décembre » et « novembre 2026 » : jamais une date de machine. */
export const jourEnMots = (ymd: string, lang: "fr" | "en") => premierDuMois(new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`)));
export const moisEnMots = (month: string, lang: "fr" | "en") => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));

const geste = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50";

function Publication({ x, projectId }: { x: JourneePrete["aPublier"][number]; projectId: string }) {
  const t = useT(), router = useRouter();
  const [etat, setEtat] = useState<"" | "copie" | "envoi" | "publie">(""), [erreur, setErreur] = useState("");
  const copier = async () => {
    setErreur("");
    try { await navigator.clipboard.writeText(x.copyText); setEtat("copie"); } catch { setErreur(t("Ton navigateur n'a pas permis la copie : ouvre le calendrier pour prendre le texte.", "Your browser blocked copying: open the calendar to get the text.")); }
  };
  const publie = async () => {
    setEtat("envoi"); setErreur("");
    // Une publication qu'il a datée lui-même se coche dans l'onglet Publications ; une case du calendrier de SINA, dans le calendrier.
    const sienne = /^post:(.+)$/.exec(x.entryId)?.[1];
    try { await (sienne ? api(`/api/projects/${projectId}/social/v2/posts/${sienne}`, { body: { action: "publiee" } }) : api(`/api/projects/${projectId}/calendrier`, { body: { entryIds: [x.entryId], done: true } })); setEtat("publie"); router.refresh(); }
    catch (e) { setEtat(""); setErreur((e as Error).message); }
  };
  const image = x.files[0];
  return (
    <li className="flex gap-3 py-3" data-a-publier>
      {image && <img src={image.thumb} alt="" className="size-20 shrink-0 rounded-xl bg-paper-2 object-cover" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm"><span className="font-medium">{x.time.replace(":", " h ")}</span> · {x.networkLabel}</p>
        {x.title && <p className="mt-0.5 text-sm text-ink-2 [overflow-wrap:anywhere]">{x.title}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {image && <a href={image.href} download={image.fileName} className={geste}><Download className="size-3.5" aria-hidden />{x.files.length > 1 ? t("La première image", "The first image") : image.kind === "video" ? t("La vidéo", "The video") : t("L'image", "The image")}</a>}
          {x.copyText && <button type="button" onClick={copier} className={geste}><Copy className="size-3.5" aria-hidden />{etat === "copie" ? t("Texte copié", "Text copied") : t("Copier le texte", "Copy the text")}</button>}
          <button type="button" onClick={publie} disabled={etat === "envoi" || etat === "publie"} className={geste}><Check className="size-3.5" aria-hidden />{etat === "publie" ? t("Noté", "Noted") : t("C'est publié", "It's posted")}</button>
        </div>
        {erreur && <p role="alert" className="mt-1 text-xs text-bad">{erreur}</p>}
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
            <span className="min-w-0 flex-1 basis-64">{x.texte}</span>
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

function NonDisponibles({ chiffres }: { chiffres: { cle: string; libelle: string; valeur: number | null; raison?: string }[] }) {
  const t = useT(), l = chiffres.filter((c) => c.valeur == null);
  if (!l.length) return null;
  return (
    <details className="mt-3 text-xs text-muted">
      <summary className="cursor-pointer">{t("Ce que je ne peux pas encore compter", "What I can't count yet")}</summary>
      <ul className="mt-1.5 space-y-1">{l.map((c) => <li key={c.cle}>{c.libelle} : {c.raison}</li>)}</ul>
    </details>
  );
}

export function SuiviDuProjet({ suivi, projectId }: { suivi: SuiviVue; projectId: string }) {
  const t = useT(), { lang } = useLang();
  const { journee: j, point: p } = suivi;
  const bloc: Record<string, ReactNode> = p ? {
    lignes: p.lignes?.length ? <ul key="lignes" className="mt-3 space-y-1 text-sm">{p.lignes.map((l) => <li key={l} className="first-letter:uppercase">{l}</li>)}</ul> : null,
    raison: p.etat?.etat === "faible" ? <p key="raison" className="mt-3 text-sm text-ink-2 first-letter:uppercase">{p.etat.raison}</p> : null,
    bilan: p.ecrit ? <p key="bilan" className="mt-3 text-sm">{p.ecrit.bilan}</p> : null,
    mieux: p.ecrit?.mieux ? <p key="mieux" className="mt-3 text-sm text-ink-2">{p.ecrit.mieux}</p> : null,
    actions: !p.ecrit && !j ? <LesPlusUtiles key="actions" liste={p.aFaire ?? []} projectId={projectId} titre={t("Le plus utile à faire", "Most useful to do")} /> : p.ecrit ? <div key="actions" className="mt-3 text-sm"><p className="font-medium">{t("Trois choses à faire ce mois-ci", "Three things to do this month")}</p><ol className="mt-1 list-decimal space-y-1 pl-5">{p.ecrit.actions.map((a) => <li key={a}>{a}</li>)}</ol></div> : null,
    travail: p.travail?.length ? <p key="travail" className="mt-3 text-xs text-muted">{t("Ce que j'ai fait pour toi : ", "What I did for you: ")}{p.travail.join(" · ")}</p> : null,
  } : {};
  const demandes = j?.chiffres.find((c) => c.cle === "demandes")?.valeur ?? 0;
  return (
    <section className="mt-6 space-y-3" data-dashboard-suivi>
      {j && <div className="rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-journee>
        <h2 className="font-display text-lg font-semibold">{t("Ta journée", "Your day")}<span className="ml-2 text-sm font-normal tracking-normal text-muted">{jourEnMots(j.ymd, lang)}</span></h2>
        <p className="mt-1.5 text-sm">{j.message}</p>
        {j.aPublier.length > 0 && <ul className="mt-2 divide-y divide-line border-y border-line">{j.aPublier.map((x) => <Publication key={x.entryId} x={x} projectId={projectId} />)}</ul>}
        {(j.aCorriger?.length ?? 0) > 0 && <ul className="mt-2 grid gap-2" data-a-corriger>{j.aCorriger.map((x) => (
          <li key={x.postId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1 basis-52"><b className="font-medium">{x.networkLabel}, {x.time.replace(":", " h ")}</b>{x.title ? ` · ${x.title}` : ""}<span className="block text-xs text-warn first-letter:uppercase">{x.raison}</span></span>
            <Link href={`/studio/${projectId}/publications?post=${x.postId}`} className={geste}>{t("Corriger", "Fix it")}<ArrowRight className="size-3.5" aria-hidden /></Link>
          </li>))}</ul>}
        <LesPlusUtiles liste={j.aFaire ?? []} projectId={projectId} titre={t("Le plus utile maintenant", "Most useful right now")} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/studio/${projectId}/calendrier`} className={geste}>{j.enRetard ? t("Voir ce qui attend", "See what is waiting") : t("Ouvrir le calendrier", "Open the calendar")}<ArrowRight className="size-3.5" aria-hidden /></Link>
          {demandes > 0 && !j.aFaire?.some((x) => x.cle === "demandes") && <Link href={`/studio/${projectId}/gestion?vue=demandes`} className={geste}>{t("Lire les demandes", "Read the requests")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
        </div>
        <NonDisponibles chiffres={j.chiffres} />
      </div>}
      {p && (
        <div className="rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-point-du-mois data-etat={p.etat?.etat ?? ""}>
          <h2 className="font-display text-lg font-semibold">{t("Le point du mois", "Monthly report")}<span className="ml-2 text-sm font-normal tracking-normal text-muted">{moisEnMots(p.month, lang)}</span></h2>
          {(p.ordre ?? ["lignes", "bilan", "mieux", "actions"]).map((k) => bloc[k])}
          <NonDisponibles chiffres={p.chiffres} />
          {p.relecture && <SiteDansLePoint r={p.relecture} projectId={projectId} />}
        </div>
      )}
    </section>
  );
}
