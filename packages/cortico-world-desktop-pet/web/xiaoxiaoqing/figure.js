/** Layered Xiaoxiaoqing figure, using the shared body's input, motion and event lifecycle. */
import { mountPortraits } from './portrait.js';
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
const HEAD_PIVOT = [128, 107];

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
  let leftArm = moving ? -gait[0] * 1.5 : 8, rightArm = moving ? -gait[1] * 1.5 : -4;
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
    leftArm += (20 - leftArm) * seated;
    rightArm += (-20 - rightArm) * seated;
  }
  rightArm += (-100 - 13 * Math.sin(t * 15) - rightArm) * wave;
  leftArm += (-10 - leftArm) * shiver + shiver * 1.4 * Math.sin(t * 47) + flap * 9 * Math.sin(t * 24);
  rightArm += (8 - rightArm) * shiver - shiver * 1.2 * Math.sin(t * 43 + 1) - flap * 9 * Math.sin(t * 21);
  const bodyY = seated * 63 + clamp((frame.low || 0) - sitting * 29, 0, 4);
  return {
    ...face, outfit: outfitOf(outfit), mode, seated,
    headAngle, headX: clamp(Number(frame.look?.[0]) || 0, -8, 8) * .17 + shake * 4,
    headY: bodyY + Math.sin(t * 1.8) * .3 + nod * 4,
    leftArm, rightArm, leftLeg: stepping ? gait[0] : held ? 10 * Math.sin(t * 11) : airborne ? -4 : 0,
    rightLeg: stepping ? gait[1] : held ? 10 * Math.sin(t * 11 + 2.2) : airborne ? 4 : 0,
    leftFootY: stepping ? -lift[0] : 0,
    rightFootY: stepping ? -lift[1] : 0,
    bodyY, upperAngle: bow * 18 + (held ? swing * .07 : 0),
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

export function legTransform(part, angle, lift, grounded) {
  const bootAngle = grounded ? -angle : 0;
  const radians = angle * Math.PI / 180;
  const [hx, hy] = part.pivot, [ax, ay] = part.ankle;
  const ankleY = hy + (ax - hx) * Math.sin(radians) + (ay - hy) * Math.cos(radians);
  const y = grounded ? 256 - (ankleY + part.sole[1] - ay) + lift : 0;
  return { angle, bootAngle, y };
}

export async function createXiaoxiaoqingFigure(base, { model, scheme, loadImage, asset }) {
  const sheets = await Promise.all(model.atlases.map(async a => {
    const url = asset(a.file);
    const image = await loadImage(url);
    return { ...a, url: String(url), width: image.naturalWidth || image.width, height: image.naturalHeight || image.height };
  }));
  const uid = `xiaoxiaoqing-${++serial}`;
  let appearance = appearanceOf(scheme), outfit = appearance.headwear, mounted = null, nodes = {}, lastT = null, hair = 0, ornament = 0;
  let shape = { x: 1, y: 1, pivot: 256 }, extent = [30, -18, 226, 260], anchors = null;
  let hits = [[128, 67, 62], [128, 165, 39], [128, 227, 25]];
  let groupTiltShare = 0, groupLeanShare = 0, runShare = 0, facing = 1, headTurn = 0;
  const project = (x, y) => [128 + (x - 128) * shape.x, shape.pivot + (y - shape.pivot) * shape.y];

  function mount(parent) {
    const doc = parent.ownerDocument;
    const el = (tag, attrs, container = parent) => {
      const n = doc.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      container.appendChild(n);
      return n;
    };
    const root = el('g', { 'data-figure': 'xiaoxiaoqing' });
    const defs = el('defs', {}, root);
    const legs = el('g', { 'data-group': 'legs' }, root);
    const upper = el('g', { 'data-group': 'upper' }, root);
    const back = el('g', { 'data-group': 'back' }, upper);
    const farArm = el('g', { 'data-group': 'far-arm' }, upper);
    const armRoot = el('g', { 'data-group': 'shoulder-underlay' }, upper);
    const torso = el('g', { 'data-group': 'torso' }, upper);
    const nearArm = el('g', { 'data-group': 'near-arm' }, upper);
    const head = el('g', { 'data-group': 'head' }, upper);
    const arms = el('g', { 'data-group': 'arms' }, upper);
    const groups = { root, upper, back, legs, torso, head, arms, nearArm, farArm, armRoot };
    const parts = {}, feet = {}, shoulders = {};
    for (const [id, part] of Object.entries(model.parts)) {
      const sheet = sheets[part.atlas];
      const [x, y, w, h] = part.box;
      const wrapper = el('g', { 'data-part': id }, groups[part.group]);
      const clip = el('clipPath', { id: `${uid}-${id}`, clipPathUnits: 'userSpaceOnUse' }, defs);
      const [sx, sy, sw, sh] = part.source;
      if (part.path) el('path', { d: part.path }, clip); else el('rect', { x: sx, y: sy, width: sw, height: sh }, clip);
      const paint = container => {
        const image = el('svg', { x, y, width: w, height: h, viewBox: part.source.join(' '), preserveAspectRatio: 'xMidYMid meet', overflow: 'hidden' }, container);
        el('image', { href: sheet.url, width: sheet.width, height: sheet.height, 'clip-path': `url(#${uid}-${id})` }, image);
      };
      if (part.ankle) {
        const split = part.ankle[1];
        for (const [key, top, height] of [['shin', y, split - y + 1.5], ['foot', split - 1.5, y + h - split + 1.5]]) {
          const cut = el('clipPath', { id: `${uid}-${id}-${key}`, clipPathUnits: 'userSpaceOnUse' }, defs);
          el('rect', { x: x - 1, y: top, width: w + 2, height }, cut);
          const layer = el('g', key === 'foot' ? { 'data-foot': id } : {}, wrapper);
          const bounded = el('g', { 'clip-path': `url(#${uid}-${id}-${key})` }, layer);
          paint(bounded);
          if (key === 'foot') feet[id] = layer;
        }
      } else if (part.shoulderSplit) {
        const under = el('g', { 'data-shoulder': id }, armRoot);
        const cap = el('clipPath', { id: `${uid}-${id}-cap`, clipPathUnits: 'userSpaceOnUse' }, defs);
        el('rect', { x: x - 2, y: y - 2, width: w + 4, height: part.shoulderSplit - y + 2.5 }, cap);
        const joint = el('g', { 'clip-path': `url(#${uid}-${id}-cap)` }, under);
        paint(joint); shoulders[id] = under;
        const cut = el('clipPath', { id: `${uid}-${id}-sleeve`, clipPathUnits: 'userSpaceOnUse' }, defs);
        el('rect', { x: x - 2, y: part.shoulderSplit, width: w + 4, height: y + h - part.shoulderSplit + 2 }, cut);
        const sleeve = el('g', { 'clip-path': `url(#${uid}-${id}-sleeve)` }, wrapper);
        paint(sleeve);
      } else paint(wrapper);
      parts[id] = wrapper;
    }
    legs.appendChild(parts.leftLeg);
    const collarSkin = el('ellipse', { ...model.collar, fill: '#f8dcd6', 'data-joint': 'collar' }, torso);
    const portraits = mountPortraits({ el, defs, head, back, torso, sheets, portraits: model.portraits, uid });
    for (const id of ['flowerLeft', 'flowerRight', 'hat', 'stars']) head.appendChild(parts[id]);
    const eyeClip = el('g', { 'data-group': 'eye-clipping' }, head);
    const eyeSprites = el('g', { 'data-group': 'eye-sprites' }, eyeClip);
    for (const id of ['open', 'closed', 'half', 'wide']) eyeSprites.appendChild(parts[`eye-${id}`]);
    const effects = el('g', { 'data-group': 'face-effects', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, head);
    const eyeWindow = el('g', { 'data-group': 'eye-window' }, head);
    const eyeEffects = el('g', { 'data-group': 'eye-effects', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, eyeWindow);
    const fx = {};
    const eyeEffectIds = ['squeezed', 'heart', 'spiral', 'sleep', 'brow', 'sparkle', 'streams', 'teary'];
    const effect = (id, tag, attrs) => fx[id] = el(tag, { 'data-fx': id, opacity: 0, ...attrs }, eyeEffectIds.includes(id) ? eyeEffects : effects);
    effect('squeezed', 'path', { d: 'M173 81L158 90L173 99', fill: 'none', stroke: '#79616b', 'stroke-width': 2.1 });
    effect('heart', 'path', { d: 'M163 82C153 73 145 88 163 101C181 88 173 73 163 82Z', fill: '#c77992', stroke: '#735466', 'stroke-width': .8 });
    effect('spiral', 'path', { d: 'M163 89c-2-4-7 0-4 4s12 0 9-7-17-7-18 1 16 17 23 7', fill: 'none', stroke: '#796180', 'stroke-width': 1.9 });
    effect('sleep', 'path', { d: 'M150 89Q163 101 177 89M175 91l4 1', fill: 'none', stroke: '#65505f', 'stroke-width': 1.8 });
    effect('pout', 'path', { d: 'M125 108q8-3 7 1q-1 2-5 2q6-1 5 3q-1 2-7 0', transform: 'translate(128 111) scale(.7) translate(-128 -111)', fill: 'none', stroke: '#795564', 'stroke-width': 1 });
    effect('worried-mouth', 'path', { d: 'M-3.8 .7Q0-1.9 3.8 .7', fill: 'none', stroke: '#795564', 'stroke-width': .65 });
    const mouth = el('g', { 'data-mouth-layer': 'shared', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, head);
    const mouthStroke = '#936d76';
    const mouths = {
      neutral: el('path', { d: 'M-4 0Q-2 2 0 .2Q2 2 4 0', fill: 'none', stroke: mouthStroke, 'stroke-width': .65 }, mouth),
      happy: el('path', { d: 'M-4-.7Q0 .8 4-.7Q3.5 4 0 4Q-3.5 4-4-.7Z', fill: '#efb1ae', stroke: mouthStroke, 'stroke-width': .55 }, mouth),
      talk: el('ellipse', { cx: 0, cy: 1, rx: 2.3, ry: 3.1, fill: '#e5a7a7', stroke: mouthStroke, 'stroke-width': .55 }, mouth),
    };
    effect('brow', 'path', { fill: 'none', stroke: '#81707c', 'stroke-width': 1.6 });
    effect('blush', 'path', { d: 'M111 89h7M160 87h7', fill: 'none', stroke: '#e09b9f', 'stroke-width': 3 });
    effect('sweat', 'path', { d: 'M199 78q-7 10-4 13q5 5 8-1q1-3-4-12Z', fill: '#9ccddb', stroke: '#75aabf', 'stroke-width': .7 });
    effect('anger', 'path', { d: 'M195 57q8 0 8-8M210 49q0 8 8 8M218 64q-8 0-8 8M203 72q0-8-8-8', fill: 'none', stroke: '#c67278', 'stroke-width': 1.6 });
    effect('bang', 'path', { d: 'M216 35v15M216 55v1', fill: 'none', stroke: '#d6b55f', 'stroke-width': 2.8 });
    effect('question', 'path', { d: 'M206 40q0-12 9-9q10 4 0 12v4M215 53v1', fill: 'none', stroke: '#d6b55f', 'stroke-width': 2.5 });
    const think = effect('think', 'g', {});
    for (let i = 0; i < 3; i++) el('circle', { cx: 200 + i * 9, cy: 38 - i * 9, r: 2 + i, fill: '#d9d0e1' }, think);
    effect('listen', 'path', { d: 'M202 70q9 9 0 18M208 66q14 13 0 26', fill: 'none', stroke: '#d6b55f', 'stroke-width': 1.7 });
    effect('sparkle', 'path', { d: 'M163 81l2 6l6 2l-6 2l-2 6l-2-6l-6-2l6-2Z', fill: '#ffe6a3', stroke: '#b9a568', 'stroke-width': .5 });
    effect('streams', 'path', { d: 'M152 96q3 9 0 16M176 96q-3 9 0 16', fill: 'none', stroke: '#9bcbd8', 'stroke-width': 3 });
    const tears = effect('teary', 'g', {});
    el('path', { d: 'M150 98Q163 107 176 98Q165 113 150 98Z', fill: '#b8d5eb', opacity: .8 }, tears);
    el('ellipse', { cx: 157, cy: 94, rx: 3, ry: 2, fill: '#fff', opacity: .9 }, tears);
    el('circle', { cx: 169, cy: 98, r: 1.5, fill: '#fff' }, tears);
    const orbit = effect('orbit', 'g', {});
    for (let i = 0; i < 3; i++) el('path', { d: 'M0-4l1.2 2.8L4-1L1.8 1l.6 3L0 2.5L-2.4 4l.6-3L-4-1l2.8-.2Z', fill: '#efd483', 'data-orbit': i }, orbit);
    mounted = parent;
    nodes = { ...groups, parts, feet, shoulders, mouth, mouths, fx, portraits, eyeClip, eyeSprites, eyeWindow, eyeEffects };
  }

  function draw(parent, fc, frame) {
    if (mounted !== parent) mount(parent);
    const p = poseOf(frame, outfit, fc);
    const dt = lastT === null ? 1 / 60 : clamp((Number(frame.t) || 0) - lastT, 0, .05);
    lastT = Number(frame.t) || 0;
    const k = 1 - Math.exp(-dt * 10);
    hair += (p.hair - hair) * k;
    const shares = GROUP[p.mode] || [0, 0];
    groupTiltShare += (shares[0] - groupTiltShare) * k;
    groupLeanShare += (shares[1] - groupLeanShare) * k;
    runShare += ((p.mode === 'run' ? 1 : 0) - runShare) * k;
    facing = Math.sign(frame.facing || 1);
    p.headAngle += (Number(frame.tilt) || 0) * (1 - groupTiltShare) + (Number(frame.lean) || 0) * facing * (1 - groupLeanShare);
    headTurn += (p.headAngle - headTurn) * k;
    p.headAngle = headTurn;
    ornament += (p.ornament - ornament) * k;
    const show = (id, visible) => nodes.parts[id].setAttribute('opacity', visible ? '1' : '0');
    const rotations = {};
    const rotate = (id, angle, x, y) => { rotations[id] = [angle, x, y]; const transform = `rotate(${angle} ${x} ${y})`; nodes.parts[id].setAttribute('transform', transform); nodes.shoulders[id]?.setAttribute('transform', transform); };
    const [cx, cy] = shapeCompensation(parent.getAttribute('transform'), frame.facing ?? 1);
    const pivotY = p.mode === 'drag' ? 36 : 256;
    shape = { x: cx, y: cy, pivot: pivotY };
    nodes.root.setAttribute('transform', `translate(128 ${pivotY}) scale(${cx} ${cy}) translate(-128 ${-pivotY})`);
    nodes.root.setAttribute('data-outfit', outfit);
    nodes.root.setAttribute('data-mode', p.mode);
    nodes.root.setAttribute('data-expression', p.face);
    nodes.root.setAttribute('data-eye', p.eye);
    nodes.root.setAttribute('data-mouth', p.mouth);
    nodes.root.setAttribute('data-stars', String(appearance.stars));
    nodes.upper.setAttribute('transform', `translate(0 ${p.bodyY}) rotate(${p.upperAngle} 128 190)`);
    nodes.head.setAttribute('transform', `translate(${p.headX} ${p.headY - p.bodyY}) rotate(${p.headAngle} ${HEAD_PIVOT.join(' ')})`);
    nodes.back.setAttribute('transform', nodes.head.getAttribute('transform'));
    nodes.torso.setAttribute('transform', 'translate(0 0)');
    rotate('leftArm', p.leftArm, ...model.parts.leftArm.pivot);
    rotate('rightArm', p.rightArm, ...model.parts.rightArm.pivot);
    const legPoses = {};
    for (const [id, angle, lift] of [['leftLeg', p.leftLeg, p.leftFootY], ['rightLeg', p.rightLeg, p.rightFootY]]) {
      const part = model.parts[id], leg = legTransform(part, angle, lift, ['walk', 'run', 'dance'].includes(p.mode));
      legPoses[id] = leg;
      rotate(id, angle, ...part.pivot);
      nodes.parts[id].setAttribute('transform', `translate(0 ${leg.y}) rotate(${angle} ${part.pivot.join(' ')})`);
      nodes.feet[id].setAttribute('transform', `rotate(${leg.bootAngle} ${part.ankle.join(' ')})`);
    }
    rotate('flowerLeft', ornament * .22, 75, 39);
    rotate('flowerRight', -ornament * .22, 181, 39);
    show('flowerLeft', outfit === 'sunflowers');
    show('flowerRight', outfit === 'sunflowers');
    show('hat', outfit === 'sunhat');
    const sitIn = clamp((p.seated - .4) / .2, 0, 1);
    nodes.parts.seatedBody.setAttribute('opacity', String(sitIn));
    for (const id of ['body', 'leftLeg', 'rightLeg']) nodes.parts[id].setAttribute('opacity', String(1 - sitIn));
    show('stars', appearance.stars);
    nodes.parts.stars.setAttribute('opacity', appearance.stars ? String(p.sparkleAlpha) : '0');
    const portrait = nodes.portraits.update(outfit, p, facing);
    const eyeScale = portrait.eyeScale;
    nodes.eyeSprites.setAttribute('transform', `translate(${portrait.eye.join(' ')}) scale(${eyeScale}) translate(-153 -92)`);
    nodes.eyeClip.setAttribute('clip-path', portrait.clip);
    nodes.eyeWindow.setAttribute('clip-path', portrait.clip);
    nodes.eyeEffects.setAttribute('transform', `translate(${portrait.eye.join(' ')}) scale(${eyeScale * .8}) translate(-163 -90)`);
    for (const id of ['open', 'closed', 'half', 'wide']) {
      const n = nodes.parts[`eye-${id}`]; show(`eye-${id}`, p.eye === id);
      n.setAttribute('transform', `translate(${p.eyeX} ${p.eyeY})`);
    }
    nodes.mouth.setAttribute('transform', `translate(${portrait.mouth.join(' ')})`);
    for (const [id, n] of Object.entries(nodes.mouths)) n.setAttribute('opacity', p.mouth === id ? '1' : '0');
    nodes.fx.pout.setAttribute('transform', `translate(${portrait.mouth.join(' ')}) scale(.7) translate(-128 -111)`);
    nodes.fx['worried-mouth'].setAttribute('transform', `translate(${portrait.mouth.join(' ')})`);
    for (const [id, n] of Object.entries(nodes.fx)) {
      const value = ['squeezed', 'heart', 'spiral', 'sleep'].includes(id) ? p.eye === id
        : id === 'pout' ? p.mouth === 'pout' : id === 'worried-mouth' ? p.mouth === 'worried' : id === 'brow' ? true : id === 'blush' ? p.blush : p[id];
      n.setAttribute('opacity', String(value === true ? 1 : value || 0));
    }
    nodes.fx.brow.setAttribute('d', p.brow === 'angry' ? 'M150 77Q163 72 177 69' : p.brow === 'sad' ? 'M150 69Q163 70 177 77' : p.brow === 'raised' ? 'M150 71Q163 64 177 72' : 'M150 74Q163 70 177 74');
    nodes.fx.spiral.setAttribute('transform', `rotate(${(frame.t || 0) * 90} 163 90)`);
    nodes.fx.squeezed.setAttribute('transform', `translate(${Math.sin((frame.t || 0) * 22) * .5} 0)`);
    nodes.fx.sweat.setAttribute('transform', `translate(0 ${Math.sin((frame.t || 0) * 7) * 1.5})`);
    for (const star of nodes.fx.orbit.children) {
      const a = (frame.t || 0) * 3.2 + Number(star.getAttribute('data-orbit')) * Math.PI * 2 / 3;
      star.setAttribute('transform', `translate(${128 + 43 * Math.cos(a)} ${8 + 7 * Math.sin(a)})`);
    }

    const turn = ([x, y], angle, cx, cy) => { const r = angle * Math.PI / 180; return [cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r)]; };
    const upperPoint = point => { const [x, y] = turn(point, p.upperAngle, 128, 190); return [x, y + p.bodyY]; };
    const headPoint = point => { const [x, y] = turn(point, p.headAngle, ...HEAD_PIVOT); return upperPoint([x + p.headX, y + p.headY - p.bodyY]); };
    const points = [];
    for (const [id, part] of Object.entries(model.parts)) {
      if (nodes.parts[id].getAttribute('opacity') === '0') continue;
      const [x, y, w, h] = part.extent || part.box;
      for (let point of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
        if (rotations[id]) point = turn(point, ...rotations[id]);
        if (legPoses[id]) point[1] += legPoses[id].y;
        if (part.group === 'head' || part.group === 'back') point = headPoint(point);
        else if (part.group !== 'legs') point = upperPoint(point);
        points.push(project(...point));
      }
      if (part.ankle) {
        const leg = legPoses[id];
        for (let point of [[x, part.ankle[1]], [x + w, part.ankle[1]], [x, y + h], [x + w, y + h]]) {
          point = turn(point, leg.bootAngle, ...part.ankle);
          point = turn(point, leg.angle, ...part.pivot);
          point[1] += leg.y;
          points.push(project(...point));
        }
      }
    }
    const [hx0, hy0, hx1, hy1] = nodes.portraits.bounds(outfit);
    for (const point of [[hx0, hy0], [hx1, hy0], [hx0, hy1], [hx1, hy1]]) points.push(project(...headPoint(point)));
    if (p.sweat || p.anger || p.bang || p.question || p.think || p.listen || p.orbit) for (const point of [[78, -5], [230, -5], [78, 118], [230, 118]]) points.push(project(...headPoint(point)));
    const xs = points.map(v => v[0]), ys = points.map(v => v[1]);
    extent = [Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) + 5, Math.max(...ys) + 5];
    const anchor = (x, y) => project(...headPoint([x, y]));
    const [ex, ey] = portrait.eye;
    anchors = { gaze: anchor(ex, ey), tear: anchor(ex - 8, ey + 11), tears: [anchor(ex - 8, ey + 11), anchor(ex + 10, ey + 11)], z: anchor(190, 12), hearts: [extent[0] + 20, extent[2] - 20, extent[1] + 24], bubble: [(extent[0] + extent[2]) / 2, extent[1] - 8] };
    hits = [[...headPoint([128, 67]), 62], [...upperPoint([128, 165]), 39], [128 + p.seated * 38, 227 + p.seated * 15, 25]];
  }

  return {
    draw,
    setScheme(id) { appearance = appearanceOf(id); outfit = appearance.headwear; },
    get scheme() { return schemeOf(appearance); },
    colors: { z: '#bda768' },
    gestures: ['nod', 'shake', 'wave', 'bow'],
    groupTilt(_mode, tilt, lean) { return tilt * groupTiltShare + lean * groupLeanShare + runShare * 14 * facing; },
    // Native windows crop to extent; include the same compensation used to draw the body.
    get extent() { return extent; },
    get hits() { return hits.map(([x, y, r]) => [...project(x, y), r * Math.max(shape.x, shape.y)]); },
    get anchors() { return anchors || { gaze: project(153, 92), tear: project(145, 103), tears: [project(145, 103), project(163, 103)], z: project(190, 12), hearts: [project(80, 26)[0], project(184, 26)[0], project(80, 26)[1]], bubble: project(128, -7) }; },
    reset() { lastT = null; hair = 0; ornament = 0; shape = { x: 1, y: 1, pivot: 256 }; extent = [30, -18, 226, 260]; anchors = null; hits = [[128, 67, 62], [128, 165, 39], [128, 227, 25]]; groupTiltShare = groupLeanShare = runShare = headTurn = 0; },
    dispose() { nodes.root?.remove(); mounted = null; nodes = {}; lastT = null; },
  };
}

export async function createXiaoxiaoqingBody(base, opts) {
  return opts.kit.createBody(opts.host, {
    figure: await createXiaoxiaoqingFigure(base, opts),
    words: { pitiful: { expression: { like: 'neutral', seconds: 2.4 } } },
  });
}
