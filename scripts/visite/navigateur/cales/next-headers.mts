declare const globalThis: any;
export async function cookies() { const c = globalThis.__temoins as Map<string, string>; return { get: (n: string) => (c.has(n) ? { name: n, value: c.get(n)! } : undefined), getAll: () => [...c].map(([name, value]) => ({ name, value })), has: (n: string) => c.has(n), set: (n: any, v?: any) => void c.set(typeof n === "string" ? n : n.name, typeof n === "string" ? v : n.value), delete: (n: string) => void c.delete(n), toString: () => [...c].map(([a, b]) => `${a}=${b}`).join("; ") }; }
export async function headers() { return new Headers(globalThis.__entetes ?? {}); }
export async function draftMode() { return { isEnabled: false }; }
