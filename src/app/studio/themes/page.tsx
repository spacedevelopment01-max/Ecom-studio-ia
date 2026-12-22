import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo, ThemeToggle } from "@/components/ui";
import { LangSwitch } from "@/components/i18n";
import { ThemeGrid } from "@/components/studio/theme-gallery";
import { directionCards } from "@/lib/theme/directions";
import { serverLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";

export async function generateMetadata() {
  const lang = await serverLang();
  return { title: pick(lang, "Thèmes", "Themes") };
}

/** Galerie des thèmes proposés, consultable sans projet (forfait qui ouvre chacun). */
export default async function ThemesPage() {
  const lang = await serverLang();
  const t = (fr: string, en: string) => pick(lang, fr, en);
  const themes = directionCards(lang);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/studio"><Logo /></Link>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Link href="/studio" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Mes projets", "My projects")}</Link>
        <h1 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">{t(`Les ${themes.length} thèmes`, `The ${themes.length} themes`)}</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">
          {t(
            "Chaque thème a sa propre mise en page, ses polices, ses animations, son en-tête et son pied de page. Tout reste modifiable ensuite, ici comme dans Shopify. Le studio en choisit un selon votre produit ; vous en changez quand vous voulez depuis l'onglet Boutique (bouton « Thèmes »).",
            "Each theme has its own layout, fonts, animations, header and footer. Everything stays editable afterwards, here and in Shopify. The studio picks one based on your product; you can switch whenever you like from the Store tab (“Themes” button).",
          )}
        </p>
        <p className="mt-2 text-sm text-muted">{t("Aperçus réalisés sur un produit de démonstration fictif. Chaque thème indique le forfait qui l'ouvre.", "Previews built on a fictional demo product. Each theme shows the plan that opens it.")}</p>
        <div className="mt-8"><ThemeGrid directions={themes} /></div>
      </main>
    </div>
  );
}
