import { phoneRequest60, isAccountDocument60, isStandaloneAccount60, requiresPhoneApiBlock60, deviceError60, deviceNotice60, deviceBootstrap60, mobileLanding60 } from './device-access60.mjs';
import landing from './landing.mjs';
import {patchTrialShell} from './trial-shell.mjs';
import {expireReviews} from './trial-identity.mjs';
import { patchLanguagePreference36 } from './language-preference.mjs';
import { makeApi } from './api.mjs';
import { submit } from './submissions.mjs';
import { eligible, message, reminderUntil } from './reminders.mjs';
import atelier from './atelier.mjs';
import { createHash } from 'node:crypto';
let shellPreferenceCache36=null;
const publicLanding60=mobileLanding60(landing);
const deviceHead60={landing:deviceBootstrap60('landing'),phone:deviceBootstrap60('landing',true),account:deviceBootstrap60('account')};
const addDeviceVary60=headers=>headers.append('vary','User-Agent, Sec-CH-UA-Mobile');
const allowedGet=new Set(['config','diagnostic','verify','status','account','atelier','projects','project','backup_get','admin','retract_status']);
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const error=(status,message,extra={})=>json({error:message,...extra},status);
const stateStub=env=>env.LDV_STATE.get(env.LDV_STATE.idFromName('formldv-production-v1'));
// Report only safe diagnostic categories; never log addresses, credentials,
// email contents, verification links or raw provider responses.
function mailProblem(status,detail=''){
 if(status===401)return 'RESEND_AUTH: clave API inválida o no reconocida.';
 if(status===403){
  if(/testing email|own email|own address|test email/i.test(detail))return 'RESEND_TEST_RECIPIENT: el remitente de prueba solo permite destinatarios autorizados.';
  if(/domain|verified|verification/i.test(detail))return 'RESEND_DOMAIN: el dominio remitente no está verificado o autorizado.';
  return 'RESEND_PERMISSION: acceso denegado por Resend; revisa permisos y remitente.';
 }
 if(status===400||status===422)return 'RESEND_VALIDATION: Resend rechazó el formato del correo o remitente.';
 if(status===429)return 'RESEND_LIMIT: se alcanzó un límite de envío de Resend.';
 if(status>=500)return 'RESEND_SERVICE: el proveedor de correo no está disponible.';
 return 'RESEND_HTTP_'+status+': el proveedor rechazó la solicitud.';
}
async function deliverMail(env,to,subject,text){
 const key=String(env.LDV_RESEND_KEY||'').trim(),from=String(env.LDV_MAIL_FROM||'').trim();
 if(!key.startsWith('re_'))return 'RESEND_KEY_FORMAT: la clave configurada no comienza por re_.';
 if(!from)return 'RESEND_FROM_MISSING: falta el remitente autorizado.';
 try{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({from,to:[to],subject,text})});
  if(r.ok)return null;
  if(r.status>=300&&r.status<400)return 'RESEND_REDIRECT: redirección no autorizada; no se reenviaron las credenciales.';
  let detail='';try{const payload=await r.json();if(typeof payload.message==='string')detail=payload.message.slice(0,2000)}catch{}
  return mailProblem(r.status,detail);
 }catch(e){
  const message=String(e?.message||'');
  if(e?.name==='TimeoutError'||e?.name==='AbortError')return 'RESEND_TIMEOUT: se agotó el tiempo de conexión con Resend.';
  if(/header|bytestring|invalid character/i.test(message))return 'RESEND_HEADER: revisa el formato de la clave API en Cloudflare.';
  if(/redirect/i.test(message))return 'RESEND_REDIRECT: error de compatibilidad en la redirección.';
  if(/dns|resolve|name resolution/i.test(message))return 'RESEND_DNS: no se pudo resolver el servidor de Resend.';
  if(/ssl|tls|certificate/i.test(message))return 'RESEND_TLS: fallo de conexión HTTPS.';
  if(/different request|request context/i.test(message))return 'RESEND_CONTEXT: fallo de contexto de ejecución de Cloudflare.';
  return 'RESEND_NETWORK: Cloudflare no logró completar la conexión con Resend.';
 }
}

