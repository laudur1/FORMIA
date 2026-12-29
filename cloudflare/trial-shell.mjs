// Scope all changes to the authentication, membership and owner review UI.
export function patchTrialShell(html){
 const replace=(before,after)=>{const i=html.indexOf(before);if(i<0||html.indexOf(before,i+before.length)>=0)throw Error('Trial shell anchor missing or ambiguous: '+before.slice(0,50));html=html.slice(0,i)+after+html.slice(i+before.length)};
 replace('</head><body><header>','<script src="/trial-ui.js?v=1"></script></head><body><header>');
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
 return html;
}
