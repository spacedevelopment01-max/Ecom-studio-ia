import { z } from "zod";
import { getProduct, updateProduct, type StudioProduct } from "../../products/catalog";
import { loadProject, saveBrand, saveServices, type Project } from "../../projects";
import type { Brand, ServiceItem } from "../../project-types";
import { L } from "../../i18n-server";
import { sommeDite } from "./dire";
import { change, key, requireThat, display, rows, media, usable, hash, type Restore, type Target } from "./core";
import { fileMetadataFingerprint } from "../../library-local-change";
import { run } from "../../db";
import { sanitizeBlogHtml } from "../../engine/blog";

const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const roleNames: Record<string, string> = {
  primary: "Principale",
  secondary: "Secondaire",
  accent: "Accent",
  light: "Clair",
  dark: "Foncé",
};
const font = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[\p{L}\p{M}\d ._-]+$/u);
export const identityEdits = [
  z
    .object({
      kind: z.literal("brand"),
      field: z.enum(["positioning", "tagline", "name", "voice", "audience"]),
      text: z.string().trim().min(1).max(600),
    })
    .strict(),
  z
    .object({
      kind: z.literal("palette"),
      colors: z.object({ primary: color, secondary: color, accent: color, light: color, dark: color }).partial().strict(),
    })
    .strict(),
  z.object({ kind: z.literal("fonts"), heading: font, body: font }).strict(),
  z.object({ kind: z.literal("logo"), assetId: key, markAssetId: key.optional() }).strict(),
] as const;
const identity = z.discriminatedUnion("kind", identityEdits);
const labels = {
  name: "Nom",
  tagline: "Signature",
  logo: "Logo",
  fonts: "Polices",
  palette: "Couleurs",
  positioning: "Positionnement",
  voice: "Ton",
  audience: "Clientèle",
};
type Fragment = Partial<Brand>;
export function identityTarget(p: Project, e: z.infer<typeof identity>, restore?: Restore): Target {
  const field = e.kind === "brand" ? e.field : e.kind;
  function read() {
    const cur = loadProject(p.id),
      b = cur.brand;
    requireThat(b, L("Il faut d’abord une marque.", "A brand is required first."));
    requireThat(
      !b.validated?.includes(field) &&
        !(field === "name" && b.nameStatus === "validated") &&
        !(field === "logo" && b.logo?.status === "validated"),
      L(
        "Ce choix est déjà validé. Demande une nouvelle validation dédiée.",
        "This choice is locked. Ask for a separate validation.",
      ) +
        " " +
        labels[field],
    );
    let value: Fragment;
    switch (field) {
      case "name":
        value = { name: b.name, nameStatus: b.nameStatus };
        break;
      case "voice":
        value = { tone: b.tone };
        break;
      case "palette":
        value = { palette: b.palette, paletteMode: b.paletteMode, clientPalette: b.clientPalette };
        break;
      default:
        value = { [field]: b[field] };
    }
    return { value, guard: [cur.name === b.name ? null : cur.name, b.validated, field === "logo" ? assets(value) : null] };
  }
  function assets(v: Fragment) {
    return [v.logo?.assetId, v.logo?.markAssetId]
      .filter((x): x is string => !!x)
      .map((id) => fileMetadataFingerprint(media(p, id, "logo")));
  }
  function show(v: Fragment) {
    if (field === "logo")
      return (
        [v.logo?.assetId, v.logo?.markAssetId]
          .filter((x): x is string => !!x)
          .map((id) => media(p, id, "logo").name)
          .join(" / ") || "—"
      );
    if (field === "palette")
      return Object.entries(v.palette ?? {})
        .map(([k, c]) => (roleNames[k] ?? k) + " " + c)
        .join(" · ");
    if (field === "fonts") return [v.fonts?.heading, v.fonts?.body].join(" / ");
    return display(field === "voice" ? v.tone?.voice : v[field]);
  }
  const before = read().value;
  const next = (): Fragment => {
    switch (e.kind) {
      case "brand":
        if (e.field === "voice") return { tone: { ...p.brand!.tone, voice: e.text } };
        if (e.field === "name") return { name: z.string().max(80).parse(e.text), nameStatus: "provided" };
        if (e.field === "tagline") return { tagline: z.string().max(160).parse(e.text) };
        return { [e.field]: e.text };
      case "palette": {
        const palette = { ...p.brand!.palette, ...e.colors };
        return { palette, paletteMode: "client", clientPalette: palette };
      }
      case "fonts":
        return { fonts: { heading: e.heading, body: e.body } };
      case "logo":
        return { logo: { assetId: e.assetId, markAssetId: e.markAssetId, concept: "", status: "provided" } };
    }
  };
  const dest = restore ? (restore.previous as Fragment) : next();
  if (field === "logo") {
    for (const id of [dest.logo?.assetId, dest.logo?.markAssetId]) if (id) usable(p, id, "logo");
    requireThat(before.logo?.assetId !== dest.logo?.assetId || before.logo?.markAssetId !== dest.logo?.markAssetId);
  }
  if (field === "palette")
    requireThat(Object.keys(e.kind === "palette" ? e.colors : {}).length && hash(before.palette) !== hash(dest.palette));
  requireThat(
    field !== "name" || p.name === p.brand!.name,
    L("Le projet et la marque ont des noms différents. Renomme-les séparément.", "Rename the project and brand separately."),
  );
  return change<Fragment>({
    key: "brand:" + field,
    source: "brand.save",
    module: "marque",
    label: labels[field],
    restore,
    before,
    next,
    read,
    show,
    swatches: field === "palette" ? [Object.values(before.palette ?? {}), Object.values(dest.palette ?? {})] : undefined,
    logos: field === "logo" ? [before.logo?.assetId ?? null, dest.logo?.assetId ?? null] : undefined,
    dependencies: [assets(dest), p.brand, p.name],
    write(value) {
      const cur = loadProject(p.id);
      requireThat(cur.brand);
      const b = { ...cur.brand };
      if (field === "palette") {
        delete b.clientPalette;
        delete b.paletteMode;
      }
      if (field === "logo" && !value.logo) Reflect.deleteProperty(b, "logo");
      if (field === "voice" && !value.tone) Reflect.deleteProperty(b, "tone");
      Object.assign(b, value);
      saveBrand(p.id, b);
      // saveBrand synchronise le titre du projet. Une retouche du ton, des couleurs, etc. ne doit jamais le renommer.
      if (field !== "name" && cur.name !== b.name) run("UPDATE projects SET name=? WHERE id=?", cur.name, p.id);
    },
  });
}
export const productEdit = z
  .object({
    kind: z.literal("product"),
    productId: key,
    title: z.string().trim().min(1).max(160).optional(),
    descriptionHtml: z.string().max(12000).optional(),
    seoTitle: z.string().trim().max(70).optional(),
    seoDescription: z.string().trim().max(320).optional(),
  })
  .strict();
