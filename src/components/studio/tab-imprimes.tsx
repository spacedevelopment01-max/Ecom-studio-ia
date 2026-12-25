"use client";
/**
 * Écran « Imprimés » (23 décembre 2026, engagement 14) : le code à scanner qui mène à son site, et cinq supports prêts pour l'imprimeur, composés
 * avec sa marque. Tout est gratuit et se fait ici ; ce qu'il change est gardé au fur et à mesure, et l'aperçu est le fichier qui sortira.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, Download, ExternalLink, ImageIcon, MessageCircle, Plus, Printer, RotateCcw, ScanLine, X } from "lucide-react";
import type { Demande, EtatDesImprimes, SupportId, VueImprime } from "@/lib/imprimes";
import { fermetureDite } from "@/lib/contenus/horaires-dits";
import { nomDeLOnglet } from "@/lib/studio-nav";
import { api, Button, Card, cx, Empty, Field, Input, LinkButton, Textarea, useApi, useToast } from "../ui";
import { studioFetch } from "@/lib/studio-fetch";
import { useLang, useT } from "../i18n";
import { useAdresse } from "./adresse";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { MediaPicker, SectionTitle } from "./common";
import { Rate } from "./contenus-commun";
import { useProject } from "./project-context";
import { insecables } from "@/lib/typographie";

type Page = { nom: string; l: number; h: number; svg: string };
type Reponse = { vue: VueImprime; pages: Page[] };
const CHOIX = "min-h-10 rounded-full border px-4 text-sm transition";
const adresseDe = (id: string, format: string, d: Demande | null, o: { moment?: boolean; v?: number } = {}) => `/api/projects/${id}/imprimes/fichier?${new URLSearchParams({ format, ...(d ? { d: JSON.stringify(d) } : {}), ...(o.moment ? { moment: "1" } : {}), ...(o.v ? { v: String(o.v) } : {}) })}`;

/** Un fichier se télécharge sous son vrai nom ; s'il ne peut pas sortir, la raison est dite, jamais un fichier vide. */
function useTelecharger() {
  const toast = useToast(), t = useT(), [enCours, setEnCours] = useState<string | null>(null);
  return { enCours, telecharger: async (quoi: string, url: string) => {
    if (enCours) return;
    setEnCours(quoi);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? t("Le fichier n'a pas pu être préparé. Réessayez.", "The file couldn't be prepared. Try again."));
      const a = document.createElement("a"), lien = URL.createObjectURL(await r.blob());
      a.href = lien; a.download = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "imprime"; a.click();
      setTimeout(() => URL.revokeObjectURL(lien), 60_000);
    } catch (e) { toast("bad", e instanceof TypeError ? t("La connexion a coupé. Il faut réessayer dans un instant.", "The connection dropped. Check your network, then try again.") : (e as Error).message); } finally { setEnCours(null); }
  } };
}

