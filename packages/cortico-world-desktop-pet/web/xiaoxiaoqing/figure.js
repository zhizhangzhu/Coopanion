/** Layered Xiaoxiaoqing figure, using the shared body's input, motion and event lifecycle. */
import { masterPoint, frameGeometry } from './geometry.js';
const SVG = 'http://www.w3.org/2000/svg';
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export const OUTFITS = ['sunflowers', 'sunhat', 'none'];

export function appearanceOf(id) {
  const value = String(id ?? '').replace(/^default-/, '');
  const headwear = OUTFITS.find(v => value === v || value.startsWith(v + '-')) || OUTFITS[0];
  return { headwear, stars: value.endsWith('-stars') || value === 'sunhat' };
}

export function schemeOf({ headwear, stars }) {
  return `default-${headwear}${headwear === 'sunhat' ? stars ? '' : '-plain' : stars ? '-stars' : ''}`;
}

export function outfitOf(id) {
  return appearanceOf(id).headwear;
}

const HEAD_TILT = { shy: 7, thinking: -8, smug: -6, pout: -4, confused: -7, worried: 3, cry: 4 };
const GROUP = { air: [1, 1], drag: [1, 1], crouch: [1, 1], land: [1, 1], walk: [1, .5], run: [1, .5], dance: [.6, 0] };
const EYE = { happy: 'closed', wink: 'closed', love: 'heart', flustered: 'squeezed', dragged: 'squeezed', squeeze: 'squeezed', dizzy: 'spiral', sleep: 'sleep', cry: 'sleep', bowing: 'sleep', sleepy: 'half', waking: 'half', content: 'half', smug: 'half', angry: 'half', determined: 'half', surprised: 'wide', scared: 'wide' };

/** Same semantic faces as the shared body and whale; painted for the single visible eye. */
export function faceOf(frame, fc = {}) {
  const face = frame.face || 'neutral', t = Number(frame.t) || 0;
  const eyeDef = fc.eyes?.[0];
  const shape = eyeDef?.shape;
  let eye = EYE[face] || 'open';
  if (shape === 'gt' || shape === 'lt') eye = 'squeezed';
  else if (shape === 'heart') eye = 'heart';
  else if (shape === 'spiral') eye = 'spiral';
  else if (shape === 'up') eye = 'closed';
  else if (shape === 'down' || (shape === 'lid' && eyeDef.ry === 0)) eye = 'sleep';
  else if (shape === 'lid') eye = 'half';
  if (fc.wide) eye = 'wide';
  if (face === 'pitiful') eye = 'half';
  const blink = clamp(Math.max(Number(frame.blink) || 0, Number(frame.eyeClose) || 0), 0, 1);
  const talking = Number(frame.talk) > .12;
  let mouth = ['happy', 'love', 'excited', 'content'].includes(face) ? 'happy'
    : ['sad', 'angry', 'worried', 'scared', 'cry', 'squeeze', 'pitiful'].includes(face) ? 'worried'
      : ['dragged', 'surprised', 'run', 'flustered', 'dizzy'].includes(face) ? 'talk'
        : face === 'pout' ? 'pout' : 'neutral';
  if (['sleepy', 'waking'].includes(face) && Math.max(...(fc.gap || [50])) > 55) mouth = 'talk';
  if (talking) mouth = Math.sin(t * 19) > .1 ? 'talk' : 'happy';
  const look = frame.look || [0, 0];
  return {
    face, eye: blink > .55 ? 'closed' : eye, blink, mouth,
    eyeX: clamp((look[0] + (eyeDef?.dx || 0)) * .24, -2, 2),
    eyeY: clamp((look[1] + (eyeDef?.dy || 0)) * .18, -1.5, 1.5),
    brow: face === 'pitiful' ? 'sad' : fc.brows || (['sad', 'worried', 'scared', 'cry', 'dragged', 'flustered'].includes(face) ? 'sad' : ['angry', 'determined', 'pout'].includes(face) ? 'angry' : ['thinking', 'confused', 'smug'].includes(face) ? 'raised' : 'none'),
    blush: face === 'pitiful' ? .35 : Number(fc.blush) || 0,
    teary: face === 'pitiful',
    sweat: !!fc.sweat, anger: !!fc.anger, bang: !!fc.bang, question: !!fc.question,
    think: !!fc.think, listen: !!fc.listen, orbit: !!fc.orbit, sparkle: !!fc.sparkle, streams: !!fc.streams,
  };
}

