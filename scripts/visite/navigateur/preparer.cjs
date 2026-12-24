/** node scripts/visite/navigateur/preparer.cjs <studio.db> <sortie.db> : la base de l'exemple, allégée, avec une connexion pour la visite. */
const fs=require("fs"),crypto=require("crypto"),B=require("better-sqlite3"),[src,out]=process.argv.slice(2); fs.rmSync(out,{force:true});
const s=new B(src,{readonly:true}); s.prepare("VACUUM INTO ?").run(out); s.close(); const db=new B(out); db.pragma("journal_mode=DELETE");
for(const t of ["error_log","rate_events","worker_heartbeat","sessions","usage_events"]) try{db.prepare(`delete from ${t}`).run()}catch(e){}
const u=db.prepare("select id from users limit 1").get(), jeton="visite-"+"0".repeat(57); db.prepare("insert into sessions(id,user_id,expires_at,created_at) values(?,?,?,?)").run(crypto.createHash("sha256").update(jeton).digest("hex"),u.id,4102444800000,Date.now());
db.prepare("update users set email='claire@alcove.example', password_hash='x'").run(); db.exec("VACUUM"); db.close(); console.log(out,fs.statSync(out).size,jeton);
