"use client";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { studioFetch } from "@/lib/studio-fetch";
import { Maximize2, X, Pause, Play, Info, ChevronDown, Radio } from "lucide-react";
import type { DashboardData } from "@/lib/syna-agent/dashboard";
import { CompanyPanel } from "./company-memory";
import { useT } from "../i18n";
import { api, Logo, useToast } from "../ui";
import { useOptionalProject } from "./project-context";
import { useAgentPanel } from "./agent-ui-context";
import { branches, liveBranches, defaultBranch, signals } from "./constellation-state";
import { ConstellationDetail } from "./constellation-detail";
import { short } from "./constellation-state";
import { CielDuProjet, type Satellite } from "./ciel/ciel-du-projet";
import { CielOutils } from "./ciel/ciel-outils";
import { useAmbiance } from "./ciel/ambiance";
import { chanter, sonActif } from "./ciel/son";
import { formeDe } from "@/lib/ciel/forme";
import { filmDeLaNaissance, DUREE_NAISSANCE } from "@/lib/ciel/naissance";
import { nouveauteAMontrer, type Nouveaute } from "@/lib/ciel/nouveautes";
import { soleilDe } from "@/lib/ciel/vue";
import type { VieDuProjet } from "@/lib/ciel/vie";
import type { SaisonDuProjet } from "@/lib/saison/campagnes";
import "./project-constellation.css";

/** La vie du projet telle que la page la passe : lue sur le serveur, plus l'éclat et l'anniversaire calculés. */
export type VieVue = VieDuProjet & { eclat: number; annees: number; anniversaireCetteSemaine: boolean; prochainAnniversaire: number };
type Props = { data: DashboardData; vie?: VieVue | null; saison?: SaisonDuProjet | null; journeePrete?: boolean; nouveautes?: string[]; /** La lune de l'objectif du mois ; null : pas d'objectif, pas de lune. */ lune?: { part: number; atteinte: boolean; dit: string } | null };

const SEPT_JOURS = 7 * 86_400_000;
/** « Suspendre les animations » se garde sur l'appareil. */
const CLE_CALME = "ecs-ciel-calme";
/** Avant d'être un réglage du projet, « Fêter ma première vente » restait sur l'appareil où il l'avait choisi. */
const ANCIENNE_VENTE = "ecs-ciel-vente:";

