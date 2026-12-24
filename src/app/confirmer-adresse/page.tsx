import type { Metadata } from "next";
import { ConfirmerAdresse } from "@/components/mes-informations";
import { lienValable } from "@/lib/adresse-du-compte";
import { pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(await serverLang(), "Confirmer votre adresse", "Confirm your address"), robots: { index: false }, referrer: "no-referrer" };
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, jeton = typeof q.jeton === "string" ? q.jeton : "";
  return <ConfirmerAdresse jeton={jeton} valable={lienValable(jeton)} />;
}
