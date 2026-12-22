"use client";
import { ContentPanel } from "./content-panel";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ImagePlus, Plus, Save, Store, Trash2 } from "lucide-react";
import { api, Button, Card, Field, Input, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { useCorrigerPartout, type Changement } from "./corriger-partout-ui";
import { useProject } from "./project-context";
import { AssetThumb, EngineNotice, JobProgress, SectionTitle, useActive, type AssetView } from "./common";
import { FromSiteBadge } from "./existing-site";
import { BOOKING_HINT, cleanServices, ContactModePicker, missingActivity, ServicesEditor } from "./services-editor";
import { contactModesOf, emptyServiceProfile, type Fact, type ServiceProfile } from "@/lib/project-types";
import { useT } from "../i18n";

const SOURCE: Record<string, { fr: string; en: string }> = { user: { fr: "vous", en: "you" }, photo: { fr: "photo", en: "photo" }, link: { fr: "site actuel", en: "current website" }, ai: { fr: "la lecture de SINA", en: "SINA's reading" }, description: { fr: "votre description", en: "your description" } };

/** Onglet « Activité » d'un projet de services : l'activité, les prestations, la zone, les horaires et les contacts. */
export default function TabActivite() {
  const { id, data, reload } = useProject();
  const toast = useToast();
  const t = useT();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [summary, setSummary] = useState("");
  const [facts, setFacts] = useState<Fact[]>([]);
  const [offer, setOffer] = useState<ServiceProfile>(emptyServiceProfile());
  const [dirty, setDirty] = useState(false);
  const [servicesVersion,setServicesVersion]=useState<number|null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const corriger = useCorrigerPartout();
  // Le site fait par SINA lit déjà ces informations : rien à « mettre à jour » à la main.
  const { data: site } = useApi<{ montre?: unknown } | null>(`/api/projects/${id}/custom-theme/info`);
  // Préparations lancées d'ici (mise à jour du site) : avancement et temps restant.
  const jobs = useActive(["shop.build", "content.v2"]);
  useEffect(() => {
    if (!data || dirty) return;
    setName(data.product.name);
    setCategory(data.product.category);
    setSummary(data.product.summary);
    setFacts(data.product.facts);
    setOffer({ ...emptyServiceProfile(), ...data.services });
    setServicesVersion(data.servicesVersion??null);
  }, [data, dirty]);
  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  const p = data.product;
  const change = <K extends keyof ServiceProfile>(k: K, v: ServiceProfile[K]) => (setOffer({ ...offer, [k]: v }), setDirty(true));
  const editFact = (i: number, patch: Partial<Fact>) => (setFacts(facts.map((f, k) => (k === i ? { ...f, ...patch, source: "user" } : f))), setDirty(true));
  const missing = missingActivity(data.services);
  const MISSING: Record<string, string> = {
    services: t("Vos prestations", "Your services"),
    area: t("Zone d'intervention ou adresse", "Service area or address"),
    contact: t("Téléphone ou e-mail", "Phone or email"),
    hours: t("Horaires", "Opening hours"),
    booking: t("Lien de prise de rendez-vous", "Booking link"),
  };
  async function save() {
    setBusy("save");
    try {
      if(servicesVersion==null)throw new Error(t("Rechargez le profil avant de l’enregistrer.","Reload the profile before saving."));
      await api(`/api/projects/${id}`, { method: "PATCH", body: { servicesVersion,activity: { name, category, summary, facts: facts.filter((f) => f.label.trim()) }, services: { ...offer, services: cleanServices(offer.services) } } });
      toast("ok", t("Enregistré. SINA s'en sert pour tout ce qu'elle crée.", "Saved. SINA uses it for everything she creates."));
      const avant = data!.services, changes: (Changement & { mots: string })[] = [];
      const vu = (a: string | undefined, b: string | undefined, quoi: string, autour?: string) => { const x = (a ?? "").trim(), y = (b ?? "").trim(); if (x.length >= 3 && y && x !== y) changes.push({ genre: "texte", avant: x, apres: y, ...(autour ? { autour } : {}), mots: t(`${quoi} : « ${x} » devient « ${y} ».`, `${quoi}: “${x}” becomes “${y}”.`) }); };
      vu(avant?.phone, offer.phone, t("Téléphone", "Phone")); vu(avant?.email, offer.email, t("Courriel", "Email")); vu(avant?.address, offer.address, t("Adresse", "Address")); vu(avant?.area, offer.area, t("Zone", "Area")); vu(avant?.hours, offer.hours, t("Horaires", "Opening hours"));
      for (const s of avant?.services ?? []) { const n = s.key ? offer.services.find((x) => x.key === s.key) : undefined; if (n) { vu(s.name, n.name, t("Prestation", "Service")); vu(s.price, n.price, n.name, n.name); } }
      setDirty(false);
      await reload();
      await corriger.proposer(changes);
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  }
  async function rebuild() {
    setBusy("rebuild");
    try {
      if (dirty && !(await save())) return;
      await api(`/api/projects/${id}/theme/build`, { body: {} });
      toast("ok", t("Le site se recompose avec ces informations : une nouvelle version sera créée (la précédente reste restaurable).", "The website is being rebuilt with these details: a new version will be created (the previous one can be restored)."));
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="@container mx-auto grid max-w-6xl gap-6" data-tab-activite>
      <EngineNotice what={t("l'analyse de l'activité et l'extraction des informations", "the business analysis and information extraction")} />
      {jobs.map((j) => <JobProgress key={j.id} job={j} />)}
      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-6">
          <Card className="min-w-0 p-5 sm:p-7">
            <SectionTitle title={t("Votre activité", "Your business")} action={<FromSiteBadge site={data?.settings.existingSite} />}>
              {t("SINA s'en sert pour votre site, vos images et vos publications. Elle n'invente rien : ce qui manque reste « à compléter ».", "SINA uses it for your site, images and posts. She makes nothing up: anything missing stays “to complete”.")}
            </SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Votre activité en quelques mots", "Your business in a few words")} htmlFor="act-name"><Input id="act-name" value={name} maxLength={160} onChange={(e) => (setName(e.target.value), setDirty(true))} placeholder={t("Ex. Plombier chauffagiste à Lyon", "E.g. Plumber and heating engineer in Leeds")} /></Field>
              <Field label={t("Métier", "Trade")} htmlFor="act-cat"><Input id="act-cat" value={category} maxLength={120} onChange={(e) => (setCategory(e.target.value), setDirty(true))} placeholder={t("Ex. Plomberie et chauffage", "E.g. Plumbing and heating")} /></Field>
            </div>
            <div className="mt-4">
              <Field label={t("Présentation en une ou deux phrases", "One- or two-sentence introduction")} htmlFor="act-sum"><Textarea id="act-sum" rows={3} value={summary} maxLength={2000} onChange={(e) => (setSummary(e.target.value), setDirty(true))} /></Field>
            </div>
            <div className="mt-6">
              <p className="text-sm font-medium">{t("Ce qui fait la différence", "What sets you apart")}</p>
              <p className="mt-0.5 text-xs text-muted">{t("Ex. devis gratuit, disponibilité, années d'expérience, qualifications réelles.", "E.g. free quotes, availability, years of experience, actual qualifications.")}</p>
              <ul className="mt-2 grid">
                {facts.map((f, i) => (
                  <li key={i} className="grid grid-cols-[minmax(0,1fr)_40px] gap-2 border-t border-line py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_132px_40px] sm:items-start">
                    <Input value={f.label} onChange={(e) => editFact(i, { label: e.target.value })} className="h-10 text-sm font-medium" aria-label={t("Information", "Information")} placeholder={t("Information", "Information")} />
                    <button type="button" onClick={() => (setFacts(facts.filter((_, k) => k !== i)), setDirty(true))} className="grid size-10 place-items-center rounded-full hover:bg-paper-2 sm:order-last" aria-label={t("Supprimer", "Delete")}><Trash2 className="size-4 text-muted" /></button>
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <Input value={f.value} onChange={(e) => editFact(i, { value: e.target.value, status: e.target.value ? "confirmed" : "unknown" })} placeholder={t("À compléter", "To complete")} className="h-10 text-sm" aria-label={t("Valeur", "Value")} />
                      <span className="mt-1 block text-[11px] text-muted">{t("vient de :", "from:")} {SOURCE[f.source] ? t(SOURCE[f.source].fr, SOURCE[f.source].en) : f.source}</span>
                    </div>
                    <Select value={f.status} onChange={(e) => editFact(i, { status: e.target.value as Fact["status"] })} className="col-span-2 h-10 text-sm sm:col-span-1" aria-label={t("Fiabilité", "Reliability")}>
                      <option value="confirmed">{t("C'est sûr", "Certain")}</option>
                      <option value="inferred">{t("À vérifier", "To check")}</option>
                      <option value="unknown">{t("À compléter", "To complete")}</option>
                    </Select>
                  </li>
                ))}
                {!facts.length && <li className="border-t border-line py-3 text-sm text-muted">{t("Aucune pour l'instant.", "None yet.")}</li>}
              </ul>
              <Button variant="secondary" size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => (setFacts([...facts, { key: `custom_${Date.now()}`, label: "", value: "", status: "confirmed", source: "user" }]), setDirty(true))}>{t("Ajouter une information", "Add information")}</Button>
            </div>
          </Card>

          <Card className="min-w-0 p-5 sm:p-7">
            <SectionTitle title={t("Prestations", "Services")}>{t("Le prix et la durée ne s'affichent que si vous les indiquez.", "Price and duration are only shown if you enter them.")}</SectionTitle>
            <ServicesEditor value={offer.services} onChange={(v) => change("services", v)} idPrefix="act-svc" />
          </Card>

          <Card className="min-w-0 p-5 sm:p-7">
            <SectionTitle title={t("Zone, horaires et contact", "Area, hours and contact")}>{t("Écrits une seule fois ici ; votre site les reprend en haut, en bas et sur la page Contact.", "Written once here; your site uses them at the top, bottom and on the Contact page.")}</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Zone d'intervention", "Service area")} htmlFor="act-area"><Input id="act-area" value={offer.area} maxLength={300} onChange={(e) => change("area", e.target.value)} placeholder={t("Ex. Lyon et 30 km autour", "E.g. Leeds and 20 miles around")} /></Field>
              <Field label={t("Adresse (si vous recevez du public)", "Address (if customers visit you)")} htmlFor="act-address"><Input id="act-address" value={offer.address} maxLength={300} autoComplete="street-address" onChange={(e) => change("address", e.target.value)} /></Field>
              <Field label={t("Téléphone", "Phone")} htmlFor="act-phone"><Input id="act-phone" type="tel" value={offer.phone} maxLength={40} autoComplete="tel" onChange={(e) => change("phone", e.target.value)} /></Field>
              <Field label={t("Courriel", "Email")} htmlFor="act-email"><Input id="act-email" type="email" value={offer.email} maxLength={160} autoComplete="email" onChange={(e) => change("email", e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <Field label={t("Horaires", "Opening hours")} htmlFor="act-hours"><Input id="act-hours" value={offer.hours} maxLength={400} onChange={(e) => change("hours", e.target.value)} placeholder={t("Ex. Lun–Ven 8 h–19 h, samedi sur rendez-vous", "E.g. Mon–Fri 8am–7pm, Saturday by appointment")} /></Field>
              </div>
            </div>
            <div className="mt-5 grid gap-2">
              <p className="text-sm font-medium">{t("Comment vos clients vous contactent", "How customers get in touch")}</p>
              <ContactModePicker value={offer.contactModes ?? contactModesOf(offer)} onChange={(v) => (setOffer({ ...offer, contactMode: v[0] ?? offer.contactMode, contactModes: v }), setDirty(true))} />
              {((offer.contactModes ?? contactModesOf(offer)).includes("booking") || offer.bookingUrl) && (
                <Field label={t("Lien de votre outil de rendez-vous (facultatif)", "Link to your booking tool (optional)")} htmlFor="act-booking" hint={BOOKING_HINT(t)}>
                  <Input id="act-booking" type="url" value={offer.bookingUrl} maxLength={500} onChange={(e) => change("bookingUrl", e.target.value)} placeholder="https://…" />
                </Field>
              )}
            </div>
          </Card>

          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-3xl border border-line bg-card/95 p-3 shadow-soft backdrop-blur">
            <Button onClick={save} loading={busy === "save"} disabled={!dirty || !!busy || offer.contactModes?.length === 0} icon={<Save className="size-4" />}>{t("Enregistrer", "Save")}</Button>
            {site === null && <Button variant="secondary" onClick={rebuild} loading={busy === "rebuild"} disabled={!!busy || !data.brand || offer.contactModes?.length === 0} icon={<Store className="size-4" />}>{dirty ? t("Enregistrer et mettre à jour le site", "Save and update the website") : t("Mettre à jour le site", "Update the website")}</Button>}
            <p className="min-w-0 flex-1 basis-48 text-xs text-muted">{dirty ? t("Modifications non enregistrées.", "Unsaved changes.") : site === null && !data.brand ? t("Le site pourra être mis à jour une fois la marque créée.", "The website can be updated once the brand exists.") : t("Tout est enregistré.", "Everything is saved.")}</p>
          </div>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Card className="p-5">
            {missing.length ? (
              <>
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><AlertCircle className="size-5 text-warn" aria-hidden /> {t("À compléter", "To complete")}</h3>
                <p className="mt-1 text-xs text-muted">{t("Vos clients les chercheront. SINA ne les devine jamais.", "Your customers will look for these. SINA never guesses them.")}</p>
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {missing.map((m) => <li key={m} className="flex items-center gap-2 rounded-xl bg-warn-soft px-3 py-2 text-warn">{MISSING[m]}</li>)}
                </ul>
              </>
            ) : (
              <p className="flex items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden /> {t("Les informations essentielles du site sont renseignées.", "The website's essential details are filled in.")}</p>
            )}
          </Card>
          <ActivityPhotos />
        </div>
      </div>
      <ContentPanel types={["home_page", "service_page", "local_page", "brand_page", "faq", "metadata"]} />
      {corriger.fenetre}
    </div>
  );
}

/** Photos de l'activité (réalisations, équipe, lieu) : utilisées telles quelles, la première ouvre le site. */
function ActivityPhotos() {
  const { id } = useProject();
  const toast = useToast();
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const { data, reload } = useApi<{ assets: AssetView[] }>(`/api/projects/${id}/files?role=lifestyle`);
  const list = data?.assets ?? [];
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">{t("Photos de l'activité", "Business photos")}</h3>
        <Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} onClick={() => input.current?.click()}>{t("Ajouter", "Add")}</Button>
      </div>
      <p className="mt-1 text-xs text-muted">{t("Votre travail, votre lieu, votre équipe si elle est d'accord. SINA peut s'en servir telles quelles.", "Your work, your premises, your team if they agree. SINA can use them as they are.")}</p>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={async (e) => {
          const fd = new FormData();
          Array.from(e.target.files ?? []).forEach((f) => fd.append("files", f));
          e.target.value = "";
          fd.append("role", "lifestyle");
          try {
            await api(`/api/projects/${id}/files`, { form: fd });
            toast("ok", t("Photos ajoutées. SINA peut s'en servir.", "Photos added. SINA can use them."));
            reload();
          } catch (err) {
            toast("bad", (err as Error).message);
          }
        }}
      />
      {list.length > 0 ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {list.map((a) => (
            <figure key={a.id} className="overflow-hidden rounded-xl border border-line">
              <AssetThumb a={a} className="aspect-square w-full" />
              
            </figure>
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-paper-2 p-3 text-xs text-muted">{t("Aucune photo pour l'instant : vos vraies photos rendent le site bien plus crédible.", "No photos yet: real photos make the website far more credible.")}</p>
      )}
    </Card>
  );
}
