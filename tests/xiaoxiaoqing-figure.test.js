import { readFileSync, existsSync, readdirSync } from 'node:fs';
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
    for(const part of Object.values(model.parts).filter(p=>p.atlas===undefined)){
      expect(part.box.slice(0,2)).toEqual(masterPoint(model,part.source.slice(0,2)));
      expect(part.box[2]).toBeCloseTo(part.source[2]*model.scale,9);
      expect(part.box[3]).toBeCloseTo(part.source[3]*model.scale,9);
    }
    expect(model.portraits).toBeUndefined();
    const used=new Set([0,1,...Object.values(model.parts).map(p=>p.atlas??0),...Object.values(model.accessories).map(p=>p.atlas)]);
    expect(used.size).toBe(model.atlases.length);
    const pngs=new Set([...model.atlases.map(a=>a.file),manifest.thumb,...Object.values(manifest.portraits??{}),...manifest.axes.flatMap(a=>a.options.map(o=>o.thumb))]);
    expect(readdirSync(base).filter(name=>name.endsWith('.png')).sort()).toEqual([...pngs].sort());
    const images=model.atlases.slice(0,2).map(a=>readFileSync(new URL(a.file,base)));
    expect(images.map(b=>[b.readUInt32BE(16),b.readUInt32BE(20)])).toEqual([[1179,1334],[1179,1334]]);
  });
  it('splits the hat underside behind the head while retaining front ribbon cutouts',()=>{
    const front=model.accessories.hat,back=model.accessories.hatBack;
    expect(back.layer).toBe('behind-head');expect(front.box).toEqual(back.box);expect(front.source).toEqual(back.source);expect(front.atlas).toBe(back.atlas);
    expect(front.path).toContain(back.path);expect(front.fillRule).toBe('evenodd');expect(front.details).toHaveLength(2);
  });
  it('leaves the registered upper body unchanged in the neutral standing pose',()=>{
    const pose=poseOf({t:0,mode:'idle',face:'neutral'}),frame=frameGeometry(model,pose);
    for(const [id,part]of Object.entries(model.parts)){
      if(frame.states.alpha?.[id]===0||id.endsWith('Leg')||id.endsWith('Boot'))continue;
      const [x,y,w,h]=part.box;
      for(const p of [[x,y],[x+w,y+h],[x+w*.5,y+h*.5]])frame.point(id,p).forEach((v,i)=>expect(v).toBeCloseTo(p[i],8));
    }
  });
  it('preserves sleeve area and full cuff distance through large shoulder rotations',()=>{
    for(const id of ['leftArm','rightArm']){
      const part=model.parts[id],pivot=part.pivot;
      for(const angle of [-113,-90,-60,0,62,76,110]){
        expect(sleevePoint(pivot,angle,pivot)).toEqual(pivot);
        const [x,y,w,h]=part.box,tip=[x+w*.6,y+h*.94];
        const q=sleevePoint(tip,angle,pivot);
        expect(Math.hypot(q[0]-pivot[0],q[1]-pivot[1])).toBeCloseTo(Math.hypot(tip[0]-pivot[0],tip[1]-pivot[1]),8);
        for(let v=0;v<=1;v+=.2){
          const p=[x+w*.5,y+h*v],q=sleevePoint(p,angle,pivot),dx=sleevePoint([p[0]+.01,p[1]],angle,pivot),dy=sleevePoint([p[0],p[1]+.01],angle,pivot);
          const area=((dx[0]-q[0])*(dy[1]-q[1])-(dy[0]-q[0])*(dx[1]-q[1]))/.0001;
          expect(area).toBeCloseTo(1,7);
        }
      }
      expect(part.frontFrom).toBeUndefined();
      expect(model.parts.bodyCover.z).toBeGreaterThan(part.z);
      expect(part.z).toBeGreaterThan(model.parts.main.z);
    }
    expect(model.parts.rightArm.box[3]).toBeGreaterThan(model.parts.leftArm.box[3]*.8);
    expect(model.atlases[model.parts.rightArm.atlas].file).toBe('far-arm.png');
    expect(model.parts.bodyCover.z).toBeGreaterThan(model.parts.rightArm.z);
    expect(model.atlases[model.parts.bodyCover.atlas].file).toBe('master-underlay.png');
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
      for(const id of ['leftArm','rightArm']){const part=model.parts[id],point=part.pivot;const arm=frame.point(id,point),body=frame.point('main',point);arm.forEach((v,i)=>expect(v).toBeCloseTo(body[i],8))}
    }
  });
  it('keeps the neck field continuous across its blending band',()=>{
    const p=poseOf({face:'thinking',t:0}),frame=frameGeometry(model,p),x=masterPoint(model,model.neck)[0];
    for(const y of model.headBand){const a=frame.point('main',[x,y-.001]),b=frame.point('main',[x,y+.001]);expect(Math.hypot(b[0]-a[0],b[1]-a[1])).toBeLessThan(.01)}
  });
  it('rolls boots gently with the shin through walking and running cycles',()=>{
    for(const mode of ['walk','run'])for(let phase=0;phase<30;phase++){
      const frame=frameGeometry(model,poseOf({mode,t:phase/30}));
      for(const id of ['leftLeg','rightLeg']){
        const {a,footAngle}=frame.legPoses[id];
        expect(Math.abs(footAngle)).toBeLessThanOrEqual(12);
        expect(Math.abs(a-footAngle)).toBeLessThanOrEqual(7);
        if(Math.abs(a)>1)expect(Math.sign(footAngle)).toBe(Math.sign(a));
      }
    }
  });
  it('registers the painted calf and boot opening to the same native ankle',()=>{
    for(const id of ['leftLeg','rightLeg']){
      const leg=model.parts[id],boot=model.parts[id.replace('Leg','Boot')];
      expect(leg.registration).toEqual(boot.registration);
      for(const part of [leg,boot]){
        const [u,v]=part.registration.sourceAnkle,[sx,sy,sw,sh]=part.source,[x,y,w,h]=part.box;
        expect(x+(u-sx)*w/sw).toBeCloseTo(part.ankle[0],9);
        expect(y+(v-sy)*h/sh).toBeCloseTo(part.ankle[1],9);
      }
    }
  });
  it('keeps matched boots rigid and attached to their ankle throughout the gait',()=>{
    const near=model.parts.leftBoot,far=model.parts.rightBoot;
    expect(near.box[2]/far.box[2]).toBeLessThan(1.04);expect(near.box[3]/far.box[3]).toBeLessThan(1.04);
    expect(near.source).toEqual(far.source);expect(model.standingLegCutouts).toHaveLength(2);
    for(const mode of ['idle','walk','run','dance','drag'])for(let phase=0;phase<24;phase++){
      const frame=frameGeometry(model,poseOf({mode,t:phase/24,swing:20}));
      for(const id of ['leftLeg','rightLeg']){
        const part=model.parts[id],boot=id.replace('Leg','Boot'),[x,y]=part.ankle;
        const legJoint=frame.point(id,part.ankle),bootJoint=frame.point(boot,part.ankle);
        legJoint.forEach((v,i)=>expect(v).toBeCloseTo(bootJoint[i],9));
        for(const piece of [id,boot]){
          const p=frame.point(piece,[x,y]),dx=frame.point(piece,[x+.01,y]),dy=frame.point(piece,[x,y+.01]);
          const area=((dx[0]-p[0])*(dy[1]-p[1])-(dy[0]-p[0])*(dx[1]-p[1]))/.0001;
          expect(area).toBeCloseTo(1,7);
        }
        const toe=frame.point(boot,[x+8,y+12]),heel=frame.point(boot,[x-3,y+2]);
        expect(Math.hypot(toe[0]-heel[0],toe[1]-heel[1])).toBeCloseTo(Math.hypot(11,10),8);
        if(mode!=='drag')expect(Math.max(...part.sole.map(p=>frame.point(boot,p)[1]))).toBeLessThanOrEqual(256.000001);
      }
    }
  });
  it('replaces the standing skirt and legs with a dedicated seated lower body',()=>{
    const seated=frameGeometry(model,poseOf({mode:'sit',sit:1}));
    expect(seated.states.mix).toBe(1);expect(seated.states.alpha).toEqual({leftLeg:0,rightLeg:0,leftBoot:0,rightBoot:0,seatedLower:1,greenStool:1});
    expect(model.atlases[model.parts.seatedLower.atlas].file).toBe('stool-seated-lower.png');
    const [x,y,w,h]=model.parts.seatedLower.box;
    expect(seated.point('seatedLower',[x+w,y+h])[1]).toBeCloseTo(256,4);
    const middle=frameGeometry(model,poseOf({mode:'sit',sit:.5}));
    expect(middle.states.mix).toBeCloseTo(.5,8);expect(middle.states.alpha.seatedLower).toBeCloseTo(.5,8);
    expect(middle.states.alpha.greenStool).toBeCloseTo(.5,8);
    const stool=model.parts.greenStool;expect(model.atlases[stool.atlas].file).toBe('green-stool.png');expect(stool.z).toBeLessThan(model.parts.seatedLower.z);
    expect(stool.box[1]+stool.box[3]).toBeCloseTo(256,4);
    expect(stool.box[2]/stool.box[3]).toBeCloseTo(stool.source[2]/stool.source[3],8);
    expect(stool.box[2]/stool.box[3]).toBeLessThan(1.6);
    const standing=frameGeometry(model,poseOf({mode:'idle',sit:0}));
    expect(standing.states.mix).toBe(0);expect(standing.states.alpha).toEqual({leftLeg:1,rightLeg:1,leftBoot:1,rightBoot:1,seatedLower:0,greenStool:0});
    for(let sit=0;sit<=1;sit+=.05){const frame=frameGeometry(model,poseOf({mode:'sit',sit}));expect(frame.point('seatedLower',[x+w/2,y+h/2]).every(Number.isFinite)).toBe(true)}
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