// One Google Ads installation per top-level document. No conversion on navigation.
const adsHead = `<script id="form-ads-base">
(function(){
  if(location.hostname!=='form.lvdv.workers.dev'||window.formAdsReady)return;
  const params=new URLSearchParams(location.search);
  if(params.get('open')==='admin')return;
  const layer=window.dataLayer=window.dataLayer||[];
  window.gtag=function(){layer.push(arguments)};
  const tag=window.gtag;
  tag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  tag('set','ads_data_redaction',true);
  tag('set',{page_location:location.origin+location.pathname,page_referrer:'',allow_enhanced_conversions:false,allow_ad_personalization_signals:false});
  tag('js',new Date());
  tag('config','AW-18554808819',{send_page_view:false});
  function load(src,id,retry){
    if(document.getElementById(id))return;
    const s=document.createElement('script');
    s.id=id;s.async=true;s.referrerPolicy='no-referrer';s.src=src;
    if(retry)s.onerror=function(){setTimeout(function(){
      if(document.getElementById(id)===s){s.remove();load(src,id,false)}
    },2000)};
    document.head.appendChild(s);
  }
  function start(){
    const url=new URL(location.href);
    if(url.searchParams.get('open')==='admin'||/token|payerid|password|email|verify_code/i.test(url.search+url.hash))return false;
    load('https://www.googletagmanager.com/gtag/js?id=AW-18554808819','formSignupTag',true);
    if(!params.has('registro')&&!params.has('payment')){
      load('https://www.googletagmanager.com/gtm.js?id=GTM-54LNVKHS','formGtmContainer',false);
    }
    return true;
  }
  // Only the existing successful, explicitly opted-in actions call this function.
  window.formAdsReady=function(details){
    if(!start())return;
    tag('consent','update',{ad_storage:'granted',ad_user_data:'granted'});
    let ended=false;
    function reset(){if(!ended){ended=true;tag('consent','update',{ad_storage:'denied',ad_user_data:'denied'})}}
    setTimeout(reset,5000);
    tag('event','conversion',{...details,event_callback:reset,event_timeout:3000});
  };
  if(!start())window.addEventListener('load',start,{once:true});
})();
</script>`;