export default function TabImprimes() {
  const t = useT(), { id } = useProject(), { setOpen: ouvrirSina } = useAgentPanel();
  const { data: e, reload, error } = useApi<EtatDesImprimes>(`/api/projects/${id}/imprimes`);
  const [ouvert, setOuvert] = useState<{ support: SupportId; /** Ce qu'un lien demande de changer d'abord. */ d?: Demande; moment?: Demande } | null>(null), [v, setV] = useState(1);
  const haut = useRef<HTMLDivElement>(null), fois = useRef(0);
  const ouvrir = (x: typeof ouvert) => { fois.current++; setOuvert(x); requestAnimationFrame(() => haut.current?.scrollIntoView({ block: "start" })); };
  // Un lien d'ailleurs (SINA, une fête à venir) ouvre le bon support, avec ses mots à lui.
  useAdresse((u) => {
    const s = u.get("support") as SupportId | null;
    if (!s) return;
    const mots = Object.fromEntries(["titre", "phrase", "date"].flatMap((k) => (u.get(k) ? [[k, u.get(k)!]] : []))), photo = u.get("photo"), modele = u.get("modele"), taille = u.get("taille");
    const d: Demande = { support: s, ...(photo ? { photo } : {}), ...(modele ? { modele } : {}), ...(taille ? { taille } : {}) };
    // Compté : le même support déjà ouvert se rouvre avec ce que demande ce lien, au lieu de rester tel quel.
    fois.current++;
    setOuvert({ support: s, ...(mots.titre ? { moment: { ...d, mots } } : photo || modele || taille ? { d: { ...d, ...(photo && !modele ? { modele: s === "comptoir" ? "produit" : "photo" } : {}) } } : {}) });
    return ["support", "titre", "phrase", "date", "photo", "modele", "taille"];
  });
  if (!e) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid gap-4" aria-label={t("Lecture de vos imprimés", "Reading your prints")}><div className="skeleton h-52 rounded-3xl" /><div className="skeleton h-72 rounded-3xl" /></div>;
  if (!e.marque) return <Empty icon={<Printer className="size-6" />} title={t("Vos imprimés portent votre marque", "Your prints carry your brand")} action={<Button icon={<MessageCircle className="size-4" />} onClick={() => ouvrirSina(true)}>{t("Parler à SINA", "Talk to SINA")}</Button>}>{t("Elle se crée d'abord avec SINA : votre logo, vos couleurs, vos polices. Votre carte, vos étiquettes et vos affiches se composent ensuite toutes seules.", "It is created with SINA first: your logo, colours, fonts. Your card, labels and posters then compose themselves.")}</Empty>;
  const vue = ouvert && e.supports.find((s) => s.id === ouvert.support);
  return (
    <div className="@container scroll-mt-24 space-y-8" ref={haut} data-imprimes>
      {ouvert && vue
        ? <Atelier key={`${ouvert.support}-${fois.current}`} depart={vue} d={ouvert.d} moment={ouvert.moment} code={e.code.pret} onFermer={() => { ouvrir(null); setV((x) => x + 1); void reload(); }} />
        : <>
          <CodeAScanner e={e} onChange={reload} />
          <section>
            <SectionTitle title={t("Prêts pour l'imprimeur", "Ready for the printer")}>{t("Composés avec votre logo, vos couleurs et vos coordonnées. Ouvrez-en un pour changer un mot, une photo ou la mise en page, puis téléchargez-le.", "Composed with your logo, colours and contact details. Open one to change a word, a photo or the layout, then download it.")}</SectionTitle>
            {/* Cinq supports, aucune case vide : deux en haut et trois dessous quand la place le permet, le dernier sur toute la ligne à deux colonnes. */}
            <div className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-6">
              {e.supports.map((s, i) => (
                <button key={s.id} type="button" onClick={() => ouvrir({ support: s.id })} data-imprime={s.id} className={cx("group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-card text-left transition hover:border-ink", i < 2 ? "@3xl:col-span-3" : "@3xl:col-span-2", i === 4 && "@lg:col-span-2")}>
                  <span className="grid h-60 place-items-center bg-paper-2 p-6"><img src={adresseDe(id, "apercu", { support: s.id }, { v })} alt="" className="max-h-48 max-w-full object-contain drop-shadow-md transition group-hover:scale-[1.02]" loading="lazy" /></span>
                  <span className="flex flex-1 flex-wrap items-center justify-between gap-2 p-4"><span className="min-w-0"><span className="block font-semibold">{s.nom}</span><span className="block text-sm text-muted">{s.dit}</span></span>{s.soucis.some((x) => x.bloque) && <span className="rounded-full bg-warn-soft px-2.5 py-1 text-xs text-warn">{t("À régler", "To fix")}</span>}</span>
                </button>
              ))}
            </div>
          </section>
        </>}
    </div>
  );
}

