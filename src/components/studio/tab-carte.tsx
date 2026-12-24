"use client";
/**
 * Onglet « Carte » (restaurant, #239 phase 2 ; refait le 22 décembre 2026) : catégories et plats saisis une fois, repris
 * tout seuls par le site. Les 14 allergènes se cochent plat par plat : sans réponse, un plat ne se publie pas. Ce sont
 * ceux que déclare le restaurateur ; le Studio n'en déduit et n'en vérifie aucun.
 */
import { useALEcran } from "./a-l-ecran";
import { useState } from "react";
import { Archive, ArrowDown, ArrowUp, Check, Pencil, Plus, Save, Send, Star } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Input, Modal, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { ALLERGENES, allergenesRemplis, ecrireAllergenes, lireAllergenes, type Allergene } from "@/lib/allergenes";
import { useProject } from "./project-context";
import { useFicheGardee } from "./saisie";
import { SiteAJour } from "./site-a-jour";
import { useT } from "../i18n";
import { MediaPicker } from "./common";
import { dansLOrdre, deplace, useGestes } from "./gestes";
import { LigneContenu, lireNombre, OuCaParait, Rate, Vignette } from "./contenus-commun";

type Status = "draft" | "published" | "withdrawn" | "archived";
type Category = { id: string; title: string; position: number };
type Item = { id: string; categoryId: string; name: string; description: string; price: number | null; priceText: string; vegetarian: boolean; allergens: string; available: boolean; featured: boolean; photo: string | null; status: Status; updatedAt?: number };
type Carte = { categories: Category[]; items: Item[] };
const STATUS: Record<Status, { fr: string; en: string; tone: "neutral" | "ok" | "warn" | "bad" }> = {
  draft: { fr: "Brouillon", en: "Draft", tone: "neutral" }, published: { fr: "En ligne", en: "Live", tone: "ok" },
  withdrawn: { fr: "Retiré du site", en: "Withdrawn", tone: "warn" }, archived: { fr: "Archivé", en: "Archived", tone: "neutral" },
};
const price = (i: Pick<Item, "price" | "priceText">) => i.priceText.trim() || (i.price == null ? "" : `${i.price % 1 ? i.price.toFixed(2).replace(".", ",") : i.price} €`);
const SUGGESTIONS = ["Entrées", "Plats", "Desserts", "Boissons"];

