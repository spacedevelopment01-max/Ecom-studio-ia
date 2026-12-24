"use client";
/** Les fenêtres de « Votre site » : pages, menu, versions, ajout d'une section, mise en ligne. */
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowDown, ArrowUp, Check, Eye, Pencil, PencilLine, Plus, RotateCcw, Trash2, Wand2 } from "lucide-react";
import { api, Badge, Button, cx, formatDate, Input, Modal, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useProject } from "./project-context";
import { vouvoyer } from "./vouvoyer";
import { useDireASina } from "./contenus-commun";
import { ExportModal } from "./export-modal";
import { isPlatform } from "./platform-picker";
import type { Agir, EtatDuSite, LienMenu } from "./site-edition-types";

const SitePublication = dynamic(() => import("./site-publication").then((m) => m.SitePublication), { ssr: false });
const petit = "grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2 disabled:opacity-30";

/**
 * SINA LA DESSINE POUR LUI (23 décembre 2026) : sur un site dessiné, une page ou une partie de plus se demande avec ses mots. Elle est
 * dessinée dans l'allure de son site, montrée, puis ajoutée ; le prix s'affiche dans la conversation avant tout.
 */
function LaFaireDessiner({ titre, exemple, envoyer, onFait }: { titre: string; exemple: string; envoyer: (mots: string) => string; onFait: () => void }) {
  const t = useT(), { dire, busy, error } = useDireASina(), [mots, setMots] = useState("");
  return (
    <form className="grid gap-2 rounded-xl border border-ink p-3" data-ct-dessiner onSubmit={async (e) => { e.preventDefault(); if (mots.trim().length > 2 && await dire(envoyer(mots.trim()))) { setMots(""); onFait(); } }}>
      <p className="font-semibold">{titre}</p>
      <p className="text-sm text-muted">{t("Dites ce qu'elle doit raconter. SINA la dessine dans l'allure de votre site, vous la montre, puis l'ajoute. Le reste de votre site ne bouge pas.", "Say what it should tell. SINA draws it in the style of your site, shows it to you, then adds it. The rest of your site doesn't change.")}</p>
      <Textarea rows={2} maxLength={1200} value={mots} onChange={(e) => setMots(e.target.value)} placeholder={exemple} aria-label={titre} />
      <div className="flex flex-wrap items-center gap-2"><Button type="submit" loading={busy} disabled={mots.trim().length < 3} icon={<PencilLine className="size-4" />}>{t("Demander à SINA", "Ask SINA")}</Button><p className="min-w-0 flex-1 basis-48 text-xs text-muted">{t("Le prix s'affiche avant de commencer.", "The price is shown before anything starts.")}</p></div>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </form>
  );
}

