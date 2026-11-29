import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { z } from "zod";

describe("ce que SINA lit n'est jamais coupé, et les mots du client jamais raccourcis en silence", () => {
  it("plan des publications : les messages d'erreur restent entiers dans les notes lues par SINA", () => {
    const src = fs.readFileSync("src/lib/syna-agent/posts-plan.ts", "utf8");
    expect(src).not.toMatch(/message\.slice\(0, 120\)/);
    for (const n of ["plan non jugé", "reprise non faite", "reprise non relue"]) expect(src).toContain(`notes.push(\`${n} (\${(e as Error).message})\`)`);
  });

  it("une demande du client plus longue que la limite : SINA doit lui dire qu'elle est trop longue, sans la raccourcir elle-même", async () => {
    const { argumentsInvalides } = await import("@/lib/syna-agent/loop");
    const { getTool } = await import("@/lib/syna-agent/registry");
    const t = getTool("posts.plan")!;
    const r = t.args.safeParse({ redo: "mot ".repeat(500) });
    expect(r.success).toBe(false);
    const msg = argumentsInvalides(r.success ? [] : r.error.issues);
    expect(msg).toMatch(/Texte trop long \(redo\)/);
    expect(msg).toMatch(/ne raccourcis JAMAIS ses mots toi-même/);
    expect(msg).toMatch(/demande-lui de la resserrer avec ses mots/);
    // Une autre erreur d'argument ne porte pas cette consigne.
    const autre = z.object({ n: z.number() }).safeParse({ n: "x" });
    expect(argumentsInvalides(autre.success ? [] : autre.error.issues)).not.toMatch(/trop long/);
  });

  it("la boucle de SINA passe bien par ce message", () => {
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toMatch(/summary: argumentsInvalides\(parsed\.error\.issues\)/);
  });
});
