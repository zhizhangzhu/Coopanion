import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { createXiaoxiaoqingFigure, createXiaoxiaoqingBody, outfitOf, poseOf } from '../packages/cortico-world-desktop-pet/web/xiaoxiaoqing/figure.js';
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
