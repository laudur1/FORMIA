// Renewal reminders. The administrator has a server-managed security code
// and never requires a paid membership. No recipient email is hardcoded here.
const DAY=86400000;
export const reminderUntil=u=>u.m?.started_at||u.m?.valid_until?u.m.valid_until:u.m?.trial_until;
export function eligible(u,now=Date.now()) {
 const m=u.m||{},until=reminderUntil(u),left=Date.parse(until)-now,trial=!m.started_at&&!m.valid_until&&!!m.trial_until;
 return !Object.hasOwn(u,'code')&&!u.blocked&&!m.suspended_at&&!m.revoked_at&&left>0&&left<=(trial?2:5)*DAY&&m.reminder_sent_for!==until;
}
export function message(u,site){
 const lang=['es','en','fr','pt','de','it'].includes(u.lang)?u.lang:'es';
 const [subject,ends,renew]=({
 es:['Tu membresía FORM LDV está por vencer','Tu suscripción finaliza el','Renueva antes de esa fecha para continuar utilizando FORM LDV.'],
 en:['Your FORM LDV membership is expiring','Your subscription ends on','Renew before that date to keep using FORM LDV.'],
 fr:['Votre abonnement FORM LDV arrive à expiration','Votre abonnement expire le','Renouvelez avant cette date pour continuer à utiliser FORM LDV.'],
 pt:['Sua assinatura FORM LDV está prestes a expirar','Sua assinatura termina em','Renove antes dessa data para continuar usando FORM LDV.'],
 de:['Dein FORM LDV-Abonnement läuft bald ab','Dein Abonnement endet am','Verlängere vor diesem Datum, um FORM LDV weiter zu nutzen.'],
 it:['Il tuo abbonamento FORM LDV sta per scadere','Il tuo abbonamento termina il','Rinnova prima di questa data per continuare a usare FORM LDV.']
 })[lang];
 const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeStyle:'short',timeZone:'America/Bogota'}).format(new Date(reminderUntil(u)));
 if(!u.m.started_at&&!u.m.valid_until&&u.m.trial_until){const isEs=lang==='es';return {subject:isEs?'Tu prueba gratuita FORM LDV está por vencer':'Your FORM LDV free trial is ending',text:(isEs?'Tu prueba gratuita termina el ':'Your free trial ends on ')+date+' (UTC−5).\n'+(isEs?'Para continuar, activa tu membresía con PayPal. No se realizará un cobro automático.':'To continue, activate your membership with PayPal. No automatic charge will be made.')+'\n'+site};}return {subject,text:ends+' '+date+' (UTC−5).\n'+renew+'\n'+site};
}
