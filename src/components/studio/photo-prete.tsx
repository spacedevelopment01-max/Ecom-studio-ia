"use client";
/**
 * « ENVOIE UNE PHOTO, SINA FAIT LE RESTE » (engagement 2) : la fiche, les publications et la story sorties d'une seule photo, sur une seule
 * carte, avec un seul bouton. Avant son clic, rien n'est en ligne. Après, chaque publication part d'un geste vers son réseau. Ce qui n'a
 * pas pu se faire est dit, avec sa raison.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import type { DossierVu } from "@/lib/suivi/photo-prete";
import { api, Button, cx, useToast } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { PublicationAEnvoyer } from "./suivi-du-projet";

type Retour = { dossier: DossierVu; faits: string[]; restes: string[] };
const FICHE: Record<NonNullable<DossierVu["fiche"]>["genre"], [string, string]> = { produit: ["Sa fiche produit", "Its product page"], plats: ["Sur ta carte", "On your menu"], biens: ["Son annonce", "Its listing"], realisations: ["Sa page de réalisation", "Its project page"] };
/** « 1 290,50 » : ce qu'il écrit sur son téléphone, en nombre ; rien si ce n'en est pas un. */
export const prixEcrit = (s: string): number | null => { const n = Number(s.replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".")); return s.trim() && Number.isFinite(n) && n >= 0 ? n : null; };

