/** Registered master coordinates and continuous cloth deformation. */
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const smooth = (a,b,v) => { const k=clamp((v-a)/(b-a),0,1); return k*k*(3-2*k); };
export function rotate(point, angle, pivot) {
  const r=angle*Math.PI/180, c=Math.cos(r), s=Math.sin(r), x=point[0]-pivot[0], y=point[1]-pivot[1];
  return [pivot[0]+x*c-y*s,pivot[1]+x*s+y*c];
}
export function masterPoint(model, point) {
  return [model.origin[0]+point[0]*model.scale,model.origin[1]+point[1]*model.scale];
}
/** Rigid sleeve rotation preserves area and keeps the shoulder pivot attached. */
export function sleevePoint(point, angle, pivot) {
  return rotate(point,angle,pivot);
}
export function frameGeometry(model, pose) {
  const neck=masterPoint(model,model.neck), waist=masterPoint(model,model.waist);
  const head = point => {
    const q=rotate(point,pose.headAngle,neck);
    return [q[0]+pose.headX,q[1]+pose.headY-pose.bodyY];
  };
  const upper = point => { const q=rotate(point,pose.upperAngle,waist); return [q[0],q[1]+pose.bodyY]; };
  const main = (u,v,x,y) => {
    const q=head([x,y]), w=1-smooth(...model.headBand,y);
    let p=[x+(q[0]-x)*w,y+(q[1]-y)*w];
    const skirt=smooth(...model.skirtBand,y)*pose.seated;
    const drape=10-4*clamp(Math.abs(p[0]-waist[0])/35,0,1);
    p=[waist[0]+(p[0]-waist[0])*(1+skirt*.28),p[1]+skirt*drape];
    return [p[0]-x,p[1]-y];
  };
  const states={ upper:{a:pose.upperAngle,ty:pose.bodyY}, head:{a:pose.headAngle,tx:pose.headX,ty:pose.headY-pose.bodyY}, main:{fn:main} };
  states.mix=pose.seated;
  states.alpha={leftLeg:1-pose.seated,rightLeg:1-pose.seated,seatedLower:pose.seated};
  states.seatedLower={fn:(u,v,x,y)=>[0,pose.bodyY-model.seated.bodyDrop]};
  for(const [id,angle] of [['leftArm',pose.leftArm],['rightArm',pose.rightArm]]) {
    const part=model.parts[id];
    states[id]={fn:(u,v,x,y)=>{const q=sleevePoint([x,y],angle,part.pivot);return[q[0]-x,q[1]-y]}};
  }
  const legPoses={};
  for(const [id,angle,lift] of [['leftLeg',pose.leftLeg,pose.leftFootY],['rightLeg',pose.rightLeg,pose.rightFootY]]) {
    const part=model.parts[id], sit=pose.seated;
    const a=angle*(1-sit)+part.sitAngle*sit;
    const stepping=['walk','run','dance'].includes(pose.mode);
    const point = p => {
      let q=p;
      if(stepping && sit<1){const w=smooth(part.ankle[1]-2,part.ankle[1]+2,p[1])*(1-sit);q=rotate(q,-a*w,part.ankle)}
      if(sit>0){const w=smooth(part.knee[1]-3,part.knee[1]+3,p[1]);q=rotate(q,part.kneeBend*sit*w,part.knee)}
      return rotate(q,a,part.pivot);
    };
    const [x,y,w,h]=part.box;
    const bottom=Math.max(...[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(p=>point(p)[1]));
    const sole=Math.max(...part.sole.map(p=>point(p)[1]));
    const dy=(stepping ? 256-bottom+lift : 0)*(1-sit)+(256-sole)*sit;
    const fn=(u,v,x,y)=>{const q=point([x,y]);return[q[0]+25*sit-x,q[1]+dy-y]};
    states[id]={fn};legPoses[id]={a,dy};
  }
  return {states,head,upper,main,legPoses,point(id,p) {
    if(id==='main'||model.parts[id]?.parent==='main'){const d=main(0,0,...p);return upper([p[0]+d[0],p[1]+d[1]])}
    if(id==='head')return upper(head(p));
    const st=states[id];const d=st.fn(0,0,...p),q=[p[0]+d[0],p[1]+d[1]];
    return id.endsWith('Arm')?upper(q):q;
  }};
}
