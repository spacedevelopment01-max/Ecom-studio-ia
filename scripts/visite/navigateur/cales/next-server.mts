export class NextResponse extends Response {
  cookies = { set() {}, get() { return undefined; }, delete() {}, getAll() { return []; } };
  static json(v: unknown, o: ResponseInit = {}) { const h = new Headers(o.headers); if (!h.has("content-type")) h.set("content-type", "application/json"); return new NextResponse(JSON.stringify(v), { ...o, headers: h }); }
  static redirect(u: string | URL, s: any = 307) { return new NextResponse(null, { status: typeof s === "number" ? s : s.status ?? 307, headers: { location: String(u) } }); }
  static next() { return new NextResponse(null); }
}
export const NextRequest = Request; export const after = (f: any) => { void Promise.resolve().then(typeof f === "function" ? f : () => f).catch(() => {}); };
