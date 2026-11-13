import { mkdtempSync, rmSync, readFileSync, writeFileSync, symlinkSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readManifest, type FigurePack } from '../src/packs.ts';
import { PortraitCache } from '../src/self-portrait.ts';
const dir=fileURLToPath(new URL('../web/xiaoxiaoqing/',import.meta.url));
function pack(): FigurePack { const manifest=readManifest(dir);if(typeof manifest==='string')throw Error(manifest);return{id:manifest.id,dir,base:'/',builtin:false,manifest}; }
it('selects the exact rendered outfit, reuses unchanged bytes and resolves axis-form choices',()=>{
 const source=pack(),cache=new PortraitCache(),hashes=new Set();
 for(const preset of source.manifest.presets){
  const image=cache.read(source,preset.id)!;expect(image).not.toBeNull();expect(cache.read(source,preset.id)).toBe(image);
  expect(image.scheme).toBe(preset.id);expect(image.width).toBeLessThanOrEqual(512);expect(image.height).toBeLessThanOrEqual(512);
  expect(Buffer.from(image.base64,'base64').length).toBeLessThanOrEqual(160*1024);hashes.add(image.sha256);
  const axes=source.manifest.axes.map(a=>preset.pick[a.id]).join('-');expect(cache.read(source,axes)?.sha256).toBe(image.sha256);
 }
 expect(hashes.size).toBe(source.manifest.presets.length);
 expect(cache.read({...source,manifest:{...source.manifest,portraits:undefined}},source.manifest.presets[0]!.id)).toBeNull();
});
it('rejects manifest traversal and corrupted portrait bytes',()=>{
 const root=mkdtempSync(join(tmpdir(),'portrait-'));try{
  const source=pack();writeFileSync(join(root,'figure.json'),JSON.stringify({...source.manifest,portraits:{'default-sunflowers':'../outside.png'}}));
  expect(typeof readManifest(root)).toBe('string');
  const outside=join(root,'outside.png'),inside=join(root,'inside');mkdirSync(inside);

  const linked={...source,dir:inside,manifest:{...source.manifest,portraits:{'default-sunflowers':'reference.png'}}};
  writeFileSync(join(inside,'bad.png'),Buffer.from('not an image'));linked.manifest.portraits['default-sunflowers']='bad.png';
  expect(new PortraitCache().read(linked,'default-sunflowers')).toBeNull();
 }finally{rmSync(root,{recursive:true,force:true})}
});
it.runIf(process.platform!=='win32')('refuses linked files outside the figure directory',()=>{
 const root=mkdtempSync(join(tmpdir(),'portrait-link-'));try{
  const source=pack(),outside=join(root,'outside.png'),inside=join(root,'inside');mkdirSync(inside);
  writeFileSync(outside,readFileSync(join(dir,'portrait-default-sunflowers.png')));symlinkSync(outside,join(inside,'reference.png'));
  expect(new PortraitCache().read({...source,dir:inside,manifest:{...source.manifest,portraits:{'default-sunflowers':'reference.png'}}},'default-sunflowers')).toBeNull();
 }finally{rmSync(root,{recursive:true,force:true})}
});
