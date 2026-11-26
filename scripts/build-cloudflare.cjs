// Produces only browser-facing files. The catalog is served by the Worker from D1.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'site-public');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const areas=new Map([
 ['academy',new Set(['.html'])],['calificanos',new Set(['.html'])],['contacto',new Set(['.html'])],
 ['informacion',new Set(['.html'])],['nosotros',new Set(['.html'])],['pages',new Set(['.html'])],
 ['store',new Set(['.html'])],['styles',new Set(['.css'])],['scripts',new Set(['.js'])],
 ['cuenta',new Set(['.html','.css','.js'])],
 ['data',new Set(['.js'])],
 ['assets',new Set(['.jpg','.jpeg','.png','.webp','.avif','.svg','.pdf','.woff','.woff2'])],
 ['admin',new Set(['.html','.css','.js','.svg','.webp'])]
]);
function copy(source,target,exts){
 for(const entry of fs.readdirSync(source,{withFileTypes:true})){
  if(/(?:^|[._-])(secret|secreto|credential|credenciales|password|private|privado|token|backup|respaldo)(?:[._-]|$)/i.test(entry.name))throw Error('Nombre privado: '+entry.name);
  const from=path.join(source,entry.name),to=path.join(target,entry.name),relative=path.relative(root,from).replaceAll('\\','/');
  if(relative.startsWith('admin/js/')||relative.startsWith('admin/css/'))continue;
  if(relative==='data/products.js')continue;
  if(relative.startsWith('assets/editorial/originales/')||relative==='assets/editorial/originales')continue;
  if(relative.startsWith('assets/products/')&&entry.isFile()&&path.extname(entry.name).toLowerCase()!=='.webp')continue;
  if(relative.startsWith('assets/banners/')&&entry.isFile()&&path.extname(entry.name).toLowerCase()==='.png')continue;
  if(entry.isSymbolicLink())throw Error('Enlace simbólico: '+relative);
  if(entry.isDirectory())copy(from,to,exts);
  else if(entry.isFile()&&exts.has(path.extname(entry.name).toLowerCase())){fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to);}
 }
}
for(const [area,exts]of areas){const source=path.join(root,area);if(fs.existsSync(source))copy(source,path.join(out,area),exts);}
if(fs.existsSync(path.join(out,'data/products.js')))throw Error('El catálogo borrador no debe ser público');
const images=[];
function imageList(directory,relative=''){
 for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
  const next=relative?relative+'/'+entry.name:entry.name;
  if(entry.isDirectory())imageList(path.join(directory,entry.name),next);
  else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.webp'))images.push('../assets/products/'+next);
 }
}
imageList(path.join(root,'assets/products'));
fs.writeFileSync(path.join(out,'admin/images.json'),JSON.stringify(images.sort()));
fs.writeFileSync(path.join(out,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/admin/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n/cuenta/*\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex, nofollow\n`);
console.log('Archivos públicos preparados en '+out);
