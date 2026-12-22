"use client";
/** « Exporter et installer » : la même fenêtre pour un thème du Studio et pour le site monté par SINA. */
import { useState } from "react";
import { Download } from "lucide-react";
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
  const [checked, setChecked] = useState(0);
  const { data: conns } = useApi<{ connections: { id: string; provider: string; name: string; linked: boolean; status: string }[]; publicUrl: boolean }>(open && platform === "shopify" ? `/api/connections?project=${projectId}` : null);
  // Seule une connexion active compte (comme côté serveur, shopifyConnection) : sinon « Export », jamais « Connecté ».
  const shop = conns?.connections.find((c) => c.provider === "shopify" && c.status === "active");
  const svc = business === "services";
  const q = versionId ? `&version=${versionId}` : "";
  // Fichier principal de chaque plateforme, plus le CSV des produits pour une boutique.
  const howTo: Record<PlatformId, string> = {
    shopify: t("Shopify › Boutique en ligne › Thèmes › Ajouter un thème › Importer le fichier ZIP.", "Shopify › Online Store › Themes › Add theme › Upload the ZIP file."),
    woocommerce: svc ? t("WordPress › Apparence › Thèmes › Ajouter › Téléverser le fichier ZIP, puis Activer. WooCommerce n'est pas nécessaire.", "WordPress › Appearance › Themes › Add New › Upload the ZIP file, then Activate. WooCommerce isn't needed.") : t("WordPress › Apparence › Thèmes › Ajouter › Téléverser le fichier ZIP, puis Activer (avec l'extension WooCommerce pour vendre).", "WordPress › Appearance › Themes › Add New › Upload the ZIP file, then Activate (with the WooCommerce plugin to sell)."),
    prestashop: t("PrestaShop › Apparence › Thème et logo › Ajouter un nouveau thème › Importer le fichier ZIP (le thème Classic doit être présent).", "PrestaShop › Design › Theme & Logo › Add new theme › Upload the ZIP file (the Classic theme must be installed)."),
    wix: t("Ouvrez le guide du kit : il indique, page par page, quoi reprendre dans l'éditeur Wix (médias, couleurs, polices, textes).", "Open the kit's guide: it lists, page by page, what to rebuild in the Wix editor (media, colors, fonts, text)."),
    squarespace: t("Ouvrez le guide du kit : il indique, page par page, quoi reprendre dans Squarespace (médias, couleurs, polices, textes).", "Open the kit's guide: it lists, page by page, what to rebuild in Squarespace (media, colors, fonts, text)."),
  };
  const csv = !svc && (platform === "shopify" || platform === "woocommerce") ? ([platform === "shopify" ? "shopify-csv" : "woocommerce-csv", platform === "shopify" ? t("Produits Shopify (CSV)", "Shopify products (CSV)") : t("Produits WooCommerce (CSV)", "WooCommerce products (CSV)"), platform === "shopify" ? t("Tous les produits de la boutique, au format d'import Shopify (Produits › Importer)", "All store products, in Shopify import format (Products › Import)") : t("Tous les produits, au format d'import WooCommerce (Produits › Importer)", "All products, in WooCommerce import format (Products › Import)")] as const) : null;
  const main = platformInfo(platform, business, t, platform === "shopify" && !!shop);
  const rest = PLATFORM_IDS.filter((x) => x !== platform);
  return (
    <Modal open={open} onClose={onClose} title={t("Exporter et installer", "Export and install")}>
      <ExportSteps step={checked ? 5 : 2} />
      <p className="mt-3 text-sm text-muted">{t("Le fichier contient exactement ce que montre l'aperçu. Une copie est rangée dans Fichiers › Boutique › Exports.", "The file contains exactly what the preview shows. A copy is saved in Files › Store › Exports.")}</p>
      <div className="mt-4 rounded-2xl border-2 border-signal/50 bg-signal-soft/40 p-4">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{main.name} <Badge tone="signal">{t("Votre plateforme", "Your platform")}</Badge> <Badge tone={deliveryTone(main.delivery)}>{deliveryLabel(main.delivery, t)}</Badge></p>
        <p className="mt-1 text-xs text-ink-2">{main.text}</p>
        <ExportDownload url={`/api/projects/${projectId}/theme/export?platform=${platform}${q}`} label={main.kind === "theme" ? t(`Vérifier et télécharger le thème ${main.short}`, `Check and download the ${main.short} theme`) : t(`Télécharger le kit ${main.short}`, `Download the ${main.short} kit`)} onDone={() => setChecked((n) => n + 1)} />
        <p className="mt-2 text-xs text-muted">{howTo[platform]}</p>
        {deSina && main.kind === "theme" && <p className="mt-2 text-xs text-muted">{t(`Vos textes et vos photos se changent ici, dans votre Studio : cliquez dessus dans l'aperçu ou demandez à SINA, puis installez le nouveau fichier. ${main.short} affiche le site, il ne permet pas de les modifier un par un.`, `Your text and photos are changed here, in your Studio: click them in the preview or ask SINA, then install the new file. ${main.short} displays the site; it doesn't let you edit them one by one.`)}</p>}
        {platform === "shopify" && !svc && hasProductTemplates && <p className="mt-2 text-xs text-muted">{t("Après l'import du thème et des produits, choisissez pour chaque produit son modèle de page dans Shopify. La liste est dans le fichier assets/es-product-templates.json du ZIP ; le fichier CSV ne le fait pas à votre place.", "After importing the theme and products, choose each product's page template in Shopify. The list is in the ZIP's assets/es-product-templates.json file; the CSV file doesn't do it for you.")}</p>}
        <PlatformExportDetails projectId={projectId} platform={platform} reloadKey={checked} />
        {csv && (
          <a href={`/api/projects/${projectId}/theme/export?platform=${csv[0]}${q}`} className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-card p-3 hover:border-ink">
            <Download className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0"><span className="block text-sm font-medium">{csv[1]}</span><span className="block text-xs text-muted">{csv[2]}</span></span>
          </a>
        )}
      </div>
      {platform === "shopify" && (
        <div className="mt-4 rounded-2xl bg-paper-2 p-4 text-sm">
          <p className="font-medium">{t("Installation directe dans Shopify", "Direct install to Shopify")}</p>
          {shop ? (
            <>
              <p className="mt-1 text-xs text-muted">{t("Boutique connectée :", "Connected store:")} {shop.name}. {t("Le thème est installé comme thème non publié ; la publication reste votre décision dans Shopify.", "The theme is installed as an unpublished theme; publishing remains your decision in Shopify.")}{!conns?.publicUrl && t(" L'installation du thème nécessite une adresse publique du studio : en local, importez le ZIP.", " Installing the theme requires a public studio address: when running locally, upload the ZIP.")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(svc ? [["pages", t("Pages", "Pages")], ["theme", t("Thème", "Theme")]] : [["product", t("Produits et collections", "Products and collections")], ["pages", t("Pages", "Pages")], ["theme", t("Thème", "Theme")]]).map(([p, l]) => (
                  <Button key={p} size="sm" variant="secondary" onClick={async () => { try { await api(`/api/projects/${projectId}/shopify`, { body: { parts: [p] } }); toast("ok", t(`Envoi « ${l} » lancé.`, `Sending “${l}” started.`)); reload(); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Envoyer :", "Send:")} {l}</Button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted">{svc ? t("Connectez votre compte Shopify dans l'espace Connexions pour installer directement le thème et les pages.", "Connect your Shopify account in the Connections tab to install the theme and pages directly.") : t("Connectez votre boutique dans l'espace Connexions pour installer directement le thème, le produit et les pages.", "Connect your store in the Connections tab to install the theme, product and pages directly.")}</p>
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
                {[["shopify-csv", t("Produits Shopify (CSV)", "Shopify products (CSV)")], ["woocommerce-csv", t("Produits WooCommerce (CSV)", "WooCommerce products (CSV)")]].map(([k, l]) => (
                  <a key={k} href={`/api/projects/${projectId}/theme/export?platform=${k}${q}`} className="flex items-center gap-2 rounded-2xl border border-line p-3 text-sm hover:border-ink"><Download className="size-4 shrink-0" aria-hidden /> {l}</a>
                ))}
              </li>
            )}
          </ul>
        )}
      </div>
    </Modal>
  );
}
