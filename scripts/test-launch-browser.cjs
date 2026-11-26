const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GRIEGOS_PREVIEW_URL||'http://127.0.0.1:5173';
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  for(const route of ['/','/store/','/pages/odyssey/','/cuenta/','/store/checkout.html']){
   const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200,route);
   await page.waitForTimeout(250);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
   assert.equal(overflow,false,`${route} overflows at ${width}px`);
  }
  await page.goto(base+'/store/',{waitUntil:'domcontentloaded'});
  await page.locator('#catalog-empty-title').waitFor();
  assert.match(await page.locator('#catalog-empty-title').textContent(),/Catálogo en preparación/);
  assert.equal(await page.locator('.product-card').count(),0);
  assert.deepEqual(errors,[],`browser errors at ${width}px`);
  await page.close();
 }
 const denied=await fetch(base+'/admin/');assert.equal(denied.status,403);
 const productScript=await(await fetch(base+'/data/products.js')).text();assert.match(productScript,/\[\]/);
 console.log('Vista Cloudflare: portada, Store, Odyssey, cuenta y checkout a 390/1440px; panel privado y catálogo borrador correctos.');
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