export function productTarget(p: Project, e: z.infer<typeof productEdit>, restore?: Restore) {
  const r = getProduct(p.id, e.productId);
  requireThat(r.status !== "archived");
  const read = () => {
    const cur = getProduct(p.id, r.id),
      { title, description_html, seo } = cur.data;
    return { value: { title, description_html, seo }, guard: [cur.handle, cur.status] };
  };
  const before = read().value;
  return change({
    key: "product:" + r.id,
    source: "catalogue.update",
    module: "catalogue",
    label: r.data.title,
    restore,
    before,
    read,
    dependencies: r,
    next: () => ({
      title: e.title ?? before.title,
      description_html: e.descriptionHtml == null ? before.description_html : sanitizeBlogHtml(e.descriptionHtml),
      seo: { title: e.seoTitle ?? before.seo.title, description: e.seoDescription ?? before.seo.description },
    }),
    describe: (a, b) =>
      rows([
        ["Nom", a.title, b.title],
        ["Description", a.description_html, b.description_html],
        ["Titre SEO", a.seo.title, b.seo.title],
        ["Description SEO", a.seo.description, b.seo.description],
      ]),
    write(v) {
      updateProduct(p.id, r.id, { ...v, version: getProduct(p.id, r.id).version });
    },
  });
}
export const priceEdit = z
  .object({
    kind: z.literal("price"),
    productId: key,
    variantIds: z.array(key).min(1).max(100).optional(),
    percent: z.number().min(-100).max(1000).multipleOf(0.01).optional(),
    price: z.number().min(0).max(1000000).multipleOf(0.01).optional(),
  })
  .strict();
