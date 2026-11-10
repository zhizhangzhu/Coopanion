import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { createXiaoxiaoqingFigure, createXiaoxiaoqingBody, outfitOf, poseOf, shapeCompensation } from '../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/figure.js';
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
  it('has one colour and two outfits without altering existing pack IDs', () => {
    expect(manifest.id).toBe('xiaoxiaoqing');
    expect(manifest.axes.map(a => a.options.map(o => o.id))).toEqual([['default'], ['sunflowers', 'sunhat']]);
    for (const a of manifest.axes) for (const o of a.options) expect(existsSync(new URL(o.thumb, base))).toBe(true);
    expect(outfitOf('default-sunhat')).toBe('sunhat');
    expect(outfitOf('missing')).toBe('sunflowers');
    expect(manifest.vocab.map(v => v.id)).toEqual([...kit.KIT_EXPRESSIONS, ...kit.KIT_MOTIONS]);
  });

  it('keeps both feet on the ground, arms moving independently and sleep/talk distinct', () => {
    const walk = poseOf({ mode: 'walk', t: .1 });
    expect(walk.leftLeg).toBe(-walk.rightLeg);
    expect(walk.leftArm).toBe(-walk.rightArm);
    expect(poseOf({ face: 'sleep' }).eye).toBe('closed');
    expect(poseOf({ face: 'neutral', talk: 1, t: 1 }).mouth).not.toBe('neutral');
    expect(poseOf({ gesture: { kind: 'wave', k: .5 } }).rightArm).not.toBe(0);
  });

  it('preserves every cropped part aspect ratio and keeps seated boots below the hem', () => {
    for (const part of Object.values(model.parts)) {
      expect(part.box[2] / part.box[3]).toBeCloseTo(part.source[2] / part.source[3], 3);
    }
    const hem = model.parts.body.box[1] + model.parts.body.box[3];
    for (const mode of ['sit', 'sleep', 'wake', 'land']) for (const sit of [0, .2, .6, 1]) {
      const pose = poseOf({ mode, sit, t: 5 });
      expect(pose.leftLeg).toBe(0);
      expect(Math.abs(pose.rightLeg)).toBe(0);
      for (const id of ['leftLeg', 'rightLeg']) {
        const [, y, , h] = model.parts[id].box;
        expect(y + h - (hem + pose.bodyY)).toBeGreaterThan(30);
      }
    }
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
    expect(g.querySelectorAll('clipPath').length).toBe(Object.keys(model.parts).length);
    expect(g.querySelector('[data-part="hat"]').getAttribute('opacity')).toBe('0');
    figure.setScheme('default-sunhat');
    figure.draw(g, {}, { t: 1, face: 'happy', blink: 1 });
    expect(g.querySelector('[data-part="hat"]').getAttribute('opacity')).toBe('1');
    expect(g.querySelector('[data-part="flowerLeft"]').getAttribute('opacity')).toBe('0');
    expect(g.querySelector('[data-part="eye-closed"]').getAttribute('opacity')).toBe('1');
    // A landing spring changes the native window crop together with the drawn silhouette.
    g.setAttribute('transform', 'scale(1.315 0.55)');
    figure.draw(g, {}, { t: 2, mode: 'land', facing: 1 });
    const [cx, cy] = shapeCompensation(g.getAttribute('transform'));
    expect(figure.extent).toEqual([128 + (30 - 128) * cx, 256 + (-18 - 256) * cy, 128 + (226 - 128) * cx, 256 + 4 * cy]);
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
    // Real transitions settle into both seated modes with both boots visible below the hem.
    for (const mode of ['sit', 'sleep', 'stand', 'sit', 'sleep', 'stand']) {
      body.do(mode);
      for (let i = 0; i < 180; i++) {
        body.step(1 / 60);
        for (const id of ['leftLeg', 'rightLeg']) {
          const leg = document.querySelector(`[data-part="${id}"]`);
          expect(leg.getAttribute('transform')).toBe(`rotate(0 ${id === 'leftLeg' ? 119 : 139} 256)`);
          expect(leg.getAttribute('opacity')).not.toBe('0');
        }
      }
    }
    const point = body.layout().hit[0];
    body.pointer('down', { ...point, t: 100 });
    body.pointer('up', { ...point, t: 150 });
    expect(events).toContainEqual({ kind: 'touch', detail: expect.objectContaining({ kind: 'poke' }) });
    body.pointer('down', { ...point, t: 300 });
    body.pointer('move', { x: point.x + 20, y: point.y - 40, t: 350 });
    body.step(1 / 60);
    expect(body.layout().mode).toBe('drag');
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
