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

/** Les thèmes du Studio, pour les boutiques qui en utilisent déjà un (plus aucun lien n'y mène depuis le 23 décembre 2026 : un nouveau site se dessine). */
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
            "Un nouveau site n'est plus monté sur un thème tout fait : SINA le dessine page par page pour votre marque, vous le montre, puis le construit. Ces thèmes restent là pour les boutiques qui en utilisent déjà un ; elles en changent depuis l'onglet Boutique (bouton « Thèmes »).",
            "New sites no longer start from a ready-made theme: SINA draws each page for your brand, shows it to you, then builds it. These themes remain for stores already using one; they can switch from the Store tab (“Themes” button).",
          )}
        </p>
        <p className="mt-2 text-sm text-muted">{t("Aperçus réalisés sur un produit de démonstration fictif. Chaque thème indique le forfait qui l'ouvre.", "Previews built on a fictional demo product. Each theme shows the plan that opens it.")}</p>
        <div className="mt-8"><ThemeGrid directions={themes} /></div>
      </main>
    </div>
  );
}
