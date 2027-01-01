// Device compatibility gate for FORM LVDV. This is a UX policy, not an
// authentication mechanism: normal account permissions still apply.
const COPY=Object.freeze({
 es:['Disponible en tablet y computador','Puedes explorar FORM LVDV, ver los videos y consultar las herramientas desde tu celular. Para registrarte, iniciar sesión o trabajar en la aplicación, abre el sitio en una tablet o un computador.','Volver a la página de inicio','Si llegaste desde un correo de confirmación o recuperación, abre ese mismo enlace en una tablet o un computador.','La aplicación, el registro y el acceso a la cuenta están disponibles únicamente en tablets y computadores.'],
 en:['Available on tablets and computers','You can explore FORM LVDV, watch videos and learn about its tools on your phone. To register, sign in or work in the application, open the site on a tablet or computer.','Back to the home page','If you arrived from a confirmation or password recovery email, open that same link on a tablet or computer.','The application, registration and account access are available only on tablets and computers.'],
 fr:['Disponible sur tablette et ordinateur','Vous pouvez découvrir FORM LVDV, regarder les vidéos et consulter les outils sur votre téléphone. Pour vous inscrire, vous connecter ou travailler dans l’application, ouvrez le site sur une tablette ou un ordinateur.','Retour à la page d’accueil','Si vous venez d’un e-mail de confirmation ou de récupération, ouvrez ce même lien sur une tablette ou un ordinateur.','L’application, l’inscription et l’accès au compte sont disponibles uniquement sur tablette et ordinateur.'],
 pt:['Disponível em tablets e computadores','Você pode explorar o FORM LVDV, assistir aos vídeos e consultar as ferramentas pelo celular. Para se cadastrar, entrar na conta ou trabalhar no aplicativo, abra o site em um tablet ou computador.','Voltar à página inicial','Se você chegou por um e-mail de confirmação ou recuperação, abra o mesmo link em um tablet ou computador.','O aplicativo, o cadastro e o acesso à conta estão disponíveis apenas em tablets e computadores.'],
 de:['Verfügbar auf Tablets und Computern','Auf deinem Smartphone kannst du FORM LVDV entdecken, Videos ansehen und dich über die Werkzeuge informieren. Um dich zu registrieren, anzumelden oder in der Anwendung zu arbeiten, öffne die Seite auf einem Tablet oder Computer.','Zurück zur Startseite','Wenn du über eine Bestätigungs- oder Wiederherstellungs-E-Mail hierhergekommen bist, öffne denselben Link auf einem Tablet oder Computer.','Die Anwendung, die Registrierung und der Kontozugriff sind nur auf Tablets und Computern verfügbar.'],
 it:['Disponibile su tablet e computer','Puoi esplorare FORM LVDV, guardare i video e consultare gli strumenti dal cellulare. Per registrarti, accedere o lavorare nell’applicazione, apri il sito su un tablet o un computer.','Torna alla pagina iniziale','Se sei arrivato da un’e-mail di conferma o recupero, apri lo stesso collegamento su un tablet o un computer.','L’applicazione, la registrazione e l’accesso all’account sono disponibili solo su tablet e computer.']
});
// 0 = desktop/unknown, 1 = phone, 2 = explicit tablet.
// The iPad's "Mobile" token is not evidence of a phone.
export function deviceKind60(ua='',hint=''){
 ua=String(ua);hint=String(hint).trim();
 if(/Windows Phone|IEMobile|iPhone|iPod|BlackBerry|BB10|KaiOS|webOS|Symbian/i.test(ua))return 1;
 if(/iPad|Tablet|PlayBook|Kindle|Silk|Nexus (?:7|9|10)\b|Pixel Tablet|SM-[TX][0-9]|Lenovo Tab/i.test(ua))return 2;
 if(/\bMobi(?:le)?\b|Opera Mini|Opera Mobi/i.test(ua)||hint==='?1')return 1;
 return 0;
}
export const phoneRequest60=req=>deviceKind60(req.headers.get('user-agent')||'',req.headers.get('sec-ch-ua-mobile')||'')===1;
const SHELL_PARAMS=['registro','acceso','payment','open','PayerID','token','recovery_token','confirmation_token'];
const ACCOUNT_PATH=/^\/(?:trial-confirm|admin-install)(?:\.html)?\/?$/i;
export const isAccountDocument60=url=>ACCOUNT_PATH.test(url.pathname)||((url.pathname==='/'||/^\/index(?:\.html)?\/?$/i.test(url.pathname))&&SHELL_PARAMS.some(k=>url.searchParams.has(k)));
export const isStandaloneAccount60=url=>ACCOUNT_PATH.test(url.pathname);
export const requiresPhoneApiBlock60=(req,url)=>phoneRequest60(req)&&['/api','/.netlify/functions/api'].includes(url.pathname)&&url.searchParams.get('action')!=='paypal_webhook';
function acceptedLocale60(req,url){
 const q=[url.searchParams.get('lang'),req.headers.get('x-formia-language')];
 const choices=(req.headers.get('accept-language')||'').split(',').map(item=>{const [lang,weight]=item.trim().split(';');return {lang,q:weight?Number(weight.replace(/^\s*q=/i,'')):1}}).filter(c=>c.q>0).sort((a,b)=>b.q-a.q);q.push(...choices.map(c=>c.lang));
 return q.map(l=>String(l||'').toLowerCase().split('-')[0]).find(l=>Object.hasOwn(COPY,l))||'es';
}
export const deviceError60=(req,url)=>COPY[acceptedLocale60(req,url)][4];
export function deviceNotice60(req,url){
 const locale=acceptedLocale60(req,url),c=COPY[locale];
 // No app or tracking scripts here; this page contains no account forms.
 const document='<!doctype html><html lang="'+locale+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex, nofollow"><title>FORM LVDV</title><style>*,*:before,*:after{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#07192e;color:#edf6ff;font:16px/1.6 system-ui,sans-serif;padding:20px}main{width:min(100%,500px);padding:28px;border:1px solid #315573;border-radius:16px;background:#102b43}small{letter-spacing:3px;color:#72e1fa;font-weight:700}h1{font-size:clamp(24px,6vw,34px);line-height:1.2;margin:16px 0}p{margin:0 0 16px;color:#d4e4f0}a{display:inline-block;padding:11px 16px;border-radius:8px;background:#72e1fa;color:#07192e;text-decoration:none;font-weight:650}#hint{font-size:14px}</style></head><body><main><small>FORM LVDV</small><h1 id="title">'+c[0]+'</h1><p id="detail">'+c[1]+'</p><p id="hint">'+c[3]+'</p><a id="home" href="/">'+c[2]+'</a></main><script>(function(){const copy='+JSON.stringify(COPY)+';let lang='+JSON.stringify(locale)+';try{const hash=new URLSearchParams(location.hash.slice(1));const value=hash.get("lang")||localStorage.getItem("formia_lang");if(Object.prototype.hasOwnProperty.call(copy,value))lang=value}catch(e){}const t=copy[lang];document.documentElement.lang=lang;document.getElementById("title").textContent=t[0];document.getElementById("detail").textContent=t[1];document.getElementById("home").textContent=t[2];document.getElementById("hint").textContent=t[3]})();</script></body></html>';
 return new Response(req.method==='HEAD'?null:document,{status:200,headers:{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','vary':'User-Agent, Sec-CH-UA-Mobile, Accept-Language'}});
}
// Additional client-side check catches phones that request the desktop
// version. Use the physical screen, not viewport width or orientation.
export function clientPhone60(navigator,screen,media,serverPhone=false,classifier=null){
 if(serverPhone)return true;
 const known=(classifier||deviceKind60)(navigator.userAgent||'',navigator.userAgentData?.mobile===true?'?1':'');
 if(known)return known===1;
 const short=Math.min(Number(screen.width)||Infinity,Number(screen.height)||Infinity);
 return short<600&&Number(navigator.maxTouchPoints)>0&&(media('(any-pointer:coarse)').matches||media('(pointer:coarse)').matches||/Android|iPhone|iPod/i.test(navigator.userAgent||'')||navigator.platform==='MacIntel');
}
export function deviceBootstrap60(mode,phone=false){
 // Both functions are pure and self-contained; no dynamic eval, tracking
 // or information about the user's screen is sent to the server.
 return '<script id="form-device-access">(function(){const deviceKind60='+deviceKind60.toString()+';const clientPhone60='+clientPhone60.toString()+';const phone=clientPhone60(navigator,screen,q=>window.matchMedia(q),'+JSON.stringify(phone)+',deviceKind60);window.formDevicePhone60=phone;if(!phone)return;const route="/device-required";'+(mode==='landing'?'document.addEventListener("click",function(e){const a=e.target?.closest?.("a[href]");if(!a)return;let u;try{u=new URL(a.href,location.href)}catch{return}if(u.origin!==location.origin)return;const p=u.pathname;if(/^\\/(?:trial-confirm|admin-install)(?:\\.html)?\\/?$/i.test(p)||((p==="/"||/^\\/index(?:\\.html)?\\/?$/i.test(p))&&'+JSON.stringify(SHELL_PARAMS)+'.some(k=>u.searchParams.has(k)))){e.preventDefault();location.assign(route)}},true);':'document.documentElement.style.visibility="hidden";try{window.stop()}catch{}location.replace(route);')+'})();</script>';
}
export function mobileLanding60(html){
 const from="if(session||/token=|type=(signup|recovery)/i.test(url.hash)){";
 const to="if(window.formDevicePhone60&&/token=|type=(signup|recovery)/i.test(url.hash)){location.replace('/device-required');return}if(!window.formDevicePhone60&&(session||/token=|type=(signup|recovery)/i.test(url.hash))){";
 if(html.split(from).length!==2)throw Error('Missing public landing device anchor');
 return html.replace(from,to);
}
