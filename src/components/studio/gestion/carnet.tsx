"use client";
/**
 * LE CARNET AU QUOTIDIEN (23 décembre 2026, engagements 11 et 12) : à qui écrire maintenant et pourquoi, le lien où l'on laisse un avis (donné une
 * fois, vérifié), et l'histoire de chaque personne avec ses dates. Le Studio prépare le message ; le professionnel l'envoie lui-même.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Ban, CalendarDays, Check, FileText, Handshake, Inbox, Mail, ReceiptText, RotateCcw, ShoppingBag, Star, UserPlus, Wallet } from "lucide-react";
import { api, Badge, Button, Input, Spinner, useApi, useToast } from "../../ui";
import { useLang, useT } from "../../i18n";
import { useProject } from "../project-context";
import { useRelecture } from "../publications-commun";
import { MessagePretCarte } from "../message-pret";
import { cadre, classe } from "./champs";
import type { AEcrire } from "@/lib/suivi/mots-prets";
import type { Fait, Sorte } from "@/lib/suivi/histoire";
import type { MessagePret } from "@/lib/suivi/messages";
import { premierDuMois } from "@/lib/i18n";
import { heureDite } from "@/lib/contenus/horaires-dits";
import { insecables } from "@/lib/typographie";

export type VueCarnet = { lienAvis: string | null; /** Son métier ne demande pas d'avis : la raison. */ sansAvis?: string | null; avis: AEcrire[]; relances: AEcrire[]; envoiGeste: boolean; message?: MessagePret | null };
type Quoi = "avis" | "relance";

/** Les lectures et les gestes du carnet, partagés par le bon moment et par la fiche d'une personne. */
export function useCarnet() {
  const { id } = useProject(), url = `/api/projects/${id}/carnet`, toast = useToast();
  const { data, error, reload, setData } = useApi<VueCarnet>(url);
  const [busy, setBusy] = useState("");
  useRelecture(() => void reload(), /\/(?:gestion|messages|site-publication)$/);
  async function agir(corps: Record<string, unknown>, dit?: string): Promise<VueCarnet | null> {
    setBusy(`${corps.action}:${corps.client ?? ""}:${corps.quoi ?? ""}`);
    try {
      const r = await api<VueCarnet>(url, { body: corps });
      setData(r);
      if (dit) toast("ok", dit);
      return r;
    } catch (e) {
      toast("bad", (e as Error).message);
      return null;
    } finally {
      setBusy("");
    }
  }
  return { id, vue: data, error, busy, agir, relire: () => void reload() };
}
type Carnet = ReturnType<typeof useCarnet>;

/** Le lien où l'on laisse un avis : trois gestes chez Google, un seul à faire ici. Rangé, il se relit et se change. */
export function LienDAvis({ carnet }: { carnet: Carnet }) {
  const t = useT(), lien = carnet.vue?.lienAvis ?? null;
  const [ouvert, ouvrir] = useState(false), [saisie, ecrire] = useState("");
  if (carnet.vue?.sansAvis) return <p className="text-sm text-ink-2" data-lien-avis="interdit">{t(`Le Studio ne vous propose pas de demander des avis : ${carnet.vue.sansAvis}.`, `The Studio doesn’t offer review requests: ${carnet.vue.sansAvis}.`)}</p>;
  if (lien && !ouvert) return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2" data-lien-avis="ok">
      <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-ok" aria-hidden />{t("Votre lien d’avis Google est enregistré.", "Your Google review link is saved.")}</span>
      <a href={lien} target="_blank" rel="noreferrer" className="underline underline-offset-4">{t("L’essayer", "Try it")}</a>
      <button type="button" className="underline underline-offset-4" onClick={() => { ecrire(lien); ouvrir(true); }}>{t("Le changer", "Change it")}</button>
    </p>
  );
  return (
    <form className="grid gap-3 rounded-2xl bg-paper-2 p-4" data-lien-avis="" onSubmit={async (e) => { e.preventDefault(); if (await carnet.agir({ action: "lien", lien: saisie }, saisie.trim() ? t("Lien enregistré : il sera dans chaque demande d’avis.", "Link saved: it will be in every review request.") : t("Lien retiré.", "Link removed."))) ouvrir(false); }}>
      <div className="grid gap-1 text-sm">
        <p className="font-medium">{t("Le lien où vos clients laissent un avis", "The link where your customers leave a review")}</p>
        <p className="text-ink-2">{t("Une seule fois : ouvrez votre fiche Google, puis « Voir les avis », « Partager », « Copier ». Collez-le ici.", "Just once: open your Google profile, then “Read reviews”, “Share”, “Copy”. Paste it here.")}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className={classe + " flex-1 basis-60"}>
          <span className="sr-only">{t("Lien d’avis Google", "Google review link")}</span>
          <Input value={saisie} onChange={(e) => ecrire(e.target.value)} placeholder="https://g.page/r/…/review" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={600} />
        </label>
        <Button loading={carnet.busy.startsWith("lien")} disabled={!saisie.trim() && !lien}>{t("Enregistrer", "Save")}</Button>
        {lien && <Button type="button" variant="ghost" onClick={() => ouvrir(false)}>{t("Annuler", "Cancel")}</Button>}
      </div>
    </form>
  );
}

