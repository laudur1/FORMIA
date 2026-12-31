export default "<!doctype html><html lang=\"es\"><head><meta charset=utf-8>\n"+
"<script>\n"+
"(()=>{\n"+
" const url=new URL(location.href);\n"+
" let session=false;\n"+
" try{session=!!sessionStorage.getItem('formldv.server.session')}catch{}\n"+
" if(session||/token=|type=(signup|recovery)/i.test(url.hash)){\n"+
"   url.searchParams.set('acceso','1');location.replace(url);\n"+
" }\n"+
"})();\n"+
"</script>\n"+
"<meta name=\"description\" content=\"Descubre el patronaje digital de FORM LVDV. Explora trazado, escalado, tendido y fichas técnicas y solicita tu prueba gratuita de 7 días.\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>FORM LVDV · Patronaje digital</title>\n"+
"<style>\n"+
"*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:16px Arial,sans-serif;color:#0b213c;background:#f9fafc}a,button{font:inherit;text-decoration:none;color:inherit;cursor:pointer;background:none;border:0;padding:0}button:hover,a:hover{opacity:.76}nav,header,.row,footer,.controls{display:flex;align-items:center;justify-content:space-between;gap:18px}header,footer,section{padding:28px 6%}header{border-bottom:1px solid #8198b844}nav{gap:32px;font-size:14px}.logo{font:600 24px Georgia;letter-spacing:3px;white-space:nowrap}.logo i{color:#2657dc;font-weight:400}.pill,.outline{display:inline-flex;gap:22px;align-items:center;justify-content:center;padding:16px 23px;border-radius:40px;background:#2657dc;color:white;font-weight:bold;font-size:15px}.outline{background:transparent;color:inherit;border:1px solid #8798ae;padding:11px 19px;font-weight:400}\n"+
".active{background:white;color:#143db8;box-shadow:0 1px 5px #18274120}\n"+
".hero{display:grid;grid-template-columns:43% 54%;gap:3%;align-items:center;padding-block:5vw 6vw}.a{background:#07192e;color:white}.a .logo i,.a em,.a .hero small{color:#72e1fa}.a .pill{background:#72e1fa;color:#07192e}\n"+
"h1,h2,h3,p{margin:0}h1,h2{font:normal clamp(54px,5.55vw,108px)/.99 Georgia;letter-spacing:-.048em;margin:26px 0}em,small{color:#2855dc}small{font:600 11px monospace;letter-spacing:1.8px;text-transform:uppercase}p{line-height:1.58;color:#475d76;font-size:17px;max-width:46ch}.hero p{max-width:39ch}.a .hero p{color:#bfd0e4}.actions{display:flex;align-items:center;flex-wrap:wrap;gap:24px;margin:31px 0 16px}.actions a+a{font-size:15px;border-bottom:1px solid;padding-bottom:3px}aside{font-size:13px;opacity:.8;line-height:1.55}\n"+
".movie{border-radius:16px;overflow:hidden;border:1px solid #779abe55;position:relative}.movie{background:#0f2b48;box-shadow:0 18px 70px #007baa25}.movie video{width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;display:block}.controls{padding:16px 20px;font:13px monospace}.controls button{padding:6px}.bar{height:3px;background:#324866}.bar div{height:100%;background:#72e1fa}\n"+
"#tour{background:white;color:#0b213c;padding-block:70px}h2{font-size:clamp(39px,4vw,70px);margin:14px 0 32px}.gallery{display:grid;grid-template-columns:27% 70%;gap:3%;align-items:start}.tabs button{display:flex;width:100%;text-align:left;border-top:1px solid #d8dfeb;gap:18px;padding:20px 6px;align-items:center;font-size:18px}.tabs span{font:13px monospace;color:#667da0}.tabs [aria-pressed=true]{color:#2657dc;font-weight:bold;border-color:#2657dc}.tabs [aria-pressed=true]:after{content:'→';margin-left:auto}.media{background:#0b213c;border-radius:10px;overflow:hidden;display:grid;aspect-ratio:2.3;align-items:center}.media>*{width:100%;display:block}.caption{margin-top:20px}.caption p{max-width:65ch;font-size:16px}.caption button{flex:none;color:#2353c9}dialog{width:97vw;max-width:none;border:0;background:#081d35;color:white;padding:14px}dialog::backdrop{background:#020c1be0}dialog button{display:block;margin:0 0 15px auto}dialog .media{aspect-ratio:auto}dialog img,dialog video{max-height:80vh;object-fit:contain}\n"+
"#plan{background:#e7efff;color:#0b213c;display:grid;grid-template-columns:1fr 1fr;gap:6%;padding-block:70px}#plan p{font-size:16px}h3{font:36px Georgia;margin:13px 0}footer{font-size:14px}details{margin-top:18px;max-width:52ch}summary{cursor:pointer;font-weight:bold}details p{margin-top:12px}\n"+
"@media(max-width:900px){nav a:not(.outline){display:none}.hero,.gallery,#plan{grid-template-columns:1fr;gap:32px}.hero{padding-block:48px}.tabs{display:flex;flex-wrap:wrap;gap:8px}.tabs button{width:auto;border:1px solid #c6d4e9;padding:10px;border-radius:6px;font-size:14px}.tabs span,.tabs [aria-pressed=true]:after{display:none}h1{font-size:clamp(47px,9vw,75px)}.caption,footer{align-items:start;flex-direction:column}.logo{font-size:18px;letter-spacing:2px}.controls{padding:10px;font-size:11px;gap:6px}.outline{font-size:13px;padding:10px 13px}.actions{gap:14px}.hero p{font-size:16px}header{padding-block:20px}#tour,#plan{padding-block:45px}}\n"+
"@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}\n"+
"#tour{padding-block:54px}.tabs button{padding-block:14px}.media{aspect-ratio:16/9}.media img,.media video{max-height:100%;object-fit:contain}dialog .media{aspect-ratio:auto}dialog .media video{max-height:calc(100dvh - 95px);width:100%;object-fit:contain}video:fullscreen{max-height:none!important;width:100%!important;height:100%!important;object-fit:contain}#preguntas{display:grid;grid-template-columns:40% 54%;gap:6%;padding-block:64px;background:#0c2742}#preguntas p{color:#c5d8e9}form{display:grid;gap:16px}input:not([type=checkbox]),textarea{display:block;background:#081c30;border:1px solid #54738f;border-radius:8px;padding:12px;font:16px Arial;color:white;width:100%;margin-top:6px}form label{font-size:15px;line-height:1.45}textarea{resize:vertical}form button{justify-self:start}output{color:#93ebfc;line-height:1.5}footer a{font-size:15px}@media(max-width:900px){#preguntas{grid-template-columns:1fr;gap:25px}.tabs button{padding:9px}.gallery{gap:20px}.media{aspect-ratio:auto}.actions{gap:19px}} </style>\n"+
"</head><body class=a>\n"+
"<header><a class=logo href=\"#\">FORM <i>LVDV</i></a><nav><a href=\"#preguntas\">Consultas</a><a href=\"#tour\">Herramientas</a><a href=\"#plan\">Prueba y precio</a><a class=outline href=\"/?acceso=1\">Iniciar sesión</a></nav></header>\n"+
"<section class=hero><div><small>Patronaje digital · CAD 2D</small>\n"+
"<h1 class=onlyA>Del trazo<br>al <em>corte.</em></h1><p class=onlyA>Traza tus moldes, escala cada pieza y prepara el corte de tu colección desde el navegador.</p>\n"+
"<div class=actions><a class=pill href=\"#tour\">Ver ejemplos <span>↓</span></a><a href=\"/?registro=1\">Solicitar 7 días gratis</a></div>\n"+
"<aside>Mira los videos y ejemplos sin crear una cuenta.</aside></div>\n"+
"<div class=movie><video muted playsinline loop id=film preload=\"metadata\" aria-label=\"Extracción del patrón de un pantalón\"></video><div class=bar><div id=progress></div></div><div class=controls><button id=pause>Ⅱ Pausar</button><span>Extracción de patrón</span><button id=big>Ampliar ⤢</button></div></div>\n"+
"</section>\n"+
"<section id=tour><small>Dentro de FORM LVDV</small><h2>Del patrón a la producción.</h2><div class=gallery><div class=tabs></div><div><div class=media id=view></div><div class=\"row caption\"><p id=desc></p><button id=zoom>Ampliar ⤢</button></div></div></div></section>\n"+
"<section id=plan><div><small>Para nuevas cuentas</small><h2>7 días gratis</h2><p>En el registro, marca «Solicitar 7 días gratis». La revisión de identidad puede tardar 24 horas o más. Tus siete días empiezan al aprobarse la solicitud.</p><div class=actions><a class=pill href=\"/?registro=1\">Crear cuenta</a></div></div>\n"+
"<div><small>Membresía</small><h3>150 USD / 30 días</h3><p>Incluye todas las herramientas 2D y acceso en dos pantallas. Para continuar después de la prueba, activa tu membresía con PayPal desde la aplicación.</p><div class=actions><a class=outline href=\"/?acceso=1\">Acceder para comprar</a></div><details><summary>¿Qué puedo ver sin registrarme?</summary><p>Los videos y las capturas de esta página son de libre acceso. Para crear y guardar tus propios patrones necesitas una cuenta con acceso activo.</p></details></div></section>\n"+
"<section id=preguntas><div><small style=\"color:#72e1fa\">Contacto</small><h2>¿Tienes preguntas?</h2><p>Cuéntanos qué quieres hacer en FORM LVDV. Te responderemos al correo que indiques.</p></div><form id=ask method=post action=\"/submissions\"><label>Nombre completo<input name=\"nombre\" autocomplete=\"name\" maxlength=120 required></label><label>Correo electrónico<input name=\"correo\" type=email autocomplete=email maxlength=254 required></label><label>Tu pregunta<textarea name=\"consulta\" rows=4 maxlength=3000 placeholder=\"¿Cómo preparo mis moldes para el tendido?\" required></textarea></label><label><input type=checkbox required> Autorizo el uso de mis datos para responder esta consulta.</label><button class=pill>Enviar consulta ↗</button><output aria-live=polite></output></form></section><footer><a href=\"#preguntas\">Contacto</a><a href=\"#\" class=logo>FORM <i>LVDV</i></a><a href=\"#\">Volver arriba ↑</a></footer>\n"+
"<dialog><button id=closeBtn>Cerrar ✕</button><div class=media id=large></div></dialog>\n"+
"<script>\n"+
"for(const a of document.querySelectorAll('a[href^=\"/?\"]')){\n"+
" const dest=new URL(a.href);\n"+
" for(const [k,v] of new URLSearchParams(location.search))if(!dest.searchParams.has(k))dest.searchParams.set(k,v);\n"+
" a.href=dest.href;\n"+
"}\n"+
"const files={\"05\": \"/portada/05_Tendido.png\", \"06\": \"/portada/06_Ahorro.png\", \"03\": \"/portada/03_Escalado.png\", \"Extraccion.mp4\": \"/portada/Extraccion.mp4?v=db55fd70\", \"07\": \"/portada/07_Ficha_tecnica.png\", \"215005.webp\": \"/portada/215005.webp\", \"Elongacion.mp4\": \"/portada/Elongacion.mp4?v=0bce48e0\", \"En.mp4\": \"/portada/En.mp4?v=a89ef69b\", \"04\": \"/portada/04_Plano_vinculado.png\"};\n"+
"const data=[\n"+
"  [\n"+
"    \"Trazado\",\n"+
"    \"En.mp4\",\n"+
"    \"Ubica los puntos y traza las líneas y curvas del pantalón.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Extracción\",\n"+
"    \"Extraccion.mp4\",\n"+
"    \"Selecciona el contorno para obtener piezas independientes del plano.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Costura\",\n"+
"    \"215005.webp\",\n"+
"    \"La línea discontinua permite revisar el margen alrededor de cada pieza.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Elongación\",\n"+
"    \"Elongacion.mp4\",\n"+
"    \"Indica el porcentaje y la dirección del ajuste. Compara el molde con el original antes de confirmar.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Escalado\",\n"+
"    \"03\",\n"+
"    \"Elige una talla base. Define cuánto se mueve cada punto en horizontal y vertical para formar el nido.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Plano vinculado\",\n"+
"    \"04\",\n"+
"    \"Acorta el bajo en el plano original y revisa cómo cambia el largo de las piezas vinculadas y sus tallas.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Tendido\",\n"+
"    \"05\",\n"+
"    \"Define las dimensiones de la tela, el hilo y las cantidades. Revisa el espacio libre y el largo usado.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Ahorro de tela\",\n"+
"    \"06\",\n"+
"    \"Elige cuántos cortes explorar. El sistema propone hasta 15 alternativas y añade margen a ambos lados. En esta prueba, dos cortes ahorraron 70,6 cm de largo. El resultado varía según el diseño.\"\n"+
"  ],\n"+
"  [\n"+
"    \"Ficha técnica\",\n"+
"    \"07\",\n"+
"    \"Documenta materiales, medidas y acabados para compartir los detalles de confección con el taller.\"\n"+
"  ]\n"+
"];\n"+
"const $=s=>document.querySelector(s), tabs=$('.tabs'), modal=$('dialog'), film=$('#film'),motion=!matchMedia('(prefers-reduced-motion:reduce)').matches;\n"+
"film.src=files['Extraccion.mp4'];film.muted=true;film.poster=files['215005.webp'];film.addEventListener('loadedmetadata',()=>{film.currentTime=10},{once:true});let run=v=>v.play().catch(()=>{if(v===film)pause.textContent='▶ Reproducir'});if(motion)run(film);\n"+
"film.ontimeupdate=()=>progress.style.width=100*film.currentTime/film.duration+'%';\n"+
"film.onplay=()=>pause.textContent='Ⅱ Pausar';film.onpause=()=>pause.textContent='▶ Reproducir';if(!motion)film.onpause();\n"+
"pause.onclick=()=>film.paused?run(film):film.pause();\n"+
"function show(i){[...tabs.children].forEach((b,n)=>b.setAttribute('aria-pressed',i===n));let [label,f,d]=data[i],v=f.endsWith('mp4'),el=document.createElement(v?'video':'img');el.src=files[f];el.alt=label;el.setAttribute('aria-label',label);if(v){el.controls=true;el.playsInline=true;el.muted=true;if(motion)run(el)}view.replaceChildren(el);desc.textContent=d}\n"+
"data.forEach(([label],i)=>{let b=document.createElement('button');b.innerHTML='<span>0'+(i+1)+'</span>'+label;b.onclick=()=>show(i);tabs.append(b)});show(2);\n"+
"function enlarge(el){let copy=el.cloneNode();if(el.tagName==='VIDEO'){el.pause();copy.controls=true;copy.currentTime=el.currentTime;run(copy)}large.replaceChildren(copy);modal.showModal()}\n"+
"big.onclick=()=>enlarge(film);zoom.onclick=()=>enlarge(view.firstChild);closeBtn.onclick=()=>modal.close();modal.onclose=()=>large.replaceChildren();\n"+
"\n"+
"const form=document.getElementById('ask'),out=form.querySelector('output'),send=form.querySelector('button');\n"+
"\n"+
"\n"+
"let ref;\n"+
"form.oninput=()=>{ref=null;out.textContent=''};\n"+
"form.onsubmit=async e=>{\n"+
" e.preventDefault();if(send.disabled)return;\n"+
" let f=new FormData(form),data={name:f.get('nombre').trim(),email:f.get('correo').trim(),category:'Consulta',subject:'Información sobre FORM LVDV',message:f.get('consulta').trim(),consent:true};\n"+
" if(!data.name||!data.message){out.textContent='Escribe tu nombre y tu pregunta.';return}\n"+
"\n"+
" ref=ref||crypto.randomUUID();send.disabled=true;out.textContent='Enviando…';\n"+
" try{let res=await fetch('/submissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'support',id:ref,data}),signal:AbortSignal.timeout(26000)});let result=await res.json();\n"+
" if(!res.ok||!result.reference)throw Error();form.reset();ref=null;out.textContent='Consulta enviada. Referencia '+result.reference}\n"+
" catch{out.textContent='No se confirmó el envío. Conservamos tu pregunta aquí para que puedas reintentar.'}\n"+
" finally{send.disabled=false}\n"+
"};\n"+
"</script></body></html>\n"+
"";
