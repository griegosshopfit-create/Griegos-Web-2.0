import {bindings,defineConfig} from 'cf/config';

// Enable email only after the GRIEGOS sender is verified and EMAIL_FROM is set.
const emailEnabled=process.env.GRIEGOS_ENABLE_EMAIL==='1';
export default defineConfig({
 worker:{
  name:'griegos-web-2',
  entrypoint:'./worker/index.mjs',
  compatibilityDate:'2026-11-26',
  assets:{runWorkerFirst:['/admin','/admin/*','/api/*','/data/products.js']},
  env:{
   DB:bindings.d1({name:'griegos-catalog',id:process.env.GRIEGOS_D1_ID}),
   ASSETS:bindings.assets(),
   ...(emailEnabled?{EMAIL:bindings.sendEmail()}:{})
  }
 }
});