/** Motion targets use the shared body's gait, phase and interaction state. */
export function poseOf(frame, outfit = 'sunflowers', fc = {}) {
  const t = Number(frame.t) || 0, mode = frame.mode || 'idle';
  const face = faceOf(frame, fc), gesture = frame.gesture, k = gesture?.k || 0;
  const envelope = (a, b) => clamp(k / a, 0, 1) * clamp((1 - k) / (1 - b), 0, 1);
  const moving = ['walk', 'run'].includes(mode), running = mode === 'run';
  const stepping = moving || mode === 'dance';
  const held = mode === 'drag', airborne = mode === 'air';
  const stride = stepping ? Math.sin(t * (running ? 16 : 10)) : 0;
  const sitting = clamp(Number(frame.sit) || 0, 0, 1);
  const seated = sitting * sitting * (3 - 2 * sitting);
  const gait = frame.legs?.map(l => clamp(-Math.atan2(l[2] - l[0], Math.max(4, l[3] - l[1])) * 180 / Math.PI * .6, -18, 18)) || [stride * 13, -stride * 13];
  const lift = frame.legs?.map(l => clamp(29 - Math.hypot(l[2] - l[0], l[3] - l[1]), 0, 18) * .45 + Math.max(0, l[0] - l[2]) * .12) || [Math.max(0, stride) * 3, Math.max(0, -stride) * 3];
  const swing = clamp(Number(frame.swing) || 0, -40, 40);
  const nod = gesture?.kind === 'nod' ? Math.sin(k * Math.PI * 2) ** 2 * (1 - .3 * k) : 0;
  const shake = gesture?.kind === 'shake' ? Math.sin(k * Math.PI * 6) * envelope(.12, .8) : 0;
  const wave = gesture?.kind === 'wave' ? envelope(.15, .8) : 0;
  const bow = gesture?.kind === 'bow' ? envelope(.25, .7) : 0;
  const shiver = gesture?.kind === 'shiver' ? envelope(.08, .85) : 0;
  const flap = gesture?.kind === 'flap' ? envelope(.05, .75) : 0;
  let headAngle = clamp((Number(frame.lean) || 0) * .12, -5, 5) + (HEAD_TILT[face.face] || 0);
  headAngle += (frame.look?.[0] || 0) * .7 + (frame.look?.[1] || 0) * .4;
  if (mode === 'sleep') headAngle += 6;
  if (face.face === 'dizzy') headAngle += 3 * Math.sin(t * 4.5);
  if (held) headAngle += swing * .25;
  headAngle += nod * 3 + shake * 2.5;
  headAngle += bow * 10 + wave * 4;
  let leftArm = moving ? -gait[0] * 1.5 : 0, rightArm = moving ? -gait[1] * 1.5 : 0;
  if (airborne) { leftArm = 35; rightArm = -28; }
  if (held) { leftArm = 62 + 14 * Math.sin(t * 13); rightArm = -45 - 12 * Math.sin(t * 13 + 1.3); }
  if (['happy', 'love'].includes(face.face)) { leftArm += 12 + 5 * Math.sin(t * 8); rightArm -= 8 + 4 * Math.sin(t * 8); }
  if (face.face === 'angry') { leftArm = 20 + 3 * Math.sin(t * 30); rightArm = -18 - 3 * Math.sin(t * 30); }
  if (!held && !airborne && !moving && ['sad', 'cry', 'scared', 'shy'].includes(face.face)) { leftArm = -8; rightArm = 8; }
  if (face.face === 'determined') { leftArm = 14; rightArm = -10; }
  if (face.face === 'excited') { leftArm += 18; rightArm -= 12; }
  if (mode === 'dance') { const b = Math.sin((frame.modeT || 0) * Math.PI * 2 * 1.1); leftArm = 16 + 24 * Math.max(0, b); rightArm = -8 - 22 * Math.max(0, -b); }
  if (running) { leftArm = 38; rightArm = 32; }
  if (!held && !airborne && !moving) {
    leftArm += (13 - leftArm) * seated;
    rightArm += (-8 - rightArm) * seated;
  }
  rightArm += (-100 - 13 * Math.sin(t * 15) - rightArm) * wave;
  leftArm += (-10 - leftArm) * shiver + shiver * 1.4 * Math.sin(t * 47) + flap * 9 * Math.sin(t * 24);
  rightArm += (8 - rightArm) * shiver - shiver * 1.2 * Math.sin(t * 43 + 1) - flap * 9 * Math.sin(t * 21);
  const bodyY = seated * 50 + clamp((frame.low || 0) - sitting * 29, 0, 4);
  return {
    ...face, outfit: outfitOf(outfit), mode, seated,
    headAngle, headX: clamp(Number(frame.look?.[0]) || 0, -8, 8) * .17 + shake * 4,
    headY: bodyY + Math.sin(t * 1.8) * .3 + nod * 4,
    leftArm, rightArm, leftLeg: stepping ? gait[0] : held ? 10 * Math.sin(t * 11) : airborne ? -4 : 0,
    rightLeg: stepping ? gait[1] : held ? 10 * Math.sin(t * 11 + 2.2) : airborne ? 4 : 0,
    leftFootY: stepping ? -lift[0] : 0,
    rightFootY: stepping ? -lift[1] : 0,
    bodyY, upperAngle: bow * 18 - seated * 5 + (held ? swing * .07 : 0),
    hair: clamp(swing * .35 + (Number(frame.tilt) || 0) * -.18 + stride * 2 + flap * 4 * Math.sin(t * 19) + (['happy', 'love', 'excited'].includes(face.face) ? 1.5 * Math.sin(t * 8) : 0), -12, 12),
    ornament: Math.sin(t * 2.2) * .65 + swing * .25 + stride * 2 + flap * 7 * Math.sin(t * 17) + (held ? Math.sin(t * 13) * 4 : 0),
    sparkleAlpha: .78 + .22 * Math.sin(t * 2.4),
  };
}

