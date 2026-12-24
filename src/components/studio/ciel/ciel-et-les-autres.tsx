"use client";
/**
 * Sous la constellation, ce qui la relie aux autres : ouvrir son projet aux visites, le badge « Fait avec E-COM STUDIO IA » en bas
 * de son site, le pont de lumière avec un partenaire, et, pour l'administrateur seulement, l'exemple du Studio. Chaque bouton dit
 * l'état du moment ; un volet explique en clair ce que les autres voient, avant de décider.
 * Tout est éteint au départ, et se reprend quand il veut. Le serveur seul décide de ce qui se montre.
 */
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, Link2, RotateCcw, Sparkles, Star, Unlink } from "lucide-react";
import { useLang, useT } from "../../i18n";
import { api, cx, Input, useApi, useToast } from "../../ui";
import type { ProjetEtLesAutres } from "@/lib/ciel/projet-et-les-autres";
import { SiteAJour } from "../site-a-jour";

const bouton = "inline-flex min-h-10 items-center gap-2 rounded-full border border-[#9db4ff55] bg-[#0b1636] px-3.5 text-sm text-[#e9edff] hover:border-[#9db4ff] disabled:opacity-50 aria-expanded:border-[#9db4ff]";
const agir = "mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper disabled:opacity-50";
const petit = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink disabled:opacity-50";
type Volet = "visites" | "badge" | "partenaires" | "exemple";
type Regler = (adresse: string, corps: object, dit?: string) => Promise<boolean>;

function Region({ titre, children }: { titre: string; children: ReactNode }) {
  // `@container` : le volet se range selon sa propre place, pas selon l'écran (SINA peut être ouverte à côté).
  return <div className="@container rounded-2xl border border-line bg-card p-4 text-sm" role="region" aria-label={titre}>{children}</div>;
}

