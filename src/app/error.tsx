"use client";
/** Une page qui casse le dit simplement et propose de réessayer : jamais le message technique du navigateur. */
import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/components/i18n";

export default function PageEnPanne({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="grid min-h-[70dvh] place-items-center px-5 py-16 text-center">
      <div className="max-w-lg">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">{t("Cette page n'a pas pu s'afficher.", "This page could not be displayed.")}</h1>
        <p className="mt-3 text-ink-2">{t("Votre travail est gardé. Réessayez ; si cela recommence, écrivez-nous en disant ce que vous faisiez.", "Your work is safe. Try again; if it happens again, write to us and tell us what you were doing.")}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper">{t("Réessayer", "Try again")}</button>
          <Link href="/studio" className="inline-flex h-11 items-center rounded-full border border-line bg-card px-5 text-sm font-medium hover:border-ink">{t("Mes projets", "My projects")}</Link>
          <Link href="/contact" className="inline-flex h-11 items-center rounded-full border border-line bg-card px-5 text-sm font-medium hover:border-ink">{t("Nous écrire", "Write to us")}</Link>
        </div>
        {error.digest && <p className="mt-6 text-xs text-muted">{t("Repère à nous donner\u00a0:", "Reference to give us:")} {error.digest}</p>}
      </div>
    </main>
  );
}
