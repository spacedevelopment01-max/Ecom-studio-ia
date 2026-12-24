"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, Button, cx, Field, Input, Logo, ThemeToggle } from "./ui";
import { LangSwitch, useLang, useT } from "./i18n";
import { formatEur } from "./billing-client";
import { monthlyEquivalent, PLANS, type Billing, type PlanId } from "@/lib/plans";
import { safeNextPath } from "@/lib/safe-path";
import { PrivateAccess } from "./private-access";
import { CielFond } from "./studio/ciel/ciel-fond";

/** `plan` : forfait choisi sur la page d'accueil (inscription) ; après l'inscription, direction Mon compte pour le paiement. */
/** `next` : page demandée avant la connexion (chemin interne vérifié), où l'on revient ensuite. */
/** `background` : n'est plus montrée ; à côté du formulaire, c'est le ciel du Studio (on entre dans la voie lactée). */
export function AuthForm({ mode, plan, next: nextPath, idea, privateLogin, privateProof, envoiPret = true }: { envoiPret?: boolean; privateProof?: string; privateLogin?: "new" | "existing"; idea?: { id: string; text: string }; mode: "login" | "register"; plan?: { id: PlanId; billing: Billing } | null; next?: string | null; background?: string | null }) {
  const t = useT();
  const { lang } = useLang();
  const afterPlan = plan ? `/studio/compte?plan=${plan.id}&billing=${plan.billing}` : null;
  function switchAccount(path: string) {
    const params = new URLSearchParams();
    const next = afterPlan ?? nextPath;
    if (next && next !== "/studio") params.set("suite", next);
    if (idea) params.set("idee", idea.id);
    return params.size ? path + "?" + params : path;
  }
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [linkReady, setLinkReady] = useState<boolean | null>(null);
  useEffect(() => {
    if (privateLogin !== "existing") return;
    let active = true;
    api("/api/auth/liaison", { body: {} }).then(
      () => { if (active) setLinkReady(true); },
      () => { if (active) setLinkReady(false); },
    );
    return () => { active = false; };
  }, [privateLogin]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await api(`/api/auth/${mode === "login" ? "login" : "register"}`, { body: { ...Object.fromEntries(f), next: afterPlan ?? safeNextPath(nextPath ?? new URLSearchParams(window.location.search).get("suite")) } });
      if (mode === "register") { setConfirmation(true); setLoading(false); return; }
      window.location.assign(afterPlan ?? safeNextPath(nextPath ?? new URLSearchParams(window.location.search).get("suite")));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label={t("E-COM STUDIO IA, accueil", "E-COM STUDIO IA, home")}><Logo /></Link>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-12">
          {privateLogin === "new" && privateProof ? <PrivateAccess proof={privateProof} idea={idea?.text} next={nextPath} /> : <>
          <h1 className="font-display text-4xl font-semibold">{mode === "login" ? t("Bon retour.", "Welcome back.") : t("Créer votre studio.", "Create your studio.")}</h1>
          <p className="mt-2 text-muted">{mode === "login" ? t("Retrouvez vos boutiques, créations et calendriers.", "Get back to your stores, creations and calendars.") : t("Une photo suffira ensuite pour démarrer votre premier projet.", "Then a single photo is all it takes to start your first project.")}</p>
          {privateLogin === "existing" && (
            <p role="status" className="mt-4 text-sm text-muted">
              {linkReady === null ? t("Vérification du lien…", "Checking the link…")
                : !linkReady ? t("Impossible de vérifier le lien privé. Rechargez la page.", "Unable to check the private link. Reload the page.")
                : nextPath === "/admin" ? t("Lien privé vérifié · Administration", "Private link verified · Admin")
                : t("Lien privé vérifié · Studio", "Private link verified · Studio")}
            </p>
          )}
          {plan && (
            <p className="mt-6 rounded-2xl border border-signal/30 bg-signal-soft px-4 py-3 text-sm text-ink">
              {t("Forfait choisi : ", "Chosen plan: ")}
              <strong>{PLANS[plan.id].name[lang]}</strong>
              {" — "}
              {plan.billing === "year"
                ? t(`${formatEur(PLANS[plan.id].price.year, lang)} / an (soit ${formatEur(monthlyEquivalent(plan.id), lang)} / mois)`, `${formatEur(PLANS[plan.id].price.year, lang)} / year (${formatEur(monthlyEquivalent(plan.id), lang)} / month)`)
                : t(`${formatEur(PLANS[plan.id].price.month, lang)} / mois`, `${formatEur(PLANS[plan.id].price.month, lang)} / month`)}
              <span className="mt-1 block text-xs text-ink-2">{t("Vous réglerez juste après la création du compte.", "You'll pay right after creating your account.")}</span>
            </p>
          )}
          {confirmation && (
            <div role="status" className="mt-8 grid gap-4 rounded-2xl border border-line bg-card p-5 text-sm" data-inscription-envoyee>
              <p className="text-base font-medium">{t("Ouvrez votre boîte e-mail", "Open your inbox")}</p>
              <p className="text-ink-2">{t("Si cette adresse peut être inscrite, l’envoi d’un lien valable une heure a été demandé. Vérifiez votre boîte et les indésirables. Si vous avez déjà un compte, connectez-vous.", "If this address can be registered, sending a link valid for one hour has been requested. Check your inbox and spam. If you already have an account, sign in.")}</p>
              <button type="button" onClick={() => setConfirmation(false)} className="justify-self-start font-medium underline underline-offset-4">{t("Corriger mon adresse", "Correct my address")}</button>
            </div>
          )}
          {/* Le formulaire reste là, caché : « Corriger mon adresse » retrouve le nom, l'adresse et l'idée déjà écrits. */}
          <form onSubmit={submit} className={cx("mt-8 gap-4", confirmation ? "hidden" : "grid")}>
            {mode === "register" && (
              <Field label={t("Prénom ou nom", "First name or full name")} htmlFor="name">
                <Input id="name" name="name" autoComplete="name" />
              </Field>
            )}
            {idea && (
              <Field htmlFor="projectIdea" label={t("Votre idée pour SINA", "Your idea for SINA")}
                hint={t("Vous pourrez la modifier avant de l’envoyer à SINA.", "You can edit it before sending it to SINA.")}>
                <Input name="projectIdea" id="projectIdea" defaultValue={idea.text} maxLength={80} />
              </Field>
            )}
            <Field label={t("Adresse e-mail", "Email address")} htmlFor="email">
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </Field>
            <Field label={t("Mot de passe", "Password")} htmlFor="password" hint={mode === "register" ? t("8 caractères au minimum.", "At least 8 characters.") : undefined}>
              <Input id="password" name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </Field>
            {mode === "login" && !privateLogin && (
              <p className="-mt-2 text-right text-sm">
                <Link href="/mot-de-passe-oublie" className="text-ink-2 underline underline-offset-4 hover:text-ink">{t("Mot de passe oublié ?", "Forgot your password?")}</Link>
              </p>
            )}
            {mode === "register" && <p className="text-xs text-muted" data-phrase-ciel>{t("Votre projet aura sa constellation dans le ciel commun du Studio. Les autres clients n'y voient ni son nom, ni ses couleurs, ni son avancement, sauf si vous choisissez vous-même de l'ouvrir aux visites.", "Your project will have its constellation in the Studio's shared sky. Other customers see neither its name, nor its colours, nor its progress, unless you choose to open it to visits yourself.")}</p>}
            {error && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
            {mode === "register" && !envoiPret && <p role="status" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">{t("La création de compte n'est pas encore ouverte ici : l'envoi des e-mails de confirmation n'est pas réglé. ", "Account creation isn't open here yet: confirmation emails aren't set up. ")}<Link href="/contact" className="underline">{t("Écrivez-nous", "Write to us")}</Link>.</p>}
            <Button type="submit" size="lg" loading={loading} disabled={mode === "register" && !envoiPret}>
              {mode === "login" ? t("Se connecter", "Sign in") : t("Créer mon compte", "Create my account")}
            </Button>
            {mode === "register" && <p className="text-xs text-muted" data-conditions>{t("En créant votre compte, vous acceptez les ", "By creating your account, you accept the ")}<Link href="/conditions" target="_blank" className="underline underline-offset-2">{t("conditions générales", "terms and conditions")}</Link>{t(". Vos données : ", ". Your data: ")}<Link href="/confidentialite" target="_blank" className="underline underline-offset-2">{t("politique de confidentialité", "privacy policy")}</Link>.</p>}
          </form>
          {!privateLogin && <p className="mt-6 text-sm text-muted">
            {mode === "login" ? (
              <>{t("Pas encore de compte ?", "No account yet?")} <Link href={switchAccount("/inscription")} className="font-medium text-ink underline underline-offset-4">{t("Créer un compte", "Create an account")}</Link></>
            ) : (
              <>{t("Déjà inscrit ?", "Already have an account?")} <Link href={switchAccount("/connexion")} className="font-medium text-ink underline underline-offset-4">{t("Se connecter", "Sign in")}</Link></>
            )}
          </p>}
          </>}
        </div>
      </div>
      {/* On se connecte pour entrer dans la voie lactée : le ciel du Studio, vivant, à côté du formulaire. */}
      <CielFond className="hidden lg:block">
        <p className="ciel-fond-mot">{t("Entrez dans votre ciel.", "Step into your sky.")}<small>{t("Chaque projet y devient une constellation.", "Every project becomes a constellation there.")}</small></p>
      </CielFond>
    </div>
  );
}
