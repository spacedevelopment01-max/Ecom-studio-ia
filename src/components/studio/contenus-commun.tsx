"use client";
/**
 * Pièces communes aux onglets du métier (Biens, Carte, Réalisations) et au catalogue : où le site montre ces contenus,
 * la question à SINA, et une ligne qui reste lisible quand SINA est ouverte à côté ou sur un téléphone.
 */
import { useState, type ReactNode } from "react";
import { Eye, MessageCircle } from "lucide-react";
import { api, Card, cx, useApi } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { useAgentPanel } from "./agent-ui-context";

/** Pluriel simple : « 1 photo », « 3 photos ». */
export const nb = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

/** Un nombre saisi à la main (« 1 250,50 »). undefined : ce n'est pas un nombre, à dire plutôt qu'à enregistrer. */
export function lireNombre(v: string): number | null | undefined {
  const s = v.replace(/[\s€\u202f\u00a0]/g, "").replace(",", ".");
  if (!s) return null;
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : undefined;
}

/** Envoie une phrase à SINA et ouvre sa conversation. */
export function useDireASina() {
  const { id } = useProject();
  const { setOpen } = useAgentPanel();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  /** Vrai quand la demande est partie : la fenêtre d'où elle vient peut se fermer. */
  const dire = async (text: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true); setError("");
    try {
      const view = await api<{ conversationId: string }>("/api/syna/open", { body: { projectId: id } });
      await api(`/api/syna/${view.conversationId}`, { body: { requestId: crypto.randomUUID(), text, attachmentIds: [] } });
      setOpen(true);
      window.dispatchEvent(new CustomEvent("syna:refresh"));
      return true;
    } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  return { dire, busy, error };
}

type Genre = "biens" | "carte" | "realisations";
type SiteDeSina = { montre?: Record<Genre, string | null> } | null;
const LIEN = "inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline underline-offset-4";

/** Où le client verra ces contenus : sur le site fait par SINA, dans l'aperçu du thème, ou pas encore. */
export function OuCaParait({ genre, theme, apercu, demande }: { genre: Genre; /** Le thème du projet montre-t-il ce contenu ? */ theme: boolean; apercu: string | null; /** La phrase qui part à SINA quand son site n'a pas cette partie. */ demande: string }) {
  const { id, data: project } = useProject(), t = useT();
  const { data: site, loading } = useApi<SiteDeSina>(`/api/projects/${id}/custom-theme/info`);
  const { dire, busy, error } = useDireASina();
  if (loading || !project) return null;
  if (site) {
    const page = site.montre?.[genre];
    return page
      ? <p className="text-sm text-muted" data-ou-ca-parait="site">{t(`Votre site les montre sur la page « ${page} ».`, `Your site shows them on the “${page}” page.`)} <a className={LIEN} href={`/studio/${id}/boutique`}><Eye className="size-4" />{t("Voir sur mon site", "See on my site")}</a></p>
      : <div className="text-sm" data-ou-ca-parait="absent">
          <p>{t("Votre site n'a pas encore de partie pour les montrer. Ce que vous enregistrez ici est gardé.", "Your site has no section to show them yet. What you save here is kept.")}</p>
          <button type="button" disabled={busy} onClick={() => dire(demande)} className={cx(LIEN, "disabled:opacity-50")}><MessageCircle className="size-4" />{t("Demander cette partie à SINA", "Ask SINA for this section")}</button>
          {error && <p role="alert" className="text-bad">{error}</p>}
        </div>;
  }
  if (theme && apercu) return <a className={LIEN} href={apercu} target="_blank" rel="noreferrer"><Eye className="size-4" />{t("Voir dans l'aperçu du site", "See in the site preview")}</a>;
  if (project.theme) return <p className="text-sm text-muted" data-ou-ca-parait="theme">{t("La présentation actuelle de votre site ne les montre pas. Ce que vous enregistrez ici est gardé.", "Your site's current design does not show them. What you save here is kept.")}</p>;
  return <p className="text-sm text-muted" data-ou-ca-parait="aucun">{t("Votre site n'est pas encore créé : SINA y placera ce que vous publiez ici.", "Your site is not created yet: SINA will place what you publish here.")}</p>;
}

/** Une ligne de liste : photo, texte, puis les gestes dessous dès que la place manque. */
export function LigneContenu({ image, children, gestes, ...rest }: { image?: ReactNode; children: ReactNode; gestes: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <div className="@container" {...rest}>
      <Card className="grid gap-3 p-3 @xl:grid-cols-[minmax(0,1fr)_auto] @xl:items-center @xl:gap-5">
        <div className="flex min-w-0 items-start gap-3">
          {image}
          <div className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{children}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 @xl:max-w-72 @xl:justify-end @3xl:max-w-none">{gestes}</div>
      </Card>
    </div>
  );
}
export function Vignette({ id, alt = "", vide }: { id: string | null | undefined; alt?: string; vide: string }) {
  return id ? <img src={`/api/files/${id}?thumb=1`} alt={alt} className="h-20 w-24 shrink-0 rounded-xl object-cover" loading="lazy" /> : <span className="grid h-20 w-24 shrink-0 place-items-center rounded-xl bg-paper-2 px-2 text-center text-xs text-muted">{vide}</span>;
}

/** Chargement qui échoue : la raison et un bouton, jamais une roue sans fin. */
export function Rate({ message, reessayer }: { message: string; reessayer: () => void }) {
  const t = useT();
  return <Card className="p-5 text-sm" role="alert"><p>{t("Cette page n'a pas pu s'ouvrir.", "This page could not be opened.")} {message}</p><button type="button" className="mt-2 font-medium underline" onClick={reessayer}>{t("Réessayer", "Try again")}</button></Card>;
}
