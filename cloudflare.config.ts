import {bindings,defineConfig} from 'cf/config';

// Account, domain, Access audience and email must be set in the GRIEGOS account.
export default defineConfig({
 worker:{
  name:'griegos-web-2',
  entrypoint:'./worker/index.mjs',
  compatibilityDate:'2026-11-26',
  assets:{runWorkerFirst:['/admin','/admin/*','/api/*','/data/products.js']},
  env:{
   DB:bindings.d1({name:'griegos-catalog',id:process.env.GRIEGOS_D1_ID}),
   ASSETS:bindings.assets(),
   EMAIL:bindings.sendEmail()
  }
 }
});
