"use client";
/**
 * CONNEXIONS (refait le 22 décembre 2026). On n'y voit que ce qui marche aujourd'hui : relier sa boutique (Shopify, WooCommerce,
 * PrestaShop). Les réseaux sociaux se publient d'un geste, sans compte à relier ; leur code reste là, et un compte déjà relié
 * garde ses réglages. Un service que l'administration n'a pas ouvert ne se montre pas.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Copy, Link2, Plug, RefreshCw, Send, ShieldCheck, Store as Boutique, Unplug } from "lucide-react";
import { api, Badge, Button, Card, Empty, Field, Input, Modal, Select, Toggle, useApi, useToast } from "../ui";
import { useProject } from "./project-context";
import { copier, useRelecture } from "./publications-commun";
import { ConnectStore } from "./tab-catalogue";
import { DROITS_A_COLLER, DROITS_SHOPIFY } from "@/lib/integrations/droits-shopify";
import { useLang, useT } from "../i18n";

type Provider = { key: string; label: string; networks: string[]; capabilities: string[]; configured: boolean };
type Conn = { id: string; provider: string; name: string; avatar: string | null; status: string; statusMessage: string | null; expiresAt: number | null; updatedAt: number; linked: boolean; can: string[]; missing: string[]; boards: { id: string; name: string }[] | null; boardId: string | null; privacy: string | null };
type Plateforme = "shopify" | "woocommerce" | "prestashop";
type Reliee = { id: string; platform: Plateforme; url: string; store: string; status: string; lastSyncAt: number | null; linked: number; parConnexion?: boolean };

const STATUS: Record<string, { fr: string; en: string; tone: "ok" | "warn" | "bad" | "neutral" }> = {
  active: { fr: "Reliée", en: "Linked", tone: "ok" },
  expired: { fr: "Accès expiré", en: "Access expired", tone: "warn" },
  error: { fr: "À vérifier", en: "To check", tone: "bad" },
  revoked: { fr: "Accès retiré", en: "Access removed", tone: "bad" },
};
const BOUTIQUES: [Plateforme, string, string, string][] = [
  ["shopify", "Shopify", "Envoyer votre site et vos produits dans votre boutique.", "Send your website and products to your store."],
  ["woocommerce", "WooCommerce", "Envoyer et reprendre vos produits, leurs prix et leur stock.", "Send and bring back your products, prices and stock."],
  ["prestashop", "PrestaShop", "Envoyer et reprendre vos produits, leurs prix et leur stock.", "Send and bring back your products, prices and stock."],
];

export default function TabConnexions() {
  const { id, data: projet } = useProject();
  const services = projet?.business === "services";
  const toast = useToast();
  const t = useT();
  const { lang } = useLang();
  const { data, error, reload } = useApi<{ providers: Provider[]; connections: Conn[]; publicUrl: boolean; plusieursProjets?: boolean }>(`/api/connections?project=${id}`);
  const { data: magasins, error: errMagasins, reload: relire } = useApi<{ stores: Reliee[]; acheteurs: { lueLe: number | null; souci: string | null } }>(`/api/projects/${id}/products/stores`);
  const [relier, setRelier] = useState<Plateforme | null>(null);
  const [quitter, setQuitter] = useState<{ nom: string; fr: string; en: string; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const tout = () => { void reload(); void relire(); };
  useRelecture(tout, /connections|stores/);

  useEffect(() => {
    const u = new URL(window.location.href), st = u.searchParams.get("connexion");
    if (!st) return;
    if (st === "ok") toast("ok", t("C'est relié.", "It's linked."));
    else toast("bad", u.searchParams.get("message") ?? t("La liaison n'a pas abouti. Réessayez.", "The link did not go through. Try again."));
    ["connexion", "comptes", "message"].forEach((k) => u.searchParams.delete(k));
    window.history.replaceState(null, "", u.toString());
  }, [toast, t]);
  // Une boutique approuvée dans un autre onglet du navigateur se voit au retour ici.
  useEffect(() => { const h = () => { if (document.visibilityState === "visible") tout(); }; document.addEventListener("visibilitychange", h); return () => document.removeEventListener("visibilitychange", h); }, []);

  const faire = async (cle: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(cle);
    try { await fn(); } catch (e) { toast("bad", (e as Error).message); } finally { setBusy(null); }
  };
  const patch = (cid: string, b: Record<string, unknown>) => faire(cid, async () => { await api(`/api/connections/${cid}`, { method: "PATCH", body: b }); await reload(); });
  const start = (p: string, extra = "") => { window.location.href = `/api/oauth/${p}/start?project=${encodeURIComponent(id)}${extra}`; };

  if ((error && !data) || (errMagasins && !magasins)) return <div className="mx-auto max-w-4xl"><Empty icon={<RefreshCw className="size-5" />} title={t("Vos connexions ne se sont pas chargées", "Your connections didn't load")} action={<Button onClick={tout}>{t("Réessayer", "Try again")}</Button>}>{error ?? errMagasins}</Empty></div>;
  if (!data || !magasins) return <div className="mx-auto max-w-4xl"><div className="skeleton h-64 rounded-3xl" /></div>;
  const de = (p: Provider) => data.connections.filter((c) => c.provider === p.key || p.networks.includes(c.provider));
  const shopify = data.providers.find((p) => p.key === "shopify");
  // Comptes déjà reliés ailleurs que dans une boutique : leurs réglages restent sous la main.
  const autres = data.providers.filter((p) => p.key !== "shopify" && (de(p).length > 0 || (p.key === "canva" && p.configured)));
  const compte = (c: Conn, p: Provider) => (
    <div key={c.id} className="grid gap-3 border-t border-line pt-4" data-compte={c.id}>
      <div className="flex items-center gap-3">
        {c.avatar ? <img src={c.avatar} alt="" className="size-10 rounded-full object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper-2"><Link2 className="size-4" aria-hidden /></span>}
        <p className="min-w-0 flex-1 break-words font-medium">{c.name}</p>
        <Badge tone={STATUS[c.status]?.tone ?? "neutral"}>{STATUS[c.status] ? t(STATUS[c.status].fr, STATUS[c.status].en) : c.status}</Badge>
      </div>
      {c.statusMessage && <p className="text-sm text-bad">{c.statusMessage}</p>}
      {c.missing.length > 0 && <p className="text-sm text-warn" data-droits-manquants>{p.key === "shopify"
        ? t(`Le Studio n'a pas encore le droit de : ${DROITS_SHOPIFY.filter((d) => c.missing.includes(d.droit) && !(d.droit === "read_all_orders" && c.missing.includes("read_orders"))).map((d) => d.pourquoi).join(", ")}. Reliez votre boutique de nouveau : le guide donne la liste complète des droits.`, `The Studio doesn't have these permissions yet: ${c.missing.join(", ")}. Link your store again: the guide gives the full list.`)
        : t("Il manque une autorisation. Reliez ce compte de nouveau en acceptant tout.", "A permission is missing. Link this account again and accept everything.")}</p>}
      {/* Avec plusieurs projets, il dit lequel se sert de cette boutique : le site de l'un ne part jamais chez l'autre. */}
      {(p.networks.length > 0 || (p.key === "shopify" && data.plusieursProjets)) && <Toggle checked={c.linked} disabled={busy === c.id} onChange={(v) => patch(c.id, { projectId: id, linked: v })} label={t("Utiliser pour ce projet", "Use for this project")} />}
      {c.provider === "pinterest" && c.boards && <Field label={t("Tableau où publier", "Board to post on")} htmlFor={`b-${c.id}`}><Select id={`b-${c.id}`} value={c.boardId ?? ""} onChange={(e) => patch(c.id, { boardId: e.target.value })}><option value="">{t("Choisir un tableau…", "Choose a board…")}</option>{c.boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
      {c.provider === "youtube" && <Field label={t("Qui voit vos vidéos", "Who sees your videos")} htmlFor={`y-${c.id}`}><Select id={`y-${c.id}`} value={c.privacy ?? "private"} onChange={(e) => patch(c.id, { privacy: e.target.value })}><option value="private">{t("Vous seul", "Only you")}</option><option value="unlisted">{t("Ceux qui ont le lien", "Anyone with the link")}</option><option value="public">{t("Tout le monde", "Everyone")}</option></Select></Field>}
      <div className="flex flex-wrap gap-2">
        {(c.status !== "active" || c.missing.length > 0) && p.configured && p.key !== "shopify" && <Button size="sm" className="min-h-11" variant="secondary" onClick={() => start(p.key)}>{t("Relier de nouveau", "Link again")}</Button>}
        <Button size="sm" className="min-h-11" variant="ghost" icon={<Unplug className="size-4" />} onClick={() => setQuitter({ nom: c.name, url: `/api/connections/${c.id}`, fr: p.networks.length ? "Les publications programmées sur ce compte reviendront « à relire »." : "Votre boutique garde tout ce qui y est déjà. Vous pourrez la relier de nouveau.", en: p.networks.length ? "Posts scheduled on this account go back to “to review”." : "Your store keeps everything already in it. You can link it again." })}>{t("Ne plus relier", "Unlink")}</Button>
      </div>
    </div>
  );
  return (
    <div className="mx-auto grid max-w-4xl gap-8" data-connexions>
      {services && !magasins.stores.length && !(shopify && de(shopify).length) && <section className="grid gap-1" data-rien-a-relier><h2 className="font-display text-2xl font-semibold">{t("Vous n'avez rien à relier", "You have nothing to link")}</h2><p className="text-sm text-muted">{t("Votre site, vos demandes et vos rendez-vous fonctionnent déjà ensemble dans le Studio.", "Your website, requests and appointments already work together in the Studio.")}</p></section>}
      {(!services || magasins.stores.length > 0 || !!(shopify && de(shopify).length)) && <section className="grid gap-4">
        <div><h2 className="font-display text-2xl font-semibold">{t("Votre boutique en ligne", "Your online store")}</h2><p className="mt-1 text-sm text-muted">{t("Vous avez déjà une boutique ? Reliez-la, et le Studio y envoie vos produits.", "Already have a store? Link it, and the Studio sends your products there.")}</p></div>
        <div className="grid gap-4">
          {BOUTIQUES.map(([cle, nom, fr, en]) => {
            const ici = magasins.stores.filter((s) => s.platform === cle), comptes = cle === "shopify" && shopify ? de(shopify) : [];
            const oui = ici.length + comptes.length > 0;
            return (
              <Card key={cle} className="grid gap-4 p-5" data-boutique={cle} data-reliee={oui}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-paper-2"><Boutique className="size-5" aria-hidden /></span>
                  <div className="min-w-0 flex-1 basis-52"><h3 className="font-display text-lg font-semibold">{nom}</h3><p className="text-sm text-muted">{t(fr, en)}</p></div>
                  <Button variant={oui ? "secondary" : "primary"} icon={<Plug className="size-4" />} onClick={() => setRelier(cle)} data-relier={cle}>{oui ? t("Relier une autre boutique", "Link another store") : t("Relier", "Link")}</Button>
                </div>
                {comptes.map((c) => compte(c, shopify!))}
                {(comptes.some((c) => c.linked && !c.missing.includes("read_orders")) || (cle === "woocommerce" && ici.length > 0)) && <p className={"text-sm " + (magasins.acheteurs?.souci ? "text-warn" : "text-ink-2")} data-acheteurs>
                  {t("Une fois par jour, le Studio lit vos commandes, sans rien y changer : elles font vos chiffres, et vos acheteurs se rangent dans vos ", "Once a day, the Studio reads your orders, without changing anything: they make your figures, and your buyers are added to your ")}
                  <Link href={`/studio/${id}/gestion?vue=clients`} className="font-medium text-ink underline underline-offset-4">{t("Clients", "Customers")}</Link>.
                  {magasins.acheteurs?.souci ? " " + t(`À savoir : ${magasins.acheteurs.souci}.`, `Note: ${magasins.acheteurs.souci}.`) : magasins.acheteurs?.lueLe ? t(` Dernière lecture le ${new Date(magasins.acheteurs.lueLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`, ` Last read on ${new Date(magasins.acheteurs.lueLe).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`) : ""}
                </p>}
                {ici.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-3 border-t border-line pt-4" data-magasin={s.id}>
                    <div className="min-w-0 flex-1 basis-52"><p className="break-all font-medium">{s.store}</p><p className="text-sm text-muted">{t(`${s.linked} produit${s.linked > 1 ? "s" : ""} relié${s.linked > 1 ? "s" : ""}`, `${s.linked} linked product${s.linked > 1 ? "s" : ""}`)}{s.lastSyncAt ? t(`, dernier échange le ${new Date(s.lastSyncAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`, `, last exchange ${new Date(s.lastSyncAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`) : ""}</p></div>
                    <Link href={`/studio/${id}/catalogue`} className="inline-flex min-h-11 items-center gap-1 text-sm underline-offset-4 hover:underline">{t("Envoyer mes produits", "Send my products")}<ArrowRight className="size-4" aria-hidden /></Link>
                    {!s.parConnexion && <Button size="sm" className="min-h-11" variant="ghost" icon={<Unplug className="size-4" />} onClick={() => setQuitter({ nom: s.store, url: `/api/projects/${id}/products/stores?id=${s.id}`, fr: "Vos produits restent dans le Studio et dans votre boutique. Vous pourrez la relier de nouveau.", en: "Your products stay in the Studio and in your store. You can link it again." })}>{t("Ne plus relier", "Unlink")}</Button>}
                  </div>
                ))}
              </Card>
            );
          })}
        </div>
        <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{t("Vos accès sont gardés chiffrés. Le Studio ne vous demande jamais votre mot de passe.", "Your access is stored encrypted. The Studio never asks for your password.")}</p>
      </section>}

      {autres.length > 0 && <section className="grid gap-4"><h2 className="font-display text-2xl font-semibold">{t("Vos autres comptes", "Your other accounts")}</h2>{autres.map((p) => <Card key={p.key} className="grid gap-4 p-5" data-autre={p.key}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-lg font-semibold">{p.label}</h3>{!de(p).length && <Button icon={<Plug className="size-4" />} onClick={() => start(p.key)}>{t("Relier", "Link")}</Button>}</div>{de(p).map((c) => compte(c, p))}</Card>)}</section>}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-paper-2 p-5 sm:p-6" data-reseaux>
        <div className="min-w-0 flex-1 basis-64"><h2 className="font-display text-lg font-semibold">{t("Et vos réseaux sociaux ?", "What about your social networks?")}</h2><p className="mt-1 text-sm text-ink-2">{t("Rien à relier : le Studio prépare l'image et le texte, et vous publiez d'un geste depuis votre téléphone.", "Nothing to link: the Studio prepares the image and the text, and you post in one tap from your phone.")}</p></div>
        <Link href={`/studio/${id}/publications`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-paper"><Send className="size-4" aria-hidden />{t("Mes publications", "My posts")}</Link>
      </section>

      {relier === "shopify" && <RelierShopify projectId={id} direct={shopify?.configured ? (shop) => start("shopify", `&shop=${encodeURIComponent(shop)}`) : null} onClose={() => setRelier(null)} onDone={() => { setRelier(null); tout(); }} />}
      {relier && relier !== "shopify" && <ConnectStore initiale={relier} onClose={() => setRelier(null)} onDone={() => { setRelier(null); tout(); }} />}
      <Modal open={!!quitter} onClose={() => setQuitter(null)} title={t("Ne plus relier ?", "Unlink?")}>
        {quitter && <div className="grid gap-5"><div><p className="break-all font-medium">{quitter.nom}</p><p className="mt-1 text-sm text-ink-2">{lang === "en" ? quitter.en : quitter.fr}</p></div><div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => setQuitter(null)}>{t("Garder", "Keep")}</Button><Button loading={busy === "quitter"} onClick={() => faire("quitter", async () => { await api(quitter.url, { method: "DELETE" }); setQuitter(null); toast("ok", t("Ce n'est plus relié.", "It's no longer linked.")); tout(); })} data-confirmer-quitter>{t("Ne plus relier", "Unlink")}</Button></div></div>}
      </Modal>
    </div>
  );
}

/**
 * Relier Shopify. Par l'application du client (recherche 04, 22 novembre 2026) : il crée l'application dans sa boutique, coche les
 * droits, l'installe, puis donne ici ses deux identifiants ; aucune attente de validation par Shopify. Quand l'administration a
 * ouvert la liaison directe, elle est proposée d'abord.
 */
function RelierShopify({ projectId, direct, onClose, onDone }: { projectId: string; direct: ((shop: string) => void) | null; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const [shop, setShop] = useState(""), [clientId, setClientId] = useState(""), [secret, setSecret] = useState(""), [busy, setBusy] = useState(false), [faute, setFaute] = useState<string | null>(null), [copie, setCopie] = useState(false);
  const [parDroits, setParDroits] = useState(!direct);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!parDroits) return direct!(shop.trim());
    setBusy(true); setFaute(null);
    try { const r = await api<{ message: string; manque: unknown[] }>("/api/connections/shopify-app", { body: { shop, clientId, clientSecret: secret, projectId } }); toast(r.manque.length ? "bad" : "ok", r.message); setSecret(""); onDone(); }
    catch (x) { setFaute((x as Error).message); } finally { setBusy(false); }
  };
  const etapes: [string, string][] = [
    ["Dans votre boutique Shopify, ouvrez Paramètres, Applications, Développer des applications, puis « Build apps in Dev Dashboard ».", "In your Shopify store, open Settings, Apps, Develop apps, then “Build apps in Dev Dashboard”."],
    ["Appuyez sur « Create app », donnez-lui un nom, par exemple « Studio ».", "Press “Create app” and name it, for example “Studio”."],
    ["Dans « Access », collez les droits ci-dessous.", "In “Access”, paste the permissions below."],
    ["Appuyez sur « Release », puis dans « Installs » sur « Install app ».", "Press “Release”, then in “Installs” press “Install app”."],
    ["Recopiez ici le « Client ID » et le « Client secret ».", "Copy the “Client ID” and “Client secret” here."],
  ];
  return (
    <Modal open onClose={onClose} title={t("Relier votre boutique Shopify", "Link your Shopify store")} wide={parDroits}>
      <form onSubmit={send} className="grid gap-4" data-shopify>
        <Field label={t("Adresse de votre boutique", "Your store address")} htmlFor="sh-adr" hint={t("Elle se termine par .myshopify.com", "It ends with .myshopify.com")}><Input id="sh-adr" value={shop} onChange={(e) => setShop(e.target.value)} placeholder={t("ma-boutique.myshopify.com", "my-store.myshopify.com")} inputMode="url" autoCapitalize="none" autoCorrect="off" required /></Field>
        {parDroits && <>
          <ol className="grid gap-3 text-sm">{etapes.map(([fr, en], i) => <li key={fr} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-paper-2 text-xs font-semibold">{i + 1}</span><span className="grid min-w-0 gap-2">{t(fr, en)}{i === 2 && <span className="flex flex-wrap items-center gap-2 rounded-2xl bg-paper-2 p-3"><code className="min-w-0 flex-1 basis-60 break-words text-xs" data-droits>{DROITS_A_COLLER}</code><Button type="button" size="sm" className="min-h-11" variant="secondary" icon={<Copy className="size-4" />} onClick={async () => { if (!(await copier(DROITS_A_COLLER))) return toast("bad", t("Copie impossible ici : sélectionnez les droits et copiez-les.", "Couldn't copy here: select the permissions and copy them.")); setCopie(true); setTimeout(() => setCopie(false), 2500); }}>{copie ? t("Copié", "Copied") : t("Copier", "Copy")}</Button></span>}</span></li>)}</ol>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Client ID" htmlFor="sh-id"><Input id="sh-id" value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="off" required minLength={4} /></Field><Field label="Client secret" htmlFor="sh-secret"><Input id="sh-secret" value={secret} onChange={(e) => setSecret(e.target.value)} type="password" autoComplete="off" required minLength={4} /></Field></div>
        </>}
        {faute && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{faute}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">{direct && <button type="button" onClick={() => setParDroits(!parDroits)} className="mr-auto min-h-11 text-left text-sm underline underline-offset-4">{parDroits ? t("Relier plus simplement", "Link the simpler way") : t("Relier avec mes propres identifiants", "Link with my own credentials")}</button>}<Button type="button" variant="ghost" onClick={onClose}>{t("Annuler", "Cancel")}</Button><Button type="submit" loading={busy} icon={<Plug className="size-4" />}>{t("Relier ma boutique", "Link my store")}</Button></div>
      </form>
    </Modal>
  );
}
