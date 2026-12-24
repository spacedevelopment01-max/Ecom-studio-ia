// better-sqlite3, joué par sql.js (SQLite dans la page). Même façon de parler : prepare().run/get/all, transaction(), pragma(), function().
declare const globalThis: any;
const valeur = (v: any) => (v === undefined ? null : typeof v === "boolean" ? (() => { throw new TypeError("SQLite3 can only bind numbers, strings, bigints, buffers, and null"); })() : typeof v === "bigint" ? Number(v) : v);
class Statement {
  private _pluck = false; private _raw = false; reader: boolean;
  constructor(private base: Database, private sql: string) { this.reader = /^\s*(select|with|pragma|values|explain)\b/i.test(sql) || /\breturning\b/i.test(sql); }
  private ouvrir(p: any[]) {
    const st = this.base.prepa(this.sql); st.reset();
    if (p.length === 1 && Array.isArray(p[0])) p = p[0];
    if (p.length === 1 && p[0] && typeof p[0] === "object" && !(p[0] instanceof Uint8Array)) { const o: any = {}; for (const m of new Set(this.sql.match(/[@:$][A-Za-z_]\w*/g) ?? [])) { const k = m.slice(1); if (k in p[0]) o[m] = valeur(p[0][k]); } st.bind(o); }
    else if (p.length) st.bind(p.map(valeur));
    return st;
  }
  private ligne(st: any) { const v = st.get().map((x: any) => (x instanceof Uint8Array ? globalThis.Buffer.from(x) : x)); if (this._pluck) return v[0]; if (this._raw) return v; const o: any = {}, n = st.getColumnNames(); for (let i = 0; i < n.length; i++) o[n[i]] = v[i]; return o; }
  run(...p: any[]) { const st = this.ouvrir(p); try { while (st.step()) { /* une écriture qui rend des lignes */ } } finally { st.reset(); } const changes = this.base.raw.getRowsModified(); this.base.touche(); return { changes, lastInsertRowid: this.base.dernier() }; }
  get(...p: any[]) { const st = this.ouvrir(p); try { return st.step() ? this.ligne(st) : undefined; } finally { st.reset(); if (!/^\s*(select|with|pragma)/i.test(this.sql)) this.base.touche(); } }
  all(...p: any[]) { const st = this.ouvrir(p), l: any[] = []; try { while (st.step()) l.push(this.ligne(st)); return l; } finally { st.reset(); if (!/^\s*(select|with|pragma)/i.test(this.sql)) this.base.touche(); } }
  *iterate(...p: any[]) { yield* this.all(...p); }
  pluck(o = true) { this._pluck = o; return this; }
  raw(o = true) { this._raw = o; return this; }
  bind() { return this; }
  columns() { return this.base.prepa(this.sql).getColumnNames().map((name: string) => ({ name })); }
}
export default class Database {
  raw: any; name: string; open = true; private profondeur = 0; private fonctions = new Map<string, any>(); private cache = new Map<string, any>();
  /** Une instruction se prépare une fois ; chaque lecture prend toutes ses lignes et la remet à zéro : la réutiliser est sûr. */
  prepa(sql: string) { let st = this.cache.get(sql); if (!st) { if (this.cache.size > 1500) { for (const x of this.cache.values()) x.free(); this.cache.clear(); } this.cache.set(sql, (st = this.raw.prepare(sql))); } return st; }
  constructor(name: string) { this.name = name; this.raw = globalThis.__baseSql; if (!this.raw) throw new Error("base pas encore ouverte"); }
  get inTransaction() { return this.profondeur > 0; }
  touche() { globalThis.__baseTouchee?.(); }
  dernier() { return this.raw.exec("select last_insert_rowid()")[0].values[0][0]; }
  prepare(sql: string) { return new Statement(this, sql); }
  exec(sql: string) { this.raw.exec(sql); this.touche(); return this; }
  pragma(s: string, o: { simple?: boolean } = {}) { const r = this.raw.exec("PRAGMA " + s)[0]; if (!r) return o.simple ? undefined : []; return o.simple ? r.values[0]?.[0] : r.values.map((v: any[]) => Object.fromEntries(r.columns.map((c: string, i: number) => [c, v[i]]))); }
  function(name: string, a: any, b?: any) { this.fonctions.set(name, b ?? a); this.raw.create_function(name, b ?? a); globalThis.__reposer = () => { this.cache.clear(); for (const [k, f] of this.fonctions) this.raw.create_function(k, f); this.raw.exec("PRAGMA foreign_keys = ON"); }; return this; }
  aggregate() { return this; }
  transaction(fn: (...a: any[]) => any) {
    const lancer = (mode: string) => (...a: any[]) => {
      const dedans = this.profondeur > 0, n = `sp${this.profondeur}`; this.raw.exec(dedans ? `SAVEPOINT ${n}` : `BEGIN ${mode}`); this.profondeur++;
      try { const r = fn(...a); this.raw.exec(dedans ? `RELEASE ${n}` : "COMMIT"); return r; }
      catch (e) { try { this.raw.exec(dedans ? `ROLLBACK TO ${n}; RELEASE ${n}` : "ROLLBACK"); } catch { /* déjà défaite */ } throw e; }
      finally { this.profondeur--; this.touche(); }
    };
    return Object.assign(lancer("DEFERRED"), { deferred: lancer("DEFERRED"), immediate: lancer("IMMEDIATE"), exclusive: lancer("EXCLUSIVE") });
  }
  /** Toute une demande de la visite tient dans une transaction : refusée, elle ne laisse rien. */
  debut() { this.raw.exec("BEGIN"); this.profondeur = 1; }
  fin(garder: boolean) { this.profondeur = 0; this.raw.exec(garder ? "COMMIT" : "ROLLBACK"); this.touche(); }
  backup() { return Promise.reject(new Error("pas de copie ici")); }
  close() { this.open = false; }
}