export function FenetrePages({ open, onClose, etat, agir, occupe, aller }: { open: boolean; onClose: () => void; etat: EtatDuSite; agir: Agir; occupe: boolean; aller: (k: string) => void }) {
  const t = useT(), simples = etat.pages.filter((p) => p.suit), { dire, busy, error } = useDireASina();
  const [nouvelle, setNouvelle] = useState(""), [renomme, setRenomme] = useState<{ key: string; label: string } | null>(null), [sur, setSur] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} title={t("Les pages de votre site", "Your site's pages")} wide>
      <div className="grid gap-4">
        {etat.dessine && <LaFaireDessiner titre={t("Une page de plus, dessinée pour vous", "One more page, drawn for you")} exemple={t("Une page pour mes ateliers du samedi : ce qu'on y fait, le prix, comment s'inscrire", "A page for my Saturday workshops: what we do, the price, how to sign up")} envoyer={(m) => t(`Ajoute une page à mon site : ${m}`, `Add a page to my site: ${m}`)} onFait={onClose} />}
        <ul className="grid gap-2" data-ct-pages-liste>
          {etat.pages.filter((p) => !p.suit).map((p) => <li key={p.key} className="rounded-xl border border-line px-3 py-1.5">
            {renomme?.key === p.key ? <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await agir("page-renommer", { page: p.key, label: renomme.label })) setRenomme(null); }}>
              <Input autoFocus className="h-10 text-sm" value={renomme.label} maxLength={40} onChange={(e) => setRenomme({ ...renomme, label: e.target.value })} aria-label={t("Nouveau nom", "New name")} />
              <Button size="sm" type="submit" disabled={occupe || renomme.label.trim().length < 2}>{t("Valider", "Apply")}</Button><Button size="sm" variant="ghost" onClick={() => setRenomme(null)}>{t("Annuler", "Cancel")}</Button>
            </form> : <div className="flex items-center gap-1">
              <span className="min-w-0 flex-1 text-sm"><b className="font-medium">{p.label}</b> <span className="text-muted">· {p.sections.length > 1 ? t(`${p.sections.length} sections`, `${p.sections.length} sections`) : t("1 section", "1 section")}</span></span>
              <button type="button" className={petit} onClick={() => { aller(p.key); onClose(); }} aria-label={t(`Voir « ${p.label} »`, `View “${p.label}”`)}><Eye className="size-4" /></button>
              <button type="button" className={petit} onClick={() => setRenomme({ key: p.key, label: p.label })} aria-label={t(`Renommer « ${p.label} »`, `Rename “${p.label}”`)}><Pencil className="size-4" /></button>
              {p.obligatoire ? <span className="w-9 text-center text-[11px] text-muted" title={t("Tout site a besoin de cette page", "Every site needs this page")}>{t("fixe", "fixed")}</span> : <button type="button" className={petit} disabled={occupe} onClick={() => setSur(p.key)} aria-label={t(`Retirer « ${p.label} »`, `Remove “${p.label}”`)}><Trash2 className="size-4" /></button>}
            </div>}
            {sur === p.key && <div className="mb-2 mt-1 flex flex-wrap items-center gap-2 rounded-lg bg-warn-soft p-2 text-sm text-warn"><span className="min-w-0 flex-1">{t("Retirer cette page et son lien dans le menu ? Vous pourrez l'annuler.", "Remove this page and its menu link? You can undo it.")}</span><Button size="sm" loading={occupe} onClick={async () => { await agir("page-retirer", { page: p.key }); setSur(null); }}>{t("Retirer", "Remove")}</Button><Button size="sm" variant="ghost" onClick={() => setSur(null)}>{t("Garder", "Keep")}</Button></div>}
          </li>)}
          {simples.length > 0 && <li className="grid gap-2 rounded-xl border border-line px-3 py-3 text-sm" data-ct-fiches-simples>
            <p><b className="font-medium">{simples.length > 1 ? t(`${simples.length} fiches produit simples`, `${simples.length} simple product pages`) : t(`La fiche simple de « ${simples[0].label} »`, `The simple page of “${simples[0].label}”`)}</b> <span className="text-muted">· {simples.length > 1 ? simples.slice(0, 4).map((p) => p.label).join(", ") + (simples.length > 4 ? "…" : "") + " · " : ""}{simples.length > 1 ? t("faites toutes seules avec vos photos, vos prix et vos descriptions", "made automatically from your photos, prices and descriptions") : t("faite toute seule avec ses photos, son prix et sa description", "made automatically from its photos, price and description")}</span></p>
            <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" loading={busy} icon={<PencilLine className="size-3.5" />} onClick={async () => { const l = simples.slice(0, 4).map((p) => `« ${p.label} »`).join(", "); if (await dire(simples.length > 1 ? t(`Écris les fiches de ${l} dans la mise en page de ma fiche produit.`, `Write the pages of ${l} in the layout of my product page.`) : t(`Écris la fiche de ${l} dans la mise en page de ma fiche produit.`, `Write the page of ${l} in the layout of my product page.`))) onClose(); }}>{simples.length > 4 ? t("Faire écrire les 4 premières par SINA", "Have SINA write the first 4") : simples.length > 1 ? t("Les faire écrire par SINA", "Have SINA write them") : t("La faire écrire par SINA", "Have SINA write it")}</Button><p className="min-w-0 flex-1 basis-48 text-xs text-muted">{t("Dans la mise en page de votre fiche dessinée. Le prix s'affiche avant de commencer.", "In the layout of your drawn page. The price is shown before anything starts.")}</p></div>
            {error && <p role="alert" className="text-bad">{error}</p>}
          </li>}
        </ul>
        <form className="grid gap-2 rounded-xl bg-paper-2 p-3 sm:grid-cols-[1fr_auto]" onSubmit={async (e) => { e.preventDefault(); if (await agir("page-ajouter", { label: nouvelle.trim() })) { setNouvelle(""); onClose(); } }}>
          {etat.dessine && <p className="text-sm text-muted sm:col-span-2">{t("Ou une page simple, tout de suite et gratuitement : vous écrivez ses textes et posez sa photo vous-même.", "Or a simple page, right away and free: you write its text and add its photo yourself.")}</p>}
          <Input value={nouvelle} maxLength={40} onChange={(e) => setNouvelle(e.target.value)} placeholder={t("Le nom de la nouvelle page, par exemple « Nos ateliers »", "New page name, e.g. “Our workshops”")} aria-label={t("Nom de la nouvelle page", "New page name")} data-ct-nouvelle-page />
          <Button type="submit" loading={occupe} disabled={nouvelle.trim().length < 2} icon={<Plus className="size-4" />}>{t("Ajouter la page", "Add page")}</Button>
        </form>
      </div>
    </Modal>
  );
}