export function ProjectConstellation({ data, vie = null, saison = null, journeePrete = false, nouveautes, lune = null }: Props) {
  const router = useRouter(),
    t = useT(),
    id = useId(),
    toast = useToast();
  const project = useOptionalProject(),
    panel = useAgentPanel();
  const [picked, pick] = useState<number | null>(null);
  const [expanded, expand] = useState(false);
  // Un appareil réglé sur « moins de mouvements » reste au calme (le bouton n'y est pas) ; ailleurs, son choix se retrouve. `null` : pas encore lu.
  const [paused, pause] = useState<boolean | null>(null);
  useEffect(() => {
    let garde: string | null = null;
    try { garde = localStorage.getItem(CLE_CALME); } catch {}
    pause(garde === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const suspendre = (oui: boolean) => { pause(oui); try { localStorage.setItem(CLE_CALME, oui ? "1" : "0"); } catch {} };
  const [legend, toggle] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const tasks = project?.id === data.projectId && !project.error ? (project.data?.active ?? []) : [];
  const work = liveBranches(tasks);
  const working = work[0];
  const previous = useRef<string[]>([]);
  // Relire aussi les créations livrées pendant qu’une autre tâche continue.
  useEffect(() => {
    if (project?.error) return;
    const running = tasks.filter((j) => j.status === "running" && j.alive).map((j) => j.id);
    if (!data.building && previous.current.some((id) => !running.includes(id))) router.refresh();
    previous.current = running;
  }, [tasks, router, data.building, project?.error]);
  const bookmark = "sina:constellation:" + data.projectId;
  useEffect(() => {
    try {
      const n = Number(sessionStorage.getItem(bookmark));
      if (Number.isInteger(n) && n >= 1 && n <= 9) pick(n);
      sessionStorage.removeItem(bookmark);
    } catch {
      /* La navigation reste utilisable sans stockage local. */
    }
  }, [bookmark]);
  useEffect(() => {
    const box = dialog.current;
    if (!expanded || !box) return;
    box.showModal();
    box.scrollTop = 0;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      box.close();
      document.body.style.overflow = before;
    };
  }, [expanded]);
  // ——— Le ciel du projet : sa forme à lui, ses produits, sa croissance, ses demandes, son éclat, sa naissance ———
  // La forme gardée par le Studio ; sans elle (aperçu sans serveur), une forme tirée du projet.
  const forme = useMemo(() => vie?.forme ?? formeDe(data.projectId), [vie, data.projectId]);
  const couleurs = useMemo(() => soleilDe(data.brand?.colors), [data.brand]);
  const [rejoue, setRejoue] = useState<number | null>(null);
  const [fete, setFete] = useState<boolean | null>(null), [ancienneFete, setAncienneFete] = useState(false);
  const feteVente = fete ?? vie?.feteVente ?? ancienneFete;
  const feterMaVente = async (oui: boolean) => {
    setFete(oui);
    try { await api("/api/projects/" + data.projectId, { method: "PATCH", body: { settings: { feteVente: oui } } }); router.refresh(); }
    catch (e) { setFete(null); toast("bad", (e as Error).message); }
  };
  const [nouveaute, setNouveaute] = useState<Nouveaute | null>(null);
  const [vusDemandes, setVusDemandes] = useState<number | null>(null);
  useEffect(() => {
    try { setVusDemandes(Number(localStorage.getItem("ecs-ciel-demandes:" + data.projectId)) || 0); } catch { setVusDemandes(0); }
    try { setAncienneFete(localStorage.getItem(ANCIENNE_VENTE + data.projectId) === "1"); } catch {}
  }, [data.projectId]);
  // Une nouveauté se montre une seule fois par compte, et seulement quand il y a un ciel à regarder : au moins une étape
  // validée, et plus de construction en cours. La montrer suffit à la retenir ; la croix la ferme tout de suite.
  const cielPret = !!vie && !data.building && data.steps.some((s) => s.status === "done");
  useEffect(() => {
    if (!cielPret || !nouveautes) return;
    let vues = nouveautes;
    // Déjà vue sur cet appareil avant que le compte ne les retienne.
    try { const v = JSON.parse(localStorage.getItem("ecs-ciel-nouveautes") ?? "[]"); if (Array.isArray(v)) vues = [...vues, ...v]; } catch {}
    const n = nouveauteAMontrer(vues);
    if (!n) return;
    setNouveaute(n);
    void studioFetch("/api/me/nouveautes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: n.id }) }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cielPret, data.projectId]);
  const film = useMemo(() => (vie ? filmDeLaNaissance(vie.naissance, vie.creeLe) : null), [vie]);
  // Le film dure une trentaine de secondes, puis le ciel revient comme il était.
  useEffect(() => {
    if (rejoue === null) return;
    const h = setTimeout(() => setRejoue(null), DUREE_NAISSANCE * 1000);
    return () => clearTimeout(h);
  }, [rejoue]);
  // Pendant le film, l'horloge avance : chaque étape s'allume à son tour.
  const [horloge, setHorloge] = useState(0);
  useEffect(() => {
    if (rejoue === null) return;
    const h = setInterval(() => setHorloge((Date.now() - rejoue) / 1000), 200);
    return () => clearInterval(h);
  }, [rejoue]);
  const allumees = useMemo(() => (rejoue !== null && film ? film.map((s) => s !== null && horloge >= s) : null), [rejoue, film, horloge]);
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => setMaintenant(Date.now()), []);
  // L'aurore : la semaine de la mise en ligne, la semaine de la première vente (si le client veut la fêter), et pendant
  // le film, au moment où le site a été mis en ligne.
  const [auroreFilm, setAuroreFilm] = useState(false);
  useEffect(() => {
    setAuroreFilm(false);
    const at = film?.[5];
    if (rejoue === null || at == null) return;
    const h1 = setTimeout(() => setAuroreFilm(true), at * 1000), h2 = setTimeout(() => setAuroreFilm(false), (at + 7) * 1000);
    return () => { clearTimeout(h1); clearTimeout(h2); };
  }, [rejoue, film]);
  const recent = (d: number | null | undefined) => !!d && maintenant !== null && maintenant - d >= 0 && maintenant - d < SEPT_JOURS;
  const venteRecente = !!vie?.premiereVente && maintenant !== null && recent(Date.parse(vie.premiereVente + "T12:00:00Z"));
  const ambiance = useAmbiance({ journeePrete, aurore: auroreFilm || (rejoue === null && (recent(vie?.enLigneLe) || (feteVente && venteRecente))) });
  // Les produits autour de « L'activité », la boîte des demandes près de « Dans la durée ».
  const fresh = vusDemandes === null || !vie?.demandes ? 0 : vie.demandes.recentes.filter((d) => d > vusDemandes).length;
  const satellites: Satellite[] = useMemo(() => !vie ? [] : [
    ...vie.produits.map((x): Satellite => ({ id: "p:" + x.id, etoile: 3, teinte: "produit", nom: x.nom, href: `/studio/${data.projectId}/catalogue?produit=${encodeURIComponent(x.id)}` })),
    ...(vie.demandes ? [{ id: "demandes", etoile: 8, teinte: "demandes" as const, nom: t("Les demandes", "Requests"), href: `/studio/${data.projectId}/boutique?demandes`, badge: vie.demandes.nonLues }] : []),
  ], [vie, data.projectId, t]);
  const vieDuCiel = useMemo(() => ({ croissance: vie?.croissance.reduce((n, m) => n + m.etoiles, 0) ?? 0, anneaux: vie?.annees ?? 0, anneauVif: !!vie?.anniversaireCetteSemaine, eclat: vie?.eclat ?? 1 }), [vie]);
  // De près, on entre dans l'étoile : ce qu'elle contient vraiment.
  const interieur = useMemo(() => {
    const inside: Record<number, ReactNode> = {};
    data.steps.forEach((st) => {
      let corps: ReactNode = <small>{st.status === "skipped" ? t("Sans objet : tu as choisi de t'en passer.", "Not needed: you chose to skip it.") : t(st.promise.fr, st.promise.en)}</small>;
      if (st.n === 1 && data.fiche.length) corps = <small>{t(`${data.fiche.length} réponse${data.fiche.length > 1 ? "s" : ""} dans ta fiche`, `${data.fiche.length} answer${data.fiche.length === 1 ? "" : "s"} in your file`)}</small>;
      if (st.n === 2 && data.brand) corps = <>{data.brand.logo && <img src={data.brand.logo} alt="" />}<small>{data.brand.name}</small><span className="ciel-interieur-couleurs">{data.brand.colors.slice(0, 5).map((c, i) => <i key={i} style={{ background: c }} />)}</span></>;
      if (st.n === 3 && data.angle) corps = <small>{data.angle.title}</small>;
      if (st.n === 4 && vie?.produits.length) corps = <small>{vie.produits.slice(0, 3).map((x) => x.nom).join(" · ")}{vie.produitsTotal > 3 ? " …" : ""}</small>;
      inside[st.n] = <><b>{t(st.fr, st.en)}</b>{corps}</>;
    });
    return inside;
  }, [data, vie, t]);
  // Les demandes vues : les étoiles filantes ne repassent pas à la prochaine visite.
  useEffect(() => {
    if (!vie?.demandes?.recentes.length) return;
    const h = setTimeout(() => { try { localStorage.setItem("ecs-ciel-demandes:" + data.projectId, String(Math.max(...vie.demandes!.recentes))); } catch {} }, 6000);
    return () => clearTimeout(h);
  }, [vie, data.projectId]);
  const nodes = branches(data);
  if (!nodes.length) return null;
  const priority = defaultBranch(nodes, data);
  const selected = nodes.find((b) => b.step.n === (picked ?? working?.phase)) ?? priority;
  function select(phase: number | null) {
    toggle(false);
    pick(phase);
    // Le ciel qui chante : une note douce pour chaque étoile, si le client a allumé le son.
    if (phase && sonActif()) chanter(data.projectId, phase);
  }
  const close = () => {
    dialog.current?.close();
    expand(false);
    toggle(false);
  };
  /** Un appui sur la lune mène à sa carte, sous la constellation ; en plein écran, il referme d'abord le ciel. */
  function ouvrirLune() {
    if (expanded) close();
    requestAnimationFrame(() => {
      const carte = document.getElementById("objectif-du-mois");
      carte?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      carte?.focus({ preventScroll: true });
    });
  }
  function discuss(text: string) {
    select(selected.step.n);
    close();
    if (text) panel.offer({ projectId: data.projectId, text });
    else {
      panel.offer(null);
      panel.setOpen(true);
      requestAnimationFrame(() =>
        document.querySelector<HTMLTextAreaElement>("#syna-panel [data-syna-thread] textarea")?.focus(),
      );
    }
  }
  const done = nodes.filter((n) => n.step.status === "done").length;
  // Un projet rempli sans SINA n'est jamais « 0 étape sur 9 » : on dit ce qu'il contient déjà.
  const contenus = !data.started && !done ? nodes.filter((n) => n.size > 0).length : 0;
  const title = t("Constellation du projet", "Project constellation");
  const controls = (
    <>
      <button
        type="button"
        className="cs-motion"
        onClick={() => suspendre(!paused)}
        title={paused ? t("Relancer les animations", "Resume motion") : t("Suspendre les animations", "Pause motion")}
        aria-label={paused ? t("Relancer les animations", "Resume motion") : t("Suspendre les animations", "Pause motion")}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
      <button
        type="button"
        onClick={() => toggle(!legend)}
        aria-expanded={legend}
        title={t("Légende", "Key")}
        aria-label={t("Légende", "Key")}
      >
        <Info size={17} />
      </button>
    </>
  );
  function frame(big: boolean) {
    const suffix = big ? "-full" : "-card";
    return (
      <div
        className="cs-stage"
        data-paused={paused || (!big && expanded) || undefined}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !legend) return;
          e.preventDefault();
          e.stopPropagation();
          toggle(false);
        }}
        onClick={(e) => {
          if ((e.target as Element).closest("a.cs-open") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            try {
              sessionStorage.setItem(bookmark, String(selected.step.n));
            } catch {}
            close();
          }
        }}
      >
        <div className="cs-panorama" data-heure={ambiance.heure}>
          <div className="cs-title">
            <h2>{t("Ton projet", "Your project")}</h2>
            <div className="cs-tools">
              {controls}
              {!big && (
                <button
                  className="cs-grow"
                  type="button"
                  onClick={() => {
                    toggle(false);
                    expand(true);
                  }}
                  aria-label={t("Agrandir la constellation", "Expand constellation")}
                  title={t("Agrandir", "Expand")}
                  aria-haspopup="dialog"
                >
                  <Maximize2 size={16} />
                  <span>{t("Agrandir", "Expand")}</span>
                </button>
              )}
            </div>
          </div>
          {legend && big === expanded && (
            <div className="cs-key">
              {(Object.keys(signals) as (keyof typeof signals)[]).map((k) => (
                <span data-tone={k} key={k}>
                  <i />
                  {t(signals[k][0], signals[k][1])}
                </span>
              ))}
              <p>
                {t(
                  "Glisse pour déplacer la vue. À deux doigts, pince pour zoomer ou tourne pour pivoter. À la souris, utilise la molette pour zoomer et Maj + glisser pour pivoter. Deux appuis sur une étoile la rapprochent.",
                  "Drag to pan. Pinch or scroll to zoom. Twist with two fingers or hold Shift and drag to rotate. Double-tap a star to focus.",
                )}
              </p>
              {lune && <p>{t("La lune est ton objectif du mois : elle se remplit avec tes vrais chiffres. Un appui l'ouvre.", "The moon is your goal for the month: it fills up with your real figures. Tap it to open.")}</p>}
              <p>
                {t(
                  "Au clavier, utilise + et − pour zoomer, Maj avec les flèches gauche et droite pour tourner, et 0 pour recentrer.",
                  "Use + and − to zoom, Shift and the left or right arrow key to rotate, and 0 to reset.",
                )}
              </p>
            </div>
          )}
          <CielDuProjet
            id={data.projectId}
            nom={data.name}
            forme={forme}
            couleurs={couleurs}
            nodes={nodes}
            selected={selected.step.n}
            work={work}
            select={select}
            reset={() => select(null)}
            ambiance={ambiance}
            satellites={satellites}
            vie={vieDuCiel}
            lune={lune}
            ouvrirLune={ouvrirLune}
            allumees={allumees}
            interieur={interieur}
            paused={(!big && expanded) || paused}
          />
          {fresh > 0 && <span className="ciel-filantes" aria-hidden>{Array.from({ length: Math.min(3, fresh) }, (_, k) => <i key={k} style={{ animationDelay: k * 0.9 + "s" }} />)}</span>}
          <div className="cs-bottom">
            {working ? (
              <button
                type="button"
                className="cs-job"
                aria-pressed={picked === null}
                title={
                  picked === null ? t("Garder cette étape à l’écran", "Stay on this step") : t("Suivre SINA", "Follow SINA")
                }
                onClick={() => select(picked === null ? selected.step.n : null)}
              >
                <Radio size={16} aria-hidden />
                {picked === null ? "SINA · " + t(...short[working.phase - 1]) : t("Suivre SINA", "Follow SINA")}
                {work.length > 1 && <span>+{work.length - 1}</span>}
              </button>
            ) : (
              <span>
                {contenus
                  ? t(contenus > 1 ? contenus + " parties déjà remplies" : "Une partie déjà remplie", contenus > 1 ? contenus + " parts already filled in" : "One part already filled in")
                  : t(
                      done + " étape" + (done > 1 ? "s" : "") + " validée" + (done > 1 ? "s" : "") + " sur " + nodes.length,
                      done + " of " + nodes.length + " steps approved",
                    )}
              </span>
            )}
            <button
              type="button"
              className="cs-jump"
              aria-label={t("Voir le détail de l’étape ", "View step details for ") + t(selected.step.fr, selected.step.en)}
              aria-controls={id + suffix + "-detail"}
              onClick={() => {
                select(selected.step.n);
                const detail = document.getElementById(id + suffix + "-detail");
                detail?.focus({ preventScroll: true });
                detail?.scrollIntoView({ block: "start" });
              }}
            >
              {working && picked === null ? t("Détails", "Details") : t(...short[selected.step.n - 1])}
              <ChevronDown size={16} aria-hidden />
            </button>
            <span className="cs-hint">{working ? t(working.fr, working.en) : t("Choisis une étoile", "Choose a star")}</span>
          </div>
        </div>
        <ConstellationDetail
          key={selected.step.n}
          data={data}
          node={selected}
          working={work.find((w) => w.phase === selected.step.n)}
          close={close}
          describe={id + suffix}
          discuss={discuss}
        />
      </div>
    );
  }
  return (
    <>
      {nouveaute && (
        <div className="cs-nouveaute mb-3" role="status">
          <i aria-hidden /><span className="min-w-0 flex-1">{t(nouveaute.fr, nouveaute.en)}</span>
          <button type="button" onClick={() => setNouveaute(null)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label={t("Fermer cette nouveauté", "Close this news")}><X className="size-4" aria-hidden /></button>
        </div>
      )}
      <section className="cs-map" data-constellation aria-label={title}>
        {frame(false)}
      </section>
      <dialog
        ref={dialog}
        className="cs-theatre"
        // Dit au reste de l'écran qu'une fenêtre est ouverte par-dessus : sans cela, Échap fermait SINA, posée derrière, au lieu du ciel.
        role={expanded ? "dialog" : undefined}
        aria-modal={expanded || undefined}
        onCancel={(e) => {
          if (legend) {
            e.preventDefault();
            toggle(false);
          } else close();
        }}
        aria-label={title}
      >
        {expanded && (
          <>
            <header className="cs-masthead">
              <Logo />
              <span title={data.name}>{data.name}</span>
              <button
                type="button"
                className="cs-close"
                aria-label={t("Fermer la constellation", "Close constellation")}
                onClick={close}
              >
                <span>{t("Fermer", "Close")}</span>
                <X size={18} />
              </button>
            </header>
            <div className="cs-map" data-constellation="full">
              {frame(true)}
            </div>
          </>
        )}
      </dialog>
      {vie && (
        <CielOutils
          projectId={data.projectId}
          dessin={{ nom: data.name, forme, couleurs, faites: data.steps.filter((x) => x.status === "done").map((x) => x.n), signature: "E-COM STUDIO IA" }}
          moments={ambiance.moments}
          campagne={saison?.campagnes.find((c) => c.ciel && ambiance.moments.includes(c.ciel.decor))?.ciel?.texte ?? null}
          peutRejouer={!!film?.some((x) => x !== null)}
          rejoue={rejoue !== null}
          onRejouer={() => setRejoue(rejoue === null ? Date.now() : null)}
          ouvert={vie.ouvert}
          annees={vie.annees}
          prochain={vie.prochainAnniversaire}
          creeLe={vie.creeLe}
          premiereVente={vie.premiereVente}
          feteVente={feteVente}
          onFeteVente={feterMaVente}
        />
      )}
      <div className="mx-auto w-full max-w-3xl">
        <CompanyPanel phase={selected.step.n} choisie={picked} data={data} />
      </div>
    </>
  );
}
