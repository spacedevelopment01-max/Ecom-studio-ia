import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { safeNextPath } from "@/lib/safe-path";
import { currentUser } from "@/lib/auth";
import { ToastProvider } from "@/components/ui";
import { ApparenceDuCompte } from "@/components/apparence";
import { PreviewBridge } from "@/components/studio/preview-bridge";
import { readSynaPrefs } from "@/lib/syna-ui/prefs-store";

export const metadata = { title: "Studio" };
export const dynamic = "force-dynamic";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  // Sans session : retour à la page demandée après la connexion (chemin interne uniquement).
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(safeNextPath((await headers()).get("x-ecs-path")))}`);
  const { appearance, textSize, accent } = readSynaPrefs(user.id).account;
  return <ToastProvider><ApparenceDuCompte choix={appearance ?? null} texte={textSize} bleu={accent} /><PreviewBridge />{children}</ToastProvider>;
}