export function FenetreMenu({ open, onClose, etat, agir, occupe }: { open: boolean; onClose: () => void; etat: EtatDuSite; agir: Agir; occupe: boolean }) {
  const t = useT();
  // Ce qu'il a changé sans l'enregistrer encore : gardé si le site change ailleurs pendant ce temps, oublié quand la fenêtre se ferme (elle le remontrait
  // en se rouvrant, comme si c'était enregistré).
  const [brouillon, setBrouillon] = useState<LienMenu[] | null>(null), menu = brouillon ?? etat.menu;
  const setMenu = (f: (m: LienMenu[]) => LienMenu[]) => setBrouillon((b) => f(b ?? etat.menu));
  const fermer = () => { setBrouillon(null); onClose(); };
  const change = JSON.stringify(menu) !== JSON.stringify(etat.menu), sansTexte = menu.some((m) => !m.label.trim());
  const bouger = (i: number, s: number) => setMenu((m) => { const n = [...m]; const [x] = n.splice(i, 1); n.splice(i + s, 0, x); return n; });
  const mettre = (i: number, v: Partial<LienMenu>) => setMenu((m) => m.map((x, j) => (j === i ? { ...x, ...v } : x)));
  return (
    <Modal open={open} onClose={fermer} title={t("Le menu de votre site", "Your site's menu")} wide>
      <div className="grid gap-4">
        <p className="text-sm text-muted">{t("Les liens en haut de toutes vos pages, dans l'ordre où vos visiteurs les lisent.", "The links at the top of every page, in the order visitors read them.")}</p>
        {!menu.length && <p className="rounded-xl bg-paper-2 p-4 text-sm">{t("Le menu est vide. Ajoutez un lien, ou laissez le Studio le remplir d'après vos pages.", "The menu is empty. Add a link, or let the Studio fill it from your pages.")}</p>}
        <ul className="grid gap-2" data-ct-menu-liste>
          {menu.map((m, i) => <li key={i} className="grid gap-2 rounded-xl border border-line p-2 sm:flex sm:items-center">
            <Input className="h-10 text-sm sm:w-48" value={m.label} maxLength={60} onChange={(e) => mettre(i, { label: e.target.value })} aria-label={t("Texte du lien", "Link text")} />
            <Select className="h-10 py-0 text-sm sm:flex-1" value={m.to} onChange={(e) => mettre(i, { to: e.target.value })} aria-label={t("Page du lien", "Link page")}>{etat.destinations.map((d) => <option key={d.vers} value={d.vers}>{d.label}</option>)}</Select>
            <div className="flex items-center justify-end">
              {!!m.children?.length && <span className="mr-1 text-xs text-muted">{t(`+ ${m.children.length} sous-liens`, `+ ${m.children.length} sub-links`)}</span>}
              <button type="button" className={petit} disabled={!i} onClick={() => bouger(i, -1)} aria-label={t("Monter", "Move up")}><ArrowUp className="size-4" /></button>
              <button type="button" className={petit} disabled={i === menu.length - 1} onClick={() => bouger(i, 1)} aria-label={t("Descendre", "Move down")}><ArrowDown className="size-4" /></button>
              <button type="button" className={petit} onClick={() => setMenu((x) => x.filter((_, j) => j !== i))} aria-label={t(`Retirer « ${m.label} »`, `Remove “${m.label}”`)}><Trash2 className="size-4" /></button>
            </div>
          </li>)}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} disabled={menu.length >= 12} title={menu.length >= 12 ? t("12 liens au plus dans le menu : retirez-en un pour en ajouter un autre.", "12 links at most in the menu: remove one to add another.") : undefined} onClick={() => { const d = etat.destinations.find((x) => !menu.some((m) => m.to === x.vers)) ?? etat.destinations[0]; if (d) setMenu((x) => [...x, { label: d.label, to: d.vers }]); }}>{t("Ajouter un lien", "Add a link")}</Button>
            <Button size="sm" variant="ghost" icon={<Wand2 className="size-3.5" />} disabled={occupe} onClick={async () => { if (await agir("menu-calcule")) setBrouillon(null); }}>{t("Refaire d'après mes pages", "Rebuild from my pages")}</Button>
          </div>
          <Button size="sm" loading={occupe} disabled={!change || !menu.length || sansTexte} title={!menu.length ? t("Gardez au moins un lien dans le menu.", "Keep at least one link in the menu.") : sansTexte ? t("Un lien n'a pas de texte : écrivez-le, ou retirez-le.", "A link has no text: write it, or remove it.") : undefined} onClick={async () => { if (await agir("menu", { menu })) fermer(); }} data-ct-enregistrer-menu>{t("Enregistrer le menu", "Save menu")}</Button>
        </div>
      </div>
    </Modal>
  );
}

