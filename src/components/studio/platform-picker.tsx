"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { api, Badge, cx, useToast } from "../ui";
import { useT } from "../i18n";
import type { BusinessType } from "@/lib/project-types";
import { deliveryLabel, deliveryMode, deliveryTone } from "@/lib/delivery";
import { useDansLEcran } from "./dans-l-ecran";

/** Plateformes livrées par le studio (mêmes identifiants que le serveur : src/lib/theme/platforms.ts). */
export const PLATFORM_IDS = ["shopify", "woocommerce", "prestashop", "wix", "squarespace"] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];
export const isPlatform = (v: unknown): v is PlatformId => (PLATFORM_IDS as readonly string[]).includes(v as string);

/** Plateforme conseillée : Shopify pour vendre des produits, WordPress (thème de blocs, sans boutique) pour un site de services. */
export const recommendedPlatform = (business: BusinessType): PlatformId => (business === "services" ? "woocommerce" : "shopify");

type T = ReturnType<typeof useT>;

export { deliveryLabel, deliveryTone };

/**
 * Nom, mode de livraison et explication honnête de ce que le studio fournit pour chaque plateforme.
 * `connected` : le client a une vraie connexion active à cette plateforme (sinon jamais « Connecté »).
 */
export function platformInfo(id: PlatformId, business: BusinessType, t: T, connected = false) {
  return { ...platformText(id, business, t), delivery: deliveryMode(id, connected) };
}

function platformText(id: PlatformId, business: BusinessType, t: T) {
  const svc = business === "services";
  switch (id) {
    case "shopify":
      return {
        name: "Shopify",
        short: "Shopify",
        kind: "theme" as const,
        text: svc
          ? t("Votre site entier, à installer dans Shopify. Convient aussi à une activité de services, avec un abonnement Shopify.", "Your whole site, to install in Shopify. Also works for a services business, with a Shopify plan.")
          : t("Votre site entier, à installer dans Shopify avec un fichier, ou envoyé directement si votre boutique est connectée.", "Your whole site, to install in Shopify with a file, or sent directly if your store is connected."),
      };
    case "woocommerce":
      return {
        name: t("WordPress / WooCommerce", "WordPress / WooCommerce"),
        short: "WordPress",
        kind: "theme" as const,
        text: svc
          ? t("Votre site entier, à installer dans WordPress avec un fichier. Pas besoin de WooCommerce : votre site ne vend pas en ligne.", "Your whole site, to install in WordPress with a file. WooCommerce isn't needed: your site doesn't sell online.")
          : t("Votre site entier, à installer dans WordPress avec un fichier, plus la liste de vos produits pour WooCommerce.", "Your whole site, to install in WordPress with a file, plus your product list for WooCommerce."),
      };
    case "prestashop":
      return {
        name: "PrestaShop",
        short: "PrestaShop",
        kind: "theme" as const,
        text: svc
          ? t("Votre site entier, à installer dans PrestaShop. PrestaShop est pensé pour vendre en ligne : peu adapté à une activité de services.", "Your whole site, to install in PrestaShop. PrestaShop is built for selling online: not a great fit for a services business.")
          : t("Votre site entier, à installer dans PrestaShop 8 avec un fichier.", "Your whole site, to install in PrestaShop 8 with a file."),
      };
    case "wix":
      return {
        name: "Wix",
        short: "Wix",
        kind: "kit" as const,
        text: t("Wix n'accepte pas l'import d'un site : vous recevez un dossier (photos, couleurs, polices, textes de chaque page, guide) pour le refaire dans Wix.", "Wix doesn't accept imported sites: you get a folder (photos, colours, fonts, the text of every page, a guide) to rebuild it in Wix."),
      };
    case "squarespace":
      return {
        name: "Squarespace",
        short: "Squarespace",
        kind: "kit" as const,
        text: t("Squarespace n'accepte pas l'import d'un site : vous recevez un dossier (photos, couleurs, polices, textes de chaque page, guide) pour le refaire dans Squarespace.", "Squarespace doesn't accept imported sites: you get a folder (photos, colours, fonts, the text of every page, a guide) to rebuild it in Squarespace."),
      };
  }
}

/** Pastille « Shopify ▾ » : change la plateforme du projet (PATCH) depuis l'éditeur de site. */
export function PlatformPill({ projectId, platform, business, onChanged }: { projectId: string; platform: string; business: BusinessType; onChanged?: () => void }) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null), liste = useDansLEcran<HTMLUListElement>(open);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => (document.removeEventListener("mousedown", close), document.removeEventListener("keydown", esc));
  }, [open]);
  const cur = isPlatform(platform) ? platform : "shopify";
  const rec = recommendedPlatform(business);
  async function choose(p: PlatformId) {
    setOpen(false);
    // Comparé à ce qui est enregistré : une plateforme que le Studio ne livre pas s'affiche « Shopify », et choisir Shopify ne faisait rien.
    if (p === platform) return;
    setBusy(true);
    try {
      await api(`/api/projects/${projectId}`, { method: "PATCH", body: { platform: p } });
      toast("ok", t(`Plateforme : ${platformInfo(p, business, t).name}. L'export s'adapte.`, `Platform: ${platformInfo(p, business, t).name}. The export adapts.`));
      onChanged?.();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} disabled={busy} aria-expanded={open} aria-haspopup="listbox" title={t("Plateforme du site", "Site platform")} className={cx("inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-medium", open ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}>
        <span className="sr-only">{t("Plateforme :", "Platform:")} </span>
        {platformInfo(cur, business, t).short} <ChevronDown className="size-3.5" aria-hidden />
      </button>
      {open && (
        <ul ref={liste} role="listbox" aria-label={t("Plateforme du site", "Site platform")} className="absolute right-0 top-11 z-40 grid w-[min(20rem,calc(100vw-2rem))] gap-1 rounded-2xl border border-line bg-card p-2 shadow-soft">
          {PLATFORM_IDS.map((id) => {
            const info = platformInfo(id, business, t);
            return (
              <li key={id}>
                <button role="option" aria-selected={id === cur} onClick={() => choose(id)} className={cx("grid w-full gap-0.5 rounded-xl p-2.5 text-left hover:bg-paper-2", id === cur && "bg-paper-2")}>
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {info.name}
                    {id === rec && <Badge tone="signal" className="!px-2 !py-0 text-[10px]">{t("Conseillé", "Recommended")}</Badge>}
                    {id === cur && <Check className="ml-auto size-4 text-signal" aria-hidden />}
                  </span>
                  <span className="text-[11px] leading-snug text-muted">{info.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