export default {
 async fetch(req,env){
  const url=new URL(req.url),phone60=phoneRequest60(req),navigation60=['GET','HEAD'].includes(req.method);
  if(url.pathname==='/device-required'&&navigation60)return deviceNotice60(req,url);
  if(['/api','/.netlify/functions/api','/submissions'].includes(url.pathname)){
   if(requiresPhoneApiBlock60(req,url)){
    if(navigation60&&(url.searchParams.get('action')==='verify'||req.headers.get('sec-fetch-dest')==='document'))return deviceNotice60(req,url);
    return error(403,deviceError60(req,url),{code:'TABLET_OR_COMPUTER_REQUIRED'});
   }
   try{return await stateStub(env).fetch(req)}catch(e){console.error('LDV Worker API failure',e.name);return error(503,'Servidor temporalmente no disponible. Consulta los registros de Cloudflare.');}
  }
  // Only account documents are gated. Videos, public questions and all
  // other public assets retain their existing routing and cache behavior.
  if(navigation60&&phone60&&isAccountDocument60(url))return deviceNotice60(req,url);
  if(navigation60&&isStandaloneAccount60(url)){
   const r=await env.ASSETS.fetch(req);
   if(!r.ok||!String(r.headers.get('content-type')).includes('text/html'))return r;
   const headers=new Headers(r.headers);headers.delete('content-length');headers.delete('etag');headers.set('cache-control','no-cache');addDeviceVary60(headers);
   if(req.method==='HEAD')return new Response(null,{status:r.status,headers});
   return new HTMLRewriter().on('head',{element(element){element.prepend(deviceHead60.account,{html:true})}}).transform(new Response(r.body,{status:r.status,headers}));
  }
  // The editor is served through the authenticated API.
  const isShell=url.pathname==='/'||/^\/index(?:\.html)?\/?$/i.test(url.pathname);
  if(!isShell||!navigation60)return env.ASSETS.fetch(req);
  const showLanding=!isAccountDocument60(url);
  let shellHtml,headers;
  if(showLanding){
   headers=new Headers({'content-type':'text/html; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'});
   addDeviceVary60(headers);
   if(req.method==='HEAD')return new Response(null,{headers});
   shellHtml=publicLanding60;
  }else{
  const requestHeaders=new Headers(req.headers);
  requestHeaders.delete('if-none-match');requestHeaders.delete('if-modified-since');
  const assetUrl60=new URL(req.url);assetUrl60.pathname='/';
  const response=await env.ASSETS.fetch(new Request(assetUrl60,{method:req.method,headers:requestHeaders}));
  if(!response.ok||!String(response.headers.get('content-type')).includes('text/html'))return response;
  headers=new Headers(response.headers);
  headers.delete('etag');headers.delete('content-length');headers.set('cache-control','no-cache');addDeviceVary60(headers);
  if(req.method==='HEAD')return new Response(null,{status:response.status,headers});
  const assetTag=response.headers.get('etag');
  if(assetTag&&shellPreferenceCache36?.etag===assetTag){shellHtml=shellPreferenceCache36.html;response.body?.cancel().catch(()=>{});}
  else{shellHtml=patchTrialShell(patchLanguagePreference36(await response.text()));if(assetTag)shellPreferenceCache36={etag:assetTag,html:shellHtml};}
  }
  return new HTMLRewriter().on('head',{element(element){
    element.prepend((showLanding?(phone60?deviceHead60.phone:deviceHead60.landing):deviceHead60.account)+adsHead,{html:true});
  }}).on('script#formia-i18n',{element(element){
    element.replace('<script src="/i18n-extra.js?v=35"></script><script src="/i18n-review57.js?v=57"></script><script id="formia-i18n" src="/i18n-runtime.js?v=57"></script>',{html:true});
  }}).transform(new Response(shellHtml,{status:200,headers}));
 },
 async scheduled(event,env,ctx){ctx.waitUntil(stateStub(env).fetch('https://internal.invalid/__scheduled').then(async r=>{if(!r.ok)throw Error('Recordatorios pendientes: '+r.status);}).catch(e=>console.error(e.message)));}
};
export class LdvState {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.api=makeApi(env,atelier);this.tail=Promise.resolve();ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS state_chunks (idx INTEGER PRIMARY KEY, data TEXT NOT NULL)');}
 // Serialize all requests, including cron, across awaits. Durable Object is the single writer.
 fetch(req){const p=this.tail.then(()=>this.handle(req));this.tail=p.catch(()=>{});return p.then(result=>typeof result==='function'?result():result).catch(e=>{console.error('LDV state failure',e.name);return error(503,'Servicio temporalmente no disponible.');});}
 load(){const rows=this.ctx.storage.sql.exec('SELECT data FROM state_chunks ORDER BY idx').toArray(),raw=rows.length?rows.map(r=>r.data).join(''):null;const d=raw!==null?JSON.parse(raw):this.api.initial();this.loadedState54=raw;return d;}
 save(d){const value=JSON.stringify(d),previous=this.loadedState54;this.loadedState54=null;if(value===previous)return;const parts=[];for(let i=0;i<value.length;){let end=Math.min(value.length,i+32768);if(end<value.length&&/[\uD800-\uDBFF]/.test(value[end-1]))end--;parts.push(value.slice(i,end));i=end;}this.ctx.storage.transactionSync(()=>{const sql=this.ctx.storage.sql;const old=sql.exec('SELECT idx,data FROM state_chunks ORDER BY idx').toArray();for(let i=0;i<parts.length;i++)if(old[i]?.data!==parts[i])sql.exec('INSERT INTO state_chunks(idx,data) VALUES(?,?) ON CONFLICT(idx) DO UPDATE SET data=excluded.data',i,parts[i]);if(old.length>parts.length)sql.exec('DELETE FROM state_chunks WHERE idx>=?',parts.length);});}
 async handle(req){const url=new URL(req.url),a=url.searchParams.get('action')||'config',E=this.env;
  if(url.hostname==='internal.invalid'&&url.pathname==='/__scheduled')return this.reminders();
  if(url.pathname==='/submissions')return submit(req,E,()=>this.allowSubmission(req));
  const missing=this.api.missing();if(missing.length)return error(503,'Falta configuración del servidor: '+missing.join(', '),{configured:false,missing});
  if(!['GET','POST'].includes(req.method))return error(405,'Método inválido.');
  if(req.method==='GET'&&!allowedGet.has(a))return error(405,'Usa POST.');
  if(req.method==='POST'&&a!=='paypal_webhook'&&req.headers.get('origin')&&req.headers.get('origin')!==new URL(E.LDV_SITE_URL).origin)return error(403,'Origen inválido. Revisa LDV_SITE_URL.');
  let b={};if(req.method==='POST'){try{const raw=await req.text();if(new TextEncoder().encode(raw).length>4500000)return error(413,'Archivo demasiado grande.');b=JSON.parse(raw||'{}');if(!b||typeof b!=='object'||Array.isArray(b))return error(400,'Datos inválidos.');}catch{return error(400,'JSON inválido.');}}
  // A missing mail service must not claim the owner setup request has been delivered.
  if(['owner_request','recover','email_test'].includes(a)&&!(E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM))return error(503,'Falta configurar el servicio de correo.');
  if(a==='config'||a==='diagnostic'||a==='paypal_webhook'){
   const sync=this.api.syncHook(this.ctx.storage).catch(()=>console.warn('PayPal listener unavailable'));
   if(a==='paypal_webhook')await sync;else this.ctx.waitUntil(sync);
  }
  const d=this.load(),mail=[];let r=await this.api.route(d,a,b,req,url,req.headers.get('cf-connecting-ip')||'unknown',mail);this.save(d);
  const finishMail=async()=>{let failed=false,mailDiagnostic='';for(const args of mail){const problem=await deliverMail(E,...args);if(problem){failed=true;mailDiagnostic=problem;console.error('LDV correo: '+problem)}}
  if(failed&&['owner_request','recover','email_test'].includes(a))return error(503,a==='owner_request'?'No se pudo enviar el correo. '+mailDiagnostic:'No se pudo enviar el correo. Comprueba Resend y reintenta.');
  if(failed&&r.headers.get('content-type')==='application/json')return json({...await r.json(),emailWarning:true},r.status);
  return r;};
  // Trial mail delivery uses no mutable state: release the serialized state queue after the saved update.
  if(mail.length&&['signup','resend_verification','trial_confirm','trial_decide'].includes(a))return finishMail;
  return finishMail();
 }
 allowSubmission(req){const sql=this.ctx.storage.sql,now=Date.now(),window=Math.floor(now/3600000),ip=createHash('sha256').update(req.headers.get('cf-connecting-ip')||'unknown').digest('hex');sql.exec('CREATE TABLE IF NOT EXISTS submission_limits (k TEXT PRIMARY KEY, w INTEGER NOT NULL, n INTEGER NOT NULL)');return this.ctx.storage.transactionSync(()=>{sql.exec('DELETE FROM submission_limits WHERE w<?',window);const keys=[['ip:'+ip,8],['global',100]];for(const [k,max] of keys){const row=sql.exec('SELECT n FROM submission_limits WHERE k=? AND w=?',k,window).toArray()[0];if((row?.n||0)>=max)return false;}for(const [k] of keys)sql.exec('INSERT INTO submission_limits(k,w,n) VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1',k,window);return true;});}
 async reminders(){const E=this.env;if(this.api.missing().length)return error(503,'Falta configurar servidor.');const d=this.load();if(expireReviews(d))this.save(d);if(!E.LDV_RESEND_KEY||!E.LDV_MAIL_FROM)return error(503,'Falta configurar correo.');let sent=0,failed=0;const start=Date.now();for(const u of Object.values(d.users).filter(u=>eligible(u)).sort((a,b)=>Date.parse(reminderUntil(a))-Date.parse(reminderUntil(b)))){if(Date.now()-start>18000||sent+failed>=10)break;const until=reminderUntil(u),key=createHash('sha256').update(u.id+'|'+until).digest('hex');try{const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(4000),headers:{Authorization:'Bearer '+E.LDV_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':'ldv-renewal-'+key},body:JSON.stringify({from:E.LDV_MAIL_FROM,to:[u.email],...message(u,E.LDV_SITE_URL)})});if(!r.ok)throw Error('mail');u.m.reminder_sent_for=until;this.save(d);sent++;}catch{failed++;console.error('LDV recordatorio pendiente');}}return json({sent,failed},failed?503:200);}
}