/** Preserve a humanoid silhouette while the shared body applies its elastic landing spring.
 * The shared body documents this group transform and exposes the interpolated facing in frame.
 * Keep its mirror/turn, translation and rotation; cancel only unequal X/Y stretch.
 */
export function shapeCompensation(transform, facing = 1) {
  const scale = /scale\(([-\d.e]+)[ ,]+([-\d.e]+)\)/i.exec(transform || '');
  if (!scale || Math.abs(facing) < .02) return [1, 1];
  const x = Math.abs(Number(scale[1]) / facing), y = Math.abs(Number(scale[2]));
  if (!(x > 0 && y > 0)) return [1, 1];
  const uniform = Math.sqrt(x * y);
  return [uniform / x, uniform / y];
}

let serial = 0;

export async function createXiaoxiaoqingFigure(base, opts) {
  const {model,loadImage,asset}=opts;
  const createRig=opts.kit?.createRig ?? (await import('../kit/rig.js')).createRig;
  const sheets=await Promise.all(model.atlases.map(async a=>{const url=asset(a.file),image=await loadImage(url);return{url:String(url),image,width:image.naturalWidth||image.width,height:image.naturalHeight||image.height}}));
  const uid=`xiaoxiaoqing-${++serial}`, view=[-55,-40,310,290];
  let appearance=appearanceOf(opts.scheme),parent=null,nodes={},rig=null,canvas=null,lastT=null,headAngle=0,groupTilt=0,groupLean=0,runShare=0,facing=1;
  let extent=model.bounds,anchors=null,frame=null,hits=[[128,60,64],[128,164,38],[130,228,25]];
  const world=p=>masterPoint(model,p), neck=world(model.neck),waist=world(model.waist);
  function mount(g) {
    const doc=g.ownerDocument;
    const el=(tag,attrs={},p=g)=>{const n=doc.createElementNS(SVG,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));p.appendChild(n);return n};
    const root=el('g',{'data-figure':'xiaoxiaoqing','data-renderer':'registered-master-rig'}),defs=el('defs',{},root);
    const backUpper=el('g',{'data-group':'rear-upper'},root),backHead=el('g',{'data-group':'rear-head'},backUpper);
    const fo=el('foreignObject',{x:view[0],y:view[1],width:view[2]-view[0],height:view[3]-view[1]},root);
    canvas=doc.createElementNS('http://www.w3.org/1999/xhtml','canvas');canvas.width=360;canvas.height=330;canvas.style.cssText='width:100%;height:100%;display:block';fo.appendChild(canvas);
    const deformers={upper:{kind:'rot',pivot:waist},head:{kind:'rot',pivot:neck,parent:'upper'},main:{kind:'warp',rect:view,parent:'upper'}};
    for(const [id,part]of Object.entries(model.parts))if(id!=='main')deformers[id]={kind:'warp',rect:[part.box[0],part.box[1],part.box[0]+part.box[2],part.box[1]+part.box[3]],...(id.endsWith('Arm')?{parent:'upper'}:{})};
    const parts=Object.entries(model.parts).map(([id,p])=>({id,tex:id,box:p.box,grid:p.grid,parent:p.parent,z:p.z}));
    rig=createRig(canvas,{view,deformers,parts});
    for(const [id,part]of Object.entries(model.parts)) {
      const [x,y,w,h]=part.source,cv=doc.createElement('canvas');cv.width=w;cv.height=h;
      const c=cv.getContext('2d');c.translate(-x,-y);
      if(id!=='main'){
        if(part.connector){
          const {gradient:[a,b],colors,path}=part.connector,shade=c.createLinearGradient(a,0,b,0);
          shade.addColorStop(0,colors[0]);shade.addColorStop(1,colors[1]);c.fillStyle=shade;c.fill(new Path2D(path));
        }
        c.save();
        if(part.path)c.clip(new Path2D(part.path));
        if(part.clipTop!==undefined){c.beginPath();c.rect(x,part.clipTop,w,y+h-part.clipTop);c.clip()}
        if(part.clipBottom!==undefined&&part.clipBottom!==null){c.beginPath();c.rect(x,y,w,part.clipBottom-y);c.clip()}
        c.drawImage(sheets[part.atlas??0].image,0,0);
        c.restore();
      }
      else {
        c.drawImage(sheets[part.atlas].image,0,0);c.globalCompositeOperation='destination-out';
        for(const path of model.standingLegCutouts)c.fill(new Path2D(path));
        c.fillRect(0,model.standingLegClearY,sheets[part.atlas].width,sheets[part.atlas].height-model.standingLegClearY);
      }
      rig.upload(id,cv);
      if(id==='main'||id==='bodyCover'){
        const seated=doc.createElement('canvas');seated.width=w;seated.height=h;
        const sc=seated.getContext('2d');sc.drawImage(cv,0,0);sc.translate(-x,-y);
        sc.clip(new Path2D(model.seated.removeStandingSkirt));sc.globalCompositeOperation='destination-out';
        const fade=sc.createLinearGradient(0,model.seated.fadeBand[0],0,model.seated.fadeBand[1]);
        fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)');
        sc.fillStyle=fade;sc.fillRect(x,y,w,h);rig.upload(id+'@mix',seated);
      }
    }
    const upper=el('g',{'data-group':'upper-features'},root),head=el('g',{'data-group':'head-features'},upper);
    const native=el('g',{transform:`translate(${model.origin.join(' ')}) scale(${model.scale})`},head);
    const clip=el('clipPath',{id:`${uid}-eye`,clipPathUnits:'userSpaceOnUse'},defs);el('path',{d:model.face.eye},clip);
    const eye=el('image',{href:sheets[1].url,width:sheets[1].width,height:sheets[1].height,'clip-path':`url(#${uid}-eye)`,'data-feature':'original-eye'},native);
    const half=el('clipPath',{id:`${uid}-half`,clipPathUnits:'userSpaceOnUse'},defs);el('path',{d:'M700 380Q758 370 830 386V442H700Z'},half);
    const eyeHalf=el('g',{'clip-path':`url(#${uid}-half)`},native);el('image',{href:sheets[1].url,width:sheets[1].width,height:sheets[1].height,'clip-path':`url(#${uid}-eye)`},eyeHalf);
    const browClip=el('clipPath',{id:`${uid}-brow`,clipPathUnits:'userSpaceOnUse'},defs);el('path',{d:model.face.brow},browClip);
    const brow=el('image',{href:sheets[1].url,width:sheets[1].width,height:sheets[1].height,'clip-path':`url(#${uid}-brow)`,'data-feature':'original-brow'},native);
    const lids={};
    const make=(id,d,attrs={})=>lids[id]=el('path',{'data-eye-shape':id,d,fill:'none',stroke:'#775860','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round',...attrs},native);
    make('closed','M718 389Q755 409 797 384M790 388L802 384');
    make('sleep','M718 390Q755 410 796 389');
    make('squeezed','M780 367L742 389L780 410');
    make('half','M716 381Q756 374 800 386');
    make('heart','M757 376C735 351 708 382 757 420C806 382 779 351 757 376Z',{fill:'#d792a7',stroke:'#ac6f84','stroke-width':2});
    make('spiral','M756 387c-6-10-18 1-9 10s30-3 20-19-43-13-43 7 42 38 57 11',{'stroke-width':4});
    const mouths={},mouth=el('g',{'data-mouth-layer':'registered',transform:`translate(${world(model.face.mouth).join(' ')})`},head);
    const mk=(id,tag,attrs)=>mouths[id]=el(tag,{'data-mouth':id,'stroke-linecap':'round','stroke-linejoin':'round',stroke:'#805e67','stroke-width':.45,...attrs},mouth);
    mk('neutral','path',{d:'M-3.9 0Q-2 .9 0 0Q2 .9 3.9 0',fill:'none'});
    mk('happy','path',{d:'M-3.7-.2Q0 1 3.7-.2Q2.7 3.8 0 3.6Q-2.7 3.8-3.7-.2Z',fill:'#efb5b2'});
    mk('talk','ellipse',{cx:0,cy:1.1,rx:1.65,ry:2.3,fill:'#e9aaa9'});
    mk('worried','path',{d:'M-3 .8Q0-1.2 3 .8',fill:'none'});
    mk('pout','path',{d:'M-2 0q5-2 4 .8q-1 .8-3 .8q4-.3 3 1.6q-1 1-4 0',fill:'none'});
    const props={};
    for(const[id,part]of Object.entries(model.accessories)) {
      const sheet=sheets[part.atlas],[x,y,w,h]=part.box,[sx,sy,sw,sh]=part.source;
      const clip=el('clipPath',{id:`${uid}-${id}`,clipPathUnits:'userSpaceOnUse'},defs);
      el(part.path?'path':'rect',part.path?{d:part.path,'clip-rule':part.fillRule||'nonzero','fill-rule':part.fillRule||'nonzero'}:{x:sx,y:sy,width:sw,height:sh},clip);
      const group=el('g',{'data-part':id},part.layer==='behind-head'?backHead:head);const vp=el('svg',{x,y,width:w,height:h,viewBox:part.source.join(' '),preserveAspectRatio:'xMidYMid meet',overflow:'hidden'},group);
      el('image',{href:sheet.url,width:sheet.width,height:sheet.height,'clip-path':`url(#${uid}-${id})`},vp);props[id]=group;
      if(part.details?.length){
        const detailClip=el('clipPath',{id:`${uid}-${id}-details`,clipPathUnits:'userSpaceOnUse'},defs);
        for(const d of part.details)el('path',{d},detailClip);
        el('image',{href:sheet.url,width:sheet.width,height:sheet.height,'clip-path':`url(#${uid}-${id}-details)`},vp);
      }
    }
    const fx={},eg=el('g',{'data-group':'eye-effects',transform:`translate(${world(model.face.gaze).join(' ')}) scale(.65) translate(-163 -90)`},head);
    const effect=(id,tag,attrs,container=head)=>fx[id]=el(tag,{'data-fx':id,opacity:0,...attrs},container);
    effect('teary','path',{d:'M148 97Q163 106 177 97Q168 113 148 97Z',fill:'#c3dced'},eg);
    effect('streams','path',{d:'M150 97q4 12 0 21M175 97q-4 12 0 21',fill:'none',stroke:'#9bcbd8','stroke-width':3},eg);
    effect('sparkle','path',{d:'M163 80l2 7l7 3l-7 2l-2 7l-2-7l-7-2l7-3Z',fill:'#ffe6a3'},eg);
    effect('blush','path',{d:'M144 88h7M174 88h7',fill:'none',stroke:'#e3a4ac','stroke-width':3},eg);
    effect('sweat','path',{d:'M193 74q-6 9-3 12q4 4 7-1q1-3-4-11Z',fill:'#9ccddb'});
    effect('anger','path',{d:'M190 40q7 0 7-7M202 33q0 7 7 7M209 45q-7 0-7 7M197 52q0-7-7-7',fill:'none',stroke:'#c67278','stroke-width':1.5});
    effect('bang','path',{d:'M206 28v13M206 46v1',fill:'none',stroke:'#d6b55f','stroke-width':2.5});
    effect('question','path',{d:'M197 31q0-10 8-8q8 3 0 10v4M205 42v1',fill:'none',stroke:'#d6b55f','stroke-width':2.2});
    const think=effect('think','g',{});for(let i=0;i<3;i++)el('circle',{cx:188+i*7,cy:34-i*7,r:1.7+i,fill:'#ded5e5'},think);
    effect('listen','path',{d:'M191 61q7 8 0 15M197 58q11 11 0 22',fill:'none',stroke:'#d6b55f','stroke-width':1.6});
    const orbit=effect('orbit','g',{});for(let i=0;i<3;i++)el('path',{d:'M0-3l1 2l2 1l-2 1l-1 2l-1-2l-2-1l2-1Z',fill:'#e8ca7e','data-orbit':i},orbit);
    nodes={root,upper,head,backUpper,backHead,native,eye,eyeHalf,brow,lids,mouth,mouths,props,fx};parent=g;
  }
  function draw(g,fc,raw) {
    if(parent!==g)mount(g);
    const p=poseOf(raw,appearance.headwear,fc),dt=lastT===null?1/60:clamp((Number(raw.t)||0)-lastT,0,.05);lastT=Number(raw.t)||0;
    const k=1-Math.exp(-dt*10),shares=GROUP[p.mode]||[0,0];groupTilt+=(shares[0]-groupTilt)*k;groupLean+=(shares[1]-groupLean)*k;runShare+=((p.mode==='run'?1:0)-runShare)*k;facing=Math.sign(raw.facing||1);
    p.headAngle+=(Number(raw.tilt)||0)*(1-groupTilt)+(Number(raw.lean)||0)*facing*(1-groupLean);headAngle+=(p.headAngle-headAngle)*k;p.headAngle=headAngle;
    frame=frameGeometry(model,p);
    const ctm=g.getScreenCTM?.(), scale=opts.renderScale??Math.max(.75,Math.min(3,(ctm?Math.hypot(ctm.c,ctm.d):1)*(g.ownerDocument.defaultView?.devicePixelRatio||1)));
    const width=Math.round((view[2]-view[0])*scale),height=Math.round((view[3]-view[1])*scale);
    if(Math.abs(canvas.width-width)>canvas.width*.08){canvas.width=width;canvas.height=height}
    rig.render(frame.states);
    const [cx,cy]=shapeCompensation(g.getAttribute('transform'),raw.facing??1),py=p.mode==='drag'?36:256;
    nodes.root.setAttribute('transform',`translate(128 ${py}) scale(${cx} ${cy}) translate(-128 ${-py})`);
    Object.entries({outfit:appearance.headwear,stars:String(appearance.stars),mode:p.mode,expression:p.face,eye:p.eye,mouth:p.mouth,facing}).forEach(([key,value])=>nodes.root.setAttribute('data-'+key,value));
    nodes.upper.setAttribute('transform',`translate(0 ${p.bodyY}) rotate(${p.upperAngle} ${waist.join(' ')})`);
    nodes.head.setAttribute('transform',`translate(${p.headX} ${p.headY-p.bodyY}) rotate(${p.headAngle} ${neck.join(' ')})`);
    nodes.backUpper.setAttribute('transform',nodes.upper.getAttribute('transform'));
    nodes.backHead.setAttribute('transform',nodes.head.getAttribute('transform'));
    nodes.eye.setAttribute('opacity',['open','wide'].includes(p.eye)?'1':'0');nodes.eyeHalf.setAttribute('opacity',p.eye==='half'?'1':'0');
    for(const[id,n]of Object.entries(nodes.lids))n.setAttribute('opacity',p.eye===id?'1':'0');
    nodes.brow.setAttribute('transform',p.brow==='sad'?'rotate(9 748 285)':p.brow==='angry'?'rotate(-13 748 285)':p.brow==='raised'?'translate(0 -9)':'translate(0 0)');
    for(const[id,n]of Object.entries(nodes.mouths))n.setAttribute('opacity',p.mouth===id?'1':'0');
    for(const[id,n]of Object.entries(nodes.fx))n.setAttribute('opacity',String(p[id]===true?1:p[id]||0));
    for(const star of nodes.fx.orbit.children){const a=(raw.t||0)*3.2+Number(star.getAttribute('data-orbit'))*Math.PI*2/3;star.setAttribute('transform',`translate(${128+35*Math.cos(a)} ${8+5*Math.sin(a)})`)}
    for(const[id,n]of Object.entries(nodes.props)){const show=['hat','hatBack'].includes(id)?appearance.headwear==='sunhat':id==='stars'?appearance.stars:appearance.headwear==='sunflowers';n.setAttribute('opacity',show?(id==='stars'?String(p.sparkleAlpha):'1'):'0')}
    const points=[];
    for(const[id,part]of Object.entries(model.parts)){
      if((frame.states.alpha?.[id]??1)<.001)continue;
      const[x,y,w,height]=part.box,h=p.seated>.999&&part.parent==='main'?Math.min(height,model.seated.upperVisibleY-y):height;
      for(let j=0;j<=part.grid[1];j++)for(let i=0;i<=part.grid[0];i++)points.push(frame.point(id,[x+w*i/part.grid[0],y+h*j/part.grid[1]]));
    }
    for(const[id,part]of Object.entries(model.accessories)){if(nodes.props[id].getAttribute('opacity')==='0')continue;const[x,y,w,h]=part.box;for(const pt of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]])points.push(frame.point('head',pt))}
    if(p.sweat||p.anger||p.bang||p.question||p.think||p.listen||p.orbit)for(const pt of [[80,-5],[220,-5],[80,115],[220,115]])points.push(frame.point('head',pt));
    const project=([x,y])=>[128+(x-128)*cx,py+(y-py)*cy];const projected=points.map(project),xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]);extent=[Math.min(...xs)-3,Math.min(...ys)-3,Math.max(...xs)+3,Math.max(...ys)+3];
    hits=[[...project(frame.point('head',world([590,300]))),64*Math.max(cx,cy)],[...project(frame.point('main',[128,164])),38*Math.max(cx,cy)],[...project([130+p.seated*30,228+p.seated*15]),25*Math.max(cx,cy)]];
    const at=point=>project(frame.point('head',world(point))),eye=at(model.face.gaze);anchors={gaze:eye,tear:at([726,440]),tears:[at([726,440]),at([792,440])],z:at([850,95]),hearts:[extent[0]+20,extent[2]-20,extent[1]+20],bubble:[(extent[0]+extent[2])/2,extent[1]-8]};
  }
  return {draw,setScheme(id){appearance=appearanceOf(id)},get scheme(){return schemeOf(appearance)},colors:{z:'#bda768'},gestures:['nod','shake','wave','bow'],groupTilt(_m,t,l){return t*groupTilt+l*groupLean+runShare*14*facing},get extent(){return extent},get anchors(){return anchors||{gaze:world(model.face.gaze),tear:[153,92],tears:[[145,103],[163,103]],z:[190,12],hearts:[80,184,26],bubble:[128,-7]}},get hits(){return hits},reset(){lastT=null;headAngle=groupTilt=groupLean=runShare=0;anchors=null},dispose(){rig?.dispose();nodes.root?.remove();parent=null;rig=null;nodes={}}};
}
export async function createXiaoxiaoqingBody(base,opts){return opts.kit.createBody(opts.host,{figure:await createXiaoxiaoqingFigure(base,opts),words:{pitiful:{expression:{like:'neutral',seconds:2.4}}}})}
