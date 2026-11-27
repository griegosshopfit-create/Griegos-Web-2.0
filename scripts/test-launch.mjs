import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {accessIdentity,adminApi} from '../worker/admin.mjs';
import {authApi} from '../worker/auth.mjs';
import worker from '../worker/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync(path.join(root,'migrations/0001_core.sql'),'utf8'));
db.exec(fs.readFileSync(path.join(root,'migrations/0002_seed_drafts.sql'),'utf8'));
const adapter={
 prepare(sql){
  let args=[];
  return {
   bind(...values){args=values;return this;},
   first(){return db.prepare(sql).get(...args)||null;},
   all(){return{results:db.prepare(sql).all(...args)};},
   run(){const result=db.prepare(sql).run(...args);return{meta:{changes:result.changes}};}
  };
 },
 async batch(statements){db.exec('BEGIN');try{const results=statements.map(statement=>statement.run());db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}}
};
const origin='https://griegos.invalid';
const request=(route,method='GET',body)=>new Request(origin+route,{method,headers:body===undefined?{}:{origin,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
const read=async response=>({status:response.status,body:await response.json()});
const imagePaths=db.prepare('SELECT draft_json FROM products').all().map(row=>JSON.parse(row.draft_json).image);
const env={DB:adapter,ASSETS:{fetch:request=>new URL(request.url).pathname==='/admin/images.json'?Response.json(imagePaths):new Response('asset')}};
assert.equal(db.prepare('SELECT COUNT(*) n FROM products').get().n,64);
assert.equal(db.prepare('SELECT COUNT(*) n FROM products WHERE published_json IS NOT NULL').get().n,0);
assert.equal((await read(await authApi(request('/api/auth/me'),env))).body.registrationAvailable,false);
assert.equal((await worker.fetch(request('/data/products.js'),env)).status,200);
assert.match(await (await worker.fetch(request('/data/products.js'),env)).text(),/\[\]/);
assert.equal((await worker.fetch(request('/admin/index.html'),env)).status,403);
assert.equal((await worker.fetch(request('/api/admin/products'),env)).status,403);
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);jwk.kid='test-key';
const encoded=value=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const header=encoded({alg:'RS256',kid:'test-key'}),claims=encoded({iss:'https://team.cloudflareaccess.com',aud:['admin-app'],email:'admin@example.com',exp:Math.floor(Date.now()/1000)+3600,nbf:Math.floor(Date.now()/1000)-10});
const signed=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(header+'.'+claims))).toString('base64url');
const jwt=header+'.'+claims+'.'+signed,originalFetch=globalThis.fetch;
globalThis.fetch=async()=>Response.json({keys:[jwk]});
const securedEnv={...env,ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'admin-app',ADMIN_EMAIL:'admin@example.com'};
assert.equal(await accessIdentity(new Request(origin+'/admin/',{headers:{'Cf-Access-Jwt-Assertion':jwt}}),securedEnv),'admin@example.com');
assert.equal((await worker.fetch(new Request(origin+'/admin/index.html',{headers:{'Cf-Access-Jwt-Assertion':jwt}}),securedEnv)).status,200);
assert.equal(await accessIdentity(new Request(origin+'/admin/',{headers:{'Cf-Access-Jwt-Assertion':jwt}}),{...securedEnv,ADMIN_EMAIL:'other@example.com'}),null);
globalThis.fetch=originalFetch;
let list=await read(await adminApi(request('/api/admin/products'),env,'admin@example.com'));
assert.equal(list.body.products.length,64);
const product=list.body.products[0];
let result=await read(await adminApi(request('/api/admin/products/'+product.id,'POST',{action:'publish',version:1}),env,'admin@example.com'));
assert.equal(result.status,400);
const draft={...product,approved:true,availability:'disponible',stockGsf1:2,stockGsf2:0,salePrice:product.basePrice-1,saleStart:null,saleEnd:null};
result=await read(await adminApi(request('/api/admin/products/'+product.id,'PUT',{product:draft,version:1}),env,'admin@example.com'));
assert.equal(result.status,200);
assert.equal(result.body.version,2);
result=await read(await adminApi(request('/api/admin/products/'+product.id,'PUT',{product:draft,version:1}),env,'admin@example.com'));
assert.equal(result.status,409);
result=await read(await adminApi(request('/api/admin/products/'+product.id,'POST',{action:'publish',version:2}),env,'admin@example.com'));
assert.equal(result.status,200);
let script=await (await worker.fetch(request('/data/products.js'),env)).text();
assert.match(script,new RegExp(product.id));
assert.match(script,/discountPercent/);
assert.equal((script.match(/"id":/g)||[]).length,1);
result=await read(await adminApi(request('/api/admin/products/'+product.id,'POST',{action:'withdraw',version:3}),env,'admin@example.com'));
assert.equal(result.status,200);
script=await (await worker.fetch(request('/data/products.js'),env)).text();
assert.doesNotMatch(script,new RegExp(product.id));
assert.equal(db.prepare('SELECT COUNT(*) n FROM product_audit').get().n,3);

