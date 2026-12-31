import { patchDigitization38 } from './digitization-assistant.mjs';
import { localizeEditor } from './localization-editor.mjs';
import { patchGuide36 } from "./guide-catalog.mjs";
import p0 from './editor/part-0.mjs';
import p1 from './editor/part-1.mjs';
import p2 from './editor/part-2.mjs';
import p3 from './editor/part-3.mjs';
import p4 from './editor/part-4.mjs';
import p5 from './editor/part-5.mjs';
import p6 from './editor/part-6.mjs';
import p7 from './editor/part-7.mjs';
import p8 from './editor/part-8.mjs';
import p9 from './editor/part-9.mjs';
import p10 from './editor/part-10.mjs';
const editor = localizeEditor(patchDigitization38(patchGuide36([p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10].join(''))));

// Keep the two workspaces at viewport size without changing their geometry or controls.
const workspaceStyle = `<style id="form-workspaces">
#elong194[open],#digital34Dialog[open]{
 position:fixed!important;inset:0!important;margin:0!important;box-sizing:border-box;
 width:100%!important;max-width:none!important;height:100vh!important;height:100dvh!important;
 max-height:none!important;border:0!important;border-radius:0!important;
}
#elong194[open]{display:flex;flex-direction:column;overflow:auto;padding:14px!important}
#elong194 h2,#elong194 h3,#elong194 p{margin:0 0 10px;line-height:1.35}
#elong194 h2{font-size:21px}
#elong194>div{flex:1;min-height:0;grid-template-columns:clamp(165px,16vw,300px) minmax(0,1fr) clamp(255px,22vw,380px)!important}
#elong194>div>div{overflow:auto;min-height:0;overscroll-behavior:contain;scrollbar-gutter:stable}
#elong194>div>div:nth-child(2){container-type:size}
#elong194 svg{display:block;height:calc(100vh - 190px);height:max(270px,calc(100cqh - 90px));margin-bottom:9px}
#elong194 button{margin:2px;cursor:pointer}
#elong194 input[type=range]{max-width:100%}
#elong194>div>div:last-child{padding:0 6px;font-size:14px}
#elong194>div>div:last-child>button:first-of-type:not(:disabled){background:#78e2f7!important;color:#062338!important}
#digital34Dialog[open] .d34guidePhoto{height:max(270px,calc(100dvh - 325px))}
#digital34Dialog[open] canvas{height:max(300px,calc(100dvh - 345px))}
@media(min-width:761px) and (max-width:950px){
 #digital34Dialog[open] .d34main{grid-template-columns:235px minmax(0,1fr)}
 #elong194>div{grid-template-columns:150px minmax(0,1fr) 225px!important}
}
@media(max-width:760px){
 #elong194>div{display:flex!important;flex-direction:column;flex:none}
 #elong194>div>div{overflow:visible;container-type:normal!important}
 #elong194>div>div:first-child{max-height:155px;overflow:auto}
 #elong194 svg{height:55vh}
}
</style>`;
export default editor.replace('</head>',workspaceStyle+'</head>');
