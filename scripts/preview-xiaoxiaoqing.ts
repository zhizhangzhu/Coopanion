/** web/xiaoxiaoqing/figure.js: build an offline preview using the actual figure and shared body. */
import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const pack = resolve('packages/cortico-world-desktop-pet/web/xiaoxiaoqing');
const out = resolve(process.argv[2] || 'scratch/xiaoxiaoqing-preview.html');
const model = JSON.parse(readFileSync(join(pack, 'model.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(pack, 'figure.json'), 'utf8'));
const images = Object.fromEntries(model.atlases.map((a: { file: string }) => [a.file, 'data:image/png;base64,' + readFileSync(join(pack, a.file)).toString('base64')]));
const code = `
import {createXiaoxiaoqingBody} from ${JSON.stringify(join(pack, 'figure.js'))};
import * as kit from ${JSON.stringify(resolve('packages/cortico-world-desktop-pet/web/kit/body.js'))};
const images=${JSON.stringify(images)}, model=${JSON.stringify(model)}, manifest=${JSON.stringify(manifest)};
const root=document.getElementById('stage'), events=[];
const body=await createXiaoxiaoqingBody(new URL('https://preview.invalid/'),{kit,model,scheme:'default-sunflowers',asset:p=>images[p],loadImage:url=>new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=bad;im.src=url}),host:{root,bounds:()=>({W:root.clientWidth,H:root.clientHeight,floorY:root.clientHeight-16,S:Math.min(root.clientHeight/290,root.clientWidth/285)}),emit:(kind,detail)=>{events.push({kind,detail});document.getElementById('event').textContent=kind+' '+JSON.stringify(detail)},sound:()=>{},start:{x:root.clientWidth/2,facing:1}}});
body.set({roam:'calm',hold:3600});let last=performance.now(),paused=false;
function tick(now){if(!paused)body.step(Math.min(.04,(now-last)/1000));last=now;requestAnimationFrame(tick)}requestAnimationFrame(tick);
for(const v of manifest.vocab){const b=document.createElement('button');b.textContent=v.names.zh?.[0]||v.id;b.onclick=()=>body.do(v.id);document.getElementById(v.kind).appendChild(b)}
document.querySelectorAll('button[data-outfit]').forEach(b=>b.onclick=()=>{body.setScheme('default-'+b.dataset.outfit,{fade:0});document.getElementById('outfit').textContent=b.textContent;document.getElementById('headwear').value=b.dataset.outfit;document.getElementById('stars').value=b.dataset.outfit==='sunhat'?'stars':'none'});
for(const axis of manifest.axes.slice(1)){const label=document.createElement('label');label.textContent=axis.name.zh+' ';const select=document.createElement('select');select.id=axis.id;for(const o of axis.options){const option=document.createElement('option');option.value=o.id;option.textContent=o.name.zh;select.appendChild(option)}select.value=axis.id==='headwear'?'sunflowers':'none';select.onchange=()=>{const pick=Object.fromEntries(manifest.axes.slice(1).map(a=>[a.id,document.getElementById(a.id).value]));const preset=manifest.presets.find(p=>Object.entries(pick).every(([k,v])=>p.pick[k]===v));body.setScheme(preset.id,{fade:0})};label.appendChild(select);document.getElementById('accessories').appendChild(label)}
document.getElementById('walk-left').onclick=()=>body.walk(root.clientWidth*.3,false,'preview-walk-left');
document.getElementById('talk').onclick=()=>body.talk();document.getElementById('walk').onclick=()=>body.walk(root.clientWidth*.7,false,'preview-walk');
const p=e=>{const r=root.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top,t:e.timeStamp}};
root.onpointerdown=e=>{root.setPointerCapture(e.pointerId);body.pointer('down',p(e))};root.onpointermove=e=>body.pointer('move',p(e));root.onpointerup=e=>body.pointer('up',p(e));root.onpointercancel=e=>body.pointer('cancel',p(e));
let demoTimer;
document.getElementById('drag-demo').onclick=()=>{clearInterval(demoTimer);body.do('stand');const point=body.layout().hit[0],start=performance.now();body.pointer('down',{...point,t:start});body.pointer('move',{x:point.x+16,y:point.y-30,t:start+30});demoTimer=setInterval(()=>{const elapsed=performance.now()-start;body.pointer('move',{x:point.x+Math.sin(elapsed/180)*38,y:point.y-30-Math.sin(elapsed/260)*12,t:performance.now()});if(elapsed>2400){clearInterval(demoTimer);body.pointer('up',{x:point.x,y:point.y-30,t:performance.now()})}},40)};
window.addEventListener('resize',()=>body.resize());window.preview={body,events,pause:value=>paused=value,advance:seconds=>{for(let i=0;i<Math.ceil(seconds*60);i++)body.step(1/60)}};window.ready=true;
`;
const result = await build({ stdin: { contents: code, resolveDir: process.cwd(), sourcefile: 'xiaoxiaoqing-preview.ts' }, bundle: true, write: false, platform: 'browser', format: 'esm', minify: true });
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小小情 · 动画预览</title><style>body{margin:0;background:#16191f;color:#eee;font:15px system-ui}main{max-width:1100px;margin:auto;padding:24px;display:grid;grid-template-columns:minmax(300px,1fr) 1fr;gap:24px}h1{font-size:24px}#stage{height:620px;position:relative;background:linear-gradient(135deg,#222832,#131820);border-radius:20px;overflow:hidden;touch-action:none}button{background:#2c323d;border:1px solid #535b6b;border-radius:10px;color:#eee;padding:10px 14px;margin:4px;cursor:pointer}select{background:#2c323d;color:#eee;padding:9px;border-radius:8px;margin:6px}label{display:inline-block;margin-right:12px}button:hover{background:#535064}section{margin:16px 0}p{color:#bec4cf;line-height:1.7}#event{font-size:12px;overflow-wrap:anywhere;min-height:44px} @media(max-width:720px){main{grid-template-columns:1fr}#stage{height:480px}}</style><main><div><div id="stage"></div><p>可在形象上戳动、摸头、拖拽。此预览离线运行，不连接 QQ 或模型。</p></div><div><h1>小小情 · <span id="outfit">向日葵款</span></h1><section><button data-outfit="sunflowers">向日葵款</button><button data-outfit="sunhat">太阳帽款</button><button id="talk">说话口型</button><button id="walk-left">走到左侧</button><button id="walk">走到右侧</button><button id="drag-demo">拖拽与松手演示</button></section><section id="accessories"></section><h2>表情</h2><section id="expression"></section><h2>动作</h2><section id="motion"></section><p id="event">等待互动</p></div></main><script type="module">${result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></html>`;
mkdirSync(resolve(out, '..'), { recursive: true });
writeFileSync(out, html);
console.log(out);
