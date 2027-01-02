// Clap 3.37, le banc d'essai : le vrai serveur de Clap avec son chef d'orchestre, les vrais outils d'état et le vrai Pilote, dans un
// dossier neuf ; seuls Claude, la voix, le montage et le contrôle sont faux (rien n'est payé, rien ne sort de l'ordinateur). Chaque
// étape s'écrit dans suivi.txt avec son heure : on lit dans quel ordre Clap a vraiment travaillé.
import fs from 'node:fs'; import path from 'node:path'; import {spawn} from 'node:child_process'; import net from 'node:net'; import os from 'node:os'; import {execFileSync} from 'node:child_process';
export const dors = (ms) => new Promise((r) => setTimeout(r, ms));
const portLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const PY3 = execFileSync('python3', ['-c', 'import sys; print(sys.executable)'], {encoding: 'utf8'}).trim();
const FAUX_PY = (d) => `#!/bin/sh
case "$1" in
 */etat.py|*/comptes.py|*/attendre.py|*/pilote.py) exec ${PY3} "$@";;
 */voix.py) d="$2"; case " $* " in *" --oui "*) echo "$(date +%s%3N) debut voix $(basename "$d")" >> "${d}/suivi.txt"; sleep 1; head -c 4000 /dev/zero > "$d/voix.mp3"; echo "$(date +%s%3N) fin voix $(basename "$d")" >> "${d}/suivi.txt"; echo "Rien à payer.";; *) echo "Rien à payer.";; esac;;
 */verifier.py) v=""; c=""; while [ $# -gt 0 ]; do case "$1" in --video) v="$2";; --compte) c="$2";; esac; shift; done; echo "$(date +%s%3N) debut controle $v" >> "${d}/suivi.txt"; sleep 1; echo '{"problemes":[],"planches":[]}' > "${d}/donnees/comptes/$c/videos/$v/verification.json";;
 */moteur.py) printf '{"ok":true,"version":"%s","date":"%s","manque":[]}' "$(cat "${d}/VERSION" | tr -d '\\n')" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" | tee "${d}/donnees/moteur.json"; echo;;
 *) echo "$(date +%s%3N) outil $*" >> "${d}/outils.txt";;
esac
`;
const FAUX_CLAUDE = (d, node) => `#!${node}
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');const A=process.argv.slice(2);
if(A[0]==='auth'){console.log(JSON.stringify({loggedIn:true}));process.exit(0)}
if(A[0]==='--version'){console.log('9.9.9 (faux)');process.exit(0)}
const id=process.env.CLAP_DEMANDE||'',D=${JSON.stringify(d)},note=(x)=>fs.appendFileSync(D+'/suivi.txt',Date.now()+' '+x+'\\n');
const dors=(ms)=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);let s='';process.stdin.on('data',b=>s+=b).on('end',()=>{
 const fin=()=>{console.log(JSON.stringify({type:'result',subtype:'success',is_error:false,result:'ok',num_turns:3}));process.exit(0)};
 const L=JSON.parse(fs.readFileSync(D+'/donnees/comptes.json','utf8')).comptes.map(c=>c.id),E=(c)=>JSON.parse(fs.readFileSync(D+'/donnees/comptes/'+c+'/etat.json','utf8'));
 if(id.startsWith('controle-')){const v=id.slice(9);const c=L.find(x=>E(x).videos?.[v]);dors(600);fs.writeFileSync(D+'/donnees/comptes/'+c+'/videos/'+v+'/relecture.json',JSON.stringify({problemes:[],resume:'rien'}));note('fin controle '+v);return fin()}
 const c=L.find(x=>(E(x).demandes||[]).some(y=>y.id===id));if(!c){note('inconnu '+id);return fin()}
 const d=E(c).demandes.find(y=>y.id===id),etat=(...a)=>{try{return execFileSync('${PY3}',[D+'/outils/etat.py','--compte',c,...a],{encoding:'utf8',cwd:D})}catch(e){note('refus '+a.join(' ').slice(0,80)+' : '+String(e.stdout||e.stderr).slice(0,160).replace(/\\n/g,' '));return null}};
 const dv=(v)=>{const p=D+'/donnees/comptes/'+c+'/videos/'+v;fs.mkdirSync(p,{recursive:true});return p};
 if(d.type==='nouvelle_video'){const P=d.plan!=null?E(c).plan[d.plan]:null,v='v'+(P?'-j'+P.jour+'-'+String(P.heure).replace('h',''):'-'+String(d.sujet||d.idee||'libre').toLowerCase().replace(/[^a-z0-9]+/g,'-'));
  note('debut texte '+v);dors(1200);const serie=d.serie||(d.parties>1?{id:'s1',partie:1,total:d.parties}:null);
  etat('video',v,JSON.stringify({titre:(P&&P.titre)||d.sujet||d.idee||'libre',style:d.style||'dossier',...(serie?{serie}:{}),texte:[{phrase:'Une phrase.'}],accroche_choisie:0}));
  fs.writeFileSync(dv(v)+'/texte_joue.txt','Une phrase.');etat('ecrire','videos.'+v+'.prix_voix','0');
  if(process.env.FAUX_SERIE_TOUT&&serie&&!d.serie)for(let k=2;k<=serie.total;k++)etat('video',v+'-p'+k,JSON.stringify({titre:'partie '+k,style:'dossier',serie:{...serie,partie:k},texte:[{phrase:'x'}]}));
  etat('faite',id,'écrite');note('fin texte '+v);return fin()}
 if(d.type==='monter'||d.type==='payer_voix'||d.type==='corriger'){const v=d.video;note('debut montage '+v);dors(1500);fs.mkdirSync(dv(v)+'/out',{recursive:true});fs.writeFileSync(dv(v)+'/out/'+v+'.mp4',Buffer.alloc(5000));
  etat('ecrire','videos.'+v+'.video',JSON.stringify({fichier:'videos/'+v+'/out/'+v+'.mp4',duree:60}));etat('ecrire','videos.'+v+'.voix',JSON.stringify({fichier:'videos/'+v+'/voix.mp3'}));
  etat('ecrire','videos.'+v+'.publication',JSON.stringify({titre:'T',description:'D',tiktok:'T',commentaire:'C'}));etat('faite',id,'montée');note('fin montage '+v);return fin()}
 note('autre '+d.type);etat('faite',id,'ok');fin()});
`;
export async function clap(KIT, comptes, {env = {}} = {}) {
	const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clap-ordre-'));
	for (const x of ['app', 'recettes', 'modules', 'lanceurs', 'outils']) if (fs.existsSync(path.join(KIT, x))) fs.cpSync(path.join(KIT, x), path.join(d, x), {recursive: true, filter: (f) => !/__pycache__|[\\/]demos[\\/]/.test(f)});
	fs.cpSync(path.join(KIT, 'CLAUDE.md'), path.join(d, 'CLAUDE.md')); fs.cpSync(path.join(KIT, 'VERSION'), path.join(d, 'VERSION'));
	fs.mkdirSync(path.join(d, 'moteur', 'src'), {recursive: true}); fs.cpSync(path.join(KIT, 'moteur', 'src', 'personnage'), path.join(d, 'moteur', 'src', 'personnage'), {recursive: true});
	const bin = path.join(d, 'bin'); fs.mkdirSync(bin);
	fs.writeFileSync(path.join(bin, 'python3'), FAUX_PY(d), {mode: 0o755}); fs.writeFileSync(path.join(bin, 'claude'), FAUX_CLAUDE(d, process.execPath), {mode: 0o755});
	const D = path.join(d, 'donnees'); fs.mkdirSync(D);
	fs.writeFileSync(path.join(D, 'comptes.json'), JSON.stringify({actif: comptes[0].id, comptes: comptes.map((c) => ({id: c.id, nom: c.id, cree: '2027-01-01'}))}));
	for (const c of comptes) { fs.mkdirSync(path.join(D, 'comptes', c.id), {recursive: true}); fs.writeFileSync(path.join(D, 'comptes', c.id, 'etat.json'), JSON.stringify({version_etat: 2, chaine: {nom: c.id}, idees: [], videos: {}, ordre_videos: [], demandes: [], voix: {id: 'libre', moteur: 'qwen'}, lancee: true, ...c.etat})); }
	fs.writeFileSync(path.join(D, 'moteur.json'), JSON.stringify({ok: true, version: fs.readFileSync(path.join(KIT, 'VERSION'), 'utf8').trim(), date: new Date().toISOString()}));
	const port = await portLibre();
	const journal = fs.openSync(path.join(d, 'sortie.txt'), 'w');
	const p = spawn(process.execPath, ['app/serveur.mjs', '--chef'], {cwd: d, stdio: ['ignore', journal, journal], env: {...process.env, HOME: d, CLAP_PORT: String(port), PORT: String(port), CLAP_SANS_FENETRE: '1', NO_PROXY: '127.0.0.1,localhost', ELEVENLABS_API_KEY: '', PATH: bin + path.delimiter + process.env.PATH, ...env}});
	const u = `http://127.0.0.1:${port}`; for (let i = 0; i < 150; i++) { try { if ((await fetch(u + '/api/ping')).ok) break; } catch {} await dors(100); }
	const json = async (r) => ({code: r.status, ...(await r.json().catch(() => ({})))});
	const pilote = env.SANS_ATTENDRE ? null : setInterval(() => spawn('python3', ['outils/attendre.py', '0', '--pilote'], {cwd: d, stdio: 'ignore'}), 3000);   // Clap le fait chaque minute
	return {d, u, p, stop: () => { clearInterval(pilote); p.kill('SIGKILL'); fs.rmSync(d, {recursive: true, force: true}); },
		etat: async () => json(await fetch(u + '/api/etat')), lu: (c) => JSON.parse(fs.readFileSync(path.join(D, 'comptes', c, 'etat.json'), 'utf8')),
		demande: async (x) => json(await fetch(u + '/api/demande', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(x)})),
		poste: async (route, x) => json(await fetch(u + route, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(x)})),
		suivi: () => { try { return fs.readFileSync(path.join(d, 'suivi.txt'), 'utf8').trim().split('\n').map((l) => { const [t, ...r] = l.split(' '); return {t: Number(t), x: r.join(' ')}; }); } catch { return []; } }};
}
