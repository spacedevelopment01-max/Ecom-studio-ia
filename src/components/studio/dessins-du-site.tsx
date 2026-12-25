"use client";
/**
 * LES DESSINS DE SON SITE, PAGE PAR PAGE (23 décembre 2026 ; ses mots : « créer des images du thème et toutes les pages et une fois
 * validé, les coder »). Une page à la fois, comme un visiteur la verra : ses dessins l'un sous l'autre, sans coupure, et le premier écran
 * du téléphone à côté pour l'accueil. Le même composant dans la conversation et dans l'onglet Boutique.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Maximize2, MessageCircle, PencilLine } from "lucide-react";
import { Button, cx, Modal, Textarea, useApi } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel } from "./agent-ui-context";
import { JobProgress, useActive } from "./common";
import { useDireASina } from "./contenus-commun";
import { useProject } from "./project-context";

export type DessinVu = { href: string; label: string; appareil?: "ordinateur" | "telephone"; page?: string; defauts?: string[] };
export type EtatDesDessins = { temps: "accueil" | "pages" | "site" | "fini"; at: number; images: DessinVu[]; changements: string[]; /** Son site est construit : la page ou la partie de plus, dessinée, qui attend sa réponse. */ ajout?: { genre: "page" | "partie"; /** La page où elle va. */ cle: string; nom: string; page: string } | null };

/** Les pages montrées, dans l'ordre du menu. */
const pagesDe = (l: readonly DessinVu[], accueil: string) => [...new Set(l.map((x) => x.page ?? accueil))];

