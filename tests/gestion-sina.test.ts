import { expect, it, vi } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { id } from "@/lib/db";
import { initial } from "@/lib/gestion/marges";
import { modifier } from "@/lib/gestion/store";
import { runWithLang } from "@/lib/i18n-server";

it("SINA répond dans le fil du projet à partir de la dernière simulation, sans modèle ni crédit", async () => {
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { runAgent, submitMessage } = await import("@/lib/syna-agent/loop");
  const { lastMessages } = await import("@/lib/syna-agent/store");
  const { budgetState } = await import("@/lib/syna-agent/budget");
  const user = await account(),
    pid = project(user) as string,
    cid = threadFor(user, pid);
  const reason = vi.fn(async () => ({ message: "Appel inattendu", actions: [], done: true }));
  const question = async (text: string) => {
    const r = submitMessage(user, cid, { text, requestId: id() });
    await runWithLang({ ui: "fr", content: "fr" }, () => runAgent(r.id, r.job_id!, { reason }));
    const message = lastMessages(cid, 5).findLast((m) => m.role === "assistant")!.content;
    expect(message).toMatchObject({ local: true, actions: [], done: true });
    return message.message;
  };
  expect(await question("Quelle est ma marge ?")).toContain("Enregistre une simulation");
  modifier(pid, {
    op: "marge",
    id: id(),
    version: 0,
    valeur: { ...initial, nom: "Série d’essai", prix: 12000, achat: 5000, publicite: 1300 },
  });
  expect(await question("Quelle est ma marge ?")).toContain("37,00");
  expect(await question("Quel est mon budget publicitaire maximal ?")).toContain("50,00");
  expect(await question("Combien me reste-t-il à encaisser ?")).toContain("0,00");
  expect(await question("What is my margin?")).toContain("37.00");
  expect(reason).not.toHaveBeenCalled();
  expect(budgetState(user.id, pid, cid).spentMicro).toBe(0);
});
