export const setTimeout = (ms: number, v?: any) => new Promise((r) => globalThis.setTimeout(() => r(v), ms)); export default { setTimeout };
