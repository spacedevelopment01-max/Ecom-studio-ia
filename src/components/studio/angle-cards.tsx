"use client";
/**
 * Les trois angles de SINA (lot 3) : un sûr, un d'émotion, un audacieux. Un angle vise un type de client. Chaque carte montre ce client (son envie, son besoin), l'accroche, la scène (qui,
 * quand, avant, après), le haut du site en mots, une publication d'exemple, les paroles d'acheteurs qui l'ont inspirée
 * et les informations à confirmer. Le client en choisit UN. Montrées dans le fil de SINA et sur l'écran « Angles ».
 */
import { Check, ChevronDown, Heart, KeyRound, Megaphone, Users } from "lucide-react";
import { Button, cx } from "../ui";
import { useT } from "../i18n";
import { contrast, mix } from "@/lib/color";
import { conditionsDeLaCarte, insecables, lignesDeLaCarte, sansMarques, type CarteDeLaStrategie, type LigneDeLaCarte } from "@/lib/syna-agent/angles-v2/carte";
import type { MarqueDesCartes } from "@/lib/syna-agent/angles";

export type Angles = {
  list: { id: string; title: string; audience: string; message: string; emotion: string; why?: string; show?: string; proofsToConfirm: string[]; doubt?: string;
    client?: { name: string; who: string; wants: string; needs: string }; showcase?: string; featured?: string; argument?: string;
    person?: string; moment?: string; before?: string; after?: string; promise?: string; site?: { title: string; text: string; button: string }; post?: { title: string; text: string }; quotes?: { text: string; url: string }[];
    strategie?: { titre: string; clientele: string; psychologie: string; pourquoi: string; emotion: string; positionnement: string; signature: string; accroche: string; campagne: string; conditions: string[]; carte?: Partial<CarteDeLaStrategie> } }[];
  /** Méthode retenue (28 novembre 2026) : la stratégie globale de chaque carte, mot pour mot, et ses conditions. */
  methode?: "v2";
  /** La marque du client : les cartes de la méthode retenue prennent sa palette et ses polices. */
  marque?: MarqueDesCartes | null;
  roles?: Record<string, "sur" | "emotion" | "audacieux">; recommendedId: string | null; recommendation?: string; clients?: { why: string; others: string[] } | null; quoteCount?: number; sourceCount: number; chosen: string | null;
};

const ROLE_LABEL = { sur: ["L'angle sûr", "The safe angle"], emotion: ["L'angle d'émotion", "The emotional angle"], audacieux: ["L'angle audacieux", "The bold angle"] } as const;
const ROLE_BAND = { sur: "#43644A", emotion: "#9C3343", audacieux: "#2F3B6B" } as const;
/**
 * Étape des angles : les trois angles (un sûr, un d'émotion, un audacieux). Chaque carte montre l'accroche, la scène
 * (qui, quand, avant, après), le haut du site en mots, une publication d'exemple, les paroles d'acheteurs qui l'ont
 * inspirée et les informations à confirmer. Le client en choisit UN.
 */
/**
 * Les couleurs d'une carte, prises dans la marque du client : le haut sur sa couleur sombre, le texte clair ; le corps sur
 * sa couleur claire adoucie ; le bouton et les icônes sur sa couleur principale quand elle se lit bien, sinon sa sombre.
 * Chaque paire est contrôlée au contraste (texte 4,5 au moins, icône 3 au moins).
 */
export function couleursDeLaCarte(m: MarqueDesCartes | null | undefined) {
  const c = m?.couleurs ?? {};
  const sombre = c.dark ?? "#1F2933", clairBrut = c.light ?? "#F7F6F2";
  const clair = contrast(sombre, clairBrut) >= 4.5 ? clairBrut : "#FFFFFF";
  const corps = mix(clair, "#FFFFFF", 0.55), encre = contrast(sombre, corps) >= 7 ? sombre : "#141414";
  const lisibleSur = (fond: string) => (contrast(fond, "#FFFFFF") >= contrast(fond, sombre) ? "#FFFFFF" : sombre);
  const candidats = [c.primary, sombre].filter((x): x is string => !!x);
  const bouton = candidats.find((x) => contrast(x, lisibleSur(x)) >= 4.5) ?? sombre;
  const icone = [c.primary, c.accent, sombre].find((x) => !!x && contrast(x, corps) >= 3) ?? encre;
  const filet = [c.primary, c.secondary, c.accent].find((x) => !!x && contrast(x, sombre) >= 2) ?? clair;
  return { sombre, clair, corps, encre, bouton, texteDuBouton: lisibleSur(bouton), icone, filet, doux: mix(corps, icone, 0.09), bord: mix(corps, sombre, 0.14) };
}

