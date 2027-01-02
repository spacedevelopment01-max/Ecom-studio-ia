// modèle de détourage (ISNet) rassemblé depuis ses morceaux, puis appliqué : image 1024x1024 → masque
const ort=require('onnxruntime-node'),fs=require('fs'),p=__dirname+'/node_modules/@imgly/background-removal-node/dist/';
(async()=>{const r=JSON.parse(fs.readFileSync(p+'resources.json')),k=Object.keys(r).find(k=>/models\/medium/.test(k)),m=Buffer.concat(r[k].chunks.map(c=>fs.readFileSync(p+(c.hash||c.name))));
const s=await ort.InferenceSession.create(m,{intraOpNumThreads:4});console.log(s.inputNames,s.outputNames);for(const f of process.argv.slice(2)){const b=fs.readFileSync(f+'.rgb'),N=1024,x=new Float32Array(3*N*N);for(let i=0;i<N*N;i++)for(let c=0;c<3;c++)x[c*N*N+i]=(b[i*3+c]-128)/256;
const o=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,N,N])}),d=o[s.outputNames[0]].data;fs.writeFileSync(f+'.m',Buffer.from(Float32Array.from(d).map(v=>Math.max(0,Math.min(255,v*255)))));console.log(f)}})();
