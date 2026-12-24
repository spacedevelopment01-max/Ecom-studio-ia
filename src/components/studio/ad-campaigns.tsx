"use client";
import { useAdresse } from "./adresse";
import { useALEcran } from "./a-l-ecran";
import { PLANS, type PlanId } from "@/lib/plans";
import { manquesDuPack, REGIES, regiesDe, tableauCsv, type CampagnePack } from "@/lib/campaigns/regies";
import {CommunicationAngleSelector,useCommunicationAngle} from "./communication-angle";
import { AiWait } from "../wait-time";
import { useState,useRef } from "react";
import { useEffect } from "react";
import { Download, Megaphone, Plus, Trash2, Wand2, X } from "lucide-react";
import { api, Badge, Button, Card, Empty, Field, Input, Modal, Select, Textarea, useApi, useQuestion, useToast } from "../ui";
import { useProject } from "./project-context";
import { useBrouillon } from "./garde";
import { coutProbableVous as coutProbableTexte } from "@/lib/budget-pct";
import { AssetThumb, MediaPicker, type AssetView } from "./common";
import { NET } from "./publications-commun";
import { useLang, useT } from "../i18n";
import { ContentLangPicker } from "./content-lang";
import { pick, type Lang } from "@/lib/i18n";
import { planAllowsAds } from "@/lib/plan-entitlements";

/** Les réseaux où une campagne se prépare : ceux de ses publications, et Google pour ses images sur les sites partenaires. */
const NETWORKS: typeof NET = { ...NET, google: { label: "Google", color: "#4285F4" } };

type Ad = { angle: string; primary: string; headline: string; cta: string; hook?: string; description?: string; visual?: string; lever?: string; media: AssetView[] };
/** Plan de test proposé avec les annonces (src/lib/engine/ads.ts) : rédigé pour le marchand, aucun résultat promis. */
export type AdStrategy = {
  summary: string;
  audiences: { name: string; who: string; signals: string; why: string }[];
  structure: string[];
  budget: { daily: string; duration: string; total: string; rule: string; note: string };
  tests: { variable: string; hypothesis: string }[];
  kpis: string[];
  hooks: { text: string; visual: string; lever: string }[];
  quality?: { score: number; rounds: number; passed: boolean; remaining: string[] };
  by: "ai" | "local";
};
export type Campaign = { id: string; name: string; objective: string; networks: string[]; status: string; brief: { audience?: string; budgetNote?: string; kpis?: string; language?: Lang }; plan: { ads?: Ad[]; strategy?: AdStrategy }; posts: { id: string; network: string; status: string }[] };

/** Objectifs : la valeur enregistrée reste le libellé français (campagnes existantes), affichée selon la langue. */
const OBJECTIVES: [string, string][] = [
  ["Notoriété", "Awareness"],
  ["Trafic vers la boutique", "Store traffic"],
  ["Ventes", "Sales"],
  ["Interactions", "Engagement"],
  ["Lancement de produit", "Product launch"],
];
/** Boutons d'appel à l'action selon la langue de la campagne (même ordre ; identique à src/lib/engine/ads.ts). */
const CTAS: Record<Lang, string[]> = {
  fr: ["Découvrir", "Acheter", "En savoir plus", "Voir le produit", "S'inscrire"],
  en: ["Discover", "Shop now", "Learn more", "View product", "Sign up"],
};
/** Entreprises de services : objectifs et boutons de prise de contact (identiques à src/lib/engine/ads.ts). */
const SERVICE_OBJECTIVES: [string, string][] = [
  ["Prises de rendez-vous", "Appointments"],
  ["Demandes de devis", "Quote requests"],
  ["Appels", "Calls"],
  ["Notoriété", "Awareness"],
  ["Interactions", "Engagement"],
];
const SERVICE_CTAS: Record<Lang, string[]> = {
  fr: ["Prendre rendez-vous", "Demander un devis", "Appeler", "En savoir plus", "Nous contacter"],
  en: ["Book now", "Get a quote", "Call now", "Learn more", "Contact us"],
};
const objectiveIn = (o: string, lang: Lang) => pick(lang, o, [...OBJECTIVES, ...SERVICE_OBJECTIVES].find(([fr]) => fr === o)?.[1] ?? o);
/** Bouton équivalent dans l'autre langue (même position dans la liste). */
const ctaIn = (cta: string, lang: Lang) => {
  for (const list of [CTAS, SERVICE_CTAS]) {
    const i = Math.max(list.fr.indexOf(cta), list.en.indexOf(cta));
    if (i >= 0) return list[lang][i];
  }
  return cta;
};

