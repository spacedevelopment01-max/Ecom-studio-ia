/** Choisir une photo (22 décembre 2026) : les siennes d'abord, les fichiers de la marque à la fin ; jamais mêlés dans le même tas. */
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "", useSearchParams: () => new URLSearchParams() }));

it("range chaque fichier dans sa famille", async () => {
  const { familleDuFichier: f } = await import("@/components/studio/common");
  expect(f({ kind: "image", role: "lifestyle", origin: "upload" })).toBe("photos");
  expect(f({ kind: "image", role: "original", origin: "site" })).toBe("photos");
  expect(f({ kind: "image", role: null, origin: "import" })).toBe("photos");
  expect(f({ kind: "image", role: "scene", origin: "generated" })).toBe("creees");
  expect(f({ kind: "video", role: "clip", origin: "upload" })).toBe("videos");
  for (const role of ["logo", "logo-white", "brand-board", "brand-book-page", "favicon-512", "social-avatar"]) expect(f({ kind: "image", role, origin: "generated" })).toBe("marque");
  expect(f({ kind: "logo", role: "logo-svg", origin: "generated" })).toBe("marque");
});
