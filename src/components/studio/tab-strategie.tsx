"use client";
/**
 * Écran « Angles » (lot 3, méthode du 28 novembre 2026) : ce qu'est un angle, les trois du client et celui qu'il suit.
 * Il peut en changer, en demander d'autres ou s'en passer. Rien n'y est créé ni payé : chaque demande part à SINA, qui
 * annonce le coût avant.
 */
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button, Card, Modal, Spinner, useApi } from "../ui";
import { useProject } from "./project-context";
import { useT } from "../i18n";
import { useAgentPanel } from "./agent-ui-context";
import { AngleCards, type Angles } from "./angle-cards";
import { Rate, useDireASina } from "./contenus-commun";

export default function StrategyTab() {
  const { id } = useProject();
  const t = useT();
  const { setOpen: openSina } = useAgentPanel();
  const { data, reload, error: lecture } = useApi<{ angles: Angles | null; sansAngle?: boolean; marquePrete?: boolean; enCours?: boolean }>(`/api/projects/${id}/angles`);
  const { dire, busy, error } = useDireASina();
  const [envoye, setEnvoye] = useState(""), [autre, setAutre] = useState<string | null>(null);
  // SINA répond dans la conversation : l'écran se relit tant qu'une demande ou une création est en route.
  const attendre = !!envoye || !!data?.enCours;
  useEffect(() => { if (!attendre) return; const h = setInterval(() => reload(), 6000); return () => clearInterval(h); }, [attendre, reload]);
  if (!data) return lecture ? <Rate message={lecture} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;
  const demander = async (texte: string) => { await dire(texte); setEnvoye(texte); };
  const suite = <>
    {envoye && !error && <p className="text-sm text-muted" role="status">{t("Demandé à SINA : elle vous répond dans la conversation.", "Sent to SINA: she answers in the conversation.")}</p>}
    {!!error && <p className="text-sm text-bad" role="alert">{error}</p>}
  </>;
  if (!data.angles) return (
    <Card className="mx-auto grid max-w-3xl gap-5 p-6 sm:p-9" data-angles-vide={data.enCours ? "cours" : data.sansAngle ? "sans" : "a-faire"}>
      <h2 className="font-display text-2xl font-semibold leading-tight">{data.enCours ? t("SINA cherche vos trois angles", "SINA is working on your three angles") : data.sansAngle ? t("Vous avancez sans angle", "You're going without an angle") : t("Un angle : à qui parler, et comment lui donner envie", "An angle: who to talk to, and how to make them want it")}</h2>
      <div className="grid gap-3 text-[15px] leading-relaxed text-ink/80">
        {data.enCours ? <p>{t("Elle étudie votre clientèle, vérifie ce qu'elle trouve, puis imagine trois façons de vendre votre marque. Les cartes s'afficheront ici.", "She studies your customers, checks what she finds, then imagines three ways to sell your brand. The cards will appear here.")}</p> : <>
          <p>{t("Avec un angle, votre site, vos publications et vos publicités parlent tous à la même clientèle : ses envies, ses besoins, ce qui la décide à acheter.", "With an angle, your site, posts and ads all speak to the same customers: what they want, what they need, what makes them buy.")}</p>
          <p>{data.sansAngle ? t("Pour l'instant, SINA s'appuie sur votre marque seule. Vous pouvez lui demander vos angles quand vous voulez.", "For now SINA relies on your brand alone. You can ask for your angles whenever you like.") : t("SINA vous en propose trois, pour trois clientèles différentes, avec la même marque et la même offre. Vous en choisissez un, ou aucun : elle continue alors avec votre marque seule.", "SINA offers three, for three different kinds of customers, with the same brand and offer. You pick one, or none: she then continues with your brand alone.")}</p>
          {!data.marquePrete && <p className="rounded-xl bg-paper-2 px-4 py-3">{t("D'abord votre marque : les angles viennent quand vous l'avez validée.", "Your brand comes first: angles follow once you've approved it.")}</p>}
        </>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!data.enCours && data.marquePrete && <Button loading={busy} onClick={() => demander(t("Je veux mes trois angles. Dis-moi d'abord ce que ça coûte.", "I want my three angles. Tell me the cost first."))}>{t("Demander mes trois angles", "Ask for my three angles")}</Button>}
        {!data.enCours && data.marquePrete && !data.sansAngle && <Button variant="secondary" loading={busy} onClick={() => demander(t("Je ne veux pas d'angle marketing, continue avec ma marque seule.", "I don't want a marketing angle, continue with my brand alone."))}>{t("Continuer sans angle", "Continue without an angle")}</Button>}
        {(data.enCours || !data.marquePrete) && <Button icon={<MessageCircle className="size-4" />} onClick={() => openSina(true)}>{t("Parler à SINA", "Talk to SINA")}</Button>}
      </div>
      {suite}
    </Card>
  );
  return (
    <div className="mx-auto max-w-6xl space-y-4" data-angles-screen>
      {/* Il a dit « sans angle » : l'écran le retient, au lieu de reproposer les trois comme si de rien n'était. */}
      {data.sansAngle && <p className="rounded-xl bg-paper-2 px-4 py-3 text-sm" data-angles-sans>{t("Vous avancez sans angle : SINA s'appuie sur votre marque seule. Choisissez l'un de ceux-ci quand vous voulez.", "You're going without an angle: SINA relies on your brand alone. Pick one of these whenever you like.")}</p>}
      <AngleCards angles={data.angles} busy={busy} onChoose={(titre) => demander(t(`Je choisis l'angle « ${titre} ».`, `I choose the angle "${titre}".`))} onChange={(titre) => setAutre(titre)} />
      {suite}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" loading={busy} onClick={() => demander(t("Aucun de ces angles ne me convient, propose-m'en trois autres. Dis-moi d'abord ce que ça coûte.", "None of these angles suits me, offer three others. Tell me the cost first."))}>{t("En demander trois autres", "Ask for three others")}</Button>
        {!data.sansAngle && <Button size="sm" variant="ghost" loading={busy} onClick={() => demander(t("Je ne veux plus d'angle marketing, continue avec ma marque seule.", "I no longer want a marketing angle, continue with my brand alone."))}>{t("Continuer sans angle", "Continue without an angle")}</Button>}
      </div>
      {autre && <Modal open onClose={() => setAutre(null)} title={t(`Suivre « ${autre} » ?`, `Follow “${autre}”?`)}>
        <p className="text-sm leading-relaxed">{t("Tout ce que SINA fera à partir de maintenant parlera à cette clientèle. Ce qui existe déjà ne change pas tout seul : vous verrez ce qui suit encore l'ancien angle, et vous déciderez.", "Everything SINA does from now on will speak to these customers. What already exists doesn't change by itself: you'll see what still follows the old angle, and decide.")}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => setAutre(null)}>{t("Garder le mien", "Keep mine")}</Button><Button loading={busy} onClick={async () => { const x = autre; setAutre(null); await demander(t(`Je change d'angle : je choisis maintenant « ${x} ».`, `I'm changing angle: I now choose "${x}".`)); }}>{t("Suivre cet angle", "Follow this angle")}</Button></div>
      </Modal>}
    </div>
  );
}
