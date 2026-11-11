/** Direction-specific clean face plates; eye features and headwear are separate layers. */
export function mountPortraits({ el, defs, head, back, sheets, portraits, uid }) {
  const entries = {};
  let active = null;
  for (const [direction, spec] of Object.entries(portraits)) {
    const sheet = sheets[spec.atlas], id = `${uid}-${direction}`;
    const [ox, oy] = spec.origin, s = spec.scale;
    // The shared body mirrors its parent. Pre-reflect the independently drawn left plate.
    const matrix = spec.mirror ? `matrix(${-s} 0 0 ${s} ${256 - ox} ${oy})` : `matrix(${s} 0 0 ${s} ${ox} ${oy})`;
    const world = ([x, y]) => [spec.mirror ? 256 - ox - x * s : ox + x * s, oy + y * s];
    const tile = el('clipPath', { id: `${id}-tile`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: spec.head }, tile);
    const frontClip = el('clipPath', { id: `${id}-front`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: 0, y: 0, width: sheet.width, height: spec.jaw }, frontClip);
    const [nx, ny, nw, nh] = spec.neck;
    const backClip = el('clipPath', { id: `${id}-back`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: `M0 ${spec.jaw}H${sheet.width}V${spec.bottom}H0Z M${nx} ${spec.jaw}H${nx + nw}V${ny + nh}H${nx}Z`, 'clip-rule': 'evenodd' }, backClip);
    const neckClip = el('clipPath', { id: `${id}-neck`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: nx, y: spec.jaw, width: nw, height: ny + nh - spec.jaw }, neckClip);
    const visibleEye = el('clipPath', { id: `${id}-visible-eye`, clipPathUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: spec.eye, transform: matrix }, visibleEye);
    const paint = (container, clip, attrs) => {
      const wrapper = el('g', { transform: matrix, ...attrs }, container);
      const shape = el('g', { 'clip-path': `url(#${id}-tile)` }, wrapper);
      el('image', { href: sheet.url, width: sheet.width, height: sheet.height, 'clip-path': `url(#${clip})` }, shape);
      return wrapper;
    };
    const hair = paint(back, `${id}-back`, { 'data-portrait-back': direction });
    const neck = paint(back, `${id}-neck`, { 'data-portrait-neck': direction });
    const front = paint(head, `${id}-front`, { 'data-portrait': direction });
    entries[direction] = { front, hair, neck, world, spec, visibleEye: `url(#${id}-visible-eye)` };
  }
  return {
    update(_outfit, pose, facing) {
      active = entries[facing < 0 ? 'left' : 'right'];
      for (const entry of Object.values(entries)) for (const part of [entry.front, entry.hair, entry.neck]) part.setAttribute('opacity', entry === active ? '1' : '0');
      return { eye: active.world(active.spec.gaze), mouth: active.world(active.spec.mouthAnchor), eyeScale: active.spec.eyeScale, clip: active.visibleEye };
    },
    bounds() {
      const points = [active.world(active.spec.bounds.slice(0, 2)), active.world(active.spec.bounds.slice(2))];
      return [Math.min(points[0][0], points[1][0]), points[0][1], Math.max(points[0][0], points[1][0]), points[1][1]];
    },
  };
}
