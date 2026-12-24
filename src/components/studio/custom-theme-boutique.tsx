"use client";
/**
 * « Votre site » : le site monté par SINA, dans l'onglet Boutique (demande du propriétaire du 9 novembre 2026 : « la
 * sélection des éléments à changer doit se faire dans l'onglet Boutique pour que le client le voie en plus grand » ; « ça
 * c'est obligatoire et pour chaque détail des sections »). Le client clique sur ce qu'il veut changer : il le change
 * lui-même (texte, photo, couleur, lien, masquer) ou il le demande à SINA. À côté de l'aperçu : les sections de la page
 * (ajouter, déplacer, cacher, copier, retirer), les pages, le menu, ses versions, et la mise en ligne. Tout est gratuit et
 * s'annule ; seule une demande à SINA passe par la conversation.
 */
import { useAdresse } from "./adresse";
import { useALEcran } from "./a-l-ecran";
import { useApercu } from "./apercu-qui-arrive";
import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Crosshair, ExternalLink, FileText, Layers, Menu as MenuIcon, Monitor, PencilLine, Redo2, Rocket, Smartphone, Store, Tablet, Undo2, History, X } from "lucide-react";
import { api, Badge, Button, cx, Select, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { useAgentPanel } from "./agent-ui-context";
import { PanneauElement, PanneauSections } from "./site-edition-panneaux";
import { FenetreAjouter, FenetreEnLigne, FenetreMenu, FenetrePages, FenetreVersions } from "./site-edition-fenetres";
import type { Agir, Designe, EtatDuSite } from "./site-edition-types";
import { garder, lireGarde, useGarde } from "./garde";
import { useGestes } from "./gestes";

export type CustomThemeInfo = { rev: number; family: string; style: string; chosen: boolean; pages: { key: string; label: string; /** La fiche d'un produit de son catalogue. */ produit?: boolean }[]; sampleTexts: boolean; /** Repère des photos du catalogue : l'aperçu se recharge dès qu'un produit reçoit sa photo. */ photos?: string } | null;

const LARGEURS = { ordinateur: 1280, tablette: 820, telephone: 390 } as const;
type Appareil = keyof typeof LARGEURS;
const APPAREILS = Object.keys(LARGEURS) as Appareil[];
/** Ces gestes se répètent exprès (« Monter » deux fois) ; pour les autres, un double clic ne compte qu'une fois : une seule copie, une seule page de plus. */
const SE_REPETE = new Set(["deplacer", "annuler", "retablir"]);

/** Message envoyé à SINA pour un élément désigné (format lu par SINA, voir la consigne de l'étape 6). */
export function designationMessage(p: Pick<Designe, "uid" | "page" | "kind" | "path" | "text" | "src" | "role">, pageLabel: string, ask: string): string {
  const where = [`section ${p.uid}`, p.page ? `page ${pageLabel}` : "", p.kind, p.path ? `adresse ${p.path}` : "", p.src ? `photo ${p.src}` : "", p.text ? `« ${p.text.slice(0, 160)} »` : ""].filter(Boolean).join(" · ");
  return `[Élément désigné · ${where}] ${ask.trim()}`;
}

export function CustomThemeBoutique({ projectId, onShowStore, dessins, pageVoulue }: { projectId: string; onShowStore?: () => void; /** La page à montrer d'abord (celle qui vient d'être posée). */ pageVoulue?: string | null; /** Les dessins de ce site ; `neufs` : dessinés depuis, ils attendent sa réponse. */ dessins?: { ouvrir: () => void; neufs: boolean } | null }) {
  const t = useT(), toast = useToast();
  const { data: info, reload: relireInfo } = useApi<CustomThemeInfo>(`/api/projects/${projectId}/custom-theme/info`);
  const { data: etat, reload: relireEtat, error: erreurEtat } = useApi<EtatDuSite | null>(`/api/projects/${projectId}/custom-theme/edit`);
  const { setOpen: openSina } = useAgentPanel();
  const cadre = useRef<HTMLIFrameElement>(null), boite = useRef<HTMLDivElement>(null), zone = useRef<HTMLDivElement>(null), defile = useRef(0), aRevoir = useRef<string | null>(null);
  // Lot 4 : le clic désigne tout de suite (« le client clique sur n'importe quel élément ») ; « Naviguer » rend les liens.
  const [page, setPage] = useState<string | null>(pageVoulue ?? null), [picking, setPicking] = useState(true);
  // L'ordinateur d'un site ne se lit pas sur un téléphone : l'aperçu y commence en vue téléphone. Son choix, lui, se retrouve à la visite d'après.
  const [petit, setPetit] = useState(false), [appareil, setAppareil] = useGarde<Appareil>("site:appareil", petit ? "telephone" : "ordinateur", APPAREILS);
  useEffect(() => setPetit(window.matchMedia("(max-width: 640px)").matches), []);
  // La page qu'il regardait aussi (celle qui n'existe plus laisse la place à l'accueil).
  const clePage = `site:page:${projectId}`;
  useEffect(() => { const g = pageVoulue ? null : lireGarde(clePage); if (g) setPage((p) => p ?? g); }, [clePage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (page) garder(clePage, page); }, [clePage, page]);
  useALEcran("page", page ?? "accueil");
  const [designe, setDesigne] = useState<Designe | null>(null), [sent, setSent] = useState(""), [pose, setPose] = useState(false);
  const [volet, setVolet] = useState<"sections" | null>(null), [fenetre, setFenetre] = useState<"pages" | "menu" | "versions" | "ligne" | null>(null);
  const [ajout, setAjout] = useState<{ apres: string | null } | null>(null), [choisie, setChoisie] = useState<string | null>(null);
  const [boiteL, setBoiteL] = useState(0), [zoneL, setZoneL] = useState(0);
  const [poser, setPoser] = useState<string | null>(null), [posee, setPosee] = useState(false);
  // Nouvelle version (SINA a modifié le thème) : relecture régulière, l'aperçu se recharge sur la page en cours.
  useEffect(() => { const h = setInterval(() => relireInfo(), 5000); return () => clearInterval(h); }, [relireInfo]);
  // Coordonnées corrigées dans « Votre entreprise » : l'aperçu se recharge tout de suite.
  const [maj, setMaj] = useState(0);
  useEffect(() => { const on = () => { setMaj((n) => n + 1); relireInfo(); relireEtat(); }; addEventListener("studio:entreprise-a-jour", on); return () => removeEventListener("studio:entreprise-a-jour", on); }, [relireInfo, relireEtat]);
  const cleApercu = `${info?.rev ?? ""}:${info?.photos ?? ""}:${maj}`, apercu = useApercu(cleApercu);
  const rev = info?.rev ?? null;
  useEffect(() => { if (rev !== null) relireEtat(); }, [rev, relireEtat]);
  useEffect(() => {
    const el = boite.current, z = zone.current;
    if (!el || !z) return;
    const ro = new ResizeObserver(() => { setBoiteL(el.clientWidth); setZoneL(z.clientWidth); });
    ro.observe(el); ro.observe(z);
    return () => ro.disconnect();
  }, [info === null]);
  const post = useCallback((m: object) => cadre.current?.contentWindow?.postMessage({ source: "ct-studio", ...m }, "*"), []);
  // Venu de « Mes créations » › « Mon site » : le clic sur une photo du site y pose la création (atelier, placer.ts). Venu du catalogue : la fiche de ce produit.
  useAdresse((u) => { const p = u.get("poser"), pg = u.get("page"); if (p) { setPosee(false); setPoser(p); } if (pg) { defile.current = 0; setPage(pg); post({ type: "go", page: pg }); return ["page"]; } });
  const current = info?.pages.find((p) => p.key === page)?.key ?? info?.pages[0]?.key ?? "home";
  useEffect(() => {
    const on = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.source !== "ct-preview" || e.source !== cadre.current?.contentWindow) return;
      if (d.type === "ready") {
        post({ type: "go", page: current });
        if (picking) post({ type: "pick", on: true });
        if (aRevoir.current) { post({ type: "voir", uid: aRevoir.current }); aRevoir.current = null; } else if (defile.current) post({ type: "defile", y: defile.current });
      }
      if (d.type === "defile" && typeof d.y === "number") defile.current = d.y;
      if (d.type === "page" && typeof d.page === "string") setPage(d.page);
      if (d.type === "picked") { setDesigne({ uid: String(d.uid), page: d.page ?? null, kind: String(d.kind), tag: d.tag ?? null, path: d.path ?? null, text: d.text ?? null, src: d.src ?? null, role: d.role ?? null }); setChoisie(String(d.uid)); setSent(""); }
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [current, picking, post]);

  /**
   * Un geste du client : enregistré tout de suite, l'aperçu se recharge au même endroit. Chacun attend le précédent et part de la version qu'il a laissée :
   * aucun n'est avalé, et un élément désigné entre-temps reste désigné.
   */
  const { busy, faire } = useGestes(() => {}), occupe = busy ?? (pose ? "poser" : null), version = useRef(0), enCours = useRef(new Set<string>());
  useEffect(() => { if (etat) version.current = etat.rev; }, [etat]);
  const agir: Agir = async (action, extra = {}) => {
    const vise = designe, cle = JSON.stringify([action, extra]);
    if (!etat || (!SE_REPETE.has(action) && enCours.current.has(cle))) return null;
    enCours.current.add(cle);
    try {
      return await faire(action, async () => {
        const r = await api<{ rev: number; dit: string; uid?: string; page?: string }>(`/api/projects/${projectId}/custom-theme/edit`, { body: { ...extra, action, rev: version.current } });
        version.current = r.rev;
        toast("ok", r.dit);
        if (r.uid) { aRevoir.current = r.uid; setChoisie(r.uid); }
        if (r.page) { setPage(r.page); if (!r.uid) defile.current = 0; }
        setDesigne((x) => (x === vise ? null : x));
        await Promise.all([relireInfo(), relireEtat()]);
        return r;
      });
    } catch (e) {
      toast("bad", (e as Error).message);
      await Promise.all([relireInfo(), relireEtat()]);
      return null;
    } finally { enCours.current.delete(cle); }
  };
  const lire = useCallback((d: Designe) => api(`/api/projects/${projectId}/custom-theme/edit`, { body: { action: "lire", uid: d.uid, path: d.path, tag: d.tag, text: d.text, src: d.src } }), [projectId]);

  if (!info) return null;
  const label = (k: string | null) => info.pages.find((p) => p.key === k)?.label ?? k ?? "", rangees = info.pages.filter((p) => p.produit).length > 1;
  const allerA = (k: string) => { defile.current = 0; setPage(k); setDesigne(null); setChoisie(null); post({ type: "go", page: k }); };
  const L = LARGEURS[appareil], scale = boiteL > 0 && boiteL < L ? boiteL / L : 1, height = 760;
  // La place se mesure sur l'ensemble, jamais sur l'aperçu que le panneau rétrécit : sinon les deux se poussent sans fin.
  const large = zoneL >= 960;

  async function demander(ask: string) {
    if (!designe || !ask.trim()) return false;
    try {
      const view = await api<{ conversationId: string }>("/api/syna/open", { body: { projectId } });
      await api(`/api/syna/${view.conversationId}`, { body: { requestId: crypto.randomUUID(), text: designationMessage(designe, label(designe.page), ask), attachmentIds: [] } });
      // Le fil de SINA s'ouvre et se relit : le client suit la modification en direct.
      openSina(true);
      window.dispatchEvent(new CustomEvent("syna:refresh"));
      setSent(ask.trim()); setDesigne(null); post({ type: "unpick" });
      return true;
    } catch (e) { toast("bad", (e as Error).message); return false; }
  }
  async function poserIci() {
    if (!poser || !designe?.src || occupe) return;
    setPose(true);
    try {
      await api(`/api/projects/${projectId}/atelier`, { body: { action: "poser", creationId: poser, cible: "site", uid: designe.uid, src: designe.src } });
      setPosee(true); setPoser(null); setDesigne(null); post({ type: "unpick" }); relireInfo();
      try { const u = new URL(window.location.href); u.searchParams.delete("poser"); window.history.replaceState(null, "", u.toString()); } catch { /* adresse inchangée */ }
    } catch (e) { toast("bad", (e as Error).message); } finally { setPose(false); }
  }
  // En ligne : c'est ce qui compte d'abord. Le reste (préparation, changements qui attendent) vient après.
  const live = etat?.enLigne ?? null;
  const pastille = !etat ? null : live ? <Badge tone={live.aJour ? "ok" : "warn"}>{live.aJour ? t("En ligne", "Online") : t("En ligne, des changements attendent", "Online, changes waiting")}</Badge> : !etat.prepare ? <Badge tone="neutral">{t("En préparation", "In preparation")}</Badge>
    : etat.prepare.aJour ? <Badge tone="ok">{t("Prêt à mettre en ligne", "Ready to go live")}</Badge>
      : <Badge tone="warn">{t("Des changements à mettre en ligne", "Changes to put live")}</Badge>;
  const rond = "inline-flex size-9 items-center justify-center rounded-full border border-line bg-card hover:border-ink disabled:opacity-40";
  const vues: [Appareil, typeof Monitor, string][] = [["ordinateur", Monitor, t("Ordinateur", "Desktop")], ["tablette", Tablet, t("Tablette", "Tablet")], ["telephone", Smartphone, t("Téléphone", "Phone")]];
  const panneau = designe
    ? <PanneauElement key={`${designe.uid}:${designe.path}:${designe.text}`} projectId={projectId} d={designe} ou={label(designe.page)} etat={etat} lire={lire} agir={agir} occupe={!!occupe} demander={demander}
      poser={poser && designe.src ? () => void poserIci() : null} fermer={() => { setDesigne(null); post({ type: "unpick" }); }} />
    : volet === "sections" && etat
      ? <PanneauSections etat={etat} page={current} choisie={choisie} choisir={(u) => { setChoisie(u); if (u) post({ type: "voir", uid: u }); }} agir={agir} occupe={!!occupe} ajouter={(apres) => setAjout({ apres })} projectId={projectId} fermer={() => setVolet(null)} />
      : null;

  return (
    <div className="space-y-3" data-custom-theme-boutique>
      {poser && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/30 bg-paper-2 p-3 text-sm" data-ct-poser>
        <p>{t("Cliquez sur la photo de votre site que votre création doit remplacer. Les photos de vos produits restent à leur place.", "Click the photo on your site your creation should replace. Your product photos stay where they are.")}</p>
        <Button size="sm" variant="ghost" onClick={() => setPoser(null)} aria-label={t("Ne rien poser", "Don't place anything")}><X className="size-3.5" /></Button>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">{t("Votre site", "Your site")} {pastille}</h2>
          <p className="text-sm text-muted">{t("Cliquez sur ce que vous voulez changer : vous le modifiez vous-même, ou vous le demandez à SINA.", "Click anything you want changed: edit it yourself, or ask SINA.")}</p>
          {live?.adresse && <p className="mt-1 text-sm"><a href={live.adresse} target="_blank" rel="noreferrer" className="break-all font-medium underline underline-offset-4" data-ct-adresse>{live.adresse.replace(/^https?:\/\/|\/$/g, "")}</a></p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={rond} disabled={!etat?.annuler} onClick={() => void agir("annuler")} aria-label={t("Annuler le dernier changement", "Undo last change")} title={t("Annuler", "Undo")} data-ct-annuler><Undo2 className="size-4" /></button>
          <button type="button" className={rond} disabled={!etat?.retablir} onClick={() => void agir("retablir")} aria-label={t("Rétablir", "Redo")} title={t("Rétablir", "Redo")} data-ct-retablir><Redo2 className="size-4" /></button>
          <button type="button" className={rond} disabled={!etat} onClick={() => setFenetre("versions")} aria-label={t("Vos versions", "Your versions")} title={t("Vos versions", "Your versions")} data-ct-versions><History className="size-4" /></button>
          <a className={rond} href={`/api/projects/${projectId}/custom-theme?rev=${info.rev}`} target="_blank" rel="noreferrer" aria-label={t("Ouvrir en grand", "Open full size")} title={t("Ouvrir en grand", "Open full size")}><ExternalLink className="size-4" /></a>
          <Button size="sm" disabled={!etat} icon={<Rocket className="size-3.5" />} variant={live?.aJour ? "secondary" : "primary"} onClick={() => setFenetre("ligne")} data-ct-en-ligne>{live ? live.aJour ? t("Mise en ligne", "Publishing") : t("Mettre à jour", "Update") : etat?.services ? t("Mettre en ligne", "Go live") : t("Mettre en boutique", "Send to store")}</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-48 max-w-full shrink-0"><Select className="h-9 py-0 text-sm" value={current} onChange={(e) => allerA(e.target.value)} aria-label={t("Page affichée", "Page shown")} data-ct-page>
          {info.pages.filter((p) => !p.produit || !rangees).map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          {rangees && <optgroup label={t("Fiches produit", "Product pages")}>{info.pages.filter((p) => p.produit).map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</optgroup>}
        </Select></div>
        <Button size="sm" variant={volet === "sections" && !designe ? "primary" : "secondary"} icon={<Layers className="size-3.5" />} onClick={() => { setDesigne(null); setVolet(volet === "sections" && !designe ? null : "sections"); }} data-ct-sections>{t("Sections", "Sections")}</Button>
        <Button size="sm" variant="secondary" icon={<FileText className="size-3.5" />} onClick={() => setFenetre("pages")} disabled={!etat} data-ct-pages>{t("Pages", "Pages")}</Button>
        <Button size="sm" variant="secondary" icon={<MenuIcon className="size-3.5" />} onClick={() => setFenetre("menu")} disabled={!etat} data-ct-menu>{t("Menu", "Menu")}</Button>
        <Button size="sm" variant="secondary" icon={<Building2 className="size-3.5" />} onClick={() => dispatchEvent(new CustomEvent("studio:entreprise"))} data-ct-entreprise>{t("Votre entreprise", "Your business")}</Button>
        <div className="inline-flex rounded-full border border-line bg-card p-0.5" role="group" aria-label={t("Taille de l'aperçu", "Preview size")}>
          {vues.map(([k, Icone, nom]) => <button key={k} type="button" aria-pressed={appareil === k} aria-label={nom} title={nom} className={cx("inline-flex h-8 w-9 items-center justify-center rounded-full", appareil === k ? "bg-ink text-paper" : "text-muted hover:text-ink")} onClick={() => setAppareil(k)} data-ct-vue={k}><Icone className="size-4" /></button>)}
        </div>
        <div className="inline-flex rounded-full border border-line bg-card p-0.5 text-xs" role="group" aria-label={t("Ce que fait le clic", "What a click does")}>
          {([[true, t("Modifier", "Edit")], [false, t("Naviguer", "Browse")]] as const).map(([on, nom]) => <button key={nom} type="button" aria-pressed={picking === on} className={cx("inline-flex h-8 items-center gap-1.5 rounded-full px-3", picking === on ? "bg-ink text-paper" : "text-muted hover:text-ink")} onClick={() => { setPicking(on); if (!on) setDesigne(null); post({ type: "pick", on }); }} data-ct-pick={on ? "modifier" : "naviguer"}>{on && <Crosshair className="size-3.5" />}{nom}</button>)}
        </div>
        {dessins && <Button size="sm" variant={dessins.neufs ? "primary" : "ghost"} icon={<PencilLine className="size-3.5" />} onClick={dessins.ouvrir} data-ct-dessins>{dessins.neufs ? t("Un dessin vous attend", "A drawing is waiting") : t("Les dessins", "The drawings")}</Button>}
        {onShowStore && <Button size="sm" variant="ghost" icon={<Store className="size-3.5" />} onClick={onShowStore}>{t("Version prête", "Ready version")}</Button>}
      </div>
      {info.sampleTexts && <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">{t("Des textes et des photos d'exemple restent dans ce site : cliquez dessus pour mettre les vôtres, ou demandez-le à SINA.", "Some sample text and photos remain: click them to add yours, or ask SINA.")}</p>}
      {erreurEtat && <p role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{erreurEtat} <Button size="sm" variant="secondary" onClick={() => relireEtat()}>{t("Réessayer", "Retry")}</Button></p>}
      {sent && <p className="text-sm text-muted" data-ct-sent>✓ {t(`Demande envoyée à SINA : « ${sent} ». L'aperçu se met à jour dès qu'elle a fini.`, `Sent to SINA: “${sent}”. The preview updates as soon as she's done.`)}</p>}
      {posee && <p className="text-sm text-muted" data-ct-posee>✓ {t("Votre création est posée à cet endroit de votre site.", "Your creation is placed at this spot on your site.")}</p>}
      <div ref={zone} className={cx("gap-3", large ? "flex items-start" : "grid")}>
        {panneau && <div className={cx(large ? "order-2 max-h-[760px] w-[328px] shrink-0 overflow-y-auto" : "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-50 max-sm:max-h-[62dvh] max-sm:overflow-y-auto max-sm:rounded-t-2xl max-sm:shadow-2xl sm:max-h-[420px] sm:overflow-y-auto", "rounded-2xl border border-line bg-card")} data-ct-panneau>{panneau}</div>}
        <div ref={boite} className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-line bg-paper-2" style={{ height }}>
          <div className="relative mx-auto h-full overflow-hidden" style={{ width: Math.min(L, boiteL || L) }}>
            {apercu.mot}
            <iframe ref={cadre} key={cleApercu} onLoad={apercu.onLoad} title={t("Aperçu de votre site", "Preview of your site")} src={`/api/projects/${projectId}/custom-theme?studio=1&embed=1&rev=${info.rev}${info.photos ? `&ph=${info.photos}` : ""}`}
              className={cx("relative block border-0", apercu.fond)} style={{ width: L, height: height / scale, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: "0 0" }} />
          </div>
        </div>
      </div>
      {etat && <>
        <FenetrePages open={fenetre === "pages"} onClose={() => setFenetre(null)} etat={etat} agir={agir} occupe={!!occupe} aller={allerA} />
        <FenetreMenu open={fenetre === "menu"} onClose={() => setFenetre(null)} etat={etat} agir={agir} occupe={!!occupe} />
        <FenetreVersions open={fenetre === "versions"} onClose={() => setFenetre(null)} etat={etat} agir={agir} occupe={!!occupe} />
        <FenetreAjouter open={!!ajout} onClose={() => setAjout(null)} projectId={projectId} rev={etat.rev} ou={label(current)} dessine={etat.dessine} apres={etat.pages.find((p) => p.key === current)?.sections.find((x) => x.uid === ajout?.apres)?.titre ?? null} occupe={!!occupe} ajouter={async (section) => { const r = await agir("ajouter", { page: current, section, apres: ajout?.apres ?? null }); if (r) { setAjout(null); setVolet("sections"); } }} />
        <FenetreEnLigne open={fenetre === "ligne"} onClose={() => setFenetre(null)} projectId={projectId} etat={etat} aller={allerA} relire={() => { relireEtat(); relireInfo(); }} />
      </>}
    </div>
  );
}
