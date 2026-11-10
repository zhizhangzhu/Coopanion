/** Layered Xiaoxiaoqing figure, using the shared body's input, motion and event lifecycle. */
const SVG = 'http://www.w3.org/2000/svg';
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export const OUTFITS = ['sunflowers', 'sunhat'];

export function outfitOf(id) {
  const value = String(id ?? '').replace(/^default-/, '');
  return OUTFITS.includes(value) ? value : OUTFITS[0];
}

/** Frame-derived targets; the renderer smooths secondary hair and ornaments separately. */
export function poseOf(frame, outfit = 'sunflowers') {
  const t = Number(frame.t) || 0;
  const mode = frame.mode || 'idle';
  const face = frame.face || 'neutral';
  const gesture = frame.gesture;
  const pulse = gesture ? Math.sin(Math.PI * clamp(gesture.k, 0, 1)) : 0;
  const moving = ['walk', 'run'].includes(mode);
  const stride = moving ? Math.sin(t * (mode === 'run' ? 16 : 10)) : 0;
  const sitting = clamp(Number(frame.sit) || 0, 0, 1);
  const closed = ['happy', 'wink', 'sleep', 'bowing', 'squeeze', 'flustered'].includes(face);
  const sleepy = ['sleepy', 'smug', 'angry', 'determined'].includes(face);
  const eye = closed ? 'closed' : sleepy ? 'half' : ['surprised', 'scared'].includes(face) ? 'wide' : 'open';
  const blink = closed ? 1 : clamp(Math.max(Number(frame.blink) || 0, Number(frame.eyeClose) || 0), 0, 1);
  const talk = clamp(Number(frame.talk) || 0, 0, 1);
  const mouth = talk > .12 ? (Math.sin(t * 19) > .1 ? 'talk' : 'happy')
    : ['sad', 'worried', 'angry', 'scared', 'cry'].includes(face) ? 'worried'
      : ['happy', 'excited', 'love'].includes(face) ? 'happy' : 'neutral';
  const look = Array.isArray(frame.look) ? frame.look : [0, 0];
  let headAngle = clamp((Number(frame.lean) || 0) * .12, -5, 5);
  if (gesture?.kind === 'nod') headAngle += Math.sin(gesture.k * Math.PI * 4) * 7 * pulse;
  if (gesture?.kind === 'shake') headAngle += Math.sin(gesture.k * Math.PI * 6) * 9 * pulse;
  if (gesture?.kind === 'bow') headAngle += 12 * pulse;
  if (face === 'confused') headAngle += 6;
  const wave = gesture?.kind === 'wave' ? Math.sin(gesture.k * Math.PI * 8) * 16 * pulse : 0;
  const flap = gesture?.kind === 'flap' ? Math.sin(gesture.k * Math.PI * 12) * 24 * pulse : 0;
  const dance = gesture?.kind === 'dance' ? Math.sin(t * 8) * 12 * pulse : 0;
  const hanging = mode === 'drag' || mode === 'air';
  return {
    outfit: outfitOf(outfit), eye, blink, mouth, face, mode,
    headAngle, headX: clamp(Number(look[0]) || 0, -8, 8) * .17,
    headY: sitting * 19 + Math.sin(t * 1.8) * .3,
    leftArm: stride * 8 + flap + dance + (hanging ? -12 : 0),
    rightArm: -stride * 8 - flap - dance - (wave ? 65 + wave : 0) + (hanging ? 12 : 0),
    leftLeg: stride * 5,
    rightLeg: -stride * 5,
    bodyY: sitting * 19, hair: clamp((Number(frame.tilt) || 0) * -.18 + stride * 2, -9, 9),
    ornament: Math.sin(t * 2.2) * .65 + stride * 2 + (hanging ? Math.sin(t * 5) * 3 : 0),
    sparkle: .78 + .22 * Math.sin(t * 2.4),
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

export async function createXiaoxiaoqingFigure(base, { model, scheme, loadImage, asset }) {
  const sheets = await Promise.all(model.atlases.map(async a => {
    const url = asset(a.file);
    const image = await loadImage(url);
    return { ...a, url: String(url), width: image.naturalWidth || image.width, height: image.naturalHeight || image.height };
  }));
  const uid = `xiaoxiaoqing-${++serial}`;
  let outfit = outfitOf(scheme), mounted = null, nodes = {}, lastT = null, hair = 0, ornament = 0;
  let shape = { x: 1, y: 1, pivot: 256 };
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
    const back = el('g', { 'data-group': 'back' }, root);
    const legs = el('g', { 'data-group': 'legs' }, root);
    const torso = el('g', { 'data-group': 'torso' }, root);
    const head = el('g', { 'data-group': 'head' }, root);
    const groups = { root, back, legs, torso, head };
    const parts = {};
    for (const [id, part] of Object.entries(model.parts)) {
      const sheet = sheets[part.atlas];
      const [x, y, w, h] = part.box;
      const wrapper = el('g', { 'data-part': id }, groups[part.group]);
      const image = el('svg', { x, y, width: w, height: h, viewBox: part.source.join(' '), preserveAspectRatio: 'xMidYMid meet', overflow: 'hidden' }, wrapper);
      const clip = el('clipPath', { id: `${uid}-${id}`, clipPathUnits: 'userSpaceOnUse' }, defs);
      const [sx, sy, sw, sh] = part.source;
      el('rect', { x: sx, y: sy, width: sw, height: sh }, clip);
      el('image', { href: sheet.url, width: sheet.width, height: sheet.height, 'clip-path': `url(#${uid}-${id})` }, image);
      parts[id] = wrapper;
    }
    const effects = el('g', { 'data-group': 'face-effects' }, head);
    const heart = el('path', { d: 'M169 89C162 82 155 91 169 100C183 91 176 82 169 89Z', fill: '#c88d9e', opacity: 0 }, effects);
    const tears = el('path', { d: 'M158 102Q154 110 158 113Q162 110 158 102M181 102Q177 110 181 113Q185 110 181 102', fill: '#92c6d8', opacity: 0 }, effects);
    const spiral = el('path', { d: 'M169 93c-2-3-6 1-3 4s9 0 7-5-11-6-13 0', fill: 'none', stroke: '#81738a', 'stroke-width': 1.1, opacity: 0 }, effects);
    mounted = parent;
    nodes = { ...groups, parts, heart, tears, spiral };
  }

  function draw(parent, _face, frame) {
    if (mounted !== parent) mount(parent);
    const p = poseOf(frame, outfit);
    const dt = lastT === null ? 1 / 60 : clamp((Number(frame.t) || 0) - lastT, 0, .05);
    lastT = Number(frame.t) || 0;
    const k = 1 - Math.exp(-dt * 10);
    hair += (p.hair - hair) * k;
    ornament += (p.ornament - ornament) * k;
    const show = (id, visible) => nodes.parts[id].setAttribute('opacity', visible ? '1' : '0');
    const rotate = (id, angle, x, y) => nodes.parts[id].setAttribute('transform', `rotate(${angle} ${x} ${y})`);
    const [cx, cy] = shapeCompensation(parent.getAttribute('transform'), frame.facing ?? 1);
    const pivotY = p.mode === 'drag' ? 36 : 256;
    shape = { x: cx, y: cy, pivot: pivotY };
    nodes.root.setAttribute('transform', `translate(128 ${pivotY}) scale(${cx} ${cy}) translate(-128 ${-pivotY})`);
    nodes.root.setAttribute('data-outfit', outfit);
    nodes.root.setAttribute('data-mode', p.mode);
    nodes.root.setAttribute('data-expression', p.face);
    nodes.head.setAttribute('transform', `translate(${p.headX} ${p.headY}) rotate(${p.headAngle} 128 118)`);
    nodes.back.setAttribute('transform', nodes.head.getAttribute('transform'));
    nodes.torso.setAttribute('transform', `translate(0 ${p.bodyY})`);
    rotate('hairBack', hair, 128, 29);
    rotate('fringe', hair * .25, 128, 28);
    rotate('leftArm', p.leftArm, 110, 128);
    rotate('rightArm', p.rightArm, 147, 128);
    // Rotate around the sole: a planted foot stays on the ground and never swings behind the skirt.
    rotate('leftLeg', p.leftLeg, 119, 256);
    rotate('rightLeg', p.rightLeg, 139, 256);
    rotate('ribbonLeft', ornament, 82, 108);
    rotate('ribbonRight', -ornament, 173, 108);
    rotate('flowerLeft', ornament * .22, 75, 39);
    rotate('flowerRight', -ornament * .22, 181, 39);
    show('flowerLeft', outfit === 'sunflowers');
    show('flowerRight', outfit === 'sunflowers');
    show('hat', outfit === 'sunhat');
    show('stars', outfit === 'sunhat');
    nodes.parts.stars.setAttribute('opacity', outfit === 'sunhat' ? String(p.sparkle) : '0');
    const eye = p.blink > .55 ? 'closed' : p.eye;
    for (const id of ['open', 'closed', 'half', 'wide']) show(`eye-${id}`, eye === id);
    for (const id of ['neutral', 'happy', 'talk', 'worried']) show(`mouth-${id}`, p.mouth === id);
    nodes.heart.setAttribute('opacity', p.face === 'love' ? '.9' : '0');
    nodes.tears.setAttribute('opacity', p.face === 'cry' ? '.8' : '0');
    nodes.spiral.setAttribute('opacity', p.face === 'dizzy' ? '.9' : '0');
  }

  return {
    draw,
    setScheme(id) { outfit = outfitOf(id); },
    get scheme() { return `default-${outfit}`; },
    colors: { z: '#bda768' },
    gestures: ['nod', 'shake'],
    // Native windows crop to extent; include the same compensation used to draw the body.
    get extent() { return [...project(30, -18), ...project(226, 260)]; },
    get hits() { return [[128, 67, 62], [128, 165, 39], [128, 227, 25]].map(([x, y, r]) => [...project(x, y), r * Math.max(shape.x, shape.y)]); },
    get anchors() { return { gaze: project(163, 89), tear: project(153, 104), tears: [project(153, 104), project(176, 104)], z: project(190, 12), hearts: [project(80, 26)[0], project(184, 26)[0], project(80, 26)[1]], bubble: project(128, -7) }; },
    reset() { lastT = null; hair = 0; ornament = 0; shape = { x: 1, y: 1, pivot: 256 }; },
    dispose() { nodes.root?.remove(); mounted = null; nodes = {}; lastT = null; },
  };
}

export async function createXiaoxiaoqingBody(base, opts) {
  return opts.kit.createBody(opts.host, { figure: await createXiaoxiaoqingFigure(base, opts) });
}
