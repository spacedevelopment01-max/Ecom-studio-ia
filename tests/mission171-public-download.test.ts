/** Transport HTTP local, sauf la simulation DNS qui reste sans connexion. */
import { EventEmitter } from "node:events";
import {it,expect,vi,afterEach} from 'vitest';import http from 'node:http';import dns from 'node:dns/promises';import zlib from 'node:zlib';import {publicDownload} from '@/lib/public-download';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
async function localServer(fn:http.RequestListener){const server=http.createServer(fn);await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));return{server,url:`http://127.0.0.1:${(server.address() as any).port}`,close:()=>new Promise<void>(r=>server.close(()=>r()))};}
it('URL privée et schémas actifs refusés sans contacter le serveur cible',async()=>{let calls=0;const f=await localServer((_q,r)=>{calls++;r.end('LOCAL');});try{for(const url of [f.url,'http://169.254.169.254/latest/meta-data/','http://[::ffff:127.0.0.1]/','file:///private-fixture','data:text/plain,test'])await expect(publicDownload(url)).rejects.toThrow();expect(calls).toBe(0);}finally{await f.close();}});
it('redirection : première réponse locale contrôlée puis adresse privée refusée avant le second transport',async()=>{vi.stubEnv('SITE_IMPORT_ALLOW_LOCAL','1');let calls=0;const f=await localServer((_q,r)=>{calls++;process.env.SITE_IMPORT_ALLOW_LOCAL='0';r.writeHead(302,{location:'http://169.254.169.254/latest/meta-data/'});r.end();});try{await expect(publicDownload(f.url)).rejects.toThrow(/priv|private/);expect(calls).toBe(1);}finally{await f.close();}});
it("DNS : l’adresse devenue privée est refusée par le résolveur transmis au transport", async () => {
  const lookup = vi.spyOn(dns, "lookup")
    .mockResolvedValueOnce([{ address: "8.8.8.8", family: 4 }] as any)
    .mockResolvedValue([{ address: "127.0.0.1", family: 4 }] as any);
  // Un proxy HTTP de l’environnement peut résoudre le domaine à la place du client. Ce double
  // exécute la fonction de résolution réellement reçue par le transport, sans ouvrir de socket.
  const transport = vi.spyOn(http, "request").mockImplementation(((url: URL, options: http.RequestOptions) => {
    expect(url.hostname).toBe("controlled.example.test");
    expect(options.lookup).toBeTypeOf("function");
    const req = new EventEmitter();
    return Object.assign(req, {
      end() {
        options.lookup!(url.hostname, { family: 4 }, (err) => {
          req.emit("error", err || new Error("Adresse privée acceptée"));
        });
      }
    });
  }) as typeof http.request);
  await expect(publicDownload("http://controlled.example.test/fixture")).rejects.toMatchObject({ code: "EPRIVATEADDR" });
  expect(transport).toHaveBeenCalledTimes(1);
  expect(lookup).toHaveBeenCalledTimes(2);
});
it('octets réellement reçus plafonnés après décompression ; aucune réussite tronquée',async()=>{vi.stubEnv('SITE_IMPORT_ALLOW_LOCAL','1');const f=await localServer((_q,r)=>{r.writeHead(200,{'content-encoding':'gzip','content-type':'image/png'});r.end(zlib.gzipSync(Buffer.alloc(100000,65)));});try{await expect(publicDownload(f.url,{maxBytes:1024})).rejects.toThrow(/volumineux|large/);}finally{await f.close();}});
it('transport local valide conservé et délai excessif explicitement refusé',async()=>{vi.stubEnv('SITE_IMPORT_ALLOW_LOCAL','1');const f=await localServer((q,r)=>{if(q.url==='/ok'){r.writeHead(200,{'content-type':'text/plain'});r.end('DONNEES_EXCLUSIVEMENT_FICTIVES');}else{r.writeHead(200);r.write('partial');}});try{const ok=await publicDownload(f.url+'/ok');expect(await ok.text()).toBe('DONNEES_EXCLUSIVEMENT_FICTIVES');await expect(publicDownload(f.url+'/slow',{timeoutMs:100})).rejects.toThrow(/complet|complete|délai|timed/i);}finally{f.server.closeAllConnections();await f.close();}});
