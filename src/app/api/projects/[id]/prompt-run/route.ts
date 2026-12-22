import { z } from "zod";
import { randomUUID } from "node:crypto";
import { stableKey } from "@/lib/ai/keys";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { fillPrompt } from "@/lib/prompts-library";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { promptVars } from "@/lib/prompt-vars";
import { assertAiAllowed, runForUser } from "@/lib/ai/access";
import { llmConfigured, llmText } from "@/lib/ai/llm";
import { projectContext } from "@/lib/ai/context";
import { charter } from "@/lib/ai/prompts";
import { contentLang, L } from "@/lib/i18n-server";
import { lintClaims } from "@/lib/ai/tasks";
import { promptRunLimit, rateCount, rateHit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Exécute un prompt de la bibliothèque avec l'IA, sur le projet actif : le prompt est complété avec le projet,
 * puis l'IA y répond (positionnement, noms, scripts, campagnes…). La réponse s'affiche dans l'onglet Prompts.
 * Réservé aux forfaits (la découverte gratuite n'appelle jamais l'IA).
 */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const b = await body(req, z.object({ body: z.string().min(10).max(12000) }));
  const prompt = fillPrompt(b.body, promptVars(p));
  const requestId = randomUUID();
  // Limite par compte et par heure (réglable en un seul endroit : promptRunLimit).
  const limit = promptRunLimit();
  const rateKey = `prompt-run:${user.id}`;
  if (rateCount(rateKey, limit.windowMs) >= limit.max) {
    throw new HttpError(429, L(`Vous avez lancé ${limit.max} modèles de demande avec l'IA dans l'heure : réessayez un peu plus tard.`, `You've run ${limit.max} request templates with AI in the last hour: try again a little later.`));
  }
  const answer = await runForUser(user.id, async () => {
    if (!llmConfigured()) {
      throw new HttpError(402, L("Lancer cette demande utilise l'IA : c'est compris dans les forfaits. En découverte gratuite, copiez-la dans votre propre assistant IA.", "Running this request uses AI: it's included in the plans. In the free discovery, copy it into your own AI assistant."));
    }
    assertAiAllowed(user.id, p.id);
    // Le clic natif ne fournit pas de devis serveur lié au prompt et au contexte, ni de reçu rejouable.
    throw new HttpError(409, L("Regardez le coût de cette demande et confirmez-le avant de la lancer. Compléter, copier et modifier vos demandes reste gratuit.", "Look at the cost of this request and confirm it before running it. Completing, copying and editing your requests stays free."), "prompt_run_consent_unavailable");
    rateHit(rateKey);
    return llmText({
      task: "copywriting",
      userId: user.id,
      projectId: p.id,
      system: `${charter(contentLang())}

Rôle : directeur de création et stratège e-commerce qui exécute la demande du client sur SON projet.
- Réponds directement à la demande, de façon concrète et prête à l'emploi (propositions, textes, scripts, plans), structurée avec des titres courts.
- Appuie-toi uniquement sur le contexte du projet et sur les informations de la demande ; n'invente aucun fait, chiffre, avis, label ou promesse. Ce qui manque s'écrit « [À compléter : …] ».
- Termine par une ligne « Où l'utiliser dans le studio : … » qui dit dans quel onglet et quel champ reporter le résultat.`,
      context: projectContext(p),
      prompt,
      maxTokens: 6000,
      // Clé stable de cette demande (trace des coûts ; pas de double débit si la demande est rejouée).
      usageKey: stableKey("prompt-run", p.id, requestId),
      promptKey: "prompt-run",
    });
  }, "normal", p.id);
  // Affirmations à vérifier (label, garantie, chiffre, prix non confirmés…) : signalées au client, jamais cachées.
  const claims = lintClaims(answer, p);
  return ok({ prompt, answer, claims });
});