export function PhotoPreteCarte({ projectId, d }: { projectId: string; d: DossierVu }) {
  const t = useT(), toast = useToast(), agentUi = useAgentUi(), { offer } = useAgentPanel();
  const [vue, setVue] = useState(d), [prix, setPrix] = useState(""), [busy, setBusy] = useState(false), [suite, setSuite] = useState<Pick<Retour, "faits" | "restes"> | null>(null), [entier, setEntier] = useState(false);
  useEffect(() => { setVue(d); }, [d]);
  const f = vue.fiche, pubs = vue.publications.filter((x) => x.etat !== "enlevee"), prets = pubs.filter((x) => x.etat === "prete"), partis = pubs.filter((x) => x.etat !== "prete");
  const saisi = prixEcrit(prix), attendPrix = !!f?.demandePrix && !f.enLigne, texte = pubs.find((x) => x.copyText)?.copyText ?? "", reste = !!prets.length || (!!f && !f.enLigne);
  const manque = (f?.manque ?? []).filter((x) => !(attendPrix && /prix|price|loyer|rent/.test(x))), sansPrix = attendPrix && !manque.length && saisi == null && !prets.length;
  async function enLigne() {
    setBusy(true);
    try {
      const r = await api<Retour>(`/api/projects/${projectId}/photo-prete`, { body: { action: "en-ligne", id: vue.id, ...(attendPrix && saisi != null ? { prix: saisi } : {}) } });
      setVue(r.dossier); setSuite({ faits: r.faits, restes: r.restes });
    } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  }
  // La même image sur deux réseaux ne se montre qu'une fois, avec leurs deux noms.
  const visuels = prets.reduce<{ id: string; href: string; thumb: string; story: boolean; noms: string[] }[]>((l, x) => { const i = x.files[0], deja = i && l.find((v) => v.id === i.assetId); if (deja) deja.noms.push(x.networkLabel); else if (i) l.push({ id: i.assetId, href: i.href.replace(/[?&]download=1/, ""), thumb: i.thumb, story: x.format === "story", noms: [x.networkLabel] }); return l; }, []);
  const chezLui = vue.site.enLigne || !!vue.site.boutiques.length;
  // Une phrase dit exactement ce que fera le bouton : sa fiche, son site, ses publications, et ce qui partira avec.
  const reseaux = [...new Set(prets.map((x) => x.networkLabel))].join(", "), va = [
    f && !f.enLigne ? (vue.site.boutiques.length ? t(`la fiche va dans ta boutique ${vue.site.boutiques.join(", ")}`, `the page goes to your ${vue.site.boutiques.join(", ")} store`) : vue.site.enLigne ? t("la fiche passe sur ton site en ligne", "the page goes live on your site") : t("la fiche entre dans ton site, qui n'est pas encore en ligne", "the page joins your site, which isn't online yet")) : "",
    prets.length ? t(`${prets.length > 1 ? "tes publications sont prêtes" : "ta publication est prête"} à envoyer (${reseaux})`, `your post${prets.length > 1 ? "s are" : " is"} ready to send (${reseaux})`) : "",
  ].filter(Boolean).join(t(", et ", ", and "));
  return (
    <section className="@container mt-2 overflow-hidden rounded-2xl border border-line bg-card text-sm" data-photo-prete={vue.id} data-fait={vue.fait ? "1" : "0"} aria-label={vue.nom}>
      <header className="flex items-center gap-3 border-b border-line p-4">
        <img src={vue.photo} alt="" className="size-14 shrink-0 rounded-xl bg-paper-2 object-cover" />
        <div className="min-w-0">
          <p className="font-medium [overflow-wrap:anywhere]">{vue.nom}</p>
          <p className="text-muted">{vue.fait ? t("Tout est prêt et validé.", "Everything is ready and approved.") : t("Tout est prêt. Rien n'est en ligne sans ton accord.", "Everything is ready. Nothing goes live without your approval.")}</p>
        </div>
      </header>

      {f && (
        <div className="border-b border-line p-4" data-photo-fiche={f.genre}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="font-medium">{t(...FICHE[f.genre])}{f.enLigne && <Check className="ml-1.5 inline size-4 text-ok" aria-label={t("en ligne", "live")} />}</p>
            {f.prix && <p className="font-medium tabular-nums">{f.prix}</p>}
          </div>
          {f.texte && <p className="mt-1 line-clamp-3 text-ink-2 [overflow-wrap:anywhere]">{f.texte}</p>}
          {f.change.length > 0 && <p className="mt-1 text-muted">{t("Ce qui change : ", "What changes: ")}{f.change.join(", ")}.</p>}
          {attendPrix && (
            <label className="mt-3 flex flex-wrap items-center gap-2">
              <span>{t("Son prix", "Its price")}</span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-paper px-3 focus-within:border-ink"><input inputMode="decimal" value={prix} onChange={(e) => setPrix(e.target.value)} className="h-10 w-24 bg-transparent text-right text-base tabular-nums outline-none" aria-label={t("Son prix en euros", "Its price in euros")} data-photo-prix />&nbsp;€</span>
            </label>
          )}
          {manque.length > 0 && <p className="mt-2 text-ink-2">{t("Pour la mettre en ligne, il manque : ", "Before it goes live, it needs: ")}{manque.join(", ")}. <Link href={`/studio/${projectId}/${f.onglet}`} className="underline underline-offset-2">{t("Compléter", "Complete it")}</Link></p>}
          {f.fabricant && !f.enLigne && <p className="mt-2 text-xs text-muted">{t(`Fabricant : ${f.fabricant}, comme tes autres produits.`, `Maker: ${f.fabricant}, like your other products.`)}</p>}
          {f.avantDeVendre.length > 0 && !manque.length && <p className="mt-2 text-xs text-muted">{t("Avant de vendre, la loi demande aussi : ", "Before selling, the law also asks for: ")}{f.avantDeVendre.join(", ")}.</p>}
        </div>
      )}

      {prets.length > 0 && (
        <div className="p-4" data-photo-visuels>
          <ul className="flex flex-wrap items-end gap-3">
            {visuels.map((x) => { const noms = x.noms.join(t(" et ", " and ")); return (
              <li key={x.id} className={cx("min-w-0", x.story ? "w-28 @md:w-32" : "w-36 @md:w-44")}>
                <a href={x.href} target="_blank" rel="noreferrer"><img src={x.thumb} alt={t(`Visuel pour ${noms}`, `Visual for ${noms}`)} className="w-full rounded-lg border border-line" /></a>
                <p className="mt-1.5 text-xs text-muted">{noms}</p>
              </li>
            ); })}
          </ul>
          {texte && <><p className={cx("mt-3 whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]", !entier && "line-clamp-4")}>{texte}</p>{texte.length > 220 && <button type="button" onClick={() => setEntier(!entier)} className="mt-1 text-xs underline underline-offset-2">{entier ? t("Réduire", "Show less") : t("Lire tout le texte", "Read the full text")}</button>}</>}
          {prets.some((x) => x.raison) && <p className="mt-2 text-xs text-warn">{prets.find((x) => x.raison)!.raison}.</p>}
        </div>
      )}
      {partis.length > 0 && <ul className="divide-y divide-line px-4" data-photo-parties>{partis.map((x) => <PublicationAEnvoyer key={x.id} x={{ ...x, action: "" }} projectId={projectId} deja={x.etat === "publiee"} />)}</ul>}

      {suite && (suite.faits.length > 0 || suite.restes.length > 0) && (
        <div role="status" className="grid gap-1 border-t border-line px-4 py-3" data-photo-suite>
          {suite.faits.map((x) => <p key={x}><Check className="mr-1.5 inline size-4 text-ok" aria-hidden />{x}</p>)}
          {suite.restes.map((x) => <p key={x} className="text-ink-2">{x}</p>)}
        </div>
      )}
      {vue.conseil && !vue.fait && <p className="border-t border-line bg-paper-2 px-4 py-2.5 text-xs text-ink-2">{vue.conseil}</p>}
      {reste && (
        <footer className="border-t border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button loading={busy} disabled={sansPrix} title={sansPrix ? t("Écris d'abord son prix.", "Write its price first.") : undefined} onClick={enLigne} data-photo-en-ligne>{suite ? t("Finir ce qui reste", "Finish what's left") : !chezLui || !f ? t("Tout valider", "Approve everything") : manque.length ? t("Mettre en ligne ce qui est prêt", "Publish what's ready") : t("Tout mettre en ligne", "Put everything online")}</Button>
            {agentUi && <Button variant="ghost" icon={<Sparkles className="size-4" />} onClick={() => offer({ projectId, text: t(`Fais de ma photo de « ${vue.nom} » une vraie photo de campagne, pour la publication et la story.`, `Turn my photo of “${vue.nom}” into a real campaign photo, for the post and the story.`) })}>{t("En faire une photo de campagne", "Make it a campaign photo")}</Button>}
          </div>
          {va && <p className="mt-2 text-xs text-muted">{t("En un geste : ", "In one tap: ")}{va}.{vue.site.enLigne && vue.site.retouches && f && !f.enLigne && !vue.site.boutiques.length ? t(" Tes autres retouches du site partiront avec.", " Your other site edits go live with it.") : ""}</p>}
        </footer>
      )}
      {f?.enLigne && <p className="border-t border-line px-4 py-3"><Link href={`/studio/${projectId}/${f.onglet}`} className="inline-flex items-center gap-1.5 font-medium">{t("Voir la fiche", "See the page")}<ArrowRight className="size-4" aria-hidden /></Link></p>}
    </section>
  );
}