const LIGNES: { cle: LigneDeLaCarte; icone: typeof Users; fr: string; en: string }[] = [
  { cle: "pourQui", icone: Users, fr: "Pour qui", en: "Who it's for" },
  { cle: "ceQuiLesDecide", icone: KeyRound, fr: "Ce qui les décide", en: "What makes them buy" },
  { cle: "ceQuIlsRessentiront", icone: Heart, fr: "Ce qu'ils ressentiront", en: "What they will feel" },
  { cle: "ideeDeCampagne", icone: Megaphone, fr: "Une idée de campagne", en: "A campaign idea" },
];
const DETAIL: { cle: "clientele" | "psychologie" | "pourquoi" | "emotion" | "positionnement" | "campagne"; fr: string; en: string }[] = [
  { cle: "clientele", fr: "La clientèle", en: "The customers" }, { cle: "psychologie", fr: "Ce qui la pousse à acheter", en: "What drives them to buy" },
  { cle: "pourquoi", fr: "Pourquoi ta marque", en: "Why your brand" }, { cle: "emotion", fr: "L'émotion", en: "The emotion" },
  { cle: "positionnement", fr: "Comment ta marque se place", en: "Where your brand stands" }, { cle: "campagne", fr: "La campagne", en: "The campaign" },
];
/** Le nom de l'angle (« L'allure ») et sa suite (« La pièce qui fait la tenue »), quand le créatif les sépare d'un tiret. */
export function nomDeLAngle(titre: string): { nom: string; suite: string } {
  const t = sansMarques(titre), m = /^(.{2,60}?)\s+[—–-]\s+(.+)$/.exec(t);
  return m ? { nom: m[1].trim(), suite: m[2].trim() } : { nom: t, suite: "" };
}
const policeSure =(f?: { family: string; file: string } | null) => !!f && /^[\w .-]+$/.test(f.family) && /^[\w.-]+$/.test(f.file);

/**
 * Les trois stratégies de la méthode retenue (28 novembre 2026), dans une carte qui se lit en dix secondes (29 novembre 2026,
 * ses mots : « Ça doit être plus facile à lire et à comprendre et plus jolie dans l'ergonomie ») : en haut, en grand, le nom
 * de l'angle et l'accroche dans la typographie et les couleurs de SA marque, puis la signature ; quatre lignes courtes avec
 * leur icône ; le détail complet replié ; trois conditions au plus dans un encadré doux ; un vrai bouton, jamais coupé.
 * Aucune marque de mise en forme n'est montrée. Aucun rôle imposé, aucune recommandation : le client en choisit une.
 */
