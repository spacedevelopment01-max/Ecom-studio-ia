// Une demande à la fois (entree.ts les met en file) : une seule valeur suffit, remise en place quand la demande finit.
export class AsyncLocalStorage<T> {
  private v: T | undefined;
  getStore() { return this.v; }
  enterWith(v: T) { this.v = v; }
  run<R>(v: T, f: (...a: any[]) => R, ...a: any[]): R { const avant = this.v; this.v = v; let r: any; try { r = f(...a); } catch (e) { this.v = avant; throw e; } if (r && typeof r.then === "function") return r.then((x: any) => { this.v = avant; return x; }, (e: any) => { this.v = avant; throw e; }); this.v = avant; return r; }
  exit<R>(f: () => R): R { return this.run(undefined as T, f); }
  disable() { this.v = undefined; }
}
export class AsyncResource { runInAsyncScope(f: any, t: any, ...a: any[]) { return f.apply(t, a); } static bind(f: any) { return f; } }
export const executionAsyncId = () => 1;
