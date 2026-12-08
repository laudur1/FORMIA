// Renewal reminders. The administrator has a server-managed security code
// and never requires a paid membership. No recipient email is hardcoded here.
const DAY=86400000;
export function eligible(u,now=Date.now()) {
 const m=u.m||{},left=Date.parse(m.valid_until)-now;
 return !Object.hasOwn(u,'code')&&!u.blocked&&!m.suspended_at&&!m.revoked_at&&left>0&&left<=5*DAY&&m.reminder_sent_for!==m.valid_until;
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
 const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeStyle:'short',timeZone:'America/Bogota'}).format(new Date(u.m.valid_until));
 return {subject,text:ends+' '+date+' (UTC−5).\n'+renew+'\n'+site};
}
