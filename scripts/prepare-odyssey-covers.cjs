const fs=require('fs'),path=require('path'),sharp=require('sharp');
const manifest=require('../assets/academy/covers/manifest.json');
for(const file of fs.readdirSync('assets/academy/covers').filter(name=>name.endsWith('.json') && !['manifest.json','recovery-map.json'].includes(name))){ const item=JSON.parse(fs.readFileSync('assets/academy/covers/'+file,'utf8')); if(!manifest.some(x=>x.id===item.id))manifest.push(item); }
(async()=>{
 const previews=[];
 for(let i=0;i<manifest.length;i++){
  const item=manifest[i];
  if(item.source.includes('C:\\'))item.source=item.source.slice(item.source.lastIndexOf('C:\\'));
  await sharp(item.source).resize(800,600,{fit:'contain',background:'#eeeeee'}).jpeg({quality:88,mozjpeg:true}).toFile(`assets/academy/covers/${item.id}.jpg`);
  previews.push({input:await sharp(item.source).resize(240,180,{fit:'contain',background:'#eeeeee'}).jpeg().toBuffer(),left:(i%5)*240,top:Math.floor(i/5)*180});
 }
 fs.mkdirSync('tmp/odyssey-review',{recursive:true});
 await sharp({create:{width:1200,height:1260,channels:3,background:'#eeeeee'}}).composite(previews).jpeg().toFile('tmp/odyssey-review/images.jpg');
 console.log(`${manifest.length} portadas optimizadas.`);
 fs.writeFileSync('assets/academy/covers/manifest.json',JSON.stringify(manifest,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
