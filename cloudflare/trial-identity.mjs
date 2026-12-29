// No paid identity provider. A format check is never an identity check.
import {createHmac,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'.split(' ');
const countrySet=new Set(countries);
const types=new Set(['national','passport','residence','tax','other']);
const DAY=86400000;
const mac=(key,label,value)=>createHmac('sha256',key).update(label+'\0'+value).digest('hex');
const cipherKey=key=>createHmac('sha256',key).update('trial-private-v1').digest();
function encrypt(key,data,id){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',cipherKey(key),iv);c.setAAD(Buffer.from(id));const encrypted=Buffer.concat([c.update(JSON.stringify(data),'utf8'),c.final()]);return [iv,c.getAuthTag(),encrypted].map(x=>x.toString('base64')).join('.')}
function decrypt(key,value,id){const [iv,tag,data]=value.split('.').map(s=>Buffer.from(s,'base64'));const c=createDecipheriv('aes-256-gcm',cipherKey(key),iv);c.setAAD(Buffer.from(id));c.setAuthTag(tag);return JSON.parse(Buffer.concat([c.update(data),c.final()]).toString('utf8'))}
const compact=s=>s.normalize('NFKC').toUpperCase().replace(/[\s.\-]/g,'');
export const officialSources={
 CO:{url:'https://www.registraduria.gov.co/Certificados-Excepcionales-de-informacion-ciudadana.html',label:'Registraduría — certificados y requisitos'},
 BR:{url:'https://www.gov.br/pt-br/servicos/consultar-cadastro-de-pessoas-fisicas',label:'Receita Federal — CPF'},
 MX:{url:'https://www.gob.mx/curp/',label:'RENAPO — CURP'}
};
function cpf(n){if(!/^\d{11}$/.test(n)||/^(\d)\1+$/.test(n))return false;for(let len of [9,10]){let sum=0;for(let i=0;i<len;i++)sum+=Number(n[i])*(len+1-i);let v=(sum*10)%11;if(v===10)v=0;if(v!==Number(n[len]))return false}return true}
export function formatCheck(country,type,n){
 if(country==='ES'&&type==='national'&&/^\d{8}[A-Z]$/.test(n))return 'TRWAGMYFPDXBNJZSQVHLCKE'[Number(n.slice(0,8))%23]===n[8]?'checksum_ok':'format_review';
 if(country==='ES'&&type==='residence'&&/^[XYZ]\d{7}[A-Z]$/.test(n))return 'TRWAGMYFPDXBNJZSQVHLCKE'[Number('XYZ'.indexOf(n[0])+n.slice(1,8))%23]===n[8]?'checksum_ok':'format_review';
 if(country==='BR'&&type==='tax')return cpf(n)?'checksum_ok':'format_review';
 // Other documents are intentionally not rejected on uncertain country-specific rules.
 if(country==='CO'&&type==='national')return /^\d{5,10}$/.test(n)?'format_ok':'format_review';
 if(country==='MX'&&type==='national'&&n.length===18)return /^[A-Z]{4}\d{6}[A-Z]{6}[A-Z0-9]\d$/.test(n)?'format_ok':'format_review';
 if(country==='ES'&&['national','residence'].includes(type))return 'format_review';
 return 'manual_format';
}
export function validateClaim(b){
 const country=String(b.trialCountry||'').toUpperCase(),type=String(b.trialType||''),name=String(b.name||'').trim().normalize('NFC'),document=String(b.trialDocument||'').trim();
 if(b.trialConsent!==true||!countrySet.has(country)||!types.has(type)||!name||name.length>120||!document||document.length>64||!/[\p{L}\p{N}]/u.test(document)||!/^[\p{L}\p{N}\p{M}\s.\-/]+$/u.test(document)||compact(document).length<2)return null;
 return {country,type,name,document};
}
export function createReview(E,id,claim,device,now=Date.now()){
 const canonical=compact(claim.document),deviceOk=typeof device==='string'&&/^[a-f0-9-]{20,80}$/i.test(device);
 return {state:'email_pending',country:claim.country,type:claim.type,format:formatCheck(claim.country,claim.type,canonical),identityKey:mac(E.LDV_PIN_PEPPER,'trial-document-v1',[claim.country,claim.type,canonical].join('|')),deviceKey:deviceOk?mac(E.LDV_PIN_PEPPER,'trial-device-v1',device):null,private:encrypt(E.LDV_PIN_PEPPER,{name:claim.name,document:claim.document},id),createdAt:now,expiresAt:now+30*DAY,consentVersion:'trial-identity-v1'};
}
export function publicReview(u){const r=u.trialReview;if(!r)return null;return {state:r.state,country:r.country,type:r.type,requestedAt:r.requestedAt||null,reviewBy:r.requestedAt?r.requestedAt+DAY:null,documentNameMatched:r.state==='approved_verified',identityVerified:false,expiresAt:r.expiresAt}}
export function expireReviews(d,now=Date.now()){let changed=false;for(const u of Object.values(d.users)){const r=u.trialReview;if(r?.private&&r.expiresAt<=now){delete r.private;delete r.deviceKey;delete r.identityKey;r.state='expired';changed=true;}}return changed}
const used=u=>!!u.m?.trial_until;
const canonicalEmail=e=>{const [name,domain]=e.toLowerCase().split('@');return ['gmail.com','googlemail.com'].includes(domain)?name.split('+')[0].replaceAll('.','')+'@gmail.com':e.toLowerCase()};
export function risks(d,u){const r=u.trialReview;let document=false,device=false,email=false,verifiedDocument=false;for(const v of Object.values(d.users)){if(v.id===u.id||!used(v))continue;const other=v.trialReview;if(r.identityKey&&r.identityKey===other?.identityKey){document=true;if(other.state==='approved_verified')verifiedDocument=true}if(r.deviceKey&&r.deviceKey===other?.deviceKey)device=true;if(canonicalEmail(v.email)===canonicalEmail(u.email))email=true}return {document,verifiedDocument,device,email}}
export function listReviews(d,limit=100){return Object.values(d.users).filter(u=>u.trialReview?.state==='pending').sort((a,b)=>a.trialReview.requestedAt-b.trialReview.requestedAt).slice(0,limit).map(u=>({id:u.id,email:u.email,...publicReview(u),format:u.trialReview.format}))}
export function reviewDetail(E,d,u){const r=u.trialReview;if(!r||r.state!=='pending'||!r.private)return null;return {...publicReview(u),format:r.format,source:officialSources[r.country]||null,claim:decrypt(E.LDV_PIN_PEPPER,r.private,u.id),risks:risks(d,u)}}
export function decideReview(d,u,choice,evidence,now=Date.now()){
 const r=u?.trialReview;if(!r||r.state!=='pending'||!u.verified||!r.private||u.blocked||u.m?.suspended_at)return {error:'trial_not_pending'};
 if(!['verified','exception','rejected'].includes(choice))return {error:'trial_bad_decision'};
 if(choice==='verified'&&(!evidence||evidence.length>240))return {error:'trial_evidence_required'};
 if(choice!=='rejected'&&(u.m?.trial_until||u.m?.started_at||u.m?.valid_until))return {error:'trial_already_used'};
 const risk=risks(d,u);
 if(choice!=='rejected'&&risk.verifiedDocument)return {error:'trial_document_used'};
 r.state=choice==='verified'?'approved_verified':choice==='exception'?'approved_exception':'rejected';
 r.decidedAt=now;if(choice==='verified')r.evidence=evidence;
 delete r.private;
 if(choice==='rejected'){delete r.identityKey;delete r.deviceKey;}
 else {const m=u.m||={};m.trial_started_at=new Date(now).toISOString();m.trial_until=new Date(now+7*DAY).toISOString();}
 return {ok:true,state:r.state};
}
export function turnstileConfig(E){return {siteKey:E.LDV_TURNSTILE_SITE_KEY&&E.LDV_TURNSTILE_SECRET?E.LDV_TURNSTILE_SITE_KEY:null,misconfigured:!!E.LDV_TURNSTILE_SITE_KEY!==!!E.LDV_TURNSTILE_SECRET}}
export async function verifyTurnstile(E,token){const cfg=turnstileConfig(E);if(cfg.misconfigured)return false;if(!cfg.siteKey)return true;if(typeof token!=='string'||!token||token.length>2048)return false;try{const resp=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:E.LDV_TURNSTILE_SECRET,response:token}),signal:AbortSignal.timeout(5000)});const result=await resp.json();return resp.ok&&result.success===true&&result.action==='trial_signup'&&result.hostname===new URL(E.LDV_SITE_URL).hostname}catch{return false}}