export function DessinsDuSite({ images, onPage }: { images: readonly DessinVu[]; /** La page qu'il regarde (pour parler d'elle à SINA). */ onPage?: (page: string) => void }) {
  const t = useT(), accueil = t("Accueil", "Home"), pages = pagesDe(images, accueil);
  const [choisie, setChoisie] = useState<string | null>(null), [grand, setGrand] = useState(false), rangee = useRef<HTMLDivElement>(null);
  const page = choisie && pages.includes(choisie) ? choisie : pages[0], i = pages.indexOf(page), ici = images.filter((x) => (x.page ?? accueil) === page);
  const ordi = ici.filter((x) => x.appareil !== "telephone"), tel = ici.filter((x) => x.appareil === "telephone"), restes = ici.flatMap((x) => x.defauts ?? []);
  useEffect(() => { if (page) onPage?.(page); }, [page, onPage]);
  const aller = (p: string | undefined) => { if (!p) return; setChoisie(p); rangee.current?.querySelector<HTMLElement>(`[data-dessins-page="${CSS.escape(p)}"]`)?.scrollIntoView({ block: "nearest", inline: "center" }); };
  if (!page) return null;
  // Une page de site est haute : ses dessins se suivent sans blanc entre eux, comme la vraie page.
  const suite = (large: boolean) => <div className={large ? "w-[860px] sm:w-full" : undefined}>{ordi.map((x) => <img key={x.href} src={x.href} alt={x.label} loading="lazy" className="block h-auto w-full" />)}</div>;
  const ecran = tel.map((x) => (
    <div key={x.href} className="mx-auto w-full max-w-[280px] rounded-[2.2rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-lg" data-dessins-telephone>
      <span className="mx-auto mb-1 block h-1.5 w-16 rounded-full bg-neutral-700" aria-hidden />
      <img src={x.href} alt={x.label} loading="lazy" className="block h-auto w-full rounded-[1.4rem]" />
    </div>));
  const suivante = pages[i + 1], avant = pages[i - 1];
  const passer = pages.length > 1 && (
    <div className="flex items-center justify-between gap-2 text-sm">
      <button type="button" disabled={!avant} onClick={() => aller(avant)} className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-full px-2 hover:bg-paper-2 disabled:invisible"><ChevronLeft className="size-4 shrink-0" aria-hidden /><span className="min-w-0 break-words text-left leading-tight">{avant}</span></button>
      <button type="button" disabled={!suivante} onClick={() => aller(suivante)} className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-full px-2 font-medium hover:bg-paper-2 disabled:invisible" data-dessins-suivante><span className="min-w-0 break-words text-right leading-tight">{suivante}</span><ChevronRight className="size-4 shrink-0" aria-hidden /></button>
    </div>);
  return (
    <div className="@container min-w-0 space-y-3" data-dessins-du-site>
      {pages.length > 1 && <div ref={rangee} role="tablist" aria-label={t("Les pages dessinées", "The drawn pages")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {pages.map((p) => <button key={p} type="button" role="tab" aria-selected={p === page} data-dessins-page={p} onClick={() => aller(p)} className={cx("min-h-10 shrink-0 rounded-full border px-3.5 text-sm", p === page ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{p}{images.some((x) => (x.page ?? accueil) === p && x.defauts?.length) ? <span className="ml-1.5 inline-block size-1.5 rounded-full bg-current align-middle opacity-70" aria-label={t("à reprendre", "to redo")} /> : null}</button>)}
      </div>}
      <div className={cx("grid gap-4", tel.length > 0 && "@2xl:grid-cols-[minmax(0,1fr)_240px] @2xl:items-start")}>
        <figure className="min-w-0 overflow-hidden rounded-2xl border border-line bg-card">
          <figcaption className="flex items-center gap-1.5 border-b border-line px-3 py-1.5 text-xs text-muted">
            <span className="flex gap-1" aria-hidden>{[0, 1, 2].map((k) => <span key={k} className="size-2 rounded-full bg-line" />)}</span>
            <span className="min-w-0 flex-1 truncate pl-1.5">{page}</span>
            <button type="button" onClick={() => setGrand(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-ink hover:bg-paper-2" data-dessins-agrandir><Maximize2 className="size-3.5" aria-hidden /> {t("Agrandir", "Enlarge")}</button>
          </figcaption>
          <button type="button" className="block w-full cursor-zoom-in" onClick={() => setGrand(true)} aria-label={`${t("Agrandir :", "Enlarge:")} ${page}`}>{suite(false)}</button>
        </figure>
        {tel.length > 0 && <div className="space-y-2 text-center @2xl:sticky @2xl:top-4">{ecran}<p className="text-xs text-muted">{t("Le premier écran sur téléphone. Le reste se vérifie sur le vrai site, une fois construit.", "The first screen on a phone. The rest is checked on the real site, once it is built.")}</p></div>}
      </div>
      {restes.length > 0 && <p className="text-sm text-muted" data-dessins-restes>{t("Encore à reprendre sur cette page : ", "Still to fix on this page: ")}{restes.join(" ; ")}</p>}
      {passer}
      <Modal open={grand} onClose={() => setGrand(false)} title={page} xl>
        <div className="space-y-4" data-dessins-agrandis>
          <div className="-mx-5 overflow-x-auto sm:mx-0"><div className="overflow-hidden rounded-xl border border-line">{suite(true)}</div></div>
          {ecran}
          {passer}
        </div>
      </Modal>
    </div>
  );
}

const ETAPES = ["accueil", "pages", "site"] as const;
/**
 * Dans l'onglet Boutique, tant que le vrai site n'est pas construit (ou qu'une page de plus, dessinée, attend sa réponse) : où il en est, ses dessins en grand, et ses deux réponses possibles
 * (valider, ou dire ce qu'il veut changer). La réponse part à SINA ; le prix de la suite s'affiche dans la conversation, avant tout.
 */
export function SiteEnDessins({ onFermer }: { /** Ouvert à côté d'un site déjà construit : de quoi y revenir. */ onFermer?: () => void }) {
  const { id, data: projet } = useProject(), t = useT(), { setOpen } = useAgentPanel(), { dire, busy, error } = useDireASina();
  const { data, reload } = useApi<EtatDesDessins | null>(`/api/projects/${id}/dessins`), [job] = useActive("syna.dessin");
  const [page, setPage] = useState<string | null>(null), [mots, setMots] = useState<string | null>(null), [envoye, setEnvoye] = useState(false);
  // Un temps vient de finir : ses dessins arrivent sans recharger la page.
  const encours = !!job, avant = useRef(encours);
  useEffect(() => { if (avant.current && !encours) { reload(); setEnvoye(false); } avant.current = encours; }, [encours, reload]);
  // Il passe à une autre page : ce qu'il a envoyé sur la précédente ne lui cache pas ses réponses pour celle-ci.
  const regarder = useCallback((p: string) => { setPage(p); setEnvoye(false); }, []);
  if (!data && !job) return null;
  const services = projet?.business === "services", temps = data?.temps ?? "accueil", rang = temps === "fini" ? 3 : ETAPES.indexOf(temps);
  const noms = [t("Les dessins de votre accueil", "Your home page drawings"), t("Les dessins de toutes vos pages", "The drawings of all your pages"), services ? t("Votre vrai site", "Your real website") : t("Votre vraie boutique", "Your real store")];
  // Son site est construit : ce qui l'attend est la page ou la partie qu'il a demandée, et elle seule.
  const plus = data?.ajout ?? null;
  const parti = async (texte: string) => { if (await dire(texte)) { setMots(null); setEnvoye(true); } };
  const valider = () => parti(plus ? plus.genre === "page" ? t(`Le dessin de la page « ${plus.nom} » me va. Ajoute-la à mon site.`, `The drawing of the “${plus.nom}” page works for me. Add it to my site.`) : t(`Le dessin de « ${plus.nom} » me va. Ajoute-la à ma page « ${plus.page} ».`, `The drawing of “${plus.nom}” works for me. Add it to my “${plus.page}” page.`) : temps === "pages" ? t("L'accueil me va. On passe aux autres pages.", "The home page works for me. Let's do the other pages.") : t("Les dessins me vont. On construit le vrai site.", "The drawings work for me. Let's build the real site."));
  return (
    <section className="@container mx-auto w-full max-w-5xl space-y-5" data-site-en-dessins={temps}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="font-display text-2xl font-semibold">{job ? t("SINA travaille sur votre site", "SINA is working on your site") : plus ? plus.genre === "page" ? t(`Votre page « ${plus.nom} » est dessinée`, `Your “${plus.nom}” page is drawn`) : t(`Votre nouvelle partie est dessinée, pour la page « ${plus.page} »`, `Your new section is drawn, for the “${plus.page}” page`) : temps === "pages" ? t("Votre accueil est dessiné", "Your home page is drawn") : temps === "site" ? t("Toutes vos pages sont dessinées", "All your pages are drawn") : t("Les dessins de votre site", "Your site drawings")}</h2>
          {!job && temps !== "fini" && <p className="mt-1 max-w-2xl text-sm text-muted">{plus ? t("Elle n'est pas encore sur votre site : tout se change, avec vos mots. Le reste de votre site ne bougera pas.", "It isn't on your site yet: everything can change, in your own words. The rest of your site won't change.") : t("Regardez chaque page tranquillement. Rien n'est encore construit : tout se change, avec vos mots.", "Take your time with each page. Nothing is built yet: everything can change, in your own words.")}</p>}</div>
        {onFermer && <Button variant="secondary" size="sm" onClick={onFermer}>{services ? t("Revenir à votre site", "Back to your site") : t("Revenir à votre boutique", "Back to your store")}</Button>}
      </div>
      {!plus && <ol className="grid gap-2 @xl:grid-cols-3" data-etapes-du-site>
        {noms.map((nom, k) => { const fait = k < rang, ici = k === rang; return (
          <li key={nom} aria-current={ici ? "step" : undefined} className={cx("flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm", fait ? "border-line bg-card" : ici ? "border-ink bg-card font-medium" : "border-line/60 text-muted")}>
            <span className={cx("grid size-6 shrink-0 place-items-center rounded-full text-xs", fait ? "bg-ink text-paper" : "border border-current")}>{fait ? <Check className="size-3.5" aria-label={t("fait", "done")} /> : k + 1}</span><span className="min-w-0">{nom}</span>
          </li>); })}
      </ol>}
      {job && <JobProgress job={job} />}
      {!!data?.images.length && <DessinsDuSite images={data.images} onPage={regarder} />}
      {!!data && !job && temps !== "fini" && (
        <div className="sticky bottom-3 z-10 rounded-2xl border border-line bg-card/95 p-3 shadow-soft backdrop-blur" data-dessins-reponse>
          {envoye ? <p className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>✓ {t("C'est envoyé à SINA. Elle vous répond dans la conversation.", "Sent to SINA. She replies in the conversation.")}</span><span className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" icon={<MessageCircle className="size-4" />} onClick={() => setOpen(true)}>{t("Ouvrir la conversation", "Open the conversation")}</Button><Button size="sm" variant="ghost" onClick={() => setEnvoye(false)} data-dessins-encore>{t("Répondre autre chose", "Send another answer")}</Button></span></p>
          : mots === null ? <div className="flex flex-wrap items-center gap-2">
            <Button loading={busy} icon={<Check className="size-4" />} onClick={() => void valider()} data-dessins-valider>{plus ? plus.genre === "page" ? t("L'ajouter à mon site", "Add it to my site") : t("L'ajouter à ma page", "Add it to my page") : temps === "pages" ? t("L'accueil me va, on continue", "The home page works, let's continue") : services ? t("Construire mon vrai site", "Build my real site") : t("Construire ma vraie boutique", "Build my real store")}</Button>
            <Button variant="secondary" icon={<PencilLine className="size-4" />} onClick={() => setMots("")} data-dessins-changer>{t("Changer quelque chose", "Change something")}</Button>
            <p className="min-w-0 flex-1 basis-56 text-xs text-muted">{t("Le prix de la suite s'affiche avant de commencer.", "The price of the next step is shown before anything starts.")}</p>
          </div>
          : <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (mots.trim()) void parti(plus ? t(`Sur le dessin de « ${plus.nom} » : ${mots.trim()}`, `On the drawing of “${plus.nom}”: ${mots.trim()}`) : t(`Sur les dessins, page « ${page ?? "Accueil"} » : ${mots.trim()}`, `On the drawings, page "${page ?? "Home"}": ${mots.trim()}`)); }}>
            <label className="block text-sm font-medium" htmlFor="dessins-mots">{plus ? t("Que voulez-vous changer sur ce dessin ?", "What would you like to change on this drawing?") : t(`Que voulez-vous changer sur la page « ${page ?? "Accueil"} » ?`, `What would you like to change on the “${page ?? "Home"}” page?`)}</label>
            <Textarea id="dessins-mots" autoFocus rows={3} value={mots} onChange={(e) => setMots(e.target.value)} placeholder={t("Le titre plus court, une photo plus claire, retirer cette partie…", "A shorter headline, a lighter photo, remove this part…")} />
            <div className="flex flex-wrap gap-2"><Button type="submit" loading={busy} disabled={!mots.trim()}>{t("Envoyer à SINA", "Send to SINA")}</Button><Button type="button" variant="ghost" onClick={() => setMots(null)}>{t("Annuler", "Cancel")}</Button></div>
          </form>}
          {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
        </div>
      )}
    </section>
  );
}
