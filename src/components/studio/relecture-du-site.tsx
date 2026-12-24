"use client";
/**
 * « Ton site, relu » (23 décembre 2026, engagement 5) : ce que le Studio a trouvé en relisant le site entier, chaque mois ou quand il le demande.
 * Chaque ligne porte son geste : la demande déjà écrite pour SINA, l'écran où il le règle lui-même, ou ses textes pour Google, écrits ici et
 * montrés comme Google les montrera. Rien ne change sans lui ; un site déjà bon le dit.
 */
import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Check, ChevronDown, Copy, MessageCircle, PenLine, RotateCw } from "lucide-react";
import type { Point, RelectureEnBref, TexteGoogle, VueRelecture } from "@/lib/sites/relecture";
import { insecables } from "@/lib/typographie";
import { api, Button, cx, Field, formatDate, Input, Modal, Spinner, Textarea, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { copier, useRelecture } from "./publications-commun";

type Lue = Extract<VueRelecture, { etat: "lue" }>;
/** Ce qui se déplie le montre : une flèche, qui se retourne une fois ouvert. */
const Fleche = () => <ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />;
const geste = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs font-medium hover:border-ink disabled:opacity-50";

/** La demande est écrite, il la relit et l'envoie : SINA ne part jamais toute seule. */
function AvecSina({ p, projectId, plein }: { p: Pick<Point, "demande">; projectId: string; plein?: boolean }) {
  const t = useT(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  if (!agentUi) return null;
  return <button type="button" className={cx(geste, plein && "border-ink bg-ink text-paper")} onClick={() => offer({ projectId, text: p.demande })}><MessageCircle className="size-3.5" aria-hidden />{t("Avec SINA", "With SINA")}</button>;
}

/** Dans le point du mois : la phrase, et le chemin vers la carte juste dessous, qui porte ce qui est à corriger et l'amélioration proposée (jamais écrites deux fois). */
export function SiteDansLePoint({ r }: { r: RelectureEnBref }) {
  const t = useT();
  return (
    <div className="mt-3 border-t border-line pt-3 text-sm" data-site-dans-le-point={r.aCorriger}>
      <p><b className="font-medium">{t("Ton site, relu", "Your site, read through")}</b> : {insecables(r.dit)} {(r.aCorriger > 0 || r.idee) && <a href="#relecture" className="font-medium underline underline-offset-4">{r.aCorriger > 0 ? t("Voir lesquelles", "See which") : t("Voir l'amélioration que je te propose", "See the improvement I suggest")}</a>}</p>
    </div>
  );
}

export function RelectureDuSite({ projectId }: { projectId: string }) {
  const t = useT(), toast = useToast(), url = `/api/projects/${projectId}/relecture`;
  const { data, reload } = useApi<VueRelecture>(url);
  const [neuve, setNeuve] = useState<VueRelecture | null>(null), [lit, setLit] = useState(false), [erreur, setErreur] = useState(""), [google, setGoogle] = useState(false), [tout, setTout] = useState(false);
  // SINA ou un autre écran a touché au site : la carte le dit, sans se relire toute seule.
  useRelecture(() => void reload().then(() => setNeuve(null)), /custom-theme|site-publication|theme|\/fiche|entreprise|tache-finie/);
  const v = neuve ?? data;
  if (!v || v.etat === "rien") return null;
  const envoyer = async (corps: Record<string, unknown>): Promise<boolean> => {
    setLit(true); setErreur("");
    try { setNeuve(await api<VueRelecture>(url, { body: corps })); return true; } catch (e) { setErreur((e as Error).message); return false; } finally { setLit(false); }
  };
  const relire = <Button size="sm" variant={v.etat === "a-lire" ? "primary" : "secondary"} disabled={lit} onClick={() => void envoyer({ action: "relire" })} icon={lit ? <Spinner className="size-3.5" /> : <RotateCw className="size-3.5" />} data-relire>{lit ? t("Je relis ton site…", "Reading your site…") : v.etat === "a-lire" ? t("Relire mon site", "Read through my site") : t("Relire maintenant", "Read it again")}</Button>;
  return (
    <section id="relecture" className="mt-6 scroll-mt-28 rounded-2xl border border-line bg-card px-4 py-4 sm:px-5" data-relecture={v.etat} data-a-corriger={v.etat === "lue" ? v.aCorriger.length : ""}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="font-display text-lg font-semibold">{t("Ton site, relu", "Your site, read through")}{v.etat === "lue" && <span className="ml-2 text-sm font-normal tracking-normal text-muted">{formatDate(v.le, { day: "numeric", month: "long" })}</span>}</h2>
        {v.etat === "lue" && relire}
      </div>
      <p className="mt-1.5 flex items-start gap-2 text-sm" aria-live="polite">{v.etat === "lue" && !v.aCorriger.length && <Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />}<span>{insecables(v.dit)}</span></p>
      {erreur && <p role="alert" className="mt-2 text-sm text-bad">{erreur}</p>}
      {v.etat === "a-lire" ? <div className="mt-3">{relire}</div> : <Contenu v={v} projectId={projectId} tout={tout} setTout={setTout} ouvrirGoogle={() => setGoogle(true)} />}
      {v.etat === "lue" && google && <TextesGoogle v={v} fermer={() => setGoogle(false)} enregistrer={async (textes) => { const ok = await envoyer({ action: "google", textes }); if (ok) { setGoogle(false); toast("ok", v.vue === "boutique" ? t("Tes textes sont gardés, prêts à copier chez ta plateforme.", "Your texts are kept, ready to copy to your platform.") : t("C'est enregistré dans ton site. Google le verra à ta prochaine mise en ligne.", "Saved in your site. Google will see it next time you go online.")); } return ok; }} occupe={lit} erreur={erreur} />}
    </section>
  );
}

function Contenu({ v, projectId, tout, setTout, ouvrirGoogle }: { v: Lue; projectId: string; tout: boolean; setTout: (x: boolean) => void; ouvrirGoogle: () => void }) {
  const t = useT(), VUS = v.aCorriger.length > 5 ? 4 : 5, montres = tout ? v.aCorriger : v.aCorriger.slice(0, VUS), [idee, ...autres] = v.idees;
  return <>
    {v.change && <p className="mt-2 rounded-xl bg-paper-2 px-3 py-2 text-sm" data-relecture-ancienne>{t("Ton site a changé depuis : relis-le pour voir ce qui est réglé.", "Your site has changed since: read it again to see what's fixed.")}</p>}
    {v.regle.length > 0 && <details className="group mt-2 text-sm"><summary className="flex min-h-9 w-fit cursor-pointer items-center gap-1.5 text-ok"><Check className="size-4" aria-hidden />{v.regle.length > 1 ? t(`${v.regle.length} choses réglées depuis la dernière fois`, `${v.regle.length} things fixed since last time`) : t("Une chose réglée depuis la dernière fois", "One thing fixed since last time")}<Fleche /></summary><ul className="space-y-1 pl-5.5 text-muted">{v.regle.map((x) => <li key={x} className="line-through decoration-1">{insecables(x)}</li>)}</ul></details>}
    {montres.length > 0 && <ul className="mt-3 divide-y divide-line border-y border-line">{montres.map((x) => (
      <li key={x.cle} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm" data-constat={x.genre}>
        <span className="min-w-0 flex-1 basis-64 [overflow-wrap:anywhere]">{insecables(x.dit)}</span>
        <span className="flex flex-wrap gap-2">
          {x.genre === "google" && <button type="button" className={geste} onClick={ouvrirGoogle}><PenLine className="size-3.5" aria-hidden />{t("Voir et écrire", "See and write")}</button>}
          <AvecSina p={x} projectId={projectId} />
          {x.onglet && <Link href={`/studio/${projectId}/${x.onglet}`} className={geste}>{x.onglet.startsWith("gestion") ? t("Remplir", "Fill in") : t("Ouvrir", "Open")}<ArrowRight className="size-3.5" aria-hidden /></Link>}
        </span>
      </li>))}</ul>}
    {v.aCorriger.length > VUS && <button type="button" aria-expanded={tout} onClick={() => setTout(!tout)} className="mt-1 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">{tout ? t("Montrer moins", "Show less") : t(`Voir les ${v.aCorriger.length - VUS} autres`, `See the ${v.aCorriger.length - VUS} others`)}</button>}

    {idee && <div className="mt-3 rounded-xl bg-paper-2 px-3.5 py-3" data-idee={idee.cle}>
      <h3 className="text-sm font-medium">{t("L'amélioration que je te propose", "The improvement I suggest")}</h3>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2.5 text-sm"><p className="min-w-0 flex-1 basis-64">{insecables(idee.dit)}</p><AvecSina p={idee} projectId={projectId} plein /></div>
      {autres.length > 0 && <details className="group mt-2 text-sm"><summary className="flex min-h-9 w-fit cursor-pointer items-center gap-1.5 text-muted">{autres.length > 1 ? t(`${autres.length} autres idées`, `${autres.length} more ideas`) : t("Une autre idée", "One more idea")}<Fleche /></summary><ul className="divide-y divide-line">{autres.map((x) => <li key={x.cle} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5"><span className="min-w-0 flex-1 basis-64">{insecables(x.dit)}</span><AvecSina p={x} projectId={projectId} /></li>)}</ul></details>}
    </div>}

    <Visites v={v} />
    <details className="group mt-2 text-xs text-muted">
      <summary className="flex min-h-9 w-fit cursor-pointer items-center gap-1.5">{t("Ce que j'ai regardé, et ce que je ne peux pas voir d'ici", "What I checked, and what I can't see from here")}<Fleche /></summary>
      <ul className="list-disc space-y-1 pl-4">
        <li>{v.vue === "en-ligne" ? t("Ton site tel qu'il est aujourd'hui dans le Studio, tes derniers changements compris.", "Your site as it is today in the Studio, latest changes included.") : v.vue === "boutique" ? t("Ton site tel qu'il part dans ta boutique.", "Your site as it goes to your shop.") : t("Ton site tel qu'il partira en ligne.", "Your site as it will go online.")}{!v.toutes && ` ${t(`Il est grand : j'ai relu les ${v.pages} premières pages.`, `It's large: I read the first ${v.pages} pages.`)}`}</li>
        <li data-au-telephone={v.telephone ?? 0}>{v.telephone ? t("J'ai affiché chacune de tes pages sur un écran de téléphone, et mesuré ce qui en sort, s'y coupe ou s'y lit mal.", "I displayed each of your pages on a phone screen, and measured what runs off it, gets cut or is hard to read.") : t("Je n'ai pas pu regarder comment tes pages s'affichent sur un téléphone : ouvre-les sur le tien.", "I couldn't check how your pages look on a phone: open them on yours.")}</li>
        {v.plusLourde > 0 && <li>{t(`Ta photo la plus lourde pèse ${Math.round(v.plusLourde / 1024)}\u00a0Ko. Au-delà de 1\u00a0000\u00a0Ko, un téléphone attend.`, `Your heaviest photo weighs ${Math.round(v.plusLourde / 1024)} KB. Above 1,000 KB, a phone has to wait.`)}</li>}
        {!v.visites.lues && <li>{v.visites.pourquoi}</li>}
        <li>{v.dehors > 0 ? t(`Je n'ai pas essayé ${v.dehors > 1 ? `les ${v.dehors} liens qui mènent` : "le lien qui mène"} à d'autres sites, ni mesuré la vitesse chez tes visiteurs, ni ta place dans Google.`, `I didn't try the ${v.dehors > 1 ? `${v.dehors} links` : "link"} to other sites, nor measure speed at your visitors' end, nor your position in Google.`) : t("Je n'ai pas mesuré la vitesse chez tes visiteurs, ni ta place dans Google.", "I didn't measure speed at your visitors' end, nor your position in Google.")}</li>
      </ul>
    </details>
  </>;
}

function Visites({ v }: { v: Lue }) {
  const t = useT(), x = v.visites;
  if (!x.lues) return null;
  const plus = x.pages[0]?.vues ?? 0;
  return <div className="mt-4" data-visites={x.vues}>
    <h3 className="text-sm font-medium">{t(`Ce qu'on a lu sur ton site en ${x.jours} jour${x.jours > 1 ? "s" : ""}`, `What people read on your site in ${x.jours} day${x.jours > 1 ? "s" : ""}`)}</h3>
    {x.pages.length ? <ul className="mt-2 space-y-1.5">{x.pages.map((p) => <li key={p.nom} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-sm"><span className="truncate">{p.nom}</span><span className="tabular-nums text-muted">{p.vues}</span><span className="col-span-2 h-1.5 rounded-full bg-paper-2" aria-hidden><span className="block h-full rounded-full bg-ink" style={{ width: `${Math.max(2, (100 * p.vues) / plus)}%` }} /></span></li>)}</ul> : <p className="mt-1 text-sm text-muted">{t("Personne n'est encore venu.", "Nobody has come yet.")}</p>}
    {x.jamais.length > 0 && <p className="mt-2.5 text-sm text-ink-2" data-jamais-ouvertes={x.jamais.length}>{t("Jamais ouverte", "Never opened")}{x.jamais.length > 1 ? t("s", "") : ""} : {x.jamais.join(", ")}.</p>}
  </div>;
}

const TITRE = 60, PHRASE = 155;
/** Ce que Google montre de ses pages : d'aujourd'hui à demain, page par page, repris de ses propres phrases. Il corrige, il enregistre ce qu'il a sous les yeux, jamais une page qu'il n'a pas vue ; rien ne part. */
function TextesGoogle({ v, fermer, enregistrer, occupe, erreur }: { v: Lue; fermer: () => void; enregistrer: (textes: { cle: string; titre: string; description: string }[]) => Promise<boolean>; occupe: boolean; erreur: string }) {
  const t = useT(), PAR = v.google.length > 7 ? 6 : 7, [textes, setTextes] = useState(() => v.google.map((x) => ({ cle: x.cle, titre: x.propose.titre, description: x.propose.description }))), [nb, setNb] = useState(PAR);
  const pret = (x: { titre: string; description: string }) => x.titre.trim().length >= 3 && x.titre.trim().length <= 70 && x.description.trim().length >= 20 && x.description.trim().length <= 170, vus = textes.slice(0, nb), prets = vus.filter(pret), change = (i: number, y: Partial<{ titre: string; description: string }>) => setTextes((l) => l.map((x, k) => (k === i ? { ...x, ...y } : x)));
  // Un clic à côté de la fenêtre effaçait tout ce qu'il venait d'écrire.
  const [ouvertes] = useState(textes), quitter = () => { if (textes === ouvertes || window.confirm(t("Fermer sans enregistrer ? Ce que tu as écrit sera perdu.", "Close without saving? What you wrote will be lost."))) fermer(); };
  return <Modal open onClose={quitter} wide title={t("Ce que Google montre de tes pages", "What Google shows of your pages")}>
    <p className="text-sm text-muted">{t("Un titre, une phrase : c'est tout ce qu'on lit avant de cliquer. J'ai repris tes propres phrases, page par page. Corrige ce que tu veux.", "One title, one sentence: that's all people read before clicking. I used your own sentences, page by page. Change whatever you like.")}{v.vue === "boutique" && ` ${t("Ta plateforme garde ces textes chez elle : enregistre-les ici, puis copie-les dans les réglages de référencement de chaque page.", "Your platform keeps these texts on its side: save them here, then copy them into each page's search engine settings.")}`}</p>
    <ul className="mt-4 grid grid-cols-1 gap-4">{v.google.slice(0, nb).map((x, i) => <UneGoogle key={x.cle} x={x} y={textes[i]} change={(z) => change(i, z)} boutique={v.vue === "boutique"} />)}</ul>
    {v.google.length > nb && <button type="button" onClick={() => setNb(v.google.length)} className="mt-3 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">{t(`Voir les ${v.google.length - nb} autres pages`, `See the ${v.google.length - nb} other pages`)}</button>}
    {erreur && <p role="alert" className="mt-3 text-sm text-bad">{erreur}</p>}
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <Button loading={occupe} disabled={occupe || !prets.length} onClick={() => void enregistrer(prets.map((x) => ({ cle: x.cle, titre: x.titre.trim(), description: x.description.trim() })))} data-enregistrer-google>{prets.length > 1 ? t(`Enregistrer ces ${prets.length} pages`, `Save these ${prets.length} pages`) : t("Enregistrer cette page", "Save this page")}</Button>
      {prets.length < vus.length && <span className="text-sm text-muted">{vus.length - prets.length > 1 ? t(`${vus.length - prets.length} pages attendent encore un titre et une phrase.`, `${vus.length - prets.length} pages still need a title and a sentence.`) : t("Une page attend encore un titre et une phrase.", "One page still needs a title and a sentence.")}</span>}
    </div>
  </Modal>;
}

function UneGoogle({ x, y, change, boutique }: { x: TexteGoogle; y: { titre: string; description: string }; change: (z: Partial<{ titre: string; description: string }>) => void; boutique: boolean }) {
  const t = useT(), id = useId(), [copie, setCopie] = useState(false);
  const defaut = x.mal.includes("titre-absent") ? t("Google n'y lit que ton nom", "Google only reads your name there") : x.mal.includes("description-absente") ? t("Pas de phrase", "No sentence") : x.mal.includes("description-commune") ? t("La même phrase qu'ailleurs", "Same sentence as elsewhere") : t("Trop long, Google le coupe", "Too long, Google cuts it");
  const compte = (n: number, max: number) => <span className={cx("text-xs", n > max ? "text-bad" : "text-muted")}>{n} / {max}</span>;
  return <li className="rounded-2xl border border-line p-4" data-page-google={x.cle}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{x.nom}</h3><span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs text-warn">{defaut}</span></div>
    <div className="mt-3 rounded-xl bg-paper-2 px-3.5 py-3" aria-label={t("Aperçu dans Google", "Preview in Google")}>
      <p className="truncate text-base font-medium">{y.titre.slice(0, TITRE) || t("Titre à écrire", "Title to write")}{y.titre.length > TITRE ? "…" : ""}</p>
      <p className="mt-0.5 line-clamp-2 text-sm text-ink-2">{y.description || t("Dis en une phrase ce qu'on trouve sur cette page.", "Say in one sentence what people find on this page.")}</p>
    </div>
    <div className="mt-3 grid grid-cols-1 gap-3">
      <Field label={t("Titre", "Title")} hint={compte(y.titre.length, TITRE)}><Input id={`${id}-t`} value={y.titre} maxLength={70} onChange={(e) => change({ titre: e.target.value })} placeholder={t("Ton nom, ce que tu fais, ta ville", "Your name, what you do, your town")} /></Field>
      <Field label={t("Phrase", "Sentence")} hint={compte(y.description.length, PHRASE)}><Textarea id={`${id}-d`} autoGrow rows={2} value={y.description} maxLength={170} onChange={(e) => change({ description: e.target.value })} /></Field>
      {boutique && y.titre && y.description && <button type="button" className={cx(geste, "w-fit")} onClick={async () => { if (await copier(`${y.titre}\n${y.description}`)) { setCopie(true); setTimeout(() => setCopie(false), 2000); } }}>{copie ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{copie ? t("Copié", "Copied") : t("Copier les deux", "Copy both")}</button>}
    </div>
  </li>;
}
