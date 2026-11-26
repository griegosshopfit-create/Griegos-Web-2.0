import {validateProduct} from './product.mjs';

const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const failure=(message,status)=>response({error:message},status);

export async function accessIdentity(request,env){
 const token=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!token||!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD||!env.ADMIN_EMAIL) return null;
 const parts=token.split('.');
 if(parts.length!==3) return null;
 try{
  const decode=(value)=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0))));
  const header=decode(parts[0]),claims=decode(parts[1]);
  if(header.alg!=='RS256'||!header.kid||claims.iss!==`https://${env.ACCESS_TEAM_DOMAIN}`||!Array.isArray(claims.aud)||!claims.aud.includes(env.ACCESS_AUD)||claims.exp<=Date.now()/1000||claims.nbf>Date.now()/1000) return null;
  if(String(claims.email||'').toLowerCase()!==String(env.ADMIN_EMAIL).toLowerCase()) return null;
  const jwks=await fetch(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`,{cf:{cacheTtl:300}}).then(r=>r.json());
  const key=jwks.keys.find(k=>k.kid===header.kid);
  if(!key) return null;
  const publicKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const signature=Uint8Array.from(atob(parts[2].replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-parts[2].length%4)%4)),c=>c.charCodeAt(0));
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,signature,new TextEncoder().encode(parts[0]+'.'+parts[1]))) return null;
  return claims.email;
 }catch{return null;}
}

export async function adminApi(request,env,actor){
 if(!actor) return failure('Acceso de administrador requerido',403);
 if(!env.DB) return failure('Base de datos no configurada',503);
 const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean);
 if(request.method==='GET'&&parts.length===3&&parts[2]==='products'){
  const rows=await env.DB.prepare('SELECT id,draft_json,published_at,version,updated_at FROM products ORDER BY id').all();
  return response({products:rows.results.map(r=>({...JSON.parse(r.draft_json),published:Boolean(r.published_at),version:r.version,updatedAt:r.updated_at}))});
 }
 if(parts.length!==4||parts[2]!=='products') return failure('Ruta inexistente',404);
 const id=parts[3];
 if(!/^[a-z0-9][a-z0-9-]{2,99}$/.test(id)) return failure('ID inválido',400);
 const row=await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(id).first();
 if(request.method==='GET') return row?response({product:JSON.parse(row.draft_json),published:Boolean(row.published_at),version:row.version}):failure('Producto inexistente',404);
 if(request.method!=='PUT'&&request.method!=='POST') return failure('Método no permitido',405);
 if(!request.headers.get('content-type')?.startsWith('application/json')) return failure('Se requiere JSON',415);
 if(Number(request.headers.get('content-length')||0)>20000) return failure('Ficha demasiado grande',413);
 let body;
 try{body=await request.json();}catch{return failure('JSON inválido',400);}
 if(request.method==='PUT'){
  let product;
  try{product=validateProduct({...body.product,id});}catch(error){return failure(error.message,400);}
  const version=Number(body.version);
  if(row&&version!==row.version) return failure('La ficha cambió; recarga antes de guardar',409);
  if(!row&&version!==0) return failure('Versión inválida',409);
  const next=(row?.version||0)+1;
  if(row){
   const changed=await env.DB.prepare('UPDATE products SET draft_json=?,version=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND version=?').bind(JSON.stringify(product),next,id,version).run();
   if(!changed.meta?.changes)return failure('La ficha cambió; recarga antes de guardar',409);
  }else{
   try{await env.DB.prepare('INSERT INTO products(id,draft_json,version) VALUES(?,?,?)').bind(id,JSON.stringify(product),next).run();}
   catch{return failure('El ID ya existe; recarga el catálogo',409);}
  }
  await env.DB.prepare('INSERT INTO product_audit(id,product_id,actor,action,version) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),id,actor,row?'save':'create',next).run();
  return response({ok:true,version:next});
 }
 if(!row) return failure('Producto inexistente',404);
 if(Number(body.version)!==row.version) return failure('La ficha cambió; recarga antes de continuar',409);
 const action=body.action;
 if(action!=='publish'&&action!=='withdraw') return failure('Acción inválida',400);
 let published=null,publishedAt=null;
 if(action==='publish'){
  try{
   const product=validateProduct(JSON.parse(row.draft_json),{publishing:true});
   const manifest=await env.ASSETS.fetch(new Request(new URL('/admin/images.json',request.url)));
   if(!manifest.ok||!(await manifest.json()).includes(product.image))return failure('La imagen no existe en los recursos publicados',400);
   published=JSON.stringify(product);
  }catch(error){return failure(error.message,400);}
  publishedAt=new Date().toISOString();
 }
 const next=row.version+1;
 const changed=await env.DB.prepare('UPDATE products SET published_json=?,published_at=?,version=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND version=?').bind(published,publishedAt,next,id,row.version).run();
 if(!changed.meta?.changes)return failure('La ficha cambió; recarga antes de continuar',409);
 await env.DB.prepare('INSERT INTO product_audit(id,product_id,actor,action,version) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),id,actor,action,next).run();
 return response({ok:true,version:next,published:action==='publish'});
}
