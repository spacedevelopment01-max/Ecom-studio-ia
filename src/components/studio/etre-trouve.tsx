"use client";
/**
 * « Être trouvé sur Google » : ce que ses clients tapent, ce qui lui manque, et la phrase toute prête à dire à SINA (`seo-v2/etre-trouve.ts`).
 * Aucune IA ici ; un appui écrit la phrase dans la conversation, il la complète et l'envoie.
 */
import { Eye, MapPin, MessageCircle } from "lucide-react";
import type { EtreTrouve as Vue } from "@/lib/seo-v2/etre-trouve";
import { Button, Card, LinkButton } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useProject } from "./project-context";
import { insecables } from "@/lib/typographie";

export function EtreTrouve({ vue, siteDeSina }: { vue: Vue; siteDeSina: boolean }) {
  const { id, data } = useProject(), t = useT(), sina = useAgentUi(), { offer } = useAgentPanel();
  const dire = (text: string) => offer({ projectId: id, text });
  const aSite = siteDeSina || !!data?.theme;
  return (
    <Card className="min-w-0 p-5 sm:p-7" data-etre-trouve>
      <h3 className="font-display text-xl font-semibold">{t("Être trouvé sur Google", "Get found on Google")}</h3>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t("Ce que vos clients tapent pour trouver ce que vous faites, d'après ce que vous avez dit à SINA. Ce sont des pistes : le Studio ne connaît pas le nombre de recherches, et c'est Google qui classe.", "What your customers type to find what you do, based on what you told SINA. These are leads: the Studio doesn't know search volumes, and Google decides the ranking.")}</p>
      {vue.recherches.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("Recherches de vos clients", "Your customers' searches")}>
          {vue.recherches.map((r) => <li key={r} className="rounded-full bg-paper-2 px-3.5 py-1.5 text-sm font-medium">{r}</li>)}
        </ul>
      )}
      {siteDeSina && vue.pagesAFaire.length > 0 && (
        <div className="mt-5 rounded-2xl border border-line p-4 text-sm" data-pages-a-faire>
          <p>{t("Une page pour chaque prestation aide à vous trouver. Pas encore de page pour : ", "One page per service helps people find you. No page yet for: ")}<span className="font-medium">{vue.pagesAFaire.join(", ")}</span>.</p>
          {sina && <Button size="sm" variant="secondary" className="mt-3" icon={<MessageCircle className="size-4" />} onClick={() => dire(t(`Ajoute à mon site une page pour chacune de ces prestations : ${vue.pagesAFaire.join(", ")}.`, `Add a page to my website for each of these services: ${vue.pagesAFaire.join(", ")}.`))}>{t("Demander ces pages à SINA", "Ask SINA for these pages")}</Button>}
        </div>
      )}
      {vue.manque.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-semibold">{t("Ce qui vous aiderait encore", "What would still help")}</p>
          <ul className="mt-2 grid gap-2">
            {vue.manque.map((m) => (
              <li key={m.dit} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-paper-2 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 basis-60">{insecables(m.dit)}</span>
                {sina && <button type="button" onClick={() => dire(m.demande)} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 font-medium underline underline-offset-4"><MessageCircle className="size-4" aria-hidden />{t("Le dire à SINA", "Tell SINA")}</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {siteDeSina ? (
          <>
            {sina && <Button icon={<MessageCircle className="size-4" />} onClick={() => dire(t("Relis les textes de mon site et améliore ceux qui n'aident pas mes clients à me trouver sur Google.", "Reread the copy on my website and improve whatever doesn't help customers find me on Google."))} data-textes-sina>{t("Améliorer mes textes avec SINA", "Improve my copy with SINA")}</Button>}
            <LinkButton href={`/studio/${id}/boutique`} variant="secondary" icon={<Eye className="size-4" />}>{t("Changer un texte moi-même", "Change a text myself")}</LinkButton>
            <p className="basis-full text-xs text-muted">{t("Dans votre site, cliquez sur n'importe quel texte pour le changer.", "On your website, click any text to change it.")}</p>
          </>
        ) : !aSite ? <p className="text-sm text-muted">{t("SINA écrit les textes de votre site avec ces mots quand elle le crée.", "SINA writes your website copy with these words when she builds it.")}</p> : null}
        {/* La carte de Google se voit avant les sites : ce qu'il a à y coller est prêt à côté. */}
        <LinkButton href={`/studio/${id}/publications#google`} variant="secondary" icon={<MapPin className="size-4" />}>{t("Ma fiche Google", "My Google profile")}</LinkButton>
      </div>
    </Card>
  );
}
