import {trialEmail} from './trial-mail.mjs';
import {countries,validateClaim,createReview,publicReview,expireReviews,listReviews,reviewDetail,decideReview,turnstileConfig,verifyTurnstile} from './trial-identity.mjs';
import {captureNet,monthKey,report} from './referrals.mjs';
import {randomBytes,randomUUID,createHash,scryptSync,timingSafeEqual,createHmac} from 'node:crypto';
export function makeApi(E, atelier){
const OWNER='lauraduran1924@gmail.com', DAY=86400000, PRICE=15000;
const sha=s=>createHash('sha256').update(String(s)).digest('hex'), token=()=>randomBytes(32).toString('hex'), iso=(t=Date.now())=>new Date(t).toISOString();
const eq=(a,b)=>{a=Buffer.from(String(a));b=Buffer.from(String(b));return a.length===b.length&&timingSafeEqual(a,b)};
const hash=s=>{let salt=token();return salt+':'+scryptSync(String(s),salt,64).toString('hex')};
const check=(s,h)=>{if(!h)return false;let [salt,v]=h.split(':');return eq(scryptSync(String(s),salt,64).toString('hex'),v)};
const pin=s=>createHmac('sha256',E.LDV_PIN_PEPPER).update(String(s)).digest('hex');
const validEmail=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&s.length<=254;
const email=b=>String(b.email||'').trim().toLowerCase(), pw=b=>String(b.password||''), goodPw=s=>s.length>=12&&s.length<=256;
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const err=(status,error,extra={})=>response({error,...extra},status);
const initial=()=>({users:{},sessions:{},links:{},payments:[],notices:[],activity:[],projects:{},backups:{},limits:{},retracts:[],paypalUser:E.LDV_PAYPAL_ME||''});
const PAYPAL_CLIENT_ID_DEFAULT='EOiApPF3MFzps_6CCdnw1OYRR1ONPuy4-4dT6Grmu642dYPzg8rPGYf4TmAauxQBUBugvOJ2fzmrIO9q';
const ppId=()=>E.PAYPAL_CLIENT_ID||PAYPAL_CLIENT_ID_DEFAULT;
const ppReady=()=>E.PAYPAL_MODE==='live'&&!!E.PAYPAL_CLIENT_SECRET&&!!ppId()&&!!E.PAYPAL_MERCHANT_ID;
const ppSetup=()=>({source:'environment',mode:E.PAYPAL_MODE||'',clientId:ppId(),secretStored:!!E.PAYPAL_CLIENT_SECRET,payeeEmail:E.LDV_PAYPAL_EMAIL||OWNER,missing:[...(!E.PAYPAL_CLIENT_SECRET?['PAYPAL_CLIENT_SECRET']:[]),...(!E.PAYPAL_MERCHANT_ID?['PAYPAL_MERCHANT_ID']:[]),...(E.PAYPAL_MODE!=='live'?['PAYPAL_MODE=live']:[])]});
const ppFailure=(stage,status=0)=>Object.assign(Error('PayPal '+stage),{paypalStage:stage,paypalStatus:status});
async function ppRequest(path,method='GET',body,requestId){
 const base='https://api-m.paypal.com';
 let stage='AUTH_CONNECTION';
 try{
  const auth=await fetch(base+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(ppId()+':'+E.PAYPAL_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',signal:AbortSignal.timeout(6000),redirect:'manual'});
  if(!auth.ok)throw ppFailure('AUTH_HTTP',auth.status);
  stage='AUTH_TOKEN';const {access_token}=await auth.json();if(!access_token)throw ppFailure('AUTH_TOKEN');
  stage='API_CONNECTION';
  const r=await fetch(base+path,{method,headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json',...(requestId?{'PayPal-Request-Id':requestId,Prefer:'return=representation'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000),redirect:'manual'});
  if(!r.ok)throw ppFailure('API_HTTP',r.status);
  stage='API_RESPONSE';return r.status===204?{}:await r.json();
 }catch(e){
  if(e?.paypalStage)throw e;
  throw ppFailure(stage+(e?.name==='TimeoutError'||e?.name==='AbortError'?'_TIMEOUT':''));
 }
}
const usedTxn=(d,txn)=>d.payments.some(p=>['PAYPAL-MANUAL:','PAYPAL:'].some(prefix=>p.reference===prefix+txn));

const missing=()=>['LDV_SITE_URL','LDV_PIN_PEPPER'].filter(k=>!E[k] || (k==='LDV_PIN_PEPPER' && E[k].length<32));
function record(d,u,event,detail=''){d.activity.unshift({user_id:u?.id||null,event,detail,created_at:iso()});d.activity=d.activity.slice(0,5000)}
// Migrate the existing approved tester hashes once; later changes live in private server state.
const testerHashes=new Set(['f85ee62c3a757c50bf76abe22b46f1e0c9ea55370ebfc52bc69eb8b16d0f2094','783fcc302a17365a77115f0f9b44ab7a0d787237a797ca9ee4e8abc691543918']);
function exemptions(d){
 if(!Array.isArray(d.paymentExemptions)){
  const configured=E.LDV_TESTER_EMAILS===undefined?null:String(E.LDV_TESTER_EMAILS).split(/[\s,;]+/).map(v=>v.trim().toLowerCase()).filter(validEmail);
  const known=[...(configured||[]),...Object.values(d.users).map(u=>u.email)];
  d.paymentExemptions=[...testerHashes].filter(key=>configured===null||configured.some(v=>sha(v)===key)).map(key=>({key,email:known.find(v=>sha(v)===key)||null}));
 }
 return d.paymentExemptions;
}
// Referral codes do not grant payment exemption. Retain retired codes and attribution.
 function referralCodes(d){
  const list=exemptions(d), registry=d.referralCodes||=[];
  for(const x of list){
   let r=registry.find(v=>v.key===x.key);
   if(!r){
    let code;do{code='LDV-'+(parseInt(randomBytes(4).toString('hex'),16)%(36**4)).toString(36).toUpperCase().padStart(4,'0');}while(registry.some(v=>v.code===code));
    r={key:x.key,email:x.email||null,code};registry.push(r);
   }else if(x.email&&!r.email)r.email=x.email;
  }
  return registry;
 }
 const activeReferral=(d,code)=>referralCodes(d).find(r=>r.code===code&&exemptions(d).some(x=>x.key===r.key));
 const testerAllowed=(d,email)=>email!==OWNER&&exemptions(d).some(x=>x.key===sha(email));
 const validScreenLimit=n=>Number.isSafeInteger(n)&&n>=1;
 const exemptScreenLimit=entry=>validScreenLimit(entry?.screenLimit)?entry.screenLimit:2;
 const screenLimit=(d,u)=>u.email===OWNER?1:exemptScreenLimit(exemptions(d).find(x=>x.key===sha(u.email)));
 function trimScreens(d,u,limit){
  const sessions=Object.entries(d.sessions).filter(([,session])=>session.id===u.id).sort((a,b)=>b[1].until-a[1].until||b[1].absolute-a[1].absolute);
  for(const [key] of sessions.slice(limit))delete d.sessions[key];
 }
const trialAccess=u=>{const m=u.m||{};return !u.blocked&&!m.suspended_at&&!m.revoked_at&&!m.started_at&&Date.parse(m.trial_until)>Date.now()};
 const paidAccess=u=>{let m=u.m||{};return !m.suspended_at&&!m.revoked_at&&Date.parse(m.valid_until)>Date.now()};
function member(d,u){let m=u.m||{},testAccess=testerAllowed(d,u.email)&&u.testerEmailVerified===true&&!u.blocked&&!m.suspended_at&&!m.revoked_at,trial=!testAccess&&trialAccess(u),access=testAccess||paidAccess(u)||trial;return {trialAccess:trial,trialUntil:m.trial_until||null,access:!!access,state:m.suspended_at?'suspended':access?'active':(m.valid_until||m.trial_until)?'expired':'pending',suspended:!!m.suspended_at,startedAt:m.started_at||(trial?(m.trial_started_at||u.createdAt):null),validUntil:testAccess?null:trial?m.trial_until:m.valid_until||null,cancelledAt:m.cancelled_at||null,suspendedAt:m.suspended_at||null,...(testAccess?{testAccess:true}:{})}}
const manual=d=>({email:E.LDV_PAYPAL_EMAIL||OWNER,user:d.paypalUser||E.LDV_PAYPAL_ME||'',link:(d.paypalUser||E.LDV_PAYPAL_ME)?'https://paypal.me/'+(d.paypalUser||E.LDV_PAYPAL_ME)+'/150USD':(E.LDV_PAYPAL_LINK||'https://www.paypal.com/ncp/payment/49SZAFBRQG5Y6'),price:150,currency:'USD'});
const safeUser=(d,u)=>({id:u.id,country:u.country||null,email:u.email,name:u.name,verified:u.verified,createdAt:u.createdAt,lastSignIn:u.lastSignIn,lang:u.lang||null,referralCode:u.referralCode||null,blocked:!!u.blocked,...member(d,u)});
function analyticsEvent(d,u,event){const a=d.analyticsEvents||=[];a.push({user_id:u.id,event,created_at:iso()});if(a.length>50000)a.splice(0,a.length-50000);}
function analyticsData(d,ownerId){const entries=referralCodes(d),months=[...new Set(d.payments.filter(p=>Number.isFinite(Date.parse(p.referralPaidAt||p.confirmed_at))).map(p=>monthKey(p.referralPaidAt||p.confirmed_at)))];return {events:(d.analyticsEvents||[]).filter(e=>e.user_id!==ownerId),projectCounts:Object.entries(d.projects||{}).filter(([id])=>id!==ownerId).map(([user_id,ps])=>({user_id,count:Object.keys(ps||{}).length})),commissions:entries.flatMap(e=>months.flatMap(m=>report(d,e,m).rows.map(r=>({...r,code:e.code})))),payouts:(d.referralPayouts||[]).map(({code,month,cents})=>({code,month,cents}))};}
function revoke(d,id){for(let k in d.sessions)if(d.sessions[k].id===id)delete d.sessions[k]}
function rate(d,k,max,period=900000){let r=d.limits[k];if(!r||r.until<Date.now())r=d.limits[k]={n:0,until:Date.now()+period};return ++r.n<=max}
function sendTesterVerification(d,u,mail){let t=issueLink(d,u,'tester_verify');mail.push([u.email,'Confirma tu correo para probar FORM LDV',E.LDV_SITE_URL.replace(/\/$/,'')+'/.netlify/functions/api?action=verify&token='+t+'\nEnlace válido durante una hora. Ábrelo solamente si tú creaste esta cuenta.']);}
function sendTrialVerification(d,u,mail){const t=issueLink(d,u,'trial_verify'),m=trialEmail(u.lang,'confirm');mail.push([u.email,m.subject,m.text+'\n'+E.LDV_SITE_URL.replace(/\/$/,'')+'/trial-confirm.html#token='+t+'&lang='+encodeURIComponent(u.lang||'es')]);}
function issueLink(d,u,kind){let t=token();for(let k in d.links)if(d.links[k].id===u.id&&d.links[k].kind===kind)delete d.links[k];d.links[sha(t)]={id:u.id,kind,until:Date.now()+3600000};return t}
async function send(to,subject,text){let r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+E.LDV_RESEND_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({from:E.LDV_MAIL_FROM,to:[to],subject,text})});if(!r.ok)throw Error('Correo no disponible');}
async function captureOrder(d,u,id,verifiedEvent=''){const orders=d.ppOrders||={},m=u.m||={},now=Date.now();if(!Object.hasOwn(orders,id)||orders[id].user_id!==u.id)return err(403,'Orden no asociada a esta cuenta.');let order=orders[id];if(order.checkout_status==='completed')return response({ok:true,valid_until:order.valid_until});
  try{let o=await ppRequest('/v2/checkout/orders/'+id);if(o.purchase_units?.length!==1||o.purchase_units[0].payee?.merchant_id!==E.PAYPAL_MERCHANT_ID||o.purchase_units[0].custom_id!==u.id)return err(409,'No se pudo verificar la cuenta receptora de PayPal.');if(o.status==='APPROVED'){
    const amount=o.purchase_units[0].amount;
    if(o.id!==id||amount?.currency_code!=='USD'||amount?.value!=='150.00')return err(409,'El pedido no corresponde a USD 150.');
    await ppRequest('/v2/checkout/orders/'+id+'/capture','POST',{},order.capture_request);o=await ppRequest('/v2/checkout/orders/'+id);}
   let units=o.purchase_units||[],unit=units[0],caps=unit?.payments?.captures||[],cap=caps[0];
   if(o.id!==id||units.length!==1||unit.custom_id!==u.id||unit.payee?.merchant_id!==E.PAYPAL_MERCHANT_ID||caps.length!==1||o.status!=='COMPLETED'||cap.status!=='COMPLETED'||cap.amount?.currency_code!=='USD'||cap.amount?.value!=='150.00'||!/^[A-Z0-9]{6,40}$/.test(cap.id||''))return err(409,'PayPal aún no ha confirmado un pago completo de USD 150. Vuelve a comprobar el estado.');
   if(usedTxn(d,cap.id))return err(409,'Transacción ya registrada. Consulta con administración.');
   let active=paidAccess(u),until=iso((active?Date.parse(m.valid_until):now)+30*DAY);if(!active)m.started_at=iso();m.valid_until=until;m.cancelled_at=null;m.revoked_at=null;let ref='PAYPAL:'+cap.id;d.payments.push({reference:ref,email:u.email,user_id:u.id,amount_cents:PRICE,currency:'USD',confirmed_at:iso(),valid_until:until,payment_status:'approved',verified_webhook_id:verifiedEvent||'PayPal Orders API',referralNetCents:captureNet(cap),referralNetSource:captureNet(cap)===null?null:'PayPal',referralPaidAt:Number.isFinite(Date.parse(cap.create_time))?cap.create_time:iso()});order.checkout_status='completed';order.valid_until=until;for(let n of d.notices)if(n.user_id===u.id&&n.txn===cap.id&&n.status==='pendiente')n.status='activada';record(d,u,'payment',ref);return response({ok:true,valid_until:until});
  }catch{return err(502,'No se pudo comprobar el pago con PayPal. No pagues de nuevo: reintenta confirmar la misma orden.');}
}
// Register just this production listener. Preserve other subscriptions and never trust an incoming webhook ID.
let hookId=E.PAYPAL_WEBHOOK_ID||'',hookStatus='pending',syncing;
async function syncHook(storage){
 if(!ppReady()||E.LDV_SITE_URL!=='https://form.lvdv.workers.dev')return;
 if(syncing)return syncing;
 syncing=(async()=>{
   const key='paypal-listener-v1:'+sha(ppId()),existing=await storage.get(key);
   if(existing?.id)hookId=existing.id;
   if(existing?.next>Date.now()){hookStatus=existing.status;return}
   const path='/v1/notifications/webhooks',target=E.LDV_SITE_URL+'/api?action=paypal_webhook';
   const events=['CHECKOUT.ORDER.APPROVED','PAYMENT.CAPTURE.COMPLETED','PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED'];
   const covers=h=>h.event_types?.some(e=>e.name==='*')||events.every(n=>h.event_types?.some(e=>e.name===n));
   try{
     const list=await ppRequest(path);
     if(!Array.isArray(list.webhooks))throw Error('list');
     let h=list.webhooks.find(x=>x.url===target)||list.webhooks.find(x=>x.url===E.LDV_SITE_URL+'/.netlify/functions/api?action=paypal_webhook');
     if(!h)h=await ppRequest(path,'POST',{url:target,event_types:events.map(name=>({name}))});
     if(!h?.id||![target,E.LDV_SITE_URL+'/.netlify/functions/api?action=paypal_webhook'].includes(h.url))throw Error('listener');
     const detail=path+'/'+encodeURIComponent(h.id);
     if(!covers(h)){
       const names=new Set([...(h.event_types||[]).map(e=>e.name),...events]);
       await ppRequest(detail,'PATCH',[{op:'replace',path:'/event_types',value:[...names].map(name=>({name}))}]);
     }
     const verified=await ppRequest(detail);
     if(verified.id!==h.id||verified.url!==h.url||!covers(verified))throw Error('not verified');
     hookId=h.id;hookStatus='subscribed';
   }catch(e){hookStatus='unconfirmed';console.warn('PayPal listener',e.paypalStage||'verification',e.paypalStatus||0)}
   await storage.put(key,{id:hookId,status:hookStatus,next:Date.now()+(hookStatus==='subscribed'?86400000:3600000)});
 })().finally(()=>{syncing=null});
 return syncing;
}
async function webhook(d,b,req){
 if(!ppReady()||!hookId)return err(503,'Webhook no configurado.');
 if(!['CHECKOUT.ORDER.APPROVED','PAYMENT.CAPTURE.COMPLETED','PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED'].includes(b.event_type))return response({ok:true,ignored:true});
 const fields=Object.fromEntries(['auth_algo','cert_url','transmission_id','transmission_sig','transmission_time'].map(k=>[k,req.headers.get('paypal-'+k.replaceAll('_','-'))]));if(Object.values(fields).some(v=>!v))return err(400,'Firma de PayPal ausente.');
 try{const verified=await ppRequest('/v1/notifications/verify-webhook-signature','POST',{...fields,webhook_id:hookId,webhook_event:b});if(verified.verification_status!=='SUCCESS')return err(403,'Firma de PayPal inválida.');
 if(['PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED'].includes(b.event_type)){
 const resource=b.resource||{},up=resource.links?.find(l=>l.rel==='up'&&/\/v2\/payments\/captures\/[A-Z0-9]{6,40}$/.test(l.href||'')),captureId=String(resource.supplementary_data?.related_ids?.capture_id||up?.href?.split('/').at(-1)||(b.event_type==='PAYMENT.CAPTURE.REVERSED'?resource.id:'')||'');
 if(!/^[A-Z0-9]{6,40}$/.test(captureId))return response({ok:true,ignored:true});
 const p=d.payments.find(x=>['PAYPAL:','PAYPAL-MANUAL:'].some(prefix=>x.reference===prefix+captureId));
 if(p){const eventId=String(b.id||'');const events=p.referralRefundEvents||=[];if(eventId&&!events.includes(eventId)){events.push(eventId);if(p.referralRefundStatus!=='excluded')p.referralRefundStatus=b.event_type==='PAYMENT.CAPTURE.REVERSED'?'excluded':'review';p.referralRefundAt=iso();}}
 return response({ok:true});
 }
 let id=String(b.event_type==='CHECKOUT.ORDER.APPROVED'?b.resource?.id:b.resource?.supplementary_data?.related_ids?.order_id||'');if(!/^[A-Z0-9]{6,40}$/.test(id))return response({ok:true,ignored:true});let order=d.ppOrders?.[id],u=order&&d.users[order.user_id];if(!u||u.email===OWNER)return response({ok:true,ignored:true});if(order.checkout_status==='completed')return response({ok:true,alreadyCompleted:true});
 // A suspended or blocked user cannot initiate new captures; already-captured payments can still be recorded.
 if((u.blocked||u.m?.suspended_at)&&b.event_type==='CHECKOUT.ORDER.APPROVED')return response({ok:true,ignored:true});
 return captureOrder(d,u,id,String(b.id||'PayPal webhook').slice(0,100));
 }catch{return err(502,'No se pudo verificar la notificación de PayPal.');}
}
async function route(d,a,b,req,url,ip,mail){const now=Date.now(), users=Object.values(d.users), find=e=>users.find(u=>u.email===e), owner=find(OWNER), e=email(b), secret=pw(b), byId=id=>typeof id==='string'&&Object.hasOwn(d.users,id)?d.users[id]:undefined, key=sha((req.headers.get('authorization')||'').replace(/^Bearer /,''));
 for(let k in d.sessions)if(d.sessions[k].until<=now)delete d.sessions[k];for(let k in d.links)if(d.links[k].until<=now)delete d.links[k];for(let k in d.limits)if(d.limits[k].until<=now)delete d.limits[k];
 if(a.startsWith('trial_')||['admin','signup','resend_verification'].includes(a))expireReviews(d,now);
 const trialEnabled=E.LDV_TRIAL_IDENTITY_ENABLED!=='0';
 const config={signupCountry:true,paymentNotifications:hookStatus,trialIdentity:trialEnabled,trialTurnstile:turnstileConfig(E).siteKey,trialMailReady:!!(E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM),configured:true,missing:[],price:150,currency:'USD',paymentConfigured:ppReady(),paymentMode:ppReady()?'live':null,ownerSetupRequired:!owner,version:'LDV-1'};
 if(a==='config'||a==='diagnostic')return response(config);
 if(a==='paypal_webhook')return webhook(d,b,req);
 if(a==='owner_request'){
  if(owner)return err(409,'La administradora ya fue registrada.');
  if(e!==OWNER)return err(403,'Correo administrativo no autorizado.');
  if(!rate(d,'owner-mail:'+ip,3,3600000)||!rate(d,'owner-mail-global',6,3600000))return err(429,'Demasiadas solicitudes. Intenta más tarde.');
  let t=token();d.links[sha(t)]={kind:'owner_setup',id:null,until:now+30*60000};
  mail.push([OWNER,'Configura tu cuenta administrativa FORM LDV',E.LDV_SITE_URL+'/?open=admin#owner_token='+t+'\nEnlace válido durante 30 minutos. Si no lo solicitaste, ignóralo.']);return response({ok:true});
 }
 if(a==='owner_setup'){
  if(owner)return err(409,'La administradora ya fue registrada.');if(!rate(d,'setup:'+ip,5))return err(429,'Demasiados intentos.');
  let k=sha(b.ownerToken||''),l=d.links[k];if(e!==OWNER||!l||l.kind!=='owner_setup'||l.until<=now)return err(403,'Enlace de correo inválido o vencido. Solicita otro.');
  if(!goodPw(secret)||secret!==b.confirmPassword||!/^\d{6}$/.test(b.code||'')||b.code!==b.confirmCode)return err(400,'Contraseña de mínimo 12 caracteres y código de seis números coincidentes.');
  let id=randomUUID();d.users[id]={id,email:OWNER,name:'Laura Durán',verified:true,pass:hash(secret),code:pin(b.code),createdAt:iso(),m:{}};for(let k in d.links)if(d.links[k].kind==='owner_setup')delete d.links[k];record(d,d.users[id],'owner_setup');return response({ok:true,email:OWNER});
 }
 if(a==='referral_check'){
  if(!rate(d,'referral-check:'+ip,60,3600000))return err(429,'Demasiadas solicitudes. Intenta más tarde.');
  const code=String(b.referralCode||'').trim().toUpperCase();
  return response({valid:/^LDV-[A-Z0-9]{4}$/.test(code)&&!!activeReferral(d,code)});
 }
 if(a==='trial_confirm'){
  if(!rate(d,'trial-confirm:'+ip,25,3600000))return err(429,'trial_rate');
  const raw=String(b.token||'');if(!/^[a-f0-9]{64}$/.test(raw))return err(400,'trial_link_invalid');
  const k=sha(raw),l=d.links[k],u=l&&byId(l.id);
  if(!l||l.kind!=='trial_verify'||l.until<=now||!u||u.trialReview?.state!=='email_pending')return err(400,'trial_link_invalid');
  u.verified=true;delete d.links[k];u.trialReview.state='pending';u.trialReview.requestedAt=now;
  record(d,u,'trial_review_requested',u.trialReview.country);
  mail.push([OWNER,'FORM LVDV | Nueva solicitud de prueba','Una solicitud de prueba está pendiente de revisión. País emisor: '+u.trialReview.country+'. Revisa la cola privada en '+E.LDV_SITE_URL+'/?open=admin. No se incluyen documentos ni nombres en el correo.']);
  return response({ok:true,trialReview:publicReview(u)});
 }
 if(a==='signup'){
  if(!rate(d,'signup:'+ip,10,3600000))return err(429,'Demasiados registros.');if(e===OWNER)return err(403,'Correo reservado.');if(!validEmail(e)||!goodPw(secret)||!String(b.name||'').trim()||b.privacyAccepted!==true)return err(400,'Revisa los datos; contraseña de mínimo 12 caracteres y aceptación de términos.');
  if(find(e))return err(409,'La cuenta ya existe.');
  const residence=String(b.country||'').trim().toUpperCase();
  if(!countries.includes(residence))return err(400,b.country?'country_invalid':'trial_refresh');
  const tester=testerAllowed(d,e),trial=trialEnabled&&!tester&&b.trialRequested===true;
  if(trialEnabled&&!tester&&typeof b.trialRequested!=='boolean')return err(400,'trial_refresh');
  if(trialEnabled&&!tester&&(!rate(d,'signup-global',100,3600000)||!await verifyTurnstile(E,b.trialTurnstileToken)))return err(429,'trial_challenge');
  const claim=trial?validateClaim(b):null;
  if(trial&&!claim)return err(400,'trial_invalid_claim');
  if(trial&&!(E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM))return err(503,'trial_mail_unavailable');
  const code=String(b.referralCode||'').trim().toUpperCase();let referral=null;if(code){referral=/^LDV-[A-Z0-9]{4}$/.test(code)&&activeReferral(d,code);if(!referral||referral.key===sha(e))return err(400,'Código de referencia no válido o inactivo.');}let id=randomUUID(),u=d.users[id]={id,country:residence,email:e,name:String(b.name).trim().slice(0,120),pass:hash(secret),verified:false,createdAt:iso(),lang:['es','en','fr','pt','de','it'].includes(b.lang)?b.lang:'es',m:!trialEnabled&&!tester?{trial_until:iso(now+7*DAY)}:{},...(trial?{trialReview:createReview(E,id,claim,b.deviceId,now)}:{}),consent:{version:b.privacyVersion,at:iso()},...(referral?{referralCode:referral.code}:{})};record(d,u,'registration');if(tester){sendTesterVerification(d,u,mail);return response({ok:true,testerVerificationRequired:true})}
  if(!trialEnabled)return response({ok:true,trialUntil:u.m.trial_until});
  if(trial){sendTrialVerification(d,u,mail);return response({ok:true,trialVerificationRequired:true})}
  return response({ok:true,trialDeclined:true});
 }
 if(a==='verify'){let k=sha(url.searchParams.get('token')||''),l=d.links[k];if(l?.kind==='tester_verify'){let u=byId(l.id);if(!u||!testerAllowed(d,u.email)||l.until<=now)return err(400,'Enlace vencido o utilizado.');u.verified=true;u.testerEmailVerified=true;delete d.links[k];record(d,u,'tester_email_verified');return new Response(null,{status:303,headers:{location:E.LDV_SITE_URL+'/#type=signup','cache-control':'no-store'}})}if(!l||l.kind!=='verify')return err(400,'Enlace vencido o utilizado.');byId(l.id).verified=true;delete d.links[k];return new Response(null,{status:303,headers:{location:E.LDV_SITE_URL+'/#type=signup','cache-control':'no-store'}})}
 if(a==='resend_verification'){if(!testerAllowed(d,e)){
  if(!rate(d,'trial-resend:'+sha(e),3,3600000)||!rate(d,'trial-resend-ip:'+ip,15,3600000))return err(429,'trial_rate');
  const t=find(e);if(t?.trialReview?.state==='email_pending'&&!t.blocked&&E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM)sendTrialVerification(d,t,mail);
  return response({ok:true});}
  if(!rate(d,'tester-verify:'+sha(e),3,3600000)||!rate(d,'tester-verify-ip:'+ip,15,3600000))return err(429,'Demasiadas solicitudes. Intenta más tarde.');let u=find(e);if(u&&!u.testerEmailVerified&&!u.blocked&&!u.m?.suspended_at)sendTesterVerification(d,u,mail);return response({ok:true})}
 if(a==='recover'){if(!rate(d,a+':'+sha(e),3,3600000)||!rate(d,a+':'+ip,15,3600000))return err(429,'Intenta más tarde.');let u=find(e);if(u&&u.email!==OWNER){let t=issueLink(d,u,'recover');mail.push([e,'Recupera tu contraseña',E.LDV_SITE_URL+'/#type=recovery&access_token='+t])}return response({ok:true})}
 if(a==='reset_password'){let k=sha(b.accessToken||''),l=d.links[k];if(!l||l.kind!=='recover'||!goodPw(secret)||byId(l.id).email===OWNER)return err(403,'Enlace inválido o contraseña demasiado corta.');byId(l.id).pass=hash(secret);delete d.links[k];revoke(d,l.id);return response({ok:true})}
 if(a==='login'){
  if(!rate(d,'login:'+sha(e),10)||!rate(d,'login-ip:'+ip,50))return err(429,'Demasiados intentos. Intenta más tarde.');let u=find(e);if(!u||secret.length>256||!check(secret,u.pass))return err(401,'Correo o contraseña incorrectos.');let own=u.email===OWNER;if(own&&!u.verified||!own&&testerAllowed(d,u.email)&&!u.testerEmailVerified&&!paidAccess(u))return err(401,'Verifica tu correo.',{unverified:true});if(own&&!eq(pin(b.otp||''),u.code))return err(401,'Introduce tu código de seguridad de seis dígitos.',{otpRequired:true});if(u.m?.suspended_at||u.blocked)return err(403,'Cuenta suspendida.');let open=Object.values(d.sessions).filter(s=>s.id===u.id);if(own||b.closeOthers===true)revoke(d,u.id);else if(open.length>=screenLimit(d,u))return err(409,screenLimit(d,u)===2?'Límite de dos pantallas.':'Límite de pantallas simultáneas: '+screenLimit(d,u)+'.',{screenLimit:true});let t=token();d.sessions[sha(t)]={id:u.id,until:now+(own?1800000:3600000),absolute:now+DAY};u.lastSignIn=iso();record(d,u,'login',own?'owner':'customer');return response({token:t,owner:own,email:u.email});
 }
 let s=d.sessions[key],u=s&&byId(s.id);if(!u||s.absolute<now)return err(401,'Sesión vencida.');let own=u.email===OWNER,m=u.m||=( {} ),st=member(d,u);if(u.blocked||st.suspended){delete d.sessions[key];return err(401,'Cuenta suspendida.')}s.until=Math.min(s.absolute,now+(own?1800000:3600000));
 if(a==='status')return response({country:u.country||null,trialReview:publicReview(u),email:u.email,userId:u.id,lang:u.lang||'es',owner:own,role:own?'admin':'usuario',...st,access:own||st.access,manualPay:st.testAccess||st.trialAccess?null:manual(d),payNotice:d.notices.filter(n=>n.user_id===u.id).at(-1)||null,price:150,paymentConfigured:!st.testAccess&&!st.trialAccess&&ppReady(),paymentMode:!st.testAccess&&!st.trialAccess&&ppReady()?'live':null});
 if(a==='trial_cancel'){
  const r=u.trialReview;if(!r||!['email_pending','pending'].includes(r.state))return err(409,'trial_not_pending');
  r.state='cancelled';delete r.private;delete r.identityKey;delete r.deviceKey;for(const k in d.links)if(d.links[k].id===u.id&&d.links[k].kind==='trial_verify')delete d.links[k];record(d,u,'trial_review_cancelled');return response({ok:true});
 }
 if(a==='logout'){delete d.sessions[key];return response({ok:true})}
 if(a==='account')return response({...st,trialReview:publicReview(u),email:u.email,name:u.name,owner:own,payments:d.payments.filter(p=>p.user_id===u.id).map(p=>Object.fromEntries(Object.entries(p).filter(([k])=>!k.startsWith('referral')))),price:150});
 if(a==='set_lang'){if(['es','en','fr','pt','de','it'].includes(b.lang))u.lang=b.lang;return response({ok:true})}
 if(a==='profile'){if(!String(b.name||'').trim())return err(400,'Nombre obligatorio.');u.name=String(b.name).slice(0,120);return response({ok:true})}
 if(a==='change_password'||a==='owner_credentials'){if(a==='owner_credentials'&&!own||a==='change_password'&&own)return err(403,'No autorizado.');if(!rate(d,'credentials:'+u.id,5)||!check(b.currentPassword||'',u.pass)||own&&!eq(pin(b.currentCode||''),u.code))return err(403,'Credenciales incorrectas.');if(a==='owner_credentials'&&b.kind==='code'){if(!/^\d{6}$/.test(b.code||'')||b.code!==b.confirm)return err(400,'Código inválido.');u.code=pin(b.code)}else{if(!goodPw(secret)||own&&secret!==b.confirm)return err(400,'Contraseña inválida.');u.pass=hash(secret)}revoke(d,u.id);return response({ok:true})}
 if(a==='checkout'||a==='capture_payment'||a==='checkout_complete'){
  if(a==='checkout'&&(st.testAccess||st.trialAccess))return err(403,'Acceso gratuito vigente. No se requiere pago.');
  if(own)return err(403,'No aplica.');if(!ppReady())return err(503,'PayPal Checkout no está configurado.');
  const orders=d.ppOrders||={};
  if(a==='checkout'){
   if(!rate(d,'checkout-burst:'+u.id,1,3000))return err(429,'Espera tres segundos y vuelve a intentar abrir PayPal.');
   let id=randomUUID(),site=E.LDV_SITE_URL.replace(/\/$/,'');
   let checkoutStage='CHECKOUT_INTERNAL';
   try{let o=await ppRequest('/v2/checkout/orders','POST',{intent:'CAPTURE',purchase_units:[{custom_id:u.id,payee:{merchant_id:E.PAYPAL_MERCHANT_ID},amount:{currency_code:'USD',value:'150.00'},description:'FORM LDV - 30 days'}],payment_source:{paypal:{experience_context:{return_url:site+'/?payment=return',cancel_url:site+'/?payment=cancelled',user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING'}}}},id);
    checkoutStage='APPROVAL_LINK';let link=o.links?.find(x=>['payer-action','approve'].includes(x.rel))?.href;if(!/^[A-Z0-9]{6,40}$/.test(o.id||'')||!link||new URL(link).origin!=='https://www.paypal.com')throw Error('Invalid approval');
    checkoutStage='CHECKOUT_INTERNAL';orders[o.id]={order_id:o.id,user_id:u.id,email:u.email,checkout_status:'created',created_at:iso(),capture_request:randomUUID()};return response({approvalUrl:link});
   }catch(e){
    const known=['AUTH_CONNECTION','AUTH_CONNECTION_TIMEOUT','AUTH_HTTP','AUTH_TOKEN','AUTH_TOKEN_TIMEOUT','API_CONNECTION','API_CONNECTION_TIMEOUT','API_HTTP','API_RESPONSE','API_RESPONSE_TIMEOUT'];
    const stage=known.includes(e?.paypalStage)?e.paypalStage:checkoutStage;
    const status=Number.isInteger(e?.paypalStatus)&&e.paypalStatus>=100&&e.paypalStatus<=599?e.paypalStatus:0;
    const diagnostic='PAYPAL_'+stage+(status?'_'+status:'');
    console.error('FORMIA checkout: '+diagnostic);
    return err(502,'No se pudo abrir PayPal. Código de diagnóstico: '+diagnostic+'. Puedes reintentar o utilizar el pago manual.',{diagnostic});
   }
  }
  let id=String(b.orderId||'');if(!/^[A-Z0-9]{6,40}$/.test(id))return err(400,'Orden inválida.');const result=await captureOrder(d,u,id);
  if(a==='checkout_complete'&&result.ok)return response({...await result.json(),state:'complete'});
  return result;
 }
 if(a==='pay_notice'){if(own||st.testAccess||st.trialAccess)return err(403,'No aplica.');let txn=String(b.txn||'').trim().toUpperCase();if(!/^[A-Z0-9-]{6,40}$/.test(txn))return err(400,'ID inválido.');if(usedTxn(d,txn)||d.notices.some(n=>n.txn===txn&&n.status!=='descartada'))return err(409,'ID ya registrado.');let n={id:randomUUID(),user_id:u.id,name:u.name,email:u.email,txn,note:String(b.note||'').slice(0,300),at:iso(),status:'pendiente',provisional:false};d.notices.push(n);mail.push([OWNER,'Pago pendiente FORM LDV',`Usuario: ${u.email}\nID: ${txn}\nVerifica en PayPal antes de activar.`]);return response(n)}
 if(a==='cancel'){if(st.testAccess||st.trialAccess)return err(403,'Acceso de prueba sin renovación.');m.cancelled_at=iso();return response({ok:true})}
 if(a==='retract_status'||a==='retract_request'){let p=d.payments.filter(p=>p.user_id===u.id&&p.payment_status==='approved').at(-1);let end=p?new Date(p.confirmed_at):new Date(0),n=0;while(n<5){end.setUTCDate(end.getUTCDate()+1);if(![0,6].includes(end.getUTCDay()))n++}let eligible=!!p&&!d.retracts.some(r=>r.reference===p.reference)&&now<=+end;if(a==='retract_status')return response({eligible,deadline:end.toISOString(),reference:p?.reference,paidAt:p?.confirmed_at,amount_cents:p?.amount_cents,currency:'USD'});if(!eligible||b.confirm!==true||own)return err(400,'Solicitud no disponible.');let r={id:randomUUID(),user_id:u.id,email:u.email,name:u.name,reference:p.reference,amount_cents:p.amount_cents,currency:'USD',paid_at:p.confirmed_at,requested_at:iso(),refund_due:iso(now+15*DAY),refund:'pendiente'};d.retracts.push(r);m.revoked_at=iso();u.blocked=true;revoke(d,u.id);mail.push([OWNER,'Solicitud de retracto',u.email+' · '+p.reference]);return response({...r,ok:true})}
 if(['atelier','projects','project','project_save','project_delete','backup_get','backup_save'].includes(a)){if(!own&&!st.access)return err(402,'Membresía activa requerida.');let ps=d.projects[u.id]||={};if(a==='atelier'){if(!own)analyticsEvent(d,u,'workspace_open');return new Response(atelier,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});}if(a==='projects')return response({projects:Object.values(ps).map(({id,name,updated_at})=>({id,name,updated_at}))});if(a==='project'){let id=url.searchParams.get('id'),p=Object.hasOwn(ps,id)?ps[id]:null;return p?response(p):err(404,'Proyecto no encontrado.')}if(a==='project_delete'){delete ps[b.id];return response({ok:true})}if(a==='project_save'){let existing=b.id&&Object.hasOwn(ps,b.id),id=existing?b.id:randomUUID();if(!own)analyticsEvent(d,u,existing?'project_saved':'project_created');ps[id]={id,name:String(b.name||'Sin nombre').slice(0,120),updated_at:iso(),data:b.data};return response({id})}if(a==='backup_get')return response({backup:d.backups[u.id]?.data||null});if(!b.data||b.data.version!==56||!Array.isArray(b.data.projects))return err(400,'Copia inválida.');d.backups[u.id]={data:b.data,savedAt:iso()};return response({ok:true})}
 if(!own)return err(403,'Solo la administradora.');
 if(a==='trial_reviews')return response({reviews:listReviews(d)});
 if(a==='trial_detail'){
  const t=byId(b.userId),detail=t&&reviewDetail(E,d,t);
  if(!detail)return err(404,'trial_not_pending');
  record(d,u,'trial_detail_viewed',t.id);return response(detail);
 }
 if(a==='trial_decide'){
  const t=byId(b.userId),decision=String(b.decision||''),evidence=String(b.evidence||'').trim();
  if(b.confirmed!==true)return err(400,'trial_bad_decision');
  const result=decideReview(d,t,decision,evidence,now);if(result.error)return err(409,result.error);
  record(d,t,'trial_review_'+result.state);
  if(E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM){const m=trialEmail(t.lang,result.state);mail.push([t.email,m.subject,m.text+'\n'+E.LDV_SITE_URL]);}
  return response(result);
 }
 
 if(['referral_report','referral_commission_rate','referral_reconcile','referral_payout'].includes(a)){
  const entry=referralCodes(d).find(x=>x.key===b.key);if(!entry)return err(404,'Código de referencia no encontrado.');
  const month=String(b.month||monthKey());if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>monthKey())return err(400,'Mes inválido.');
  if(a==='referral_commission_rate'){
   if(!Number.isSafeInteger(b.bps)||b.bps<0||b.bps>10000)return err(400,'Porcentaje inválido (0 a 100 %).');
   const rates=entry.commissionRates||=[];if(rates.at(-1)?.bps!==b.bps){rates.push({at:iso(),bps:b.bps});record(d,u,'referral_commission_rate',entry.code);}
  }
  if(a==='referral_reconcile'){
   const p=d.payments.find(x=>x.reference===b.reference&&byId(x.user_id)?.referralCode===entry.code);
   if(!p||p.payment_status!=='approved')return err(404,'Pago confirmado no encontrado.');
   if(p.referralRefundStatus==='excluded')return err(409,'Pago excluido.');
   const evidence=String(b.evidence||'').trim().slice(0,300);
   if(b.exclude===true){if(!evidence)return err(400,'Indica el comprobante o motivo de exclusión.');p.referralRefundStatus='excluded';p.referralNetEvidence=evidence;}
   else if(b.paypal===true){
    if(p.referralRefundStatus==='review')return err(409,'Revisa el reembolso y registra el neto final manualmente.');
    if(p.referralNetCents!==null&&p.referralNetCents!==undefined)return err(409,'El importe neto ya está registrado.');
    if(!ppReady())return err(503,'PayPal no configurado.');
    const id=p.reference.split(':').at(-1);if(!/^[A-Z0-9]{6,40}$/.test(id))return err(400,'ID de captura inválido.');
    try{const cap=await ppRequest('/v2/payments/captures/'+id);const net=captureNet(cap);if(cap.id!==id||cap.status!=='COMPLETED'||net===null||net>p.amount_cents)return err(409,'No se pudo verificar el neto; revisa el comprobante de PayPal.');p.referralNetCents=net;p.referralNetSource='PayPal';}catch{return err(502,'No se pudo consultar la captura de PayPal.');}
   }else{
    if(!evidence||!Number.isSafeInteger(b.netCents)||b.netCents<0||b.netCents>p.amount_cents)return err(400,'Importe neto o comprobante inválido.');
    if(p.referralNetCents!==null&&p.referralNetCents!==undefined&&p.referralRefundStatus!=='review')return err(409,'El importe neto ya está registrado.');
    p.referralNetCents=b.netCents;p.referralNetSource='Administración';p.referralNetEvidence=evidence;delete p.referralRefundStatus;
   }
   record(d,u,'referral_reconcile',p.reference);
  }
  if(a==='referral_payout'){
   if(month>=monthKey())return err(409,'Solo se liquidan meses finalizados.');
   const r=report(d,entry,month),proof=String(b.proof||'').trim().slice(0,300);
   if(r.pending||r.balanceCents<=0||b.cents!==r.balanceCents||!proof)return err(409,'Liquidación pendiente de revisión, importe cambiado o comprobante ausente.');
   const payouts=d.referralPayouts||=[];if(payouts.some(p=>p.code===entry.code&&p.proof===proof))return err(409,'Comprobante ya registrado.');
   payouts.push({id:randomUUID(),code:entry.code,month,cents:r.balanceCents,proof,at:iso()});record(d,u,'referral_payout',entry.code+' '+month);
  }
  return response(report(d,entry,month));
 }
if(a==='admin')return response({trialReviewCount:users.filter(x=>x.trialReview?.state==='pending').length,analytics:analyticsData(d,u.id),paymentExemptions:referralCodes(d).map(x=>{const t=users.find(v=>sha(v.email)===x.key),exemption=exemptions(d).find(v=>v.key===x.key),active=!!exemption;return {key:x.key,email:x.email||t?.email||null,registered:!!t,verified:t?.testerEmailVerified===true,access:active&&!!t&&member(d,t).testAccess===true,active,screenLimit:exemptScreenLimit(exemption),sessions:t?Object.values(d.sessions).filter(s=>s.id===t.id).length:0,socialNetwork:x.socialNetwork||'',referralCode:x.code,referralCount:users.filter(v=>v.referralCode===x.code).length};}),members:users.filter(x=>x.email!==OWNER).map(x=>({...safeUser(d,x),screenLimit:screenLimit(d,x),sessions:Object.values(d.sessions).filter(s=>s.id===x.id).length})),payments:d.payments,payNotices:d.notices,retracts:d.retracts,activity:d.activity,sessions:Object.values(d.sessions).map(s=>({user_id:s.id,email:byId(s.id)?.email,expires_at:iso(s.until)})),orders:Object.values(d.ppOrders||{}),manualPay:manual(d),price:150,paymentConfigured:ppReady(),paymentMode:ppReady()?'live':null,paymentSetup:ppSetup(),emailSetup:{ready:!!(E.LDV_RESEND_KEY&&E.LDV_MAIL_FROM),from:E.LDV_MAIL_FROM,keyStored:!!E.LDV_RESEND_KEY,source:'environment'},security:{ownerEmail:OWNER,ownerId:u.id,ownerIdLocked:true,twoFactor:true},truncated:false});
 if(a==='exemption_add'){
  if(!validEmail(e)||e===OWNER)return err(400,'Correo inválido o reservado.');
  if(b.socialNetwork!==undefined&&(typeof b.socialNetwork!=='string'||b.socialNetwork.length>300))return err(400,'Red social inválida.');
  if(b.screenLimit!==undefined&&!validScreenLimit(b.screenLimit))return err(400,'Cantidad de pantallas inválida.');
  const list=exemptions(d),key=sha(e),existing=list.find(x=>x.key===key),t=find(e);
  if(existing){
   if(!existing.email)existing.email=e;
   const entry=referralCodes(d).find(x=>x.key===key);
   if(b.socialNetwork!==undefined)entry.socialNetwork=b.socialNetwork.trim();
   if(b.screenLimit!==undefined){existing.screenLimit=b.screenLimit;if(t)trimScreens(d,t,b.screenLimit);}
   return response({ok:true,alreadyExempt:true});
  }
  list.push({key,email:e,...(b.screenLimit!==undefined?{screenLimit:b.screenLimit}:{})});
  if(t&&b.screenLimit!==undefined)trimScreens(d,t,b.screenLimit);
  const entry=referralCodes(d).find(x=>x.key===key);
  if(b.socialNetwork!==undefined)entry.socialNetwork=b.socialNetwork.trim();
  record(d,u,'payment_exemption_added',e);
  if(t&&!t.testerEmailVerified&&!t.blocked&&!t.m?.suspended_at)sendTesterVerification(d,t,mail);
  return response({ok:true});
 }
 if(a==='exemption_update'){
  if(typeof b.socialNetwork!=='string'||b.socialNetwork.length>300)return err(400,'Red social inválida.');
  if(b.screenLimit!==undefined&&!validScreenLimit(b.screenLimit))return err(400,'Cantidad de pantallas inválida.');
  const entry=referralCodes(d).find(x=>x.key===b.key);
  if(!entry)return err(404,'Cuenta no encontrada.');
  const exemption=exemptions(d).find(x=>x.key===entry.key);
  if(b.screenLimit!==undefined&&!exemption)return err(404,'Exención no encontrada.');
  const t=users.find(v=>sha(v.email)===entry.key);
  entry.socialNetwork=b.socialNetwork.trim();
  if(b.screenLimit!==undefined){exemption.screenLimit=b.screenLimit;if(t)trimScreens(d,t,b.screenLimit);}
  return response({ok:true,socialNetwork:entry.socialNetwork,screenLimit:exemptScreenLimit(exemption),sessions:t?Object.values(d.sessions).filter(s=>s.id===t.id).length:0});
 }
 if(a==='exemption_screens'){
  if(!validScreenLimit(b.screenLimit))return err(400,'Cantidad de pantallas inválida.');
  const entry=exemptions(d).find(x=>x.key===b.key);
  if(!entry)return err(404,'Exención no encontrada.');
  entry.screenLimit=b.screenLimit;
  const t=users.find(v=>sha(v.email)===entry.key);
  if(t)trimScreens(d,t,b.screenLimit);
  return response({ok:true});
 }
 if(a==='exemption_social'){
  if(typeof b.socialNetwork!=='string'||b.socialNetwork.length>300)return err(400,'Red social inválida.');
  const entry=referralCodes(d).find(x=>x.key===b.key);
  if(!entry)return err(404,'Cuenta no encontrada.');
  entry.socialNetwork=b.socialNetwork.trim();
  return response({ok:true});
 }
 if(a==='exemption_remove'){
  const list=exemptions(d),key=String(b.key||''),idx=list.findIndex(x=>x.key===key);
  if(idx<0)return err(404,'Exención no encontrada.');
  const entry=list[idx],t=users.find(v=>sha(v.email)===key);
  referralCodes(d);list.splice(idx,1);
  if(t)trimScreens(d,t,2);
  record(d,u,'payment_exemption_removed',entry.email||t?.email||key);
  return response({ok:true,paidAccess:t?paidAccess(t):false});
 }
 if(a==='manual_activate'){let t=byId(b.userId),txn=String(b.txn||'').trim().toUpperCase();if(!t||t.email===OWNER||t.blocked||t.m?.suspended_at||!/^[A-Z0-9-]{6,40}$/.test(txn))return err(400,'Usuario o ID inválido; revisa suspensión.');let ref='PAYPAL-MANUAL:'+txn;if(usedTxn(d,txn)||d.notices.some(n=>n.txn===txn&&n.user_id!==t.id&&n.status!=='descartada'))return err(409,'ID ya utilizado o pertenece a otro usuario.');if(b.noticeId&&!d.notices.some(n=>n.id===b.noticeId&&n.user_id===t.id&&n.txn===txn&&n.status==='pendiente'))return err(409,'Aviso no coincide.');let tm=t.m||={},active=paidAccess(t),until=iso((active?Date.parse(tm.valid_until):now)+30*DAY);if(!active)tm.started_at=iso();tm.valid_until=until;tm.cancelled_at=null;tm.revoked_at=null;d.payments.push({reference:ref,email:t.email,user_id:t.id,amount_cents:PRICE,currency:'USD',confirmed_at:iso(),valid_until:until,payment_status:'approved',verified_webhook_id:'Confirmación manual'});for(let n of d.notices)if(n.user_id===t.id&&n.txn===txn&&n.status==='pendiente')n.status='activada';record(d,t,'payment',ref);return response({ok:true,valid_until:until})}
 if(a==='notice_dismiss'){let n=d.notices.find(n=>n.id===b.id&&n.status==='pendiente');if(!n)return err(404,'Aviso no encontrado.');n.status='descartada';return response({ok:true})}
 if(a==='manual_settings'){let v=String(b.user||'').trim().replace(/^https?:\/\/(www\.)?paypal\.me\//i,'');if(v&&!/^[A-Za-z0-9]{3,40}$/.test(v))return err(400,'Usuario PayPal.me inválido.');d.paypalUser=v;return response({ok:true})}
 if(a==='suspend'||a==='reactivate'||a==='revoke'){let t=a==='revoke'?find(email(b)):byId(b.userId);if(!t||t.email===OWNER)return err(400,'Usuario inválido.');if(a==='suspend'){t.m.suspended_at=iso();revoke(d,t.id)}else if(a==='reactivate')t.m.suspended_at=null;else revoke(d,t.id);record(d,t,a);return response({ok:true})}
 if(a==='retract_update'){let r=d.retracts.find(x=>x.id===b.id);if(!r)return err(404,'Solicitud no encontrada.');let t=byId(r.user_id);if(b.op==='refunded'){r.refund='reembolsado';let p=d.payments.find(p=>p.reference===r.reference);if(p)p.payment_status='refunded'}else if(b.op==='unblock')t.blocked=false;else if(b.op==='block'){t.blocked=true;revoke(d,t.id)}else return err(400,'Operación inválida.');return response({ok:true})}
 if(a==='email_test'){mail.push([OWNER,'Prueba FORM LDV','Correo de prueba.']);return response({ok:true,to:OWNER})}
 return err(501,'Esta acción no está habilitada en el parche comercial manual.');
}

return {syncHook,route,initial,missing,send,response,err};
}