/** Une personne à qui écrire : la raison datée, le message d'un geste, ou « pas cette fois ». Le message parti reste là, au cas où il s'est trompé. */
function Occasion({ o, quoi, carnet, ouvrir, message, garder, parti, laissee, laisser }: { o: AEcrire; quoi: Quoi; carnet: Carnet; ouvrir: (id: string) => void; message: MessagePret | null; garder: (m: MessagePret) => void; parti: () => void; laissee: boolean; laisser: (oui: boolean) => void }) {
  const t = useT(), occupe = (a: string) => carnet.busy === `${a}:${o.ficheId}:${quoi}`;
  if (laissee) return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm text-muted">
      <span className="min-w-0">{t(`${o.nom} : pas cette fois.`, `${o.nom}: not this time.`)}</span>
      <Button size="sm" variant="ghost" icon={<RotateCcw size={14} />} loading={occupe("laisser")} onClick={async () => { if (await carnet.agir({ action: "laisser", client: o.ficheId, quoi, laisse: false })) laisser(false); }}>{t("Revenir", "Undo")}</Button>
    </li>
  );
  return (
    <li className="grid gap-2 py-3" data-a-ecrire={quoi}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="grid min-w-0 flex-1 basis-60 gap-0.5 text-sm">
          <button type="button" className="justify-self-start text-left font-semibold underline-offset-4 hover:underline" onClick={() => ouvrir(o.ficheId)}>{o.nom}</button>
          <span className="text-ink-2">{insecables(o.raison)}</span>
        </span>
        {!message && (
          <span className="flex flex-wrap gap-2">
            <Button size="sm" loading={occupe("preparer")} onClick={async () => { const r = await carnet.agir({ action: "preparer", client: o.ficheId, quoi }); if (r?.message) garder(r.message); }}>{t("Préparer le message", "Prepare the message")}</Button>
            <Button size="sm" variant="ghost" loading={occupe("laisser")} onClick={async () => { laisser(true); if (!(await carnet.agir({ action: "laisser", client: o.ficheId, quoi, laisse: true }))) laisser(false); }}>{t("Pas cette fois", "Not this time")}</Button>
          </span>
        )}
      </div>
      {message && <MessagePretCarte projectId={carnet.id} message={message} envoiGeste={carnet.vue?.envoiGeste ?? false} onChange={parti} />}
    </li>
  );
}

type Faites = Record<string, "parti" | "laisse" | undefined>;
/**
 * Son message parti, une personne reste sous ses yeux au cas où il s'est trompé. Revenue dans la liste (« Pas encore envoyé »), elle n'est plus retenue :
 * retenue quand même, elle y restait avec son message prêt après un « Ne plus contacter ».
 */
