/* Developer-only static translation preparation, no network calls, no account or project reads.
   Usage: node scripts/locale-catalog.mjs collect > locale-source.review.json
          node scripts/locale-catalog.mjs validate locale-source.review.json translated.json
   The collection is a review queue, not a completeness claim: audit uncatalogued dynamic strings
   separately, review for sensitive material before any external translation, and test runtime.
*/
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const planned=['ar','ru','hi','zh-Hans','tr'];
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,24);
const placeholders=s=>(s.match(/\{\d+\}/g)||[]).sort().join('|');
const sensitive=s=>/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|https?:\/\/|\b(?:password|token|secret|api[_ -]?key)\s*[:=]\s*\S{8,}|\b\d{9,}\b|\b(?:Laura Vanessa|Laura Dur[aá]n|Dur[aá]n V[aá]squez)\b/i.test(s);
function collectHtml(html,c){
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
  if(m[1].includes('formia-i18n-dict')||m[2].includes('supplemental ES → EN, FR, PT, DE, IT translations.')||m[2].startsWith('Object.assign(window.FORMIA_I18N'))vm.runInContext(m[2],c,{timeout:3000});
 }
 const fac=html.match(/function digital34TextFactory\(\)\{[\s\S]*?\n\}/);
 if(fac){vm.runInContext(fac[0]+'\ndigital34TextFactory()',c,{timeout:3000});}
}
if(process.argv[2]==='collect'){
 const c=vm.createContext({window:null,formiaLang:()=> 'es'});c.window=c;
 const html=(await import(pathToFileURL(process.cwd()+'/cloudflare/atelier.mjs').href)).default;
 collectHtml(html,c);
 const editor={...c.FORMIA_I18N,...c.FORMIA_DIGITAL_I18N};
 collectHtml(fs.readFileSync('public/index.html','utf8'),c);
 vm.runInContext(fs.readFileSync('public/i18n-extra.js','utf8'),c,{timeout:3000});
 const all={...editor,...c.FORMIA_I18N};
 const entries=Object.keys(all).filter(s=>s.trim().length>0&&!sensitive(s)).sort().map(source=>({id:hash(source),source}));
 console.log(JSON.stringify({localeTargets:planned,reviewRequired:true,excluded:Object.keys(all).length-entries.length,entries},null,2));
}else if(process.argv[2]==='validate'){
 const catalog=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),translated=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
 const errors=[];
 for(const row of catalog.entries){
   const translations=translated[row.id]||{};
   for(const l of planned){const t=translations[l];if(typeof t!=='string'||!t.trim())errors.push([row.id,l,'missing']);else if(placeholders(t)!==placeholders(row.source))errors.push([row.id,l,'placeholder mismatch']);}
 }
 console.log(JSON.stringify({keys:catalog.entries.length,languages:planned,failures:errors.length,sample:errors.slice(0,30)},null,2));if(errors.length)process.exitCode=1;
}else{console.error('Use collect or validate.');process.exitCode=1;}
