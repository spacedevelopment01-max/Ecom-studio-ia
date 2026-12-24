"use client";
/**
 * Éditeur des prestations, horaires et intervenants (#239, phase 2) : un formulaire simple, à la place du panneau
 * générique de section, qui écrit dans la source unique lue par le moteur de réservation. Chaque enregistrement crée
 * une version du site (restaurable dans « Versions »). Une prestation qui a des rendez-vous à venir ne se supprime pas.
 */
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api, Badge, Button, cx, Input, Ligne, Select, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import { HorairesSemaine, ListeCreneaux, ListeFermetures, type CreneauxEnAttente, type FermetureEnAttente } from "./horaires-editeur";
import { useSaisie } from "./saisie";
import { ecrireFermetures, fermetures } from "@/lib/contenus/horaires-dits";
import { minutesEcrites, nombreEcrit, prixEcrit } from "@/lib/nombre-ecrit";

type Service = { id?: string; name: string; category?: string; short: string; duration: number | null; price: number | null; priceFrom: boolean; modes?: string; upcoming?: number };
type Staff = { id?: string; name: string; title: string; skills: string[]; days: number[] };
type Data = {
  versionId: string;
  /** « studio » : l'agenda tenu par le Studio, pour un site sans réservation intégrée. */ origine: "site" | "studio";
  /** Dans son activité, mais pas ici : personne ne peut les réserver. */ ajoutables?: { name: string; short: string; duration: number | null; price: number | null; priceFrom: boolean }[];
  kind: "salon" | "cabinet" | "restaurant"; live: boolean; address: string; services: Service[]; staff: Staff[]; hours: Record<string, string>; closures: string;
  restaurant: { openDays: number[]; lunchSlots: string; dinnerSlots: string; capacity: number | null; minParty: number | null; maxParty: number | null; defaults: boolean } | null;
};
const DAYS: [string, number, string, string][] = [["mon", 1, "Lundi", "Monday"], ["tue", 2, "Mardi", "Tuesday"], ["wed", 3, "Mercredi", "Wednesday"], ["thu", 4, "Jeudi", "Thursday"], ["fri", 5, "Vendredi", "Friday"], ["sat", 6, "Samedi", "Saturday"], ["sun", 0, "Dimanche", "Sunday"]];
const CATS: [string, string, string][] = [["coupe", "Coupe", "Cut"], ["couleur", "Couleur", "Colour"], ["coiffage", "Coiffage", "Styling"], ["soin", "Soin", "Care"]];
const entier = (s: string) => { const n = nombreEcrit(s, 0); return n ? Number(n) : null; };

/** Un nombre écrit comme il vient : « 45,50 », « 1 h 30 ». La virgule tapée restait hors de la case, et 45,50 devenait 4550. En la quittant, on voit ce qui est compris. */
function Nombre({ v, set, lire, unite, className, ...reste }: { v: number | null; set: (n: number | null) => void; lire: (s: string) => number | null; /** Écrite dans la case : remplie, « 30 » ne disait plus si c'étaient des minutes ou des euros. */ unite?: string; className?: string; "aria-label"?: string; placeholder?: string }) {
  const t = useT(), dit = (n: number | null) => (n == null ? "" : (n % 1 ? n.toFixed(2) : String(n)).replace(".", t(",", ".")));
  const [texte, ecrire] = useState(dit(v));
  useEffect(() => { if (lire(texte) !== v) ecrire(dit(v)); }, [v]);
  const champ = <Input inputMode="decimal" {...reste} className={unite ? "pr-10" : className} value={texte} onBlur={() => ecrire(dit(v))} onChange={(e) => { ecrire(e.target.value); set(lire(e.target.value)); }} />;
  return unite ? <span className={cx("relative block min-w-0", className)}>{champ}<span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unite}</span></span> : champ;
}

type Rangee = { id?: string; category?: string };
/** Ce qu'une personne réalise dans une catégorie : le thème l'écrit par catégorie, ou prestation par prestation. */
export function realise(competences: string[], categorie: string, services: Rangee[]): "oui" | "en-partie" | "non" {
  if (competences.includes(categorie)) return "oui";
  const la = services.filter((s) => s.id && (s.category ?? "coupe") === categorie), faites = la.filter((s) => competences.includes(s.id!));
  return !faites.length ? "non" : faites.length === la.length ? "oui" : "en-partie";
}
/** Cochée, la catégorie est donnée tout entière ; décochée, elle emporte ses prestations écrites une par une. */
export function competencesAvec(competences: string[], categorie: string, oui: boolean, services: Rangee[]): string[] {
  const la = services.filter((s) => (s.category ?? "coupe") === categorie).map((s) => s.id), reste = competences.filter((x) => x !== categorie && !la.includes(x));
  return oui ? [...reste, categorie] : reste;
}

