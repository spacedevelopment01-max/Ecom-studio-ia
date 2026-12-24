"use client";
/**
 * Onglet « Catalogue » (mission #190, point 5) : les fiches produits du Studio — nom, description, photos, prix,
 * options et variantes (référence, prix, stock), catégories, informations de plateforme, mise en page de la fiche — et
 * les boutiques connectées (Shopify, WooCommerce, PrestaShop) : envoi, mise à jour sans doublon, import des produits
 * existants. Règles et contrôles côté serveur (src/lib/products/).
 */
import Link from "next/link";
import { useAdresse } from "./adresse";
import { useALEcran } from "./a-l-ecran";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Archive, Boxes, Download, FileSpreadsheet, ImagePlus, Plug, Plus, RefreshCw, Tags, Trash2, Upload } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Field, Input, Modal, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { useFicheGardee } from "./saisie";
import { useRelecture } from "./publications-commun";
import { MediaPicker } from "./common";
import { useT } from "../i18n";
import { LigneContenu, lireNombre, nb, Rate, Vignette } from "./contenus-commun";
import { dansLOrdre, deplace, useGestes } from "./gestes";
import { estAlimentaire, lignePrixUnite, manquePourVendre, REMISE_MAX_ALIMENT, UNITES } from "@/lib/products/infos-obligatoires";
import { enHtml, enTexte } from "@/lib/products/texte-description";
import { valeursSaisies } from "@/lib/project-types";
import { contient } from "@/lib/recherche";

type Variant = { id: string; options: string[]; sku: string; price: number | null; compareAt: number | null; stock: number | null; stockPolicy: "deny" | "continue"; image: string | null; barcode: string; weightGrams: number | null };
type Data = { title: string; description_html: string; vendor: string; productType: string; categories: string[]; tags: string[]; images: { assetId: string; file?: string; alt: string }[]; price: number | null; compareAt: number | null; currency: string; options: { name: string; values: string[] }[]; seo: { title: string; description: string }; templateSuffix: string; weightGrams: number | null; barcode: string; alimentaire: boolean | null; contenance: { quantite: number; unite: (typeof UNITES)[number] } | null; securite: { fabricant: string; adresse: string; courriel: string; responsableUE: string; reference: string; avertissements: string } | null };
type Product = { id: string; handle: string; status: "active" | "draft" | "archived"; version: number; data: Data; variants: Variant[]; images: { assetId: string; url: string; alt: string }[]; links: { platform: string; store: string; remoteId: string; syncedAt: number }[]; /** Preuve du prix barré ; `vu` : le plus bas noté par le Studio ce mois-ci. */ barre: { prouve: boolean; plusBas: number | null; vu: number | null }; manque: string[]; aliment: boolean };
type Line = { product: string; title: string; action: string; remoteId?: string; stock: { variant: string; studio: number | null; store: number | null; result: number | null; rule: string }[]; warnings: string[]; error?: string };
type Report = { at: number; platform: string; store: string; lines: Line[]; counts: Record<string, number> };
type Store = { id: string; platform: "shopify" | "woocommerce" | "prestashop"; url: string; store: string; lastSyncAt: number | null; lastReport: Report | null; linked: number; parConnexion?: boolean };
type View = { services: boolean; apercu: boolean; /** Son site, monté par SINA : la page de chaque produit. */ fiches?: Record<string, string>; products: Product[]; stores: Store[]; templates: string[] };

const currencyLabel=(currency:string)=>currency==='EUR'?'€':currency;
const PLATFORM = { shopify: "Shopify", woocommerce: "WooCommerce", prestashop: "PrestaShop" } as const;
const euros = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
/** Un prix montré, dans la langue de l'écran : « 12,50 € », « €12.50 ». Les cases, elles, gardent la virgule. */
const prixDit = (t: (fr: string, en: string) => string, c: number | null, currency = "EUR") => { const s = ((c ?? 0) / 100).toFixed(2), signe = currencyLabel(currency); return t(`${s.replace(".", ",")} ${signe}`, signe === "€" ? `€${s}` : `${s} ${signe}`); };
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

const PAR_PAGE = 30;

