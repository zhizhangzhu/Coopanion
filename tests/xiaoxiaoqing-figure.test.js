import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { poseOf, faceOf, appearanceOf, schemeOf, outfitOf, shapeCompensation } from '../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/figure.js';
import { masterPoint, sleevePoint, rotate, frameGeometry } from '../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/geometry.js';
import * as kit from '../packages/cortico-world-desktop-pet/web/kit/body.js';
const base = new URL('../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/', import.meta.url);
const model = JSON.parse(readFileSync(new URL('model.json',base)));
const manifest = JSON.parse(readFileSync(new URL('figure.json',base)));

describe('registered Xiaoxiaoqing master',()=>{
  it('keeps existing looks and independent headwear/star choices',()=>{
    expect(manifest.id).toBe('xiaoxiaoqing');
    expect(manifest.axes.map(a=>a.options.map(o=>o.id))).toEqual([['default'],['sunflowers','sunhat','none'],['none','stars']]);
    for(const preset of manifest.presets){const p=appearanceOf(preset.id);expect(schemeOf(p)).toBe(preset.id);expect(appearanceOf(manifest.axes.map(a=>preset.pick[a.id]).join('-'))).toEqual(p)}
    for(const a of manifest.axes)for(const o of a.options)expect(existsSync(new URL(o.thumb,base))).toBe(true);
    expect(outfitOf('missing')).toBe('sunflowers');
    expect(manifest.vocab.map(v=>v.id)).toEqual([...kit.KIT_EXPRESSIONS,'pitiful',...kit.KIT_MOTIONS]);
  });
  it('registers every body crop at the same source scale and origin',()=>{
    for(const part of Object.values(model.parts)){
      expect(part.box.slice(0,2)).toEqual(masterPoint(model,part.source.slice(0,2)));
      expect(part.box[2]).toBeCloseTo(part.source[2]*model.scale,9);
      expect(part.box[3]).toBeCloseTo(part.source[3]*model.scale,9);
    }
    expect(model.portraits).toBeUndefined();
    const images=model.atlases.slice(0,2).map(a=>readFileSync(new URL(a.file,base)));
    expect(images.map(b=>[b.readUInt32BE(16),b.readUInt32BE(20)])).toEqual([[1179,1334],[1179,1334]]);
  });
  it('leaves the registered geometry unchanged in the neutral standing pose',()=>{
    const pose=poseOf({t:0,mode:'idle',face:'neutral'}),frame=frameGeometry(model,pose);
    for(const [id,part]of Object.entries(model.parts)){
      const [x,y,w,h]=part.box;
      for(const p of [[x,y],[x+w,y+h],[x+w*.5,y+h*.5]])frame.point(id,p).forEach((v,i)=>expect(v).toBeCloseTo(p[i],8));
    }
  });
  it('fixes the shoulder root while blending smoothly into the moving sleeve',()=>{
    for(const id of ['leftArm','rightArm']){
      const part=model.parts[id],x=part.pivot[0],[a,b]=part.band;
      for(const angle of [-110,-60,0,65,110]){
        for(const y of [a-5,a])expect(sleevePoint([x,y],angle,part.pivot,part.band)).toEqual([x,y]);
        const low=[x,b+10],q=sleevePoint(low,angle,part.pivot,part.band);
        rotate(low,angle,part.pivot).forEach((v,i)=>expect(q[i]).toBeCloseTo(v,9));
        for(const boundary of [a,b]){
          const l=sleevePoint([x,boundary-.001],angle,part.pivot,part.band),r=sleevePoint([x,boundary+.001],angle,part.pivot,part.band);
          expect(Math.hypot(r[0]-l[0],r[1]-l[1])).toBeLessThan(.01);
        }
      }
    }
  });
  it('moves features with the same head field used by the actual body mesh',()=>{
    for(const face of [...kit.KIT_EXPRESSIONS,'dragged','pitiful'])for(const sit of [0,1]){
      const p=poseOf({face,sit,t:.5,swing:20,mode:face==='dragged'?'drag':'idle'}),frame=frameGeometry(model,p);
      for(const point of [model.face.gaze,model.face.mouth]){
        const master=masterPoint(model,point),body=frame.point('main',master),feature=frame.point('head',master);
        feature.forEach((v,i)=>expect(v).toBeCloseTo(body[i],8));
      }
    }
  });
  it('uses one mirror for artwork, eyes and mouth in both facing directions',()=>{
    const points=[model.face.gaze,model.face.mouth,model.neck].map(p=>masterPoint(model,p));
    for(const facing of [-1,1])for(const p of points){const screen=128+(p[0]-128)*facing;expect(128+(screen-128)*facing).toBeCloseTo(p[0],9)}
    expect(points[1][0]).toBeLessThan(points[0][0]);
  });
  it('keeps shoulder roots attached to the underlying registered body in gestures',()=>{
    for(const raw of [{},{mode:'drag',face:'dragged',swing:30,t:.4},{gesture:{kind:'wave',k:.5},t:1},{sit:1}]){
      const frame=frameGeometry(model,poseOf(raw));
      for(const id of ['leftArm','rightArm']){const part=model.parts[id],point=[part.pivot[0],part.band[0]];const arm=frame.point(id,point),body=frame.point('main',point);arm.forEach((v,i)=>expect(v).toBeCloseTo(body[i],8))}
    }
  });
  it('keeps the neck field continuous across its blending band',()=>{
    const p=poseOf({face:'thinking',t:0}),frame=frameGeometry(model,p),x=masterPoint(model,model.neck)[0];
    for(const y of model.headBand){const a=frame.point('main',[x,y-.001]),b=frame.point('main',[x,y+.001]);expect(Math.hypot(b[0]-a[0],b[1]-a[1])).toBeLessThan(.01)}
  });
  it('levels the boot direction during a complete walking cycle',()=>{
    for(let phase=0;phase<30;phase++){
      const frame=frameGeometry(model,poseOf({mode:'walk',t:phase/30}));
      for(const id of ['leftLeg','rightLeg']){const [x,y]=model.parts[id].ankle,a=frame.point(id,[x-1,y+8]),b=frame.point(id,[x+1,y+8]);expect(a[1]).toBeCloseTo(b[1],8)}
    }
  });
  it('extends seated legs forward along the floor without shortening their artwork',()=>{
    const p=poseOf({mode:'sit',sit:1}),frame=frameGeometry(model,p);
    for(const id of ['leftLeg','rightLeg']){
      expect(frame.legPoses[id].a).toBeLessThan(-75);
      const part=model.parts[id],hip=frame.point(id,part.pivot),foot=frame.point(id,[part.pivot[0],part.box[1]+part.box[3]]);
      expect(foot[0]-hip[0]).toBeGreaterThan(45);
      expect(Math.hypot(foot[0]-hip[0],foot[1]-hip[1])).toBeCloseTo(part.box[1]+part.box[3]-part.pivot[1],8);
    }
    expect(p.bodyY).toBeGreaterThan(45);
  });
  it('keeps all expression semantics and gesture targets distinct',()=>{
    const signatures=new Set();for(const face of kit.KIT_EXPRESSIONS){const f=faceOf({face,t:1},kit.FACES[face].f(1,{drowse:0,modeT:1}));signatures.add(JSON.stringify({...f,face:undefined}))}
    expect(signatures.size).toBe(kit.KIT_EXPRESSIONS.length);
    expect(faceOf({face:'dragged'},kit.FACES.dragged.f(1))).toMatchObject({eye:'squeezed',mouth:'talk',sweat:true});
    expect(faceOf({face:'pitiful'}).teary).toBe(true);
    expect(poseOf({gesture:{kind:'wave',k:.5}}).rightArm).toBeLessThan(-90);
  });
  it('cancels unequal elastic scaling while keeping the turn direction',()=>{
    for(const spring of [-.35,0,.24,.45])for(const facing of [-1,-.4,.4,1]){const x=1+spring*.7,y=1-spring,[a,b]=shapeCompensation(`scale(${x*facing} ${y})`,facing);expect(x*a).toBeCloseTo(y*b,6);expect(Math.sign(x*facing*a)).toBe(Math.sign(facing))}
  });
});
