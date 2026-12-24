"use client";
/**
 * L'ASSISTANTE DU SITE, DANS LE STUDIO (23 décembre 2026, engagement 7). Il l'allume pour son site quand il le veut, avec sa part du budget dite
 * avant. Les questions qu'elle n'a pas su traiter l'attendent dans Gestion › Demandes : il y répond une fois, elle le redit à tous les
 * suivants. Ce qu'il lui a appris se relit et se retire. Rien n'est montré tant que rien n'a été demandé.
 */
import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { VueAssistante } from "@/app/api/projects/[id]/assistante/route";
import { insecables } from "@/lib/typographie";
import { api, Badge, Button, formatDate, Textarea, Toggle, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useRelecture } from "./publications-commun";

function useAssistante(projectId: string, poll?: number) {
  const url = `/api/projects/${projectId}/assistante`, t = useT(), toast = useToast(), { data, reload, setData } = useApi<VueAssistante>(url, poll ? { poll } : undefined), [occupe, setOccupe] = useState<string | null>(null);
  useRelecture(() => void reload(), /\/assistante|demandes/);
  const envoyer = async (corps: Record<string, unknown>, fait: string, cle = "tout"): Promise<boolean> => {
    setOccupe(cle);
    try { setData(await api<VueAssistante>(url, { body: corps })); toast("ok", fait); return true; } catch (e) { toast("bad", (e as Error).message); return false; } finally { setOccupe(null); }
  };
  return { v: data, envoyer, occupe, t };
}

/** Une question restée sans réponse : il écrit la réponse, ou la laisse. */
function Question({ q, repondre, laisser, occupe, prete }: { q: VueAssistante["questions"][number]; repondre: (texte: string) => Promise<boolean>; laisser: () => void; occupe: boolean; /** L'assistante est allumée : elle redira sa réponse. */ prete: boolean }) {
  const t = useT(), [ouverte, setOuverte] = useState(false), [texte, setTexte] = useState("");
  return (
    <li className="rounded-2xl border border-line p-3 text-sm" data-question-du-site>
      <p className="font-medium [overflow-wrap:anywhere]">«&nbsp;{insecables(q.question)}&nbsp;»</p>
      <p className="mt-0.5 text-xs text-muted">{q.fois > 1 ? t(`Posée ${q.fois} fois, la dernière le ${formatDate(q.at)}`, `Asked ${q.fois} times, last on ${formatDate(q.at)}`) : t(`Le ${formatDate(q.at)}`, `On ${formatDate(q.at)}`)}</p>
      {ouverte ? (
        <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (texte.trim().length > 1) void repondre(texte); }}>
          <Textarea autoFocus rows={3} maxLength={700} value={texte} onChange={(e) => setTexte(e.target.value)} aria-label={t("Votre réponse", "Your answer")} placeholder={t("Votre réponse, comme vous la diriez à un client", "Your answer, as you'd tell a customer")} />
          <p className="text-xs text-muted">{prete ? t("Elle la donnera à tous ceux qui posent cette question. N'y mettez rien de privé.", "It will give it to everyone who asks this question. Don't put anything private in it.") : t("Gardée pour elle : elle la dira dès que vous l'aurez allumée sur votre site.", "Kept for it: it will say it once you've turned it on for your site.")}</p>
          <div className="flex flex-wrap gap-2"><Button size="sm" type="submit" loading={occupe} disabled={texte.trim().length < 2}>{t("Garder cette réponse", "Keep this answer")}</Button><Button size="sm" variant="ghost" onClick={() => setOuverte(false)}>{t("Annuler", "Cancel")}</Button></div>
        </form>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => setOuverte(true)}>{t("Y répondre", "Answer it")}</Button><Button size="sm" variant="ghost" disabled={occupe} onClick={laisser}>{t("La laisser", "Leave it")}</Button></div>
      )}
    </li>
  );
}

