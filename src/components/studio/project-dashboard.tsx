"use client";
/**
 * Tableau de bord du projet : la page d'accueil d'un projet. Pendant que le client parle à SINA, elle s'affiche à côté
 * de la conversation et se remplit en direct (ses neuf étapes, et sous chacune ce qui existe vraiment : sa fiche, sa
 * marque, son angle). Après la construction, elle reste le résumé du projet. Tout se demande à SINA, sauf sa fiche
 * (« Ce que SINA sait de toi ») : il la lit et la corrige lui-même (le socle, 21 novembre 2026).
 */
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { api, cx, useQuestion } from "../ui";
import { useT } from "../i18n";
import { DOMAINS, DOMAIN_LABELS, domainOf, type Domain } from "@/lib/syna-agent/memory-domains";
import { ProjectConstellation, type VieVue } from "./project-constellation";
import { SuiviDuProjet } from "./suivi-du-projet";
import { CampagneDeSaison } from "./campagne-de-saison";
import { branches, lignesDeSaFiche } from "./constellation-state";
import { RelectureDuSite } from "./relecture-du-site";
import { stepLabel } from "./journey-labels";
import type { DashboardData, DashboardStep } from "@/lib/syna-agent/dashboard";
import type { SuiviVue } from "@/lib/syna-agent/rendez-vous";
import type { SaisonDuProjet } from "@/lib/saison/campagnes";
import { insecables } from "@/lib/typographie";

