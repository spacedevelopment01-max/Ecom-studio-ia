"use client";
import { PLANS, type PlanId } from "@/lib/plans";
import { lienAvecMarqueur } from "@/lib/ads-v2/marqueur";
import {CommunicationAngleSelector,useCommunicationAngle} from "./communication-angle";
import { AiWait } from "../wait-time";
import { useState,useRef } from "react";
import { useEffect } from "react";
import { Download, Megaphone, Plus, Trash2, Wand2 } from "lucide-react";
import { api, Badge, Button, Card, Empty, Field, Input, Modal, Select, Textarea, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { AssetThumb, MediaPicker, type AssetView } from "./common";
import { NETWORKS } from "./post-editor";
import { useT } from "../i18n";
import { ContentLangPicker } from "./content-lang";
import { pick, type Lang } from "@/lib/i18n";
import { planAllowsAds } from "@/lib/plan-entitlements";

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
  const t = useT();
  const projectLang: Lang = data?.settings.language ?? "fr";
  const svc = data?.business === "services";
  const ctaList = svc ? SERVICE_CTAS : CTAS;
  const objectives = svc ? SERVICE_OBJECTIVES : OBJECTIVES;
  const mainCta = (lang: Lang) => ctaList[lang][svc ? ({ booking: 0, quote: 1, call: 2, form: 4 } as const)[data?.services?.contactMode ?? "form"] ?? 4 : 0];
  const { data: list, reload } = useApi<{ campaigns: Campaign[]; siteUrl?: string | null }>(`/api/projects/${id}/campaigns`);
  const remove = async (c: Campaign) => {
    const posts = c.posts.length ? t(` Ses ${c.posts.length} publication(s) sont gardées.`, ` Its ${c.posts.length} post(s) are kept.`) : "";
    if (!window.confirm(t(`Supprimer la campagne « ${c.name} » ?`, `Delete the “${c.name}” campaign?`) + posts)) return;
    await api(`/api/projects/${id}/campaigns`, { method: "DELETE", body: { id: c.id } });
    toast("ok", t("Campagne supprimée.", "Campaign deleted."));
    reload();
  };
  const [edit, setEdit] = useState<Campaign | null>(null);
  const openedCampaign=useRef<string|null>(null);
  useEffect(()=>{const wanted=new URLSearchParams(window.location.search).get('campaignId');if(!wanted||openedCampaign.current===wanted)return;const existing=list?.campaigns.find(c=>c.id===wanted);if(existing){openedCampaign.current=wanted;setEdit(structuredClone(existing));}},[list]);
  const [picker, setPicker] = useState<number | null>(null);
  const [drafting, setDrafting] = useState(false);
  // « Nouvelle campagne » demandée depuis une autre rubrique : l'éditeur s'ouvre directement.
  useEffect(() => {
    if (autoNew && planAllowsAds((data?.plan??null) as PlanId|null)) setEdit((e) => e ?? blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNew, data?.plan]);
  const langOf = (c: Campaign): Lang => c.brief.language ?? projectLang;
  const blank = (): Campaign => ({
    id: "",
    name: `${t("Lancement", "Launch")} · ${data?.brand?.name ?? data?.project.name ?? ""}`,
    objective: svc ? (data?.services?.contactMode === "quote" ? "Demandes de devis" : data?.services?.contactMode === "call" ? "Appels" : "Prises de rendez-vous") : "Trafic vers la boutique",
    networks: ["instagram", "facebook"],
    status: "draft",
    brief: { audience: data?.brand?.audience ?? "", budgetNote: "", kpis: svc ? t("Taux de clic, coût par contact, demandes reçues (rendez-vous, devis, appels)", "Click-through rate, cost per lead, requests received (bookings, quotes, calls)") : t("Taux de clic, coût par clic, ajouts au panier", "Click-through rate, cost per click, add-to-carts"), language: projectLang },
    plan: { ads: [] }, // No automatic campaign from legacy, unsourced directions.
    posts: [],
  });
  const save = async (c: Campaign) => {
    try {
      const r = await api<{ id: string }>(`/api/projects/${id}/campaigns`, { body: { angleId, id: c.id || undefined, name: c.name, objective: c.objective, networks: c.networks, brief: { ...c.brief, language: langOf(c) }, plan: { ...c.plan, ads: (c.plan.ads ?? []).map((a) => ({ ...a, media: a.media.map((m) => ({ id: m.id, name: m.name, url: m.url, thumbUrl: m.thumbUrl, kind: m.kind, meta: { format: m.meta?.format } })) })) }, status: c.status } });
      toast("ok", t("Campagne enregistrée.", "Campaign saved."));
      reload();
      return r.id;
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const exportCsv = (c: Campaign) => {
    const lang = langOf(c);
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    // Le lien de chaque annonce porte le marqueur du Studio (utm_…) : les visites venues d'une annonce se comptent sur le site.
    const noLink = pick(lang, "[À compléter : l'adresse de ton site, une fois en ligne]", "[To complete: your website address, once online]");
    const rows = [pick(lang, ["Campagne", "Objectif", "Réseau", "Angle", "Accroche (3 s)", "Texte principal", "Titre", "Description", "Bouton", "Lien (avec marqueur)", "Création", "Médias"], ["Campaign", "Objective", "Network", "Angle", "Hook (3 s)", "Primary text", "Headline", "Description", "Call to action", "Link (with tracking)", "Creative", "Media"]).join(",")];
    for (const ad of c.plan.ads ?? []) for (const net of c.networks) rows.push([c.name, objectiveIn(c.objective, lang), NETWORKS[net]?.label ?? net, ad.angle, ad.hook ?? "", ad.primary, ad.headline, ad.description ?? "", ad.cta, lienAvecMarqueur(list?.siteUrl, { reseau: net, campagne: c.name, contenu: ad.angle }) ?? noLink, ad.visual ?? "", ad.media.map((m) => m.name).join(" ")].map(esc).join(","));
    const url = URL.createObjectURL(new Blob(["﻿" + rows.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.name.replace(/[^\p{L}\p{N}]+/gu, "-")}-${pick(lang, "annonces", "ads")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  /** Langue de la campagne : les boutons passent dans la langue choisie ; les textes se proposent avec « Proposer les annonces… ». */
  const setLanguage = (c: Campaign, lang: Lang) => setEdit({ ...c, brief: { ...c.brief, language: lang }, plan: { ...c.plan, ads: (c.plan.ads ?? []).map((a) => ({ ...a, cta: ctaIn(a.cta, lang) })) } });
  const draft = async (c: Campaign) => {
    const lang = langOf(c);
    const current = c.plan.ads ?? [];
    setDrafting(true);
    try {
      const r = await api<{ ads: Omit<Ad, "media">[]; by: "ai" | "local"; strategy?: AdStrategy }>(`/api/projects/${id}/campaigns/draft`, { body: { angleId, campaignId:c.id||undefined, count: Math.max(1, Math.min(6, current.length || 3)), objective: objectiveIn(c.objective, lang), audience: c.brief.audience || undefined, networks: c.networks }, lang });
      // Les créations déjà choisies restent attachées aux annonces (même position).
      setEdit((e) => e && { ...e, plan: { ...e.plan, strategy: r.strategy ?? e.plan.strategy, ads: r.ads.map((a, i) => ({ ...a, media: current[i]?.media ?? [] })) } });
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
    <div className="grid min-w-0 gap-5" data-ad-campaigns>
      {!planAllowsAds((data?.plan??null) as PlanId|null)&&<Card className="p-4" data-ad-plan-lock>{t(`La publicité et l’aide aux campagnes nécessitent ${PLANS.vendre.name.fr} (${PLANS.vendre.price.month} € par mois) ou ${PLANS.dominer.name.fr} (${PLANS.dominer.price.month} € par mois). Vos campagnes existantes restent conservées.`,`Advertising and campaign assistance require ${PLANS.vendre.name.en} (€${PLANS.vendre.price.month} per month) or ${PLANS.dominer.name.en} (€${PLANS.dominer.price.month} per month). Existing campaigns are kept.`)}</Card>}
      <div className="rounded-2xl border border-line bg-card p-4 text-sm text-ink-2">
        {t("Le studio prépare vos campagnes : angles, audiences, textes et créations aux bons formats.", "The studio prepares your campaigns: angles, audiences, copy and creatives in the right formats.")} <strong className="text-ink">{t("Aucune dépense publicitaire n'est engagée depuis le studio", "No ad spend is committed from the studio")}</strong>{t(" : le budget et le lancement se règlent dans le gestionnaire de publicités de chaque réseau, avec l'export ci-dessous.", ": budget and launch are set in each network's ads manager, using the export below.")}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold">{t("Campagnes", "Campaigns")}</h3>
          <p className="text-sm text-muted">{t("Annonces, audiences et plan de test, avec les créations publicitaires choisies.", "Ads, audiences and test plan, with the chosen ad creatives.")}</p>
        </div>
        <Button variant="signal" icon={<Plus className="size-4" />} disabled={!planAllowsAds((data?.plan??null) as PlanId|null)} onClick={() => setEdit(blank())} data-new-campaign>{t("Nouvelle campagne", "New campaign")}</Button>
      </div>
      {(list?.campaigns ?? []).length === 0 ? (
        <Empty title={t("Aucune campagne", "No campaigns")} icon={<Megaphone className="size-5" />}>{t("Créez une campagne : les angles de votre stratégie de marque sont proposés comme point de départ.", "Create a campaign: the angles from your brand strategy are suggested as a starting point.")}</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list!.campaigns.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-xl font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">{t(c.objective, objectiveIn(c.objective, "en"))} · {c.networks.map((n) => NETWORKS[n]?.label).join(", ")} · {langOf(c).toUpperCase()}</p>
                </div>
                <Badge tone={c.status === "ready" ? "ok" : "neutral"}>{c.status === "ready" ? t("Prête", "Ready") : t("Brouillon", "Draft")}</Badge>
              </div>
              <div className="mt-4 flex gap-2">
                {(c.plan.ads ?? []).flatMap((a) => a.media).slice(0, 5).map((m, i) => <img key={i} src={m.thumbUrl ?? m.url} alt="" className="size-14 rounded-xl object-cover" />)}
              </div>
              <p className="mt-3 text-xs text-muted">{t(`${(c.plan.ads ?? []).length} annonce(s) · ${c.posts.length} publication(s) liée(s)`, `${(c.plan.ads ?? []).length} ad(s) · ${c.posts.length} linked post(s)`)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEdit(c)}>{t("Ouvrir", "Open")}</Button>
                <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => remove(c)}>{t("Supprimer", "Delete")}</Button>
                <Button size="sm" variant="ghost" icon={<Download className="size-3.5" />} onClick={() => exportCsv(c)}>{t("Export pour le gestionnaire de publicités", "Export for the ads manager")}</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? t("Campagne", "Campaign") : t("Nouvelle campagne", "New campaign")} wide>
          {!edit.id&&<CommunicationAngleSelector value={angleId} onChange={setAngleId}/>}
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Nom", "Name")} htmlFor="cname"><Input id="cname" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label={t("Objectif", "Objective")} htmlFor="cobj"><Select id="cobj" value={edit.objective} onChange={(e) => setEdit({ ...edit, objective: e.target.value })}>{(objectives.some(([fr]) => fr === edit.objective) ? objectives : [[edit.objective, edit.objective] as [string, string], ...objectives]).map(([fr, en]) => <option key={fr} value={fr}>{t(fr, en)}</option>)}</Select></Field>
            </div>
            <div className="flex flex-wrap gap-3">
              {Object.keys(NETWORKS).map((n) => (
                <label key={n} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.networks.includes(n)} onChange={(e) => setEdit({ ...edit, networks: e.target.checked ? [...edit.networks, n] : edit.networks.filter((x) => x !== n) })} className="size-4 accent-[var(--signal)]" /> {NETWORKS[n].label}</label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Audience", "Audience")} htmlFor="caud"><Textarea id="caud" rows={2} value={edit.brief.audience ?? ""} onChange={(e) => setEdit({ ...edit, brief: { ...edit.brief, audience: e.target.value } })} /></Field>
              <Field label={t("Indicateurs suivis", "Tracked metrics")} htmlFor="ckpi"><Textarea id="ckpi" rows={2} value={edit.brief.kpis ?? ""} onChange={(e) => setEdit({ ...edit, brief: { ...edit.brief, kpis: e.target.value } })} /></Field>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-paper-2 p-3">
              <ContentLangPicker lang={editLang} setLang={(l) => setLanguage(edit, l)} projectLang={projectLang} />
              <Button size="sm" variant="secondary" icon={<Wand2 className="size-3.5" />} disabled={!planAllowsAds((data?.plan??null) as PlanId|null)} loading={drafting} onClick={() => draft(edit)}>{t("Proposer les annonces dans cette langue", "Draft ads in this language")}</Button>
              <AiWait busy={drafting} label={t("Rédaction des annonces…", "Writing the ads…")} waitKey="ads-draft" expectedMs={30000} className="w-full" />
              <p className="w-full text-[11px] text-muted">{t("Annonces, boutons, export et publications de cette campagne sont dans cette langue, même si le reste du projet est dans une autre.", "This campaign's ads, buttons, export and posts use this language, even if the rest of the project uses another.")}</p>
            </div>
            {edit.plan.strategy && <StrategyPanel s={edit.plan.strategy} />}
            <p className="text-sm font-medium">{t("Annonces", "Ads")}</p>
            {(edit.plan.ads ?? []).map((ad, i) => (
              <Card key={i} className="grid gap-3 p-4 sm:grid-cols-[1fr_200px]">
                <div className="grid gap-2" lang={editLang}>
                  <Input value={ad.angle} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, angle: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Angle", "Angle")} aria-label={t("Angle", "Angle")} />
                  <Input value={ad.hook ?? ""} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, hook: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Accroche des 3 premières secondes (10 mots au plus)", "Hook for the first 3 seconds (10 words max)")} aria-label={t("Accroche", "Hook")} />
                  <Textarea rows={3} value={ad.primary} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, primary: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Texte principal (faits confirmés uniquement)", "Primary text (confirmed facts only)")} aria-label={t("Texte principal", "Primary text")} />
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_160px]">
                    <Input value={ad.headline} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, headline: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Titre", "Headline")} aria-label={t("Titre", "Headline")} />
                    <Input value={ad.description ?? ""} maxLength={60} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, description: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} placeholder={t("Description (30 caractères)", "Description (30 characters)")} aria-label={t("Description", "Description")} />
                    <Select value={ad.cta} onChange={(e) => { const ads = [...edit.plan.ads!]; ads[i] = { ...ad, cta: e.target.value }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} aria-label={t("Bouton", "Call to action")}>{ctaOptions(ad.cta).map((c) => <option key={c}>{c}</option>)}</Select>
                  </div>
                  {ad.visual && <p className="text-xs text-muted">{t("Création conseillée : ", "Suggested creative: ")}{ad.visual}</p>}
                </div>
                <div>
                  <div className="flex flex-wrap gap-1.5">
                    {ad.media.map((m) => <AssetThumb key={m.id} a={m} className="size-14 rounded-xl" />)}
                    <button onClick={() => setPicker(i)} className="grid size-14 place-items-center rounded-xl border border-dashed border-line" aria-label={t("Choisir des créations", "Choose creatives")}><Plus className="size-4" /></button>
                  </div>
                  <button onClick={() => setEdit({ ...edit, plan: { ...edit.plan, ads: edit.plan.ads!.filter((_, k) => k !== i) } })} className="mt-2 inline-flex items-center gap-1 text-xs text-muted"><Trash2 className="size-3" /> {t("Retirer l'annonce", "Remove ad")}</button>
                </div>
              </Card>
            ))}
            <Button variant="ghost" size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit({ ...edit, plan: { ...edit.plan, ads: [...(edit.plan.ads ?? []), { angle: "", primary: "", headline: "", cta: mainCta(editLang), media: [] }] } })} className="justify-self-start">{t("Ajouter une annonce", "Add an ad")}</Button>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button onClick={async () => { await save(edit); setEdit(null); }}>{t("Enregistrer", "Save")}</Button>
              <Button variant="ghost" icon={<Download className="size-4" />} onClick={() => exportCsv(edit)}>{t("Exporter (CSV)", "Export (CSV)")}</Button>
            </div>
          </div>
          <MediaPicker open={picker !== null} onClose={() => setPicker(null)} multiple kinds={["image", "video"]} onPick={(m) => { if (picker === null) return; const ads = [...edit.plan.ads!]; ads[picker] = { ...ads[picker], media: [...ads[picker].media, ...m] }; setEdit({ ...edit, plan: { ...edit.plan, ads } }); }} />
        </Modal>
      )}
    </div>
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
        {s.by === "local" && <span className="ml-2 text-xs text-muted">{t("version du studio", "studio version")}</span>}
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
