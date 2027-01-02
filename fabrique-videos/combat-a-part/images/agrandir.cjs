// agrandit ×4 une image (fichier brut RVB) avec Real-ESRGAN, sur le processeur
const ort=require('onnxruntime-node'),fs=require('fs');
(async()=>{const [m,inp,w,h,out]=process.argv.slice(2),W=+w,H=+h,b=fs.readFileSync(inp),x=new Float32Array(3*W*H);for(let i=0;i<W*H;i++)for(let c=0;c<3;c++)x[c*W*H+i]=b[i*3+c]/255;
const s=await ort.InferenceSession.create(m,{intraOpNumThreads:2});const t=Date.now(),r=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,H,W])}),o=r[s.outputNames[0]],[,,HH,WW]=o.dims,d=o.data,B=Buffer.alloc(WW*HH*3);for(let i=0;i<WW*HH;i++)for(let c=0;c<3;c++)B[i*3+c]=Math.max(0,Math.min(255,Math.round(d[c*WW*HH+i]*255)));fs.writeFileSync(out,B);console.log(WW,HH,(Date.now()-t)/1000+'s');})();
