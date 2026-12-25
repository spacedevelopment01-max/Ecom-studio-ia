"use client";
/**
 * « Demandes prêtes » (réécrit le 22 décembre 2026) : ce qu'il peut demander à SINA, en vraies phrases, rangées par ce qu'il veut faire,
 * déjà écrites avec le nom de sa marque et de son produit. Un appui l'écrit dans la conversation ; il complète, il envoie. Il peut en
 * garder, en changer une à sa façon, et la retrouver dans « Mes demandes ». Aucune IA ici, rien ne part tout seul.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Copy, Heart, Pencil, Search } from "lucide-react";
import { api, Button, Card, cx, Input, Ligne, Select, Textarea, useApi, useQuestion, useToast } from "../ui";
import { useProject } from "./project-context";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { useLang, useT } from "../i18n";
import { TABS, tabLabel } from "./shell";
import type { DemandeAffichee } from "@/lib/demandes-du-projet";
import { insecables } from "@/lib/typographie";

type Vue = { demandes: DemandeAffichee[]; groupes: { id: string; nom: string }[]; favorites: string[] };
const plat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function TabPrompts() {
  const { id, data: project } = useProject();
  const t = useT(), { lang } = useLang(), toast = useToast();
  const { data, error, reload, setData } = useApi<Vue>(`/api/projects/${id}/demandes-pretes`);
  const { offer } = useAgentPanel(), sina = useAgentUi();
  const [q, setQ] = useState(""), [groupe, setGroupe] = useState(""), [ouverte, setOuverte] = useState<string | null>(null);
  const aimees = useMemo(() => new Set(data?.favorites ?? []), [data?.favorites]);
  const svc = project?.business === "services";
  const nomOnglet = (o: string) => { const x = TABS.find((y) => y.id === o); return x ? tabLabel(x, lang, project?.business) : ""; };
  const vues = useMemo(() => {
    const mots = plat(q).split(/\s+/).filter(Boolean);
    return (data?.demandes ?? []).filter((d) => (!groupe || (groupe === "aimees" ? aimees.has(d.id) : d.groupe === groupe)) && mots.every((m) => plat(`${d.titre} ${d.texte}`).includes(m)));
  }, [data, q, groupe, aimees]);
  // « Mes favorites » vidées : on revient à tout, jamais une page vide.
  useEffect(() => { if (groupe === "aimees" && data && !aimees.size) setGroupe(""); }, [groupe, data, aimees]);

  const copier = async (texte: string) => {
    try { await navigator.clipboard.writeText(texte); toast("ok", t("Demande copiée.", "Request copied.")); }
    catch { toast("bad", t("Copie impossible ici : sélectionnez le texte et copiez-le.", "Couldn't copy here: select the text and copy it.")); }
  };
  const ecrire = (texte: string) => {
    if (!sina) return void copier(texte);
    offer({ projectId: id, text: texte });
    toast("ok", texte.includes("[") ? t("Votre demande est dans la conversation : complétez-la, puis envoyez-la.", "Your request is in the conversation: fill it in, then send it.") : t("Votre demande est dans la conversation : relisez-la, puis envoyez-la.", "Your request is in the conversation: read it over, then send it."));
  };
  /** Le cœur répond tout de suite : sinon un second appui, avant la relecture, refaisait le même geste. Refusé, il revient. */
  const aimer = async (d: DemandeAffichee) => {
    const oui = !aimees.has(d.id), poser = (x: boolean) => setData((v) => v && { ...v, favorites: [...v.favorites.filter((f) => f !== d.id), ...(x ? [d.id] : [])] });
    poser(oui);
    try { await api(`/api/prompts/${encodeURIComponent(d.id)}`, { method: "PATCH", body: { favorite: oui } }); void reload(); }
    catch (e) { poser(!oui); toast("bad", (e as Error).message); }
  };

  const filtres = [{ id: "", nom: t("Tout", "All") }, ...(aimees.size ? [{ id: "aimees", nom: t("Mes favorites", "My favorites") }] : []), ...(data?.groupes ?? [])];
  const groupesVus = (data?.groupes ?? []).map((g) => ({ ...g, demandes: vues.filter((d) => d.groupe === g.id) })).filter((g) => g.demandes.length);
  return (
    <div className="@container mx-auto grid max-w-5xl gap-5" data-demandes>
      <p className="max-w-3xl text-sm text-ink-2">{t("Vous ne savez pas quoi demander à SINA ? Choisissez une phrase : elle est déjà écrite pour vous. Vous complétez ce qui est entre crochets, vous l'envoyez, elle s'en occupe.", "Not sure what to ask SINA? Pick a sentence: it's already written for you. Fill in what's in brackets, send it, and she takes care of it.")}</p>
      <div className="grid gap-3">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher : prix, photo, avis…", "Search: price, photo, review…")} className="pl-10" aria-label={t("Chercher une demande", "Search requests")} />
        </div>
        <Select value={groupe} onChange={(e) => setGroupe(e.target.value)} aria-label={t("Ce que vous voulez faire", "What you want to do")} className="@[40rem]:hidden">
          {filtres.map((g) => <option key={g.id} value={g.id}>{g.id ? g.nom : t("Tout ce que vous pouvez demander", "Everything you can ask")}</option>)}
        </Select>
        <div className="hidden flex-wrap gap-2 @[40rem]:flex" role="group" aria-label={t("Ce que vous voulez faire", "What you want to do")}>
          {filtres.map((g) => <button key={g.id} type="button" aria-pressed={groupe === g.id} onClick={() => setGroupe(g.id)} className={cx("rounded-full border px-3.5 py-1.5 text-sm transition", groupe === g.id ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>{g.nom}</button>)}
        </div>
      </div>
      {!data && !error && <div className="grid gap-2" aria-busy="true" aria-label={t("Les demandes arrivent…", "Loading requests…")}>{[0, 1, 2, 3].map((x) => <div key={x} className="h-20 animate-pulse rounded-3xl bg-panel" />)}</div>}
      {error && !data && <p role="alert" className="text-sm text-bad">{t("Les demandes n'ont pas pu s'afficher. Rechargez la page.", "Requests couldn't be shown. Reload the page.")}</p>}
      {data && !vues.length && <p className="rounded-2xl border border-line bg-card p-5 text-sm">{t("Aucune phrase toute prête pour ça. Demandez-le à SINA avec vos mots : elle comprend.", "No ready-made sentence for that. Ask SINA in your own words: she understands.")} {!!q.trim() && sina && <button type="button" className="underline underline-offset-2" onClick={() => ecrire(q.trim())}>{t("L'écrire à SINA", "Write it to SINA")}</button>}</p>}
      {groupesVus.map((g) => (
        <section key={g.id} className="grid gap-2" aria-labelledby={`demandes-${g.id}`} data-demandes-groupe={g.id}>
          <h2 id={`demandes-${g.id}`} className="mt-2 font-display text-lg font-semibold">{g.nom}</h2>
          <ul className="grid gap-2">
            {g.demandes.map((d) => <li key={d.id}>
              <Card className={cx("p-0", d.attend && "bg-transparent")}>
                <div className="flex items-stretch">
                  <button type="button" onClick={() => ecrire(d.texte)} className="group min-w-0 flex-1 rounded-l-[inherit] p-4 text-left" data-demande={d.id}>
                    <span className="flex items-center gap-2 font-medium">{insecables(d.titre)}<ArrowRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden /></span>
                    <span className="mt-1 block text-sm text-ink-2 [overflow-wrap:anywhere]">{insecables(d.texte)}</span>
                    {d.attend && <span className="mt-2 block text-xs text-muted">{d.attend === "marque" ? t("Dès que votre marque sera choisie.", "As soon as your brand is chosen.") : svc ? t("Dès que votre site sera créé.", "As soon as your website is created.") : t("Dès que votre boutique sera créée.", "As soon as your store is created.")}</span>}
                    {!d.attend && !!nomOnglet(d.onglet) && d.onglet !== "pilote" && d.onglet !== "prompts" && <span className="mt-2 block text-xs text-muted">{t(`Le résultat arrive dans l'onglet ${nomOnglet(d.onglet)}.`, `The result lands in the ${nomOnglet(d.onglet)} tab.`)}</span>}
                  </button>
                  <div className="flex shrink-0 flex-col gap-1 p-2">
                    <button type="button" onClick={() => aimer(d)} aria-pressed={aimees.has(d.id)} aria-label={aimees.has(d.id) ? t(`Retirer « ${d.titre} » des favorites`, `Remove “${d.titre}” from favorites`) : t(`Garder « ${d.titre} » dans les favorites`, `Keep “${d.titre}” in favorites`)} className="grid size-9 place-items-center rounded-full hover:bg-panel"><Heart className={cx("size-4", aimees.has(d.id) ? "fill-signal text-signal" : "text-muted")} /></button>
                    <button type="button" onClick={() => setOuverte(ouverte === d.id ? null : d.id)} aria-expanded={ouverte === d.id} aria-label={t(`Écrire « ${d.titre} » à ma façon`, `Write “${d.titre}” my way`)} className="grid size-9 place-items-center rounded-full hover:bg-panel"><Pencil className="size-4 text-muted" /></button>
                  </div>
                </div>
                {ouverte === d.id && <MaVersion d={d} onEcrire={ecrire} onCopier={copier} onFini={() => void reload().then(() => setOuverte(null))} />}
              </Card>
            </li>)}
          </ul>
        </section>
      ))}
      {data && <p className="text-xs text-muted">{t("Rien ne part tout seul : c'est vous qui envoyez. Si SINA doit créer quelque chose, elle annonce d'abord sa part de votre budget d'IA du mois.", "Nothing is sent by itself: you do the sending. If SINA needs to create something, she first tells you its share of your monthly AI budget.")}</p>}
    </div>
  );
}

/** Sa version à lui : il la change, l'envoie, la copie, ou la garde dans « Mes demandes ». */
export function MaVersion({ d, onEcrire, onCopier, onFini }: { d: DemandeAffichee; onEcrire: (texte: string) => void; onCopier: (texte: string) => void; onFini: () => void }) {
  const demander = useQuestion();
  const t = useT(), toast = useToast();
  const [titre, setTitre] = useState(d.titre), [texte, setTexte] = useState(d.texte), [busy, setBusy] = useState(false);
  const agir = async (f: () => Promise<unknown>, dit: string) => {
    setBusy(true);
    try { await f(); toast("ok", dit); onFini(); } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(false); }
  };
  const garder = () => agir(() => d.mienne
    ? api(`/api/prompts/${encodeURIComponent(d.id)}`, { method: "PATCH", body: { title: titre.trim(), body: texte } })
    : api("/api/prompts", { body: { title: titre.trim(), sector: "", category: d.groupe, target: d.onglet, body: texte, basedOn: d.id } }), t("Gardée dans « Mes demandes ».", "Kept in “My requests”."));
  const supprimer = async () => (await demander({ titre: t(`Supprimer « ${d.titre} » ?`, `Delete “${d.titre}”?`), bouton: t("Supprimer", "Delete"), danger: true })) && agir(() => api(`/api/prompts/${encodeURIComponent(d.id)}`, { method: "DELETE" }), t("Demande supprimée.", "Request deleted."));
  const manque = titre.trim().length < 2 ? t("Donnez-lui un nom pour la garder.", "Give it a name to keep it.") : texte.trim().length < 10 ? t("Écrivez votre demande en quelques mots pour la garder.", "Write your request in a few words to keep it.") : "";
  return <form className="grid gap-3 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); void garder(); }} data-ma-version>
    <label className="grid gap-1.5 text-sm font-medium">{t("Son nom", "Its name")}<Ligne value={titre} maxLength={120} onChange={(e) => setTitre(e.target.value)} /></label>
    <label className="grid gap-1.5 text-sm font-medium">{t("Votre demande", "Your request")}<Textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={5} maxLength={8000} /></label>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="signal" icon={<ArrowRight className="size-4" />} disabled={busy || !texte.trim()} onClick={() => onEcrire(texte)}>{t("Écrire à SINA", "Write to SINA")}</Button>
      <Button type="submit" variant="secondary" disabled={busy || !!manque} title={manque || undefined}>{t("Garder ma version", "Keep my version")}</Button>
      <Button type="button" variant="ghost" icon={<Copy className="size-4" />} onClick={() => onCopier(texte)}>{t("Copier", "Copy")}</Button>
      {d.mienne && <Button type="button" variant="danger" disabled={busy} onClick={supprimer}>{t("Supprimer", "Delete")}</Button>}
    </div>
  </form>;
}
