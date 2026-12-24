// Ce qui parle au dehors (programmes, réseau, fournisseurs) : absent de la visite, et il le dit.
const refus = (..._a: any[]): any => { throw new Error("Cette action se fait dans le vrai Studio, pas dans la visite."); };
class Absent { constructor() { /* gardé, jamais appelé */ } }
const v: any = new Proxy(function () {}, { get: (_t, k) => (k === "prototype" ? {} : k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : v), apply: refus, construct: () => v });
export default v;
export const isIPv4 = (x: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(x), isIPv6 = (x: string) => /:/.test(x) && /^[0-9a-f:.]+$/i.test(x), isIP = (x: string) => (isIPv4(x) ? 4 : isIPv6(x) ? 6 : 0);
export class Agent extends Absent {}
export class EnvHttpProxyAgent extends Absent {}
export class Resolver extends Absent {}
export const execFile = refus;
export const execFileSync = refus;
export const spawn = refus;
export const spawnSync = refus;
export const toFile = refus;
export const notFound = refus;
export const redirect = refus;
export const useRouter = refus;
export const usePathname = refus;
export const useSearchParams = refus;
export const useParams = refus;
export const zodOutputFormat = refus, transformJSONSchema = refus;