const prices = (p: StudioProduct) => ({
  price: p.data.price,
  variants: p.variants.map((v) => ({ id: v.id, options: v.options, price: v.price })),
});
export function priceTarget(p: Project, e: z.infer<typeof priceEdit>, restore?: Restore) {
  const r = getProduct(p.id, e.productId);
  requireThat(
    r.status !== "archived" && (e.price === undefined) !== (e.percent === undefined),
    L(
      "Choisis un produit actif ou brouillon et indique un prix ou un pourcentage.",
      "Pick a non-archived product and give either a price or a percentage.",
    ),
  );
  const selected = new Set(e.variantIds);
  requireThat(
    !e.variantIds || (selected.size === e.variantIds.length && e.variantIds.every((id) => r.variants.some((v) => v.id === id))),
    L("Vérifie les identifiants des variantes.", "Check the variant IDs."),
  );
  const read = () => {
    const cur = getProduct(p.id, r.id);
    return {
      value: prices(cur),
      guard: [cur.handle, cur.status, cur.data.currency, cur.data.compareAt, cur.variants.map((v) => v.compareAt)],
    };
  };
  const money = (n: number | null) => (n == null ? L("aucun", "none") : sommeDite(n, r.data.currency));
  const before = prices(r);
  const adjust = (price: number | null, variant: boolean) => {
    if (e.price !== undefined) return variant && price == null ? null : Math.round(e.price * 100);
    if (price == null) return null;
    return Math.round((price * (10000 + Math.round(e.percent! * 100))) / 10000);
  };
  return change({
    key: "price:" + r.id,
    source: "catalogue.update",
    module: "catalogue",
    label: L(`Prix de « ${r.data.title} »`, `Price of “${r.data.title}”`),
    restore,
    before,
    read,
    dependencies: r,
    next: () => ({
      price: selected.size ? before.price : adjust(before.price, false),
      variants: before.variants.map((v) => {
        if (selected.size && !selected.has(v.id)) return v;
        if (selected.size)
          requireThat(
            e.price !== undefined || v.price != null || before.price != null,
            L("Variante sans prix de départ.", "Variant without a starting price."),
          );
        return { ...v, price: selected.size ? adjust(v.price ?? before.price, false) : adjust(v.price, true) };
      }),
    }),
    validate(v) {
      requireThat(v.variants.length === before.variants.length && v.variants.every((x, i) => x.id === before.variants[i].id));
      requireThat([v.price, ...v.variants.map((x) => x.price)].every((n) => n == null || (n >= 0 && n <= 100000000)));
      requireThat(
        ![r.data, ...r.variants].some((x) => x.compareAt != null),
        L("Vérifie séparément le prix barré avant ce changement.", "Check the reference price separately first."),
      );
    },
    describe(a, b) {
      const list: [string, string, string][] = [["Prix", money(a.price), money(b.price)]];
      a.variants.forEach((v, i) => {
        if (v.price != null || b.variants[i].price != null)
          list.push([
            v.options.join(" / ") || "Variante",
            v.price == null ? L("hérité", "inherited") + " " + money(a.price) : money(v.price),
            b.variants[i].price == null ? L("hérité", "inherited") + " " + money(b.price) : money(b.variants[i].price),
          ]);
      });
      return rows(list);
    },
    write(v) {
      updateProduct(p.id, r.id, {
        version: getProduct(p.id, r.id).version,
        price: v.price,
        variants: v.variants.map(({ options, price }) => ({ options, price })),
      });
    },
  });
}
export const serviceEdit = z
  .object({
    kind: z.literal("service"),
    serviceId: key,
    description: z.string().max(1000).optional(),
    price: z.string().max(60).optional(),
    duration: z.string().max(60).optional(),
  })
  .strict();
export function serviceTarget(p: Project, e: z.infer<typeof serviceEdit>, restore?: Restore) {
  function find(project: Project) {
    const found = project.services.services.filter((x) => x.key === e.serviceId);
    requireThat(project.business === "services" && found.length === 1);
    return found[0];
  }
  const row = find(p);
  function read() {
    const cur = find(loadProject(p.id));
    const { description, price, duration } = cur;
    return { value: { description, price, duration }, guard: cur };
  }
  const before = read().value;
  const { kind, serviceId, ...fields } = e;
  return change({
    key: "service:" + serviceId,
    source: "services.profile",
    module: "services",
    label: row.name,
    restore,
    before,
    read,
    dependencies: p.servicesVersion,
    next: () => ({ ...before, ...fields }),
    describe: (a, b) =>
      rows([
        ["Description", a.description, b.description],
        ["Prix", a.price, b.price],
        ["Durée", a.duration, b.duration],
      ]),
    write(value) {
      const fresh = loadProject(p.id),
        old = find(fresh);
      const updated: ServiceItem = { ...old, description: value.description, price: value.price, duration: value.duration };
      saveServices(
        p.id,
        { ...fresh.services, services: fresh.services.services.map((s) => (s.key === serviceId ? updated : s)) },
        fresh.servicesVersion,
      );
    },
  });
}