export function encoreRetenues(faites: Faites, vue: Pick<VueCarnet, "avis" | "relances">): Faites {
  const la = new Set([...vue.avis.map((o) => `avis:${o.ficheId}`), ...vue.relances.map((o) => `relance:${o.ficheId}`)]);
  return Object.entries(faites).some(([k, v]) => v === "parti" && la.has(k)) ? Object.fromEntries(Object.entries(faites).filter(([k, v]) => v !== "parti" || !la.has(k))) : faites;
}

/** À qui écrire maintenant. Rien à dire : rien ne s'affiche. */
export function BonMoment({ carnet, ouvrir, vraisClients }: { carnet: Carnet; ouvrir: (id: string) => void; /** Il y a au moins un vrai client : le lien d'avis va servir. */ vraisClients: boolean }) {
  const t = useT(), { vue } = carnet;
  // Un message garde ses retouches quand la liste se relit. Une personne quitte la liste quand son message part ou qu'elle est laissée de côté :
  // elle reste alors sous ses yeux, pour revenir en arrière. Partie pour une autre raison (elle refuse, elle a laissé un avis), elle disparaît.
  const messages = useRef(new Map<string, MessagePret>()), vus = useRef(new Map<string, AEcrire>());
  const [faites, faire] = useState<Faites>({}), [tout, voir] = useState<Quoi[]>([]);
  useEffect(() => { if (vue) faire((x) => encoreRetenues(x, vue)); }, [vue]);
  if (!vue) return carnet.error ? <p role="alert" className="text-sm text-bad">{carnet.error}</p> : null;
  const lister = (quoi: Quoi, l: AEcrire[]) => {
    // SINA vient de le récrire à sa demande : le nouveau se montre. Relu à l'identique, la carte garde sa retouche.
    for (const o of l) { const k = `${quoi}:${o.ficheId}`; vus.current.set(k, o); if (o.message) messages.current.set(k, o.message); }
    // Chacune garde sa place : celle qu'il vient de traiter ne file pas en bas de la liste, là où il ne la voit plus.
    return [...vus.current].filter(([k, o]) => k.startsWith(`${quoi}:`) && (faites[k] || l.some((x) => x.ficheId === o.ficheId))).map(([, o]) => o);
  };
  const avis = lister("avis", vue.avis), relances = lister("relance", vue.relances);
  if (!avis.length && !relances.length) return vraisClients ? <section className={cadre} data-bon-moment="vide"><LienDAvis carnet={carnet} /></section> : null;
  const bloc = (quoi: Quoi, titre: string, aide: string, l: AEcrire[], avant?: ReactNode) => l.length > 0 && (
    <div className="grid min-w-0 gap-2" data-bloc={quoi}>
      <div className="grid gap-0.5"><h3 className="font-semibold">{titre}</h3><p className="text-sm text-muted">{aide}</p></div>
      {avant}
      <ul className="grid min-w-0 divide-y divide-line">
        {l.slice(0, tout.includes(quoi) ? undefined : 3).map((o) => {
          const k = `${quoi}:${o.ficheId}`;
          return <Occasion key={k} o={o} quoi={quoi} carnet={carnet} ouvrir={ouvrir} message={messages.current.get(k) ?? null} garder={(m) => { messages.current.set(k, m); faire({ ...faites }); }} parti={() => faire((x) => ({ ...x, [k]: "parti" }))} laissee={faites[k] === "laisse"} laisser={(oui) => faire((x) => ({ ...x, [k]: oui ? "laisse" : undefined }))} />;
        })}
      </ul>
      {l.length > 3 && !tout.includes(quoi) && <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => voir([...tout, quoi])}>{l.length === 4 ? t("Voir l’autre personne", "See 1 more") : t(`Voir les ${l.length - 3} autres`, `See ${l.length - 3} more`)}</Button>}
    </div>
  );
  return (
    <section className={cadre + " gap-6"} data-bon-moment>
      <h2 className="text-xl font-semibold">{t("Le bon moment pour leur écrire", "The right time to write to them")}</h2>
      {bloc("relance", t("Un an après", "A year on"), t("L’entretien, l’événement ou la fête de l’an dernier. Un seul message par personne et par an, avec de quoi refuser.", "Last year’s maintenance, event or holiday. One message per person per year, with a way to opt out."), relances)}
      {bloc("avis", t("Demander un avis", "Ask for a review"), t("Une fois la chose finie, une seule fois, sans rien offrir en échange.", "Once the work is done, only once, with nothing offered in return."), avis, <LienDAvis carnet={carnet} />)}
      {/* Personne à qui demander un avis aujourd'hui : le lien se donne quand même ici, là où « Lui demander un avis » l'envoie. */}
      {!avis.length && vraisClients && !vue.lienAvis && <LienDAvis carnet={carnet} />}
    </section>
  );
}

