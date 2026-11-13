/** Actual WebGL rig and SVG facial overlays; set COOPANION_TEST_CHROME to a Chrome executable. */
import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import express from 'express';
const chrome=process.env.COOPANION_TEST_CHROME;
it.runIf(chrome && existsSync(chrome))('matches its master in both directions and restores the face after every expression',async()=>{
 const app=express();
 app.get('/',(_,r)=>r.type('html').send(`<!doctype html><style>body{margin:0;background:#171b22}svg{display:block}</style><svg width="768" height="825" viewBox="0 -15 256 275"><g id="pet"></g><g id="reference" visibility="hidden"></g></svg><script>window.addEventListener("error",e=>window.failure=e.message);window.addEventListener("unhandledrejection",e=>window.failure=String(e.reason?.stack||e.reason))</script><script type="module">
 import {createXiaoxiaoqingFigure,createXiaoxiaoqingBody} from '/xiaoxiaoqing/figure.js';import * as kit from '/kit/body.js';
 const base=new URL('/xiaoxiaoqing/',location.href),model=await(await fetch(new URL('model.json',base))).json();
 const opts={model,kit,scheme:'default-none',renderScale:3,asset:p=>new URL(p,base),loadImage:url=>new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=url})};
 const figure=await createXiaoxiaoqingFigure(base,opts);window.render=(frame={})=>{figure.reset();figure.draw(document.getElementById('pet'),{}, {t:0,face:'neutral',mode:'idle',...frame})};render();
 const ref=document.createElementNS('http://www.w3.org/2000/svg','image');ref.setAttribute('href',new URL('master-reference.png',base));ref.setAttribute('x',model.origin[0]);ref.setAttribute('y',model.origin[1]);ref.setAttribute('width',1179*model.scale);ref.setAttribute('height',1334*model.scale);document.getElementById('reference').appendChild(ref);
 window.diff=async(a,b,facing=1)=>{const load=src=>new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=bad;im.src='data:image/png;base64,'+src});const images=await Promise.all([load(a),load(b)]),cv=document.createElement('canvas');cv.width=768;cv.height=825;const c=cv.getContext('2d');const data=images.map(im=>{c.clearRect(0,0,768,825);c.drawImage(im,0,0);return c.getImageData(0,0,768,825).data});let all=0,face=0,n=0,f=0;for(let y=0;y<825;y++)for(let x=0;x<768;x++){const i=(y*768+x)*4;for(let k=0;k<3;k++){const d=Math.abs(data[0][i+k]-data[1][i+k]);all+=d;n++;if(y>168&&y<365&&x>(facing===1?322:250)&&x<(facing===1?518:446)){face+=d;f++}}}return{all:all/n,face:face/f}};
 window.ready=true;window.subject={figure,opts,kit,createBody:createXiaoxiaoqingBody,base};
 </script>`));
 app.use(express.static(resolve('packages/cortico-world-desktop-pet/web')));
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});const port=server.address().port;
 const dir=mkdtempSync(join(tmpdir(),'figure-browser-')),child=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let ws;const pending=new Map();let seq=0;
 try{
  const {readFile}=await import('node:fs/promises');let debug;
  for(let i=0;i<300;i++){try{debug=Number((await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}catch{await new Promise(r=>setTimeout(r,50))}}
  if(!debug)throw Error('Chrome did not start');
  const page=await(await fetch(`http://127.0.0.1:${debug}/json/new?http://127.0.0.1:${port}/`,{method:'PUT'})).json();
  ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  ws.onmessage=e=>{const v=JSON.parse(e.data);if(v.id){const p=pending.get(v.id);pending.delete(v.id);v.error?p.reject(v.error):p.resolve(v.result)}};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  await call('Page.enable');await call('Page.navigate',{url:`http://127.0.0.1:${port}/`});
  await call('Emulation.setDeviceMetricsOverride',{width:768,height:825,deviceScaleFactor:1,mobile:false});
  for(let i=0;i<300;i++){if(await evaluate('window.ready===true'))break;await new Promise(r=>setTimeout(r,50))}
  if(!await evaluate('window.ready'))throw Error(JSON.stringify(await evaluate('({url:location.href,html:document.documentElement.outerHTML.slice(0,2500),failure:window.failure})')));
  expect(await evaluate('window.ready')).toBe(true);
  const paint=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const capture=async()=>{await paint();return(await call('Page.captureScreenshot',{format:'png'})).data};
  for(const facing of [1,-1]){
   await evaluate(`document.getElementById('pet').setAttribute('transform','${facing<0?'translate(256 0) scale(-1 1)':''}');document.getElementById('reference').setAttribute('transform',document.getElementById('pet').getAttribute('transform'));subject.opts.renderScale=3;render({facing:${facing}})`);
   const baseline=await capture();
   await evaluate("document.getElementById('pet').setAttribute('visibility','hidden');document.getElementById('reference').setAttribute('visibility','visible')");
   const reference=await capture();
   const diff=await evaluate(`diff(${JSON.stringify(baseline)},${JSON.stringify(reference)},${facing})`);
   expect(diff.all).toBeLessThan(4);expect(diff.face).toBeLessThan(6);
   await evaluate("document.getElementById('pet').setAttribute('visibility','visible');document.getElementById('reference').setAttribute('visibility','hidden')");
   const states=await evaluate(`(()=>{subject.opts.renderScale=1;const result=[];for(const face of [...subject.kit.KIT_EXPRESSIONS,'pitiful','dragged','dizzy','sleep']){render({face,facing:${facing},mode:face==='dragged'?'drag':'idle',t:.3});const root=document.querySelector('[data-figure]');const m=root.querySelector('[data-mouth-layer]').getCTM();result.push({face,eye:root.dataset.eye,finite:[m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite)})}return result})()`);
   expect(states.every(s=>s.finite)).toBe(true);expect(states.find(s=>s.face==='dragged').eye).toBe('squeezed');
   const sleeve=await evaluate(`(async()=>{
     const {frameGeometry}=await import('/xiaoxiaoqing/geometry.js');
     const {poseOf}=await import('/xiaoxiaoqing/figure.js');
     const model=subject.opts.model,part=model.parts.rightArm,result=[];
     for(const raw of [{mode:'drag',face:'dragged',t:.1},{mode:'drag',face:'dragged',t:.4},{mode:'idle',gesture:{kind:'wave',k:.5},t:0}]){
       subject.opts.renderScale=3;render(raw);
       const geometry=frameGeometry(model,poseOf(raw));
       const sample=[260,800],p=geometry.point('rightArm',[part.box[0]+(sample[0]-part.source[0])*part.box[2]/part.source[2],part.box[1]+(sample[1]-part.source[1])*part.box[3]/part.source[3]]);
       const c=document.createElement('canvas');c.width=1095;c.height=990;const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('[data-figure] canvas'),0,0);
       const rgba=Array.from(ctx.getImageData(Math.round((p[0]+55)*3),Math.round((p[1]+40)*3),1,1).data);result.push(rgba);
     }
     return result;
   })()`);
   expect(sleeve.every(c=>c[3]>240&&c[0]>170&&c[1]>160&&c[2]>160)).toBe(true);
   const nearJoint=await evaluate(`(async()=>{
     const {frameGeometry,masterPoint}=await import('/xiaoxiaoqing/geometry.js');const {poseOf}=await import('/xiaoxiaoqing/figure.js');
     const result=[],model=subject.opts.model;
     for(const t of [0,.15,.35,.6]){
       const raw={mode:'drag',face:'dragged',t};subject.opts.renderScale=3;render(raw);const frame=frameGeometry(model,poseOf(raw));
       const c=document.createElement('canvas');c.width=1095;c.height=990;const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('[data-figure] canvas'),0,0);
       for(const source of [[555,625],[550,650],[520,710],[482,790],[451,865]]){const p=frame.point('leftArm',masterPoint(model,source));result.push(ctx.getImageData(Math.round((p[0]+55)*3),Math.round((p[1]+40)*3),1,1).data[3])}
     }
     return result;
   })()`);
   expect(nearJoint.every(a=>a>240)).toBe(true);
   await evaluate(`subject.opts.renderScale=3;render({facing:${facing}})`);const restored=await capture();
   const restoredDiff=await evaluate(`diff(${JSON.stringify(baseline)},${JSON.stringify(restored)},${facing})`);expect(restoredDiff.all).toBeLessThan(.05);console.info('master comparison',JSON.stringify({facing,reference:diff,restored:restoredDiff}));
  }
  const anklePixels=await evaluate(`(async()=>{
   const {frameGeometry}=await import('/xiaoxiaoqing/geometry.js'),{poseOf}=await import('/xiaoxiaoqing/figure.js');const result=[],model=subject.opts.model;
   for(const mode of ['idle','walk','run'])for(const t of [0,.157,.314,.471]){
    const raw={mode,t};subject.opts.renderScale=3;render(raw);const frame=frameGeometry(model,poseOf(raw));
    const c=document.createElement('canvas');c.width=1095;c.height=990;const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('[data-figure] canvas'),0,0);
    for(const id of ['leftLeg','rightLeg']){const p=frame.point(id,model.parts[id].ankle);for(const offset of [-3,-1,1,3])result.push(ctx.getImageData(Math.round((p[0]+55)*3),Math.round((p[1]+offset+40)*3),1,1).data[3])}
   }
   return result;
  })()`);
  expect(anklePixels.every(a=>a>240)).toBe(true);
  for(const facing of [1,-1]){
   await evaluate(`document.getElementById('pet').setAttribute('transform','${facing<0?'translate(256 0) scale(-1 1)':''}');subject.figure.setScheme('default-sunhat');subject.opts.renderScale=3;render({facing:${facing}})`);
   const fullHat=await capture();
   await evaluate("document.querySelector('[data-part=hatBack]').setAttribute('opacity','0')");const noRear=await capture();
   await evaluate(`subject.figure.setScheme('default-none');render({facing:${facing}})`);const noHat=await capture();
   const samples=await evaluate(`(async()=>{
    const images=await Promise.all([${JSON.stringify(fullHat)},${JSON.stringify(noRear)},${JSON.stringify(noHat)}].map(src=>new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=bad;im.src='data:image/png;base64,'+src})));
    const cv=document.createElement('canvas');cv.width=768;cv.height=825;const ctx=cv.getContext('2d');
    return [[141,54],[195,55],[66,58]].map(([x,y])=>images.map(im=>{ctx.clearRect(0,0,768,825);ctx.drawImage(im,0,0);return Array.from(ctx.getImageData(Math.round((${facing}<0?256-x:x)*3),Math.round((y+15)*3),1,1).data).slice(0,3)}));
   })()`);
   const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
   // Source hair has 253/255 alpha; a rear layer may contribute at most a few channel levels.
   expect(delta(samples[0][0],samples[0][1])).toBeLessThanOrEqual(4);expect(delta(samples[0][0],samples[0][2])).toBeLessThanOrEqual(4);
   expect(samples[1][0]).not.toEqual(samples[1][1]);expect(samples[1][1]).toEqual(samples[1][2]);
   expect(delta(samples[2][0],samples[2][1])).toBeLessThanOrEqual(4);expect(delta(samples[2][0],samples[2][2])).toBeGreaterThan(20);
  }
  for(const facing of [1,-1]){
   await evaluate(`document.getElementById('pet').setAttribute('transform','${facing<0?'translate(256 0) scale(-1 1)':''}');subject.figure.setScheme('default-none');subject.opts.renderScale=3;render({facing:${facing}})`);
   const standing=await capture();
   const seatedPixels=await evaluate(`(()=>{
    const result=[],model=subject.opts.model,part=model.parts.seatedLower,[sx,sy,sw,sh]=part.source,[x,y,w,h]=part.box;
    for(const mode of ['sit','sleep']){
     render({facing:${facing},mode,sit:1,face:mode==='sleep'?'sleep':'neutral'});
     const c=document.createElement('canvas');c.width=1095;c.height=990;const ctx=c.getContext('2d');ctx.drawImage(document.querySelector('[data-figure] canvas'),0,0);
     const pixels=Object.fromEntries(Object.entries(model.seated.landmarks).map(([id,[u,v]])=>[id,Array.from(ctx.getImageData(Math.round((x+(u-sx)*w/sw+55)*3),Math.round((y+(v-sy)*h/sh+40)*3),1,1).data)]));
     const [stoolX,stoolY]=model.seated.stoolSample;pixels.stool=Array.from(ctx.getImageData(Math.round((stoolX+55)*3),Math.round((stoolY+40)*3),1,1).data);result.push(pixels);
    }
    for(const sit of [.75,.5,.25,0])render({facing:${facing},mode:'idle',sit});
    return result;
   })()`);
   for(const pixels of seatedPixels){
    expect(pixels.stool[3]).toBeGreaterThan(240);expect(pixels.stool[1]-pixels.stool[0]).toBeGreaterThan(25);
    for(const id of ['nearLeg','farLeg']){expect(pixels[id][3]).toBeGreaterThan(240);expect(Math.max(...pixels[id].slice(0,3))).toBeLessThan(145)}
    for(const id of ['nearBoot','farBoot']){expect(pixels[id][3]).toBeGreaterThan(240);expect(Math.min(...pixels[id].slice(0,3))).toBeGreaterThan(165)}
   }
   const restored=await capture();expect((await evaluate(`diff(${JSON.stringify(standing)},${JSON.stringify(restored)},${facing})`)).all).toBeLessThan(.05);
  }
  await evaluate('subject.figure.dispose()');expect(await evaluate("document.querySelector('[data-figure]')===null")).toBe(true);
  const body=await evaluate(`(async()=>{const root=document.createElement('div');document.body.appendChild(root);const events=[];const body=await subject.createBody(subject.base,{...subject.opts,renderScale:.5,host:{root,bounds:()=>({W:700,H:600,floorY:570,S:1}),emit:(kind,detail)=>events.push({kind,detail}),sound:()=>{},start:{x:350,facing:1}}});body.set({hold:3600});for(let i=0;i<3;i++)body.step(1/60);let p=body.layout().hit[0];body.pointer('down',{...p,t:100});body.pointer('up',{...p,t:150});body.pointer('down',{...p,t:300});body.pointer('move',{x:p.x+25,y:p.y-40,t:350});for(let i=0;i<12;i++)body.step(1/60);const held={mode:body.layout().mode,eye:root.querySelector('[data-figure]').dataset.eye};body.pointer('up',{x:p.x+25,y:p.y-40,t:700});for(let i=0;i<120;i++)body.step(1/60);const finite=[];for(const word of ['sit','stand','wave','jump','dance','walk','run']){body.do(word);for(let i=0;i<6;i++)body.step(1/60);const l=body.layout();finite.push(Number.isFinite(l.box.w)&&Number.isFinite(l.box.h))}body.dispose();return{events,held,finite,disposed:root.querySelector('svg')===null}})()`);
  expect(body.events.some(e=>e.kind==='touch')).toBe(true);expect(body.held).toEqual({mode:'drag',eye:'squeezed'});expect(body.finite.every(Boolean)).toBe(true);expect(body.disposed).toBe(true);
 }finally{
  ws?.close();child.kill();await new Promise(r=>child.exitCode!==null?r():child.once('exit',r));await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});
 }
},90000);
