const fs=require('fs'),path=require('path');
for(const dir of ['pages/odyssey','academy']){
 for(const file of fs.readdirSync(dir,{recursive:true}).filter(x=>x.endsWith('.html'))){
  const full=path.join(dir,file);let html=fs.readFileSync(full,'utf8');
  const prefix=full.replaceAll('\\','/').split('/').length===2&&dir==='academy'?'../':'../../';
  if(!html.includes('odyssey-sport.css'))html=html.replace('</head>',`<link rel="stylesheet" href="${prefix}styles/odyssey-sport.css"></head>`);
  html=html.replace(/<picture class="editorial-media[^>]*>[\s\S]*?<\/picture>/g,'');
  html=html.replaceAll('id=fundamentos-nutricion','id=alimentacion-hipertrofia').replaceAll('id=progresion-con-control','id=programacion-entrenador');
  html=html.replace(/[ \t]+$/gm,'');
  fs.writeFileSync(full,html);
 }
}
// Include final stylesheet in subsequent generated pages.
let generator=fs.readFileSync('scripts/build-odyssey-pages.cjs','utf8');
if(!generator.includes('odyssey-sport.css'))generator=generator.replace('</head>', '<link rel="stylesheet" href="../../styles/odyssey-sport.css"></head>');
fs.writeFileSync('scripts/build-odyssey-pages.cjs',generator);