export default function TabCatalogue() {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const [archives, setArchives] = useState(false);
  const { data, reload, error, loading, setData } = useApi<View>(`/api/projects/${id}/products${archives ? "?archives=1" : ""}`);
  useRelecture(() => void reload(), /tache-finie/);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [fenetre, setFenetre] = useState<"liste" | "prix" | "boutique" | null>(null);
  const [couper, setCouper] = useState<Store | null>(null);
  const [q, setQ] = useState(""), [limite, setLimite] = useState(PAR_PAGE);
  const { busy, faire } = useGestes(reload);
  // Un échange avec une boutique peut durer : il n'attend pas les autres gestes, et ne les fait pas attendre.
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  // Une étoile-produit du ciel (« …/catalogue?produit=… ») ouvre directement sa fiche, une seule fois.
  useAdresse((u) => {
    const voulu = u.get("produit");
    if (!voulu || !data) return;
    const p = data.products.find((x) => x.id === voulu);
    if (p) setEditing(p);
    return ["produit"];
  }, !!data);
  if (!data) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;
  if (data.services) return <Card className="p-6"><Empty icon={<Boxes className="size-6" />} title={t("Vous vendez des prestations", "You sell services")}>{t("Elles s'écrivent dans « Activité », avec leur prix et leur durée.", "They are written in “Business”, with their price and duration.")}</Empty></Card>;
  const patch = (b: Record<string, unknown>, done?: string) => {
    if (b.version !== undefined && busy === b.id) return; // le même geste appuyé deux fois : le second porterait une fiche déjà dépassée
    faire(b.move ? "ordre" : String(b.id), () => api(`/api/projects/${id}/products`, { method: "PATCH", body: b })).then(() => { if (done) toast("ok", done); }, (e) => toast("bad", (e as Error).message));
  };
  const sync = async (store: Store, action: "push" | "import") => {
    setEnvoi(`${action}:${store.id}`);
    try { const r = await api<{ report: Report }>(`/api/projects/${id}/products/sync`, { method: "POST", body: { store: store.id, action } }); setReport(r.report); reload(); }
    catch (e) { toast("bad", (e as Error).message); }
    setEnvoi(null);
  };
  const stockOf = (p: Product) => (p.variants.every((v) => v.stock === null) ? null : p.variants.reduce((n, v) => n + (v.stock ?? 0), 0));
  const ranger = (p: Product, i: number, dir: -1 | 1) => {
    const ids = deplace(vivants.map((x) => x.id), i, dir);
    if (!ids) return;
    setData((v) => v && { ...v, products: dansLOrdre(v.products, ids) });
    patch({ id: p.id, move: dir < 0 ? "up" : "down" });
  };
  const vivants = data.products.filter((p) => p.status !== "archived"), archived = data.products.filter((p) => p.status === "archived");
  const list = vivants.filter((p) => contient([p.data.title, ...p.data.categories, ...p.variants.map((v) => v.sku)], q));
  const sansFabricant = vivants.filter((p) => p.manque.length).length;
  return (
    <div className="mx-auto grid min-w-0 max-w-6xl grid-cols-1 gap-5" data-tab-catalogue>
      <Card className="grid gap-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64 max-w-2xl">
            <h2 className="font-display text-xl font-semibold">{t("Ce que vous vendez", "What you sell")}</h2>
            <p className="mt-1 text-sm text-muted">{t("Nom, photos, prix, tailles, couleurs et stock : tout s'écrit ici, une seule fois. Votre site reprend ces fiches.", "Name, photos, price, sizes, colours and stock: written here, once. Your site uses these listings.")}</p>
          </div>
          <Button icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>{t("Ajouter un produit", "Add a product")}</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {vivants.length > 1 && <Button size="sm" variant="secondary" icon={<Tags className="size-4" />} onClick={() => setFenetre("prix")}>{t("Changer plusieurs prix", "Change several prices")}</Button>}
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="size-4" />} onClick={() => setFenetre("liste")}>{t("Importer ou exporter une liste", "Import or export a list")}</Button>
          {vivants.length > 6 && <Input className="min-w-44 flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher un produit, un rayon, une référence", "Find a product, category, reference")} aria-label={t("Chercher un produit", "Find a product")} />}
        </div>
        {sansFabricant > 0 && <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm" data-catalogue-fabricant>{t(`${sansFabricant > 1 ? `${sansFabricant} produits n'ont` : "Un produit n'a"} pas de fabricant. La loi demande son nom, son adresse et son courriel sur la fiche. Écrivez-les une fois, vous pourrez les reprendre pour tous.`, `${sansFabricant > 1 ? `${sansFabricant} products have` : "One product has"} no manufacturer. The law requires a name, address and email on the page. Write them once, then reuse them for all.`)}</p>}
        <div className="grid min-w-0 grid-cols-1 gap-2">
          {!vivants.length && <Empty icon={<Boxes className="size-6" />} title={t("Votre catalogue est vide", "Your catalogue is empty")} action={<Button icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>{t("Ajouter un produit", "Add a product")}</Button>}>{t("Ajoutez votre premier produit, ou importez une liste que vous avez déjà.", "Add your first product, or import a list you already have.")}</Empty>}
          {list.slice(0, limite).map((p) => {
            const stock = stockOf(p), i = vivants.indexOf(p), n = p.variants.length;
            return (
              <LigneContenu key={p.id} data-catalogue-product={p.id} image={p.images[0] ? <img src={p.images[0].url} alt={p.images[0].alt} loading="lazy" className="size-20 shrink-0 rounded-xl object-cover" /> : <Vignette id={null} vide={t("Sans photo", "No photo")} />} gestes={<>
                {!q.trim() && vivants.length > 1 && <><Button size="sm" variant="ghost" aria-label={t(`Monter ${p.data.title}`, `Move ${p.data.title} up`)} disabled={i === 0} onClick={() => ranger(p, i, -1)} icon={<ArrowUp className="size-4" />} />
                <Button size="sm" variant="ghost" aria-label={t(`Descendre ${p.data.title}`, `Move ${p.data.title} down`)} disabled={i === vivants.length - 1} onClick={() => ranger(p, i, 1)} icon={<ArrowDown className="size-4" />} /></>}
                {p.status === "active" && data.fiches?.[p.handle] ? <Link className="inline-flex h-8 items-center gap-1 px-2 text-[13px] underline" href={`/studio/${id}/boutique?page=${encodeURIComponent(data.fiches[p.handle])}`} data-catalogue-fiche>{t("Voir sa fiche", "View its page")}</Link> : p.status === "active" && data.apercu && <a className="inline-flex h-8 items-center gap-1 px-2 text-[13px] underline" href={`/preview/${id}/v/current/products/${p.handle}`} target="_blank" rel="noreferrer">{t("Aperçu", "Preview")}</a>}
                <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>{t("Modifier", "Edit")}</Button>
                {p.status === "draft" && <Button size="sm" loading={busy === p.id} onClick={() => patch({ id: p.id, version: p.version, product: { status: "active" } }, t(`« ${p.data.title} » est en vente.`, `“${p.data.title}” is on sale.`))}>{t("Mettre en vente", "Put on sale")}</Button>}
                <Button size="sm" variant="ghost" aria-label={t(`Archiver ${p.data.title}`, `Archive ${p.data.title}`)} onClick={() => patch({ id: p.id, archive: true }, t("Produit archivé. Vous le retrouvez dans les archives.", "Product archived. You'll find it in the archives."))} icon={<Archive className="size-4" />} />
              </>}>
                <div data-catalogue-product-details>
                  <p className="font-medium">{p.data.title}</p>
                  <p className="text-muted">{[p.data.price !== null ? prixDit(t, p.data.price, p.data.currency) : "", n > 1 ? t(nb(n, "version"), nb(n, "version")) : "", stock === null ? "" : stock > 0 ? t(`${stock} en stock`, `${stock} in stock`) : "", p.data.categories.join(", ")].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {p.status === "draft" && <Badge tone="warn">{t("Brouillon", "Draft")}</Badge>}
                    {p.data.price === null && <Badge tone="warn">{t("Prix à indiquer", "Price needed")}</Badge>}
                    {stock !== null && stock <= 0 && <Badge tone="bad">{t("Épuisé", "Sold out")}</Badge>}
                    {(p.data.compareAt != null || p.variants.some((v) => v.compareAt != null)) && <Badge tone={p.barre.prouve ? "ok" : "warn"}>{p.barre.prouve ? t(`Au lieu de ${prixDit(t, p.barre.plusBas)}`, `Was ${prixDit(t, p.barre.plusBas)}`) : t("Prix barré à confirmer", "Crossed-out price to confirm")}</Badge>}
                    {p.links.map((l) => <Badge key={l.platform + l.store} tone="ok">{PLATFORM[l.platform as keyof typeof PLATFORM]}</Badge>)}
                  </p>
                </div>
              </LigneContenu>
            );
          })}
          {!!vivants.length && !list.length && <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{t("Aucun produit ne correspond.", "No product matches.")}</p>}
        </div>
        {list.length > limite && <div className="text-center"><Button variant="secondary" onClick={() => setLimite((n) => n + PAR_PAGE)}>{t(`Voir la suite (${list.length - limite})`, `See more (${list.length - limite})`)}</Button></div>}
        <div><Button size="sm" variant="ghost" icon={<Archive className="size-4" />} aria-pressed={archives} onClick={() => setArchives((v) => !v)}>{archives ? t("Fermer les archives", "Close archives") : t("Voir les produits archivés", "See archived products")}</Button></div>
        {archives && <div className="grid gap-2" data-catalogue-archives>
          {archived.map((p) => <LigneContenu key={p.id} gestes={<Button size="sm" variant="secondary" loading={busy === p.id} onClick={() => patch({ id: p.id, archive: false }, t(`« ${p.data.title} » est revenu, en brouillon.`, `“${p.data.title}” is back as a draft.`))}>{t("Sortir des archives", "Unarchive")}</Button>}><p className="font-medium">{p.data.title}</p></LigneContenu>)}
          {!archived.length && <p className="text-sm text-muted">{loading ? <Spinner /> : t("Aucun produit archivé.", "No archived product.")}</p>}
        </div>}
      </Card>

      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64 max-w-2xl">
            <h2 className="font-display text-xl font-semibold">{t("Votre boutique en ligne", "Your online store")}</h2>
            <p className="mt-1 text-sm text-muted">{t("Vous vendez déjà sur Shopify, WooCommerce ou PrestaShop ? Reliez la boutique : vos fiches y partent d'un geste, et ses ventes mettent votre stock à jour à chaque envoi.", "Already selling on Shopify, WooCommerce or PrestaShop? Link the store: your listings go there in one click, and its sales update your stock on each send.")}</p>
            {/* Garanties réelles de src/lib/products/sync.ts (contre-vérification #195) : ne rien promettre de plus. */}
            <details className="mt-2 text-sm text-muted" data-stock-guarantees>
              <summary className="cursor-pointer font-medium text-ink">{t("Comment le stock est tenu à jour", "How stock is kept up to date")}</summary>
              <ul className="mt-2 grid list-disc gap-1.5 pl-5">
                <li>{t("Shopify : le Studio envoie la différence (+3, −2…) et non une quantité ; une vente faite au même moment reste déduite.", "Shopify: the Studio sends the difference (+3, −2…), not a quantity; a sale made at the same moment stays deducted.")}</li>
                <li>{t("WooCommerce et PrestaShop n'acceptent qu'une quantité totale : le studio la relit juste avant de l'envoyer, mais une vente passée pendant l'envoi lui-même peut ne pas être déduite. Le rapport le signale : vérifiez alors le stock dans la boutique.", "WooCommerce and PrestaShop only accept a total quantity: the studio re-reads it just before sending, but a sale made during the send itself may not be deducted. The report says so: then check the stock in the store.")}</li>
                <li>{t("Envoi resté sans réponse (coupure, délai dépassé) : il n'est jamais refait automatiquement. À l'envoi suivant, le studio reprend le stock affiché par la boutique ; s'il diffère de la quantité attendue, le rapport vous demande de vérifier le réassort.", "Send left without an answer (outage, timeout): it is never repeated automatically. On the next send, the studio takes the stock shown by the store; if it differs from the expected quantity, the report asks you to check the restock.")}</li>
                <li>{t("Premier envoi d'un produit déjà présent dans la boutique (même produit ou même référence) : le stock de la boutique est gardé et repris dans le Studio.", "First sending of a product already in the shop (same product or same reference): the shop's stock is kept and brought into the Studio.")}</li>
                <li>{t("Une seule synchronisation à la fois par boutique : un second envoi attend la fin du premier, ou vous demande de réessayer quelques minutes plus tard. Il ne crée pas de doublon.", "One synchronisation at a time per store: a second send waits for the first to finish, or asks you to try again a few minutes later. It does not create a duplicate.")}</li>
              </ul>
            </details>
          </div>
          <Button variant="secondary" icon={<Plug className="size-4" />} onClick={() => setFenetre("boutique")}>{t("Relier une boutique", "Link a store")}</Button>
        </div>
        <div className="mt-4 grid gap-3">
          {!data.stores.length && <p className="text-sm text-muted">{t("Aucune boutique reliée.", "No store linked.")}</p>}
          {data.stores.map((s) => (
            <LigneContenu key={s.id} data-catalogue-boutique={s.platform} gestes={<>
              <Button size="sm" icon={<RefreshCw className="size-4" />} loading={envoi === `push:${s.id}`} disabled={!!envoi} onClick={() => sync(s, "push")}>{t("Envoyer mes produits", "Send my products")}</Button>
              <Button size="sm" variant="secondary" icon={<Download className="size-4" />} loading={envoi === `import:${s.id}`} disabled={!!envoi} onClick={() => sync(s, "import")}>{t("Reprendre les siens", "Bring its own in")}</Button>
              {s.lastReport && <Button size="sm" variant="ghost" onClick={() => setReport(s.lastReport)}>{t("Dernier envoi", "Last send")}</Button>}
              {s.parConnexion ? <Link href={`/studio/${id}/connexions`} className="inline-flex min-h-8 items-center px-3 text-[13px] font-medium underline-offset-4 hover:underline">{t("Sa liaison", "Its link")}</Link> : <Button size="sm" variant="ghost" onClick={() => setCouper(s)}>{t("Ne plus relier", "Unlink")}</Button>}
            </>}>
              <p className="font-medium">{PLATFORM[s.platform]} · {s.store}</p>
              <p className="text-muted">{s.linked ? t(nb(s.linked, "produit relié", "produits reliés"), nb(s.linked, "linked product", "linked products")) : t("Aucun produit envoyé pour l'instant", "No product sent yet")}{s.lastSyncAt ? ` · ${t("dernier envoi le", "last send on")} ${new Date(s.lastSyncAt).toLocaleDateString(t("fr-FR", "en-GB"))}` : ""}</p>
            </LigneContenu>
          ))}
        </div>
      </Card>

      {editing && <ProductEditor product={editing === "new" ? null : editing} autres={vivants.length} templates={data.templates} onClose={() => setEditing(null)} onPerime={reload} onSaved={async () => { setEditing(null); toast("ok", t("Fiche enregistrée. Votre site s'en sert tout de suite.", "Listing saved. Your site uses it right away.")); await reload(); }} />}
      {fenetre === "boutique" && <ConnectStore onClose={() => setFenetre(null)} onDone={() => { setFenetre(null); reload(); }} />}
      {fenetre === "prix" && <PlusieursPrix produits={vivants} onClose={() => setFenetre(null)} onPerime={reload} onSaved={async (combien) => { setFenetre(null); toast("ok", t(nb(combien, "prix changé", "prix changés"), nb(combien, "price changed", "prices changed"))); await reload(); }} />}
      {fenetre === "liste" && <ListeProduits nombre={vivants.length} onClose={() => setFenetre(null)} onDone={async () => { await reload(); }} />}
      {couper && <Modal open onClose={() => setCouper(null)} title={t(`Ne plus relier ${couper.store} ?`, `Unlink ${couper.store}?`)}>
        <p className="text-sm">{t("Vos produits restent ici et dans la boutique. Vos changements n'y partiront plus, et il faudra redonner l'accès pour la relier.", "Your products stay here and in the store. Changes will no longer be sent, and you'll need to give access again to link it.")}</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setCouper(null)}>{t("Garder", "Keep")}</Button><Button loading={envoi === "couper"} onClick={async () => { setEnvoi("couper"); try { await api(`/api/projects/${id}/products/stores?id=${couper.id}`, { method: "DELETE" }); setCouper(null); await reload(); } catch (e) { toast("bad", (e as Error).message); } finally { setEnvoi(null); } }}>{t("Ne plus relier", "Unlink")}</Button></div>
      </Modal>}
      <Modal open={!!report} onClose={() => setReport(null)} title={t("Ce qui a été échangé", "What was exchanged")} wide>
        {report && <ReportView report={report} />}
      </Modal>
    </div>
  );
}