function StrategyCards({ angles, busy, onChoose, onChange }: { angles: Angles; busy: boolean; onChoose: (title: string) => void; onChange?: (title: string) => void }) {
  const t = useT();
  // Dans la conversation, SINA tutoie ; dans l'onglet « Angles » (où l'on peut en changer), le Studio vouvoie comme partout.
  const ecran = !!onChange;
  const k = couleursDeLaCarte(angles.marque);
  const titres = angles.marque?.titres, textes = angles.marque?.textes;
  const faces = [titres, textes].filter(policeSure) as { family: string; file: string; weight: number }[];
  const css = faces.map((f) => `@font-face{font-family:"SINA ${f.family}";src:url(/api/syna/fonts/${f.file}) format("truetype");font-weight:${Number(f.weight) || 400};font-display:swap}`).join("");
  const policeTitres = policeSure(titres) ? `"SINA ${titres!.family}", ui-serif, Georgia, serif` : undefined;
  const policeTextes = policeSure(textes) ? `"SINA ${textes!.family}", ui-sans-serif, system-ui, sans-serif` : undefined;
  return (
    <div className="@container mt-2 space-y-3" data-syna-angles data-angles-methode="v2">
      {!!css && <style>{css}</style>}
      <p className="max-w-3xl text-sm leading-relaxed text-ink/80">{angles.chosen
        ? ecran ? t("Votre site, vos publications et vos publicités se construisent autour de l'angle que vous avez choisi. Les autres restent en réserve.", "Your website, your posts and your ads are built around the angle you picked. The others stay in reserve.")
          : t("Ton site, tes publications et tes publicités se construisent autour de l'angle que tu as choisi. Les autres restent en réserve.", "Your website, your posts and your ads are built around the angle you picked. The others stay in reserve.")
        : ecran ? t("Trois façons de vendre votre marque, chacune à une clientèle différente. Votre marque et votre offre restent les mêmes. Choisissez celle que vous voulez suivre : votre site, vos publications et vos publicités se construiront autour.", "Three ways to sell your brand, each to a different group of customers. Your brand and your offer stay the same. Pick the one you want to follow: your website, your posts and your ads will be built around it.")
          : t("Trois façons de vendre ta marque, chacune à une clientèle différente. Ta marque et ton offre restent les mêmes. Choisis celle que tu veux suivre : ton site, tes publications et tes publicités se construiront autour.", "Three ways to sell your brand, each to a different group of customers. Your brand and your offer stay the same. Pick the one you want to follow: your website, your posts and your ads will be built around it.")}</p>
      <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-3 @4xl:gap-5" data-angles-grille>
        {angles.list.map((a) => {
          const s = a.strategie, mine = angles.chosen === a.id;
          if (!s) return null;
          const { lignes } = lignesDeLaCarte(s);
          const conditions = conditionsDeLaCarte(s.conditions);
          // Un angle en réserve est pâli ; son bouton, lui, garde sa force : pâli, il paraissait éteint.
          const reserve = !!angles.chosen && !mine && "opacity-60";
          return (
            <article key={a.id} className="flex h-full min-w-0 flex-col rounded-[22px] border"
              style={{ background: k.corps, color: k.encre, borderColor: mine ? k.bouton : k.bord, boxShadow: mine ? `0 0 0 2px ${k.bouton}` : undefined, fontFamily: policeTextes }} data-angle={a.id}>
              <header className={cx("rounded-t-[21px] px-5 pb-6 pt-5 @4xl:px-6", reserve)} style={{ background: k.sombre, color: k.clair }}>
                <h4 className="[overflow-wrap:anywhere]" data-angle-titre>
                  <span className="block text-[1.75rem] leading-[1.1]" style={{ fontFamily: policeTitres, fontWeight: titres?.weight ?? 700 }}>{nomDeLAngle(s.titre).nom}</span>
                  {!!nomDeLAngle(s.titre).suite && <span className="mt-1.5 block text-[1rem] font-normal leading-snug opacity-85">{nomDeLAngle(s.titre).suite}</span>}
                </h4>
                <span aria-hidden className="mt-4 block h-[3px] w-10 rounded-full" style={{ background: k.filet }} />
                <p className="mt-4 text-[1.625rem] leading-[1.18] [overflow-wrap:anywhere]" style={{ fontFamily: policeTitres, fontWeight: titres?.weight ?? 700 }} data-angle-hook>{insecables(sansMarques(s.accroche))}</p>
                {!!s.signature && <p className="mt-4 text-[0.95rem] leading-snug opacity-90 [overflow-wrap:anywhere]" data-angle-signature>{insecables(sansMarques(s.signature))}</p>}
              </header>
              <div className="flex flex-1 flex-col gap-5 px-5 pb-5 pt-5 @4xl:px-6">
                <dl className={cx("space-y-4", reserve)} data-angle-lignes>
                  {LIGNES.map(({ cle, icone: Icone, fr, en }) => lignes[cle] ? (
                    <div key={cle} className="flex gap-3" data-angle-ligne={cle}>
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full" style={{ background: k.doux, color: k.icone }}><Icone className="size-4" aria-hidden strokeWidth={2} /></span>
                      <div className="min-w-0">
                        <dt className="text-[0.8125rem] font-semibold leading-tight opacity-80">{t(fr, en)}</dt>
                        <dd className="mt-1 text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{insecables(lignes[cle])}</dd>
                      </div>
                    </div>
                  ) : null)}
                </dl>
                {!!conditions.length && <aside className={cx("rounded-2xl px-4 py-3.5", reserve)} style={{ background: k.doux }} data-angle-conditions>
                  <p className="text-[0.875rem] font-semibold">{t("Avant de lancer cet angle", "Before you launch this angle")}</p>
                  <ul className="mt-2 space-y-2 text-[0.875rem] leading-snug">{conditions.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-[0.45em] size-1.5 shrink-0 rounded-full" style={{ background: k.icone }} /><span className="min-w-0 [overflow-wrap:anywhere]">{insecables(x)}</span></li>)}</ul>
                </aside>}
                <details className={cx("group", reserve)} data-angle-detail>
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl text-[0.9375rem] font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden" style={{ color: k.encre }}>
                    <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                    <span className="group-open:hidden">{t("Voir le détail", "See the details")}</span><span className="hidden group-open:inline">{t("Masquer le détail", "Hide the details")}</span>
                  </summary>
                  <div className="mt-3 space-y-5 border-t pt-4" style={{ borderColor: k.bord }}>
                    {DETAIL.map(({ cle, fr, en }) => s[cle] ? <section key={cle}>
                      <h5 className="text-[0.875rem] font-semibold" style={{ fontFamily: policeTitres }}>{t(ecran ? fr.replace("ta marque", "votre marque") : fr, en)}</h5>
                      <p className="mt-1.5 text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere]">{insecables(sansMarques(s[cle]))}</p>
                    </section> : null)}
                  </div>
                </details>
                {/* Le bouton : hauteur libre, retour à la ligne, dans un cadre qui ne rogne rien (jamais un bouton coupé). */}
                <div className="mt-auto pt-1" data-angle-pied>
                  {angles.chosen
                    ? (mine && <p className="flex items-center gap-2 text-[0.9375rem] font-semibold" style={{ color: k.icone }}><Check className="size-5" aria-hidden />{ecran ? t("Votre angle", "Your angle") : t("Ton angle", "Your angle")}</p>)
                      || (!mine && onChange && <button type="button" disabled={busy} onClick={() => onChange(s.titre)} data-angle-changer={a.id} className={BOUTON_CHOISIR} style={{ background: "transparent", color: k.encre, boxShadow: `inset 0 0 0 1.5px ${k.encre}` }}>{t("Prendre plutôt celui-ci", "Take this one instead")}</button>)
                    : <button type="button" disabled={busy} onClick={() => onChoose(s.titre)} data-angle-pick={a.id}
                      className={BOUTON_CHOISIR} style={{ background: k.bouton, color: k.texteDuBouton, fontFamily: policeTitres, boxShadow: `0 6px 16px -8px ${k.bouton}` }}>{t("Choisir cet angle", "Pick this angle")}</button>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
/** Le bouton « Choisir cet angle » : toute la largeur, hauteur minimale sans hauteur fixe, retour à la ligne permis. */
export const BOUTON_CHOISIR = "inline-flex min-h-12 w-full items-center justify-center whitespace-normal rounded-full px-5 py-3 text-center text-base font-semibold leading-tight transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

export function AngleCards({ angles, busy, onChoose, onChange }: { angles: Angles; busy: boolean; onChoose: (title: string) => void; /** Il a déjà un angle : en prendre un autre (écran « Angles »). */ onChange?: (title: string) => void }) {
  if (angles.methode === "v2") return <StrategyCards angles={angles} busy={busy} onChoose={onChoose} onChange={onChange} />;
  return <AngleCardsAvant angles={angles} busy={busy} onChoose={onChoose} onChange={onChange} />;
}

function AngleCardsAvant({ angles, busy, onChoose, onChange }: { angles: Angles; busy: boolean; onChoose: (title: string) => void; /** Il a déjà un angle : en prendre un autre (écran « Angles »). */ onChange?: (title: string) => void }) {
  const t = useT();
  const part = (label: string, value?: string | null) => (value ? <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</dt><dd className="text-ink/90">{value}</dd></div> : null);
  return (
    <div className="@container mt-2 space-y-2" data-syna-angles>
      <p className="text-xs text-muted">{t(`Tes trois angles${angles.quoteCount ? `, écrits à partir de ce que tu m'as dit et de ${angles.quoteCount} paroles réelles d'acheteurs lues sur le web` : ", écrits à partir de ce que tu m'as dit"}. Chacun parle à un type de client différent. Choisis celui que tu veux aller chercher en premier : il guidera ton site, tes publications et tes publicités.`, "Your three angles. Pick the one that feels like you.")}</p>
      {/* Les trois clientèles d'un coup d'œil, côte à côte, avant le détail : à qui on parle, son envie, ce qu'on lui montre en premier. */}
      {angles.list.every((a) => a.client) && <section className="rounded-2xl border border-line bg-card p-3" data-angle-clients>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("Trois clientèles différentes, le même produit", "Three different customers, the same product")}</p>
        <div className="mt-2 grid grid-cols-1 gap-2 @2xl:grid-cols-3">
          {angles.list.map((a) => { const role = angles.roles?.[a.id] ?? "sur", band = ROLE_BAND[role]; return (
            <div key={a.id} className="rounded-xl px-3 py-2 text-xs" style={{ background: `${band}12` }} data-angle-client-summary={a.id}>
              <p className="text-sm font-bold leading-tight" style={{ color: band }}>{a.client!.name}</p>
              <p className="mt-1 text-ink/85"><span className="font-semibold">{t("Son envie\u00a0:", "Wants:")} </span>{a.client!.wants}</p>
              {!!a.featured && <p className="mt-1 text-ink/85"><span className="font-semibold">{t("On lui montre d'abord\u00a0:", "Shown first:")} </span>{a.featured}</p>}
              {!!a.argument && <p className="mt-1 text-ink/85"><span className="font-semibold">{t("L'argument\u00a0:", "The argument:")} </span>{a.argument}</p>}
            </div>); })}
        </div>
        {!!angles.clients?.why && <p className="mt-2 text-[11px] text-muted">{angles.clients.why}</p>}
        {!!angles.clients?.others.length && <p className="mt-1 text-[11px] text-muted">{t("Autres clientèles repérées, pas visées cette fois\u00a0:", "Other customers spotted, not targeted this time:")} {angles.clients.others.join(" · ")}.</p>}
      </section>}
      <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-3">
        {angles.list.map((a) => {
          const role = angles.roles?.[a.id] ?? "sur", band = ROLE_BAND[role];
          const mine = angles.chosen === a.id, recommended = angles.recommendedId === a.id;
          return (
            <article key={a.id} className={cx("flex flex-col overflow-hidden rounded-2xl border bg-card text-xs", mine ? "ring-2" : "border-line", !!angles.chosen && !mine && "[&>div>*:not(:last-child)]:opacity-60 [&>header]:opacity-60")} style={mine ? { borderColor: band, boxShadow: `0 0 0 2px ${band}` } : undefined} data-angle={a.id}>
              <header className="px-4 pb-4 pt-3 text-white" style={{ background: band }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide opacity-90" data-angle-role={role}>{t(ROLE_LABEL[role][0], ROLE_LABEL[role][1])}</p>
                  {recommended && <span className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold" style={{ color: band }} data-angle-recommended>{t("Celui que je te recommande", "My recommendation")}</span>}
                </div>
                {!!a.client && <p className="mt-2 text-lg font-bold leading-tight" data-angle-client>{t("Pour\u00a0:", "For:")} {a.client.name}</p>}
                <h4 className="mt-1 text-sm font-semibold leading-tight opacity-95">{a.title}</h4>
                <p className="mt-3 text-xl font-bold leading-snug" data-angle-hook>«&nbsp;{a.message}&nbsp;»</p>
              </header>
              <div className="flex flex-1 flex-col gap-3 px-4 py-3">
                {recommended && !!angles.recommendation && <p className="rounded-lg px-3 py-2 text-[11px]" style={{ background: `${band}14`, color: band }}>{angles.recommendation}</p>}
                {!!a.client && <dl className="space-y-2 rounded-xl px-3 py-3" style={{ background: `${band}0D` }} data-angle-client-needs>
                  {part(t("Ce client", "This customer"), a.client.who)}
                  {part(t("Son envie", "What they want"), a.client.wants)}
                  {part(t("Son besoin", "What they need"), a.client.needs)}
                  {part(t("Le produit ou la prestation vedette", "The featured product or service"), a.featured)}
                  {part(t("Ce qu'on met en avant pour lui", "What we put forward for them"), a.showcase)}
                </dl>}
                <dl className="space-y-2">
                  {part(t("La scène", "The scene"), a.person ?? a.audience)}
                  {part(t("Quand", "When"), a.moment)}
                  {part(t("Avant", "Before"), a.before)}
                  {part(t("Après", "After"), a.after)}
                  {part(t("La promesse", "The promise"), a.promise)}
                </dl>
                {!!a.site && <section className="rounded-xl border border-line px-3 py-3" data-angle-site>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("Le haut de ton site, en mots", "The top of your site, in words")}</p>
                  <p className="mt-1 text-base font-bold leading-snug text-ink">{a.site.title}</p>
                  <p className="mt-1 text-ink/80">{a.site.text}</p>
                  <span className="mt-2 inline-block rounded-full px-3 py-1 text-[11px] font-semibold text-white" style={{ background: band }}>{a.site.button}</span>
                </section>}
                {!!a.post && <section className="rounded-xl border border-line px-3 py-3" data-angle-post>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("Une publication d'exemple", "A sample post")}</p>
                  <p className="mt-1 font-semibold text-ink">{a.post.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-ink/80">{a.post.text}</p>
                </section>}
                <dl className="space-y-2">
                  {part(t("Ce qu'on montre", "What we show"), a.show)}
                  {part(t("Pourquoi cet angle pour toi", "Why this angle for you"), a.why)}
                </dl>
                {!!a.quotes?.length && <section data-angle-quotes>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("Ce que disent de vrais acheteurs", "What real buyers say")}</p>
                  <ul className="mt-1 space-y-1">{a.quotes.map((q) => <li key={q.text} className="italic text-ink/80">«&nbsp;{q.text}&nbsp;»{!!q.url && <> <a className="not-italic underline text-muted" href={q.url} target="_blank" rel="noreferrer">{t("source", "source")}</a></>}</li>)}</ul>
                </section>}
                {!!a.proofsToConfirm.length && <section className="rounded-lg border border-dashed border-line px-3 py-2" data-angle-confirm>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("À me confirmer avant que je l'écrive", "To confirm before I write it")}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink/90">{a.proofsToConfirm.map((x) => <li key={x}>{x}</li>)}</ul>
                </section>}
                {/* Angle montré avec le doute de SINA (sa relecture ne l'a pas gardé) : dit franchement, jamais caché. */}
                {!!a.doubt && <p className="rounded-md border border-line bg-card px-3 py-2 text-[11px] text-muted" data-angle-doubt={a.id}><strong>{t("Mon doute sur cet angle\u00a0:", "My doubt about this angle:")} </strong>{a.doubt}</p>}
                <div className="mt-auto pt-1">
                  {angles.chosen
                    ? (mine && <p className="font-semibold" style={{ color: band }}>✓ {t("Ton angle", "Your angle")}</p>)
                      || (!mine && onChange && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChange(a.title)} data-angle-changer={a.id}>{t("Prendre plutôt celui-ci", "Take this one instead")}</Button>)
                    : <Button size="sm" variant="secondary" disabled={busy} onClick={() => onChoose(a.title)} data-angle-pick={a.id}>{t("Choisir cet angle", "Pick this angle")}</Button>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

