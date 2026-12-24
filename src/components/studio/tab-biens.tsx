"use client";
/**
 * Onglet « Biens » (thème Maison & Horizon, issue #172) : les maisons et appartements à vendre ou à louer du projet.
 * Biens → Ajouter → saisir → photos → prévisualiser → enregistrer / publier → exporter.
 * Une fiche par bien, saisie une fois : l'accueil, les listes Acheter / Louer, la carte, la fiche, les favoris et les
 * biens similaires du site la lisent toute seule. Les contrôles (photos du projet, champs requis pour publier, états
 * vendu / loué) sont faits par le serveur (src/lib/biens.ts) ; ici, on affiche ses messages tels quels.
 */
import { useALEcran } from "./a-l-ecran";
import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Archive, ArrowDown, ArrowUp, Eye, ImagePlus, KeyRound, Map as MapIcon, Plus, Save, Send, Trash2 } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Field, Input, Ligne, Modal, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { SiteAJour } from "./site-a-jour";
import { useProject } from "./project-context";
import { useFicheGardee } from "./saisie";
import { MediaPicker, type AssetView } from "./common";
import { lignesMentions, ligneHonoraires, mentionsManquantes, type MentionsBien } from "@/lib/biens-mentions";
import { LigneContenu, lireNombre, OuCaParait, Rate, Vignette } from "./contenus-commun";
import { dansLOrdre, deplace, useGestes } from "./gestes";
import { contient } from "@/lib/recherche";

type Photo = { assetId: string; alt: string };
type Data = {
  title: string; headline: string; type: string; summary: string; description: string; city: string; postalCode: string; sector: string; address: string; addressVisibility: "secteur" | "exacte" | "masquee";
  price: number | null; rent: number | null; charges: number | null; deposit: number | null; fees: string; surface: number | null; land: number | null; rooms: number | null; bedrooms: number | null; floor: string;
  furnished: boolean | null; exteriors: string[]; pool: boolean; features: string[]; availability: string; dpe: string | null; ges: string | null; propertyTax: string; photos: Photo[]; plan: Photo | null;
  neighborhood: { text: string; photos: Photo[]; places: { label: string; detail: string }[] }; map: { x: number; y: number } | null; featured: boolean; exceptional: boolean; demo: boolean; mentions: MentionsBien;
};
type Bien = { id: string; ref: string; handle: string; transaction: "vente" | "location"; status: Status; position: number; data: Data; missing: string[]; updatedAt: number };
type Status = "draft" | "published" | "withdrawn" | "sold" | "rented" | "archived";