let sent=[];env.EMAIL_FROM='cuenta@griegos.invalid';env.EMAIL={send:async mail=>{sent.push(mail);return{messageId:'test'};}};
assert.equal((await read(await authApi(request('/api/auth/me'),env))).body.registrationAvailable,true);
let auth=await read(await authApi(request('/api/auth/register','POST',{name:'Cliente de prueba',email:'cliente@example.com',password:'una-contraseña-segura-2026'}),env));
assert.equal(auth.status,200);
assert.equal(sent.length,1);
assert.equal((await read(await authApi(request('/api/auth/login','POST',{email:'cliente@example.com',password:'una-contraseña-segura-2026'}),env))).status,401);
const verifyToken=new URL(sent[0].text.match(/https:\/\/\S+/)[0]).searchParams.get('verify');
const tokenHash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifyToken))).toString('hex');
db.prepare('UPDATE email_tokens SET expires_at=? WHERE token_hash=?').run(new Date(Date.now()-60000).toISOString(),tokenHash);
assert.equal((await read(await authApi(request('/api/auth/verify','POST',{token:verifyToken}),env))).status,400);
db.prepare('UPDATE email_tokens SET expires_at=? WHERE token_hash=?').run(new Date(Date.now()+60000).toISOString(),tokenHash);
auth=await read(await authApi(request('/api/auth/verify','POST',{token:verifyToken}),env));
assert.equal(auth.status,200);
assert.equal((await read(await authApi(request('/api/auth/verify','POST',{token:verifyToken}),env))).status,400);
const login=await authApi(request('/api/auth/login','POST',{email:'cliente@example.com',password:'una-contraseña-segura-2026'}),env);
assert.equal(login.status,200);
const sessionCookie=login.headers.get('set-cookie').split(';')[0];
const me=await authApi(new Request(origin+'/api/auth/me',{headers:{Cookie:sessionCookie}}),env);
assert.equal((await me.json()).user.email,'cliente@example.com');
db.prepare('UPDATE customer_sessions SET expires_at=?').run(new Date(Date.now()-60000).toISOString());
assert.equal((await read(await authApi(new Request(origin+'/api/auth/me',{headers:{Cookie:sessionCookie}}),env))).body.user,null);
const loginKey='login:'+Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('cliente@example.com'))).toString('hex');
db.prepare('UPDATE rate_limits SET count=10,expires_at=? WHERE key=?').run(new Date(Date.now()-60000).toISOString(),loginKey);
assert.equal((await authApi(request('/api/auth/login','POST',{email:'cliente@example.com',password:'una-contraseña-segura-2026'}),env)).status,200);
assert.equal(db.prepare('SELECT count FROM rate_limits WHERE key=?').get(loginKey).count,1);
auth=await read(await authApi(request('/api/auth/forgot','POST',{email:'cliente@example.com'}),env));
assert.equal(auth.status,200);
assert.equal(sent.length,2);
const resetToken=new URL(sent[1].text.match(/https:\/\/\S+/)[0]).searchParams.get('reset');
auth=await read(await authApi(request('/api/auth/reset','POST',{token:resetToken,password:'otra-contraseña-segura-2026'}),env));
assert.equal(auth.status,200);
assert.equal((await read(await authApi(new Request(origin+'/api/auth/me',{headers:{Cookie:sessionCookie}}),env))).body.user,null);
assert.equal((await read(await authApi(request('/api/auth/login','POST',{email:'cliente@example.com',password:'una-contraseña-segura-2026'}),env))).status,401);
assert.equal((await read(await authApi(request('/api/auth/login','POST',{email:'cliente@example.com',password:'otra-contraseña-segura-2026'}),env))).status,200);
console.log('Lanzamiento: 64 borradores, publicar/retirar, versiones, acceso privado y cuenta verificada correctos.');
