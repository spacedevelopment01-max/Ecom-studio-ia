"use client";
/**
 * Écran « Marque » (lot 2) : la marque du client telle que SINA l'a créée. Un écran pour VOIR, télécharger et demander
 * un changement ; aucune création n'y est lancée ni payée (tout passe par SINA, qui annonce le prix avant).
 */
import { useEffect, useRef, useState } from "react";
import { Copy, Download, MessageCircle } from "lucide-react";
import { api, Button, Card, cx, Empty, Field, Input, Ligne, Spinner, Textarea, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { SectionTitle } from "./common";
import { useT } from "../i18n";
import { useAgentPanel } from "./agent-ui-context";
import type { BrandSheet, VueEnVrai } from "@/lib/syna-agent/brand-sheet";
import { EsquissesCards } from "./syna-thread";
import { Rate } from "./contenus-commun";
import { BrandPropagationCard } from "./brand-propagation-card";
import { copier, useEnCours } from "./publications-commun";

const ROLE: Record<string, { fr: string; en: string }> = {
  light: { fr: "Fond", en: "Background" }, dark: { fr: "Texte", en: "Text" }, primary: { fr: "Bouton", en: "Button" },
  secondary: { fr: "Surface", en: "Surface" }, accent: { fr: "Accent", en: "Accent" },
};
/**
 * Les couleurs remplissent toujours leur ligne, d'après la place de l'onglet et non de l'écran : toutes côte à côte quand elles tiennent, trois puis
 * deux sinon, deux par deux sur un téléphone. Jamais une case vide, jamais un bouton « Copier » coupé au bord.
 */
export const grilleDesCouleurs = (n: number) => cx("grid grid-cols-2 gap-3 @md:grid-cols-6", n > 6 ? "@2xl:grid-cols-4" : "@2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none");
export const caseDeCouleur = (i: number, n: number) => cx("overflow-hidden rounded-2xl border border-line @2xl:col-span-1", n % 2 === 1 && i === n - 1 && "col-span-2", n === 2 || n === 4 || (n === 5 && i > 2) ? "@md:col-span-3" : "@md:col-span-2");
/** Deux polices côte à côte si elles ont la place d'un vrai titre, l'une sous l'autre sinon. */
const POLICES = "grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))]";
/** Le bouton « Copier » d'un code (couleur, nom de police) : le texte part dans le presse-papiers, tel quel. */
export function BoutonCopier({ texte }: { texte: string }) {
  const t = useT(), toast = useToast();
  const [fait, setFait] = useState(false);
  return <button type="button" className="inline-flex h-auto min-h-7 items-center gap-1 whitespace-normal rounded-full border border-line px-2.5 py-1 text-xs" data-copier={texte}
    onClick={async () => { if (!(await copier(texte))) return toast("bad", t(`Copie impossible ici : sélectionnez « ${texte} » et copiez-le.`, `Couldn't copy here: select “${texte}” and copy it.`)); setFait(true); setTimeout(() => setFait(false), 1500); }}>
    <Copy className="size-3.5" />{fait ? t("Copié", "Copied") : t("Copier", "Copy")}
  </button>;
}

/**
 * La planche en vrai dans l'onglet Marque (25 novembre 2026) : la planche entière, « Tout télécharger », les huit versions
 * du logo (ni compact ni empilé) en PNG haute définition, chaque couleur avec son code et « Copier », les deux polices (nom à copier, fichier),
 * chaque image en haute définition, téléchargeable seule.
 */
export function PlancheEnVrai({ v, charte }: { v: VueEnVrai; charte?: { book: string; pages: number } | null }) {
  const t = useT();
  const faces = v.polices.filter((f) => /^[\w .-]+$/.test(f.famille) && /^[\w.-]+$/.test(f.fichier));
  const css = faces.map((f) => `@font-face{font-family:"SINA ${f.famille}";src:url(${f.url}) format("truetype");font-display:swap}`).join("");
  return <section className="space-y-6" data-brand-envrai>
    <style>{css}</style>
    <SectionTitle title={t("Votre planche de marque, en vrai", "Your brand board, full resolution")} action={<div className="flex flex-wrap gap-2"><a href={v.zip} className="inline-flex h-auto min-h-9 items-center gap-1.5 whitespace-normal rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper" data-brand-zip><Download className="size-4" />{t("Tout télécharger", "Download everything")}</a>{charte && <a href={charte.book} target="_blank" rel="noreferrer" className="inline-flex h-auto min-h-9 items-center gap-1.5 whitespace-normal rounded-full border border-line px-4 py-2 text-sm font-medium" data-brand-book><Download className="size-4" />{t(`Votre charte (PDF, ${charte.pages} pages)`, `Your guidelines (PDF, ${charte.pages} pages)`)}</a>}</div>} />
    {v.planche && <figure className="overflow-hidden rounded-2xl border border-line bg-card" data-brand-envrai-planche>
      <a href={v.planche.url} target="_blank" rel="noreferrer" className="block cursor-zoom-in"><img src={v.planche.url} width={v.planche.w} height={v.planche.h} alt={t("Votre planche de marque en vrai", "Your full-resolution brand board")} className="block h-auto w-full" loading="lazy" /></a>
      <figcaption className="flex flex-wrap gap-3 border-t border-line px-3 py-2 text-xs"><a href={v.planche.url} target="_blank" rel="noreferrer" className="underline">{t("Ouvrir en grand", "Open full size")}</a><a href={v.planche.download} className="inline-flex items-center gap-1 underline"><Download className="size-3.5" />{t("Télécharger", "Download")}</a></figcaption>
    </figure>}
    {!!v.sansFichier.length && <p className="text-xs text-muted">{t("Sans fichier en haute définition pour l'instant (l'aperçu de votre planche choisie garde leur case) :", "No high-definition file yet (the preview keeps their slot):")} {v.sansFichier.join(", ")}.</p>}
    <div>
      <SectionTitle title={t("Vos logos", "Your logos")}>{t("En PNG haute définition, sur fond transparent.", "High-definition PNG, transparent background.")}</SectionTitle>
      <div className="grid grid-cols-2 gap-3 @lg:grid-cols-4" data-brand-envrai-logos>
        {v.logos.map((l) => <figure key={l.version} className="overflow-hidden rounded-2xl border border-line">
          <div className="flex h-28 items-center justify-center bg-[repeating-conic-gradient(#f1f1f1_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-3"><img src={l.url} alt={l.label} className="max-h-full max-w-full object-contain" loading="lazy" /></div>
          <figcaption className="flex items-center justify-between gap-2 border-t border-line bg-card px-3 py-2 text-xs"><span>{l.label}</span><a href={l.download} className="underline" aria-label={`${t("Télécharger :", "Download:")} ${l.label}`}><Download className="size-3.5" /></a></figcaption>
        </figure>)}
      </div>
    </div>
    {!!v.couleurs.length && <div>
      <SectionTitle title={t("Vos couleurs", "Your colours")}>{v.changee ? t("Celles de votre marque aujourd'hui : copiez chaque code tel quel.", "Your brand's colours today: copy each code as is.") : t("Mesurées sur votre planche choisie : copiez chaque code tel quel.", "Measured on your chosen board: copy each code as is.")}</SectionTitle>
      <div className="@container"><div className={grilleDesCouleurs(v.couleurs.length)} data-brand-envrai-couleurs>
        {v.couleurs.map((c, i) => <div key={c.hex} className={caseDeCouleur(i, v.couleurs.length)}>
          <div className="h-20" style={{ background: c.hex }} />
          <div className="flex flex-wrap items-center justify-between gap-2 bg-card px-3 py-2 text-xs"><span><b>{c.nom}</b> <span className="font-mono">{c.hex}</span>{!!c.roles?.length && <span className="block text-muted" data-couleur-role>{c.roles.map((r) => t(ROLE[r].fr, ROLE[r].en)).join(" · ")}</span>}</span><BoutonCopier texte={c.hex} /></div>
        </div>)}
      </div></div>
    </div>}
    {!!v.polices.length && <div>
      <SectionTitle title={t("Vos polices", "Your fonts")} />
      <div className={POLICES} data-brand-envrai-polices>
        {v.polices.map((f) => <Card key={f.role} className="space-y-2 p-5">
          <p className="text-xs text-muted">{f.role === "titres" ? t("Pour vos titres", "For your headings") : t("Pour vos textes", "For your texts")}</p>
          <p className="text-3xl leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: `"SINA ${f.famille}"` }}>{f.famille}</p>
          {f.remplacee && f.lue && <p className="text-xs text-muted">{t(`La plus proche de « ${f.lue} », qui n'est pas dans le catalogue du Studio.`, `The closest to “${f.lue}”, which is not in the Studio catalogue.`)}</p>}
          <div className="flex flex-wrap items-center gap-3"><BoutonCopier texte={f.famille} /><a href={f.url} download={f.fichier} className="inline-flex items-center gap-1 text-xs underline"><Download className="size-3.5" />{t("Le fichier de la police", "The font file")}</a></div>
        </Card>)}
      </div>
    </div>}
    {/* Le nombre de colonnes suit la place de l'onglet : SINA à côté sur un petit ordinateur, trois grandes images valent mieux que quatre timbres. */}
    {!!v.images.length && <div className="@max-2xl:[&>[data-brand-envrai-images]]:columns-3 @max-lg:[&>[data-brand-envrai-images]]:columns-2">
      <SectionTitle title={t("Vos images en haute définition", "Your high-definition images")} />
      {/* Chaque vignette montre l'image entière, à sa vraie proportion (sa hauteur suit sa largeur) : rien n'est rogné, aucun
          cadre vide autour (26 novembre 2026, onglet Marque d'Écume). Les images se rangent en colonnes. */}
      <div className="columns-2 gap-3 md:columns-3 lg:columns-4" data-brand-envrai-images>
        {v.images.map((x) => <figure key={x.element} className="mb-3 break-inside-avoid overflow-hidden rounded-2xl border border-line" data-image-entiere={x.element}>
          <a href={x.url} target="_blank" rel="noreferrer" className="block"><img src={x.url} alt={x.label} {...(x.w && x.h ? { width: x.w, height: x.h } : {})} className="block h-auto w-full object-contain" loading="lazy" /></a>
          <figcaption className="flex items-center justify-between gap-2 border-t border-line bg-card px-3 py-2 text-xs"><span>{x.label}</span><a href={x.download} className="underline" aria-label={`${t("Télécharger :", "Download:")} ${x.label}`}><Download className="size-3.5" /></a></figcaption>
        </figure>)}
      </div>
    </div>}
  </section>;
}

/** Couleur de texte lisible sur une couleur de fond (clair ou foncé). */
function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#141414" : "#FFFFFF";
}

