// Public contact forms. The recipient is configured only on the server.
const MAX_BYTES=17*1024*1024, MAX_BODY=24*1024*1024;
const emailOk=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const categories=['Petición','Queja','Reclamo','Sugerencia','Consulta','Derechos de privacidad'];
const labels={name:'Nombre completo',email:'Correo electrónico',phone:'Teléfono',country:'País',idea:'Nombre de la propuesta',description:'Descripción de la idea',demo:'Enlace a demostración',amount:'Expectativa económica',currency:'Moneda',category:'Tipo de solicitud',subject:'Asunto',message:'Descripción',consent:'Consentimiento',rights:'Derechos de presentación'};
const reply=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function submit(req,env,allow){
 if(req.method!=='POST')return reply(405,{error:'Usa POST.'});
 if(!env.LDV_SITE_URL||!emailOk(env.LDV_SUBMISSIONS_TO)||!env.LDV_RESEND_KEY||!env.LDV_MAIL_FROM)return reply(503,{error:'El servicio de correo aún no está configurado.'});
 if(req.headers.get('origin')!==new URL(env.LDV_SITE_URL).origin)return reply(403,{error:'Origen inválido.'});
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reply(415,{error:'Formato inválido.'});
 if(Number(req.headers.get('content-length'))>MAX_BODY)return reply(413,{error:'Archivos demasiado grandes.'});
 if(!allow())return reply(429,{error:'Demasiadas solicitudes. Intenta más tarde.'});
 let b;
 try{const reader=req.body?.getReader();if(!reader)throw Error();let chunks=[],size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();return reply(413,{error:'Archivos demasiado grandes.'});}chunks.push(value);}let bytes=new Uint8Array(size),offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}b=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply(400,{error:'Datos inválidos.'});}
 if(!b||!['idea','support'].includes(b.kind)||typeof b.id!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(b.id)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Datos inválidos.'});
 const d=b.data,idea=b.kind==='idea',required=idea?['name','email','phone','country','idea','description']:['name','email','category','subject','message'];
 if(required.some(k=>typeof d[k]!=='string'||!d[k].trim())||!emailOk(d.email)||d.consent!==true||(idea&&d.rights!==true)||(!idea&&!categories.includes(d.category)))return reply(400,{error:'Completa los campos obligatorios y acepta las condiciones.'});
 const keys=idea?['name','email','phone','country','idea','description','demo','amount','currency','consent','rights']:['name','email','phone','category','subject','message','consent'];
 const lines=[];for(const k of keys){if(d[k]===undefined||d[k]==='')continue;const v=d[k];if(typeof v!=='string'&&typeof v!=='boolean')return reply(400,{error:'Datos inválidos.'});if(typeof v==='string'&&v.length>(['description','message'].includes(k)?12000:300))return reply(400,{error:'Texto demasiado largo.'});lines.push(labels[k]+': '+(typeof v==='boolean'?(v?'Sí':'No'):v));}
 const incoming=b.attachments??[];if(!Array.isArray(incoming)||incoming.length>5)return reply(400,{error:'Máximo cinco archivos.'});
 let total=0;const attachments=[];for(const f of incoming){if(!f||typeof f.name!=='string'||f.name.length>200||/[\\/\u0000-\u001f]/.test(f.name)||!/\.(pdf|jpe?g|png|docx|xlsx|pptx|mp4|zip|formia)$/i.test(f.name)||typeof f.content!=='string'||!f.content.length||f.content.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(f.content))return reply(400,{error:'Archivo no válido.'});total+=f.content.length*3/4-(f.content.endsWith('==')?2:f.content.endsWith('=')?1:0);if(total>MAX_BYTES)return reply(413,{error:'Máximo 17 MB en total.'});attachments.push({filename:f.name,content:f.content});}
 const reference=b.id.slice(0,8).toUpperCase(),title=idea?'Véndenos tu idea':'PQR y sugerencias',subject=('FORM LDV · '+title+' · '+(idea?d.idea:d.subject)).replace(/[\r\n]/g,' ').slice(0,150);
 try{const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+env.LDV_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':'form-contacts-'+b.kind+'-'+b.id},body:JSON.stringify({from:env.LDV_MAIL_FROM,to:[env.LDV_SUBMISSIONS_TO],reply_to:d.email,subject,text:title+'\nReferencia: '+reference+'\n\n'+lines.join('\n'),attachments})});if(!r.ok)return reply(503,{error:'No se pudo enviar. Intenta nuevamente.'});const result=await r.json();if(!result.id)return reply(503,{error:'No se pudo confirmar el envío.'});return reply(200,{reference});}catch{return reply(503,{error:'No se pudo enviar. Intenta nuevamente.'});}
}
