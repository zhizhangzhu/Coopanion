/** Approved appearance pixels and their expression cutouts, in the reference image's coordinates. */
export function mountPortraits({ el, defs, head, back, torso, sheets, portraits, uid }) {
  const entries = {};
  for (const [outfit, spec] of Object.entries(portraits)) {
    const sheet = sheets[spec.atlas], id = `${uid}-${outfit}`;
    const matrix = `translate(${spec.origin.join(' ')}) scale(${spec.scale})`;
    const world = ([x, y]) => [spec.origin[0] + x * spec.scale, spec.origin[1] + y * spec.scale];
    const headClip = el('clipPath', { id: `${id}-head`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: spec.head }, headClip);
    const frontClip = el('clipPath', { id: `${id}-front`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: 0, y: 0, width: sheet.width, height: spec.jaw + 1 }, frontClip);
    const backClip = el('clipPath', { id: `${id}-back`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: 0, y: spec.jaw, width: sheet.width, height: spec.bottom - spec.jaw }, backClip);
    const visibleEye = el('clipPath', { id: `${id}-visible-eye`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: spec.eye, transform: matrix }, visibleEye);
    el('path', { d: spec.brow, transform: matrix }, visibleEye);
    const mask = el('mask', { id: `${id}-face`, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: sheet.width, height: sheet.height, style: 'mask-type:luminance' }, defs);
    el('rect', { width: sheet.width, height: sheet.height, fill: 'white' }, mask);
    const eyeHole = el('path', { d: `${spec.eye} ${spec.brow}`, fill: 'black', opacity: 0 }, mask);
    const [mx, my, mw, mh] = spec.mouth;
    const mouthHole = el('rect', { x: mx, y: my, width: mw, height: mh, rx: 6, fill: 'black', opacity: 0 }, mask);
    const gradient = el('linearGradient', { id: `${id}-skin`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    for (const [i, color] of spec.eyeColor.entries()) el('stop', { offset: i, 'stop-color': color }, gradient);

    const front = el('g', { 'data-portrait': outfit, transform: matrix }, head);
    const headShape = el('g', { 'clip-path': `url(#${id}-head)` }, front);
    const face = el('g', { 'clip-path': `url(#${id}-front)` }, headShape);
    const eyeSkin = el('path', { d: `${spec.eye} ${spec.brow}`, fill: `url(#${id}-skin)`, opacity: 0 }, face);
    const mouthSkin = el('rect', { x: mx, y: my, width: mw, height: mh, rx: 6, fill: '#ffe1d9', opacity: 0 }, face);
    const imageAttrs = { href: sheet.url, width: sheet.width, height: sheet.height };
    el('image', { ...imageAttrs, mask: `url(#${id}-face)` }, face);
    const hair = el('g', { 'data-portrait-back': outfit, transform: matrix }, back);
    const hairShape = el('g', { 'clip-path': `url(#${id}-head)` }, hair);
    el('image', { ...imageAttrs, 'clip-path': `url(#${id}-back)` }, hairShape);
    const neck = el('g', { 'data-portrait-neck': outfit, transform: matrix }, torso);
    const [nx, ny, nw, nh] = spec.neck;
    const neckClip = el('clipPath', { id: `${id}-neck`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: nx, y: ny, width: nw, height: nh }, neckClip);
    el('image', { ...imageAttrs, 'clip-path': `url(#${id}-neck)` }, neck);
    entries[outfit] = { front, hair, neck, eyeHole, mouthHole, eyeSkin, mouthSkin, world, spec, visibleEye: `url(#${id}-visible-eye)` };
  }
  return {
    update(outfit, pose) {
      for (const [id, e] of Object.entries(entries)) for (const n of [e.front, e.hair, e.neck]) n.setAttribute('opacity', id === outfit ? '1' : '0');
      const e = entries[outfit];
      const eyeChanged = pose.eye !== 'open' || pose.brow !== 'none';
      const mouthChanged = pose.mouth !== 'neutral';
      for (const n of [e.eyeHole, e.eyeSkin]) n.setAttribute('opacity', eyeChanged ? '1' : '0');
      for (const n of [e.mouthHole, e.mouthSkin]) n.setAttribute('opacity', mouthChanged ? '1' : '0');
      return { eye: e.world(e.spec.gaze), mouth: e.world(e.spec.mouthAnchor), eyeChanged, mouthChanged, clip: e.visibleEye };
    },
    bounds(outfit) {
      const e = entries[outfit];
      const [x0, y0] = e.world([outfit === 'sunhat' ? 90 : 210, outfit === 'sunhat' ? 80 : 43]);
      const [x1, y1] = e.world([outfit === 'sunhat' ? 935 : 945, e.spec.bottom]);
      return [x0, y0, x1, y1];
    },
  };
}