export default function TabMarque() {
  const { id } = useProject();
  const t = useT();
  const { setOpen: openSina } = useAgentPanel();
  const { data: s, reload, error: lecture } = useApi<BrandSheet>(`/api/projects/${id}/brand/sheet`);
  // Sa demande commencée l'attend quand il va voir un autre onglet et qu'il revient.
  const [{ ask = "" }, noter] = useEnCours<{ ask: string }>(`${id}:marque:demande`), setAsk = (v: string) => noter({ ask: v });
  const [sending, setSending] = useState(false), [sent, setSent] = useState(""), [error, setError] = useState("");
  // Tant que SINA travaille sur la marque, l'écran se relit seul.
  const moving = s?.stage === "proposed" || s?.stage === "chosen" || s?.stage === "finished";
  useEffect(() => { if (!moving) return; const h = setInterval(() => reload(), 6000); return () => clearInterval(h); }, [moving, reload]);
  if (!s) return lecture ? <Rate message={lecture} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;

  async function send() {
    if (!ask.trim()) return;
    setSending(true); setError("");
    try {
      const view = await api<{ conversationId: string }>("/api/syna/open", { body: { projectId: id } });
      await api(`/api/syna/${view.conversationId}`, { body: { requestId: crypto.randomUUID(), text: ask.trim(), attachmentIds: [] } });
      openSina(true);
      window.dispatchEvent(new CustomEvent("syna:refresh"));
      setSent(ask.trim()); setAsk("");
    } catch (e) { setError((e as Error).message); } finally { setSending(false); }
  }
  const talk = <Button icon={<MessageCircle className="size-4" />} onClick={() => openSina(true)}>{t("Parler à SINA", "Talk to SINA")}</Button>;
  // Les esquisses de logo, tant qu'aucune n'est choisie : le choix part à SINA, comme dans la conversation.
  async function choisir(text: string) {
    setSending(true); setError("");
    try {
      const view = await api<{ conversationId: string }>("/api/syna/open", { body: { projectId: id } });
      await api(`/api/syna/${view.conversationId}`, { body: { requestId: crypto.randomUUID(), text, attachmentIds: [] } });
      openSina(true); window.dispatchEvent(new CustomEvent("syna:refresh")); setSent(text);
    } catch (e) { setError((e as Error).message); } finally { setSending(false); }
  }
  const esquisses = s.esquisses ? <Card className="p-4" data-brand-esquisses><SectionTitle title={t("Les pistes de votre logo", "Your logo directions")} /><EsquissesCards esquisses={s.esquisses} busy={sending} onChoose={choisir} />{sent && <p className="mt-2 text-xs text-muted">{t("Envoyé à SINA :", "Sent to SINA:")} {sent}</p>}{error && <p className="mt-2 text-xs text-bad">{error}</p>}</Card> : null;
  if (esquisses && (s.stage === "none" || s.stage === "proposed")) return <div className="space-y-6">{esquisses}</div>;
  // Les planches de marque (nouveaux projets) : chacune seule, en entier, sans rien posé dessus ; la case du domaine dessous.
  const planches = s.planches?.length ? <section data-brand-planches>
    <SectionTitle title={s.stage === "proposed" ? t("Vos planches de marque", "Your brand boards") : t("Votre planche de marque", "Your brand board")}>{t("Chaque planche est une présentation de votre identité : votre marque finie et votre site garderont vos vraies informations.", "Each board is a presentation of your identity: your finished brand and your site will keep your real information.")}</SectionTitle>
    <div className="grid gap-4 @2xl:grid-cols-2">
      {s.planches.map((x) => <figure key={x.key} className="overflow-hidden rounded-2xl border border-line bg-card" data-brand-planche={x.key}>
        <a href={x.url} target="_blank" rel="noreferrer" className="block cursor-zoom-in" aria-label={t(`Agrandir la planche ${x.name}`, `Enlarge the ${x.name} board`)}><img src={x.url} width={x.w} height={x.h} alt={t(`Planche de marque ${x.name}`, `${x.name} brand board`)} className="block h-auto w-full" loading="lazy" /></a>
        <figcaption className="space-y-2 border-t border-line px-3 py-2 text-xs">
          <p>{x.caseDuDomaine}</p>
          <div className="flex flex-wrap gap-3"><a href={x.url} target="_blank" rel="noreferrer" className="underline">{t("Ouvrir en grand", "Open full size")}</a><a href={x.download} className="inline-flex items-center gap-1 underline"><Download className="size-3.5" />{t("Télécharger", "Download")}</a></div>
          {s.stage === "proposed" && s.planches.length >= 2 && <Button size="sm" disabled={sending} onClick={() => choisir(t(`Je choisis l'identité ${x.key}.`, `I choose identity ${x.key}.`))}>{t(`Choisir ${x.name}`, `Choose ${x.name}`)}</Button>}
        </figcaption>
      </figure>)}
    </div>
    {sent && <p className="mt-2 text-xs text-muted">{t("Envoyé à SINA :", "Sent to SINA:")} {sent}</p>}{error && <p className="mt-2 text-xs text-bad">{error}</p>}
  </section> : null;
  if (planches && s.stage === "proposed") return <div className="@container space-y-6">{planches}</div>;

  if (s.stage === "none") return <Empty title={t("Votre marque se crée avec SINA", "Your brand is created with SINA")} action={talk}>{t("Elle étudie votre marché, cherche l'idée et le nom, puis vous montre vos identités en planches de marque. Vous choisissez, elle finit votre marque : votre logo, vos couleurs, vos polices, votre charte.", "She studies your market, looks for the idea and the name, then shows you your identities as brand boards. You choose, she finishes your brand: logo, colours, fonts, guidelines.")}</Empty>;
  if (s.stage === "proposed") return <Empty title={t("Vos identités vous attendent", "Your identities are waiting")} action={talk}>{t("SINA vous a montré vos identités en planches de marque. Choisissez celle que vous préférez dans la conversation : elle finit votre marque juste après.", "SINA showed you your identities as brand boards. Choose your favourite in the conversation: she finishes your brand right after.")}</Empty>;

  const light = s.colors.find((c) => c.role === "light")?.hex ?? "#FFFFFF", dark = s.colors.find((c) => c.role === "dark")?.hex ?? "#141414";
  const faces = [s.fonts.heading, s.fonts.body].filter((f): f is NonNullable<typeof f> => !!f && /^[\w .-]+$/.test(f.family) && /^[\w.-]+$/.test(f.file));
  const css = faces.map((f) => `@font-face{font-family:"SINA ${f.family}";src:url(/api/syna/fonts/${f.file}) format("truetype");font-weight:${Number(f.weight) || 400};font-display:swap}`).join("");
  const head = s.fonts.heading ? `"SINA ${s.fonts.heading.family}", serif` : "serif", body = s.fonts.body ? `"SINA ${s.fonts.body.family}", sans-serif` : "sans-serif";
  const shots = [s.images.object, s.images.signs, ...s.images.posts].filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <div className="@container space-y-6" data-brand-sheet={s.stage}>
      <style>{css}</style>
      {s.stage === "existing" && esquisses}
      {/* La marque, sur ses propres couleurs : son logo, sa signature, sa grande scène. */}
      <section className="overflow-hidden rounded-3xl border border-line" style={{ background: light, color: dark }} data-brand-head>
        <div className={cx("grid items-stretch gap-0", s.images.hero && "@2xl:grid-cols-2")}>
          <div className={cx("flex justify-center gap-3 p-6 sm:p-10", s.images.hero || !s.logo ? "flex-col" : "flex-col @2xl:flex-row @2xl:items-center @2xl:justify-start @2xl:gap-10")}>
            {s.logo
              ? <span className="inline-flex w-fit max-w-full shrink-0 rounded-2xl bg-white p-4"><img src={s.logo} alt={s.name ?? t("Votre logo", "Your logo")} className="max-h-36 w-auto max-w-full object-contain" data-brand-logo /></span>
              : <p className="text-5xl leading-none [overflow-wrap:anywhere]" style={{ fontFamily: head, fontWeight: s.fonts.heading?.weight ?? 700 }}>{s.name}</p>}
            <div className="flex min-w-0 flex-col gap-3">
            {s.logo && s.name && <p className="text-2xl leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: head, fontWeight: s.fonts.heading?.weight ?? 700 }}>{s.name}</p>}
            {s.descriptor && <p className="text-xs uppercase tracking-[.14em] opacity-70">{s.descriptor}</p>}
            {s.slogan && <p className="text-xl leading-snug" style={{ fontFamily: head, fontWeight: s.fonts.heading?.weight ?? 700 }} data-brand-slogan>{s.slogan}</p>}
            {s.promise && <p className="max-w-prose text-sm leading-relaxed opacity-85" style={{ fontFamily: body }}>{s.promise}</p>}
            {s.stage === "existing" ? <p className="text-xs opacity-75" data-brand-existante>{s.logo
              ? t("Votre marque, telle qu'elle est enregistrée dans le Studio. Vous pouvez tout y changer, plus bas.", "Your brand, as it is saved in the Studio. You can change everything below.")
              : t("Votre marque, telle qu'elle est enregistrée dans le Studio. Il lui manque un logo : SINA peut vous en proposer, elle annonce le prix avant.", "Your brand, as it is saved in the Studio. It has no logo yet: SINA can suggest some, and tells you the price first.")}</p>
              : s.stage === "validated" ? <p className="text-xs font-semibold">✓ {t("Marque validée", "Brand validated")}</p>
              : s.stage === "chosen" ? <p className="text-xs opacity-75">{t("SINA finit votre marque : votre logo, l'objet qui le porte, vos signes, vos premières publications et votre charte arrivent ici.", "SINA is finishing your brand: your logo, the object carrying it, your signs, your first posts and your guidelines will appear here.")}</p>
                : <p className="text-xs opacity-75">{t("Votre marque est prête : regardez-la, puis validez-la avec SINA.", "Your brand is ready: have a look, then validate it with SINA.")}</p>}
            </div>
          </div>
          {s.images.hero && <div className="min-h-56 @2xl:min-h-0"><img src={s.images.hero.url} alt={t("La scène de votre marque", "Your brand's scene")} className="h-full w-full object-cover" data-brand-hero /></div>}
        </div>
      </section>

      {/* Un nom, un logo ou une couleur a changé : ce qui porte encore l'ancien, avec la liste avant d'agir. */}
      <BrandPropagationCard />
      {s.vieuxLogo && <Card className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm" data-brand-vieux-nom>
        <p className="min-w-0 flex-1 basis-64">{t(`Votre logo et votre planche portent encore « ${s.vieuxLogo.ecrit} » : ce sont des images. SINA peut les refaire avec « ${s.vieuxLogo.nom} », en gardant la même idée ; elle annonce le prix avant.`, `Your logo and board still carry “${s.vieuxLogo.ecrit}”: they are images. SINA can redo them with “${s.vieuxLogo.nom}”, keeping the same idea; she tells you the price first.`)}</p>
        <Button variant="secondary" loading={sending} onClick={() => choisir(t(`Ma marque s'appelle maintenant « ${s.vieuxLogo!.nom} ». Refais mon logo avec ce nom, en gardant la même idée. Dis-moi d'abord ce que ça coûte.`, `My brand is now called “${s.vieuxLogo!.nom}”. Redo my logo with this name, keeping the same idea. Tell me the cost first.`))}>{t("Demander à SINA", "Ask SINA")}</Button>
        {error && <p role="alert" className="basis-full text-xs text-bad">{error}</p>}
      </Card>}

      {s.enVrai ? <PlancheEnVrai v={s.enVrai} charte={s.kit?.book ? { book: s.kit.book, pages: s.kit.pages } : null} /> : planches}

      {!!s.issues.length && <Card className="border-amber-400 p-4 text-sm" data-brand-issues><p className="font-semibold">{t("Ce que SINA n'a pas pu réussir", "What SINA could not get right")}</p><ul className="mt-1 list-disc pl-5">{s.issues.map((l, i) => <li key={i}>{l}</li>)}</ul></Card>}

      {!s.enVrai && !!s.colors.length && <section>
        <SectionTitle title={t("Vos couleurs", "Your colours")} />
        <div className="@container"><div className={grilleDesCouleurs(s.colors.length)} data-brand-colors>
          {s.colors.map((c, i) => <div key={c.role} className={caseDeCouleur(i, s.colors.length)}>
            <div className="flex h-24 items-end p-3 text-sm font-semibold" style={{ background: c.hex, color: inkOn(c.hex) }}>{t(ROLE[c.role].fr, ROLE[c.role].en)}</div>
            <p className="flex flex-wrap items-center justify-between gap-2 bg-card px-3 py-2 font-mono text-xs uppercase">{c.hex}<BoutonCopier texte={c.hex} /></p>
          </div>)}
        </div></div>
      </section>}

      {!s.enVrai && (s.fonts.heading || s.fonts.body) && <section>
        <SectionTitle title={t("Vos polices", "Your fonts")} />
        <div className={POLICES} data-brand-fonts>
          {s.fonts.heading && <Card className="p-5"><p className="text-xs text-muted">{t("Pour vos titres", "For your headings")} · {s.fonts.heading.family}</p><p className="mt-2 text-3xl leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: head, fontWeight: s.fonts.heading.weight }}>{s.slogan ?? s.name}</p><LigneDePolice f={s.fonts.heading} /></Card>}
          {s.fonts.body && <Card className="p-5"><p className="text-xs text-muted">{t("Pour vos textes", "For your texts")} · {s.fonts.body.family}</p><p className="mt-2 text-base leading-relaxed" style={{ fontFamily: body }}>{s.promise ?? s.slogan ?? s.name}</p><LigneDePolice f={s.fonts.body} /></Card>}
        </div>
      </section>}

      {(!!s.tone.length || !!s.lines.length) && <section>
        <SectionTitle title={t("Votre voix", "Your voice")} />
        <Card className="space-y-3 p-5 text-sm" data-brand-voice>
          {!!s.tone.length && <p><b>{t("Son ton\u00a0:", "Its tone:")}</b> {s.tone.join(", ")}.</p>}
          {!!s.houseWords.length && <p><b>{t("Ses mots\u00a0:", "Its words:")}</b> {s.houseWords.join(", ")}.</p>}
          {!!s.bannedWords.length && <p><b>{t("Jamais\u00a0:", "Never:")}</b> {s.bannedWords.join(", ")}.</p>}
          {!!s.lines.length && <div className="flex flex-wrap gap-2 pt-1">{s.lines.map((l, i) => <span key={i} className="rounded-full border border-line px-3 py-1.5" style={{ fontFamily: head }}>{l}</span>)}</div>}
        </Card>
      </section>}

      {!!shots.length && <section>
        <SectionTitle title={t("Votre marque en situation", "Your brand in real life")} />
        <div className={cx("grid grid-cols-2 gap-3", shots.length === 4 ? "@4xl:grid-cols-4" : "@lg:grid-cols-3")} data-brand-shots>
          {shots.map((x, i) => <a key={i} href={x.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-line"><img src={x.url} alt="" className="h-full w-full object-cover" loading="lazy" /></a>)}
        </div>
      </section>}

      {!s.enVrai && s.kit && <section>
        <SectionTitle title={t("Votre charte et vos fichiers", "Your guidelines and files")} action={s.kit.book ? <a href={s.kit.book} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-paper" data-brand-book><Download className="size-4" />{t(`Votre charte (PDF, ${s.kit.pages} pages)`, `Your guidelines (PDF, ${s.kit.pages} pages)`)}</a> : undefined} />
        <div className="grid grid-cols-2 gap-3 @xl:grid-cols-4" data-brand-kit>
          {s.kit.items.map((x) => <figure key={x.key} className="overflow-hidden rounded-2xl border border-line">
            <div className="flex h-28 items-center justify-center p-3" style={{ background: x.dark ? dark : "#FFFFFF" }}>{x.downloadHref && x.key !== "svg" && !/\.(png|jpe?g|webp|svg)/i.test(x.href) ? <Download className="size-6 opacity-50" /> : <img src={x.href} alt={x.label} className="max-h-full max-w-full object-contain" loading="lazy" />}</div>
            <figcaption className="flex items-center justify-between gap-2 border-t border-line bg-card px-3 py-2 text-xs"><span>{x.label}</span><a href={x.downloadHref ?? x.href} target="_blank" rel="noreferrer" className="underline" aria-label={`${t("Télécharger :", "Download:")} ${x.label}`}><Download className="size-3.5" /></a></figcaption>
          </figure>)}
        </div>
      </section>}

      {!!s.toProve.length && <section>
        <SectionTitle title={t("Ce qui reste à prouver", "What is still to prove")}>{t("SINA ne l'écrira jamais comme un fait sans votre accord.", "SINA will never write it as a fact without your agreement.")}</SectionTitle>
        <Card className="p-5 text-sm"><ul className="list-disc space-y-1 pl-5">{s.toProve.map((l, i) => <li key={i}>{l}</li>)}</ul></Card>
      </section>}

      <section>
        <SectionTitle title={t("Vous voulez changer quelque chose ?", "Want to change something?")}>{t("Dites-le à SINA avec vos mots. Si c'est payant, elle vous annonce le prix avant.", "Tell SINA in your own words. If it costs something, she tells you the price first.")}</SectionTitle>
        {!(s as { enConstruction?: boolean }).enConstruction && <NomEtPhrase nom={s.name ?? ""} phrase={s.slogan ?? ""} apres={reload} />}
        <Card className="space-y-3 p-5" data-brand-ask>
          <div className="flex flex-wrap gap-2">{[
            // Pendant la construction, le nom et la phrase se changent aussi avec SINA : elle tient les images à jour en même temps.
            ...((s as { enConstruction?: boolean }).enConstruction ? [[t("Changer le nom ou la phrase", "Change the name or tagline"), t("Je voudrais changer le nom ou la phrase de ma marque : ", "I'd like to change my brand's name or tagline: ")]] : []),
            [t("Changer une couleur", "Change a colour"), t("Je voudrais changer une couleur de ma marque : ", "I'd like to change one of my brand's colours: ")],
            s.logo ? [t("Changer le logo", "Change the logo"), t("Je voudrais un autre logo : ", "I'd like another logo: ")] : [t("Créer mon logo", "Create my logo"), t("Je voudrais un logo pour ma marque. Dis-moi d'abord ce que ça coûte. ", "I'd like a logo for my brand. Tell me the cost first. ")],
            [t("Changer la police", "Change the font"), t("Je voudrais une autre police pour mes titres : ", "I'd like another font for my headings: ")],
          ].map(([l, x], _, toutes) => <button key={l} type="button" className="min-h-9 rounded-full border border-line px-3.5 text-sm hover:border-ink" onClick={() => { setAsk(ajouterLaPhrase(ask, x, toutes.map((y) => y[1]))); document.getElementById("marque-demande")?.focus(); }}>{l}</button>)}</div>
          <Textarea id="marque-demande" rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={t("Par exemple : « Je voudrais un logo plus simple », « Refais la troisième publication avec plus de couleur »…", "For example: \"I'd like a simpler logo\", \"Redo the third post with more colour\"…")} />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={send} loading={sending} disabled={!ask.trim()} icon={<MessageCircle className="size-4" />}>{t("Demander à SINA", "Ask SINA")}</Button>
            {sent && <p className="text-xs text-muted">{t("Envoyé à SINA : elle vous répond dans la conversation.", "Sent to SINA: she answers in the conversation.")}</p>}
            {error && <p className="text-xs text-bad">{error}</p>}
          </div>
        </Card>
      </section>
    </div>
  );
}

/** Une phrase toute prête n'efface jamais ce qu'il a déjà écrit : elle remplace une autre phrase toute prête, sinon elle se pose à la suite. */
export function ajouterLaPhrase(ecrit: string, phrase: string, toutes: string[]): string {
  if (!ecrit.trim() || toutes.some((x) => x.trim() === ecrit.trim())) return phrase;
  return ecrit.includes(phrase.trim()) ? ecrit : `${ecrit.trimEnd()}\n${phrase}`;
}

function LigneDePolice({ f }: { f: { family: string; file: string } }) {
  const t = useT();
  return <div className="mt-3 flex flex-wrap items-center gap-3"><BoutonCopier texte={f.family} />{/^[\w.-]+$/.test(f.file) && <a href={`/api/syna/fonts/${f.file}`} download={f.file} className="inline-flex items-center gap-1 text-xs underline"><Download className="size-3.5" />{t("Le fichier de la police", "The font file")}</a>}</div>;
}

/** Le nom et la phrase se changent ici, gratuitement ; la bande « Vous avez changé » dit ensuite où l'ancien est encore écrit (corriger-partout.tsx). */
function NomEtPhrase({ nom, phrase, apres }: { nom: string; phrase: string; apres: () => unknown }) {
  const { id, reload } = useProject();
  const t = useT();
  const toast = useToast();
  const [n, setN] = useState(nom), [p, setP] = useState(phrase), [busy, setBusy] = useState(false);
  // Un champ qu'il n'a pas touché suit la marque ; un champ qu'il est en train d'écrire reste le sien (l'autre vient d'être enregistré, ou SINA l'a changé).
  const lu = useRef({ nom, phrase });
  useEffect(() => {
    const avant = lu.current; lu.current = { nom, phrase };
    setN((x) => (x.trim() === avant.nom.trim() ? nom : x)); setP((x) => (x.trim() === avant.phrase.trim() ? phrase : x));
  }, [nom, phrase]);
  const change = !!n.trim() && (n.trim() !== nom.trim() || p.trim() !== phrase.trim());
  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      await api(`/api/projects/${id}/brand`, { method: "PATCH", body: { ...(n.trim() !== nom.trim() ? { name: n.trim() } : {}), ...(p.trim() !== phrase.trim() ? { tagline: p.trim() } : {}) } });
      toast("ok", t("C'est enregistré.", "Saved."));
      await apres(); reload();
    } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Card className="mb-3 grid gap-3 p-5" data-brand-nom>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Le nom de votre marque", "Your brand's name")} error={n.trim() ? null : t("Écrivez un nom : votre marque en garde toujours un.", "Write a name: your brand always keeps one.")}><Input value={n} maxLength={80} onChange={(e) => setN(e.target.value)} /></Field>
        <Field label={t("Votre phrase", "Your line")}><Ligne value={p} maxLength={140} onChange={(e) => setP(e.target.value)} /></Field>
      </div>
      {n.trim() !== nom.trim() && !!n.trim() && <p className="text-sm text-muted">{t("Votre logo et votre planche portent l'ancien nom : ce sont des images, SINA devra les refaire. Vérifiez aussi que l'adresse Internet du nouveau nom est libre.", "Your logo and board carry the old name: they are images SINA will need to redo. Also check the web address for the new name is free.")}</p>}
      {!!phrase.trim() && !p.trim() && <p className="text-sm text-muted">{t("Votre marque n'aura plus de phrase. Si votre site la montre, elle y reste : demandez à SINA de l'enlever.", "Your brand will have no line. If your site shows it, it stays there: ask SINA to remove it.")}</p>}
      <div className="flex flex-wrap items-center gap-3"><Button loading={busy} disabled={!change} onClick={save}>{t("Enregistrer", "Save")}</Button></div>
    </Card>
  );
}