const STATUS: Record<Status, { fr: string; en: string; tone: "neutral" | "ok" | "warn" | "info" | "bad" }> = {
  draft: { fr: "Brouillon", en: "Draft", tone: "neutral" },
  published: { fr: "En ligne", en: "Live", tone: "ok" },
  withdrawn: { fr: "Retiré de l'affichage", en: "Hidden", tone: "warn" },
  sold: { fr: "Vendu (affiché)", en: "Sold (shown)", tone: "info" },
  rented: { fr: "Loué (affiché)", en: "Let (shown)", tone: "info" },
  archived: { fr: "Archivé", en: "Archived", tone: "neutral" },
};
const TYPES: [string, string, string][] = [["maison", "Maison", "House"], ["appartement", "Appartement", "Apartment"], ["villa", "Villa", "Villa"], ["loft", "Loft", "Loft"], ["propriete", "Propriété", "Estate"], ["mas", "Mas", "Farmhouse"], ["terrain", "Terrain", "Land"], ["autre", "Autre", "Other"]];
const EXTERIORS: [string, string, string][] = [["jardin", "Jardin", "Garden"], ["terrasse", "Terrasse", "Terrace"], ["balcon", "Balcon", "Balcony"], ["cour", "Cour", "Courtyard"]];
const CLASSES = ["A", "B", "C", "D", "E", "F", "G"];
/** Champ du formulaire : libellé relié à sa saisie (lecteurs d'écran, clic sur le libellé). */
function Fld({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <Field label={label} hint={hint} htmlFor={id}>{cloneElement(children, { id })}</Field>;
}
const thumb = (assetId: string) => `/api/files/${assetId}?thumb=1`;
/** « Équipements » : une ligne chacun. Le texte reste tel qu'il est écrit pendant la saisie (espaces, retours à la ligne) et ne se découpe qu'à l'enregistrement. */
export const lesLignes = (texte: string) => texte.split("\n").map((x) => x.trim()).filter(Boolean);
/** « Lieux proches » : une ligne par lieu, « lieu | précision ». */
export const lesLieux = (texte: string) => texte.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((x) => x[0]).map(([label, ...detail]) => ({ label, detail: detail.join(" | ") }));
const LIEUX_AU_PLUS = 6, EQUIPEMENTS_AU_PLUS = 40, PHOTOS_DU_QUARTIER = 4;
/** Sans les centimes (un prix, un nombre de pièces) : undefined quand ce n'est pas un nombre qu'on peut garder tel quel. */
export const lireEntier = (v: string) => { const n = lireNombre(v); return typeof n === "number" && !Number.isInteger(n) ? undefined : n; };
const euros = (n: number | null) => (n == null ? "" : `${n.toLocaleString("fr-FR")} €`);

/** Longues listes : une vingtaine de biens à la fois. */
const PAR_PAGE = 20;

export default function TabBiens() {
  const t = useT();
  const toast = useToast();
  const { id, data: project } = useProject();
  const [archives, setArchives] = useState(false);
  const { data, error, loading, reload, setData } = useApi<{ biens: Bien[] }>(`/api/projects/${id}/biens${archives ? "?archives=1" : ""}`);
  const [editing, setEditing] = useState<Bien | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(""), [vue, setVue] = useState("tous"), [limite, setLimite] = useState(PAR_PAGE);
  const { busy, faire } = useGestes(reload);
  const biens = data?.biens ?? [];
  const versionId = project?.theme?.versionId ?? null;
  const preview = (b: Bien) => (versionId ? `/preview/${id}/v/${versionId}/pages/bien/${b.handle}${["published", "sold", "rented"].includes(b.status) ? "" : `?es_bien=${b.id}`}` : null);

  // La fiche change de place tout de suite : un second appui repart de l'ordre qu'il voit, pas de celui d'avant.
  const move = (b: Bien, dir: -1 | 1) => {
    const ids = biens.filter((x) => x.status !== "archived").map((x) => x.id), ordre = deplace(ids, ids.indexOf(b.id), dir);
    if (!ordre) return;
    setData((v) => v && { ...v, biens: dansLOrdre(v.biens, ordre) });
    faire("ordre", () => api(`/api/projects/${id}/biens/ordre`, { body: { ids: ordre } })).catch((e) => toast("bad", (e as Error).message));
  };
  const setStatus = (b: Bien, status: Status) => {
    faire(b.id, () => api(`/api/projects/${id}/biens/${b.id}`, { method: "PATCH", body: { status } })).then(() => toast("ok", t(`« ${b.data.title || b.ref} » : ${STATUS[status].fr.toLowerCase()}.`, `“${b.data.title || b.ref}”: ${STATUS[status].en.toLowerCase()}.`)), (e) => toast("bad", (e as Error).message));
  };

  /** Les biens d'exemple partent aux archives d'un geste ; rien n'est supprimé. */
  const rangerLesExemples = (l: Bien[]) => {
    faire("exemples", async () => { for (const b of l) await api(`/api/projects/${id}/biens/${b.id}`, { method: "PATCH", body: { status: "archived" } }); })
      .then(() => toast("ok", l.length > 1 ? t(`${l.length} exemples archivés : il ne reste que vos biens.`, `${l.length} examples archived: only your own properties remain.`) : t("Exemple archivé : il ne reste que vos biens.", "Example archived: only your own properties remain.")), (e) => toast("bad", (e as Error).message));
  };

  if (!data) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-20"><Spinner /></div>;
  const vivants = biens.filter((b) => b.status !== "archived");
  const VUES: [string, string, (b: Bien) => boolean][] = [
    ["tous", t("Tous", "All"), (b) => b.status !== "archived"],
    ["ligne", t("En ligne", "Live"), (b) => ["published", "sold", "rented"].includes(b.status)],
    ["finir", t("À finir", "To finish"), (b) => b.status !== "archived" && !b.data.demo && !!b.missing.length],
    ["brouillons", t("Pas en ligne", "Not live"), (b) => b.status === "draft" || b.status === "withdrawn"],
    ...(archives ? [["archives", t("Archives", "Archives"), (b: Bien) => b.status === "archived"] as [string, string, (b: Bien) => boolean]] : []),
  ];
  const filtre = VUES.find((x) => x[0] === vue)?.[2] ?? VUES[0][2];
  const list = biens.filter((b) => filtre(b) && contient([b.ref, b.data.title, b.data.headline, b.data.city, b.data.sector], q));
  const lesExemples = vivants.filter((b) => b.data.demo), exemples = lesExemples.length;
  const publier = (b: Bien) => (b.missing.length ? setEditing(b) : setStatus(b, "published"));

  return (
    <div className="mx-auto max-w-6xl" data-tab-biens>
      <SiteAJour suit={data} />
      <Card className="mb-5 grid gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-xl flex-1 basis-64">
            <p className="font-semibold">{t("Vos biens à vendre et à louer", "Your properties for sale and rent")}</p>
            <p className="mt-1 text-sm text-muted">{t("Une fiche par bien, écrite une seule fois : le site s'en sert pour l'accueil, les recherches et la page du bien.", "One listing per property, written once: the site uses it for the home page, searches and the property page.")}</p>
          </div>
          {!!vivants.length && <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("Ajouter un bien", "Add a property")}</Button>}
        </div>
        <OuCaParait genre="biens" theme={project?.theme?.direction === "maison-horizon"} apercu={versionId ? `/preview/${id}/v/${versionId}` : null} demande={t("Ajoute une page avec mes biens sur mon site.", "Add a page with my properties to my site.")} />
        {exemples > 0 && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-warn-soft px-3 py-2 text-sm" data-biens-exemples>
          <p className="min-w-0 flex-1 basis-64">{exemples > 1 ? t(`${exemples} biens sont des exemples, pour vous montrer le résultat. À retirer avant de mettre votre site en ligne.`, `${exemples} properties are examples, to show you the result. Remove them before your site goes live.`) : t("Un bien est un exemple, pour vous montrer le résultat. À retirer avant de mettre votre site en ligne.", "One property is an example, to show you the result. Remove it before your site goes live.")}</p>
          <Button size="sm" variant="secondary" loading={busy === "exemples"} disabled={busy === "exemples"} onClick={() => rangerLesExemples(lesExemples)}>{exemples > 1 ? t("Archiver les exemples", "Archive the examples") : t("Archiver l'exemple", "Archive the example")}</Button>
        </div>}
      </Card>

      {!vivants.length && !archives ? (
        <Empty icon={<KeyRound className="size-6" />} title={t("Aucun bien pour l'instant", "No property yet")} action={<Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("Ajouter un bien", "Add a property")}</Button>}>{t("Ajoutez votre premier bien : il n'est visible que de vous tant que vous ne le publiez pas.", "Add your first property: only you can see it until you publish.")}</Empty>
      ) : (<>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {VUES.map(([k, label, f]) => <button key={k} type="button" aria-pressed={vue === k} onClick={() => { setVue(k); setLimite(PAR_PAGE); }} className={cx("min-h-9 rounded-full border px-3 text-sm", vue === k ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}>{label} <span className="opacity-60">{biens.filter(f).length}</span></button>)}
          {biens.length > 6 && <Input className="min-w-0 flex-1 basis-64" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher un bien, une ville…", "Find a property or a city…")} aria-label={t("Chercher un bien", "Find a property")} />}
        </div>
        <ul className="grid gap-2">
          {list.slice(0, limite).map((b) => {
            const st = STATUS[b.status], cover = b.data.photos[0], i = vivants.indexOf(b), nom = b.data.headline || b.data.title || b.ref;
            const amount = b.transaction === "vente" ? euros(b.data.price) : b.data.rent != null ? `${euros(b.data.rent)} ${t("par mois, hors charges", "per month, excl. charges")}` : "";
            const href = preview(b);
            return (
              <li key={b.id}>
                <LigneContenu data-bien={b.ref} image={<Vignette id={cover?.assetId} alt={cover?.alt} vide={t("Sans photo", "No photo")} />} gestes={<>
                  {vue === "tous" && !q.trim() && <><Button size="sm" variant="ghost" aria-label={t(`Monter ${nom}`, `Move ${nom} up`)} disabled={i <= 0} onClick={() => move(b, -1)} icon={<ArrowUp className="size-4" />} />
                  <Button size="sm" variant="ghost" aria-label={t(`Descendre ${nom}`, `Move ${nom} down`)} disabled={i === vivants.length - 1} onClick={() => move(b, 1)} icon={<ArrowDown className="size-4" />} /></>}
                  {href && b.status !== "archived" && <a href={href} target="_blank" rel="noopener" className="inline-flex h-8 items-center gap-1 px-2 text-[13px] underline">{t("Aperçu", "Preview")}</a>}
                  {b.status !== "archived" && <Button size="sm" variant="secondary" onClick={() => setEditing(b)}>{t("Modifier", "Edit")}</Button>}
                  {(b.status === "draft" || b.status === "withdrawn") && <Button size="sm" loading={busy === b.id} onClick={() => publier(b)}>{t("Publier", "Publish")}</Button>}
                  {b.status === "published" && <Button size="sm" variant="ghost" loading={busy === b.id} onClick={() => setStatus(b, b.transaction === "vente" ? "sold" : "rented")}>{b.transaction === "vente" ? t("C'est vendu", "It's sold") : t("C'est loué", "It's let")}</Button>}
                  {b.status === "published" && <Button size="sm" variant="ghost" onClick={() => setStatus(b, "withdrawn")}>{t("Retirer", "Hide")}</Button>}
                  {(b.status === "sold" || b.status === "rented") && <Button size="sm" variant="ghost" loading={busy === b.id} onClick={() => setStatus(b, "published")}>{b.transaction === "vente" ? t("Remettre en vente", "Back on market") : t("Remettre en location", "Back on market")}</Button>}
                  {b.status !== "archived" ? <Button size="sm" variant="ghost" aria-label={t(`Archiver ${nom}`, `Archive ${nom}`)} icon={<Archive className="size-4" />} onClick={() => setStatus(b, "archived")} /> : <Button size="sm" variant="secondary" loading={busy === b.id} onClick={() => setStatus(b, "draft")}>{t("Sortir des archives", "Unarchive")}</Button>}
                </>}>
                  <p className="font-medium">{nom}</p>
                  <p className="text-muted">{[amount, b.data.surface ? `${b.data.surface.toLocaleString("fr-FR")} m²` : "", b.data.city].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1">
                    <Badge tone={st.tone} dot>{t(st.fr, st.en)}</Badge>
                    <Badge>{b.transaction === "vente" ? t("À vendre", "For sale") : t("À louer", "For rent")}</Badge>
                    {b.data.demo && <Badge tone="warn">{t("Exemple", "Example")}</Badge>}
                    <span className="text-xs text-muted">{b.ref}</span>
                  </p>
                  {!!b.missing.length && b.status !== "archived" && <p className="mt-1 text-xs text-warn">{["published", "sold", "rented"].includes(b.status) ? t("À compléter : ", "To complete: ") : t("Pour publier, il manque : ", "To publish, add: ")}{b.missing.slice(0, 3).join(", ")}{b.missing.length > 3 ? t(` et ${b.missing.length - 3} de plus`, ` and ${b.missing.length - 3} more`) : ""}.</p>}
                </LigneContenu>
              </li>
            );
          })}
        </ul>
        {!list.length && loading ? <div className="grid place-items-center py-8"><Spinner /></div> : !list.length && <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{q.trim() ? t("Aucun bien ne correspond.", "No property matches.") : t("Rien ici.", "Nothing here.")}</p>}
        {list.length > limite && <div className="mt-3 text-center"><Button variant="secondary" onClick={() => setLimite((n) => n + PAR_PAGE)}>{t(`Voir la suite (${list.length - limite})`, `See more (${list.length - limite})`)}</Button></div>}
      </>)}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" variant="ghost" icon={<Archive className="size-4" />} aria-pressed={archives} onClick={() => { setArchives(!archives); setVue(archives ? "tous" : "archives"); }}>{archives ? t("Fermer les archives", "Close archives") : t("Voir les archives", "Show archives")}</Button>
        <span className="text-xs text-muted">{t("Un bien archivé n'est plus montré nulle part et reste gardé ici.", "An archived property is shown nowhere and stays here.")}</span>
      </div>

      <AddBien open={adding} onClose={() => setAdding(false)} onCreated={(b) => { setAdding(false); reload(); setEditing(b); }} />
      {editing && <EditBien key={editing.id} bien={editing} onClose={() => setEditing(null)} onSaved={(b) => { setData((v) => v && { ...v, biens: v.biens.map((x) => (x.id === b.id ? b : x)) }); reload(); setEditing(b); }} preview={preview(editing)} />}
    </div>
  );
}

function AddBien({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (b: Bien) => void }) {
  const t = useT(); const toast = useToast(); const { id } = useProject();
  const [transaction, setTransaction] = useState<"vente" | "location">("vente");
  const [title, setTitle] = useState(""); const [busy, setBusy] = useState(false);
  const create = async () => {
    if (busy) return;
    setBusy(true);
    try { const r = await api<{ bien: Bien }>(`/api/projects/${id}/biens`, { body: { transaction, data: { title } } }); setTitle(""); onCreated(r.bien); }
    catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t("Ajouter un bien", "Add a property")}>
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("Transaction", "Transaction")}>
          {(["vente", "location"] as const).map((x) => <button key={x} type="button" role="radio" aria-checked={transaction === x} onClick={() => setTransaction(x)} className={cx("rounded-2xl border-2 p-4 text-left text-sm", transaction === x ? "border-signal" : "border-line")}>{x === "vente" ? t("À vendre", "For sale") : t("À louer", "For rent")}</button>)}
        </div>
        <Fld label={t("Titre du bien (facultatif)", "Property title (optional)")} hint={t("Ex. « Maison avec jardin ». Une référence (V-0001, L-0001…) est attribuée d'office.", "E.g. “House with garden”. A reference (V-0001, L-0001…) is assigned automatically.")}><Ligne value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></Fld>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>{t("Annuler", "Cancel")}</Button><Button variant="signal" loading={busy} onClick={create}>{t("Créer le brouillon", "Create draft")}</Button></div>
      </div>
    </Modal>
  );
}

