import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { createXiaoxiaoqingFigure, createXiaoxiaoqingBody, outfitOf, appearanceOf, schemeOf, poseOf, faceOf, shapeCompensation, legTransform } from '../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/figure.js';
import * as kit from '../packages/cortico-world-desktop-pet/web/kit/body.js';

const base = new URL('../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/', import.meta.url);
const model = JSON.parse(readFileSync(new URL('model.json', base)));
const manifest = JSON.parse(readFileSync(new URL('figure.json', base)));
const options = () => ({ model, scheme: 'default-sunflowers', asset: p => new URL(p, base), loadImage: async url => {
  const buffer = readFileSync(url);
  expect(buffer.subarray(1, 4).toString()).toBe('PNG');
  return { naturalWidth: buffer.readUInt32BE(16), naturalHeight: buffer.readUInt32BE(20) };
} });

describe('Xiaoxiaoqing layered figure', () => {
  it('has one colour with independent headwear and stars without altering existing pack IDs', () => {
    expect(manifest.id).toBe('xiaoxiaoqing');
    expect(manifest.axes.map(a => a.options.map(o => o.id))).toEqual([['default'], ['sunflowers', 'sunhat', 'none'], ['none', 'stars']]);
    for (const a of manifest.axes) for (const o of a.options) expect(existsSync(new URL(o.thumb, base))).toBe(true);
    expect(outfitOf('default-sunhat')).toBe('sunhat');
    expect(outfitOf('missing')).toBe('sunflowers');
    expect(manifest.vocab.map(v => v.id)).toEqual([...kit.KIT_EXPRESSIONS, 'pitiful', ...kit.KIT_MOTIONS]);
  });

  it('keeps both feet on the ground, arms moving independently and sleep/talk distinct', () => {
    const walk = poseOf({ mode: 'walk', t: .1 });
    expect(walk.leftLeg).toBe(-walk.rightLeg);
    expect(walk.leftArm).toBe(-walk.rightArm);
    expect(poseOf({ face: 'sleep' }).eye).toBe('sleep');
    expect(poseOf({ face: 'neutral', talk: 1, t: 1 }).mouth).not.toBe('neutral');
    expect(poseOf({ gesture: { kind: 'wave', k: .5 } }).rightArm).not.toBe(0);
  });

  it('preserves artwork proportions and lowers the hips to a dedicated floor-seated drawing', () => {
    for (const part of Object.values(model.parts)) {
      expect(part.box[2] / part.box[3]).toBeCloseTo(part.source[2] / part.source[3], 3);
    }
    const seated = poseOf({ mode: 'sit', sit: 1 });
    expect(seated.bodyY).toBeGreaterThan(50);
    const [, y, width, height] = model.parts.seatedBody.box;
    expect(y + height + seated.bodyY).toBeCloseTo(256, 0);
    expect(width / height).toBeGreaterThan(1.1);
    expect(poseOf({ mode: 'sit', sit: 1, gesture: { kind: 'wave', k: .5 } }).rightArm).toBeLessThan(-90);
    expect(poseOf({ mode: 'stand', sit: 0 }).seated).toBe(0);
  });

  it('shares the exact head, skin and facial anchors across all accessory combinations', async () => {
    const doc = new JSDOM('<svg><g></g></svg>').window.document;
    const g = doc.querySelector('g');
    const figure = await createXiaoxiaoqingFigure(base, options());
    const originals = new Map();
    for (const facing of [1, -1]) for (const preset of manifest.presets) {
      const appearance = appearanceOf(preset.id), direction = facing < 0 ? 'left' : 'right';
      expect(schemeOf(appearance)).toBe(preset.id);
      expect(appearance).toEqual({ headwear: preset.pick.headwear, stars: preset.pick.stars === 'stars' });
      expect(appearanceOf(manifest.axes.map(a => preset.pick[a.id]).join('-'))).toEqual(appearance);
      figure.setScheme(preset.id);
      figure.draw(g, {}, { t: 0, face: 'neutral', facing });
      const portrait = g.querySelector(`[data-portrait="${direction}"]`);
      if (originals.has(direction)) expect(portrait).toBe(originals.get(direction));
      originals.set(direction, portrait);
      expect(g.querySelectorAll('[data-portrait][opacity="1"]')).toHaveLength(1);
      expect(portrait.querySelector('image').getAttribute('href')).toContain('directional-heads.png');
      expect(g.querySelector('mask')).toBeNull();
      expect(g.querySelector('[data-part="hat"]').getAttribute('opacity')).toBe(appearance.headwear === 'sunhat' ? '1' : '0');
      expect(g.querySelector('[data-part="flowerLeft"]').getAttribute('opacity')).toBe(appearance.headwear === 'sunflowers' ? '1' : '0');
      expect(Number(g.querySelector('[data-part="stars"]').getAttribute('opacity')) > 0).toBe(appearance.stars);
      const spec = model.portraits[direction];
      const world = ([x,y]) => [spec.mirror ? 256-spec.origin[0]-x*spec.scale : spec.origin[0]+x*spec.scale, spec.origin[1]+y*spec.scale];
      world(spec.gaze).forEach((v,i) => expect(figure.anchors.gaze[i]).toBeCloseTo(v, 9));
      for (const face of [...kit.KIT_EXPRESSIONS, 'dragged', 'pitiful']) {
        figure.draw(g, {}, { t: 0, face, facing });
        expect(g.querySelector('[data-mouth-layer] image')).toBeNull();
        expect(g.querySelector('[data-mouth-layer]').getAttribute('transform')).toBe(`translate(${world(spec.mouthAnchor).join(' ')})`);
      }
      const window = g.querySelector('[data-group="eye-clipping"]');
      expect(window.getAttribute('transform')).toBeNull();
      expect(g.querySelector('[data-group="eye-sprites"]').getAttribute('clip-path')).toBeNull();
      expect(window.getAttribute('clip-path')).toContain(direction+'-visible-eye');
      const clip = doc.getElementById(window.getAttribute('clip-path').slice(5, -1));
      expect(clip.children.length).toBeGreaterThan(0);
      for (const child of clip.children) expect(['path', 'rect', 'circle', 'ellipse']).toContain(child.tagName);
    }
    figure.dispose();
  });

  it('keeps the near shoulder hinge behind the torso while its sleeve shares the same rotation', async () => {
    const doc = new JSDOM('<svg><g></g></svg>').window.document;
    const g = doc.querySelector('g');
    const figure = await createXiaoxiaoqingFigure(base, options());
    for (const frame of [{}, { mode: 'drag', face: 'dragged', t: .4, swing: 30 }, { gesture: { kind: 'wave', k: .5 }, t: 1 }]) {
      figure.draw(g, {}, frame);
      const underlay = g.querySelector('[data-shoulder="leftArm"]'), sleeve = g.querySelector('[data-part="leftArm"]');
      expect(underlay.getAttribute('transform')).toBe(sleeve.getAttribute('transform'));
      const torso = g.querySelector('[data-group="torso"]');
      expect(Array.from(torso.parentElement.children).indexOf(underlay.parentElement)).toBeLessThan(Array.from(torso.parentElement.children).indexOf(torso));
      expect(Array.from(torso.parentElement.children).indexOf(sleeve.parentElement)).toBeGreaterThan(Array.from(torso.parentElement.children).indexOf(torso));
      expect(g.querySelectorAll('[data-portrait-neck][opacity="1"]')).toHaveLength(1);
      expect(g.querySelector('[data-portrait-neck][opacity="1"]').parentElement.dataset.group).toBe('back');
    }
    figure.dispose();
  });

  it('swings legs from the hips and keeps both soles level throughout a walk cycle', () => {
    for (let phase = 0; phase < 40; phase++) {
      const pose = poseOf({ mode: 'walk', t: phase / 40 });
      for (const [id, angle, lift] of [['leftLeg', pose.leftLeg, pose.leftFootY], ['rightLeg', pose.rightLeg, pose.rightFootY]]) {
        const part = model.parts[id], leg = legTransform(part, angle, lift, true);
        expect(part.pivot[1]).toBe(part.box[1]);
        expect(angle + leg.bootAngle).toBeCloseTo(0, 9);
        const [hx, hy] = part.pivot, [ax, ay] = part.ankle;
        const r = angle * Math.PI / 180;
        const soleY = leg.y + hy + (ax - hx) * Math.sin(r) + (ay - hy) * Math.cos(r) + part.sole[1] - ay;
        expect(soleY).toBeCloseTo(256 + lift, 9);
        expect(soleY).toBeLessThanOrEqual(256);
      }
    }
  });

  it('points the held squeezed eyelid inward toward the nose, including when mirrored', async () => {
    const doc = new JSDOM('<svg><g></g></svg>').window.document;
    const g = doc.querySelector('g');
    const figure = await createXiaoxiaoqingFigure(base, options());
    for (const facing of [-1, 1]) {
      figure.draw(g, {}, { face: 'dragged', mode: 'drag', facing, t: 0 });
      const lid = g.querySelector('[data-fx="squeezed"]');
      const points = lid.getAttribute('d').match(/-?\d+/g).map(Number);
      const [outer, tip] = [points[0] * facing, points[2] * facing];
      expect((outer - tip) * facing).toBeGreaterThan(0);
      expect(lid.getAttribute('opacity')).toBe('1');
    }
    figure.dispose();
  });

  it('connects each approved neck across the jaw and both standing and seated collars', () => {
    for (const spec of Object.values(model.portraits)) {
      const neckX = spec.origin[0] + (spec.neck[0] + spec.neck[2]/2)*spec.scale;
      expect(spec.mirror ? 256-neckX : neckX).toBeCloseTo(model.collar.cx, 0);
      const neckTop = spec.origin[1] + spec.neck[1] * spec.scale;
      const neckBottom = neckTop + spec.neck[3] * spec.scale;
      const jaw = spec.origin[1] + spec.jaw * spec.scale;
      expect(neckTop).toBeLessThan(jaw);
      for (const id of ['body', 'seatedBody']) {
        const collar = model.parts[id].box[1];
        expect(jaw).toBeLessThan(collar);
        expect(neckBottom).toBeGreaterThan(collar);
      }
    }
  });

  it('paints all shared-body face semantics, including interaction-only states', () => {
    const signatures = new Set();
    for (const name of kit.KIT_EXPRESSIONS) {
      const fc = kit.FACES[name].f(1, { drowse: 0, modeT: 1 });
      const f = faceOf({ face: name, t: 1, look: [0, 0] }, fc);
      signatures.add(JSON.stringify({ ...f, face: undefined }));
      if (fc.sweat) expect(f.sweat).toBe(true);
      if (fc.blush) expect(f.blush).toBe(fc.blush);
      if (fc.think) expect(f.think).toBe(true);
    }
    expect(signatures.size).toBe(kit.KIT_EXPRESSIONS.length);
    expect(faceOf({ face: 'dragged' }, kit.FACES.dragged.f(1))).toMatchObject({ eye: 'squeezed', mouth: 'talk', sweat: true });
    expect(faceOf({ face: 'dizzy' }, kit.FACES.dizzy.f(1))).toMatchObject({ eye: 'spiral', orbit: true });
    expect(faceOf({ face: 'sleep' }, kit.FACES.sleep.f(1)).eye).not.toBe(faceOf({ face: 'happy' }, kit.FACES.happy.f(1)).eye);
    expect(faceOf({ face: 'love' }, kit.FACES.love.f(1)).eye).toBe('heart');
    expect(faceOf({ face: 'cry' }, kit.FACES.cry.f(1)).streams).toBe(true);
  });

  it('flails while held, follows swing inertia, then changes pose in flight and on landing', () => {
    const a = poseOf({ mode: 'drag', face: 'dragged', t: .2, swing: -25 }, 'sunflowers', kit.FACES.dragged.f(.2));
    const b = poseOf({ mode: 'drag', face: 'dragged', t: .4, swing: 25 }, 'sunflowers', kit.FACES.dragged.f(.4));
    expect(Math.abs(a.leftArm - b.leftArm)).toBeGreaterThan(5);
    expect(Math.abs(a.rightLeg - b.rightLeg)).toBeGreaterThan(1);
    expect(a.hair).toBeLessThan(b.hair);
    expect(a.headAngle).toBeLessThan(b.headAngle);
    const fall = poseOf({ mode: 'air', face: 'surprised', t: .4 });
    expect(fall.eye).toBe('wide');
    expect(Math.abs(fall.leftArm)).toBeGreaterThan(20);
    expect(poseOf({ mode: 'land', face: 'happy', sit: .3, t: 1 }).bodyY).toBeGreaterThan(0);
    const run = poseOf({ mode: 'run', t: 1 });
    expect(run.leftArm).toBeGreaterThan(25);
    expect(run.rightArm).toBeGreaterThan(25);
    expect(poseOf({ mode: 'dance', modeT: .3 }).leftArm).not.toBe(poseOf({ mode: 'dance', modeT: .8 }).leftArm);
    const step = poseOf({ mode: 'dance', legs: [[104, 212, 109, 231], [150, 212, 145, 241]] });
    expect(step.leftFootY).toBeLessThan(step.rightFootY);
    expect(step.leftLeg).not.toBe(step.rightLeg);
  });

  it('cancels elastic flattening while preserving turns and mirrors', () => {
    for (const spring of [-.35, 0, .24, .45]) for (const facing of [-1, -.4, .4, 1]) {
      const x = 1 + spring * .7, y = 1 - spring;
      const correction = shapeCompensation(`translate(400 500) scale(${x * facing} ${y}) translate(-128 -256)`, facing);
      expect(x * correction[0]).toBeCloseTo(y * correction[1], 6);
      expect(Math.sign(x * facing * correction[0])).toBe(Math.sign(facing));
    }
    expect(shapeCompensation('scale(0 1)', 0)).toEqual([1, 1]);
  });

  it('renders bounded atlas crops, switches accessories, resets and disposes its DOM', async () => {
    const doc = new JSDOM('<svg><g></g></svg>').window.document;
    const g = doc.querySelector('g');
    const figure = await createXiaoxiaoqingFigure(base, options());
    figure.draw(g, {}, { t: 0, face: 'neutral' });
    expect(g.querySelectorAll('[data-part]').length).toBe(Object.keys(model.parts).length);
    expect(g.querySelectorAll('clipPath').length).toBeGreaterThan(Object.keys(model.parts).length);
    expect(g.querySelector('[data-part="hat"]').getAttribute('opacity')).toBe('0');
    figure.setScheme('default-sunhat');
    figure.draw(g, {}, { t: 1, face: 'happy', blink: 1 });
    expect(g.querySelectorAll('[data-portrait][opacity="1"]')).toHaveLength(1);
    expect(g.querySelector('[data-part="flowerLeft"]').getAttribute('opacity')).toBe('0');
    expect(g.querySelector('[data-part="eye-closed"]').getAttribute('opacity')).toBe('1');
    // A landing spring changes the native window crop together with the drawn silhouette.
    g.setAttribute('transform', 'scale(1.315 0.55)');
    figure.draw(g, {}, { t: 2, mode: 'land', facing: 1 });
    const [cx, cy] = shapeCompensation(g.getAttribute('transform'));
    expect(figure.extent[1]).toBeLessThan(-30);
    expect(figure.extent[3]).toBeGreaterThanOrEqual(256);
    for (const id of ['leftLeg', 'rightLeg']) {
      const [x, y, w, h] = model.parts[id].box;
      expect(128 + (x - 128) * cx).toBeGreaterThan(figure.extent[0]);
      expect(128 + (x + w - 128) * cx).toBeLessThan(figure.extent[2]);
      expect(256 + (y + h - 256) * cy).toBeLessThan(figure.extent[3]);
    }
    figure.reset();
    figure.dispose();
    expect(g.children.length).toBe(0);
    figure.draw(g, {}, { t: 0 });
    expect(g.querySelector('[data-figure]').getAttribute('data-outfit')).toBe('sunhat');
    figure.dispose();
  });

  it('uses the real shared body for every expression, motion and walk receipt', async () => {
    const dom = new JSDOM('<!doctype html><div id="root"></div>');
    globalThis.document = dom.window.document;
    const events = [];
    const body = await createXiaoxiaoqingBody(base, { ...options(), kit, host: {
      root: document.getElementById('root'), bounds: () => ({ W: 900, H: 600, floorY: 570, S: .8 }),
      emit: (kind, detail) => events.push({ kind, detail }), sound: () => {}, start: { x: 250, facing: 1 },
    } });
    body.set({ roam: 'calm', hold: 3600 });
    body.step(1 / 60);
    // Real sit/wake interpolation swaps the lower body and restores standing legs.
    for (const mode of ['sit', 'sleep', 'stand', 'sit', 'sleep', 'stand']) {
      body.do(mode);
      for (let i = 0; i < 180; i++) {
        body.step(1 / 60);
        const seated = document.querySelector('[data-part="seatedBody"]');
        const alpha = Number(seated.getAttribute('opacity'));
        for (const id of ['leftLeg', 'rightLeg']) {
          const leg = document.querySelector(`[data-part="${id}"]`);
          expect(Number(leg.getAttribute('opacity')) + alpha).toBeCloseTo(1, 5);
        }
        expect(Number.isFinite(body.layout().box.h)).toBe(true);
      }
    }
    body.do('pitiful');
    for (let i = 0; i < 30; i++) body.step(1 / 60);
    expect(document.querySelector('[data-figure]').getAttribute('data-expression')).toBe('pitiful');
    expect(document.querySelector('[data-fx="teary"]').getAttribute('opacity')).toBe('1');
    const point = body.layout().hit[0];
    body.pointer('down', { ...point, t: 100 });
    body.pointer('up', { ...point, t: 150 });
    expect(events).toContainEqual({ kind: 'touch', detail: expect.objectContaining({ kind: 'poke' }) });
    body.pointer('down', { ...point, t: 300 });
    body.pointer('move', { x: point.x + 20, y: point.y - 40, t: 350 });
    body.step(1 / 60);
    expect(body.layout().mode).toBe('drag');
    for (let i = 0; i < 60 && document.querySelector('[data-figure]').getAttribute('data-eye') !== 'squeezed'; i++) body.step(1 / 60);
    const held = document.querySelector('[data-figure]');
    expect(held.getAttribute('data-eye')).toBe('squeezed');
    expect(held.getAttribute('data-mouth')).toBe('talk');
    expect(document.querySelector('[data-fx="sweat"]').getAttribute('opacity')).toBe('1');
    const armBefore = document.querySelector('[data-part="leftArm"]').getAttribute('transform');
    for (let i = 0; i < 24; i++) body.step(1 / 60);
    expect(document.querySelector('[data-part="leftArm"]').getAttribute('transform')).not.toBe(armBefore);
    body.pointer('up', { x: point.x + 20, y: point.y - 40, t: 700 });
    for (let i = 0; i < 240; i++) body.step(1 / 60);
    for (const word of body.words) {
      body.do(word);
      for (let i = 0; i < 180; i++) body.step(1 / 60);
      const layout = body.layout();
      expect(Number.isFinite(layout.x)).toBe(true);
      expect(Number.isFinite(layout.box.w)).toBe(true);
    }
    body.do('stand');
    for (let i = 0; i < 120; i++) body.step(1 / 60);
    expect(body.walk(500, false, 'walk-proof')).toBe(true);
    for (let i = 0; i < 1600; i++) body.step(1 / 60);
    expect(events).toContainEqual({ kind: 'arrived', detail: expect.objectContaining({ walkId: 'walk-proof' }) });
    body.dispose();
    expect(document.querySelectorAll('svg').length).toBe(0);
    dom.window.close();
  });
});
