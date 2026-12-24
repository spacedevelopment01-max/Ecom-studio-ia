import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LangProvider } from "@/components/i18n";
import { BullesDuNavigateur } from "@/components/bulles-du-navigateur";
import { serverLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";
import { IntroSplash } from "@/components/intro/intro-splash";
import { appUrl } from "@/lib/settings";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import { studioCodespaceUrl } from "@/lib/codespace";
import { codespaceProof } from "@/lib/codespace-request";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await serverLang();
  return {
    // Adresse du site : liens complets pour Google et les aperçus de partage (réseaux sociaux, messageries).
    metadataBase: new URL(appUrl()),
    title: { default: pick(lang, "E-COM STUDIO IA · du produit à la boutique", "E-COM STUDIO IA · from product to store"), template: "%s · E-COM STUDIO IA" },
    description: pick(
      lang,
      "Une photo ou un lien suffit : l'IA construit la marque, la boutique en ligne, les images, les vidéos et le calendrier de publications. Vous gardez la main à chaque étape.",
      "A photo or a link is all it takes: AI builds the brand, the online store, the images, the videos and the posting calendar. You stay in control at every step.",
    ),
    icons: { icon: "/favicon.svg" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F7FC" },
    { media: "(prefers-color-scheme: dark)", color: "#070B17" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Thème, taille du texte et bleu d'accent mémorisés, posés avant l'affichage (pas de flash), avec l'exception du projet ouvert s'il en a une (src/components/apparence.ts) ; classe « js » : les apparitions animées de l'accueil ne masquent
// du contenu que si JavaScript s'exécute (sans lui, tout reste visible).
const themeScript = `(function(){var r=document.documentElement;r.classList.add('js');try{var p=location.pathname.split('/'),s=p[1]==='studio',t=(s&&p[2]&&localStorage.getItem('ecs-theme:'+p[2]))||localStorage.getItem('ecs-theme');if(t==='light'||t==='dark')r.dataset.theme=t;if(s){var g=function(k){return (p[2]&&localStorage.getItem(k+':'+p[2]))||localStorage.getItem(k)},b=g('ecs-bleu');if(g('ecs-texte')==='large')r.dataset.texte='large';if(b==='cobalt'||b==='prusse')r.dataset.bleu=b;}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await serverLang();
  const origin = studioCodespaceUrl();
  const proof = origin ? codespaceProof(origin, (await cookies()).get(SESSION_COOKIE)?.value) : null;
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        {origin && proof && <meta name="ecs-codespace" data-origin={origin} content={proof} />}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preload" href="/fonts/bricolage.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body className="min-h-dvh">
        <IntroSplash />
        <LangProvider initial={lang}><BullesDuNavigateur />{children}</LangProvider>
      </body>
    </html>
  );
}