// ---------------------------------------------------------------- le code à scanner
function CodeAScanner({ e, onChange }: { e: EtatDesImprimes; onChange: () => Promise<unknown> | void }) {
  const t = useT(), { lang } = useLang(), { id } = useProject(), toast = useToast(), { enCours, telecharger } = useTelecharger();
  const { code } = e, p = code.passages, [saisie, setSaisie] = useState(""), [ailleurs, setAilleurs] = useState(false), [occupe, setOccupe] = useState(false), site = nomDeLOnglet("boutique", e.business, lang);
  const mener = async (adresse: string) => {
    setOccupe(true);
    try { await api(`/api/projects/${id}/imprimes`, { body: { action: "adresse", adresse } }); await onChange(); setAilleurs(false); setSaisie(""); toast("ok", adresse ? t("Le code mène maintenant à cette adresse.", "The code now leads to this address.") : t("Le code suit de nouveau votre site du Studio.", "The code follows your Studio site again.")); }
    catch (x) { toast("bad", (x as Error).message); } finally { setOccupe(false); }
  };
  const autre = <form className="mt-4 grid max-w-xl gap-2" onSubmit={(x) => { x.preventDefault(); void mener(saisie); }} data-code-adresse>
    <Field label={t("L'adresse où vos clients vous trouvent déjà", "The address where customers already find you")} hint={t("Votre boutique Shopify, votre site d'avant, votre page de réservation. Ouvrez-la vous-même d'abord : elle doit marcher.", "Your Shopify store, your previous site, your booking page. Open it yourself first: it has to work.")}><Input value={saisie} onChange={(x) => setSaisie(x.target.value)} placeholder={t("ma-boutique.fr", "my-shop.com")} inputMode="url" autoCapitalize="none" autoCorrect="off" /></Field>
    {code.proposee && !saisie && <button type="button" className="justify-self-start text-left text-sm underline underline-offset-4" onClick={() => setSaisie(code.proposee!)}>{t("Reprendre l'adresse de ma boutique reliée :", "Use my linked store's address:")} {code.proposee}</button>}
    <Button type="submit" variant="secondary" className="justify-self-start" loading={occupe} disabled={!saisie.trim() || occupe}>{t("Utiliser cette adresse", "Use this address")}</Button>
  </form>;
  if (!code.pret) return (
    <Card className="p-5 @xl:p-7" data-code-a-scanner="attend">
      <div className="flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-paper-2"><ScanLine className="size-6" aria-hidden /></span><div className="min-w-0"><h2 className="font-display text-2xl font-semibold">{t("Votre code à scanner", "Your scan code")}</h2><p className="mt-1 max-w-2xl text-sm text-muted">{insecables(code.pourquoi ?? "")}</p></div></div>
      {code.raison === "rien-en-ligne" && <>
        <div className="mt-4 flex flex-wrap gap-2"><LinkButton href={`/studio/${id}/boutique`}>{t(`Ouvrir l'onglet ${site}`, `Open the ${site} tab`)}</LinkButton>{!ailleurs && <Button variant="secondary" onClick={() => setAilleurs(true)}>{t("Mon site est ailleurs", "My site is elsewhere")}</Button>}</div>
        {ailleurs && autre}
      </>}
      <p className="mt-4 text-sm">{t("En attendant, vos imprimés sortent sans code ni adresse. Dès que votre site est en ligne, le code s'y pose tout seul.", "Meanwhile, your prints come out without a code or an address. As soon as your site is online, the code appears on them by itself.")}</p>
    </Card>
  );
  const jour = (j: string) => fermetureDite({ du: j, au: j }, lang);
  return (
    <Card className="grid gap-6 p-5 @xl:grid-cols-[13rem_minmax(0,1fr)] @xl:p-7" data-code-a-scanner="pret">
      <img src={adresseDe(id, "code", null)} alt={t(`Code à scanner qui mène à ${code.mene!.lue}`, `Scan code leading to ${code.mene!.lue}`)} className="mx-auto w-full max-w-52 rounded-2xl border border-line bg-white" />
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-semibold">{t("Votre code à scanner", "Your scan code")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Il mène à", "It leads to")} <a href={code.mene!.adresse} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-4 [overflow-wrap:anywhere]">{code.mene!.lue}<ExternalLink className="size-3.5 shrink-0" aria-hidden /></a>. {t("Votre site change d'adresse un jour ? Les codes déjà imprimés le suivent.", "Does your site change address one day? Codes already printed follow it.")}{code.mene!.assistante ? ` ${t("Votre assistante s'y ouvre toute seule, prête à répondre.", "Your assistant opens there by itself, ready to answer.")}` : ""}</p>
        <div className="mt-4 rounded-2xl bg-paper-2 p-4" data-passages={p.total}>
          {p.total ? <>
            <p><span className="font-display text-3xl font-semibold tabular-nums">{p.total}</span> <span className="text-sm">{t(p.total > 1 ? "passages depuis le" : "passage depuis le", p.total > 1 ? "visits since" : "visit since")} {jour(p.depuis!)}{p.mois !== p.total ? t(`, dont ${p.mois} ces 30 derniers jours`, `, ${p.mois} in the last 30 days`) : ""}</span></p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">{p.parSupport.map((x) => <li key={x.support}><span className="text-muted">{x.nom}</span> <b className="tabular-nums">{x.n}</b></li>)}</ul>
            <p className="mt-2 text-xs text-muted">{t("Comptés par le Studio à chaque scan, sans rien savoir des personnes.", "Counted by the Studio at each scan, without knowing anything about the people.")}</p>
          </> : <p className="text-sm">{t("Aucun passage pour l'instant. Le Studio compte chaque scan, support par support : vous verrez ce qui fait venir du monde.", "No visits yet. The Studio counts every scan, print by print: you'll see what brings people in.")}</p>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="secondary" icon={<Download className="size-4" />} loading={enCours === "code-image"} onClick={() => telecharger("code-image", adresseDe(id, "code-image", null))}>{t("Le code en image", "The code as an image")}</Button>
          <Button variant="ghost" loading={enCours === "code-svg"} onClick={() => telecharger("code-svg", adresseDe(id, "code-svg", null))}>{t("En dessin vectoriel", "As a vector drawing")}</Button>
          <button type="button" className="min-h-10 text-sm text-muted underline underline-offset-4" onClick={() => (code.mene!.sorte === "donnee" ? void mener("") : setAilleurs((x) => !x))} disabled={occupe}>{code.mene!.sorte === "donnee" ? t("Ne plus utiliser cette adresse", "Stop using this address") : t("Mener ailleurs", "Lead elsewhere")}</button>
        </div>
        {ailleurs && code.mene!.sorte !== "donnee" && autre}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- un support, en grand
function Atelier({ depart, d: demandee, moment, code, onFermer }: { depart: VueImprime; d?: Demande; moment?: Demande; code: boolean; onFermer: () => void }) {
  const t = useT(), { id } = useProject(), sina = useAgentUi(), { offer } = useAgentPanel(), { enCours, telecharger } = useTelecharger();
  const [r, setR] = useState<Reponse | null>(null), [saisies, setSaisies] = useState<Record<string, string>>(moment?.mots ?? {}), [occupe, setOccupe] = useState(true), [erreur, setErreur] = useState(""), [v, setV] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null), [lignes, setLignes] = useState<{ nom: string; prix: string }[] | null>(null), [centre, setCentre] = useState<{ x: number; y: number } | null>(null);
  const tour = useRef(0), attente = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), ici = useRef<Demande>(moment ?? demandee ?? { support: depart.id }), file = useRef<Promise<unknown>>(Promise.resolve());
  const vue = r?.vue ?? depart;
  /**
   * Compose, et garde ce qu'il a changé (jamais pour l'affiche d'un moment). Les demandes partent dans l'ordre de ses gestes : deux à la fois, la plus
   * lente remettait la mise en page d'avant. Rend null si elle est refusée, rien si un geste plus récent l'a remplacée.
   */
  const composer = useCallback((d: Demande): Promise<Reponse | null | undefined> => {
    const n = ++tour.current;
    setOccupe(true);
    const envoi = file.current.then(async () => {
      if (n !== tour.current) return undefined;
      try {
        const x = await api<Reponse>(`/api/projects/${id}/imprimes`, { body: { action: "composer", garder: !moment, ...d } });
        if (n !== tour.current) return undefined;
        setR(x); setErreur(""); setV((k) => k + 1); setLignes((avant) => lignesAMontrer(avant, ici.current.lignes, x.vue.lignes));
        return x;
      } catch (e) { if (n === tour.current) setErreur((e as Error).message); return null; } finally { if (n === tour.current) setOccupe(false); }
    });
    file.current = envoi;
    return envoi;
  }, [id, moment]);
  /** Ce qui attendait la fin de sa frappe part maintenant. Faux quand le Studio l'a refusé : la raison est à l'écran, on n'en sort pas tout de suite. */
  const finir = useCallback(async (): Promise<boolean> => {
    const attend = attente.current !== undefined;
    clearTimeout(attente.current); attente.current = undefined;
    if (attend && !moment) return (await composer(ici.current)) !== null;
    await file.current;
    return true;
  }, [composer, moment]);
  useEffect(() => { void composer(ici.current); return () => void finir(); }, [composer, finir]);
  // La page se recharge ou se ferme avant la fin du délai : son dernier mot part quand même.
  useEffect(() => {
    const partir = () => {
      if (moment || attente.current === undefined) return;
      clearTimeout(attente.current); attente.current = undefined;
      void studioFetch(`/api/projects/${id}/imprimes`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "composer", garder: true, ...ici.current }) }).catch(() => undefined);
    };
    window.addEventListener("pagehide", partir);
    return () => window.removeEventListener("pagehide", partir);
  }, [id, moment]);
  /** Un geste qui se voit tout de suite (une mise en page, une photo) part sans attendre ; un mot, quand il s'arrête de taper. */
  const changer = (d: Partial<Demande>, plusTard = false) => {
    ici.current = { ...ici.current, ...d }; clearTimeout(attente.current); attente.current = undefined;
    if (plusTard) attente.current = setTimeout(() => { attente.current = undefined; void composer(ici.current); }, 450); else void composer(ici.current);
  };
  const ecrire = (cle: string, mot: string) => { setSaisies((x) => ({ ...x, [cle]: mot })); changer({ mots: { ...ici.current.mots, [cle]: mot } }, true); };
  const choisirModele = async (modele: string) => {
    // Ses mots sont gardés : la mise en page suivante repart des siens, pas de ceux de la précédente.
    if (!moment) { if (!(await finir())) return; setSaisies({}); setCentre(null); ici.current = { support: depart.id }; }
    ici.current = { ...ici.current, modele };
    const x = await composer(ici.current);
    if (x && x.vue.modele !== modele) setPhoto(modele);
  };
  const remettre = () => {
    clearTimeout(attente.current); attente.current = undefined; setSaisies({}); setCentre(null); ici.current = { support: depart.id }; setOccupe(true);
    const n = ++tour.current;
    file.current = file.current.then(async () => {
      try { const x = await api<Reponse>(`/api/projects/${id}/imprimes`, { body: { action: "remettre", support: depart.id } }); if (n === tour.current) { setR(x); setLignes(x.vue.lignes); setErreur(""); setV((k) => k + 1); } }
      catch (x) { if (n === tour.current) setErreur((x as Error).message); } finally { if (n === tour.current) setOccupe(false); }
    });
  };
  const fermer = async () => { if (await finir()) onFermer(); };
  const demande: Demande = { support: vue.id, modele: vue.modele, taille: vue.taille, mots: Object.fromEntries(vue.champs.map((c) => [c.cle, saisies[c.cle] ?? c.valeur])), ...(vue.photo ? { photo: vue.photo.id, centre: centre ?? vue.photo.centre } : {}), ...(lignes ? { lignes: lignes.filter((l) => l.nom.trim() && l.prix.trim()) } : {}) };
  const bloque = vue.soucis.some((s) => s.bloque), vide = !vue.modeles.find((m) => m.id === vue.modele)?.photo;
  const conseil: Record<SupportId, string> = {
    carte: t("Recto et verso, à la vraie taille, avec 3 mm de fond perdu et les traits de coupe. Demandez un papier épais, autour de 350 g.", "Front and back, at true size, with 3 mm bleed and crop marks. Ask for thick paper, around 350 gsm."),
    etiquette: t("À la vraie taille, avec 3 mm de fond perdu. Le tracé de découpe est à part, au nom que les imprimeurs connaissent (CutContour).", "At true size, with 3 mm bleed. The cutting line is separate, under the name printers know (CutContour)."),
    affiche: t("À la vraie taille, avec 3 mm de fond perdu et les traits de coupe. Chez vous, imprimez plutôt l'image.", "At true size, with 3 mm bleed and crop marks. At home, print the image instead."),
    comptoir: t("À la vraie taille, avec 3 mm de fond perdu et les traits de coupe. Dans un cadre ou un chevalet, elle tient debout.", "At true size, with 3 mm bleed and crop marks. In a frame or a holder, it stands up."),
    vehicule: t("Tout est en contours, à la vraie taille : votre poseur l'ouvre dans son logiciel de découpe. Mesurez votre véhicule avant de commander.", "Everything is outlined, at true size: your installer opens it in their cutting software. Measure your vehicle before ordering."),
  };
  return (
    <section data-imprime-ouvert={vue.id} data-modele={vue.modele}>
      <button type="button" onClick={() => void fermer()} className="inline-flex min-h-10 items-center gap-2 text-sm font-medium"><ArrowLeft className="size-4" aria-hidden />{t("Tous mes imprimés", "All my prints")}</button>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h2 className="font-display text-3xl font-semibold">{vue.nom}</h2><p className="text-sm text-muted">{moment ? t("Une affiche pour ce moment : celle de tous les jours garde ses mots.", "A poster for this occasion: your everyday one keeps its words.") : vue.dit}</p></div>
        {vue.tailles.length > 1 && <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Taille", "Size")}>{vue.tailles.map((x) => <button key={x.id} type="button" role="radio" aria-checked={x.id === vue.taille} data-taille={x.id} onClick={() => changer({ taille: x.id })} className={cx(CHOIX, x.id === vue.taille ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{x.nom}</button>)}</div>}
      </div>

      <div className="mt-5 grid items-start gap-6 @3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="min-w-0 @3xl:sticky @3xl:top-24">
          <div className={cx("grid min-h-72 place-items-center gap-5 rounded-3xl bg-paper-2 p-5 transition-opacity @xl:p-8", occupe && r && "opacity-60")} aria-busy={occupe} data-imprime-apercu>
            {r ? r.pages.map((x, i) => <figure key={i} className="min-w-0 max-w-full text-center"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(x.svg)}`} alt={`${vue.nom}${x.nom ? `, ${x.nom}` : ""}`} className={cx("mx-auto h-auto max-w-full drop-shadow-lg", x.h > x.l ? "max-h-[66dvh]" : r.pages.length > 1 ? "max-h-72" : "max-h-[60dvh]")} style={{ aspectRatio: `${x.l} / ${x.h}` }} />{x.nom && <figcaption className="mt-2 text-xs capitalize text-muted">{x.nom}</figcaption>}</figure>)
              : erreur ? <p role="alert" className="max-w-sm text-center text-sm text-bad">{erreur}</p> : <div className="skeleton h-64 w-full max-w-md rounded-2xl" aria-label={t("Votre imprimé se compose", "Your print is being composed")} />}
          </div>
          {r && erreur && <p role="alert" className="mt-3 text-sm text-bad">{erreur}</p>}
          {!!vue.soucis.length && <ul className="mt-3 grid gap-2" role="status" data-soucis>{vue.soucis.map((s) => <li key={s.texte} className={cx("rounded-2xl px-4 py-3 text-sm", s.bloque ? "bg-warn-soft text-warn" : "bg-info-soft text-info")}>{s.texte}</li>)}</ul>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="lg" icon={<Printer className="size-4" />} className="h-auto min-h-12 whitespace-normal py-2" disabled={!r || bloque || occupe} loading={enCours === "pdf"} onClick={() => telecharger("pdf", adresseDe(id, "pdf", demande, { moment: !!moment }))} data-telecharger="pdf">{t("Le fichier de l'imprimeur", "The printer's file")}</Button>
            <Button size="lg" variant="secondary" icon={<ImageIcon className="size-4" />} className="h-auto min-h-12 whitespace-normal py-2" disabled={!r || occupe} loading={enCours === "image"} onClick={() => telecharger("image", adresseDe(id, "image", demande, { moment: !!moment }))} data-telecharger="image">{t("Une image à envoyer", "An image to send")}</Button>
          </div>
          <p className="mt-2 text-sm text-muted">{conseil[vue.id]}{!code ? ` ${t("Sans site en ligne, il sort sans code ni adresse.", "Without a site online, it comes out without a code or an address.")}` : ""}</p>
        </div>

        <div className="grid min-w-0 gap-6">
          <div>
            <p className="mb-2 text-sm font-medium">{t("La mise en page", "The layout")}</p>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("La mise en page", "The layout")}>
              {vue.modeles.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === vue.modele} data-modele-choix={m.id} onClick={() => void choisirModele(m.id)} className={cx("flex min-w-0 flex-col overflow-hidden rounded-2xl border-2 bg-card text-left", m.id === vue.modele ? "border-ink" : "border-line hover:border-ink")}>
                <span className="grid h-24 place-items-center bg-paper-2 p-2"><Vignette src={adresseDe(id, "apercu", { support: vue.id, modele: m.id, taille: vue.taille, ...(moment ? { mots: demande.mots } : {}) }, { moment: !!moment, v })} /></span>
                <span className="p-2 text-xs leading-tight">{m.nom}</span>
              </button>)}
            </div>
          </div>
          {vue.champs.map((c) => { const valeur = saisies[c.cle] ?? c.valeur; return c.choix
            ? <div key={c.cle}><p className="mb-1.5 text-sm font-medium">{c.nom}</p><div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={c.nom}>{c.choix.map((x) => <button key={x.id} type="button" role="radio" aria-checked={valeur === x.id} onClick={() => { setSaisies((q) => ({ ...q, [c.cle]: x.id })); changer({ mots: { ...ici.current.mots, [c.cle]: x.id } }); }} className={cx(CHOIX, valeur === x.id ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{x.nom}</button>)}</div></div>
            : <Field key={c.cle} label={c.nom} hint={c.aide}>{c.haut ? <Textarea autoGrow rows={2} value={valeur} maxLength={c.max} onChange={(x) => ecrire(c.cle, x.target.value)} data-champ={c.cle} /> : <Input value={valeur} maxLength={c.max} onChange={(x) => ecrire(c.cle, x.target.value)} data-champ={c.cle} />}</Field>; })}
          {lignes && <Prix lignes={lignes} onChange={(l) => { setLignes(l); changer({ lignes: l.filter((x) => x.nom.trim() && x.prix.trim()) }, true); }} onReprendre={() => changer({ lignes: null })} />}
          {!vide && vue.photo && <Photo photo={{ ...vue.photo, centre: centre ?? vue.photo.centre }} onChanger={() => setPhoto(vue.modele)} onCentre={(c) => { setCentre(c); changer({ photo: vue.photo!.id, centre: c }, true); }} />}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-4 text-sm">
            {sina && <button type="button" className="inline-flex min-h-10 items-center gap-1.5 font-medium underline underline-offset-4" onClick={() => offer({ projectId: id, text: t(`Relis les mots de mon imprimé « ${vue.nom} » et propose-moi mieux.`, `Reread the words on my print “${vue.nom}” and suggest something better.`) })}><MessageCircle className="size-4" aria-hidden />{t("Demander d'autres mots à SINA", "Ask SINA for other words")}</button>}
            {!moment && <button type="button" className="inline-flex min-h-10 items-center gap-1.5 text-muted underline underline-offset-4" onClick={remettre}><RotateCcw className="size-4" aria-hidden />{t("Remettre comme au départ", "Reset to the start")}</button>}
          </div>
        </div>
      </div>
      <MediaPicker open={photo !== null} onClose={() => setPhoto(null)} kinds={["image"]} title={t("Choisir la photo à imprimer", "Choose the photo to print")} onPick={([a]) => { if (a) { setCentre(null); changer({ modele: photo ?? vue.modele, photo: a.id, centre: { x: 0.5, y: 0.5 } }); } setPhoto(null); }} />
    </section>
  );
}

/**
 * Les prix à l'écran. Ceux qu'il est en train d'écrire restent les siens : la réponse ne rend que les lignes complètes, et la ligne qu'il venait
 * d'ajouter disparaissait avant qu'il ait écrit son prix. Sans changement de sa part, ou « Reprendre mes prix », ceux de sa fiche.
 */
export const lignesAMontrer = <T,>(aLEcran: T[] | null, siennes: T[] | null | undefined, rendues: T[] | null): T[] | null => (rendues && Array.isArray(siennes) ? aLEcran ?? rendues : rendues);

/** La vignette d'une mise en page ; quand il lui manque une photo, elle le dit au lieu d'une image cassée. */
function Vignette({ src }: { src: string }) {
  const [rate, setRate] = useState(false);
  useEffect(() => setRate(false), [src]);
  return rate ? <ImageIcon className="size-6 text-muted" aria-hidden /> : <img src={src} alt="" className="max-h-20 max-w-full object-contain" onError={() => setRate(true)} />;
}

/** Sa liste de prix : elle part de ses vrais prix ; ce qu'il change ici ne change que cet imprimé. */
function Prix({ lignes, onChange, onReprendre }: { lignes: { nom: string; prix: string }[]; onChange: (l: { nom: string; prix: string }[]) => void; onReprendre: () => void }) {
  const t = useT(), poser = (i: number, x: Partial<{ nom: string; prix: string }>) => onChange(lignes.map((l, k) => (k === i ? { ...l, ...x } : l)));
  return <div data-imprime-prix>
    <p className="text-sm font-medium">{t("Vos prix", "Your prices")}</p>
    <p className="mt-0.5 text-xs text-muted">{t("Repris de votre offre. Un changement ici ne touche que cette affichette.", "Taken from your offer. A change here only affects this sign.")}</p>
    <ul className="mt-2 grid gap-2">{lignes.map((l, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_2.5rem] items-center gap-2">
      <Input value={l.nom} maxLength={60} aria-label={t("Nom", "Name")} onChange={(x) => poser(i, { nom: x.target.value })} /><Input value={l.prix} maxLength={20} aria-label={t("Prix", "Price")} onChange={(x) => poser(i, { prix: x.target.value })} className="!px-3 text-right" />
      <button type="button" className="grid size-10 place-items-center rounded-full text-muted hover:bg-paper-2 hover:text-ink" aria-label={t(`Retirer ${l.nom || "cette ligne"}`, `Remove ${l.nom || "this line"}`)} onClick={() => onChange(lignes.filter((_, k) => k !== i))}><X className="size-4" /></button>
    </li>)}</ul>
    {lignes.some((l) => !l.nom.trim() !== !l.prix.trim()) && <p className="mt-2 text-xs text-warn" role="status">{t("Une ligne sans nom ou sans prix ne s'imprime pas.", "A line without a name or a price isn't printed.")}</p>}
    <div className="mt-2 flex flex-wrap gap-x-4">{lignes.length < 10 && <button type="button" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium" onClick={() => onChange([...lignes, { nom: "", prix: "" }])}><Plus className="size-4" aria-hidden />{t("Ajouter une ligne", "Add a line")}</button>}<button type="button" className="min-h-10 text-sm text-muted underline underline-offset-4" onClick={onReprendre}>{t("Reprendre mes prix", "Use my prices again")}</button></div>
  </div>;
}

/** Sa photo, et ce qui doit rester dans le cadre : il touche l'endroit, au doigt, à la souris ou aux flèches. */
function Photo({ photo, onChanger, onCentre }: { photo: { id: string; url: string; centre: { x: number; y: number } }; onChanger: () => void; onCentre: (c: { x: number; y: number }) => void }) {
  const t = useT(), [c, setC] = useState(photo.centre), tenu = useRef(false), borne = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
  useEffect(() => setC(photo.centre), [photo.id, photo.centre.x, photo.centre.y]);
  const viser = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = { x: borne((e.clientX - b.left) / b.width), y: borne((e.clientY - b.top) / b.height) }; setC(x); return x; };
  const clavier = (e: KeyboardEvent) => { const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key]; if (!d) return; e.preventDefault(); const x = { x: borne(c.x + d[0]), y: borne(c.y + d[1]) }; setC(x); onCentre(x); };
  return <div data-imprime-photo>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{t("La photo", "The photo")}</p><Button size="sm" variant="secondary" onClick={onChanger}>{t("Changer la photo", "Change the photo")}</Button></div>
    <div className="mt-2 grid place-items-center overflow-hidden rounded-2xl bg-paper-2">
      <div role="slider" tabIndex={0} aria-label={t("Ce qui reste dans le cadre : flèches pour déplacer", "What stays in the frame: arrows to move")} aria-valuenow={Math.round(c.x * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${Math.round(c.x * 100)} %, ${Math.round(c.y * 100)} %`} onKeyDown={clavier} className="relative cursor-crosshair touch-none"
        onPointerDown={(e) => { tenu.current = true; e.currentTarget.setPointerCapture(e.pointerId); viser(e); }} onPointerMove={(e) => { if (tenu.current) viser(e); }} onPointerUp={(e) => { if (!tenu.current) return; tenu.current = false; onCentre(viser(e)); }} onPointerCancel={() => { tenu.current = false; }}>
        <img src={photo.url} alt={t("La photo de votre imprimé", "Your print's photo")} draggable={false} className="block max-h-56 max-w-full" />
        <span aria-hidden className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_2px_rgba(0,0,0,.45)]" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }} />
      </div>
    </div>
    <p className="mt-1.5 text-xs text-muted">{t("Touchez ce qui doit rester au milieu du cadre.", "Touch what should stay in the middle of the frame.")}</p>
  </div>;
}