export function PrestationsEditor({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const t = useT();
  const toast = useToast();
  const { data, reload, error } = useApi<Data>(`/api/projects/${projectId}/prestations`);
  // Relus pendant qu'il les règle (un jour fermé par SINA, un prix corrigé dans Activité), ses réglages en cours restent et le reste se met à jour.
  const { saisie: f, changer, envoi } = useSaisie<Data | null>(data, projectId);
  const [busy, setBusy] = useState(false);
  // Ce qui est commencé dans les horaires et les fermetures, pas encore dans la fiche. `tour` : enregistrée, ces deux listes repartent à neuf.
  const [souci, setSouci] = useState(""), [attente, setAttente] = useState<FermetureEnAttente>(null), [heures, setHeures] = useState<Partial<Record<"lunchSlots" | "dinnerSlots", CreneauxEnAttente>>>({}), [tour, suivant] = useState(0);
  if (!f) return error ? <div className="grid gap-3"><p role="alert" className="text-sm text-bad">{error}</p><Button className="justify-self-start" size="sm" variant="secondary" onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button></div> : <p className="text-sm text-muted">{t("Chargement…", "Loading…")}</p>;
  const poser = (v: Partial<Data> | ((x: Data) => Partial<Data>)) => changer((x) => x && { ...x, ...(typeof v === "function" ? v(x) : v) });
  const setService = (i: number, patch: Partial<Service>) => poser((x) => ({ services: x.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const setStaff = (i: number, patch: Partial<Staff>) => poser((x) => ({ staff: x.staff.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const setTables = (patch: Partial<NonNullable<Data["restaurant"]>>) => poser((x) => ({ restaurant: { ...x.restaurant!, ...patch } }));

  async function save() {
    // Ce qui est commencé et pas fini se dit : « Enregistré » alors qu'une heure manquait, et ce jour-là restait fermé sans un mot.
    if (souci) return toast("bad", t(`${souci} : donnez l'heure d'ouverture, puis l'heure de fermeture, ou retirez cette plage.`, `${souci}: give the opening time, then the closing time, or remove this range.`));
    if (attente === "a-finir") return toast("bad", t("La fermeture commencée n'est pas complète : donnez son premier jour, puis le dernier s'il y en a plusieurs.", "The closure you started isn't complete: give its first day, then the last one if there are several."));
    if (Object.values(heures).includes("a-finir")) return toast("bad", t("Pour les heures choisies, la dernière doit venir après la première.", "For the times you chose, the last one must come after the first."));
    setBusy(true);
    try {
      const enAttente = Object.fromEntries(Object.entries(heures).flatMap(([k, v]) => (v && v !== "a-finir" ? [[k, v.liste]] : [])));
      const garde = envoi(), closures = attente ? ecrireFermetures([...fermetures(f!.closures), attente]) : f!.closures;
      const body = f!.kind === "restaurant"
        ? { address: f!.address, restaurant: { ...f!.restaurant!, ...enAttente, capacity: Number(f!.restaurant!.capacity), minParty: Number(f!.restaurant!.minParty), maxParty: Number(f!.restaurant!.maxParty) }, closures }
        : { address: f!.address, services: f!.services.map(({ upcoming: _u, ...s }) => ({ ...s, duration: Number(s.duration), price: s.price })), ...(f!.kind === "salon" ? { staff: f!.staff } : {}), hours: f!.hours, closures };
      const r = await api<{ number: number; warnings: string[] }>(`/api/projects/${projectId}/prestations`, { method: "PUT", body: { ...body, ifVersion: f!.versionId } });
      if (f!.origine === "studio") toast("ok", t("Enregistré. Votre page de réservation est à jour.", "Saved. Your booking page is up to date."));
      else toast("ok", t(`Enregistré : version ${r.number} du site. L'aperçu et la réservation l'utilisent tout de suite ; le site hébergé, après « Publier ».`, `Saved: site version ${r.number}. Preview and booking use it right away; the hosted site after “Publish”.`));
      for (const w of r.warnings) toast("info", w);
      garde();
      await reload();
      setSouci(""); setAttente(null); setHeures({}); suivant((n) => n + 1);
      onSaved();
    } catch (e) {
      const change = (e as { code?: string }).code === "version_conflict";
      if (change) await reload();
      toast("bad", change ? t("Ces réglages ont changé ailleurs entre-temps. Les voici à jour, avec ce que vous aviez écrit : vérifiez, puis enregistrez de nouveau.", "These settings changed elsewhere in the meantime. Here they are up to date, with what you had written: check, then save again.") : (e as Error).message);
    }
    finally { setBusy(false); }
  }

  const studio = f.origine === "studio", salon = f.kind === "salon" && !studio;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-prestations-editor={f.kind}>
      <p className="text-sm text-ink-2">{studio ? t("Ce que vos clients pourront réserver, et quand. Tout peut être changé plus tard.", "What your customers can book, and when. Everything can be changed later.") : t("Une seule saisie : le site (cartes, pages, réservation) et le service de réservation lisent ces valeurs. Chaque enregistrement crée une version du site, restaurable.", "One entry: the site (cards, pages, booking) and the booking service read these values. Each save creates a restorable site version.")}</p>

      {f.kind !== "restaurant" && (
        <section className="grid gap-2">
          <h3 className="font-semibold">{f.kind === "salon" ? t("Prestations", "Services") : t("Séances", "Sessions")}</h3>
          {f.services.map((s, i) => (
            <div key={s.id ?? `new-${i}`} className={cx("grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-line p-3", studio ? "sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" : "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]")} data-prestation={s.id ?? "nouvelle"}>
              {/* Au téléphone : le nom et la corbeille, puis la durée, le prix et « À partir de » ; chacun prenait sa ligne. */}
              <Ligne className={cx("order-1 sm:order-none sm:col-span-1", s.upcoming ? "col-span-3" : "col-span-2")} aria-label={t("Nom", "Name")} placeholder={t("Nom de la prestation", "Service name")} value={s.name} onChange={(e) => setService(i, { name: e.target.value })} />
              {studio ? null : salon
                ? <Select className="order-3 col-span-3 sm:order-none sm:col-span-1" aria-label={t("Catégorie", "Category")} value={s.category ?? "coupe"} onChange={(e) => setService(i, { category: e.target.value })}>{CATS.map(([v, fr, en]) => <option key={v} value={v}>{t(fr, en)}</option>)}</Select>
                : <Select className="order-3 col-span-3 sm:order-none sm:col-span-1" aria-label={t("Modalité", "Mode")} value={s.modes ?? "cabinet"} onChange={(e) => setService(i, { modes: e.target.value })}><option value="cabinet">{t("Au cabinet", "In person")}</option><option value="visio">{t("En visio", "Video call")}</option><option value="cabinet,visio">{t("Cabinet ou visio", "In person or video")}</option></Select>}
              <Nombre className="order-4 sm:order-none" unite="min" aria-label={t("Durée (min)", "Length (min)")} placeholder={t("Durée", "Length")} lire={minutesEcrites} v={s.duration} set={(duration) => setService(i, { duration })} />
              <Nombre className="order-5 sm:order-none" unite="€" aria-label={t("Prix (€)", "Price (€)")} placeholder={t("Prix", "Price")} lire={prixEcrit} v={s.price} set={(price) => setService(i, { price })} />
              {/* « 2 RDV à venir » passe dessous au téléphone : à sa place, il ne restait que vingt-neuf points pour écrire la durée. */}
              <div className={cx("flex items-center gap-2 sm:order-none sm:col-span-1 sm:justify-self-start", s.upcoming ? "order-8 col-span-3 justify-self-start" : "order-2 justify-self-end")}>
                {s.upcoming ? <Badge tone="info">{t(`${s.upcoming} RDV à venir`, `${s.upcoming} upcoming`)}</Badge> : <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} aria-label={t("Supprimer", "Delete")} onClick={() => poser((x) => ({ services: x.services.filter((_, j) => j !== i) }))}>{""}</Button>}
              </div>
              <Ligne className={cx("order-7 col-span-3 sm:order-none", studio ? "sm:col-span-3" : "sm:col-span-4")} aria-label={t("Description courte", "Short description")} placeholder={t("Description courte (facultatif)", "Short description (optional)")} value={s.short} onChange={(e) => setService(i, { short: e.target.value })} />
              {f.kind === "salon" && <label className="order-6 col-span-3 flex items-center gap-2 text-xs sm:order-none sm:col-span-1"><input type="checkbox" checked={s.priceFrom} onChange={(e) => setService(i, { priceFrom: e.target.checked })} /> {t("Écrire « à partir de » devant le prix", "Write “from” before the price")}</label>}
            </div>
          ))}
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => poser((x) => ({ services: [...x.services, { name: "", short: "", duration: 60, price: null, priceFrom: false, ...(x.kind === "salon" ? { category: "coupe" } : { modes: "cabinet" }) }] }))}>{f.kind === "salon" ? t("Ajouter une prestation", "Add a service") : t("Ajouter une séance", "Add a session")}</Button>
          {!!f.ajoutables?.length && (
            <div className="grid gap-2 rounded-xl bg-paper-2 p-3 text-sm" data-prestations-ajoutables>
              <p>{t("Dans votre activité, mais personne ne peut encore les réserver :", "In your business, but nobody can book them yet:")}</p>
              <div className="flex flex-wrap gap-2">{f.ajoutables.map((a) => <Button key={a.name} size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => poser((x) => ({ services: [...x.services, { ...a, category: "coupe" }], ajoutables: x.ajoutables?.filter((y) => y.name !== a.name) }))}>{a.name}</Button>)}</div>
            </div>
          )}
          <p className="text-xs text-muted">{t("Un rendez-vous déjà pris garde le nom, le prix et la durée enregistrés au moment de la réservation.", "A booked appointment keeps the name, price and length recorded when it was booked.")}</p>
        </section>
      )}

      {f.kind === "salon" && (
        <section className="grid gap-2">
          <h3 className="font-semibold">{studio ? t("Qui reçoit ?", "Who takes appointments?") : t("Intervenants", "Staff")}</h3>
          {!f.staff.length && <p className="text-sm text-warn" data-no-staff>{t("Aucun intervenant : le calendrier du site ne proposera aucun créneau.", "No staff: the site's calendar won't offer any slot.")}</p>}
          {f.staff.map((m, i) => (
            <div key={m.id ?? `m-${i}`} className="grid gap-2 rounded-xl border border-line p-3" data-intervenant={m.id ?? "nouveau"}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <Input aria-label={t("Prénom", "First name")} placeholder={t("Prénom", "First name")} value={m.name} onChange={(e) => setStaff(i, { name: e.target.value })} />
                <Ligne className="order-1 col-span-2 sm:order-none sm:col-span-1" aria-label={t("Spécialité", "Speciality")} placeholder={t("Spécialité (facultatif)", "Speciality (optional)")} value={m.title} onChange={(e) => setStaff(i, { title: e.target.value })} />
                <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} aria-label={t("Retirer", "Remove")} onClick={() => poser((x) => ({ staff: x.staff.filter((_, j) => j !== i) }))}>{""}</Button>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="text-muted">{t("Jours (aucun coché = tous) :", "Days (none = all):")}</span>
                {DAYS.map(([k, n, fr, en]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={m.days.includes(n)} onChange={(e) => setStaff(i, { days: e.target.checked ? [...m.days, n] : m.days.filter((d) => d !== n) })} />{t(fr, en).slice(0, 3)}</label>)}
              </div>
              {salon && <div className="flex flex-wrap gap-3 text-xs">
                <span className="text-muted">{t("Réalise (aucune cochée = toutes) :", "Performs (none = all):")}</span>
                {CATS.map(([v, fr, en]) => { const fait = realise(m.skills, v, f.services); return <label key={v} className="flex items-center gap-1"><input type="checkbox" checked={fait === "oui"} ref={(x) => { if (x) x.indeterminate = fait === "en-partie"; }} onChange={(e) => setStaff(i, { skills: competencesAvec(m.skills, v, e.target.checked, f.services) })} />{t(fr, en)}{fait === "en-partie" && <span className="text-muted">{t("(en partie)", "(some)")}</span>}</label>; })}
              </div>}
            </div>
          ))}
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => poser((x) => ({ staff: [...x.staff, { name: "", title: "", skills: [], days: [] }] }))}>{t("Ajouter un intervenant", "Add a staff member")}</Button>
        </section>
      )}

      {f.kind !== "restaurant" ? (
        <section className="grid gap-2">
          <h3 className="font-semibold">{t("Horaires d'ouverture", "Opening hours")}</h3>
          <HorairesSemaine key={tour} jours={DAYS} valeur={f.hours} onChange={(hours, mal) => { poser({ hours }); setSouci(mal); }} />
        </section>
      ) : (
        <section className="grid gap-2" data-restaurant-slots>
          <h3 className="font-semibold">{t("Services et capacité", "Services and capacity")}</h3>
          {f.restaurant!.defaults && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warn-soft p-3 text-xs text-warn" data-defaults><p className="min-w-0 flex-1 basis-56">{t("Ces créneaux et cette capacité sont des valeurs proposées par le studio : vérifiez-les avant d'ouvrir les réservations.", "These slots and capacity are values suggested by the studio: check them before opening bookings.")}</p><Button size="sm" variant="secondary" onClick={() => setTables({ defaults: false })}>{t("Ce sont les miens", "These are mine")}</Button></div>}
          <div className="flex flex-wrap gap-3 text-sm">{DAYS.map(([k, n, fr, en]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={f.restaurant!.openDays.includes(n)} onChange={(e) => setTables({ openDays: e.target.checked ? [...f.restaurant!.openDays, n] : f.restaurant!.openDays.filter((d) => d !== n) })} />{t(fr, en)}</label>)}</div>
          <ListeCreneaux key={`midi-${tour}`} nom={t("Les heures du déjeuner", "Lunch times")} depart={["12:00", "13:30"]} valeur={f.restaurant!.lunchSlots} onChange={(lunchSlots) => setTables({ lunchSlots })} attente={(c) => setHeures((h) => ({ ...h, lunchSlots: c }))} />
          <ListeCreneaux key={`soir-${tour}`} nom={t("Les heures du dîner", "Dinner times")} depart={["19:00", "21:00"]} valeur={f.restaurant!.dinnerSlots} onChange={(dinnerSlots) => setTables({ dinnerSlots })} attente={(c) => setHeures((h) => ({ ...h, dinnerSlots: c }))} />
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="grid gap-1 text-sm">{t("Couverts par créneau", "Covers per slot")}<Nombre lire={entier} v={f.restaurant!.capacity} set={(capacity) => setTables({ capacity })} /></label>
            <label className="grid gap-1 text-sm">{t("Table : minimum", "Party: minimum")}<Nombre lire={entier} v={f.restaurant!.minParty} set={(minParty) => setTables({ minParty })} /></label>
            <label className="grid gap-1 text-sm">{t("Table : maximum", "Party: maximum")}<Nombre lire={entier} v={f.restaurant!.maxParty} set={(maxParty) => setTables({ maxParty })} /></label>
          </div>
        </section>
      )}

      <section className="grid gap-1">
        <h3 className="font-semibold">{t("Adresse de l'établissement", "Business address")}</h3>
        <p className="text-xs text-muted">{studio ? t("Affichée au client avec son rendez-vous. Laissez vide si vous vous déplacez chez lui.", "Shown to the customer with the appointment. Leave empty if you go to them.") : t("Affichée sur la confirmation de réservation et dans le fichier d'agenda. Obligatoire pour publier le site.", "Shown on the booking confirmation and in the calendar file. Required to publish the site.")}</p>
        <Ligne aria-label={t("Adresse de l'établissement", "Business address")} placeholder="12 rue de l'Exemple, 69000 Lyon" value={f.address} onChange={(e) => poser({ address: e.target.value })} />
      </section>

      <section className="grid gap-1">
        <h3 className="font-semibold">{t("Fermetures exceptionnelles", "Exceptional closures")}</h3>
        <p className="text-xs text-muted">{t("Un jour férié, vos vacances : personne ne peut réserver ces jours-là.", "A bank holiday, your time off: nobody can book on those days.")}</p>
        <ListeFermetures key={tour} valeur={f.closures} onChange={(closures) => poser({ closures })} attente={setAttente} />
      </section>

      <div className="flex justify-end"><Button loading={busy} onClick={save} data-prestations-save>{t("Enregistrer", "Save")}</Button></div>
    </div>
  );
}