/** Campagnes publicitaires : annonces, audiences, plan de test, créations choisies, export pour le gestionnaire. */
export function CampaignsPanel({ autoNew = false }: { autoNew?: boolean } = {}) {
  const [angleId,setAngleId]=useCommunicationAngle();
  const { id, data } = useProject();
  const toast = useToast();
  const demander = useQuestion();
  const t = useT();
  const projectLang: Lang = data?.settings.language ?? "fr";
  const svc = data?.business === "services";
  const ctaList = svc ? SERVICE_CTAS : CTAS;
  const objectives = svc ? SERVICE_OBJECTIVES : OBJECTIVES;
  const mainCta = (lang: Lang) => ctaList[lang][svc ? ({ booking: 0, quote: 1, call: 2, form: 4 } as const)[data?.services?.contactMode ?? "form"] ?? 4 : 0];
  const { data: list, error: listError, reload } = useApi<{ campaigns: Campaign[]; siteUrl?: string | null }>(`/api/projects/${id}/campaigns`);
  const remove = async (c: Campaign) => {
    const posts = c.posts.length ? t(c.posts.length > 1 ? ` Ses ${c.posts.length} publications sont gardées.` : " Sa publication est gardée.", c.posts.length > 1 ? ` Its ${c.posts.length} posts are kept.` : " Its post is kept.") : "";
    if (!(await demander({ titre: t(`Supprimer la campagne « ${c.name} » ?`, `Delete the “${c.name}” campaign?`), texte: t("Elle ne pourra pas être retrouvée. Pour la garder de côté, rangez-la plutôt.", "It can't be recovered. To keep it aside, archive it instead.") + posts, bouton: t("Supprimer la campagne", "Delete the campaign"), danger: true }))) return;
    try {
      await api(`/api/projects/${id}/campaigns`, { method: "DELETE", body: { id: c.id } });
      toast("ok", t("Campagne supprimée.", "Campaign deleted."));
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const [edit, setEditBrut] = useState<Campaign | null>(null);
  useALEcran("campagne", edit?.id);
  // Ce qui n'est pas enregistré ne se perd jamais sans prévenir.
  const [modifie, setModifie] = useState(false);
  // Une campagne commencée se rouvre là où il en était si la page s'est rechargée.
  useBrouillon(`campagne:${id}`, { depart: "", valeur: edit, modifie: modifie && !!edit, remettre: (c) => { setModifie(true); setEditBrut(c); } });
  const [saving, setSaving] = useState(false);
  const [pack, setPack] = useState<Campaign | null>(null);
  const enCours = useRef(false);
  // Chaque campagne ouverte a son numéro : des annonces proposées pour l'une ne se posent jamais dans la suivante.
  const ouverture = useRef(0);
  const setEdit = (e: Campaign | null | ((x: Campaign | null) => Campaign | null)) => { setModifie(true); setEditBrut(e); };
  const ouvrir = (c: Campaign | null) => { ouverture.current++; setModifie(false); setEditBrut(c && structuredClone(c)); };
  const fermer = async () => { if (modifie && !(await demander({ titre: t("Fermer sans enregistrer ?", "Close without saving?"), texte: t("Vos changements seront perdus.", "Your changes will be lost."), bouton: t("Fermer sans enregistrer", "Close without saving"), danger: true }))) return; ouvrir(null); };
  useAdresse((u) => { const voulue = u.get("campaignId"), c = voulue ? list?.campaigns.find((x) => x.id === voulue) : null; if (!c) return; ouvrir(c); return ["campaignId"]; }, list);
  const [picker, setPicker] = useState<number | null>(null);
  const [drafting, setDrafting] = useState(false);
  const { data: prixAnnonces } = useApi<{ ai: boolean; estimatePct: number | null }>(edit ? `/api/projects/${id}/campaigns/draft` : null);
  // « Nouvelle campagne » demandée depuis une autre rubrique : l'éditeur s'ouvre directement.
  useEffect(() => {
    if (autoNew && planAllowsAds((data?.plan??null) as PlanId|null)) setEditBrut((e) => e ?? blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNew, data?.plan]);
  const compte = (n: number, fr: string, en: string) => t(`${n} ${n > 1 ? fr.replace(/ |$/g, (x) => `s${x}`) : fr}`, `${n} ${en}${n === 1 ? "" : "s"}`);
  const langOf = (c: Campaign): Lang => c.brief.language ?? projectLang;
  const blank = (): Campaign => ({
    id: "",
    name: `${t("Lancement", "Launch")} · ${data?.brand?.name ?? data?.project.name ?? ""}`,
    objective: svc ? (data?.services?.contactMode === "quote" ? "Demandes de devis" : data?.services?.contactMode === "call" ? "Appels" : "Prises de rendez-vous") : "Trafic vers la boutique",
    networks: ["instagram", "facebook"],
    status: "draft",
    brief: { audience: (data?.brand?.audience ?? "").slice(0, 600), budgetNote: "", kpis: svc ? t("Taux de clic, coût par contact, demandes reçues (rendez-vous, devis, appels)", "Click-through rate, cost per lead, requests received (bookings, quotes, calls)") : t("Taux de clic, coût par clic, ajouts au panier", "Click-through rate, cost per click, add-to-carts"), language: projectLang },
    plan: { ads: [] }, // No automatic campaign from legacy, unsourced directions.
    posts: [],
  });
  const save = async (c: Campaign) => {
    if (enCours.current) return;
    if (!c.name.trim()) return void toast("bad", t("Donnez un nom à la campagne avant de l'enregistrer.", "Give the campaign a name before saving."));
    if (!c.networks.length) return void toast("bad", t("Cochez au moins un réseau avant d'enregistrer.", "Tick at least one network before saving."));
    enCours.current = true;
    setSaving(true);
    try {
      const r = await api<{ id: string }>(`/api/projects/${id}/campaigns`, { body: { angleId, id: c.id || undefined, name: c.name, objective: c.objective, networks: c.networks, brief: { ...c.brief, language: langOf(c) }, plan: { ...c.plan, ads: (c.plan.ads ?? []).map((a) => ({ ...a, media: a.media.map((m) => ({ id: m.id, name: m.name, url: m.url, thumbUrl: m.thumbUrl, kind: m.kind, meta: { format: m.meta?.format } })) })) }, status: c.status } });
      toast("ok", t("Campagne enregistrée.", "Campaign saved."));
      await reload();
      setModifie(false);
      return r.id;
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      enCours.current = false;
      setSaving(false);
    }
  };
  const contenuDuPack = (c: Campaign): CampagnePack => ({ nom: c.name, objectif: objectiveIn(c.objective, langOf(c)), reseaux: c.networks, audience: c.brief.audience, kpis: c.brief.kpis, annonces: c.plan.ads ?? [], siteUrl: list?.siteUrl, lang: langOf(c) });
  const exportCsv = (c: Campaign) => {
    const url = URL.createObjectURL(new Blob([tableauCsv(contenuDuPack(c), (n) => NETWORKS[n]?.label ?? n)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.name.replace(/[^\p{L}\p{N}]+/gu, "-")}-${pick(langOf(c), "annonces", "ads")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const changerEtat = async (c: Campaign, status: string) => { await save({ ...c, status }); };
  /** Langue de la campagne : les boutons passent dans la langue choisie ; les textes se proposent avec « Proposer les annonces… ». */
  const setLanguage = (c: Campaign, lang: Lang) => setEdit({ ...c, brief: { ...c.brief, language: lang }, plan: { ...c.plan, ads: (c.plan.ads ?? []).map((a) => ({ ...a, cta: ctaIn(a.cta, lang) })) } });
  const draft = async (c: Campaign) => {
    const lang = langOf(c);
    const current = c.plan.ads ?? [];
    const numero = ouverture.current;
    // Fermer pendant l'écriture perdrait des annonces déjà payées : la fenêtre le demande d'abord.
    setModifie(true);
    setDrafting(true);
    try {
      const r = await api<{ ads: Omit<Ad, "media">[]; by: "ai" | "local"; strategy?: AdStrategy }>(`/api/projects/${id}/campaigns/draft`, { body: { angleId, campaignId:c.id||undefined, count: Math.max(1, Math.min(6, current.length || 3)), objective: objectiveIn(c.objective, lang), audience: c.brief.audience || undefined, networks: c.networks }, lang });
      if (ouverture.current !== numero) return void toast("info", t(`Les annonces proposées pour « ${c.name} » n'ont pas été posées : sa fenêtre a été fermée.`, `The ads drafted for “${c.name}” were not placed: its window was closed.`));
      // Les créations déjà choisies restent attachées aux annonces (même position), y compris celles posées pendant l'écriture.
      setEdit((e) => e && { ...e, plan: { ...e.plan, strategy: r.strategy ?? e.plan.strategy, ads: r.ads.map((a, i) => ({ ...a, media: e.plan.ads?.[i]?.media ?? [] })) } });
      toast("ok", r.by === "ai" ? t("Annonces proposées : relisez-les avant d'enregistrer.", "Ads drafted: review them before saving.") : (svc ? t("Annonces proposées à partir de vos prestations (version simplifiée) : complétez les passages entre crochets.", "Ads drafted from your services (simplified version): fill in the bracketed parts.") : t("Annonces proposées à partir des faits du produit (version simplifiée) : complétez les passages entre crochets.", "Ads drafted from the product facts (simplified version): fill in the bracketed parts.")));
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setDrafting(false);
    }
  };
  const editLang = edit ? langOf(edit) : projectLang;
  const ctaOptions = (cur: string) => (ctaList[editLang].includes(cur) || !cur ? ctaList[editLang] : [cur, ...ctaList[editLang]]);
  return (
    <div className="@container grid min-w-0 gap-5" data-ad-campaigns>
      {!planAllowsAds((data?.plan??null) as PlanId|null)&&<Card className="p-4" data-ad-plan-lock>{t(`La publicité et l’aide aux campagnes nécessitent ${PLANS.vendre.name.fr} (${PLANS.vendre.price.month} € par mois) ou ${PLANS.dominer.name.fr} (${PLANS.dominer.price.month} € par mois). Vos campagnes existantes restent conservées.`,`Advertising and campaign assistance require ${PLANS.vendre.name.en} (€${PLANS.vendre.price.month} per month) or ${PLANS.dominer.name.en} (€${PLANS.dominer.price.month} per month). Existing campaigns are kept.`)}</Card>}
      <div className="rounded-2xl border border-line bg-card p-4 text-sm text-ink-2">
        {t("Le Studio prépare vos campagnes : à qui parler, quoi dire, avec quelles images.", "The Studio prepares your campaigns: who to talk to, what to say, with which images.")} <strong className="text-ink">{t("Aucune dépense publicitaire n'est engagée depuis le studio", "No ad spend is committed from the studio")}</strong>{t(". Chaque campagne donne un pack par réseau, avec ses fichiers, ses textes et un mode d'emploi pas à pas : c'est vous qui fixez le budget et lancez.", ". Each campaign gives you one pack per network, with its files, copy and a step-by-step guide: you set the budget and launch.")}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold">{t("Campagnes", "Campaigns")}</h3>
          <p className="text-sm text-muted">{t("Annonces, audiences et plan de test, avec les créations publicitaires choisies.", "Ads, audiences and test plan, with the chosen ad creatives.")}</p>
        </div>
        <Button variant="signal" icon={<Plus className="size-4" />} disabled={!planAllowsAds((data?.plan??null) as PlanId|null)} onClick={() => ouvrir(blank())} data-new-campaign>{t("Nouvelle campagne", "New campaign")}</Button>
      </div>
      {listError ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm" role="alert"><span>{t("Vos campagnes n'ont pas pu s'afficher. Rien n'est perdu.", "Your campaigns couldn't be shown. Nothing is lost.")}</span><Button size="sm" variant="secondary" onClick={() => reload()}>{t("Réessayer", "Try again")}</Button></Card>
      ) : !list ? (
        <p className="py-8 text-center text-sm text-muted" role="status">{t("Vos campagnes arrivent…", "Loading your campaigns…")}</p>
      ) : list.campaigns.length === 0 ? (
        <Empty title={t("Aucune campagne", "No campaigns")} icon={<Megaphone className="size-5" />}>{t("Une campagne réunit ce que vous voulez dire, à qui, et avec quelles images. Commencez par « Nouvelle campagne ».", "A campaign brings together what you want to say, to whom, and with which images. Start with “New campaign”.")}</Empty>
      ) : (
        <div className="grid gap-4 @[46rem]:grid-cols-2">
          {list!.campaigns.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-xl font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">{[t(c.objective, objectiveIn(c.objective, "en")), c.networks.map((n) => NETWORKS[n]?.label).filter(Boolean).join(", ") || t("réseaux à choisir", "networks to choose"), langOf(c).toUpperCase()].filter(Boolean).join(" · ")}</p>
                </div>
                <Badge tone={c.status === "ready" ? "ok" : "neutral"}>{c.status === "ready" ? t("Prête", "Ready") : c.status === "archived" ? t("Rangée", "Archived") : t("Brouillon", "Draft")}</Badge>
              </div>
              <div className="mt-4 flex gap-2">
                {(c.plan.ads ?? []).flatMap((a) => a.media).slice(0, 5).map((m, i) => <img key={i} src={m.thumbUrl ?? m.url} alt="" className="size-14 rounded-xl object-cover" />)}
              </div>
              <p className="mt-3 text-xs text-muted">{compte((c.plan.ads ?? []).length, "annonce", "ad")}{c.posts.length > 0 && ` · ${compte(c.posts.length, "publication liée", "linked post")}`}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setPack(c)} icon={<Download className="size-3.5" />} data-campaign-pack>{t("Préparer le lancement", "Prepare the launch")}</Button>
                <Button size="sm" variant="secondary" onClick={() => ouvrir(c)}>{t("Ouvrir", "Open")}</Button>
                <Button size="sm" variant="ghost" disabled={saving} onClick={() => changerEtat(c, c.status === "archived" ? "draft" : "archived")}>{c.status === "archived" ? t("Reprendre", "Resume") : t("Ranger", "Archive")}</Button>
                <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => remove(c)}>{t("Supprimer", "Delete")}</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && (
        <Modal open onClose={fermer} title={edit.id ? t("Campagne", "Campaign") : t("Nouvelle campagne", "New campaign")} wide>
          {!edit.id&&<CommunicationAngleSelector value={angleId} onChange={setAngleId}/>}
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Nom", "Name")} htmlFor="cname"><Input id="cname" maxLength={120} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label={t("Objectif", "Objective")} htmlFor="cobj"><Select id="cobj" value={edit.objective} onChange={(e) => setEdit({ ...edit, objective: e.target.value })}>{(objectives.some(([fr]) => fr === edit.objective) ? objectives : [[edit.objective, edit.objective] as [string, string], ...objectives]).map(([fr, en]) => <option key={fr} value={fr}>{fr ? t(fr, en) : t("À choisir", "To choose")}</option>)}</Select></Field>
            </div>
            <div className="flex flex-wrap gap-3">
              {Object.keys(NETWORKS).map((n) => (
                <label key={n} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.networks.includes(n)} onChange={(e) => setEdit({ ...edit, networks: e.target.checked ? [...edit.networks, n] : edit.networks.filter((x) => x !== n) })} className="size-4 accent-[var(--signal)]" /> {NETWORKS[n].label}</label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("À qui elle parle", "Who it speaks to")} htmlFor="caud"><Textarea id="caud" rows={2} maxLength={600} value={edit.brief.audience ?? ""} onChange={(e) => setEdit({ ...edit, brief: { ...edit.brief, audience: e.target.value } })} /></Field>
              <Field label={t("Ce qu'on regardera pour savoir si elle marche", "What we'll look at to know if it works")} htmlFor="ckpi"><Textarea id="ckpi" rows={2} value={edit.brief.kpis ?? ""} onChange={(e) => setEdit({ ...edit, brief: { ...edit.brief, kpis: e.target.value } })} /></Field>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-paper-2 p-3">
              <ContentLangPicker lang={editLang} setLang={(l) => setLanguage(edit, l)} projectLang={projectLang} />
              <Button size="sm" variant="secondary" icon={<Wand2 className="size-3.5" />} disabled={!planAllowsAds((data?.plan??null) as PlanId|null)} loading={drafting} onClick={() => draft(edit)}>{t("Proposer les annonces dans cette langue", "Draft ads in this language")}</Button>
              <span className="text-xs text-ink-2" data-prix-annonces>{!prixAnnonces ? t("Calcul du prix…", "Working out the price…") : !prixAnnonces.ai ? t("Version simple du Studio : gratuite.", "The Studio's simple version: free.") : prixAnnonces.estimatePct == null ? t("Utilise votre budget IA du mois.", "Uses your monthly AI budget.") : t(`Coût probable : ${coutProbableTexte(prixAnnonces.estimatePct, "fr")}.`, `Likely cost: ${coutProbableTexte(prixAnnonces.estimatePct, "en")}.`)}</span>
              <AiWait busy={drafting} label={t("Rédaction des annonces…", "Writing the ads…")} waitKey="ads-draft" expectedMs={30000} className="w-full" />
              <p className="w-full text-[11px] text-muted">{t("Annonces, boutons, export et publications de cette campagne sont dans cette langue, même si le reste du projet est dans une autre.", "This campaign's ads, buttons, export and posts use this language, even if the rest of the project uses another.")}</p>
            </div>
            {edit.plan.strategy && <StrategyPanel s={edit.plan.strategy} />}
            <p className="text-sm font-medium">{t("Annonces", "Ads")}</p>
            {(edit.plan.ads ?? []).map((ad, i) => (
              <Card key={i} className="grid gap-3 p-4 sm:grid-cols-[1fr_200px]">
                <div className="grid gap-2" lang={editLang}>
                  <Input value={ad.angle} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, angle: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Angle : à qui parle cette annonce, et pourquoi", "Angle: who this ad speaks to, and why")} aria-label={t("Angle", "Angle")} />
                  <Input value={ad.hook ?? ""} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, hook: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Première phrase, celle qui arrête le regard (10 mots)", "First sentence, the one that stops the scroll (10 words)")} aria-label={t("Accroche", "Hook")} />
                  <Textarea rows={3} value={ad.primary} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, primary: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Texte de l'annonce : seulement ce qui est vrai", "Ad text: only what is true")} aria-label={t("Texte principal", "Primary text")} />
                  <div className="grid gap-2 sm:grid-cols-2 [&>:last-child]:sm:col-span-2">
                    <Input value={ad.headline} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, headline: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Titre", "Headline")} aria-label={t("Titre", "Headline")} />
                    <Input value={ad.description ?? ""} maxLength={60} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, description: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Petite ligne dessous", "Small line below")} aria-label={t("Description", "Description")} />
                    <Select value={ad.cta} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, cta: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} aria-label={t("Bouton", "Call to action")}>{ctaOptions(ad.cta).map((c) => <option key={c}>{c}</option>)}</Select>
                  </div>
                  {ad.visual && <p className="text-xs text-muted">{t("Création conseillée : ", "Suggested creative: ")}{ad.visual}</p>}
                </div>
                <div>
                  <div className="flex flex-wrap gap-1.5">
                    {ad.media.map((m) => (
                      <span key={m.id} className="relative">
                        <AssetThumb a={m} className="size-14 rounded-xl" />
                        <button type="button" onClick={() => setEdit((e) => e && { ...e, plan: { ...e.plan, ads: (e.plan.ads ?? []).map((x, k) => (k === i ? { ...x, media: x.media.filter((y) => y.id !== m.id) } : x)) } })} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border border-line bg-card" aria-label={t("Retirer cette création de l'annonce", "Remove this creative from the ad")} data-retirer-creation><X className="size-3" /></button>
                      </span>
                    ))}
                    <button onClick={() => setPicker(i)} className="grid size-14 place-items-center rounded-xl border border-dashed border-line" aria-label={t("Choisir des créations", "Choose creatives")}><Plus className="size-4" /></button>
                  </div>
                  <button onClick={() => setEdit({ ...edit, plan: { ...edit.plan, ads: edit.plan.ads!.filter((_, k) => k !== i) } })} className="mt-2 inline-flex items-center gap-1 text-xs text-muted"><Trash2 className="size-3" /> {t("Retirer l'annonce", "Remove ad")}</button>
                </div>
              </Card>
            ))}
            <Button variant="ghost" size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit({ ...edit, plan: { ...edit.plan, ads: [...(edit.plan.ads ?? []), { angle: "", primary: "", headline: "", cta: mainCta(editLang), media: [] }] } })} className="justify-self-start">{t("Ajouter une annonce", "Add an ad")}</Button>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button loading={saving} disabled={saving || drafting} onClick={async () => { if (await save(edit)) ouvrir(null); }}>{t("Enregistrer", "Save")}</Button>
              <Button variant="secondary" disabled={saving || drafting} icon={<Download className="size-4" />} onClick={async () => { const cid = modifie || !edit.id ? await save(edit) : edit.id; if (cid) { setPack({ ...edit, id: cid }); ouvrir(null); } }}>{t("Enregistrer et préparer le lancement", "Save and prepare the launch")}</Button>
              <label className="flex items-center gap-2 text-sm sm:ml-auto">{t("État", "Status")}<Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="draft">{t("Brouillon", "Draft")}</option><option value="ready">{t("Prête", "Ready")}</option><option value="archived">{t("Rangée", "Archived")}</option></Select></label>
            </div>
          </div>
          <MediaPicker open={picker !== null} onClose={() => setPicker(null)} multiple kinds={["image", "video"]} onPick={(m) => { if (picker === null) return; const ads = [...edit.plan.ads!]; ads[picker] = { ...ads[picker], media: [...ads[picker].media, ...m.filter((x) => !ads[picker].media.some((y) => y.id === x.id))] }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} />
        </Modal>
      )}
      {pack && <PackDeLancement campagne={pack} contenu={contenuDuPack(pack)} onClose={() => setPack(null)} onCsv={() => exportCsv(pack)} onEdit={() => { const c = pack; setPack(null); ouvrir(c); }} />}
    </div>
  );
}

/** Le pack de chaque réseau : ce qui manque d'abord, puis un fichier par réseau (créations, textes, mode d'emploi). */
function PackDeLancement({ campagne, contenu, onClose, onCsv, onEdit }: { campagne: Campaign; contenu: CampagnePack; onClose: () => void; onCsv: () => void; onEdit: () => void }) {
  const { id } = useProject();
  const t = useT();
  const { lang } = useLang();
  const manques = manquesDuPack(contenu, lang === "en" ? "en" : "fr");
  const regies = regiesDe(contenu.reseaux);
  return (
    <Modal open onClose={onClose} title={t("Préparer le lancement", "Prepare the launch")} wide>
      <div className="grid gap-5" data-pack-lancement>
        <p className="text-sm text-muted">{t("Un fichier par réseau : vos créations rangées par annonce, les textes à copier et un mode d'emploi pas à pas. Le Studio ne lance rien et ne dépense rien : vous fixez le budget et le départ.", "One file per network: your creatives sorted by ad, the copy to paste and a step-by-step guide. The Studio launches nothing and spends nothing: you set the budget and the start.")}</p>
        {manques.length > 0 && (
          <div className="rounded-2xl bg-paper-2 p-4 text-sm" data-pack-manques>
            <p className="font-medium">{t("À compléter avant de lancer", "To complete before launching")}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-2">{manques.slice(0, 8).map((m) => <li key={m}>{m}</li>)}</ul>
            <Button size="sm" variant="secondary" className="mt-3" onClick={onEdit}>{t("Compléter la campagne", "Complete the campaign")}</Button>
          </div>
        )}
        {regies.length === 0 && <p className="text-sm">{t("Aucun réseau n'est coché dans cette campagne : ouvrez-la et cochez-en au moins un.", "No network is ticked in this campaign: open it and tick at least one.")}</p>}
        {contenu.annonces.length > 0 && (
          <ul className="grid gap-3">
            {regies.map((r) => (
              <li key={r} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
                <div><p className="font-medium">{REGIES[r].nom}</p><p className="text-xs text-muted">{t("Formats conseillés\u00a0:", "Recommended formats:")} {t(...REGIES[r].formats)}</p></div>
                <a href={`/api/projects/${id}/campaigns/${campagne.id}/pack?regie=${r}`} download data-pack-regie={r} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper"><Download className="size-4" aria-hidden />{t("Télécharger le pack", "Download the pack")}</a>
              </li>
            ))}
          </ul>
        )}
        {contenu.annonces.length > 0 && <button type="button" onClick={onCsv} className="justify-self-start text-sm text-muted underline underline-offset-4">{t("Seulement le tableau des annonces (pour un tableur)", "Just the ads table (for a spreadsheet)")}</button>}
      </div>
    </Modal>
  );
}

/** Plan de test proposé : audiences, structure, budget honnête, accroches, variable testée et indicateurs. */
export function StrategyPanel({ s }: { s: AdStrategy }) {
  const t = useT();
  return (
    <details className="rounded-2xl border border-line bg-card p-4 text-sm" open>
      <summary className="cursor-pointer font-medium">
        {t("Plan de test de la campagne", "Campaign test plan")}
        {s.quality && s.quality.score > 0 && <span className="ml-2 text-xs text-muted">{t(`relu par le directeur de création : ${s.quality.score}/10`, `reviewed by the creative director: ${s.quality.score}/10`)}</span>}
        {s.by === "local" && <span className="ml-2 text-xs text-muted">{t("version du Studio", "Studio version")}</span>}
      </summary>
      <div className="mt-3 grid gap-4 text-ink-2">
        {s.summary && <p>{s.summary}</p>}
        <div>
          <p className="font-medium text-ink">{t("Accroches à tester (3 premières secondes)", "Hooks to test (first 3 seconds)")}</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">{s.hooks.map((h, i) => <li key={i}><strong className="text-ink">{h.text}</strong>{h.visual && <span className="text-muted"> · {h.visual}</span>}{h.lever && <span className="text-muted"> · {h.lever}</span>}</li>)}</ol>
        </div>
        <div>
          <p className="font-medium text-ink">{t("Audiences", "Audiences")}</p>
          <ul className="mt-1 space-y-1">{s.audiences.map((a, i) => <li key={i}><strong className="text-ink">{a.name}</strong> · {a.who}{a.signals && <span className="text-muted"> · {a.signals}</span>}{a.why && <span className="block text-xs text-muted">{a.why}</span>}</li>)}</ul>
        </div>
        <div>
          <p className="font-medium text-ink">{t("Structure", "Structure")}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{s.structure.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div>
          <p className="font-medium text-ink">{t("Budget de test", "Test budget")}</p>
          <p className="mt-1">{s.budget.daily} · {s.budget.duration} · {s.budget.total}</p>
          <p className="mt-1">{s.budget.rule}</p>
          <p className="mt-1 text-xs text-muted">{s.budget.note}</p>
        </div>
        {s.tests.length > 0 && <div><p className="font-medium text-ink">{t("Ce qu'on teste", "What we test")}</p><ul className="mt-1 list-disc space-y-1 pl-5">{s.tests.map((x, i) => <li key={i}><strong className="text-ink">{x.variable}</strong> : {x.hypothesis}</li>)}</ul></div>}
        {s.kpis.length > 0 && <p><span className="font-medium text-ink">{t("Indicateurs : ", "Metrics: ")}</span>{s.kpis.join(" · ")}</p>}
        {s.quality && !s.quality.passed && s.quality.remaining.length > 0 && <div className="rounded-xl bg-paper-2 p-3 text-xs"><p className="font-medium text-ink">{t("Points à revoir avant de lancer", "Points to review before launch")}</p><ul className="mt-1 list-disc pl-5">{s.quality.remaining.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      </div>
    </details>
  );
}
