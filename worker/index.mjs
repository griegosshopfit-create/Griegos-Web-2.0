import {accessIdentity,adminApi} from './admin.mjs';
import {toPublicProduct,publicScript} from './product.mjs';
import {authApi} from './auth.mjs';

const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {async fetch(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(path.startsWith('/api/auth/'))return authApi(request,env);
 if(path==='/data/products.js'){
  if(!env.DB)return new Response(publicScript([]),{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'}});
  const rows=await env.DB.prepare('SELECT published_json FROM products WHERE published_json IS NOT NULL ORDER BY id').all();
  const products=rows.results.map(row=>toPublicProduct(JSON.parse(row.published_json)));
  return new Response(publicScript(products),{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
 }
 if(path==='/admin'||path.startsWith('/admin/')||path.startsWith('/api/admin/')){
  const actor=await accessIdentity(request,env);
  if(!actor)return json({error:'Acceso de administrador requerido'},403);
  if(path.startsWith('/api/admin/')){
   if(!['GET','PUT','POST'].includes(request.method))return json({error:'Método no permitido'},405);
   if(request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return json({error:'Origen no autorizado'},403);
   return adminApi(request,env,actor);
  }
  if(path==='/admin')return Response.redirect(url.origin+'/admin/',302);
  return env.ASSETS.fetch(request);
 }
 if(path.startsWith('/api/'))return json({error:'Ruta inexistente'},404);
 return env.ASSETS.fetch(request);
}};