const DESSINS: Record<Sorte, typeof Star> = { demande: Inbox, "rendez-vous": CalendarDays, devis: FileText, facture: ReceiptText, avoir: ReceiptText, reglement: Wallet, achat: ShoppingBag, message: Mail, avis: Star, accord: Handshake, refus: Ban, renonciation: RotateCcw, ajout: UserPlus };
/** Tout ce qui s'est passé avec cette personne, le plus récent d'abord ; chaque ligne s'ouvre là où elle vit. */
export function Histoire({ client }: { client: string }) {
  const t = useT(), { lang } = useLang(), { id } = useProject();
  const { data, error, reload } = useApi<{ histoire: Fait[] }>(`/api/projects/${id}/carnet?client=${encodeURIComponent(client)}`);
  useRelecture(() => void reload(), /\/(?:gestion|messages|carnet|site-publication)$/);
  const [tout, voir] = useState(false);
  const jour = (ymd: string) => premierDuMois(new Date(`${ymd}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }));
  if (!data) return error ? <p role="alert" className="text-sm text-bad">{error}</p> : <Spinner />;
  const l = tout ? data.histoire : data.histoire.slice(0, 7);
  return (
    <div className="grid min-w-0 gap-2" data-histoire>
      <h3 className="font-semibold">{t("Son histoire", "Their history")}</h3>
      <ol className="grid min-w-0">
        {l.map((f, i) => {
          const Dessin = DESSINS[f.sorte], corps = (
            <span className="grid min-w-0 gap-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">{jour(f.jour)}{f.heure ? `, ${heureDite(f.heure, lang)}` : ""}{f.etat && <Badge tone={f.vif ? "warn" : "neutral"}>{f.etat}</Badge>}</span>
              <span className="text-sm [overflow-wrap:anywhere]">{insecables(f.texte)}</span>
            </span>
          );
          return (
            <li key={i} className="flex min-w-0 gap-3">
              <span className="flex flex-col items-center"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper-2"><Dessin size={15} aria-hidden /></span>{i < l.length - 1 && <span className="w-px flex-1 bg-line" />}</span>
              {f.ouvre
                ? <Link href={`/studio/${id}/${f.ouvre}`} className="group -mx-2 mb-1 flex min-w-0 flex-1 items-start justify-between gap-2 rounded-xl px-2 pb-2 pt-1 hover:bg-paper-2">{corps}<ArrowRight size={15} className="mt-4 shrink-0 text-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100" aria-hidden /></Link>
                : <span className="mb-1 min-w-0 flex-1 pb-2 pt-1">{corps}</span>}
            </li>
          );
        })}
      </ol>
      {data.histoire.length > l.length && <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => voir(true)}>{data.histoire.length === l.length + 1 ? t("Voir le fait d’avant", "See 1 earlier event") : t(`Voir les ${data.histoire.length - l.length} faits d’avant`, `See ${data.histoire.length - l.length} earlier events`)}</Button>}
    </div>
  );
}
