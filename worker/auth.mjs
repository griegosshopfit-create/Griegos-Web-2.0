const encoder=new TextEncoder();
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const error=(message,status)=>json({error:message},status);
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const hash=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));
const emailOk=e=>/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e)&&e.length<=254;
const isoAfter=minutes=>new Date(Date.now()+minutes*60000).toISOString();
const cookie='__Host-griegos_session';
async function passwordHash(password){const salt=bytes(16);const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);const derived=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},key,256);return 'pbkdf2-sha256$310000$'+hex(salt)+'$'+hex(new Uint8Array(derived));}
async function verifyPassword(password,encoded){try{const [algorithm,count,saltHex,digestHex]=encoded.split('$');if(algorithm!=='pbkdf2-sha256'||Number(count)!==310000)return false;const salt=Uint8Array.from(saltHex.match(/../g),x=>parseInt(x,16));const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);const result=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},key,256));const known=Uint8Array.from(digestHex.match(/../g),x=>parseInt(x,16));let mismatch=known.length^result.length;for(let i=0;i<result.length;i++)mismatch|=result[i]^(known[i]??0);return mismatch===0;}catch{return false;}}
async function limit(db,key,max,minutes){const until=isoAfter(minutes);await db.prepare('INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN datetime(expires_at)<=CURRENT_TIMESTAMP THEN 1 ELSE count+1 END,expires_at=CASE WHEN datetime(expires_at)<=CURRENT_TIMESTAMP THEN excluded.expires_at ELSE expires_at END').bind(key,until).run();const row=await db.prepare('SELECT count FROM rate_limits WHERE key=?').bind(key).first();return row.count<=max;}
async function newToken(db,customerId,kind,minutes){const token=hex(bytes(32));await db.prepare('INSERT INTO email_tokens(token_hash,customer_id,kind,expires_at) VALUES(?,?,?,?)').bind(await hash(token),customerId,kind,isoAfter(minutes)).run();return token;}
async function sendEmail(env,to,subject,url){await env.EMAIL.send({from:env.EMAIL_FROM,to,subject,text:`GRIEGOS\n\nAbre este enlace para continuar: ${url}\n\nSi no solicitaste esto, ignora el mensaje.`});}
async function session(db,request){const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);if(!token||! /^[a-f0-9]{64}$/.test(token))return null;return db.prepare('SELECT customers.id,customers.email,customers.display_name FROM customer_sessions JOIN customers ON customer_sessions.customer_id=customers.id WHERE token_hash=? AND datetime(customer_sessions.expires_at)>CURRENT_TIMESTAMP AND customers.verified_at IS NOT NULL AND customers.disabled_at IS NULL').bind(await hash(token)).first();}
async function bodyOf(request){if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length')||0)>4096)throw Error('Solicitud inválida');const text=await request.text();if(text.length>4096)throw Error('Solicitud demasiado grande');return JSON.parse(text);}
export async function authApi(request,env){
 const url=new URL(request.url),action=url.pathname.split('/').pop();
 if(!env.DB)return error('Cuentas no configuradas',503);
 if(request.method==='GET'&&action==='me'){const user=await session(env.DB,request);return json({user:user?{id:user.id,email:user.email,name:user.display_name}:null,registrationAvailable:Boolean(env.EMAIL&&env.EMAIL_FROM)});}
 if(request.method!=='POST')return error('Método no permitido',405);
 if(request.headers.get('Origin')!==url.origin)return error('Origen no autorizado',403);
 let data;try{data=await bodyOf(request);}catch{return error('Solicitud inválida',400);}
 const db=env.DB,email=String(data.email||'').trim().toLowerCase();
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 if(!await limit(db,'auth-ip:'+await hash(ip),40,15))return error('Demasiados intentos; espera unos minutos',429);
 if(action==='register'){
  if(!env.EMAIL||!env.EMAIL_FROM)return error('Registro temporalmente no disponible',503);
  const name=String(data.name||'').trim(),password=String(data.password||'');
  if(!emailOk(email)||name.length<2||name.length>100||password.length<12||password.length>128)return error('Revisa nombre, correo y contraseña de al menos 12 caracteres',400);
  if(!await limit(db,'auth-email:'+await hash(email),5,60))return error('Demasiados intentos; espera una hora',429);
  const existing=await db.prepare('SELECT id FROM customers WHERE email=?').bind(email).first();
  if(existing)return json({ok:true,message:'Si el correo puede registrarse, recibirás instrucciones.'});
  const id=crypto.randomUUID(),passwordEncoded=await passwordHash(password);
  await db.prepare('INSERT INTO customers(id,email,display_name,password_hash) VALUES(?,?,?,?)').bind(id,email,name,passwordEncoded).run();
  const token=await newToken(db,id,'verify',60);
  try{await sendEmail(env,email,'Verifica tu cuenta GRIEGOS',url.origin+'/cuenta/?verify='+token);}catch{await db.prepare('DELETE FROM customers WHERE id=?').bind(id).run();return error('No se pudo enviar el correo de verificación',503);}
  return json({ok:true,message:'Revisa tu correo para verificar la cuenta.'});
 }
 if(action==='verify'||action==='reset'){
  const token=String(data.token||'');if(!/^[a-f0-9]{64}$/.test(token))return error('Enlace inválido',400);
  const tokenHash=await hash(token),record=await db.prepare('SELECT customer_id FROM email_tokens WHERE token_hash=? AND kind=? AND datetime(expires_at)>CURRENT_TIMESTAMP').bind(tokenHash,action).first();
  if(!record)return error('Enlace vencido o utilizado',400);
  if(action==='verify')await db.batch([db.prepare('UPDATE customers SET verified_at=CURRENT_TIMESTAMP WHERE id=?').bind(record.customer_id),db.prepare('DELETE FROM email_tokens WHERE token_hash=?').bind(tokenHash)]);
  else{const password=String(data.password||'');if(password.length<12||password.length>128)return error('Usa una contraseña de 12 a 128 caracteres',400);const encoded=await passwordHash(password);await db.batch([db.prepare('UPDATE customers SET password_hash=? WHERE id=?').bind(encoded,record.customer_id),db.prepare('DELETE FROM customer_sessions WHERE customer_id=?').bind(record.customer_id),db.prepare('DELETE FROM email_tokens WHERE customer_id=?').bind(record.customer_id)]);}
  return json({ok:true});
 }
 if(action==='forgot'){
  if(!env.EMAIL||!env.EMAIL_FROM)return error('Recuperación temporalmente no disponible',503);
  if(!emailOk(email))return error('Correo inválido',400);
  if(!await limit(db,'auth-email:'+await hash(email),5,60))return error('Demasiados intentos; espera una hora',429);
  const user=await db.prepare('SELECT id FROM customers WHERE email=? AND disabled_at IS NULL').bind(email).first();
  if(user){await db.prepare("DELETE FROM email_tokens WHERE customer_id=? AND kind='reset'").bind(user.id).run();const token=await newToken(db,user.id,'reset',30);try{await sendEmail(env,email,'Restablece tu contraseña GRIEGOS',url.origin+'/cuenta/?reset='+token);}catch{return error('No se pudo enviar el correo',503);}}
  return json({ok:true,message:'Si existe la cuenta, recibirás instrucciones.'});
 }
 if(action==='login'){
  if(!emailOk(email)||!await limit(db,'login:'+await hash(email),10,15))return error('Credenciales inválidas o demasiados intentos',401);
  const user=await db.prepare('SELECT id,email,display_name,password_hash,verified_at,disabled_at FROM customers WHERE email=?').bind(email).first();
  if(!user||!await verifyPassword(String(data.password||''),user.password_hash)||!user.verified_at||user.disabled_at)return error('Credenciales inválidas o cuenta pendiente de verificar',401);
  const token=hex(bytes(32));await db.prepare('INSERT INTO customer_sessions(token_hash,customer_id,expires_at) VALUES(?,?,?)').bind(await hash(token),user.id,isoAfter(60*24*30)).run();
  return json({user:{id:user.id,email:user.email,name:user.display_name}},200,{'set-cookie':`${cookie}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`});
 }
 if(action==='logout'){
  const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);if(token&&/^[a-f0-9]{64}$/.test(token))await db.prepare('DELETE FROM customer_sessions WHERE token_hash=?').bind(await hash(token)).run();
  return json({ok:true},200,{'set-cookie':`${cookie}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`});
 }
 return error('Ruta inexistente',404);
}