export default function TabCarte() {
  const t = useT();
  const toast = useToast();
  const { id, data: project } = useProject();
  const [archives, setArchives] = useState(false);
  const { data, reload, error, loading, setData } = useApi<Carte>(`/api/projects/${id}/carte${archives ? "?archives=1" : ""}`);
  const [editing, setEditing] = useState<Partial<Item> & { categoryId: string } | null>(null);
  const [newCat, setNewCat] = useState(""), [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const { busy, faire } = useGestes(reload);
  const versionId = project?.theme?.versionId ?? null;
  /** `aLEcran` : ce que le geste change se voit tout de suite, et le geste suivant repart de là. Un geste refusé se dit, et la carte se relit. */
  const post = async (payload: Record<string, unknown>, done?: string, aLEcran?: (c: Carte) => Carte) => {
    const cle = String(payload.id ?? payload.title ?? payload.action);
    if (payload.action === "category-add" && busy === cle) return false; // un double clic n'ajoute qu'une rubrique
    if (aLEcran) setData((c) => c && aLEcran(c));
    try { await faire(cle, () => api(`/api/projects/${id}/carte`, { body: payload })); if (done) toast("ok", done); return true; }
    catch (e) { toast("bad", (e as Error).message); return false; }
  };
  if (!data) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;
  const items = (c: string) => data.items.filter((i) => i.categoryId === c && i.status !== "archived");
  const archived = data.items.filter((i) => i.status === "archived");
  const vivants = data.items.filter((i) => i.status !== "archived"), aCocher = vivants.filter((i) => !allergenesRemplis(i.allergens));
  const ranger = (quoi: "categories" | "items", list: { id: string }[], i: number, dir: -1 | 1) => {
    const ids = deplace(list.map((x) => x.id), i, dir);
    if (ids) void post({ action: quoi === "items" ? "item-order" : "category-order", ids }, undefined, (c) => (quoi === "items" ? { ...c, items: dansLOrdre(c.items, ids) } : { ...c, categories: dansLOrdre(c.categories, ids) }));
  };
  const nouveau = (categoryId: string) => setEditing({ categoryId, name: "", description: "", price: null, priceText: "", vegetarian: false, allergens: "", available: true, featured: false, photo: null });
  // Publier sans la réponse sur les allergènes : la fiche s'ouvre au bon endroit, avec la raison.
  const publier = (i: Item) => { if (!allergenesRemplis(i.allergens) || !price(i)) setEditing(i); else void post({ action: "item-status", id: i.id, status: "published" }, t(`« ${i.name} » est en ligne.`, `“${i.name}” is live.`)); };

  return (
    <div className="mx-auto max-w-5xl" data-tab-carte>
      <SiteAJour suit={data} />
      <Card className="mb-5 grid gap-3 p-5">
        <div>
          <p className="font-semibold">{t("Votre carte", "Your menu")}</p>
          <p className="mt-1 text-sm text-muted">{t("Écrivez chaque plat une seule fois : votre site reprend la carte, et la commande à emporter ne propose que les plats disponibles.", "Write each dish once: your site picks up the menu, and takeaway only offers available dishes.")}</p>
        </div>
        <OuCaParait genre="carte" theme={project?.theme?.direction === "table-saison"} apercu={versionId ? `/preview/${id}/v/${versionId}/pages/la-carte` : null} demande={t("Ajoute une page avec ma carte sur mon site, avec mes plats publiés.", "Add a menu page to my site, with my published dishes.")} />
        {!!aCocher.length && <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm" data-carte-a-cocher>{aCocher.length > 1 ? t(`${aCocher.length} plats n'ont pas leurs allergènes. La loi demande de les annoncer : en attendant, le site invite vos clients à vous les demander.`, `${aCocher.length} dishes have no allergens. The law requires them: until then, the site invites customers to ask you.`) : t(`« ${aCocher[0].name} » n'a pas ses allergènes. La loi demande de les annoncer : en attendant, le site invite vos clients à vous les demander.`, `“${aCocher[0].name}” has no allergens. The law requires them: until then, the site invites customers to ask you.`)}</p>}
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (newCat.trim() && await post({ action: "category-add", title: newCat }, t("Rubrique ajoutée.", "Category added."))) setNewCat((v) => (v === newCat ? "" : v)); }}>
          <Input className="min-w-40 flex-1" maxLength={60} placeholder={t("Nouvelle rubrique, par exemple « Entrées »", "New category, e.g. “Starters”")} value={newCat} onChange={(e) => setNewCat(e.target.value)} aria-label={t("Nouvelle rubrique", "New category")} />
          <Button type="submit" variant="secondary" icon={<Plus className="size-4" />} disabled={!newCat.trim()} loading={!!newCat.trim() && busy === newCat}>{t("Ajouter la rubrique", "Add category")}</Button>
        </form>
      </Card>

      {!data.categories.length ? <Empty title={t("Par quoi commence votre carte ?", "What does your menu start with?")} action={<div className="flex flex-wrap justify-center gap-2">{SUGGESTIONS.map((s) => <Button key={s} size="sm" variant="secondary" onClick={() => post({ action: "category-add", title: s })}>{s}</Button>)}</div>}>{t("Créez vos rubriques, puis ajoutez vos plats. Rien n'est en ligne tant que vous ne publiez pas.", "Create your categories, then add your dishes. Nothing is live until you publish.")}</Empty> : data.categories.map((c, ci) => (
        <section key={c.id} className="mb-6" data-carte-category={c.title}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            {renaming?.id === c.id ? (
              <form className="flex min-w-0 flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); const title = renaming.title.trim(); if (title && await post({ action: "category-rename", id: c.id, title }, undefined, (x) => ({ ...x, categories: x.categories.map((y) => (y.id === c.id ? { ...y, title } : y)) }))) setRenaming((r) => (r?.id === c.id ? null : r)); }}>
                <Input autoFocus maxLength={60} value={renaming.title} onChange={(e) => setRenaming({ id: c.id, title: e.target.value })} aria-label={t("Nom de la rubrique", "Category name")} />
                <Button size="sm" type="submit" icon={<Check className="size-4" />}>{t("Garder", "Keep")}</Button>
                <Button size="sm" type="button" variant="ghost" onClick={() => setRenaming(null)}>{t("Annuler", "Cancel")}</Button>
              </form>
            ) : <h2 className="font-display text-xl [overflow-wrap:anywhere]">{c.title}</h2>}
            <div className="flex flex-wrap items-center gap-1">
              <Button size="sm" variant="ghost" aria-label={t(`Monter ${c.title}`, `Move ${c.title} up`)} disabled={ci === 0} icon={<ArrowUp className="size-4" />} onClick={() => ranger("categories", data.categories, ci, -1)} />
              <Button size="sm" variant="ghost" aria-label={t(`Descendre ${c.title}`, `Move ${c.title} down`)} disabled={ci === data.categories.length - 1} icon={<ArrowDown className="size-4" />} onClick={() => ranger("categories", data.categories, ci, 1)} />
              <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} onClick={() => setRenaming({ id: c.id, title: c.title })}>{t("Renommer", "Rename")}</Button>
              {!items(c.id).length && <Button size="sm" variant="ghost" onClick={() => post({ action: "category-delete", id: c.id }, t("Rubrique supprimée.", "Category deleted."))}>{t("Supprimer", "Delete")}</Button>}
              <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => nouveau(c.id)}>{t("Ajouter un plat", "Add a dish")}</Button>
            </div>
          </div>
          <ul className="grid gap-2">
            {items(c.id).map((i, ii) => (
              <li key={i.id}>
                <LigneContenu data-carte-item={i.name} image={<Vignette id={i.photo} vide={t("Sans photo", "No photo")} />} gestes={<>
                  <Button size="sm" variant="ghost" aria-label={t(`Monter ${i.name}`, `Move ${i.name} up`)} disabled={ii === 0} icon={<ArrowUp className="size-4" />} onClick={() => ranger("items", items(c.id), ii, -1)} />
                  <Button size="sm" variant="ghost" aria-label={t(`Descendre ${i.name}`, `Move ${i.name} down`)} disabled={ii === items(c.id).length - 1} icon={<ArrowDown className="size-4" />} onClick={() => ranger("items", items(c.id), ii, 1)} />
                  <Button size="sm" variant="secondary" onClick={() => setEditing(i)}>{t("Modifier", "Edit")}</Button>
                  {i.status !== "published" && <Button size="sm" loading={busy === i.id} onClick={() => publier(i)}>{t("Publier", "Publish")}</Button>}
                  {i.status === "published" && <Button size="sm" variant="ghost" loading={busy === i.id} onClick={() => post({ action: "item-update", id: i.id, item: { available: !i.available } })}>{i.available ? t("C'est épuisé", "Sold out") : t("De nouveau disponible", "Available again")}</Button>}
                  {i.status === "published" && <Button size="sm" variant="ghost" onClick={() => post({ action: "item-status", id: i.id, status: "withdrawn" }, t("Plat retiré du site. Il reste ici.", "Dish withdrawn from the site. It stays here."))}>{t("Retirer", "Withdraw")}</Button>}
                  {i.status !== "published" && <Button size="sm" variant="ghost" aria-label={t(`Archiver ${i.name}`, `Archive ${i.name}`)} icon={<Archive className="size-4" />} onClick={() => post({ action: "item-status", id: i.id, status: "archived" }, t("Plat archivé. Vous le retrouvez dans les archives.", "Dish archived. You'll find it in the archives."))} />}
                </>}>
                  <p className="font-medium">{i.name}{price(i) && <span className="ml-2 font-normal text-muted">{price(i)}</span>}</p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    <Badge tone={STATUS[i.status].tone} dot>{t(STATUS[i.status].fr, STATUS[i.status].en)}</Badge>
                    {!i.available && <Badge tone="warn">{t("Pas disponible", "Sold out")}</Badge>}
                    {i.featured && <Badge tone="signal">{t("Mis en avant", "Featured")}</Badge>}
                    {i.vegetarian && <Badge>{t("Végétarien", "Vegetarian")}</Badge>}
                    {!allergenesRemplis(i.allergens) && <Badge tone="warn">{t("Allergènes à cocher", "Allergens to tick")}</Badge>}
                  </p>
                  {allergenesRemplis(i.allergens) && <p className="mt-1 text-xs text-muted">{t("Allergènes : ", "Allergens: ")}{i.allergens}</p>}
                </LigneContenu>
              </li>
            ))}
            {!items(c.id).length && <li className="rounded-2xl border border-dashed border-line px-4 py-5 text-sm text-muted">{t("Aucun plat dans cette rubrique.", "No dish in this category.")}</li>}
          </ul>
        </section>
      ))}

      <Button size="sm" variant="ghost" icon={<Archive className="size-4" />} aria-pressed={archives} onClick={() => setArchives((v) => !v)}>{archives ? t("Fermer les archives", "Close archives") : t("Voir les plats archivés", "See archived dishes")}</Button>
      {archives && <ul className="mt-2 grid gap-2" data-carte-archives>
        {archived.map((i) => <li key={i.id}><LigneContenu gestes={<Button size="sm" variant="secondary" loading={busy === i.id} onClick={() => post({ action: "item-status", id: i.id, status: "draft" }, t(`« ${i.name} » est revenu, en brouillon.`, `“${i.name}” is back as a draft.`))}>{t("Remettre dans la carte", "Put back on the menu")}</Button>}><p className="font-medium">{i.name} <span className="font-normal text-muted">{price(i)}</span></p></LigneContenu></li>)}
        {!archived.length && <li className="text-sm text-muted">{loading ? <Spinner /> : t("Aucun plat archivé.", "No archived dish.")}</li>}
      </ul>}

      {/* Sans clé : la même fenêtre reste ouverte quand un plat créé n'a pas pu être publié, et la raison s'y lit. */}
      {editing && <ItemModal item={editing} categories={data.categories} onClose={() => setEditing(null)} onSave={async (item, publish) => {
        let itemId = editing.id;
        try {
          if (itemId) await api(`/api/projects/${id}/carte`, { body: { action: "item-update", id: itemId, item } });
          else { itemId = (await api<{ item: Item }>(`/api/projects/${id}/carte`, { body: { action: "item-create", item } })).item.id; }
          if (publish) await api(`/api/projects/${id}/carte`, { body: { action: "item-status", id: itemId, status: "published" } });
          toast("ok", publish ? t("Le plat est en ligne.", "The dish is live.") : t("Plat enregistré.", "Dish saved."));
          setEditing(null); await reload(); return null;
        } catch (e) {
          // Le plat déjà créé n'est jamais créé une seconde fois : la suite le modifie.
          if (!editing.id && itemId) setEditing({ ...(item as Partial<Item>), id: itemId, status: "draft", categoryId: String(item.categoryId) });
          await reload(); return (e as Error).message;
        }
      }} />}
    </div>
  );
}

