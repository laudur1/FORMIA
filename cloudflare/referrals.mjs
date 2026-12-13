function cents(v){if(typeof v!=="string"||!/^\d{1,10}(\.\d{1,2})?$/.test(v))return null;const [a,b=""]=v.split(".");return Number(a)*100+Number(b.padEnd(2,"0"))}

function captureNet(c){const b=c?.seller_receivable_breakdown;if(!b)return null;const a=[b.gross_amount,b.paypal_fee,b.net_amount,c.amount];if(a.some(x=>x?.currency_code!=="USD"))return null;const [gross,fee,net,amount]=a.map(x=>cents(x.value));return [gross,fee,net,amount].every(x=>x!==null)&&gross===amount&&gross===fee+net?net:null}

function monthKey(t=Date.now()){const p=new Intl.DateTimeFormat("en-US",{timeZone:"America/Bogota",year:"numeric",month:"2-digit"}).formatToParts(new Date(t));return p.find(x=>x.type==="year").value+"-"+p.find(x=>x.type==="month").value}

function anniversary(t){const d=new Date(t),day=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()+1);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return +d}

function report(d,entry,month){
 const users=Object.values(d.users).filter(u=>u.referralCode===entry.code),ids=new Set(users.map(u=>u.id)),rates=entry.commissionRates||[];
 const payments=d.payments.filter(p=>ids.has(p.user_id)&&["approved","refunded","reversed"].includes(p.payment_status)&&Number.isFinite(Date.parse(p.confirmed_at))).map(p=>({p,t:Date.parse(p.referralPaidAt||p.confirmed_at)})).filter(x=>Number.isFinite(x.t)).sort((a,b)=>a.t-b.t||a.p.reference.localeCompare(b.p.reference));
 const first=new Map(),newUsers=new Set(),renewals=new Set(),paid=new Set(),allPaid=new Set(),rows=[],months=new Set([monthKey()]);let earned=0,pending=0,net=0;
 for(const {p,t} of payments)if(!first.has(p.user_id))first.set(p.user_id,{t,ref:p.reference});
 for(const {p,t} of payments){
  const m=monthKey(t);months.add(m);const f=first.get(p.user_id),eligible=t<anniversary(f.t),initial=p.reference===f.ref,review=p.payment_status==="approved"&&p.referralRefundStatus==="review",valid=p.payment_status==="approved"&&!review&&p.referralRefundStatus!=="excluded";
  if(valid)allPaid.add(p.user_id);if(m!==month)continue;
  if(valid){paid.add(p.user_id);(initial?newUsers:renewals).add(p.user_id)}
  const bps=(rates.filter(r=>Date.parse(r.at)<=t).at(-1)||rates[0])?.bps??null;
  const actual=Number.isSafeInteger(p.referralNetCents)&&p.referralNetCents>=0&&p.referralNetCents<=p.amount_cents?p.referralNetCents:null;
  const amount=eligible&&valid&&actual!==null&&bps!==null?Math.round(actual*bps/10000):null;
  if(eligible&&((valid&&amount===null)||review))pending++;if(valid&&actual!==null)net+=actual;if(amount!==null)earned+=amount;
  rows.push({reference:p.reference,email:p.email,paidAt:new Date(t).toISOString(),firstPaidAt:new Date(f.t).toISOString(),endsAt:new Date(anniversary(f.t)).toISOString(),kind:initial?"first":"renewal",eligible,netCents:actual,rateBps:bps,commissionCents:amount,status:review?"review":valid?"approved":"excluded",source:p.referralNetSource||null});
 }
 const payouts=(d.referralPayouts||[]).filter(p=>p.code===entry.code&&p.month===month),settled=payouts.reduce((s,p)=>s+p.cents,0);
 return {code:entry.code,rateBps:rates.at(-1)?.bps??null,months:[...months].sort().reverse(),totalReferred:users.length,totalPaid:allPaid.size,newUsers:newUsers.size,renewals:renewals.size,paidUsers:paid.size,netCents:net,commissionCents:earned,pending,settledCents:settled,balanceCents:earned-settled,payouts,rows};
}
export {captureNet,monthKey,report};
