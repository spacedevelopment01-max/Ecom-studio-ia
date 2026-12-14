import { studioCodespaceUrl } from "@/lib/codespace";
import { emptyStudio, localStudioDatabase, setupFormProof } from "@/lib/codespace-access";
import { mailConfigured } from "@/lib/mail";
import { cookies } from "next/headers";
import { ideaCookie, newProjectPath, visitorIdea } from "@/lib/syna-agent/idee";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeNextPath } from "@/lib/safe-path";
import { currentUser } from "@/lib/auth";
import { pick } from "@/lib/i18n";
import { serverLang } from "@/lib/i18n-server";
import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
/** Photo de la démonstration ONDE (kit privé, hors dépôt) : seulement si le fichier est installé. */
const authBackground = () => (fs.existsSync(path.join(process.cwd(), "public", "demo", "onde", "07-scene-salon.webp")) ? "/demo/onde/07-scene-salon.webp" : null);

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(await serverLang(), "Connexion", "Sign in") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const idea = q.idee ? visitorIdea(q.idee, (await cookies()).get(ideaCookie)?.value) : undefined;
  const next = safeNextPath(typeof q.suite === "string" ? q.suite : null, idea ? newProjectPath : "/studio");
  const origin = studioCodespaceUrl();
  const user = await currentUser();
  // Un lien explicite vers l'autre espace permet de changer de compte dans le même navigateur.
  // Seule une nouvelle connexion réussie remplacera la session actuelle.
  const changeAccount = origin && user && ((q.suite === "/admin" && user.role !== "admin") ||
    (q.suite === "/studio" && user.role === "admin"));
  if (user && !changeAccount) redirect(next);
  const privateLogin = origin && !mailConfigured()
    ? (!process.env.ADMIN_EMAIL?.trim() && localStudioDatabase() && emptyStudio() ? "new" : "existing")
    : undefined;
  const privateProof = privateLogin === "new" && origin ? setupFormProof(origin) : undefined;
  return <AuthForm privateLogin={privateLogin} privateProof={privateProof} idea={idea} background={authBackground()} mode="login" next={next} />;
}
