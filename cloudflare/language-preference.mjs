/* FORM LVDV: a user's most recent locale selection wins over stale status responses. */
const original = "function lang179(){if(!me||!window.formiaLang)return;if(me.lang&&me.lang!==formiaLang())formiaSetLang(me.lang,{silent:true});else if(!me.lang){let l=formiaLang();api('set_lang',{lang:l}).then(()=>{if(me)me.lang=l}).catch(()=>{})}}\nfunction saveLang179(l){if(!token||!me||me.lang===l)return;api('set_lang',{lang:l}).then(()=>{if(me)me.lang=l}).catch(()=>{})}";
const replacement = `let localeOwner179=null,localePending179=null,localeWrite179=null,localeAck179=null,localeRetry179=0;
function localeValid179(l){return !!window.formiaLangs?.some(x=>x[0]===l)}
function localeKey179(id){return 'formia_lang_pending:'+id}
function localeStore179(id,l){try{if(l)localStorage.setItem(localeKey179(id),l);else localStorage.removeItem(localeKey179(id))}catch(e){}}
function localeAccount179(){
 const id=me?.userId||null;if(id===localeOwner179)return id;
 localeOwner179=id;localePending179=null;localeAck179=null;localeRetry179=0;
 if(id){try{const l=localStorage.getItem(localeKey179(id));if(localeValid179(l))localePending179={id,lang:l}}catch(e){}}
 return id;
}
function localeFlush179(){
 const p=localePending179;if(!p||localeWrite179||!token||p.id!==me?.userId||Date.now()<localeRetry179)return;
 const session=token;const task=api('set_lang',{lang:p.lang});localeWrite179=task;
 task.then(()=>{
   if(token!==session||me?.userId!==p.id)return;
   me.lang=p.lang;localeAck179={id:p.id,lang:p.lang,until:Date.now()+15000};
   if(localePending179===p){localePending179=null;localeStore179(p.id,null)}
 }).catch(()=>{if(token===session&&me?.userId===p.id)localeRetry179=Date.now()+5000;})
 .finally(()=>{if(localeWrite179===task)localeWrite179=null;if(localePending179&&localePending179!==p)localeFlush179()});
}
function lang179(){
 if(!me||!window.formiaLang)return;
 const id=localeAccount179();if(!id)return;
 if(localePending179){
  if(localePending179.lang!==formiaLang())formiaSetLang(localePending179.lang,{silent:true});
  localeFlush179();return;
 }
 if(localeAck179&&localeAck179.id===id){
   if(me.lang===localeAck179.lang)localeAck179=null;
   else if(Date.now()<localeAck179.until){if(formiaLang()!==localeAck179.lang)formiaSetLang(localeAck179.lang,{silent:true});return}
   else localeAck179=null;
 }
 if(localeValid179(me.lang)){if(me.lang!==formiaLang())formiaSetLang(me.lang,{silent:true});}
 else saveLang179(formiaLang());
}
function saveLang179(l){
 if(!token||!me||!localeValid179(l))return;
 const id=localeAccount179();if(!id)return;
 if(!localePending179&&!localeWrite179&&me.lang===l)return;
 if(localePending179?.lang===l){localeFlush179();return}
 localePending179={id,lang:l};localeRetry179=0;
 localeStore179(id,l);localeFlush179();
}
window.addEventListener('online',()=>{localeRetry179=0;localeFlush179()});`;
export function patchLanguagePreference36(html){
 const start=html.indexOf(original);
 if(start<0||html.indexOf(original,start+original.length)>=0)throw new Error('Language preference anchor missing or ambiguous.');
 return html.slice(0,start)+replacement+html.slice(start+original.length);
}