export function FenetreVersions({ open, onClose, etat, agir, occupe }: { open: boolean; onClose: () => void; etat: EtatDuSite; agir: Agir; occupe: boolean }) {
  const t = useT();
  const nom = (q: string | null) => q ?? t("Travail de SINA", "SINA's work");
  return (
    <Modal open={open} onClose={onClose} title={t("Vos versions", "Your versions")}>
      <p className="mb-3 text-sm text-muted">{t("Chaque changement garde la version d'avant. Revenir en arrière n'efface rien.", "Every change keeps the previous version. Going back erases nothing.")}</p>
      <ul className="grid gap-2" data-ct-versions-liste>
        <li className="flex items-center gap-2 rounded-xl border border-signal p-3 text-sm"><span className="min-w-0 flex-1"><b className="font-medium">{nom(etat.actuelle.quoi)}</b><span className="block text-xs text-muted">{formatDate(etat.actuelle.le)}</span></span><Badge tone="ok">{t("Affichée", "Showing")}</Badge></li>
        {etat.versions.map((v) => <li key={v.rev} className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm"><span className="min-w-0 flex-1"><b className="font-medium">{nom(v.quoi)}</b><span className="block text-xs text-muted">{formatDate(v.le)}</span></span><Button size="sm" variant="secondary" disabled={occupe} icon={<RotateCcw className="size-3.5" />} onClick={async () => { if (await agir("restaurer", { version: v.rev })) onClose(); }}>{t("Revenir à celle-ci", "Go back to this")}</Button></li>)}
      </ul>
      {!etat.versions.length && <p className="mt-3 text-sm text-muted">{t("Aucune version d'avant pour l'instant : elles apparaissent à votre premier changement.", "No earlier version yet: they appear with your first change.")}</p>}
    </Modal>
  );
}

export function FenetreAjouter({ open, onClose, projectId, rev, ou, apres, dessine, ajouter, occupe }: { open: boolean; onClose: () => void; projectId: string; rev: number; ou: string; /** Le nom de la section après laquelle elle se pose. */ apres?: string | null; dessine?: boolean; ajouter: (id: string) => Promise<void>; occupe: boolean }) {
  const t = useT();
  const { data, error, reload } = useApi<{ sections: { id: string; titre: string; famille: string; quoi: string }[] }>(open ? `/api/projects/${projectId}/custom-theme/edit?quoi=sections` : null);
  const [famille, setFamille] = useState<string | null>(null), [choix, setChoix] = useState<string | null>(null);
  const familles = [...new Set((data?.sections ?? []).map((s) => s.famille))], f = famille ?? familles[0] ?? null, liste = (data?.sections ?? []).filter((s) => s.famille === f);
  useEffect(() => { if (liste.length && !liste.some((s) => s.id === choix)) setChoix(liste[0].id); }, [f, data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal open={open} onClose={onClose} title={t(`Ajouter une section à « ${ou} »`, `Add a section to “${ou}”`)} xl>
      {error ? <p role="alert" className="text-sm">{error} <Button size="sm" variant="secondary" onClick={() => reload()}>{t("Réessayer", "Retry")}</Button></p> : !data ? <Spinner /> : <div className="grid gap-4" data-ct-ajout>
        {dessine && <>
          <LaFaireDessiner titre={t("Une section dessinée pour vous", "A section drawn for you")} exemple={t("Ma livraison : où je livre, combien ça coûte, quand on reçoit", "My delivery: where I deliver, what it costs, when it arrives")} envoyer={(m) => t(`Ajoute une partie à ma page « ${ou} »${apres ? `, juste après « ${apres} »` : ""} : ${m}`, `Add a section to my “${ou}” page${apres ? `, right after “${apres}”` : ""}: ${m}`)} onFait={onClose} />
          <p className="text-sm text-muted">{t("Ou posez vous-même une section toute prête, gratuitement :", "Or place a ready-made section yourself, free:")}</p>
        </>}
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("Familles de sections", "Section families")}>{familles.map((x) => <button key={x} type="button" role="tab" aria-selected={x === f} onClick={() => setFamille(x)} className={cx("h-9 shrink-0 rounded-full border px-3 text-sm", x === f ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{x}</button>)}</div>
        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <ul className="grid max-h-[46dvh] content-start gap-1.5 overflow-y-auto pr-1">{liste.map((s) => <li key={s.id}><button type="button" onClick={() => setChoix(s.id)} aria-pressed={s.id === choix} className={cx("w-full rounded-xl border p-3 text-left text-sm font-medium", s.id === choix ? "border-signal bg-signal-soft/40" : "border-line hover:border-ink")}>{s.titre}</button></li>)}</ul>
          <div className="grid content-start gap-3">
            {choix && <ApercuSection key={choix} src={`/api/projects/${projectId}/custom-theme?embed=1&section=${encodeURIComponent(choix)}&rev=${rev}`} titre={liste.find((s) => s.id === choix)?.titre ?? ""} />}
            <p className="text-sm text-muted">{t("La section arrive aux couleurs de votre marque, avec des repères à la place des textes : cliquez dessus pour les écrire.", "The section arrives in your brand colours, with markers in place of text: click them to write yours.")}</p>
            <Button className="justify-self-start" loading={occupe} disabled={!choix} icon={<Plus className="size-4" />} onClick={() => { if (choix) void ajouter(choix); }} data-ct-ajouter-celle-ci>{t("Ajouter cette section", "Add this section")}</Button>
          </div>
        </div>
      </div>}
    </Modal>
  );
}
function ApercuSection({ src, titre }: { src: string; titre: string }) {
  const [l, setL] = useState(0), [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => { if (!el) return; const ro = new ResizeObserver(() => setL(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, [el]);
  const s = l ? Math.min(1, l / 1280) : 0.5;
  return <div ref={setEl} className="h-[40dvh] overflow-hidden rounded-xl border border-line bg-paper-2"><iframe title={titre} src={src} className="block border-0 bg-white" style={{ width: 1280, height: `calc(40dvh / ${s})`, transform: `scale(${s})`, transformOrigin: "0 0" }} /></div>;
}

/** Une note qui parle d'une information attendue (« une ligne attend… », « toute la section attend… »). */
const attendUneInfo = (x: string) => / attend(?:ent)? /.test(x);
/** Ces phrases sont celles de SINA, qui tutoie ; l'écran, lui, dit « vous ». */

export function FenetreEnLigne({ open, onClose, projectId, etat, relire, aller }: { open: boolean; onClose: () => void; projectId: string; etat: EtatDuSite; relire: () => void; aller: (page: string) => void }) {
  const t = useT(), toast = useToast(), { data: projet } = useProject();
  const { data, error, reload, loading } = useApi<{ bloquants: string[]; aSavoir: string[] }>(open ? `/api/projects/${projectId}/custom-theme/edit?quoi=manques&rev=${etat.rev}` : null);
  const [occupe, setOccupe] = useState(false), [suite, setSuite] = useState<"publier" | "exporter" | null>(null);
  const sina = useDireASina(), attendus = data ? [...data.bloquants, ...data.aSavoir.filter(attendUneInfo)] : [];
  /** Tout ce qui manque part à SINA : elle pose les questions une par une et écrit les réponses au bon endroit. */
  const avecSina = attendus.length > 0 && <div className="grid gap-1"><Button size="sm" variant="secondary" className="justify-self-start" loading={sina.busy} onClick={() => void sina.dire(t(`Voici ce qui manque encore sur mon site : ${attendus.join(" ; ")}. Pose-moi les questions une par une, puis écris mes réponses au bon endroit.`, `Here is what's still missing on my site: ${attendus.join("; ")}. Ask me the questions one at a time, then write my answers in the right place.`)).then(onClose)} data-ct-avec-sina>{t("Répondre à SINA", "Answer SINA")}</Button>{sina.error && <p role="alert" className="text-xs text-bad">{sina.error}</p>}</div>;
  const pret = etat.prepare?.aJour ? etat.prepare : null;
  // Le site a changé pendant qu'il choisissait comment l'installer : la première fenêtre revient le dire, sinon plus aucune ne s'ouvrait.
  useEffect(() => { if (suite === "exporter" && !pret) setSuite(null); }, [suite, pret]);
  async function preparer() {
    if (occupe) return;
    setOccupe(true);
    try {
      const r = await api<{ ok: boolean; bloquants?: string[] }>(`/api/projects/${projectId}/custom-theme/edit`, { body: { action: "preparer", rev: etat.rev } });
      if (r.ok) toast("ok", t("Votre site est prêt.", "Your site is ready.")); else reload();
      relire();
    } catch (e) { toast("bad", (e as Error).message); } finally { setOccupe(false); }
  }
  useEffect(() => { const on = () => reload(); addEventListener("studio:entreprise-a-jour", on); return () => removeEventListener("studio:entreprise-a-jour", on); }, [reload]);
  const plateforme = projet && isPlatform(projet.project.platform) ? projet.project.platform : "shopify";
  return <>
    <Modal open={open && !suite} onClose={onClose} title={etat.services ? t("Mettre votre site en ligne", "Put your site live") : t("Envoyer votre site en boutique", "Send your site to your store")} wide>
      <div className="grid gap-4" data-ct-fenetre-ligne>
        {error ? <p role="alert" className="text-sm">{error} <Button size="sm" variant="secondary" onClick={() => reload()}>{t("Réessayer", "Retry")}</Button></p> : !data || loading ? <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> {t("Le Studio relit chaque page…", "The Studio is reading every page…")}</div> : data.bloquants.length ? <>
          <div><p className="font-semibold">{data.bloquants.length > 1 ? t(`${data.bloquants.length} choses manquent avant la mise en ligne`, `${data.bloquants.length} things are missing before going live`) : t("Une chose manque avant la mise en ligne", "One thing is missing before going live")}</p><p className="text-sm text-muted">{t("Cliquez sur ces endroits dans l'aperçu pour les compléter, ou demandez-le à SINA.", "Click those spots in the preview to complete them, or ask SINA.")}</p></div>
          <ul className="grid max-h-[44dvh] gap-2 overflow-y-auto" data-ct-manques>{data.bloquants.map((b) => {
            const page = etat.pages.find((p) => b.startsWith(`${p.label} › `));
            return <li key={b} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm"><span className="min-w-0">{vouvoyer(b)}</span>{page && <Button size="sm" variant="ghost" className="shrink-0" onClick={() => { aller(page.key); onClose(); }}>{t("Y aller", "Go there")}</Button>}{!page && /photos de (tes|vos) produits/i.test(b) && <a className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium underline" href={`/studio/${projectId}/catalogue`}>{t("Ouvrir le catalogue", "Open the catalog")}</a>}</li>;
          })}</ul>
          <div className="flex flex-wrap items-start gap-2">{avecSina}<Button size="sm" variant="secondary" onClick={() => window.dispatchEvent(new CustomEvent("studio:entreprise"))}>{t("Compléter les informations de l'entreprise", "Complete business details")}</Button></div>
        </> : <>
          <p className="flex items-start gap-2 rounded-xl bg-ok-soft p-3 text-sm text-ok"><Check className="mt-0.5 size-4 shrink-0" /> {data.aSavoir.some(attendUneInfo) ? t("Votre site peut partir. Les endroits auxquels il manque une information restent cachés : la liste est juste dessous.", "Your site can go. Spots still missing information stay hidden: the list is just below.") : t("Rien ne manque : chaque page a ses textes et ses photos.", "Nothing is missing: every page has its text and photos.")}</p>
          {data.aSavoir.length > 0 && <details className="rounded-xl border border-line p-3 text-sm"><summary className="cursor-pointer font-medium">{t(`Bon à savoir (${data.aSavoir.length})`, `Good to know (${data.aSavoir.length})`)}</summary>{data.aSavoir.some(attendUneInfo) && <div className="mt-2 grid gap-2"><p>{t("Donnez ces informations à SINA : elle les écrit au bon endroit et elles s'affichent.", "Give SINA this information: it writes it in the right place and it shows up.")}</p>{avecSina}</div>}<ul className="mt-2 grid list-disc gap-1.5 pl-5 text-muted">{data.aSavoir.map((x) => <li key={x}>{vouvoyer(x)}</li>)}</ul></details>}
          {!pret && !!etat.prepare && !etat.prepare.retouche && <p className="text-sm" data-ct-info-changee>{t("Une information de votre projet a changé depuis la dernière préparation : un horaire, un prix, une adresse… Le site prêt la reprendra.", "Some of your project's information has changed since the last preparation: opening hours, a price, an address… The ready site will pick it up.")}</p>}
          {!pret ? <div className="grid gap-2"><Button className="justify-self-start" loading={occupe} onClick={() => void preparer()} data-ct-preparer>{t("Ce site me va : le préparer", "I'm happy with it: prepare it")}</Button><p className="text-sm text-muted">{t("Le Studio en garde une version prête. Rien n'est publié à cette étape.", "The Studio keeps a ready version. Nothing is published at this step.")}</p></div>
            : <div className="flex flex-wrap items-center gap-2"><Button onClick={() => setSuite(etat.services ? "publier" : "exporter")} data-ct-continuer>{etat.services ? t("Choisir l'adresse et publier", "Choose the address and publish") : t("Choisir comment l'installer", "Choose how to install it")}</Button>{etat.services && <Button variant="ghost" onClick={() => setSuite("exporter")}>{t("Le télécharger", "Download it")}</Button>}</div>}
        </>}
      </div>
    </Modal>
    {suite === "publier" && <SitePublication open onClose={() => { setSuite(null); relire(); }} projectId={projectId} />}
    {suite === "exporter" && pret && <ExportModal open onClose={() => setSuite(null)} projectId={projectId} versionId={pret.versionId} fingerprint={`v${pret.numero}`} platform={plateforme} business={etat.services ? "services" : "products"} hasProductTemplates={!etat.services} deSina />}
  </>;
}
