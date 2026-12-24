"use client";
/** « Installer votre site » : la même fenêtre pour un thème du Studio et pour le site monté par SINA. */
import { useState } from "react";
import { api, Badge, Button, Modal, useApi, useToast } from "../ui";
import { useT } from "../i18n";
import type { BusinessType } from "@/lib/project-types";
import { useProject } from "./project-context";
import { ExportDownload, ExportSteps, PlatformExportDetails } from "./export-platform";
import { deliveryLabel, deliveryTone, platformInfo, PLATFORM_IDS, type PlatformId } from "./platform-picker";

export function ExportModal({ open, onClose, projectId, versionId, fingerprint, platform, business, hasProductTemplates, deSina }: { open: boolean; onClose: () => void; projectId: string; versionId: string | null; fingerprint: string; platform: PlatformId; business: BusinessType; hasProductTemplates: boolean; /** Site monté par SINA : ses textes et ses photos se changent dans le Studio, pas dans l'éditeur de la boutique. */ deSina?: boolean }) {
  const toast = useToast();
  const t = useT();
  const { reload } = useProject();
  const [others, setOthers] = useState(false);
  const [checked, setChecked] = useState(0), [telecharge, setTelecharge] = useState(false);
  const { data: conns } = useApi<{ connections: { id: string; provider: string; name: string; linked: boolean; status: string }[]; publicUrl: boolean }>(open && platform === "shopify" ? `/api/connections?project=${projectId}` : null);
  // Seule compte une liaison active, et celle de CE projet (comme côté serveur, boutiqueDuProjet) : sinon « Export », jamais « Connecté ».
  const shop = conns?.connections.find((c) => c.provider === "shopify" && c.status === "active" && c.linked);
  const svc = business === "services";
  const q = versionId ? `&version=${versionId}` : "";
  // Fichier principal de chaque plateforme, plus le CSV des produits pour une boutique.
  const howTo: Record<PlatformId, string> = {
    shopify: t("Ensuite, dans Shopify : Boutique en ligne › Thèmes › Ajouter un thème › Importer le fichier.", "Then, in Shopify: Online Store › Themes › Add theme › Upload the file."),
    woocommerce: svc ? t("Ensuite, dans WordPress : Apparence › Thèmes › Ajouter › Téléverser le fichier, puis Activer.", "Then, in WordPress: Appearance › Themes › Add New › Upload the file, then Activate.") : t("Ensuite, dans WordPress : Apparence › Thèmes › Ajouter › Téléverser le fichier, puis Activer. Pour vendre, ajoutez l'extension WooCommerce.", "Then, in WordPress: Appearance › Themes › Add New › Upload the file, then Activate. To sell, add the WooCommerce plugin."),
    prestashop: t("Ensuite, dans PrestaShop : Apparence › Thème et logo › Ajouter un nouveau thème › Importer le fichier. Gardez le thème « Classic » installé.", "Then, in PrestaShop: Design › Theme & Logo › Add new theme › Upload the file. Keep the “Classic” theme installed."),
    wix: t("Ouvrez le guide du dossier : il dit, page par page, quoi refaire dans l'éditeur de Wix.", "Open the folder's guide: it says, page by page, what to rebuild in the Wix editor."),
    squarespace: t("Ouvrez le guide du dossier : il dit, page par page, quoi refaire dans Squarespace.", "Open the folder's guide: it says, page by page, what to rebuild in Squarespace."),
  };
  const csv = !svc && (platform === "shopify" || platform === "woocommerce") ? ([platform === "shopify" ? "shopify-csv" : "woocommerce-csv", platform === "shopify" ? t("La liste de vos produits", "Your product list") : t("La liste de vos produits", "Your product list"), platform === "shopify" ? t("Pour les ajouter tous d'un coup dans Shopify : Produits › Importer.", "To add them all at once in Shopify: Products › Import.") : t("Pour les ajouter tous d'un coup dans WooCommerce : Produits › Importer.", "To add them all at once in WooCommerce: Products › Import.")] as const) : null;
  const main = platformInfo(platform, business, t, platform === "shopify" && !!shop);
  const rest = PLATFORM_IDS.filter((x) => x !== platform);
  return (
    <Modal open={open} onClose={onClose} title={t("Installer votre site", "Install your site")}>
      <ExportSteps step={telecharge ? 5 : 2} />
      <p className="mt-3 text-sm text-muted">{svc ? t("Le fichier contient exactement ce que montre l'aperçu. Une copie est rangée dans vos Fichiers.", "The file contains exactly what the preview shows. A copy is saved in your Files.") : t("Le fichier contient exactement ce que montre l'aperçu. Une copie est rangée dans vos Fichiers, dossier Boutique.", "The file contains exactly what the preview shows. A copy is saved in your Files, Store folder.")}</p>
      <div className="mt-4 rounded-2xl border-2 border-signal/50 bg-signal-soft/40 p-4">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{main.name} <Badge tone="signal">{t("Votre plateforme", "Your platform")}</Badge> <Badge tone={deliveryTone(main.delivery)}>{deliveryLabel(main.delivery, t)}</Badge></p>
        <p className="mt-1 text-xs text-ink-2">{main.text}</p>
        <ExportDownload url={`/api/projects/${projectId}/theme/export?platform=${platform}${q}`} label={main.kind === "theme" ? t(`Télécharger mon site pour ${main.short}`, `Download my site for ${main.short}`) : t(`Télécharger le dossier pour ${main.short}`, `Download the ${main.short} folder`)} onDone={(_, pret) => { setChecked((n) => n + 1); if (pret) setTelecharge(true); }} />
        <p className="mt-2 text-xs text-muted">{howTo[platform]}</p>
        {deSina && main.kind === "theme" && <p className="mt-2 text-xs text-muted">{t(`Vos textes et vos photos se changent ici, dans votre Studio : cliquez dessus dans l'aperçu ou demandez à SINA, puis installez le nouveau fichier. ${main.short} affiche le site, il ne permet pas de les modifier un par un.`, `Your text and photos are changed here, in your Studio: click them in the preview or ask SINA, then install the new file. ${main.short} displays the site; it doesn't let you edit them one by one.`)}</p>}
        {platform === "shopify" && !svc && hasProductTemplates && <p className="mt-2 text-xs text-muted">{t("Une fois le site et les produits importés, ouvrez chaque produit dans Shopify et choisissez son « Modèle de thème » : il porte le nom du produit.", "Once the site and products are imported, open each product in Shopify and choose its “Theme template”: it carries the product's name.")}</p>}
        <PlatformExportDetails projectId={projectId} platform={platform} reloadKey={checked} />
        {csv && (
          <ExportDownload url={`/api/projects/${projectId}/theme/export?platform=${csv[0]}${q}`} label={csv[1]} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-3 text-left hover:border-ink disabled:opacity-60">
            <span className="min-w-0"><span className="block text-sm font-medium">{csv[1]}</span><span className="block text-xs text-muted">{csv[2]}</span></span>
          </ExportDownload>
        )}
      </div>
      {platform === "shopify" && (
        <div className="mt-4 rounded-2xl bg-paper-2 p-4 text-sm">
          <p className="font-medium">{t("Envoi direct dans Shopify", "Direct upload to Shopify")}</p>
          {shop ? (
            <>
              <p className="mt-1 text-xs text-muted">{t("Boutique connectée :", "Connected store:")} {shop.name}. {t("Le site arrive dans Shopify sans être publié : c'est vous qui le publiez, quand vous l'avez regardé.", "The site arrives in Shopify unpublished: you publish it yourself, once you've looked at it.")}{!conns?.publicUrl && t(" L'envoi direct n'est pas disponible ici : installez le site avec le fichier.", " Direct upload isn't available here: install the site with the file.")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(svc ? [["pages", t("Les pages", "Pages")], ["theme", t("Le site", "The site")]] : [["product", t("Les produits", "Products")], ["pages", t("Les pages", "Pages")], ["theme", t("Le site", "The site")]]).map(([p, l]) => (
                  <Button key={p} size="sm" variant="secondary" onClick={async () => { try { await api(`/api/projects/${projectId}/shopify`, { body: { parts: [p] } }); toast("ok", t(`C'est parti : ${l.charAt(0).toLowerCase()}${l.slice(1)}.`, `On its way: ${l}.`)); reload(); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Envoyer :", "Send:")} {l}</Button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted">{svc ? t("Connectez votre compte Shopify dans l'onglet Connexions pour envoyer votre site sans fichier.", "Connect your Shopify account in the Connections tab to send your site without a file.") : t("Connectez votre boutique dans l'onglet Connexions pour envoyer votre site et vos produits sans fichier.", "Connect your store in the Connections tab to send your site and products without a file.")}</p>
          )}
        </div>
      )}
      <div className="mt-4">
        <button onClick={() => setOthers(!others)} aria-expanded={others} className="text-sm font-medium text-ink-2 underline underline-offset-4">{others ? t("Masquer les autres plateformes", "Hide other platforms") : t("Exporter pour une autre plateforme", "Export for another platform")}</button>
        {others && (
          <ul className="mt-3 grid gap-2">
            {rest.map((k) => {
              const info = platformInfo(k, business, t);
              return (
                <li key={k}>
                  <ExportDownload url={`/api/projects/${projectId}/theme/export?platform=${k}${q}`} label={`${info.name} · ${deliveryLabel(info.delivery, t)}`} className="flex w-full items-center gap-3 rounded-2xl border border-line p-3 text-left hover:border-ink disabled:opacity-60">
                    <span className="min-w-0"><span className="block text-sm font-medium">{info.name} · {deliveryLabel(info.delivery, t)}</span><span className="block text-xs text-muted">{info.text}</span></span>
                  </ExportDownload>
                </li>
              );
            })}
            {!svc && !csv && (
              <li className="grid gap-2 sm:grid-cols-2">
                {[["shopify-csv", t("Liste de produits pour Shopify", "Product list for Shopify")], ["woocommerce-csv", t("Liste de produits pour WooCommerce", "Product list for WooCommerce")]].map(([k, l]) => (
                  <ExportDownload key={k} url={`/api/projects/${projectId}/theme/export?platform=${k}${q}`} label={l} className="flex w-full items-center gap-2 rounded-2xl border border-line p-3 text-left text-sm hover:border-ink disabled:opacity-60" />
                ))}
              </li>
            )}
          </ul>
        )}
      </div>
    </Modal>
  );
}
