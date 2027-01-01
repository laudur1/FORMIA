// Apply once to the complete editor so source boundaries cannot split a match.
export function patchLinkedPlan63(html){
 function replaceOne(a,b){
  const i=html.indexOf(a);
  if(i<0||html.indexOf(a,i+a.length)>=0)throw Error('Linked plan: unexpected editor version: '+a.slice(0,40));
  html=html.slice(0,i)+b+html.slice(i+a.length);
 }
 replaceOne("function linkedOpen196(){",`function linkedNotice63(message){
  tell(message);
  if($('linkedNotice63'))return;
  const {d,el}=linkedDialog197('Modificar plano vinculado');
  d.id='linkedNotice63';d.style.width='min(460px,92vw)';
  el('p',d,message);document.body.append(d);d.showModal();
 }
 function linkedReady63(){
  if(drag||planEdit41!==null||grading58||$('grading63Choose')||$('grading61Choose')){
   linkedNotice63('Finaliza o libera la herramienta activa antes de modificar el plano.');return false;
  }
  // Some tools deliberately stay active after committing. Do not discard
  // unfinished construction or extraction strokes without consent.
  const pending=phase||curveNodes.length||nodeAnchor||draft||wf?.edges?.length||wf?.points?.length||wf?.internal80?.length||wf?.trace?.length;
  if(pending&&!confirm(({
   es:'¿Descartar el trazo o selección de tramos pendiente y continuar? Se conservarán los cambios ya aplicados.',
   en:'Discard the unfinished stroke or edge selection and continue? Applied edits will be kept.',
   fr:'Abandonner le tracé ou la sélection en cours et continuer ? Les modifications appliquées seront conservées.',
   pt:'Descartar o traçado ou a seleção em andamento e continuar? As alterações aplicadas serão mantidas.',
   it:'Scartare il tracciato o la selezione in corso e continuare? Le modifiche applicate saranno mantenute.',
   de:'Unfertige Zeichnung oder Kantenauswahl verwerfen und fortfahren? Übernommene Änderungen bleiben erhalten.'
  })[document.documentElement.lang]||'Discard the unfinished stroke and continue?'))return false;
  if(wf?.blankTimer)clearTimeout(wf.blankTimer);
  if(wf||pending||tool!=='select')choose('select');
  return true;
 }
 function linkedOpen196(){`);
 replaceOne("if(planEdit41!==null||drag||wf||curveNodes.length||phase||grading58){tell('Finaliza o libera la herramienta activa antes de modificar el plano.');return}if($('linked196'))return;","if($('linked196')||!linkedReady63())return;");
 replaceOne("if(!groups.length){tell('Primero extrae un patrón de una base. Se necesitan referencias de extracción.');return}","if(!groups.length){linkedNotice63('Primero extrae un patrón de una base. Se necesitan referencias de extracción.');return}");
 replaceOne("if(drag||phase||curveNodes.length||nodeAnchor||wf){tell('Termina el trazo o libera la herramienta (doble clic derecho) antes de previsualizar.');return}","if(!linkedReady63())return;");
 replaceOne("if(!draft.length){tell('No se encuentran las líneas del plano de origen.');return}","if(!draft.length){linkedNotice63('No se encuentran las líneas del plano de origen.');return}");
 replaceOne("let v=nodeEdit82&&!e.shiftKey?", "let v=linkedDraft197&&near82?near82:nodeEdit82&&!e.shiftKey?");
 replaceOne("switchTab('Trazado');choose('select');requestAnimationFrame(()=>{resize();cadFit(items);", "switchTab('Trazado');choose('select');requestAnimationFrame(()=>{if(!linkedDraft197)return;resize();cadFit(items);");
 return html;
}
