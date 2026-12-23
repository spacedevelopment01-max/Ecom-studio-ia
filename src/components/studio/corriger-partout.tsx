"use client";
/**
 * « VOUS AVEZ CHANGÉ UN PRIX : L'ANCIEN EST ENCORE ÉCRIT AILLEURS » (22 décembre 2026). Le client change un prix, un nom, un
 * numéro dans un onglet ; ses publications, son site et ses publicités disent encore l'ancien. Cette bande le montre, phrase
 * par phrase, et corrige tout d'un geste. Rien à corriger : elle n'existe pas. « Laisser comme ça » : elle ne revient pas.
 * Même recherche, même correction et même retour en arrière que SINA (`/partout`, `studio.apply`). Aucune IA, aucune dépense.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Undo2 } from "lucide-react";
import type { PartoutVu } from "@/app/api/projects/[id]/partout/route";
import { api, Button, cx, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { insecables } from "@/lib/typographie";

const MODULES: Record<string, [string, string]> = { site: ["Site", "Site"], catalogue: ["Fiche", "Product page"], publications: ["Publication", "Post"], "publicités": ["Publicité", "Ad"], "vidéos": ["Vidéo", "Video"], blog: ["Article", "Article"] };

export function CorrigerPartout({ projectId }: { projectId: string }) {
  const { data, reload } = useApi<{ aCorriger: PartoutVu[] }>(`/api/projects/${projectId}/partout`);
  const [fait, setFait] = useState<{ nombre: number; revisions: string[]; aSavoir: string[] } | null>(null);
  // Chaque enregistrement dans le Studio peut laisser une ancienne valeur derrière lui : la liste se relit peu après.
  useEffect(() => {
    let h: ReturnType<typeof setTimeout> | undefined;
    const relire = (e: Event) => { const url = String((e as CustomEvent).detail ?? ""); if (/\/partout$/.test(url) || !url.includes(projectId)) return; clearTimeout(h); h = setTimeout(reload, 700); };
    window.addEventListener("studio:ecrit", relire); window.addEventListener("syna:refresh", reload);
    return () => { clearTimeout(h); window.removeEventListener("studio:ecrit", relire); window.removeEventListener("syna:refresh", reload); };
  }, [projectId, reload]);
  const liste = (data?.aCorriger ?? []).filter((x) => x.endroits.length);
  if (!liste.length && !fait) return null;
  return (
    <div className="mb-5 grid gap-3" data-partout>
      {fait && <Corrige projectId={projectId} fait={fait} onFini={() => { setFait(null); reload(); }} />}
      {liste.slice(0, 3).map((x) => <Fait key={x.changements.join() + x.empreinte} projectId={projectId} x={x} onFait={(r) => { setFait(r); reload(); }} onRelire={reload} />)}
    </div>
  );
}

function Corrige({ projectId, fait, onFini }: { projectId: string; fait: { nombre: number; revisions: string[]; aSavoir: string[] }; onFini: () => void }) {
  const t = useT(), toast = useToast(), [busy, setBusy] = useState(false);
  async function annuler() {
    setBusy(true);
    try { await api(`/api/projects/${projectId}/partout`, { body: { action: "annuler", revisions: fait.revisions } }); toast("ok", t("L'ancien texte est revenu partout.", "The previous text is back everywhere.")); onFini(); }
    catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-3 text-sm sm:px-5" role="status" data-partout-corrige>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium"><Check className="size-4 text-ok" aria-hidden />{t(fait.nombre > 1 ? `C'est corrigé à ${fait.nombre} endroits.` : "C'est corrigé.", fait.nombre > 1 ? `Fixed in ${fait.nombre} places.` : "Fixed.")}</p>
        <span className="flex gap-2">
          {fait.revisions.length > 0 && <Button size="sm" variant="ghost" loading={busy} onClick={annuler}><Undo2 className="size-4" /> {t("Annuler", "Undo")}</Button>}
          <Button size="sm" variant="ghost" onClick={onFini}>{t("Fermer", "Close")}</Button>
        </span>
      </div>
      {fait.aSavoir.map((s) => <p key={s} className="mt-1 text-muted">{s}</p>)}
    </div>
  );
}

function Fait({ projectId, x, onFait, onRelire }: { projectId: string; x: PartoutVu; onFait: (r: { nombre: number; revisions: string[]; aSavoir: string[] }) => void; onRelire: () => void }) {
  const t = useT(), toast = useToast();
  const [ouvert, setOuvert] = useState(false), [busy, setBusy] = useState(false);
  const [choix, setChoix] = useState<Record<string, boolean>>(() => Object.fromEntries(x.endroits.map((e) => [e.cle, e.sur])));
  const pris = x.endroits.filter((e) => choix[e.cle]), n = x.endroits.length;
  async function corriger() {
    setBusy(true);
    try {
      const r = await api<{ corriges: number; revisions: string[] }>(`/api/projects/${projectId}/partout`, { body: { action: "corriger", fait: x.fait, endroits: pris.map((e) => e.cle), empreinte: x.empreinte } });
      onFait({ nombre: pris.length, revisions: r.revisions, aSavoir: x.aSavoir });
    } catch (e) { toast("bad", (e as Error).message); onRelire(); } finally { setBusy(false); }
  }
  async function laisser() {
    setBusy(true);
    try { await api(`/api/projects/${projectId}/partout`, { body: { action: "laisser", changements: x.changements } }); onRelire(); } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <section className="rounded-2xl border border-line bg-card text-sm" data-partout-fait>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1 basis-72">
          <p className="font-medium [overflow-wrap:anywhere]">{t("Vous avez changé", "You changed")} {insecables(x.sujet)}</p>
          <p className="mt-0.5 text-muted">{t(n > 1 ? `L'ancien se lit encore à ${n} endroits.` : "L'ancien se lit encore à un endroit.", n > 1 ? `The old value still shows in ${n} places.` : "The old value still shows in one place.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" loading={busy} disabled={!pris.length || busy} onClick={corriger} data-partout-corriger>{pris.length > 1 ? t(`Corriger les ${pris.length}`, `Fix all ${pris.length}`) : t("Corriger", "Fix")}</Button>
          <Button size="sm" variant="secondary" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{t("Voir", "View")} <ChevronDown className={cx("size-4 transition", ouvert && "rotate-180")} /></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={laisser}>{t("Laisser comme ça", "Leave it")}</Button>
        </div>
      </div>
      {ouvert && (
        <ul className="grid gap-px overflow-hidden rounded-b-2xl border-t border-line bg-line">
          {x.endroits.map((e) => (
            <li key={e.cle} className="flex items-start gap-3 bg-card px-4 py-3 sm:px-5">
              <input type="checkbox" className="mt-1 size-4 accent-blue-600" checked={!!choix[e.cle]} onChange={(ev) => setChoix({ ...choix, [e.cle]: ev.target.checked })} aria-label={e.nom} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]"><Link href={e.lien} className="font-medium underline-offset-2 hover:underline">{t(...(MODULES[e.module] ?? [e.module, e.module]))} · {e.nom}</Link>{(e.etat || e.date) && <span className="text-xs text-muted">{[e.etat, e.date && new Date(`${e.date}T12:00:00`).toLocaleDateString(t("fr-FR", "en-GB"), { day: "numeric", month: "long" })].filter(Boolean).join(" · ")}</span>}</p>
                {e.extraits.slice(0, 3).map((y, i) => <p key={i} className="mt-1 text-muted [overflow-wrap:anywhere]"><span className="line-through decoration-ink/30">{insecables(y.avant)}</span> <span aria-hidden>→</span> <span className="text-ink">{insecables(y.apres)}</span></p>)}
                {e.doute && <p className="mt-1 text-xs text-warn">{t("À regarder :", "To check:")} {e.doute}.</p>}
              </div>
            </li>
          ))}
          {x.aRefaire.length > 0 && <li className="bg-card px-4 py-3 text-muted sm:px-5">{t(x.aRefaire.length > 1 ? `${x.aRefaire.length} images portent l'ancienne valeur dans leur dessin : elles sont à refaire avec SINA.` : "Une image porte l'ancienne valeur dans son dessin : elle est à refaire avec SINA.", `${x.aRefaire.length} image(s) have the old value drawn in: redo them with SINA.`)}</li>}
          {x.aSavoir.map((s) => <li key={s} className="bg-card px-4 py-3 text-muted sm:px-5">{s}</li>)}
        </ul>
      )}
    </section>
  );
}