/** Dans Gestion › Demandes : ce que ses visiteurs ont demandé et que son site n'a pas su dire. Absent tant que personne n'a rien demandé. */
export function QuestionsDuSite({ projectId }: { projectId: string }) {
  const { v, envoyer, occupe, t } = useAssistante(projectId, 60_000), [toutes, setToutes] = useState(false);
  if (!v || (!v.questions.length && !v.reponses.length)) return null;
  const vues = toutes ? v.questions : v.questions.slice(0, 4), reste = v.questions.length - vues.length;
  return (
    <section className="mb-4 grid gap-3 rounded-3xl border border-line bg-card p-4 sm:p-5" data-questions-du-site={v.questions.length}>
      <div>
        <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xl font-semibold">{t("Questions posées sur votre site", "Questions asked on your site")}{v.questions.length > 0 && <Badge tone="warn">{t(`${v.questions.length} sans réponse`, `${v.questions.length} unanswered`)}</Badge>}</h2>
        <p className="mt-1 text-sm text-ink-2">{v.questions.length ? t("L'assistante de votre site ne savait pas quoi répondre. Écrivez la réponse une fois, elle la connaîtra pour tous les suivants.", "Your site's assistant didn't know what to say. Write the answer once and it will know it for everyone after.") : t("Toutes ont leur réponse.", "They all have an answer.")}</p>
      </div>
      {vues.length > 0 && <ul className="grid gap-2">{vues.map((q) => <Question key={q.id} q={q} prete={v.allumee} occupe={occupe === q.id} laisser={() => void envoyer({ action: "laisser", id: q.id }, t("Question laissée.", "Question left."), q.id)} repondre={(texte) => envoyer({ action: "repondre", id: q.id, reponse: texte }, t("C'est noté : elle connaît la réponse.", "Noted: it knows the answer."), q.id)} />)}</ul>}
      {reste > 0 && <button type="button" className="min-h-9 w-fit text-sm font-medium underline underline-offset-4" onClick={() => setToutes(true)}>{t(reste > 1 ? `Voir les ${reste} autres` : "Voir l'autre", reste > 1 ? `See the ${reste} others` : "See the other one")}</button>}
      {v.reponses.length > 0 && (
        <details className="group text-sm">
          <summary className="flex min-h-9 w-fit cursor-pointer items-center gap-1.5 font-medium">{t(`Ce que vous lui avez appris (${v.reponses.length})`, `What you taught it (${v.reponses.length})`)}<ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary>
          <ul className="mt-1 grid gap-2">{v.reponses.map((x) => (
            <li key={x.id} className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-line p-3"><span className="min-w-0 flex-1 basis-60 [overflow-wrap:anywhere]"><span className="text-muted">{insecables(x.question)}</span><br />{insecables(x.reponse)}</span><Button size="sm" variant="ghost" disabled={occupe === x.id} onClick={() => void envoyer({ action: "retirer", id: x.id }, t("Réponse retirée : elle ne la dira plus.", "Answer removed: it won't say it any more."), x.id)}>{t("Retirer", "Remove")}</Button></li>
          ))}</ul>
        </details>
      )}
    </section>
  );
}

/** Dans la mise en ligne de son site : il décide si elle répond à ses visiteurs. Absent tant que le Studio ne l'a pas ouverte. */
export function AssistanteDuSite({ projectId }: { projectId: string }) {
  const { v, envoyer, occupe, t } = useAssistante(projectId);
  if (!v?.ouverte) return null;
  return (
    <div className="grid gap-2" data-assistante-choix={v.allumee}>
      <Toggle checked={v.allumee} disabled={!!occupe} label={t("Elle répond aux visiteurs de mon site", "It answers my site's visitors")} onChange={(oui) => void envoyer({ action: "allumer", oui }, oui ? t("Votre assistante répond à vos visiteurs.", "Your assistant now answers your visitors.") : t("Votre assistante est éteinte.", "Your assistant is off."))} />
      <ul className="grid gap-1 text-xs text-muted">
        {[
          t("Elle dit dès son premier message qu'elle est une IA.", "It says it's an AI from its first message."),
          t("Elle répond avec ce que votre site montre déjà : vos prestations, vos prix, vos horaires, votre zone, vos produits. Jamais avec ce que vous dites à SINA.", "It answers with what your site already shows: services, prices, hours, area, products. Never with what you tell SINA."),
          t("Ce qu'elle ne sait pas vous attend dans Gestion, rubrique Demandes : vous y répondez une fois, elle le saura ensuite.", "What it doesn't know waits for you in Management, under Requests: answer once, and it will know it from then on."),
          t(`Chaque réponse prend ${v.cout.replace(/^≈ /, "environ ")}. Au plus ${v.plafond} réponses par jour et ${v.part} % de votre budget du mois ; au-delà, vos visiteurs ont le formulaire.`, `Each answer takes ${v.cout.replace(/^≈ /, "about ")}. At most ${v.plafond} answers a day and ${v.part}% of your monthly budget; beyond that, visitors get the form.`),
        ].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span>{insecables(x)}</span></li>)}
      </ul>
      {v.allumee && !v.enLigne && <p className="text-xs text-warn">{t("Votre site n'est pas en ligne : elle commencera quand il le sera.", "Your site isn't online: it will start once it is.")}</p>}
    </div>
  );
}
