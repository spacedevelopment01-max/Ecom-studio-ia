"use client";
import { studioFetch } from "@/lib/studio-fetch";
/**
 * Langue de l'interface côté navigateur.
 * - `useT()` renvoie `t(fr, en)` : le texte dans la langue choisie.
 * - `useLang()` renvoie la langue et `setLang` (cookie + compte + nouveau rendu des pages serveur).
 * - `<LangSwitch />` : sélecteur FR | EN.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LANGS, LANG_COOKIE, pick, type Lang } from "@/lib/i18n";
import { insecables } from "@/lib/typographie";

let current: Lang = "fr";
/** Langue courante pour les fonctions hors composants (dates, nombres, messages d'erreur). */
export const currentLang = () => current;

/** `soigne` : posé par l'application, la ponctuation française ne commence jamais une ligne. */
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; soigne?: boolean }>({ lang: "fr", setLang: () => {} });

export function LangProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setState] = useState<Lang>(initial);
  current = lang;
  const router = useRouter();
  const setLang = useCallback(
    (l: Lang) => {
      current = l;
      setState(l);
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      // Vitrine statique (GitHub Pages) : chaque langue est une page publiée (/… et /en/…).
      const staticBase = process.env.NEXT_PUBLIC_STATIC_PAGES;
      if (staticBase) {
        const rest = window.location.pathname.slice(staticBase.length).replace(/^\/en(?=\/|$)/, "") || "/";
        window.location.href = `${staticBase}${l === "en" ? "/en" : ""}${rest}${window.location.hash}`;
        return;
      }
      studioFetch("/api/me/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: l }) }).catch(() => {});
      router.refresh();
    },
    [router],
  );
  return <Ctx.Provider value={{ lang, setLang, soigne: true }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

export function useT() {
  const { lang, soigne } = useContext(Ctx);
  return useCallback(<T,>(fr: T, en: T): T => { const x = pick(lang, fr, en); return soigne && lang === "fr" && typeof x === "string" ? (insecables(x) as T) : x; }, [lang, soigne]);
}

/** Sélecteur de langue de l'interface. */
/** `large` : boutons de 40 px de haut (zones tactiles de l'accueil public). */
export function LangSwitch({ className, large }: { className?: string; large?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label={lang === "en" ? "Language" : "Langue"} className={["inline-flex shrink-0 rounded-full border border-line bg-card p-0.5 text-xs font-semibold", className].filter(Boolean).join(" ")}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" onClick={() => l.id !== lang && setLang(l.id)} aria-pressed={lang === l.id} title={l.label} lang={l.id} className={[large ? "h-10 min-w-10 rounded-full px-2.5 transition" : "rounded-full px-2.5 py-1.5 transition", lang === l.id ? "bg-ink text-paper" : "text-muted hover:text-ink"].join(" ")}>
          {l.short}
        </button>
      ))}
    </div>
  );
}