export function ProjectDashboard({ data, suivi = null, saison = null, vie = null, nouveautes }: { data: DashboardData; suivi?: SuiviVue | null; saison?: SaisonDuProjet | null; vie?: VieVue | null; /** Les nouveautés déjà vues par ce compte ; sans elles, aucune ne s'affiche. */ nouveautes?: string[] }) {
  const t = useT(), router = useRouter();
  // En direct : la page se relit seule pendant la construction (et à la fin de chaque réponse de SINA, par le fil).
  useEffect(() => {
    if (!data.building) return;
    const h = setInterval(() => router.refresh(), 8000);
    return () => clearInterval(h);
  }, [router, data.building]);
  // La lune ne bouge que si l'objectif a bougé : le ciel n'est pas redessiné à chaque relecture de la page.
  const f = suivi?.objectif?.fixe, lune = useMemo(() => (f ? { part: f.part, atteinte: f.rythme === "atteint", dit: `${f.grand} ${f.petit}` } : null), [f?.part, f?.rythme, f?.grand, f?.petit]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = data.steps.slice(0, data.guidedStepCount ?? data.steps.length);
  const cur = steps.find((s) => s.n === data.current);
  const done = steps.filter((s) => s.status === "done").length;
  // Tout est validé (ou sans objet) : le projet vit, ses étapes se replient et la journée passe devant.
  const fini = data.started && !data.building && steps.every((s) => s.status === "done" || s.status === "skipped");
  // Un projet rempli sans SINA (ancien projet, thème choisi) : ce qui existe déjà est dit, jamais « à faire ».
  const rempli = new Set(data.started ? [] : branches(data).filter((b) => b.size > 0).map((b) => b.step.n));
  const etapes = (
    <ol className="mt-7" aria-label={t("Les étapes de ton projet", "Your project steps")}>
      {steps.map((s, i) => <Step key={s.n} s={s} data={data} last={i === steps.length - 1} rempli={rempli.has(s.n)} />)}
    </ol>
  );
  const campagne = saison && <CampagneDeSaison saison={saison} projectId={data.projectId} />;
  return (
    <div className="mx-auto w-full max-w-[1440px]" data-dashboard data-building={data.building ? "1" : "0"}>
      <ProjectConstellation key={data.projectId} data={data} vie={vie} saison={saison} nouveautes={nouveautes} journeePrete={!!suivi?.journee && !suivi.journee.vide} lune={lune} />
      {/* La journée et l'objectif du mois se posent côte à côte dès qu'il y a la place : l'onglet se règle sur la sienne, pas sur l'écran. */}
      <div className="@container mt-6">
      <div className={cx("mx-auto w-full max-w-3xl", !!suivi?.journee && !!suivi.objectif && "@4xl:max-w-5xl")}>
      <header>
        <p className="flex items-center gap-2 text-sm text-muted">
          {data.building && <span className="relative flex size-2" aria-hidden><span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60 motion-reduce:hidden" /><span className="relative inline-flex size-2 rounded-full bg-signal" /></span>}
          {data.building ? t("Ton projet, en direct", "Your project, live") : t("Ton projet", "Your project")}
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold leading-tight [overflow-wrap:anywhere]">{data.name}</h1>
        <p className="mt-2 text-sm text-ink-2">
          {fini
            ? t("Tout est en place. SINA continue avec toi : tes publications, tes demandes, tes améliorations.", "Everything is in place. SINA keeps going with you: your posts, your requests, your improvements.")
            : data.started && cur
            ? <>{t("Étape", "Step")} {data.current} {t("sur", "of")} {steps.length} <span className="text-muted">·</span> {t(cur.fr, cur.en)}</>
            : rempli.size ? t("Ton projet a déjà du contenu. Parle à SINA pour le compléter ou l'améliorer.", "Your project already has content. Talk to SINA to complete or improve it.")
            : t("Parle à SINA pour commencer : ton projet se remplit ici au fur et à mesure.", "Talk to SINA to get started: your project fills in here as you go.")}
        </p>
        <div className="mt-3 flex gap-1" role="img" aria-label={t(`${done} étape${done > 1 ? "s" : ""} validée${done > 1 ? "s" : ""} sur ${steps.length}`, `${done} of ${steps.length} steps approved`)}>
          {steps.map((s) => <span key={s.n} className={cx("h-1.5 flex-1 rounded-full", s.status === "done" || (fini && s.status === "skipped") || rempli.has(s.n) ? "bg-ink" : s.n === data.current && data.started ? "bg-signal" : "bg-line")} />)}
        </div>
      </header>

      {suivi ? <SuiviDuProjet suivi={suivi} projectId={data.projectId}>{campagne}</SuiviDuProjet> : campagne && <div className="mt-6">{campagne}</div>}

      {!data.building && <RelectureDuSite projectId={data.projectId} />}
      {fini ? (
        <details className="group mt-6 rounded-2xl border border-line bg-card px-4 sm:px-5" data-etapes-finies>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">{t("Ce qui a été construit", "What was built")}<span className="text-xs font-normal text-muted"><span className="group-open:hidden">{t("Voir les étapes", "See the steps")}</span><span className="hidden group-open:inline">{t("Replier", "Hide")}</span></span></summary>
          {etapes}
        </details>
      ) : etapes}
      {data.building && <p className="mt-2 text-xs text-muted">{t("Pour changer quelque chose, demande-le à SINA dans la conversation.", "To change something, ask SINA in the conversation.")}</p>}
      </div>
      </div>
    </div>
  );
}

function Step({ s, data, last, rempli }: { s: DashboardStep; data: DashboardData; last: boolean; rempli: boolean }) {
  const t = useT();
  const here = data.started && s.n === data.current;
  const isDone = s.status === "done";
  return (
    <li id={"sina-phase-"+s.n} tabIndex={-1} className="relative flex scroll-mt-36 gap-3.5 pb-5" data-step={s.n} data-status={s.status} aria-current={here ? "step" : undefined}>
      {!last && <span className={cx("absolute left-[13px] top-7 bottom-0 w-px", isDone ? "bg-ink" : "bg-line")} aria-hidden />}
      <span className={cx("relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", isDone ? "bg-ink text-paper" : here ? "bg-signal text-signal-ink ring-4 ring-signal-soft" : "border border-line bg-card text-muted")}>
        {isDone ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : s.n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className={cx("font-medium", !isDone && !here && "text-ink-2")}>{t(s.fr, s.en)}</span>
          <span className={cx("text-xs", here ? "font-medium text-signal" : "text-muted")}>{rempli ? t("contenu présent", "content available") : stepLabel(s, data.started ? data.current : 0, t)}</span>
        </p>
        {!isDone && s.status !== "skipped" && <p className="mt-0.5 text-sm text-muted">{t(s.promise.fr, s.promise.en)}</p>}
        {s.n === 1 && <Fiche data={data} open={here} />}
        {s.n === 2 && data.brand && <Brand brand={data.brand} />}
        {s.n === 3 && data.angle && (
          <div className="mt-2 rounded-2xl border border-line bg-card px-4 py-3" data-dashboard-angle>
            <p className="font-medium">{data.angle.title}</p>
            {data.angle.promise && <p className="mt-1 text-sm text-ink-2">{data.angle.promise}</p>}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * « Ce que SINA sait de toi » : sa fiche entière (ses réponses, ce qu'il a dit, aime et refuse avec leur portée, ses choix,
 * ses mots), ouverte pendant qu'ils font connaissance, repliée ensuite (un clic la rouvre). Il corrige ou efface une ligne
 * lui-même ; SINA relit sa fiche en entier avant chaque création.
 */
function Fiche({ data, open }: { data: DashboardData; open: boolean }) {
  const t = useT();
  const v = data.savoir;
  const notes = v?.notes ?? [];
  const faits = v?.faits ?? [];
  const n = lignesDeSaFiche(data);
  if (!n) return null;
  const answers = new Map((v?.reponses ?? []).map((r) => [r.label, r]));
  const groups = [
    { genre: "fait", title: t("Ce que tu nous as dit", "What you told us") },
    { genre: "aime", title: t("Ce que tu aimes", "What you like") },
    { genre: "refuse", title: t("Ce que tu refuses", "What you refuse") },
    { genre: "prive", title: t("Entre SINA et toi : jamais écrit dans tes textes", "Between SINA and you: never written in your copy") },
  ] as const;
  return (
    <details className="group mt-2 rounded-2xl border border-line bg-card" open={open} data-dashboard-fiche>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span>{t("Ce que SINA sait de toi", "What SINA knows about you")}</span>
        <span className="text-xs font-normal text-muted"><span className="group-open:hidden">{n > 1 ? t(`Voir les ${n} lignes`, `Show ${n} lines`) : t("Voir la ligne", "Show the line")}</span><span className="hidden group-open:inline">{t("Replier", "Hide")}</span></span>
      </summary>
      <p className="border-t border-line px-4 pt-2.5 text-xs text-muted">{t("SINA relit tout ceci avant chaque création. Si une ligne n'est pas juste, corrige-la ici.", "SINA rereads all of this before each creation. If a line is wrong, fix it here.")}</p>
      <dl className="divide-y divide-line px-4">
        {data.fiche.map((f) => {
          const r = answers.get(f.fr) ?? answers.get(f.en);
          return <Line key={f.fr} projectId={data.projectId} label={t(f.fr, f.en)} value={f.value} muted={f.later} edit={r && r.champ !== "keep" ? { type: "reponse", champ: r.champ, value: r.status === "answered" ? r.value : "" } : null} />;
        })}
        {v ? groups.map((g) => notes.filter((x) => x.genre === g.genre).length > 0 && (
          <div key={g.genre} className="py-2.5" data-dashboard-genre={g.genre}>
            <p className="text-xs font-medium text-ink-2">{g.title}</p>
            <dl className="mt-1 divide-y divide-line">
              {notes.filter((x) => x.genre === g.genre).map((x) => (
                <Line key={x.sujet} projectId={data.projectId} label={x.sujet} tag={[x.porteeLabel,t(...DOMAIN_LABELS[domainOf(x)]),x.decision && t("Décision confirmée","Confirmed decision")].filter(Boolean).join(" · ")} value={x.value} corrected={!!x.corrigeLe} edit={{ type: "note", sujet: x.sujet, value: x.value, domaine:domainOf(x) }} note />
              ))}
            </dl>
          </div>
        )) : data.notes.map((x, i) => (
          <div key={`n${i}`} className="py-2.5" data-dashboard-note><dt className="text-xs text-muted first-letter:uppercase">{x.sujet}</dt><dd className="mt-0.5 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{x.value}</dd></div>
        ))}
        {faits.length > 0 && (
          <div className="py-2.5" data-dashboard-faits>
            <p className="text-xs font-medium text-ink-2">{t("Ce que tes images et ton site peuvent écrire", "What your images and site may show")}</p>
            <dl className="mt-1 divide-y divide-line">
              {faits.map((x) => (
                <Line key={`${x.sujet}:${x.produit ?? ""}`} projectId={data.projectId} label={x.produit ? `${x.label} · ${x.produit}` : x.label} tag={x.etatLabel} value={x.etat === "donne" ? x.value : x.etat === "ne_sait_pas" ? t("Tu ne sais pas : rien ne s'écrit à cet endroit.", "You don't know: nothing is written there.") : t("Jamais montré.", "Never shown.")} muted={x.etat !== "donne"} corrected={!!x.corrigeLe} edit={{ type: "fait", sujet: x.sujet, ...(x.produit ? { produit: x.produit } : {}), value: x.etat === "donne" ? x.value : "" }} />
              ))}
            </dl>
            <p className="mt-1 text-xs text-muted">{t("Seul ce qui est écrit ici peut apparaître sur tes étiquettes, tes images et ton site, mot pour mot.", "Only what is written here can appear on your labels, images and site, word for word.")}</p>
          </div>
        )}
        {!!v?.choix.length && (
          <div className="py-2.5" data-dashboard-choix>
            <p className="text-xs font-medium text-ink-2">{t("Tes choix", "Your choices")}</p>
            <ul className="mt-1 space-y-0.5 text-sm">{v.choix.map((c) => <li key={c}>{insecables(c)}</li>)}</ul>
            <p className="mt-1 text-xs text-muted">{t("Validés par toi : SINA n'y touche que si tu le lui demandes.", "Approved by you: SINA only changes them if you ask.")}</p>
          </div>
        )}
        {!!v?.mots.length && (
          <div className="py-2.5" data-dashboard-mots>
            <p className="text-xs font-medium text-ink-2">{t("Tes mots", "Your words")}</p>
            <ul className="mt-1 space-y-0.5 text-sm">{v.mots.map((m) => <MotRetenu key={m.avoid} projectId={data.projectId} mot={m} />)}</ul>
          </div>
        )}
        {data.mode === "refonte" && !!data.keep.length && (
          <div className="py-2.5"><dt className="text-xs text-muted">{t("Gardé tel quel", "Kept as is")}</dt><dd className="mt-0.5 text-sm">{data.keep.join(", ")}</dd></div>
        )}
      </dl>
    </details>
  );
}

/** Un mot corrigé une fois vaut pour toujours, sauf s'il change d'avis : personne, pas même SINA, ne pouvait l'effacer (24 décembre 2026). */
function MotRetenu({ projectId, mot }: { projectId: string; mot: { avoid: string; use: string } }) {
  const demander = useQuestion();
  const t = useT(), router = useRouter(), [envoi, setEnvoi] = useState(false), [suite, relire] = useTransition(), [err, setErr] = useState("");
  const effacer = async () => {
    if (!(await demander({ titre: t("Effacer cette consigne ?", "Delete this rule?"), texte: t(`« ${mot.avoid} » pourra de nouveau s'écrire.`, `"${mot.avoid}" may be written again.`), bouton: t("Effacer", "Delete"), danger: true }))) return;
    setEnvoi(true); setErr("");
    try { await api(`/api/projects/${projectId}/wording`, { body: { avoid: mot.avoid, remove: true } }); relire(() => router.refresh()); }
    catch (e) { setErr((e as Error).message); } finally { setEnvoi(false); }
  };
  return (
    <li className="flex flex-wrap items-start gap-x-3">
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{mot.use ? t(`« ${mot.use} », jamais « ${mot.avoid} »`, `"${mot.use}", never "${mot.avoid}"`) : t(`Jamais « ${mot.avoid} »`, `Never "${mot.avoid}"`)}</span>
      <button type="button" disabled={envoi || suite} onClick={() => void effacer()} aria-label={t(`Effacer la consigne « ${mot.avoid} »`, `Delete the rule "${mot.avoid}"`)} className="shrink-0 text-xs text-muted underline underline-offset-2 disabled:opacity-50">{t("Effacer", "Delete")}</button>
      {err && <span role="alert" className="basis-full text-xs text-bad">{err}</span>}
    </li>
  );
}

type Edit = { type: "reponse"; champ: string; value: string } | { type: "note"; sujet: string; value: string; domaine:Domain } | { type: "fait"; sujet: string; produit?: string; value: string };
/** Une ligne de la fiche : le client la corrige (ou l'efface, pour une note) ; la page se relit ensuite. */
function Line({ projectId, label, value, tag, muted, corrected, edit, note }: { projectId: string; label: string; value: string; tag?: string; muted?: boolean; corrected?: boolean; edit: Edit | null; note?: boolean }) {
  const demander = useQuestion();
  const t = useT(), router = useRouter();
  const [domain,setDomain] = useState<Domain>(edit?.type === "note" ? edit.domaine : "entreprise");
  const [editing, setEditing] = useState(false), [text, setText] = useState(edit?.value ?? ""), [envoi, setEnvoi] = useState(false), [suite, relire] = useTransition(), [err, setErr] = useState(""), busy = envoi || suite;
  // SINA a pu changer cette ligne depuis que la page est ouverte : on corrige ce qui est écrit aujourd'hui, jamais le texte d'avant.
  const corriger = () => { setText(edit?.value ?? ""); if (edit?.type === "note") setDomain(edit.domaine); setErr(""); setEditing(true); };
  const send = async (payload: Record<string, unknown>) => {
    setEnvoi(true); setErr("");
    try {
      // Par `api`, comme partout : la « Relecture du site », ouverte à côté, se relit elle aussi.
      await api(`/api/projects/${projectId}/fiche`, { method: "PATCH", body: payload });
      // La ligne se referme avec le nouveau texte, pas avant : l'ancien revenait un instant.
      relire(() => { router.refresh(); setEditing(false); });
    } catch (e) { setErr((e as Error).message || t("La correction n'a pas pu être enregistrée.", "The correction could not be saved.")); } finally { setEnvoi(false); }
  };
  const save = () => edit && text.trim() && send(edit.type === "note" ? { type: "note", sujet: edit.sujet, value: text.trim(), domaine:domain } : edit.type === "fait" ? { type: "fait", sujet: edit.sujet, ...(edit.produit ? { produit: edit.produit } : {}), value: text.trim() } : { type: "reponse", champ: edit.champ, value: text.trim() });
  return (
    <div className="py-2.5" data-dashboard-note={note ? "" : undefined}>
      <dt className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted"><span className="first-letter:uppercase">{label}</span>{tag && <span className="rounded-full bg-paper px-2 py-px text-[11px]">{tag}</span>}{corrected && <span className="text-[11px]">{t("corrigé par toi", "corrected by you")}</span>}</dt>
      {editing ? (
        <dd className="mt-1">
          {edit?.type === "note" && <label className="mb-2 block text-xs">{t("Rubrique","Category")}
            <select className="mt-1 block w-full rounded-lg border border-line bg-paper p-2 text-sm" value={domain} onChange={(e) => setDomain(e.target.value as Domain)}>
              {DOMAINS.map((d) => <option key={d} value={d}>{t(...DOMAIN_LABELS[d])}</option>)}
            </select>
          </label>}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm" aria-label={t(`Corriger : ${label}`, `Fix: ${label}`)} />
          {!text.trim() && <p className="mt-1 text-xs text-muted">{edit?.type === "note" ? t("Une ligne vide ne s'enregistre pas. Pour l'enlever, annule, puis touche « Effacer ».", "An empty line can't be saved. To remove it, cancel, then tap “Delete”.") : t("Une ligne vide ne s'enregistre pas.", "An empty line can't be saved.")}</p>}
          <div className="mt-1.5 flex flex-wrap gap-2">
            <button type="button" disabled={busy || !text.trim()} onClick={save} className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-medium text-paper disabled:opacity-50">{t("Enregistrer", "Save")}</button>
            <button type="button" disabled={busy} onClick={() => setEditing(false)} className="rounded-full border border-line px-3.5 py-1.5 text-xs">{t("Annuler", "Cancel")}</button>
          </div>
        </dd>
      ) : (
        <dd className="mt-0.5 flex items-start gap-3">
          <span className={cx("min-w-0 flex-1 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]", muted && "text-muted")}>{insecables(value)}</span>
          {edit && (
            <span className="flex shrink-0 gap-2 text-xs">
              <button type="button" onClick={corriger} className="text-ink-2 underline underline-offset-2">{t("Corriger", "Fix")}</button>
              {edit.type === "fait" && <button type="button" disabled={busy} onClick={() => void send({ type: "fait", sujet: edit.sujet, ...(edit.produit ? { produit: edit.produit } : {}), value: null })} className="text-muted underline underline-offset-2">{t("Ne pas le montrer", "Don't show it")}</button>}
              {edit.type === "note" && <button type="button" disabled={busy} onClick={async () => { if (await demander({ titre: t("Effacer cette ligne de ta fiche ?", "Delete this line from your file?"), bouton: t("Effacer", "Delete"), danger: true })) void send({ type: "note", sujet: edit.sujet, value: null }); }} className="text-muted underline underline-offset-2">{t("Effacer", "Delete")}</button>}
            </span>
          )}
        </dd>
      )}
      {/* « Effacer » et « Ne pas le montrer » échouaient sans un mot : la raison ne s'écrivait que pendant une correction. */}
      {err && <dd role="alert" className="mt-1 text-xs text-bad">{err}</dd>}
    </div>
  );
}

function Brand({ brand }: { brand: NonNullable<DashboardData["brand"]> }) {
  const t = useT();
  return (
    <div className="mt-2 flex items-center gap-4 rounded-2xl border border-line bg-card px-4 py-3" data-dashboard-brand>
      {brand.logo && <img src={brand.logo} alt={t("Ton logo", "Your logo")} className="size-14 shrink-0 rounded-xl bg-white object-contain p-1.5" />}
      <div className="min-w-0 flex-1">
        {brand.name && <p className="font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{brand.name}</p>}
        {brand.slogan && <p className="mt-0.5 text-sm text-ink-2">{brand.slogan}</p>}
        {!!brand.colors.length && <div className="mt-2 flex gap-1.5" role="img" aria-label={t("Tes couleurs", "Your colours")}>{brand.colors.map((c, i) => <span key={`${c}${i}`} className="size-5 rounded-full border border-line" style={{ background: c }} />)}</div>}
      </div>
    </div>
  );
}