/** Ses partenaires : ceux qui sont reliés, son invitation, et la place du code qu'on lui a donné. */
function Partenaires({ p, regler, occupe }: { p: ProjetEtLesAutres["partenaires"]; regler: Regler; occupe: boolean }) {
  const t = useT(), { lang } = useLang(), toast = useToast(), [code, setCode] = useState(""), [sur, setSur] = useState<string | null>(null);
  const date = (at: number, heure = false) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris", ...(heure ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(at).replace(":", lang === "en" ? ":" : " h ");
  const copier = async (c: string) => { try { await navigator.clipboard.writeText(c); toast("ok", t("Code copié : envoie-le à ton partenaire.", "Code copied: send it to your partner.")); } catch { toast("info", t("Ton navigateur n'a pas permis la copie : recopie les huit signes.", "Your browser blocked copying: copy the eight characters by hand.")); } };
  const pont = (corps: object, dit?: string) => regler("/api/ciel/ponts", corps, dit);
  return (
    <Region titre={t("Tes partenaires", "Your partners")}>
      <p>{t("Tu travailles avec quelqu'un qui a aussi un projet ici ? Reliez vos deux constellations par un pont de lumière.", "Working with someone who also has a project here? Link your two constellations with a bridge of light.")}</p>
      <p className="mt-1.5 text-ink-2">{t("Vous voyez chacun le nom de l'autre, rien de plus. Les autres clients ne voient ce pont que si vos deux projets sont ouverts aux visites : ils savent alors que vous êtes reliés.", "You each see the other's name, nothing more. Other customers only see this bridge if both your projects are open to visits: they then know you are linked.")}</p>
      {p.ponts.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {p.ponts.map((x) => (
            <li key={x.pont} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5" data-pont>
              <span className="min-w-0 flex-1 basis-40"><b className="font-medium [overflow-wrap:anywhere]">{x.nom}</b><span className="block text-xs text-muted">{t(`Reliés depuis le ${date(x.depuis)}`, `Linked since ${date(x.depuis)}`)}</span></span>
              {sur === x.pont ? (
                <span className="flex flex-wrap gap-2">
                  <button type="button" className={cx(petit, "border-bad/40 text-bad")} disabled={occupe} onClick={() => void pont({ geste: "defaire", pont: x.pont }, t("Le pont est défait.", "The bridge is removed.")).then(() => setSur(null))}>{t("Oui, défaire", "Yes, remove it")}</button>
                  <button type="button" className={petit} onClick={() => setSur(null)}>{t("Garder", "Keep it")}</button>
                </span>
              ) : <button type="button" className={petit} onClick={() => setSur(x.pont)}><Unlink className="size-3.5" aria-hidden />{t("Défaire", "Remove")}</button>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 grid gap-4 @md:grid-cols-2">
        <div>
          <h4 className="font-medium">{t("Inviter ton partenaire", "Invite your partner")}</h4>
          {p.invitation ? <>
            <p className="mt-2 select-all font-mono text-2xl font-semibold tracking-[0.12em]" data-code>{p.invitation.code}</p>
            <p className="mt-1 text-xs text-muted">{t(`Donne-lui ce code toi-même. Il marche une seule fois, jusqu'au ${date(p.invitation.expire, true)}.`, `Give them this code yourself. It works once, until ${date(p.invitation.expire, true)}.`)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={petit} onClick={() => void copier(p.invitation!.code)}><Copy className="size-3.5" aria-hidden />{t("Copier le code", "Copy the code")}</button>
              <button type="button" className={petit} disabled={occupe} onClick={() => void pont({ geste: "annuler" })}>{t("Annuler", "Cancel")}</button>
            </div>
          </> : <>
            <p className="mt-1 text-ink-2">{t("Un code court, à lui donner toi-même. Il marche une fois, pendant trois jours.", "A short code to give them yourself. It works once, for three days.")}</p>
            <button type="button" className={cx(petit, "mt-2")} disabled={occupe} onClick={() => void pont({ geste: "inviter" })} data-inviter>{t("Créer un code", "Create a code")}</button>
          </>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) void pont({ geste: "accepter", code: code.trim() }, t("C'est fait : un pont de lumière vous relie.", "Done: a bridge of light links you.")).then((ok) => ok && setCode("")); }}>
          <label className="font-medium" htmlFor="code-partenaire">{t("On t'a donné un code ?", "Were you given a code?")}</label>
          <Input id="code-partenaire" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" spellCheck={false} placeholder="ABCD-EFGH" className="mt-2 h-10 font-mono text-base uppercase tracking-widest" />
          <button type="submit" className={cx(petit, "mt-2")} disabled={occupe || !code.trim()} data-accepter><Link2 className="size-3.5" aria-hidden />{t("Relier nos constellations", "Link our constellations")}</button>
        </form>
      </div>
    </Region>
  );
}

/** L'administrateur seulement : montrer ce projet à tout le monde, dans l'amas des exemples, avec sa phrase. */
function Exemple({ phrase, regler, occupe }: { phrase: string | null; regler: Regler; occupe: boolean }) {
  const t = useT(), [mots, setMots] = useState(phrase ?? "");
  return (
    <Region titre={t("Exemple du Studio", "Studio example")}>
      <p>{phrase ? t("Tous les clients voient ce projet parmi les exemples du Studio, avec ta phrase. Ils s'y promènent, ils ne modifient rien.", "All customers see this project among the Studio's examples, with your sentence. They look around, they change nothing.") : t("Montre ce projet à tous les clients, parmi les exemples du Studio : sa constellation, sa marque, l'adresse de son site. Ils s'y promènent, ils ne modifient rien.", "Show this project to all customers, among the Studio's examples: its constellation, its brand, its site's address. They look around, they change nothing.")}</p>
      <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (mots.trim()) void regler("/api/ciel/exemple", { phrase: mots.trim() }, t("C'est en place : tout le monde le voit dans le ciel.", "Done: everyone sees it in the sky.")); }}>
        <label className="font-medium" htmlFor="phrase-exemple">{t("La phrase de la visite guidée", "The guided tour's sentence")}</label>
        <Input id="phrase-exemple" value={mots} maxLength={140} onChange={(e) => setMots(e.target.value)} placeholder={t("Ce que cet exemple montre, en une phrase", "What this example shows, in one sentence")} className="h-10 text-sm" />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={petit} disabled={occupe || !mots.trim() || mots.trim() === phrase}><Star className="size-3.5" aria-hidden />{phrase ? t("Garder cette phrase", "Keep this sentence") : t("Montrer comme exemple", "Show as an example")}</button>
          {phrase && <button type="button" className={petit} disabled={occupe} onClick={() => void regler("/api/ciel/exemple", { phrase: null }, t("Il n'est plus parmi les exemples.", "It's no longer among the examples.")).then((ok) => ok && setMots(""))}>{t("Ne plus le montrer", "Stop showing it")}</button>}
        </div>
      </form>
    </Region>
  );
}

export function CielEtLesAutres({ projectId, ouvert: ouvertAuDepart }: { projectId: string; ouvert: boolean }) {
  const t = useT(), toast = useToast(), router = useRouter(), { data, error, reload } = useApi<ProjetEtLesAutres>(`/api/ciel/projet?projet=${projectId}`);
  // Relu avec le reste après chaque geste : le bouton disait encore « Fermé aux visites » tant que la page entière n'était pas revenue.
  const ouvert = data?.ouvert ?? ouvertAuDepart;
  const [volet, setVolet] = useState<Volet | null>(null), [occupe, setOccupe] = useState(false);
  const basculer = (v: Volet) => setVolet(volet === v ? null : v);
  /** Un réglage envoyé au serveur ; l'écran relit ce qui a vraiment changé. */
  const regler: Regler = async (adresse, corps, dit) => {
    setOccupe(true);
    try { await api(adresse, { body: { projectId, ...corps } }); await reload(); router.refresh(); if (dit) toast("ok", dit); return true; }
    catch (e) { toast("bad", (e as Error).message); return false; }
    finally { setOccupe(false); }
  };
  const allume = !!data?.badge.allume;
  return (
    <div className="grid gap-3" data-ciel-et-les-autres>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={bouton} onClick={() => basculer("visites")} aria-expanded={volet === "visites"} data-volet="visites">{ouvert ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}{ouvert ? t("Ouvert aux visites", "Open to visits") : t("Fermé aux visites", "Closed to visits")}</button>
        {error && !data && <button type="button" className={bouton} onClick={() => void reload()}><RotateCcw className="size-4" aria-hidden />{t("Ton badge et tes partenaires n'ont pas pu se lire : réessayer", "Your badge and partners could not be read: try again")}</button>}
        {data && <button type="button" className={bouton} onClick={() => basculer("badge")} aria-expanded={volet === "badge"} data-volet="badge"><Sparkles className={cx("size-4", allume && "text-[#ffd9a0]")} aria-hidden />{allume ? t("Badge allumé", "Badge on") : t("Badge de ton site", "Your site's badge")}</button>}
        {data && <button type="button" className={bouton} onClick={() => basculer("partenaires")} aria-expanded={volet === "partenaires"} data-volet="partenaires"><Link2 className="size-4" aria-hidden />{t("Tes partenaires", "Your partners")}{data.partenaires.ponts.length ? ` · ${data.partenaires.ponts.length}` : ""}</button>}
        {data?.exemple && <button type="button" className={bouton} onClick={() => basculer("exemple")} aria-expanded={volet === "exemple"} data-volet="exemple"><Star className={cx("size-4", data.exemple.phrase && "text-[#ffd9a0]")} aria-hidden />{data.exemple.phrase ? t("Exemple du Studio : montré", "Studio example: shown") : t("En faire un exemple du Studio", "Make it a Studio example")}</button>}
      </div>

      {volet === "visites" && (
        <Region titre={t("Ouvrir ton projet aux visites", "Open your project to visits")}>
          <p>{ouvert
            ? t("Ton projet est ouvert : les autres clients du Studio voient son nom, ses couleurs, l'état de ses étoiles, ta marque et l'adresse de ton site. Ils regardent, ils ne modifient rien. Ce que tu as dit à SINA, tes chiffres et tes fichiers ne sont jamais montrés.", "Your project is open: other Studio customers see its name, colours, the state of its stars, your brand and your site's address. They look, they change nothing. What you told SINA, your figures and your files are never shown.")
            : t("Ton projet est fermé : dans le ciel commun, les autres ne voient qu'une constellation sans nom, sans couleurs et sans avancement. Si tu l'ouvres, ils verront son nom, ses couleurs, l'état de ses étoiles, ta marque et l'adresse de ton site, sans rien pouvoir modifier. Ce que tu as dit à SINA, tes chiffres et tes fichiers ne sont jamais montrés.", "Your project is closed: in the shared sky, others only see a constellation without a name, colours or progress. If you open it, they will see its name, colours, the state of its stars, your brand and your site's address, without being able to change anything. What you told SINA, your figures and your files are never shown.")}</p>
          <p className="mt-2 text-ink-2">{ouvert ? t("Chaque lundi, une constellation ouverte est mise à la une du ciel pour la semaine : la tienne peut l'être.", "Every Monday, one open constellation is featured in the sky for the week: yours can be.") : t("Ouverte, ta constellation peut aussi être mise à la une du ciel : chaque lundi, il y en a une, pour toute la semaine.", "Once open, your constellation can also be featured in the sky: every Monday there is one, for the whole week.")}</p>
          {allume && <p className="mt-2 text-ink-2">{ouvert ? t("Ton badge est allumé : les visiteurs de ton site voient aussi ta constellation, sans compte au Studio.", "Your badge is on: visitors of your site also see your constellation, without a Studio account.") : t("Ton badge est allumé : si tu ouvres ton projet, les visiteurs de ton site verront aussi ta constellation, sans compte au Studio.", "Your badge is on: if you open your project, visitors of your site will also see your constellation, without a Studio account.")}</p>}
          <button type="button" disabled={occupe} onClick={() => void regler("/api/ciel/ouvrir", { ouvert: !ouvert }).then((ok) => ok && setVolet(null))} className={agir}>
            {ouvert ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}{ouvert ? t("Fermer mon projet aux visites", "Close my project to visits") : t("Ouvrir mon projet aux visites", "Open my project to visits")}
          </button>
        </Region>
      )}

      {volet === "badge" && data && (
        <Region titre={t("Le badge de ton site", "Your site's badge")}>
          <p>{allume
            ? t("Le badge est allumé : une petite constellation, la tienne, et une courte phrase, tout en bas de ton site.", "The badge is on: a small constellation, yours, and a short sentence, at the very bottom of your site.")
            : t("Une petite constellation, la tienne, et une courte phrase, tout en bas de ton site. C'est toi qui décides : il est éteint.", "A small constellation, yours, and a short sentence, at the very bottom of your site. You decide: it's off.")}</p>
          {/* Le vrai badge, dans la langue de son site, sur un pied de page clair et sur un pied de page sombre. */}
          <div className="mt-3 grid gap-2 @md:grid-cols-2" aria-hidden data-apercu-badge>
            <div className="pointer-events-none overflow-hidden rounded-xl border border-line bg-white" dangerouslySetInnerHTML={{ __html: data.badge.apercu }} />
            <div className="pointer-events-none overflow-hidden rounded-xl border border-line bg-[#171310]" dangerouslySetInnerHTML={{ __html: data.badge.apercu }} />
          </div>
          <p className="mt-3 text-ink-2">{ouvert
            ? t("Quand on clique dessus, on voit ta constellation, ta marque et l'adresse de ton site, même sans compte au Studio.", "Clicking it shows your constellation, your brand and your site's address, even without a Studio account.")
            : t("Quand on clique dessus, on arrive sur l'accueil du Studio. Si tu ouvres ton projet aux visites, on y verra ta constellation.", "Clicking it leads to the Studio's home page. If you open your project to visits, it will show your constellation.")}</p>
          <button type="button" disabled={occupe} onClick={() => void regler("/api/ciel/badge", { allume: !allume }, allume ? t("Badge éteint. Il quittera ton site en ligne à sa prochaine mise à jour.", "Badge off. It will leave your live site at its next update.") : t("Badge allumé. Il est déjà dans l'aperçu ; sur ton site en ligne, il arrive à sa prochaine mise à jour.", "Badge on. It's already in the preview; it reaches your live site at its next update."))} className={agir} data-badge={allume ? "allume" : "eteint"}>
            <Sparkles className="size-4" aria-hidden />{allume ? t("Éteindre le badge", "Turn the badge off") : t("Allumer le badge", "Turn the badge on")}
          </button>
          {/* Un site de services déjà en ligne : le geste qui l'y met, sur place. */}
          <div className="-mb-4 mt-3 empty:hidden"><SiteAJour suit={allume} tu /></div>
        </Region>
      )}

      {volet === "partenaires" && data && <Partenaires p={data.partenaires} regler={regler} occupe={occupe} />}
      {volet === "exemple" && data?.exemple && <Exemple phrase={data.exemple.phrase} regler={regler} occupe={occupe} />}
    </div>
  );
}
