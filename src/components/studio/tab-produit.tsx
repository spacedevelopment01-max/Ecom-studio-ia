"use client";
import { useEffect, useRef, useState } from "react";
import { Ban, ImagePlus, Plus, Trash2, RefreshCw } from "lucide-react";
import { api, Badge, Button, Card, cx, Field, Input, Ligne, Select, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { AssetThumb, EngineNotice, JobProgress, SectionTitle, useActive, type AssetView } from "./common";
import { FromSiteBadge } from "./existing-site";
import { CatalogPanel } from "./catalog-panel";
import { ContentPanel } from "./content-panel";
import TabActivite from "./tab-activite";
import { cleanVariants, MAX_PRODUCT_OPTIONS, valeursSaisies, type Fact } from "@/lib/project-types";
import { useLang, useT } from "../i18n";
import type { Lang } from "@/lib/i18n";
import { cutoutReasonText, PHOTO_KINDS, type PhotoKind } from "@/lib/cutout-reasons";
import { insecables } from "@/lib/typographie";

const SOURCE: Record<string, { fr: string; en: string }> = { user: { fr: "vous", en: "you" }, photo: { fr: "votre photo", en: "your photo" }, link: { fr: "votre site", en: "your site" }, ai: { fr: "la lecture de SINA", en: "SINA's reading" }, description: { fr: "votre description", en: "your description" } };

/** Onglet « Produit » ; pour le site d'une entreprise de services, il devient « Activité ». */
export default function TabProduitOuActivite() {
  const { data } = useProject();
  if (!data) return null;
  return data.business === "services" ? <TabActivite /> : <TabProduit />;
}

type FicheCatalogue = { id: string; data: { title: string; price: number | null }; variants: unknown[]; images: { url: string }[] };
function TabProduit() {
  const { id, data, reload } = useProject();
  const toast = useToast();
  const t = useT();
  const [facts, setFacts] = useState<Fact[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  // Une seule saisie : dès que le produit a sa fiche au catalogue, nom, prix et versions s'y changent, et seulement là.
  const { data: catalogue } = useApi<{ products: FicheCatalogue[] }>(`/api/projects/${id}/products`);
  useEffect(() => {
    if (!data || dirty) return;
    setFacts(data.product.facts);
    setName(data.product.name);
    setPrice(data.product.price.amount !== null ? (data.product.price.amount / 100).toFixed(2).replace(".", ",") : "");
  }, [data, dirty]);
  // Retapé pendant l'enregistrement, son texte reste à l'écran, à enregistrer à son tour.
  const saisie = useRef("");
  saisie.current = JSON.stringify([name, price, facts]);
  if (!data) return null;
  const p = data.product;
  const fiches = catalogue?.products ?? [];
  const fiche = fiches.find((x) => x.data.title.trim().toLowerCase() === p.name.trim().toLowerCase()) ?? fiches[0];
  const edit = (i: number, patch: Partial<Fact>) => {
    setFacts(facts.map((f, k) => (k === i ? { ...f, ...patch, source: "user" } : f)));
    setDirty(true);
  };
  async function save() {
    const envoi = saisie.current, sansNom = facts.find((f) => f.value.trim() && !f.label.trim());
    setBusy(true);
    try {
      if (sansNom) throw new Error(t(`Donnez un nom à l'information « ${sansNom.value.trim()} » : sans nom, elle ne se garde pas.`, `Name the information “${sansNom.value.trim()}”: without a name, it can't be kept.`));
      const amount = price.trim() ? Math.round(Number(price.replace(/\s|€/g, "").replace(",", ".")) * 100) : null;
      if (price.trim() && !Number.isFinite(amount)) throw new Error(t("Prix illisible : écrivez par exemple 24,90.", "Unreadable price: write for example 24.90."));
      await api(`/api/projects/${id}/product`, { method: "PATCH", body: { ...(fiche ? {} : { name, price: amount }), facts: facts.filter((f) => f.label.trim()) } });
      toast("ok", t("Enregistré. SINA s'en sert pour tout ce qu'elle crée.", "Saved. SINA uses it for everything she creates."));
      // La fiche se relit d'abord : dans l'autre sens, l'ancienne valeur revenait à l'écran.
      await reload();
      if (saisie.current === envoi) setDirty(false);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="@container mx-auto grid max-w-6xl gap-6" data-tab-produit>
      <EngineNotice />
      {/* Sur un grand écran, les photos tiennent la colonne de droite et la suite monte sous la fiche : une carte étirée à leur hauteur restait vide. */}
      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_340px] @5xl:grid-rows-[auto_auto_1fr]">
        <Card className="min-w-0 self-start p-5 sm:p-7">
          <SectionTitle title={t("Ce que SINA sait de votre produit", "What SINA knows about your product")} action={<FromSiteBadge site={data?.settings.existingSite} />}>
            {t("Elle s'en sert pour vos textes, vos images et vos publicités. Corrigez ce qui est faux, complétez ce qui manque : elle n'invente rien.", "She uses it for your copy, images and ads. Fix what's wrong, fill in what's missing: she makes nothing up.")}
          </SectionTitle>
          {fiche ? (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-paper-2 p-3" data-produit-au-catalogue>
              {fiche.images[0] && <img src={fiche.images[0].url} alt="" className="size-14 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1 basis-40 text-sm"><p className="font-medium [overflow-wrap:anywhere]">{fiche.data.title}</p><p className="text-muted">{[fiche.data.price == null ? t("prix à indiquer", "price needed") : t(`${(fiche.data.price / 100).toFixed(2).replace(".", ",")} €`, `€${(fiche.data.price / 100).toFixed(2)}`), fiche.variants.length > 1 ? t(`${fiche.variants.length} versions`, `${fiche.variants.length} versions`) : ""].filter(Boolean).join(" · ")}</p></div>
              <a className="text-sm font-medium underline underline-offset-4" href={`/studio/${id}/catalogue?produit=${fiche.id}`}>{t("Changer le nom, le prix ou le stock", "Change name, price or stock")}</a>
            </div>
          ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Nom du produit", "Product name")} htmlFor="pname"><Ligne id="pname" value={name} onChange={(e) => (setName(e.target.value), setDirty(true))} /></Field>
            <Field label={t("Prix TTC (€)", "Price incl. tax (€)")} htmlFor="pprice" hint={p.price.status === "unknown" ? t("Il faut un prix pour vendre.", "A price is needed to sell.") : undefined}><Input id="pprice" value={price} onChange={(e) => (setPrice(e.target.value), setDirty(true))} placeholder="24,90" inputMode="decimal" /></Field>
          </div>
          )}
          {p.summary && <p className="mt-5 rounded-2xl bg-paper-2 p-4 text-sm leading-relaxed text-ink-2">{p.summary}</p>}
          <div className="mt-6">
            {facts.length > 0 ? <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_132px_40px] gap-2 pb-2 text-left text-xs font-medium text-muted sm:grid">
              <span>{t("Information", "Information")}</span>
              <span>{t("Valeur", "Value")}</span>
              <span>{t("Fiabilité", "Reliability")}</span>
            </div> : <p className="text-sm text-muted" data-produit-sans-detail>{t("Aucun détail pour l'instant : dimensions, matière, entretien… Ajoutez-les ici, ou dites-les à SINA.", "No details yet: dimensions, material, care… Add them here, or tell SINA.")}</p>}
            <ul className="grid">
              {facts.map((f, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_40px] gap-2 border-t border-line py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_132px_40px] sm:items-start">
                  <Ligne value={f.label} onChange={(e) => edit(i, { label: e.target.value })} petite className="font-medium" aria-label={t("Information", "Information")} placeholder={t("Information", "Information")} />
                  <button onClick={() => (setFacts(facts.filter((_, k) => k !== i)), setDirty(true))} className="grid size-10 place-items-center rounded-full hover:bg-paper-2 sm:order-last" aria-label={t("Supprimer", "Delete")}><Trash2 className="size-4 text-muted" /></button>
                  <div className="col-span-2 min-w-0 sm:col-span-1">
                    <Ligne value={f.value} onChange={(e) => edit(i, { value: e.target.value, status: e.target.value ? "confirmed" : "unknown" })} placeholder={t("À compléter", "To complete")} petite aria-label={t("Valeur", "Value")} />
                    <span className="mt-1 block text-[11px] text-muted">{t("vient de :", "from:")} {SOURCE[f.source] ? t(SOURCE[f.source].fr, SOURCE[f.source].en) : f.source}</span>
                  </div>
                  <Select value={f.status} onChange={(e) => edit(i, { status: e.target.value as Fact["status"] })} className="col-span-2 h-10 text-sm sm:col-span-1" aria-label={t("Statut", "Status")}>
                    <option value="confirmed">{t("C'est sûr", "Certain")}</option>
                    <option value="inferred">{t("À vérifier", "To check")}</option>
                    <option value="unknown">{t("À compléter", "To complete")}</option>
                  </Select>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => (setFacts([...facts, { key: `custom_${Date.now()}`, label: "", value: "", status: "confirmed", source: "user" }]), setDirty(true))}>{t("Ajouter une information", "Add information")}</Button>
            <Button onClick={save} loading={busy} disabled={!dirty}>{t("Enregistrer", "Save")}</Button>
          </div>
        </Card>
        <div className="grid min-w-0 content-start gap-6 @5xl:col-start-2 @5xl:row-span-3 @5xl:row-start-1">
          <Card className="p-5">
            <h3 className="font-display text-lg font-semibold">{t("Ce que montre la photo", "What the photo shows")}</h3>
            {p.visual.colors.length > 0 && (
              <div className="mt-3 flex overflow-hidden rounded-xl">
                {p.visual.colors.map((c) => <span key={c.hex} title={`${c.hex} · ${c.name} · ${Math.round(c.share * 100)} %`} className="h-10" style={{ background: c.hex, flex: c.share }} />)}
              </div>
            )}
            <dl className="mt-4 grid gap-2 text-sm">
              {p.visual.shape && <div><dt className="text-xs text-muted">{t("Forme", "Shape")}</dt><dd>{p.visual.shape}</dd></div>}
              {p.visual.materials?.length ? <div><dt className="text-xs text-muted">{t("Matières apparentes", "Visible materials")}</dt><dd>{p.visual.materials.join(", ")}</dd></div> : null}
              {p.visual.labelText?.length ? <div><dt className="text-xs text-muted">{t("Texte lisible", "Readable text")}</dt><dd className="font-mono text-xs">{p.visual.labelText.join(" · ")}</dd></div> : null}
              {p.visual.description && <div><dt className="text-xs text-muted">{t("Description", "Description")}</dt><dd>{p.visual.description}</dd></div>}
            </dl>
            {!p.visual.colors.length && !p.visual.shape && !p.visual.materials?.length && !p.visual.labelText?.length && !p.visual.description && (
              <p className="mt-2 text-sm text-muted">{p.analyzedBy === "ai" ? t("Aucun détail visuel n'a pu être lu sur la photo. Ajoutez une photo nette du produit seul.", "No visual detail could be read from the photo. Add a sharp photo of the product alone.") : t("La lecture de la photo (forme, matières, texte visible) se fait avec l'IA. En attendant, complétez la fiche.", "Reading the photo (shape, materials, visible text) uses AI. Meanwhile, fill in the sheet.")}</p>
            )}
            {p.claimsToAvoid.length > 0 && (
              <div className="mt-4 rounded-xl bg-warn-soft p-3 text-xs text-warn">
                <p className="font-semibold">{t("À ne pas écrire sans preuve", "Not to be written without proof")}</p>
                <ul className="mt-1 list-disc pl-4">{p.claimsToAvoid.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
          </Card>
          <ProductPhotosCard />
          <LifestyleCard />
          {!fiche && <VariantsCard />}
        </div>
        <div className="min-w-0 @5xl:col-start-1"><CatalogPanel auCatalogue={!!fiche} /></div>
        <div className="min-w-0 @5xl:col-start-1"><ContentPanel types={["product_page", "category_page", "home_page", "brand_page", "faq", "metadata"]} /></div>
      </div>
    </div>
  );
}

/** Statut d'un détourage tel que le client le lit : validé, refusé (raison courte) ou écarté. */
function cutoutStatus(c: AssetView, lang: Lang): { tone: "ok" | "bad" | "neutral"; label: string; detail?: string } {
  const q = c.meta?.quality as { verdict?: string; reasons?: string[]; by?: string; note?: string } | undefined;
  const reasons = (q?.reasons ?? []).map((r) => cutoutReasonText(r, lang));
  // Écarté par lui, puis remis depuis Fichiers : il sert de nouveau, son ancien choix ne se lit plus ici.
  if (c.status === "rejected" && (q?.verdict === "user" || q?.verdict === "ok")) return { tone: "neutral", label: lang === "en" ? "Not used (your choice)" : "Non utilisé (votre choix)" };
  if (c.status === "rejected") return { tone: "bad", label: lang === "en" ? "Rejected" : "Refusé", detail: [reasons.join(", "), q?.note].filter(Boolean).join(" — ") };
  if (!q) return { tone: "neutral", label: lang === "en" ? "Not checked yet" : "Pas encore contrôlé" };
  return { tone: "ok", label: lang === "en" ? "Approved" : "Validé", detail: q.by === "ai" ? (lang === "en" ? "checked" : "relu") : lang === "en" ? "" : "" };
}

/**
 * Photos du produit : genre de chaque photo (tri avant détourage), détourage avec son statut (validé ou refusé
 * et pourquoi), « Refaire le détourage » et « Ne pas utiliser ». Une photo ajoutée est triée, détourée et contrôlée.
 */
function ProductPhotosCard() {
  const { id, reload } = useProject();
  const toast = useToast();
  const t = useT();
  const { lang } = useLang();
  const upload = useRef<HTMLInputElement>(null);
  const runningJobs = useActive(["cutout.run", "shop.build"]);
  const running = runningJobs.some((j) => j.type !== "shop.build");
  const { data, reload: reloadPhotos } = useApi<{ assets: AssetView[] }>(`/api/projects/${id}/files?role=original,cutout,lifestyle`, { poll: running ? 3000 : undefined });
  const [busy, setBusy] = useState<string | null>(null);
  const all = data?.assets ?? [];
  const cutouts = all.filter((a) => a.role === "cutout");
  // Photos d'origine : celles du produit, puis les photos en situation qui ont un détourage (dernière candidate).
  const photos = all.filter((a) => a.role === "original" || (a.role === "lifestyle" && cutouts.some((c) => c.sourceAssetId === a.id))).sort((x, y) => x.createdAt - y.createdAt);
  async function act(action: "run" | "redo" | "setAside", assetId?: string) {
    setBusy(`${action}:${assetId ?? ""}`);
    try {
      await api(`/api/projects/${id}/cutouts`, { body: { action, assetId } });
      toast("ok", action === "setAside" ? t("Ce détourage ne sera plus utilisé.", "This cutout will no longer be used.") : t("Détourage et contrôle en cours : le résultat s'affiche ici.", "Cutout and check in progress: the result will show here."));
      reloadPhotos();
      reload();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-semibold">{t("Photos du produit", "Product photos")}</h3>
        <Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} loading={busy === "ajout"} disabled={busy === "ajout"} onClick={() => upload.current?.click()}>{t("Ajouter", "Add")}</Button>
        <input
          ref={upload}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const fd = new FormData();
            Array.from(e.target.files ?? []).forEach((f) => fd.append("files", f));
            e.target.value = "";
            fd.append("role", "original");
            setBusy("ajout");
            try {
              await api(`/api/projects/${id}/files`, { form: fd });
              await api(`/api/projects/${id}/cutouts`, { body: { action: "run" } });
              toast("ok", t("Photos ajoutées : tri, détourage et contrôle en cours.", "Photos added: sorting, cutout and check in progress."));
            } catch (err) {
              toast("bad", (err as Error).message);
            } finally {
              // Même si le détourage n'a pas pu partir, ses photos sont là : la liste les montre.
              setBusy(null);
              reloadPhotos();
              reload();
            }
          }}
        />
      </div>
      <p className="mt-1 text-xs text-muted">{t("Une photo du produit seul, sur fond uni, est détourée toute seule. Un détourage raté n'est jamais utilisé.", "A photo of the product alone on a plain background is cut out automatically. A failed cutout is never used.")}</p>
      {runningJobs.map((j) => <JobProgress key={j.id} job={j} className="mt-3" />)}
      <ul className="mt-3 grid gap-3">
        {photos.map((o) => {
          const c = cutouts.find((x) => x.sourceAssetId === o.id);
          const kind = o.meta?.triage?.kind as PhotoKind | undefined;
          const st = c ? cutoutStatus(c, lang) : null;
          const err = o.meta?.cutoutError;
          return (
            <li key={o.id} className="rounded-xl border border-line p-2">
              <div className="grid grid-cols-2 gap-2">
                <figure className="overflow-hidden rounded-lg border border-line">
                  <AssetThumb a={o} className="aspect-square w-full" />
                  <figcaption className="break-words px-1.5 py-1 text-[10px] leading-snug text-muted">{kind ? t(PHOTO_KINDS[kind].fr, PHOTO_KINDS[kind].en) : t("Photo d'origine", "Original photo")}</figcaption>
                </figure>
                {c ? (
                  <figure className={cx("overflow-hidden rounded-lg border", c.status === "rejected" ? "border-bad/40" : "border-line")}>
                    <AssetThumb a={c} className={cx("aspect-square w-full", c.status === "rejected" && "opacity-60")} />
                    <figcaption className="px-1.5 py-1 text-[10px] text-muted">{t("Détourage", "Cutout")}</figcaption>
                  </figure>
                ) : (
                  <div className="grid aspect-square place-items-center rounded-lg bg-paper-2 p-2 text-center text-[11px] text-muted">
                    {err ? t("Pas de détourage : le fond n'est pas uni", "No cutout: the background is not plain") : kind && kind !== "packshot" ? t("Non détourée", "Not cut out") : running ? t("Détourage en cours", "Cutting out") : t("Pas encore détourée", "Not cut out yet")}
                  </div>
                )}
              </div>
              {typeof o.meta?.conseilPhoto === "string" && <p className="mt-2 rounded-lg bg-paper-2 px-2.5 py-2 text-xs" data-conseil-photo><span className="font-display text-sm text-signal">Sina</span> {insecables(o.meta.conseilPhoto as string)}</p>}
              {st && (
                <p className="mt-2 text-xs">
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {st.detail && <span className="ml-1.5 text-muted">{st.detail}</span>}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {/* Une photo venue de Fichiers n'a pas encore été triée : il lance son détourage d'ici, sinon elle attend pour toujours. */}
                {(c || kind === "packshot" || err || (!kind && !running)) && (
                  <Button size="sm" variant="ghost" icon={<RefreshCw className="size-3.5" />} loading={busy === `redo:${c?.id ?? o.id}`} onClick={() => act("redo", c?.id ?? o.id)}>
                    {c ? t("Refaire le détourage", "Redo the cutout") : t("Détourer", "Cut out")}
                  </Button>
                )}
                {c && c.status !== "rejected" && (
                  <Button size="sm" variant="ghost" icon={<Ban className="size-3.5" />} loading={busy === `setAside:${c.id}`} onClick={() => act("setAside", c.id)}>
                    {t("Ne pas utiliser", "Don't use")}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!photos.length && <p className="mt-3 text-sm text-muted">{t("Ajoutez une photo nette du produit seul, sur fond uni.", "Add a sharp photo of the product alone, on a plain background.")}</p>}
    </Card>
  );
}

/**
 * Toutes les variantes du produit (Coloris, Taille… 3 au plus, comme Shopify) et la photo de chaque valeur, montrée
 * quand l'acheteur la choisit. L'enregistrement envoie toutes les variantes : rien n'est perdu.
 */
function VariantsCard() {
  const { id, data, reload } = useProject();
  const toast = useToast();
  const t = useT();
  const saved = data?.product.variants ?? [];
  const toRows = (vs: { name: string; values: string[] }[]) => vs.map((v) => ({ name: v.name, values: v.values.join(", ") }));
  const [rows, setRows] = useState(toRows(saved));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<string | null>(null), [envoi, setEnvoi] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { data: photos, reload: reloadPhotos } = useApi<{ photos: { id: string; variant: string; url: string }[] }>(`/api/projects/${id}/product/variant-photo`);
  const savedKey = JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) setRows(toRows(saved));
  }, [savedKey, dirty]);
  const saisie = useRef(rows);
  saisie.current = rows;
  const edit = (i: number, patch: Partial<{ name: string; values: string }>) => (setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r))), setDirty(true));
  const list = cleanVariants(saved);
  async function save() {
    setBusy(true);
    try {
      const lue = (r: { name: string; values: string }) => ({ name: r.name, values: valeursSaisies(r.values) }), incomplete = rows.map(lue).find((v) => !v.name.trim() !== !v.values.length);
      if (incomplete) throw new Error(incomplete.name.trim() ? t(`Écrivez au moins une valeur pour « ${incomplete.name.trim()} », ou supprimez la ligne.`, `Write at least one value for “${incomplete.name.trim()}”, or delete the line.`) : t(`Donnez un nom à la ligne « ${incomplete.values.join(", ")} » (Coloris, Taille…), ou supprimez-la.`, `Name the line “${incomplete.values.join(", ")}” (Color, Size…), or delete it.`));
      await api(`/api/projects/${id}/product`, { method: "PATCH", body: { variants: cleanVariants(rows.map(lue)) } });
      toast("ok", t("Enregistré.", "Saved."));
      await reload();
      if (saisie.current === rows) setDirty(false);
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5">
      <h3 className="font-display text-lg font-semibold">{t("Tailles, couleurs, parfums", "Sizes, colours, flavours")}</h3>
      <p className="mt-1 text-xs text-muted">{t("Ex. « Coloris » : Bleu, Vert ; « Taille » : 40 mm, 42 mm (3 variantes au plus). Ajoutez la photo de chaque valeur : elle s'affiche quand l'acheteur la choisit.", "E.g. “Color”: Blue, Green; “Size”: 40 mm, 42 mm (3 variants at most). Add a photo for each value: it shows when the shopper selects it.")}</p>
      <ul className="mt-3 grid gap-3">
        {rows.map((r, i) => (
          <li key={i} className="grid gap-2 rounded-xl border border-line p-2">
            <div className="flex items-center gap-2">
              <Input value={r.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder={t("Nom (ex. Taille)", "Name (e.g. Size)")} className="h-9 min-w-0 flex-1 text-sm" aria-label={t(`Nom de la variante ${i + 1}`, `Variant ${i + 1} name`)} />
              <button type="button" onClick={() => (setRows(rows.filter((_, k) => k !== i)), setDirty(true))} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={t(`Supprimer la variante ${r.name || i + 1}`, `Delete variant ${r.name || i + 1}`)}><Trash2 className="size-4 text-muted" /></button>
            </div>
            <Ligne petite value={r.values} onChange={(e) => edit(i, { values: e.target.value })} placeholder={t("Rouge, Bleu, Vert", "Red, Blue, Green")} aria-label={t(`Valeurs de la variante ${i + 1}`, `Variant ${i + 1} values`)} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {rows.length < MAX_PRODUCT_OPTIONS && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => (setRows([...rows, { name: "", values: "" }]), setDirty(true))}>{t("Ajouter une variante", "Add a variant")}</Button>}
        <Button size="sm" onClick={save} loading={busy} disabled={!dirty}>{t("Enregistrer les variantes", "Save variants")}</Button>
      </div>
      {list.map((v, k) => (
        <div key={`${k}-${v.name}`} className="mt-4">
          <p className="text-xs font-medium text-muted">{v.name}</p>
          <ul className="mt-1.5 grid gap-2">
            {v.values.map((val) => {
              const ph = photos?.photos.find((x) => x.variant.toLowerCase() === val.toLowerCase());
              return (
                <li key={val} className="flex items-center gap-3 rounded-xl border border-line p-2">
                  <span className={cx("grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper-2", !ph && "text-[10px] text-muted")}>
                    {ph ? <img src={ph.url} alt={t(`Photo ${val}`, `${val} photo`)} className="size-full object-cover" /> : t("Photo", "Photo")}
                  </span>
                  <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{val}</span>
                  <Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} loading={envoi === val} disabled={!!envoi} onClick={() => (setTarget(val), file.current?.click())}>{ph ? t("Changer", "Change") : t("Photo", "Photo")}</Button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f || !target) return;
          const fd = new FormData();
          fd.append("value", target);
          fd.append("photo", f);
          setEnvoi(target);
          try {
            await api(`/api/projects/${id}/product/variant-photo`, { form: fd });
            toast("ok", t(`Photo « ${target} » ajoutée : elle sera détourée à la prochaine construction de la boutique.`, `“${target}” photo added: its background will be removed the next time the store is built.`));
            reloadPhotos();
          } catch (err) {
            toast("bad", (err as Error).message);
          } finally {
            setEnvoi(null);
          }
        }}
      />
    </Card>
  );
}

/** Photos du produit en situation (vie de tous les jours) : elles ouvrent la boutique et enrichissent la galerie. */
function LifestyleCard() {
  const { id } = useProject();
  const toast = useToast();
  const t = useT();
  const input = useRef<HTMLInputElement>(null), [envoi, setEnvoi] = useState(false);
  const { data, reload } = useApi<{ assets: AssetView[] }>(`/api/projects/${id}/files?role=lifestyle`);
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">{t("Photos en situation", "Photos in use")}</h3>
        <Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} loading={envoi} disabled={envoi} onClick={() => input.current?.click()}>{t("Ajouter", "Add")}</Button>
      </div>
      <p className="mt-1 text-xs text-muted">{t("Votre produit dans la vraie vie. SINA peut s'en servir pour l'ouverture de votre site et vos publications.", "Your product in real life. SINA can use them at the top of your site and in posts.")}</p>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const fd = new FormData();
          Array.from(e.target.files ?? []).forEach((f) => fd.append("files", f));
          e.target.value = "";
          fd.append("role", "lifestyle");
          setEnvoi(true);
          try {
            await api(`/api/projects/${id}/files`, { form: fd });
            toast("ok", t("Photos ajoutées. SINA peut s'en servir.", "Photos added. SINA can use them."));
            reload();
          } catch (err) {
            toast("bad", (err as Error).message);
          } finally {
            setEnvoi(false);
          }
        }}
      />
      {(data?.assets ?? []).length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {data!.assets.map((a, i) => (
            <figure key={a.id} className="overflow-hidden rounded-xl border border-line">
              <AssetThumb a={a} className="aspect-square w-full" />
              <figcaption className="break-words px-1.5 py-1 text-[10px] leading-snug text-muted">{i === 0 ? t("En ouverture", "At the top") : t("Galerie", "Gallery")}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </Card>
  );
}