function ItemModal({ item, categories, onClose, onSave }: { item: Partial<Item> & { categoryId: string }; categories: Category[]; onClose: () => void; onSave: (i: Record<string, unknown>, publish: boolean) => Promise<string | null> }) {
  const t = useT();
  const [f, setF] = useState({ ...item, priceStr: item.price == null ? "" : String(item.price).replace(".", ",") });
  const [al, setAl] = useState(() => lireAllergenes(item.allergens ?? ""));
  const { id } = useProject(), oublier = useFicheGardee(`plat:${id}:${item.id ?? "nouveau"}`, { f, al }, (v) => { setF(v.f); setAl(v.al); }), fermer = () => { oublier(); onClose(); };
  const [picker, setPicker] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const live = item.status === "published";
  useALEcran("plat", item.id, item.name);
  const texte = ecrireAllergenes(al), repondu = allergenesRemplis(texte);
  const cocher = (cle: Allergene) => setAl((a) => ({ ...a, aucun: false, coches: a.coches.includes(cle) ? a.coches.filter((x) => x !== cle) : [...a.coches, cle] }));
  const save = async (publish: boolean) => {
    if (busy) return; // un double clic ne crée pas deux plats
    const prix = lireNombre(f.priceStr);
    if (!(f.name ?? "").trim()) return setError(t("Donnez un nom au plat.", "Give the dish a name."));
    if (prix === undefined) return setError(t(`« ${f.priceStr} » n'est pas un prix : écrivez par exemple 14,50.`, `“${f.priceStr}” is not a price: write e.g. 14.50.`));
    if (publish && prix == null && !(f.priceText ?? "").trim()) return setError(t("Pour publier ce plat, indiquez son prix, ou une mention comme « selon arrivage ».", "To publish this dish, enter its price, or a note such as “market price”."));
    if (publish && !repondu) return setError(t("Pour publier ce plat, cochez ses allergènes, ou « Aucun des 14 ».", "To publish this dish, tick its allergens, or “None of the 14”."));
    setBusy(true); setError(null);
    const echec = await onSave({ categoryId: f.categoryId, name: f.name ?? "", description: f.description ?? "", price: prix, priceText: f.priceText ?? "", vegetarian: !!f.vegetarian, allergens: texte, available: f.available !== false, featured: !!f.featured, photo: f.photo ?? null }, publish);
    if (echec) { setError(echec); setBusy(false); } else oublier();
  };
  const pastille = (on: boolean) => cx("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm", on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink");
  return (
    <Modal open onClose={fermer} title={item.id ? t("Modifier le plat", "Edit dish") : t("Nouveau plat", "New dish")}>
      <div className="grid gap-4" data-carte-form>
        <label className="grid gap-1 text-sm">{t("Nom du plat", "Dish name")}<Input value={f.name ?? ""} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="grid gap-1 text-sm">{t("Ce qu'il y a dedans", "What's in it")}<Textarea rows={2} maxLength={400} value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">{t("Prix en euros", "Price in euros")}<Input inputMode="decimal" placeholder="14,50" value={f.priceStr} onChange={(e) => setF({ ...f, priceStr: e.target.value })} /></label>
          <label className="grid gap-1 text-sm">{t("Ou une mention à la place", "Or a note instead")}<Input maxLength={40} placeholder={t("selon arrivage", "market price")} value={f.priceText ?? ""} onChange={(e) => setF({ ...f, priceText: e.target.value })} /></label>
        </div>
        <label className="grid gap-1 text-sm">{t("Rubrique", "Category")}<Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></label>
        <fieldset className="grid gap-2 rounded-2xl border border-line p-4" data-carte-allergenes>
          <legend className="px-1 text-sm font-medium">{t("Allergènes présents dans ce plat", "Allergens in this dish")}</legend>
          <p className="text-sm text-muted">{t("La loi vous demande de les annoncer. Cochez ceux que contient la recette, sauces et fonds compris : vous seul les connaissez.", "The law requires you to declare them. Tick those in the recipe, sauces and stocks included: only you know them.")}</p>
          <div className="flex flex-wrap gap-2">
            {ALLERGENES.map((a) => { const on = al.coches.includes(a.cle); return <button key={a.cle} type="button" role="checkbox" aria-checked={on} onClick={() => cocher(a.cle)} className={pastille(on)}>{on && <Check className="size-3.5" />}{t(a.fr, a.en)}</button>; })}
            <button type="button" role="checkbox" aria-checked={al.aucun} onClick={() => setAl((a) => ({ ...a, coches: [], aucun: !a.aucun }))} className={cx(pastille(al.aucun), "font-medium")}>{al.aucun && <Check className="size-3.5" />}{t("Aucun des 14", "None of the 14")}</button>
          </div>
          <label className="grid gap-1 text-sm">{t("Une précision, si besoin", "A note, if needed")}<Input maxLength={100} placeholder={t("par exemple : traces possibles de noisette", "e.g. may contain traces of hazelnut")} value={al.precision} onChange={(e) => setAl({ ...al, precision: e.target.value })} /></label>
        </fieldset>
        <div className="flex flex-wrap gap-2 text-sm">
          {([["vegetarian", t("Végétarien", "Vegetarian"), !!f.vegetarian], ["available", t("Disponible aujourd'hui", "Available today"), f.available !== false], ["featured", t("Mettre en avant sur le site", "Feature on the site"), !!f.featured]] as const).map(([k, label, on]) => <button key={k} type="button" role="checkbox" aria-checked={on} onClick={() => setF({ ...f, [k]: !on })} className={pastille(on)}>{k === "featured" ? <Star className="size-3.5" /> : on ? <Check className="size-3.5" /> : null}{label}</button>)}
        </div>
        {!!f.featured && !f.photo && <p className="text-sm text-muted">{t("Un plat mis en avant se montre avec sa photo : ajoutez-la ci-dessous.", "A featured dish is shown with its photo: add it below.")}</p>}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Vignette id={f.photo} vide={t("Sans photo", "No photo")} />
          <Button size="sm" variant="secondary" onClick={() => setPicker(true)}>{f.photo ? t("Changer la photo", "Change photo") : t("Ajouter une photo", "Add a photo")}</Button>
          {f.photo && <Button size="sm" variant="ghost" onClick={() => setF({ ...f, photo: null })}>{t("Enlever", "Remove")}</Button>}
        </div>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant={live ? "primary" : "secondary"} icon={<Save className="size-4" />} loading={busy} onClick={() => save(false)}>{t("Enregistrer", "Save")}</Button>
          {!live && <Button icon={<Send className="size-4" />} disabled={busy} onClick={() => save(true)}>{t("Enregistrer et publier", "Save and publish")}</Button>}
        </div>
      </div>
      <MediaPicker open={picker} onClose={() => setPicker(false)} kinds={["image"]} title={t("La photo du plat", "The dish photo")} onPick={(list) => { if (list[0]) setF({ ...f, photo: list[0].id }); setPicker(false); }} />
    </Modal>
  );
}
