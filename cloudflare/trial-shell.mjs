// Scope all changes to the authentication, membership and owner review UI.
export function patchTrialShell(html){
 const replace=(before,after)=>{const i=html.indexOf(before);if(i<0||html.indexOf(before,i+before.length)>=0)throw Error('Trial shell anchor missing or ambiguous: '+before.slice(0,50));html=html.slice(0,i)+after+html.slice(i+before.length)};
 replace('</head><body><header>','<script src="/trial-ui.js?v=20261229c"></script></head><body><header>');
 replace("function setMode(v){mode=v;", "function setMode(v){if(v==='signup'&&config?.trialIdentity&&!new URLSearchParams(location.search).has('registro')){const u=new URL(location.href);u.searchParams.set('registro','1');u.hash='';location.assign(u);return}if(v==='login'&&mode==='signup'&&config){const u=new URL(location.href);if(u.searchParams.has('registro')){u.searchParams.delete('registro');history.replaceState(null,'',u.pathname+u.search+u.hash)}}mode=v;");
 replace("$('recoveryCode').value='';}","$('recoveryCode').value='';window.FORMTrial.mode(signup,config);}");
 replace("if(me.owner){await admin();return}","if(me.owner){if(new URLSearchParams(location.search).get('open')!=='admin'){const u=new URL(location.href);u.searchParams.set('open','admin');u.hash='';location.replace(u);return}await admin();return}");
 replace("$('authForm').onsubmit=e=>{e.preventDefault();if(busy)return;","$('authForm').onsubmit=e=>{e.preventDefault();if(busy)return;if(mode==='signup'&&!config){say(window.FORMTrial.tr('trial_refresh'),true);return}");
 replace("name:$('name').value.trim(),referralCode:", "name:$('name').value.trim(),...window.FORMTrial.signup(),referralCode:");
 replace("}catch(err){if(err.screenLimit)","}catch(err){if(mode==='signup')window.FORMTrial.resetChallenge();if(err.screenLimit)");
 replace("if(d.trialUntil){say(", "if(d.trialVerificationRequired){say(window.FORMTrial.tr(d.emailWarning?'mail_warning':'email_pending'),!!d.emailWarning);return}if(d.trialDeclined){say(window.FORMTrial.tr('created'));return}if(d.trialUntil){say(");
 replace("let e=new Error(v.error||'Request failed');","let e=new Error(window.FORMTrial.tr(v.error||'Request failed'));");
 replace("config=await api('config');$('setup')","config=await api('config');if(config.trialIdentity&&!recoveryToken&&(mode==='signup'||new URLSearchParams(location.search).has('registro')))setMode('signup');else window.FORMTrial.mode(mode==='signup',config);$('setup')");
 replace("if(me.access)$('paymentState').textContent+=' · '+T('Workspace available','Atelier disponible')}","if(me.access)$('paymentState').textContent+=' · '+T('Workspace available','Atelier disponible');window.FORMTrial.status(me,api,refresh,say)}");
 replace("[['summary',T('Overview','Resumen')],['users',","[['summary',T('Overview','Resumen')],['trialReviews',window.FORMTrial.tr('reviews')+(d.trialReviewCount?' ('+d.trialReviewCount+')':'')],['users',");
 replace("summary:adminSummary,users:adminUsers,","summary:adminSummary,trialReviews:host=>window.FORMTrial.admin(host,api,admin,say),users:adminUsers,");
 replace("if(!before&&me.access)say(T('Payment verified. Workspace unlocked.','Pago verificado. Atelier habilitado.'))","if(!before&&me.access&&!me.trialAccess)say(T('Payment verified. Workspace unlocked.','Pago verificado. Atelier habilitado.'))");
 // Support existing PayPal return links and the current Orders API.
 replace("state&&state!=='return'", "state&&state!=='return'&&state!=='approved'");
 replace("result=await api('checkout_complete',{orderId});await refresh()", "result=await api('capture_payment',{orderId});await refresh()");
 replace("if(result.state==='complete'){clearPayQuery()", "if(result.ok===true&&me.access){clearPayQuery()");
 replace("if(error.status===404)clearPayQuery();throw error", "if(error.status===404)clearPayQuery();if([409,502,503].includes(error.status)){say(T('Payment not yet verified. Check again before paying again.','No se ha verificado el cobro. Revisa el estado antes de volver a pagar.'),true);if(attempt<3)paymentPoll=setTimeout(()=>safe(()=>watchPayment(attempt+1)),6000);return}throw error");
 replace("$('password').minLength=signup||resetting?12:1;", "$('password').minLength=signup||resetting?12:1;$('password').placeholder=signup||resetting?window.FORMTrial.tr('passLength'):'';");
 replace("[T('Registered','Registro'),date(u.createdAt)]", "[window.FORMTrial.tr('homeCountry'),window.FORMTrial.countryName(u.country)],[T('Registered','Registro'),date(u.createdAt)]");
 replace("return [u.name||'—',u.email+(u.verified?", "return [u.name||'—',u.email+(u.country?' · '+window.FORMTrial.countryName(u.country):'')+(u.verified?");
 replace("u.name+' '+u.email).toLowerCase().includes(adminFilters.q", "u.name+' '+u.email+' '+(u.country||'')+' '+window.FORMTrial.countryName(u.country)).toLowerCase().includes(adminFilters.q");
 // Optional, separate from the mandatory terms. Do not expose form fields to Ads.
 const consentCopy = [
   'Opcional: permito que Google Ads use cookies e identificadores de clic para medir si este registro proviene de un anuncio.',
   'Optional: I allow Google Ads to use cookies and click identifiers to measure whether this signup came from an ad.',
   'Facultatif : j’autorise Google Ads à utiliser des cookies et des identifiants de clic pour savoir si cette inscription provient d’une annonce.',
   'Opcional: autorizo o Google Ads a usar cookies e identificadores de clique para medir se este cadastro veio de um anúncio.',
   'Optional: Google Ads darf Cookies und Klick-IDs verwenden, um zu messen, ob diese Registrierung über eine Anzeige erfolgte.',
   'Facoltativo: autorizzo Google Ads a usare cookie e identificatori di clic per misurare se questa registrazione proviene da un annuncio.'
 ];
 replace('window.FORMIA_I18N={','window.FORMIA_I18N={'+JSON.stringify(consentCopy[0])+':'+JSON.stringify(consentCopy.slice(1))+',');
 const endTerms='</a></div><button class="primary" id="submit"';
 replace(endTerms,'</a><label style="display:flex;align-items:flex-start;gap:8px;margin-top:10px"><input id="adsSignupConsent" autocomplete="off" type="checkbox" style="width:auto;flex:none;margin-top:3px"><span>'+consentCopy[0]+'</span></label>'+endTerms.slice(4));
 replace("$('privacyAccept165').checked=false;", "$('privacyAccept165').checked=false;$('adsSignupConsent').checked=false;");
 const success="if(mode==='signup'){setMode('login');$('email').value=email;";
 replace(success,`if(mode==='signup'){
   const measureSignup=d?.ok===true && $('adsSignupConsent')?.checked;
   setMode('login');$('email').value=email;
   if(measureSignup)try{
     const page=new URL(location.href);
     if(page.hostname==='form.lvdv.workers.dev' && page.searchParams.get('open')!=='admin'){
       const id='AW-18554808819';
       const clean=new URL(page.pathname,page.origin);
       for(const k of ['gclid','gbraid','wbraid','gclsrc'])if(page.searchParams.has(k))clean.searchParams.set(k,page.searchParams.get(k));
       const queue=window.formSignupLayer=window.formSignupLayer||[];
       function tag(){queue.push(arguments)}
       if(!document.getElementById('formSignupTag')){
         tag('js',new Date());
         tag('config',id,{send_page_view:false,allow_enhanced_conversions:false,allow_ad_personalization_signals:false,page_location:clean.href,page_referrer:''});
         const script=document.createElement('script');
         script.id='formSignupTag';script.async=true;script.referrerPolicy='origin';
         script.src='https://www.googletagmanager.com/gtag/js?id='+id+'&l=formSignupLayer';
         document.head.appendChild(script);
       }
       tag('event','conversion',{send_to:id+'/xDqtCKTZhtgdEPPTz49F',value:0,currency:'COP',page_location:clean.href,page_referrer:''});
     }
   }catch{/* Measurement must never block account creation. */}
 `);
 // Consent applies only to the PayPal order opened in this tab.
 const payCopy=['Opcional: permito que Google Ads use cookies e identificadores de clic para medir esta suscripción y su importe.','Optional: allow Google Ads to use cookies and click IDs to measure this subscription and its value.','Facultatif : autoriser Google Ads à mesurer cet abonnement et son montant avec des cookies et identifiants de clic.','Opcional: permitir que o Google Ads use cookies e IDs de clique para medir esta assinatura e seu valor.','Optional: Google Ads darf dieses Abo und seinen Wert mit Cookies und Klick-IDs messen.','Facoltativo: consenti a Google Ads di misurare questo abbonamento e il suo valore con cookie e ID clic.'];
 replace('window.FORMIA_I18N={','window.FORMIA_I18N={'+JSON.stringify(payCopy[0])+':'+JSON.stringify(payCopy.slice(1))+',');
 const payButton='<div class="bar"><button id="pay"';
 replace(payButton,'<label id="adsPayLabel" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" autocomplete="off" id="adsPayConsent" style="width:auto;flex:none"><span>'+payCopy[0]+'</span></label>'+payButton);
 replace("$('pay').hidden=!me.paymentConfigured;", "$('pay').hidden=!me.paymentConfigured;if($('adsPayLabel'))$('adsPayLabel').style.display=$('pay').hidden||$('pay').disabled?'none':'flex';");
 replace("location.assign(result.approvalUrl)",`
   try{
     sessionStorage.removeItem('formAdsPayment');
     if($('adsPayConsent')?.checked && location.hostname==='form.lvdv.workers.dev'){
       const token=new URL(result.approvalUrl).searchParams.get('token');
       if(token)sessionStorage.setItem('formAdsPayment',JSON.stringify({token,tx:crypto.randomUUID(),expires:Date.now()+10800000}));
     }
   }catch{}
   location.assign(result.approvalUrl)`);
 const paid="if(result.ok===true&&me.access){clearPayQuery()";
 replace(paid,paid+`;
   try{
     const consent=JSON.parse(sessionStorage.getItem('formAdsPayment')||'null');
     if(consent?.token===orderId && consent.tx && consent.expires>Date.now() && result.valid_until && !me.owner && location.hostname==='form.lvdv.workers.dev' && new URL(location.href).searchParams.get('open')!=='admin'){
       sessionStorage.removeItem('formAdsPayment');
       const id='AW-18554808819',queue=window.formSignupLayer=window.formSignupLayer||[];
       function tag(){queue.push(arguments)}
       const safePage={page_location:location.origin+'/',page_referrer:''};
       if(!document.getElementById('formSignupTag')){
         tag('js',new Date());
         tag('config',id,{send_page_view:false,allow_enhanced_conversions:false,allow_ad_personalization_signals:false,...safePage});
         const script=document.createElement('script');
         script.id='formSignupTag';script.async=true;script.referrerPolicy='origin';
         script.src='https://www.googletagmanager.com/gtag/js?id='+id+'&l=formSignupLayer';
         // Retry only the failed library request. Keep the original event in the queue.
         script.onerror=()=>{
           script.onerror=null;
           setTimeout(()=>{
             if(document.getElementById('formSignupTag')!==script || Date.now()>=consent.expires)return;
             const retry=document.createElement('script');
             retry.id=script.id;retry.async=true;retry.referrerPolicy='origin';retry.src=script.src;
             script.replaceWith(retry);
           },2000);
         };
         document.head.appendChild(script);
       }
       tag('event','conversion',{send_to:id+'/6e-eCKTruNYdEPPTz49F',transaction_id:consent.tx,value:150,currency:'USD',...safePage});
     }
   }catch{/* Never interrupt access after payment. */}`);
 return html;
}