/** Plusieurs prix d'un coup : on écrit les nouveaux, ou on applique une hausse ou une baisse à ceux qui sont cochés. */
function PlusieursPrix({ produits, onClose, onPerime, onSaved }: { produits: Product[]; onClose: () => void; /** Un produit a changé entre-temps : la liste se relit, ce qu'il a écrit reste. */ onPerime: () => unknown; /** Combien de prix ont changé, ceux des versions compris. */ onSaved: (n: number) => void }) {
  const { id } = useProject();
  const t = useT();
  const lignes = useMemo(() => produits.flatMap((p) => [{ cle: p.id, p, v: null as Variant | null, avant: p.data.price }, ...p.variants.filter((v) => v.price != null && v.price !== p.data.price).map((v) => ({ cle: `${p.id}:${v.id}`, p, v, avant: v.price }))]), [produits]);
  const [ecrits, setEcrits] = useState<Record<string, string>>({}), [coches, setCoches] = useState<Set<string>>(() => new Set(lignes.map((l) => l.cle)));
  const [pct, setPct] = useState(""), [arrondi, setArrondi] = useState<"non" | "90" | "00">("non"), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const valeur = (l: (typeof lignes)[number]) => ecrits[l.cle] ?? euros(l.avant);
  const lu = (l: (typeof lignes)[number]) => { const n = lireNombre(valeur(l)); return n == null ? n : n < 0 ? undefined : Math.round(n * 100); };
  const changes = lignes.filter((l) => { const n = lu(l); return n != null && n !== l.avant; });
  const appliquer = (sens: 1 | -1) => {
    const n = lireNombre(pct);
    if (n == null || n <= 0 || (sens < 0 && n >= 100)) return setError(t("Écrivez un pourcentage, par exemple 5.", "Enter a percentage, e.g. 5."));
    setError(null);
    setEcrits((e) => ({ ...e, ...Object.fromEntries(lignes.filter((l) => coches.has(l.cle) && l.avant != null).map((l) => { const x = l.avant! * (1 + (sens * n) / 100); return [l.cle, euros(arrondi === "non" ? Math.round(x) : arrondi === "00" ? Math.max(100, Math.round(x / 100) * 100) : Math.max(90, Math.round((x - 90) / 100) * 100 + 90))]; })) }));
  };
  const save = async () => {
    if (busy) return;
    const faux = lignes.find((l) => lu(l) === undefined || (lu(l) === null && l.avant != null));
    if (faux) return setError(t(`Le prix de « ${faux.p.data.title} » n'est pas lisible.`, `The price of “${faux.p.data.title}” is unreadable.`));
    setBusy(true); setError(null);
    try {
      const par = new Map<string, { id: string; version: number; prix: number; variantes: { id: string; prix: number }[] }>();
      for (const l of changes) { const x = par.get(l.p.id) ?? { id: l.p.id, version: l.p.version, prix: l.p.data.price ?? lu(l)!, variantes: [] }; if (l.v) x.variantes.push({ id: l.v.id, prix: lu(l)! }); else x.prix = lu(l)!; par.set(l.p.id, x); }
      await api(`/api/projects/${id}/products/liste`, { body: { action: "prix", liste: [...par.values()] } });
      onSaved(changes.length);
    } catch (e) { if ((e as { code?: string }).code === "stale_product") void onPerime(); setError((e as Error).message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={t("Changer plusieurs prix", "Change several prices")} wide>
      <div className="grid gap-4" data-plusieurs-prix>
        <p className="text-sm text-muted">{t("Écrivez les nouveaux prix, ou appliquez une hausse ou une baisse aux produits cochés. Rien ne change avant « Enregistrer ».", "Type the new prices, or apply an increase or decrease to ticked products. Nothing changes until you save.")}</p>
        <div className="flex flex-wrap items-end gap-2 rounded-2xl bg-paper-2 p-3">
          <label className="grid w-24 gap-1 text-sm">{t("Pourcentage", "Percentage")}<Input inputMode="decimal" placeholder="5" value={pct} onChange={(e) => setPct(e.target.value)} /></label>
          <label className="grid gap-1 text-sm">{t("Arrondi", "Rounding")}<Select value={arrondi} onChange={(e) => setArrondi(e.target.value as typeof arrondi)}><option value="non">{t("Au centime", "To the cent")}</option><option value="90">{t("Finir par ,90", "End in .90")}</option><option value="00">{t("Prix rond", "Round price")}</option></Select></label>
          <Button size="sm" variant="secondary" className="h-11" onClick={() => appliquer(1)}>{t("Augmenter", "Increase")}</Button>
          <Button size="sm" variant="secondary" className="h-11" onClick={() => appliquer(-1)}>{t("Baisser", "Decrease")}</Button>
        </div>
        <ul className="grid max-h-[46vh] gap-1 overflow-y-auto">
          {lignes.map((l) => { const n = lu(l), nom = l.v ? `${l.p.data.title}, ${l.v.options.join(" / ")}` : l.p.data.title; return (
            <li key={l.cle} className="flex items-center gap-3 border-t border-line py-2 text-sm first:border-t-0">
              <input type="checkbox" aria-label={t(`Choisir ${nom}`, `Select ${nom}`)} checked={coches.has(l.cle)} onChange={() => setCoches((s) => { const x = new Set(s); if (x.has(l.cle)) x.delete(l.cle); else x.add(l.cle); return x; })} />
              <span className={cx("min-w-0 flex-1 [overflow-wrap:anywhere]", l.v && "text-muted")}>{nom}{n != null && n !== l.avant && l.avant != null && <span className="block text-xs text-muted">{t(`avant : ${prixDit(t, l.avant)}`, `was ${prixDit(t, l.avant)}`)}</span>}</span>
              <div className="w-28 shrink-0"><Input className={cx("text-right", n === undefined && "border-bad")} inputMode="decimal" aria-label={t(`Prix de ${nom}`, `Price of ${nom}`)} value={valeur(l)} onChange={(e) => setEcrits((x) => ({ ...x, [l.cle]: e.target.value }))} /></div><span aria-hidden>€</span>
            </li>); })}
        </ul>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2"><Button variant="ghost" onClick={onClose}>{t("Annuler", "Cancel")}</Button><Button loading={busy} disabled={!changes.length} onClick={save}>{changes.length > 1 ? t(`Enregistrer ${changes.length} prix`, `Save ${changes.length} prices`) : t("Enregistrer", "Save")}</Button></div>
      </div>
    </Modal>
  );
}

type Essai = { changements: { titre: string; genre: "nouveau" | "modifie"; details: string[] }[]; inchanges: number; refus: { ligne: number; raison: string }[] };
/** Sortir la liste, la corriger dans un tableur, la rentrer : ce qui va changer se lit avant d'accepter. */
function ListeProduits({ nombre, onClose, onDone }: { nombre: number; onClose: () => void; onDone: () => Promise<void> }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [texte, setTexte] = useState(""), [essai, setEssai] = useState<Essai | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const lire = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setError(null); setEssai(null);
    try {
      if (/\.(xls|ods|numbers)$/i.test(f.name)) throw new Error(t("Cet ancien format ne se lit pas ici. Dans votre tableur, choisissez « Enregistrer sous », puis Excel (.xlsx) ou CSV.", "This format can't be read here. In your spreadsheet, choose “Save as”, then Excel (.xlsx) or CSV."));
      if (f.size > 1_800_000) throw new Error(t("Ce fichier est trop lourd : coupez la liste en plusieurs.", "This file is too large: split the list."));
      const brut = await f.arrayBuffer();
      // Les tableurs plus anciens n'enregistrent pas les accents de la même façon.
      let lu = new TextDecoder("utf-8").decode(brut); if (lu.includes("\uFFFD")) lu = new TextDecoder("windows-1252").decode(brut);
      if (/\.xlsx$/i.test(f.name)) {
        const { lireXlsx } = await import("@/lib/tableur");
        lu = (() => { try { return lireXlsx(new Uint8Array(brut))[0]?.csv ?? ""; } catch { return ""; } })();
        if (!lu) throw new Error(t("Ce tableur est vide, ou protégé par un mot de passe.", "This spreadsheet is empty, or password-protected."));
      }
      setTexte(lu);
      setEssai(await api<Essai>(`/api/projects/${id}/products/liste`, { body: { action: "essai", texte: lu } }));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const rentrer = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const r = await api<{ crees: number; modifies: number }>(`/api/projects/${id}/products/liste`, { body: { action: "rentrer", texte } });
      toast("ok", [r.crees ? t(nb(r.crees, "produit ajouté", "produits ajoutés"), nb(r.crees, "product added", "products added")) : "", r.modifies ? t(nb(r.modifies, "produit modifié", "produits modifiés"), nb(r.modifies, "product updated", "products updated")) : ""].filter(Boolean).join(", "));
      await onDone(); onClose();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={t("Votre liste de produits", "Your product list")} wide>
      <div className="grid gap-5" data-liste-produits>
        {!essai && <div className="grid items-start gap-3 sm:grid-cols-2">
          <div className="grid content-start gap-2 rounded-2xl border border-line p-4"><p className="font-medium">{t("Exporter", "Export")}</p><p className="text-sm text-muted">{nombre ? t("Un tableau avec tous vos produits, leurs prix et leur stock. Il s'ouvre dans votre tableur.", "A table with all your products, prices and stock. Opens in your spreadsheet.") : t("Un tableau vide avec les bonnes colonnes, à remplir.", "An empty table with the right columns to fill in.")}</p><a className="inline-flex min-h-10 items-center gap-2 text-sm font-medium underline underline-offset-4" href={`/api/projects/${id}/products/liste`} download><Download className="size-4" />{t("Télécharger la liste", "Download the list")}</a></div>
          <div className="grid content-start gap-2 rounded-2xl border border-line p-4"><p className="font-medium">{t("Importer", "Import")}</p><p className="text-sm text-muted">{t("Votre liste corrigée, ou celle de votre boutique Shopify, en Excel (.xlsx) ou en CSV. Vous voyez les changements avant d'accepter.", "Your edited list, or the one from your Shopify store, as CSV. You see the changes before accepting.")}</p><div><Button size="sm" loading={busy} icon={<Upload className="size-4" />} onClick={() => input.current?.click()}>{t("Choisir mon fichier", "Choose my file")}</Button></div></div>
        </div>}
        <input ref={input} type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv" className="hidden" aria-label={t("Votre liste", "Your list")} onChange={(e) => { void lire(e.target.files?.[0]); e.target.value = ""; }} />
        {essai && <div className="grid gap-3" data-liste-essai>
          <p className="font-medium">{essai.changements.length ? t(`${nb(essai.changements.length, "produit va changer", "produits vont changer")}. Rien n'est encore enregistré.`, `${nb(essai.changements.length, "product", "products")} will change. Nothing is saved yet.`) : t("Rien à changer : la liste est identique à votre catalogue.", "Nothing to change: the list matches your catalogue.")}</p>
          <ul className="grid max-h-[40vh] gap-2 overflow-y-auto text-sm">{essai.changements.slice(0, 200).map((c, i) => <li key={i} className="rounded-xl border border-line p-3 [overflow-wrap:anywhere]"><span className="font-medium">{c.titre}</span> <Badge tone={c.genre === "nouveau" ? "ok" : "neutral"}>{c.genre === "nouveau" ? t("Nouveau", "New") : t("Modifié", "Updated")}</Badge><br /><span className="text-muted">{c.details.join(" · ")}</span></li>)}</ul>
          {essai.inchanges > 0 && <p className="text-sm text-muted">{t(`${nb(essai.inchanges, "produit reste identique", "produits restent identiques")}.`, `${nb(essai.inchanges, "product stays", "products stay")} the same.`)}</p>}
          {essai.refus.length > 0 && <div className="rounded-xl bg-warn-soft p-3 text-sm"><p className="font-medium">{t("Ces lignes ne seront pas prises :", "These rows will be skipped:")}</p><ul>{essai.refus.slice(0, 20).map((r, i) => <li key={i}>{t(`Ligne ${r.ligne} : ${r.raison}.`, `Row ${r.ligne}: ${r.raison}.`)}</li>)}</ul></div>}
        </div>}
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <p className="text-xs text-muted">{t("Aucun produit n'est supprimé : ceux qui manquent dans la liste ne bougent pas, et une case vide ne change rien.", "No product is deleted: those missing from the list don't move, and an empty cell changes nothing.")}</p>
        {essai && <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => setEssai(null)}>{t("Choisir un autre fichier", "Choose another file")}</Button><Button loading={busy} disabled={!essai.changements.length} onClick={rentrer}>{t("Enregistrer ces changements", "Save these changes")}</Button></div>}
      </div>
    </Modal>
  );
}

function ReportView({ report }: { report: Report }) {
  const t = useT();
  const action: Record<string, string> = { created: t("créé", "created"), updated: t("mis à jour", "updated"), linked: t("relié à l'existant", "linked to existing"), unchanged: t("inchangé", "unchanged"), imported: t("importé", "imported"), error: t("erreur", "error") };
  const rule: Record<string, string> = { merged: t("vente et réassort additionnés", "sale and restock added"), store: t("stock de la boutique repris", "store stock kept"), "store-existing": t("stock de la boutique repris", "store stock kept"), studio: t("stock du studio envoyé", "studio stock sent"), new: t("stock du studio envoyé", "studio stock sent"), same: t("identique", "same"), untracked: t("non suivi", "not tracked") };
  return (
    <div className="grid gap-3 text-sm">
      <p className="text-muted">{PLATFORM[report.platform as keyof typeof PLATFORM]} · {report.store} — {Object.entries(report.counts).filter(([, n]) => n).map(([k, n]) => `${n} ${action[k]}`).join(", ")}</p>
      {report.lines.map((l, i) => (
        <div key={i} className="rounded-xl border border-line p-3">
          <p className="font-medium">{l.title} — <span className={l.action === "error" ? "text-bad" : ""}>{action[l.action]}</span>{l.remoteId ? ` (n° ${l.remoteId.split("/").pop()})` : ""}</p>
          {l.error && <p className="text-bad">{l.error}</p>}
          {l.stock.filter((s) => s.rule !== "same" && s.rule !== "untracked").map((s, k) => <p key={k} className="text-muted">{s.variant} : {t("studio", "studio")} {s.studio ?? "—"} · {t("boutique", "store")} {s.store ?? "—"} → {s.result ?? "—"} ({rule[s.rule] ?? s.rule})</p>)}
          {l.warnings.map((w, k) => <p key={k} className="text-warn">{w}</p>)}
        </div>
      ))}
    </div>
  );
}

export function ConnectStore({ onClose, onDone, initiale }: { onClose: () => void; onDone: () => void; /** Plateforme déjà choisie (onglet Connexions) : elle ne se redemande pas. */ initiale?: Store["platform"] }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const [f, setF] = useState({ platform: (initiale ?? "woocommerce") as Store["platform"], url: "", key: "", secret: "", token: "" });
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title={initiale ? t(`Relier votre boutique ${PLATFORM[initiale]}`, `Link your ${PLATFORM[initiale]} store`) : t("Relier une boutique", "Link a store")}>
      <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); if (busy) return; setBusy(true); try { await api(`/api/projects/${id}/products/stores`, { method: "POST", body: f }); toast("ok", t("Boutique reliée : l'accès fonctionne.", "Store linked: access works.")); onDone(); } catch (err) { toast("bad", (err as Error).message); } setBusy(false); }}>
        {!initiale && <Field label={t("Votre boutique est sur", "Your store runs on")}><Select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value as Store["platform"] })}>{Object.entries(PLATFORM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>}
        <Field label={f.platform === "shopify" ? t("Adresse Shopify (nom.myshopify.com)", "Shopify address (name.myshopify.com)") : t("Adresse de la boutique (https://…)", "Store address (https://…)")}><Input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} required /></Field>
        {f.platform === "shopify" ? (
          <Field label={t("Clé d'accès de l'application Shopify", "Shopify app access key")} hint={t("Droits à cocher : write_products, write_inventory, read_locations. Une boutique déjà reliée dans « Connexions » n'a pas besoin de cette clé.", "Permissions to tick: write_products, write_inventory, read_locations. A shop already linked in \"Connections\" doesn't need this key.")}><Input type="password" autoComplete="off" value={f.token} onChange={(e) => setF({ ...f, token: e.target.value })} required /></Field>
        ) : (
          <>
            <Field label={f.platform === "woocommerce" ? t("Clé client (consumer key)", "Consumer key") : t("Clé du webservice", "Webservice key")} hint={f.platform === "woocommerce" ? t("WooCommerce › Réglages › Avancé › API REST, droits lecture/écriture.", "WooCommerce › Settings › Advanced › REST API, read/write.") : t("Paramètres avancés › Webservice : products, combinations, stock_availables, categories, images, product_options, product_option_values.", "Advanced parameters › Webservice: products, combinations, stock_availables, categories, images, product_options, product_option_values.")}><Input type="password" autoComplete="off" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} required /></Field>
            {f.platform === "woocommerce" && <Field label={t("Secret client (consumer secret)", "Consumer secret")}><Input type="password" autoComplete="off" value={f.secret} onChange={(e) => setF({ ...f, secret: e.target.value })} required /></Field>}
          </>
        )}
        {f.platform === "woocommerce" && f.url.trim() && <button type="button" className="text-left text-sm underline" onClick={async () => { try { const r = await api<{ url: string }>(`/api/projects/${id}/products/stores/woo-autorisation`, { method: "POST", body: { url: f.url } }); window.open(r.url, "_blank", "noopener"); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Ou relier en un clic : j'approuve sur ma boutique, sans recopier de clé", "Or link in one click: approve on my store, no key to copy")}</button>}
        <p className="text-xs text-muted">{t("Les accès sont essayés, puis enregistrés chiffrés. Ils ne sont plus jamais affichés.", "Access is tested, then stored encrypted. It is never shown again.")}</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>{t("Annuler", "Cancel")}</Button><Button type="submit" loading={busy}>{t("Relier", "Link")}</Button></div>
      </form>
    </Modal>
  );
}

const VIDE: Data = { title: "", description_html: "", vendor: "", productType: "", categories: [], tags: [], images: [], price: null, compareAt: null, currency: "EUR", options: [], seo: { title: "", description: "" }, templateSuffix: "", weightGrams: null, barcode: "", alimentaire: null, contenance: null, securite: null };
const SECURITE = { fabricant: "", adresse: "", courriel: "", responsableUE: "", reference: "", avertissements: "" };
const keyOf = (o: string[]) => o.map((x) => x.toLowerCase()).join("\u0000");

function ProductEditor({ product, autres, templates, onClose, onPerime, onSaved }: { product: Product | null; autres: number; templates: string[]; onClose: () => void; /** La fiche a changé entre-temps : la liste se relit, pour que la rouvrir la montre à jour. */ onPerime: () => unknown; onSaved: (avant: Product | null, apres: Data) => Promise<void> }) {
  useALEcran("produit", product?.id);
  const { id } = useProject();
  const t = useT();
  const [d, setD] = useState<Data>({ ...VIDE, ...product?.data });
  const [variants, setVariants] = useState<Variant[]>(() => (product?.variants ?? []).map((v) => v.price === product!.data.price ? { ...v, price: null } : v));
  const [status, setStatus] = useState(product?.status === "draft" ? "draft" : "active");
  const [description, setDescription] = useState(() => enTexte(product?.data.description_html ?? ""));
  // Les nombres s'écrivent librement ; ils sont relus au moment d'enregistrer, et une faute est dite.
  const [n, setN] = useState<Record<string, string>>({ prix: euros(product?.data.price ?? null), barre: euros(product?.data.compareAt ?? null), plusBas: euros(product?.barre.plusBas ?? null), contenance: product?.data.contenance ? String(product.data.contenance.quantite).replace(".", ",") : "", poids: product?.data.weightGrams == null ? "" : String(product.data.weightGrams) });
  const [unite, setUnite] = useState(product?.data.contenance?.unite ?? "g");
  const [optionsTexte, setOptionsTexte] = useState<string[]>((product?.data.options ?? []).map((o) => o.values.join(", ")));
  const [partout, setPartout] = useState(false);
  const oublier = useFicheGardee(`produit:${id}:${product?.id ?? "nouveau"}`, { d, variants, status, description, n, unite, optionsTexte, partout }, (v) => { setD(v.d); setVariants(v.variants); setStatus(v.status); setDescription(v.description); setN(v.n); setUnite(v.unite); setOptionsTexte(v.optionsTexte); setPartout(v.partout); });
  const fermer = () => { oublier(); onClose(); };
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Data>(k: K, v: Data[K]) => setD((x) => ({ ...x, [k]: v }));
  const sec = d.securite ?? SECURITE, setSec = (k: keyof typeof SECURITE, v: string) => set("securite", { ...sec, [k]: v });
  const aliment = estAlimentaire(d);
  // Versions affichées : combinaisons des options ; une ligne déjà saisie garde ses valeurs.
  const combos = d.options.reduce<string[][]>((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v])), [[]]);
  const rows = combos.map((c) => variants.find((v) => keyOf(v.options) === keyOf(c)) ?? { id: "", options: c, sku: "", price: null, compareAt: null, stock: null, stockPolicy: "deny" as const, image: null, barcode: "", weightGrams: null });
  const setRow = (i: number, patch: Partial<Variant>) => { const r = { ...rows[i], ...patch }; setVariants((vs) => [...vs.filter((v) => keyOf(v.options) !== keyOf(r.options)), r]); };
  /** Avant de renommer des versions, ce qui vient d'être tapé pour elles est rangé avec elles : rien ne se perd. */
  const refaire = (fn: (vs: Variant[]) => Variant[]) => {
    const pose = rows.map((v) => { const k = keyOf(v.options), p = lireNombre(n[`prix:${k}`] ?? ""), s = lireNombre(n[`stock:${k}`] ?? ""); return { ...v, ...(n[`prix:${k}`] !== undefined && p !== undefined ? { price: p == null ? null : Math.round(p * 100) } : {}), ...(n[`stock:${k}`] !== undefined && s !== undefined ? { stock: s } : {}) }; });
    const cles = new Set(pose.map((v) => keyOf(v.options)));
    setVariants((vs) => fn([...vs.filter((v) => !cles.has(keyOf(v.options))), ...pose]));
    setN((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !/^(prix|stock):/.test(k))));
  };
  /** Une valeur renommée (« Sable » devient « Sable doux ») garde son prix, son stock et sa référence. */
  const changerValeurs = (i: number, texte: string) => {
    const avant = d.options[i].values, vus = new Set<string>(), apres = valeursSaisies(texte).filter((x) => { const k = x.toLowerCase(); if (vus.has(k)) return false; vus.add(k); return true; });
    if (JSON.stringify(apres) === JSON.stringify(avant)) return;
    if (!avant.length && apres.length) refaire((vs) => vs.map((v) => (v.options.length <= i ? { ...v, options: [...v.options, apres[0]] } : v)));
    else if (apres.length === avant.length) refaire((vs) => vs.map((v) => { const k = avant.findIndex((x) => x.toLowerCase() === v.options[i]?.toLowerCase()); return k < 0 || apres.some((x) => x.toLowerCase() === avant[k].toLowerCase()) ? v : { ...v, options: v.options.map((o, j) => (j === i ? apres[k] : o)) }; }));
    set("options", d.options.map((x, j) => (j === i ? { ...x, values: apres } : x)));
  };
  /** Une option ajoutée ou retirée : la première version garde ce qui était saisi. */
  const ajouterOption = () => { set("options", [...d.options, { name: "", values: [] }]); setOptionsTexte((x) => [...x, ""]); };
  const retirerOption = (i: number) => {
    const reste = d.options.filter((_, j) => j !== i);
    refaire((vs) => { const vus = new Set<string>(); return vs.map((v) => ({ ...v, options: v.options.filter((_, j) => j !== i) })).filter((v) => { const k = keyOf(v.options); if (vus.has(k)) return false; vus.add(k); return true; }); });
    set("options", reste); setOptionsTexte((x) => x.filter((_, j) => j !== i));
  };
  const centimes = (cle: string): number | null | undefined => { const x = lireNombre(n[cle] ?? ""); return x == null ? x : x < 0 ? undefined : Math.round(x * 100); };
  const barre = centimes("barre");
  const champ = (cle: string, props: Record<string, unknown> = {}) => <Input inputMode="decimal" value={n[cle] ?? ""} onChange={(e) => setN((x) => ({ ...x, [cle]: e.target.value }))} {...props} />;
  const save = async () => {
    if (busy) return; // un double clic ne crée pas deux produits
    const prix = centimes("prix"), plusBas = centimes("plusBas"), quantite = lireNombre(n.contenance ?? ""), poids = lireNombre(n.poids ?? "");
    const dire = (m: string) => setError(m);
    if (!d.title.trim()) return dire(t("Donnez un nom au produit.", "Give the product a name."));
    if (prix === undefined || barre === undefined || plusBas === undefined) return dire(t("Un prix n'est pas lisible : écrivez par exemple 24,90.", "A price is unreadable: write e.g. 24.90."));
    if (quantite === undefined || (quantite != null && quantite <= 0)) return dire(t("La quantité vendue n'est pas lisible : écrivez par exemple 250.", "The quantity is unreadable: write e.g. 250."));
    if (poids === undefined) return dire(t("Le poids du colis n'est pas lisible : écrivez par exemple 250.", "The parcel weight is unreadable: write e.g. 250."));
    if (barre != null && prix != null && barre <= prix) return dire(t("Le prix barré doit être plus haut que le prix de vente.", "The crossed-out price must be higher than the selling price."));
    if (aliment && plusBas != null && prix != null && (1 - prix / plusBas) * 100 > REMISE_MAX_ALIMENT + 0.05) return dire(t(`Pour un produit qui se mange ou se boit, la loi limite la remise à ${REMISE_MAX_ALIMENT} %.`, `For food and drink, the law limits discounts to ${REMISE_MAX_ALIMENT}%.`));
    const incomplete = d.options.find((o) => !o.name.trim() || !o.values.length);
    if (incomplete) return dire(t("Une option n'a pas de nom ou pas de valeurs : complétez-la ou retirez-la.", "An option has no name or no values: complete or remove it."));
    for (const [i, v] of rows.entries()) for (const c of ["prix", "stock"]) { const x = lireNombre(n[`${c}:${keyOf(v.options)}`] ?? ""); if (x === undefined || (c === "stock" && x != null && !Number.isInteger(x))) return dire(t(`« ${v.options.join(" / ") || d.title} » : ${c === "stock" ? "la quantité" : "le prix"} n'est pas lisible.`, `“${v.options.join(" / ") || d.title}”: ${c === "stock" ? "quantity" : "price"} unreadable (row ${i + 1}).`)); }
    setBusy(true); setError(null);
    try {
      const apres: Data = { ...d, title: d.title.trim(), price: prix, compareAt: barre, contenance: quantite ? { quantite, unite } : null, weightGrams: poids == null ? null : Math.round(poids), securite: Object.values(sec).some((x) => x.trim()) ? sec : null, description_html: description === enTexte(product?.data.description_html ?? "") ? d.description_html : enHtml(description) };
      const version = (v: Variant) => { const k = keyOf(v.options), p = n[`prix:${k}`], s = n[`stock:${k}`]; const pv = p === undefined ? v.price : p.trim() ? Math.round(lireNombre(p)! * 100) : null; return { options: v.options, sku: v.sku, price: d.options.length ? pv : null, compareAt: v.compareAt != null ? barre : null, stock: s === undefined ? v.stock : s.trim() ? lireNombre(s)! : null, stockPolicy: v.stockPolicy, image: v.image, barcode: v.barcode, weightGrams: v.weightGrams }; };
      const body = { ...apres, status, variants: rows.map(version) };
      const plusBas30 = barre != null ? plusBas : null;
      if (product) await api(`/api/projects/${id}/products`, { method: "PATCH", body: { id: product.id, version: product.version, product: body, plusBas30, ...(partout ? { securitePartout: true } : {}) } });
      else await api(`/api/projects/${id}/products`, { method: "POST", body: { ...body, plusBas30 } });
      oublier();
      await onSaved(product, apres);
    } catch (e) {
      const perime = (e as { code?: string }).code === "stale_product";
      if (perime) void onPerime();
      setError(perime ? t("Ce produit a changé entre-temps, par SINA, une vente ou un autre écran. Fermez cette fiche et rouvrez-la : elle sera à jour.", "This product changed in the meantime, by SINA, a sale or another screen. Close this listing and open it again: it will be up to date.") : (e as Error).message);
      setBusy(false);
    }
  };
  // Les valeurs d'un choix (« Petite, Grande ») se rangent quand on quitte leur case : la page grandissait alors sous le doigt, et le clic sur
  // « Enregistrer » se perdait. Le bouton ne prend plus la main avant le clic ; il range d'abord ce qui vient d'être écrit, puis enregistre.
  const dernier = useRef(save);
  dernier.current = save;
  const enregistrer = () => { (document.activeElement as HTMLElement | null)?.blur(); setTimeout(() => void dernier.current()); };
  const bloc = "grid gap-3 rounded-2xl border border-line p-4";
  const manque = manquePourVendre(d);
  return (
    <Modal open onClose={fermer} title={product ? t("Modifier le produit", "Edit product") : t("Nouveau produit", "New product")} xl>
      <div className="grid gap-4" data-fiche-produit>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label={t("Nom", "Name")}><Input value={d.title} maxLength={160} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field label={t("Sur votre site", "On your site")}><Select value={status} onChange={(e) => setStatus(e.target.value as "active" | "draft")}><option value="active">{t("En vente", "On sale")}</option><option value="draft">{t("Brouillon, pas visible", "Draft, not visible")}</option></Select></Field>
        </div>
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{t("Photos", "Photos")}<span className="font-normal text-muted">{d.images.length > 1 ? t(" · la première est celle des listes", " · the first one is used in lists") : ""}</span></p><Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} onClick={() => setPicker(true)}>{t("Ajouter des photos", "Add photos")}</Button></div>
          {!d.images.length && <p className="text-sm text-muted">{t("Aucune photo : le site affichera « Ta photo ici » à sa place.", "No photo: the site will show a placeholder.")}</p>}
          <div className="flex flex-wrap gap-2">{d.images.map((img, i) => (
            <span key={img.assetId} className="relative overflow-hidden rounded-xl"><img src={`/api/files/${img.assetId}?thumb=1`} alt={img.alt} className="size-24 object-cover" />
              <span className="absolute inset-x-1 bottom-1 flex justify-between">{i ? <button type="button" className="grid size-7 place-items-center rounded-full bg-card shadow-soft" aria-label={t("Mettre plus tôt", "Move earlier")} onClick={() => { const a = [...d.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set("images", a); }}><ArrowLeft className="size-3.5" /></button> : <span />}<button type="button" className="grid size-7 place-items-center rounded-full bg-card shadow-soft" aria-label={t("Retirer la photo", "Remove photo")} onClick={() => set("images", d.images.filter((_, j) => j !== i))}><Trash2 className="size-3.5" /></button></span>
            </span>))}</div>
        </div>
        <Field label={t("Description", "Description")}><Textarea autoGrow rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className={bloc}>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label={t(`Prix de vente (${currencyLabel(d.currency)})`, `Price (${currencyLabel(d.currency)})`)}>{champ("prix", { placeholder: "24,90" })}</Field>
            <Field label={t(`Prix barré (${currencyLabel(d.currency)})`, `Crossed-out price (${currencyLabel(d.currency)})`)} hint={t("Vide s'il n'y a pas de promotion.", "Leave empty if there is no promotion.")}>{champ("barre")}</Field>
          </div>
          {barre != null && <div className="grid gap-2" data-plus-bas-30>
            <Field label={t("Votre prix le plus bas des 30 jours avant cette promotion (€)", "Your lowest price in the 30 days before this promotion (€)")}>{champ("plusBas")}</Field>
            <p className="text-sm text-muted">{t("C'est ce prix-là que la loi demande de barrer. Sans lui, votre site affiche le prix sans rien barrer.", "The law requires crossing out that price. Without it, your site shows the price with nothing crossed out.")}{product?.barre.vu != null && product.barre.vu < (centimes("plusBas") ?? barre) ? t(` Le Studio a noté ${prixDit(t, product.barre.vu)} ce mois-ci.`, ` The Studio recorded ${prixDit(t, product.barre.vu)} this month.`) : ""}</p>
          </div>}
        </div>
        <div className={bloc}>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{t("Tailles, couleurs, parfums", "Sizes, colours, flavours")}</p><p className="text-sm text-muted">{t("Seulement si ce produit existe en plusieurs versions.", "Only if this product comes in several versions.")}</p></div>{d.options.length < 3 && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={ajouterOption}>{t("Ajouter un choix", "Add a choice")}</Button>}</div>
          {d.options.map((o, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_40px] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_40px]">
              <Input placeholder={t("Couleur", "Colour")} aria-label={t(`Nom du choix ${i + 1}`, `Choice ${i + 1} name`)} maxLength={40} value={o.name} onChange={(e) => set("options", d.options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <Button size="sm" variant="ghost" className="sm:order-last" aria-label={t(`Retirer ${o.name || "ce choix"}`, `Remove ${o.name || "this choice"}`)} icon={<Trash2 className="size-4" />} onClick={() => retirerOption(i)} />
              <Input className="col-span-2 sm:col-span-1" placeholder={t("Sable, Nuit, Terre", "Sand, Night, Earth")} aria-label={t(`Valeurs de ${o.name || "ce choix"}, séparées par des virgules`, `Values of ${o.name || "this choice"}, separated by commas`)} value={optionsTexte[i] ?? ""} onChange={(e) => setOptionsTexte((x) => x.map((v, j) => (j === i ? e.target.value : v)))} onBlur={(e) => changerValeurs(i, e.target.value)} />
            </div>
          ))}
          <ul className="grid gap-2" data-versions>{rows.map((v, i) => { const k = keyOf(v.options), nom = v.options.join(" / "); return (
            <li key={k || "unique"} className="grid gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
              {nom && <p className="text-sm font-medium">{nom}</p>}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {nom && <label className="grid gap-1 text-xs text-muted">{t("Prix, si différent", "Price, if different")}<Input inputMode="decimal" value={n[`prix:${k}`] ?? euros(v.price)} placeholder={n.prix} onChange={(e) => setN((x) => ({ ...x, [`prix:${k}`]: e.target.value }))} /></label>}
                <label className="grid gap-1 text-xs text-muted">{t("Quantité en stock", "Quantity in stock")}<Input inputMode="numeric" value={n[`stock:${k}`] ?? (v.stock == null ? "" : String(v.stock))} placeholder={t("non suivie", "not tracked")} onChange={(e) => setN((x) => ({ ...x, [`stock:${k}`]: e.target.value }))} /></label>
                <label className="grid gap-1 text-xs text-muted">{t("Votre référence", "Your reference")}<Input value={v.sku} maxLength={64} onChange={(e) => setRow(i, { sku: e.target.value })} /></label>
                <label className="grid gap-1 text-xs text-muted">{t("Quand il n'y en a plus", "When out of stock")}<Select value={v.stockPolicy} onChange={(e) => setRow(i, { stockPolicy: e.target.value as Variant["stockPolicy"] })}><option value="deny">{t("Affiché épuisé", "Shown sold out")}</option><option value="continue">{t("Vendu quand même", "Still sold")}</option></Select></label>
                {nom && d.images.length > 1 && <label className="grid gap-1 text-xs text-muted">{t("Sa photo", "Its photo")}<Select value={v.image ?? ""} onChange={(e) => setRow(i, { image: e.target.value || null })}><option value="">{t("La première", "The first one")}</option>{d.images.map((im, k2) => <option key={im.assetId} value={im.assetId}>{t(`Photo ${k2 + 1}`, `Photo ${k2 + 1}`)}</option>)}</Select></label>}
              </div>
            </li>); })}</ul>
        </div>
        <div className={bloc} data-infos-obligatoires>
          <div><p className="text-sm font-medium">{t("Ce que la fiche doit dire", "What the page must say")}</p><p className="text-sm text-muted">{t("La loi demande ces lignes. Le Studio les ajoute sous la description.", "The law requires these lines. The Studio adds them below the description.")}</p></div>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t("Ce produit se mange ou se boit ?", "Is this food or drink?")}><span className="text-sm">{t("Se mange ou se boit ?", "Food or drink?")}</span>{([[true, t("Oui", "Yes")], [false, t("Non", "No")]] as const).map(([v, l]) => <button key={l} type="button" role="radio" aria-checked={aliment === v} onClick={() => set("alimentaire", v)} className={cx("min-h-9 rounded-full border px-4 text-sm", aliment === v ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}>{l}</button>)}</div>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label={t("Vendu au poids ou au volume : quantité", "Sold by weight or volume: quantity")} hint={(() => { const q = lireNombre(n.contenance ?? ""), p = centimes("prix"); return q && p ? t(`Le site écrira : ${lignePrixUnite(p, { quantite: q, unite }, d.currency)}`, `The site will write: ${lignePrixUnite(p, { quantite: q, unite }, d.currency)}`) : t("Vide sinon. Le prix au kilo ou au litre se calcule tout seul.", "Leave empty otherwise. The price per kilo or litre is worked out."); })()}><div className="flex gap-2">{champ("contenance", { placeholder: "250", "aria-label": t("Quantité vendue", "Quantity sold") })}<Select className="w-24" aria-label={t("Unité", "Unit")} value={unite} onChange={(e) => setUnite(e.target.value as typeof unite)}>{UNITES.map((u) => <option key={u} value={u}>{u === "l" ? "L" : u}</option>)}</Select></div></Field>
          </div>
          {!aliment && <>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <Field label={t("Fabricant", "Manufacturer")} hint={t("Vous, si vous le fabriquez.", "You, if you make it.")}><Input value={sec.fabricant} maxLength={160} onChange={(e) => setSec("fabricant", e.target.value)} /></Field>
              <Field label={t("Son courriel", "Its email")}><Input type="email" value={sec.courriel} maxLength={160} onChange={(e) => setSec("courriel", e.target.value)} /></Field>
              <Field label={t("Son adresse postale", "Its postal address")}><Input value={sec.adresse} maxLength={300} onChange={(e) => setSec("adresse", e.target.value)} /></Field>
              <Field label={t("S'il est hors d'Europe : votre contact en Europe", "If outside Europe: your European contact")}><Input value={sec.responsableUE} maxLength={400} onChange={(e) => setSec("responsableUE", e.target.value)} /></Field>
              <Field label={t("Numéro de modèle ou de lot", "Model or batch number")}><Input value={sec.reference} maxLength={80} onChange={(e) => setSec("reference", e.target.value)} /></Field>
              <Field label={t("Précautions à écrire", "Warnings to show")}><Input value={sec.avertissements} maxLength={600} placeholder={t("par exemple : ne convient pas avant 3 ans", "e.g. not suitable under 3 years")} onChange={(e) => setSec("avertissements", e.target.value)} /></Field>
            </div>
            {product && autres > 1 && sec.fabricant.trim() && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={partout} onChange={(e) => setPartout(e.target.checked)} />{t("Reprendre ce fabricant pour mes produits qui n'en ont pas", "Use this manufacturer for my products that have none")}</label>}
            {manque.length > 0 && <p className="text-sm text-warn">{t("Il manque encore : ", "Still missing: ")}{manque.join(", ")}.</p>}
          </>}
        </div>
        <details className="rounded-2xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-medium">{t("Rayons, poids et recherche Google", "Categories, weight and Google search")}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={t("Rayons, séparés par des virgules", "Categories, separated by commas")}><Input defaultValue={d.categories.join(", ")} onBlur={(e) => set("categories", list(e.target.value))} /></Field>
            <Field label={t("Mots pour le retrouver, séparés par des virgules", "Search words, separated by commas")}><Input defaultValue={d.tags.join(", ")} onBlur={(e) => set("tags", list(e.target.value))} /></Field>
            <Field label={t("Marque du produit", "Product brand")}><Input value={d.vendor} maxLength={120} onChange={(e) => set("vendor", e.target.value)} /></Field>
            <Field label={t("Genre de produit", "Product type")}><Input value={d.productType} maxLength={120} onChange={(e) => set("productType", e.target.value)} /></Field>
            <Field label={t("Code-barres", "Barcode")}><Input value={d.barcode} maxLength={40} onChange={(e) => set("barcode", e.target.value)} /></Field>
            <Field label={t("Poids du colis, en grammes", "Parcel weight, in grams")}>{champ("poids")}</Field>
            <Field label={t("Titre dans Google", "Title in Google")}><Input value={d.seo.title} maxLength={70} onChange={(e) => set("seo", { ...d.seo, title: e.target.value })} /></Field>
            <Field label={t("Phrase dans Google", "Sentence in Google")}><Input value={d.seo.description} maxLength={320} onChange={(e) => set("seo", { ...d.seo, description: e.target.value })} /></Field>
            {(templates.length > 1 || d.templateSuffix) && <Field label={t("Présentation de la page", "Page layout")}><Select value={d.templateSuffix} onChange={(e) => set("templateSuffix", e.target.value)}>{templates.map((s) => <option key={s} value={s}>{s || t("La même pour tous mes produits", "The same for all my products")}</option>)}{d.templateSuffix && !templates.includes(d.templateSuffix) && <option value={d.templateSuffix}>{d.templateSuffix}</option>}</Select></Field>}
          </div>
        </details>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={fermer}>{t("Annuler", "Cancel")}</Button><Button loading={busy} onMouseDown={(e) => e.preventDefault()} onClick={enregistrer}>{t("Enregistrer", "Save")}</Button></div>
      </div>
      <MediaPicker open={picker} onClose={() => setPicker(false)} multiple kinds={["image"]} title={t("Les photos du produit", "Product photos")} onPick={(sel) => { set("images", [...d.images, ...sel.filter((a) => !d.images.some((x) => x.assetId === a.id)).map((a) => ({ assetId: a.id, alt: "" }))]); setPicker(false); }} />
    </Modal>
  );
}