function EditBien({ bien, onClose, onSaved, preview }: { bien: Bien; onClose: () => void; onSaved: (b: Bien) => void; preview: string | null }) {
  const t = useT(); const toast = useToast(); const { id } = useProject();
  const [d, setD] = useState<Data>(bien.data);
  const [transaction, setTransaction] = useState(bien.transaction);
  const [picker, setPicker] = useState<null | "photos" | "plan" | "hood">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ce qui s'écrit librement (une liste, un nombre) reste tel qu'il l'écrit : redessiné à chaque touche, « 85,5 » devenait 855 et la touche Entrée ne faisait rien.
  const [equipements, setEquipements] = useState(() => bien.data.features.join("\n"));
  const [lieux, setLieux] = useState(() => bien.data.neighborhood.places.map((x) => (x.detail ? `${x.label} | ${x.detail}` : x.label)).join("\n"));
  const [carte, setCarte] = useState<{ x: number | null; y: number | null }>(() => bien.data.map ?? { x: null, y: null });
  const oublier = useFicheGardee(`bien:${id}:${bien.id}`, { d, transaction, equipements, lieux, carte }, (v) => { setD(v.d); setTransaction(v.transaction); setEquipements(v.equipements); setLieux(v.lieux); setCarte(v.carte); });
  const fermer = () => { oublier(); onClose(); };
  const fautes = useRef<Fautes>(new Map());
  const set = <K extends keyof Data>(k: K, v: Data[K]) => setD((x) => ({ ...x, [k]: v }));
  const setM: SetM = (k, v) => setD((x) => ({ ...x, mentions: { ...x.mentions, [k]: { ...x.mentions[k], ...v } } }));
  const live = ["published", "sold", "rented"].includes(bien.status);
  useALEcran("bien", bien.ref, d.headline || d.title);
  const save = async (publish?: boolean) => {
    if (busy) return;
    const features = lesLignes(equipements), places = lesLieux(lieux);
    const refus = [...fautes.current.values()][0]
      ?? (features.length > EQUIPEMENTS_AU_PLUS ? t(`Équipements : ${EQUIPEMENTS_AU_PLUS} lignes au plus, il y en a ${features.length}.`, `Features: ${EQUIPEMENTS_AU_PLUS} lines at most, there are ${features.length}.`) : null)
      ?? (places.length > LIEUX_AU_PLUS ? t(`Lieux proches : ${LIEUX_AU_PLUS} lignes au plus, il y en a ${places.length}.`, `Nearby places: ${LIEUX_AU_PLUS} lines at most, there are ${places.length}.`) : null)
      ?? ((carte.x === null) !== (carte.y === null) ? t("Position sur la carte : donnez les deux nombres, ou aucun.", "Map position: give both numbers, or neither.") : null);
    if (refus) { setError(refus); return; }
    const data: Data = { ...d, features, neighborhood: { ...d.neighborhood, places }, map: carte.x === null || carte.y === null ? null : { x: carte.x, y: carte.y } };
    setBusy(true); setError(null);
    try {
      const r = await api<{ bien: Bien }>(`/api/projects/${id}/biens/${bien.id}`, { method: "PATCH", body: { transaction, data, ...(publish ? { status: "published" } : {}) } });
      toast("ok", publish ? t("Bien publié : le site l'affiche.", "Property published: the site shows it.") : t("Fiche enregistrée.", "Listing saved."));
      oublier();
      onSaved(r.bien);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const movePhoto = (i: number, dir: -1 | 1) => { const p = [...d.photos]; const j = i + dir; if (j < 0 || j >= p.length) return; [p[i], p[j]] = [p[j], p[i]]; set("photos", p); };
  const addPhotos = (list: AssetView[]) => {
    const have = new Set(d.photos.map((p) => p.assetId));
    const fresh = list.filter((a) => !have.has(a.id)).map((a) => ({ assetId: a.id, alt: "" }));
    if (fresh.length < list.length) toast("info", t("Une photo déjà présente n'a pas été ajoutée une seconde fois.", "A photo already in the listing wasn't added twice."));
    set("photos", [...d.photos, ...fresh]);
  };
  const numField = (k: "price" | "rent" | "charges" | "deposit" | "surface" | "land" | "rooms" | "bedrooms", label: string) => (
    <ChampNombre key={k} label={label} value={d[k]} onValue={(n) => set(k, n)} fautes={fautes.current} virgule={k === "surface" || k === "land"} />
  );
  return (
    <Modal open onClose={fermer} title={`${bien.ref} — ${d.headline || d.title || t("Nouveau bien", "New property")}`} xl>
      <div className="grid gap-6">
        {live && <p className="rounded-xl bg-info-soft px-3 py-2 text-sm text-info">{t("Ce bien est en ligne : ses champs essentiels doivent rester remplis pour enregistrer. Son adresse sur le site ne change pas.", "This property is live: its essential fields must stay filled to save. Its address on the site doesn't change.")}</p>}
        <section className="grid gap-4 sm:grid-cols-2">
          <Fld label={t("Transaction", "Transaction")} hint={live ? t("Pour en changer, retirez d'abord ce bien de l'affichage.", "To change it, hide this property first.") : undefined}><Select value={transaction} onChange={(e) => setTransaction(e.target.value as never)} disabled={live}><option value="vente">{t("À vendre", "For sale")}</option><option value="location">{t("À louer", "For rent")}</option></Select></Fld>
          <Fld label={t("Type de bien", "Property type")}><Select value={d.type} onChange={(e) => set("type", e.target.value)}>{TYPES.map(([v, fr, en]) => <option key={v} value={v}>{t(fr, en)}</option>)}</Select></Fld>
          <Fld label={t("Titre (cartes et listes) *", "Title (cards and lists) *")}><Ligne value={d.title} maxLength={120} onChange={(e) => set("title", e.target.value)} /></Fld>
          <Fld label={t("Titre de la fiche (facultatif)", "Listing headline (optional)")} hint={t("Ex. « Une maison ouverte sur le jardin ».", "E.g. “A house open onto the garden”.")}><Ligne value={d.headline} maxLength={140} onChange={(e) => set("headline", e.target.value)} /></Fld>
          <Fld label={t("Accroche (une phrase)", "Summary (one sentence)")}><Ligne value={d.summary} maxLength={180} onChange={(e) => set("summary", e.target.value)} /></Fld>
          <Fld label={t("Ville *", "City *")} hint={t("Ex. « Lyon 6e » : les arrondissements comptent comme la même ville pour les biens similaires.", "E.g. “Lyon 6e”: districts count as the same city for similar listings.")}><Input value={d.city} maxLength={80} onChange={(e) => set("city", e.target.value)} /></Fld>
          <Fld label={t("Code postal", "Postcode")}><Input value={d.postalCode} maxLength={12} onChange={(e) => set("postalCode", e.target.value)} /></Fld>
          <Fld label={t("Secteur ou quartier", "Area")}><Input value={d.sector} maxLength={80} onChange={(e) => set("sector", e.target.value)} /></Fld>
          <Fld label={t("Adresse", "Address")}><Ligne value={d.address} maxLength={160} onChange={(e) => set("address", e.target.value)} /></Fld>
          <Fld label={t("Adresse affichée sur le site", "Address shown on the site")}><Select value={d.addressVisibility} onChange={(e) => set("addressVisibility", e.target.value as never)}><option value="secteur">{t("Ville et secteur seulement", "City and area only")}</option><option value="exacte">{t("Adresse exacte", "Exact address")}</option><option value="masquee">{t("Rien", "Nothing")}</option></Select></Fld>
        </section>
        <section className="grid gap-4 sm:grid-cols-3">
          {transaction === "vente" ? numField("price", t("Prix (€) *", "Price (€) *")) : <>{numField("rent", t("Loyer hors charges (€ / mois) *", "Rent excl. charges (€ / month) *"))}{numField("charges", t("Charges (€ / mois)", "Charges (€ / month)"))}{numField("deposit", t("Dépôt de garantie (€)", "Deposit (€)"))}</>}
          {transaction === "location" && <Fld label={t("Honoraires à la charge du locataire", "Fees paid by the tenant")} hint={t("Par exemple : « 540 € TTC, dont 150 € pour l'état des lieux ».", "E.g. “€540 incl. VAT, of which €150 for the inventory”.")}><Ligne value={d.fees} maxLength={200} onChange={(e) => set("fees", e.target.value)} /></Fld>}
          {numField("surface", t("Surface habitable (m²) *", "Living area (m²) *"))}
          {numField("land", t("Terrain (m²)", "Land (m²)"))}
          {numField("rooms", t("Pièces", "Rooms"))}
          {numField("bedrooms", t("Chambres", "Bedrooms"))}
          <Fld label={t("Étage", "Floor")}><Input value={d.floor} maxLength={40} onChange={(e) => set("floor", e.target.value)} /></Fld>
          <Fld label={t("Meublé", "Furnished")}><Select value={d.furnished == null ? "" : d.furnished ? "1" : "0"} onChange={(e) => set("furnished", e.target.value === "" ? null : e.target.value === "1")}><option value="">{t("Non précisé", "Not specified")}</option><option value="1">{t("Oui", "Yes")}</option><option value="0">{t("Non", "No")}</option></Select></Fld>
          <Fld label={t("Disponibilité", "Availability")}><Input value={d.availability} maxLength={60} onChange={(e) => set("availability", e.target.value)} /></Fld>
          <Fld label={t("Taxe foncière", "Property tax")}><Input value={d.propertyTax} maxLength={60} onChange={(e) => set("propertyTax", e.target.value)} /></Fld>
        </section>
        <MentionsForm d={d} transaction={transaction} set={set} setM={setM} fautes={fautes.current} />
        <section className="grid gap-3">
          <p className="text-sm font-medium">{t("Extérieurs et piscine (filtres du site)", "Outdoor space and pool (site filters)")}</p>
          <div className="flex flex-wrap gap-2">
            {EXTERIORS.map(([v, fr, en]) => { const on = d.exteriors.includes(v); return <button key={v} type="button" aria-pressed={on} onClick={() => set("exteriors", on ? d.exteriors.filter((x) => x !== v) : [...d.exteriors, v])} className={cx("rounded-full border px-3 py-1 text-sm", on ? "border-signal bg-signal-soft" : "border-line")}>{t(fr, en)}</button>; })}
            <button type="button" aria-pressed={d.pool} onClick={() => set("pool", !d.pool)} className={cx("rounded-full border px-3 py-1 text-sm", d.pool ? "border-signal bg-signal-soft" : "border-line")}>{t("Piscine", "Pool")}</button>
          </div>
          <Fld label={t("Équipements (un par ligne)", "Features (one per line)")}><Textarea autoGrow value={equipements} onChange={(e) => setEquipements(e.target.value)} /></Fld>
          <Fld label={t("Description (paragraphes séparés par une ligne vide)", "Description (paragraphs separated by a blank line)")}><Textarea autoGrow value={d.description} maxLength={6000} onChange={(e) => set("description", e.target.value)} /></Fld>
        </section>
        <section className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{t(`Photos (${d.photos.length}) * — la première est la photo de couverture`, `Photos (${d.photos.length}) * — the first one is the cover`)}</p><Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} onClick={() => setPicker("photos")}>{t("Ajouter des photos du projet", "Add project photos")}</Button></div>
          {!d.photos.length && <p className="text-sm text-muted">{t("Les photos viennent des médias de ce projet (onglet Images ou Fichiers). Une même photo ne peut pas servir deux fois.", "Photos come from this project's media (Images or Files tab). The same photo can't be used twice.")}</p>}
          <ul className="grid gap-2">
            {d.photos.map((p, i) => (
              <li key={p.assetId} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2 sm:flex-nowrap sm:gap-3">
                <img src={thumb(p.assetId)} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
                {i === 0 && <Badge tone="signal">{t("Couverture", "Cover")}</Badge>}
                <Ligne className="order-last basis-full sm:order-none sm:flex-1 sm:basis-0" value={p.alt} maxLength={200} placeholder={t("Ce qu'on voit sur la photo", "What the photo shows")} onChange={(e) => set("photos", d.photos.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} aria-label={t(`Description de la photo ${i + 1}`, `Description of photo ${i + 1}`)} />
                <span className="ml-auto flex shrink-0">
                  <Button size="sm" variant="ghost" className="!px-2.5" aria-label={t("Monter", "Move up")} disabled={i === 0} onClick={() => movePhoto(i, -1)} icon={<ArrowUp className="size-4" />} />
                  <Button size="sm" variant="ghost" className="!px-2.5" aria-label={t("Descendre", "Move down")} disabled={i === d.photos.length - 1} onClick={() => movePhoto(i, 1)} icon={<ArrowDown className="size-4" />} />
                  <Button size="sm" variant="ghost" className="!px-2.5" aria-label={t("Retirer la photo de la fiche", "Remove photo from listing")} onClick={() => set("photos", d.photos.filter((_, j) => j !== i))} icon={<Trash2 className="size-4" />} />
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-medium">{t("Plan (facultatif)", "Floor plan (optional)")}</p>
            {d.plan ? <><img src={thumb(d.plan.assetId)} alt="" className="h-14 w-24 rounded-lg bg-white object-contain" /><Button size="sm" variant="ghost" onClick={() => set("plan", null)}>{t("Retirer", "Remove")}</Button></> : <Button size="sm" variant="secondary" onClick={() => setPicker("plan")}>{t("Choisir un plan", "Choose a plan")}</Button>}
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-2">
          <Fld label={t("Le quartier (texte)", "The neighbourhood (text)")}><Textarea autoGrow value={d.neighborhood.text} maxLength={1200} onChange={(e) => set("neighborhood", { ...d.neighborhood, text: e.target.value })} /></Fld>
          <div className="grid gap-2">
            <p className="text-sm font-medium">{t("Lieux proches (un par ligne : lieu | précision)", "Nearby places (one per line: place | detail)")}</p>
            <Textarea autoGrow value={lieux} onChange={(e) => setLieux(e.target.value)} />
            <div className="flex flex-wrap items-center gap-2">
              {d.neighborhood.photos.map((p, i) => <span key={p.assetId} className="relative"><img src={thumb(p.assetId)} alt="" className="h-12 w-16 rounded-lg object-cover" /><button type="button" className="absolute -right-1 -top-1 rounded-full bg-card px-1 text-xs" aria-label={t("Retirer", "Remove")} onClick={() => set("neighborhood", { ...d.neighborhood, photos: d.neighborhood.photos.filter((_, j) => j !== i) })}>×</button></span>)}
              {d.neighborhood.photos.length < 4 && <Button size="sm" variant="secondary" onClick={() => setPicker("hood")}>{t("Photos du quartier", "Neighbourhood photos")}</Button>}
            </div>
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3 flex items-center gap-2 text-sm font-medium"><MapIcon className="size-4" />{t("Position sur la carte illustrative (0 à 100) — ce n'est pas une géolocalisation", "Position on the illustrative map (0 to 100) — not a geolocation")}</div>
          <ChampNombre label={t("Horizontal (%)", "Horizontal (%)")} value={carte.x} onValue={(x) => setCarte((c) => ({ ...c, x }))} fautes={fautes.current} virgule max={100} />
          <ChampNombre label={t("Vertical (%)", "Vertical (%)")} value={carte.y} onValue={(y) => setCarte((c) => ({ ...c, y }))} fautes={fautes.current} virgule max={100} />
          <div className="flex flex-wrap items-end gap-2">
            {([["featured", t("À la une (accueil)", "Featured (home)")], ["exceptional", t("Bien d'exception", "Exceptional property")], ["demo", t("Exemple de démonstration", "Demo example")]] as const).map(([k, label]) => <button key={k} type="button" aria-pressed={d[k]} onClick={() => set(k, !d[k])} className={cx("rounded-full border px-3 py-1 text-sm", d[k] ? "border-signal bg-signal-soft" : "border-line")}>{label}</button>)}
          </div>
        </section>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {preview && <a href={preview} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm hover:border-ink"><Eye className="size-4" />{t("Prévisualiser (version enregistrée)", "Preview (saved version)")}</a>}
          <Button variant="secondary" icon={<Save className="size-4" />} loading={busy} onClick={() => save()}>{t("Enregistrer", "Save")}</Button>
          {!live && <Button variant="signal" icon={<Send className="size-4" />} loading={busy} onClick={() => save(true)}>{t("Enregistrer et publier", "Save and publish")}</Button>}
        </div>
      </div>
      <MediaPicker open={picker !== null} onClose={() => setPicker(null)} multiple={picker !== "plan"} kinds={["image"]} title={picker === "plan" ? t("Choisir le plan", "Choose the plan") : t("Choisir des photos du projet", "Choose project photos")} onPick={(list) => {
        if (picker === "photos") addPhotos(list);
        else if (picker === "plan" && list[0]) set("plan", { assetId: list[0].id, alt: "" });
        else if (picker === "hood") {
          const toutes = [...d.neighborhood.photos, ...list.filter((a) => !d.neighborhood.photos.some((p) => p.assetId === a.id)).map((a) => ({ assetId: a.id, alt: "" }))];
          if (toutes.length > PHOTOS_DU_QUARTIER) toast("info", t(`${PHOTOS_DU_QUARTIER} photos du quartier au plus : les dernières choisies n'ont pas été ajoutées.`, `${PHOTOS_DU_QUARTIER} neighbourhood photos at most: the last ones chosen were not added.`));
          set("neighborhood", { ...d.neighborhood, photos: toutes.slice(0, PHOTOS_DU_QUARTIER) });
        }
        setPicker(null);
      }} />
    </Modal>
  );
}

/** Les nombres mal écrits de la fiche, par champ : l'enregistrement les dit au lieu d'envoyer autre chose. */
type Fautes = Map<string, string>;
/** Un nombre écrit à la main (« 85,5 », « 485 000 ») : il reste tel qu'il est écrit, et une faute se dit sous le champ. */
function ChampNombre({ label, hint, value, onValue, fautes, virgule, max }: { label: string; hint?: string; value: number | null; onValue: (n: number | null) => void; fautes: Fautes; virgule?: boolean; max?: number }) {
  const t = useT(), id = useId(), [ecrit, setEcrit] = useState<string | null>(null), nom = label.replace(/\s*\*$/, "");
  const lu = ecrit === null ? value : virgule ? lireNombre(ecrit) : lireEntier(ecrit);
  const faute = lu === undefined ? (virgule ? t(`${nom} : écrivez un nombre, par exemple 85,5.`, `${nom}: write a number, e.g. 85.5.`) : t(`${nom} : écrivez un nombre entier, sans virgule.`, `${nom}: write a whole number.`)) : max !== undefined && lu !== null && lu > max ? t(`${nom} : ${max} au plus.`, `${nom}: ${max} at most.`) : null;
  useEffect(() => { if (faute) fautes.set(id, faute); else fautes.delete(id); return () => void fautes.delete(id); }, [faute, fautes, id]);
  return (
    <Field label={label} hint={hint} error={faute} htmlFor={id}><Input id={id} inputMode="decimal" aria-invalid={faute ? true : undefined} value={ecrit ?? (value == null ? "" : String(value).replace(".", ","))} onChange={(e) => {
      const v = e.target.value, n = virgule ? lireNombre(v) : lireEntier(v);
      setEcrit(v);
      if (n !== undefined) onValue(n);
    }} /></Field>
  );
}

type SetM = <K extends keyof MentionsBien>(k: K, v: Partial<MentionsBien[K]>) => void;
/** Ce que la loi demande d'écrire dans une annonce : chaque question dit pourquoi, et les phrases du site se voient tout de suite. */
function MentionsForm({ d, transaction, set, setM, fautes }: { d: Data; transaction: "vente" | "location"; set: <K extends keyof Data>(k: K, v: Data[K]) => void; setM: SetM; fautes: Fautes }) {
  const t = useT();
  const { honoraires: h, energie: e, copropriete: c } = d.mentions;
  const nombre = (label: string, value: number | null, on: (n: number | null) => void, hint?: string) => <ChampNombre key={label} label={label} hint={hint} value={value} onValue={on} fautes={fautes} />;
  const choix = (label: string, value: string, options: [string, string][], on: (v: string) => void) => <div className="grid gap-1.5"><p className="text-sm font-medium">{label}</p><div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => on(v)} className={cx("min-h-9 rounded-full border px-3 text-sm", value === v ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}>{l}</button>)}</div></div>;
  const classe = (k: "dpe" | "ges", label: string) => <div className="grid gap-1.5"><p className="text-sm font-medium">{label}</p><div className="flex flex-wrap gap-1" role="radiogroup" aria-label={label}>{CLASSES.map((x) => <button key={x} type="button" role="radio" aria-checked={d[k] === x} onClick={() => set(k, d[k] === x ? null : x)} className={cx("size-9 rounded-lg border text-sm font-medium", d[k] === x ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}>{x}</button>)}</div></div>;
  const manque = mentionsManquantes(transaction, d, t), phrases = [...(transaction === "vente" && h.charge ? [ligneHonoraires(transaction, d)] : []), ...lignesMentions(transaction, d)].filter(Boolean);
  return (
    <section className="grid gap-5 rounded-2xl border border-line p-4" data-biens-mentions>
      <div><p className="font-medium">{t("Ce que l'annonce doit dire", "What the listing must say")}</p><p className="text-sm text-muted">{t("La loi demande ces informations dans toute annonce. Le site écrit les phrases à votre place.", "The law requires these in every listing. The site writes the sentences for you.")}</p></div>
      {transaction === "vente" && <div className="grid gap-3 sm:grid-cols-2">
        {choix(t("Qui paie les honoraires de l'agence ?", "Who pays the agency fees?"), h.charge ?? "", [["vendeur", t("Le vendeur", "The seller")], ["acquereur", t("L'acquéreur", "The buyer")]], (v) => setM("honoraires", { charge: v as "vendeur" | "acquereur" }))}
        {h.charge === "acquereur" && nombre(t("Prix hors honoraires (€)", "Price without fees (€)"), h.prixHors, (n) => setM("honoraires", { prixHors: n }), t("Le pourcentage se calcule tout seul.", "The percentage is worked out for you."))}
      </div>}
      {d.type !== "terrain" && <div className="grid gap-3">
        {!e.nonSoumis && <>
          <div className="grid gap-3 sm:grid-cols-2">{classe("dpe", t("Classe énergie du diagnostic", "Energy class"))}{classe("ges", t("Classe climat du diagnostic", "Climate class"))}</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {nombre(t("Dépenses d'énergie par an, de (€)", "Yearly energy cost, from (€)"), e.min, (n) => setM("energie", { min: n }))}
            {nombre(t("à (€)", "to (€)"), e.max, (n) => setM("energie", { max: n }))}
            {nombre(t("Année des prix", "Year of the prices"), e.annee, (n) => setM("energie", { annee: n }), t("Ces trois chiffres sont sur le diagnostic.", "These three figures are on the energy report."))}
          </div>
        </>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={e.nonSoumis} onChange={(ev) => setM("energie", { nonSoumis: ev.target.checked })} />{t("Ce bien n'a pas à avoir de diagnostic énergie", "This property needs no energy report")}</label>
      </div>}
      {transaction === "vente" && d.type !== "terrain" && <div className="grid gap-3">
        {choix(t("Le bien est-il en copropriété ?", "Is it in a co-ownership?"), c.concerne == null ? "" : c.concerne ? "1" : "0", [["1", t("Oui", "Yes")], ["0", t("Non", "No")]], (v) => setM("copropriete", { concerne: v === "1" }))}
        {c.concerne && <>
          <div className="grid gap-3 sm:grid-cols-2">
            {nombre(t("Nombre de lots", "Number of lots"), c.lots, (n) => setM("copropriete", { lots: n }))}
            {nombre(t("Charges moyennes par an (€)", "Average yearly charges (€)"), c.charges, (n) => setM("copropriete", { charges: n }))}
          </div>
          {choix(t("Une procédure est-elle en cours contre la copropriété ?", "Any legal procedure against the co-ownership?"), c.procedure == null ? "" : c.procedure ? "1" : "0", [["0", t("Non", "No")], ["1", t("Oui", "Yes")]], (v) => setM("copropriete", { procedure: v === "1" }))}
          {c.procedure && <Fld label={t("Laquelle ? (si vous voulez)", "Which one? (optional)")}><Ligne maxLength={200} value={c.detail} onChange={(ev) => setM("copropriete", { detail: ev.target.value })} /></Fld>}
        </>}
      </div>}
      {!!phrases.length && <div className="rounded-xl bg-paper-2 p-3 text-sm"><p className="mb-1 text-xs text-muted">{t("Le site écrira :", "The site will write:")}</p>{phrases.map((x) => <p key={x}>{x}</p>)}</div>}
      {!!manque.length && <p className="text-sm text-warn">{t("Il manque encore : ", "Still missing: ")}{manque.join(", ")}.</p>}
    </section>
  );
}
