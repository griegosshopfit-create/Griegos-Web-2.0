const {chromium}=require('playwright');
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {startServer}=require('./dev-server.cjs');
(async()=>{
 const server=startServer(0);
 await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
 const base=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try {
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const route=p=>new URL(p,base+'/').href;
 await page.goto(route('pages/odyssey/entrenamientos.html'));
 assert.equal(await page.locator('#ody-programs article').count(),25);
 const programIds=await page.evaluate(()=>window.ODY_PROGRAMS.map(item=>item.id));
 await page.locator('.ody-filter-dropdown summary').first().click();
 await page.locator('input[value="Hipertrofia"]').check();
 assert.equal(await page.locator('#ody-programs article').count(),5);
 await page.locator('.ody-filter-dropdown summary').nth(1).click();
 await page.locator('input[value="Principiante"]').check();
 assert.equal(await page.locator('#ody-programs article').count(),2);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('.ody-filter-dropdown[open]').count(),0);
 await page.locator('[type="reset"]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#ody-programs article').length===25);
 if(process.env.GRIEGOS_CAPTURE){fs.mkdirSync('tmp/visual-check',{recursive:true});await page.screenshot({path:'tmp/visual-check/odyssey-desktop.png',fullPage:true})}
 await page.setViewportSize({width:390,height:844});
 if(process.env.GRIEGOS_CAPTURE)await page.screenshot({path:'tmp/visual-check/odyssey-mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const name of ['nutricion','academy']){
  await page.goto(route(`pages/odyssey/${name}.html`));
  assert.equal(await page.locator('#ody-resource-library article').count(),5);
 }
 const resources=await page.evaluate(()=>({academy:window.ODY_RESOURCES.map(item=>item.id),nutrition:window.ODY_NUTRITION.map(item=>item.id)}));
 const details=[...programIds.map(id=>({url:`pages/odyssey/programa.html?id=${id}`,area:'programas',id})),
   ...resources.academy.map(id=>({url:`pages/odyssey/recurso.html?area=academy&id=${id}`,area:'entrenadores',id})),
   ...resources.nutrition.map(id=>({url:`pages/odyssey/recurso.html?area=nutrition&id=${id}`,area:'alimentacion',id}))];
 for(const detail of details){
  await page.goto(route(detail.url),{waitUntil:'domcontentloaded'});
  const link=page.getByRole('link',{name:'Descargar PDF'});
  assert.equal(await link.count(),1,detail.url);
  assert.equal(await link.getAttribute('href'),route(`assets/academy/pdfs/${detail.area}/${detail.id}.pdf`));
  assert.equal((await page.request.get(await link.getAttribute('href'))).status(),200);
  await page.locator('.ody-article-visual').evaluate(image=>image.decode());
  assert.equal(await page.getByText('Documento pendiente de publicación').count(),0);
 }
 assert.deepEqual(errors,[]);
 console.log('Filtros, bibliotecas, 35 fichas/PDF/portadas, consola y ancho móvil correctos.');
 } finally {await browser?.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
