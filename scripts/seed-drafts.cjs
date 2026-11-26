// Build a deterministic D1 seed from the existing 64-product catalogue.
// Every row is a draft; no product is published by this migration.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'data/products.js'),'utf8'),context);
const rows=context.window.GRIEGOS_PRODUCTS;
if(rows.length!==64 || new Set(rows.map(p=>p.id)).size!==64) throw Error('Catalogue is not the audited set of 64 unique IDs');
const sql=s=>`'${String(s).replaceAll("'","''")}'`;
const lines=['-- Generated from data/products.js. Draft only; business values unverified.'];
for(const p of rows){
 const draft={...p,basePrice:p.price,salePrice:null,saleStart:null,saleEnd:null,offerText:'',stockGsf1:null,stockGsf2:null,approved:false,availability:'por_confirmar'};
 lines.push(`INSERT INTO products (id,draft_json,published_json) VALUES (${sql(p.id)},${sql(JSON.stringify(draft))},NULL) ON CONFLICT(id) DO NOTHING;`);
}
fs.writeFileSync(path.join(root,'migrations/0002_seed_drafts.sql'),lines.join('\n')+'\n');
console.log(`${rows.length} draft products seeded; no public products.`);
