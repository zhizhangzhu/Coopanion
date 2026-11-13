import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { filesFromZip, PackImporter } from '../src/pack-import.ts';
import { BUILTIN_PACKS, scanPacks } from '../src/packs.ts';

it('imports the complete layered figure on an API 2 client with the original built-in figures', async () => {
  const source = fileURLToPath(new URL('../web/xiaoxiaoqing/', import.meta.url));
  const files = Object.fromEntries(readdirSync(source).map(name => ['xiaoxiaoqing/' + name, new Uint8Array(readFileSync(join(source, name)))]));
  const zip = zipSync(files, { level: 1 });
  const parsed = filesFromZip(zip);
  if (typeof parsed === 'string') throw new Error(parsed);
  const dir = mkdtempSync(join(tmpdir(), 'xiaoxiaoqing-import-'));
  const originalBuiltins = BUILTIN_PACKS.filter(p => !p.base.includes('/xiaoxiaoqing/'));
  const packs = () => scanPacks(originalBuiltins, [dir]).packs;
  const importer = new PackImporter({ packDir: () => dir, packs });
  try {
    const staged = await importer.stage(parsed, false);
    if ('error' in staged) throw new Error(staged.error);
    expect(staged.problems).toEqual([]);
    expect(staged.packs.map(p => p.id)).toEqual(['xiaoxiaoqing']);
    expect(await importer.install(staged.token, ['xiaoxiaoqing'])).toEqual({ installed: ['xiaoxiaoqing'] });
    expect(packs().map(p => [p.id, p.builtin])).toEqual([['coo', true], ['whale', true], ['xiaoxiaoqing', false]]);
    const installed = packs().find(p => p.id === 'xiaoxiaoqing')!;
    expect(installed.manifest.axes.map(a => a.options.length)).toEqual([1, 3, 2]);
    expect(readFileSync(join(installed.dir, 'head-atlas.png')).equals(readFileSync(join(source, 'head-atlas.png')))).toBe(true);
    for(const image of Object.values(installed.manifest.portraits??{}))expect(readFileSync(join(installed.dir,image))).toEqual(readFileSync(join(source,image)));
    const manifest = JSON.parse(readFileSync(join(installed.dir, 'figure.json'), 'utf8'));
    writeFileSync(join(installed.dir, 'figure.json'), JSON.stringify({ ...manifest, version: '1.0.0' }));
    const update = await importer.stage(parsed, false);
    if ('error' in update) throw new Error(update.error);
    expect(update.problems).toEqual([]);
    expect(update.packs[0].installed).toBe('1.0.0');
    expect(await importer.install(update.token, ['xiaoxiaoqing'])).toEqual({ conflicts: ['xiaoxiaoqing'] });
    expect(await importer.install(update.token, ['xiaoxiaoqing'], ['xiaoxiaoqing'])).toEqual({ installed: ['xiaoxiaoqing'] });
    expect(packs().filter(p => p.id === 'xiaoxiaoqing')).toHaveLength(1);
    expect(packs().find(p => p.id === 'xiaoxiaoqing')!.manifest.version).toBe(manifest.version);
    for (const file of ['master-clean.png', 'master-reference.png', 'far-arm.png', 'sunhat-left-bow.png', 'stool-seated-lower.png', 'green-stool.png', 'geometry.js']) expect(readFileSync(join(installed.dir, file)).equals(readFileSync(join(source, file))), file).toBe(true);
    for (const file of ['body-atlas.png', 'seated.png', 'portrait-sunhat.png', 'directional-heads.png']) expect(readdirSync(installed.dir)).not.toContain(file);
    expect(packs().find(p => p.id === 'xiaoxiaoqing')!.manifest.vocab.some(v => v.id === 'pitiful')).toBe(true);
  } finally {
    await importer.cancel();
    rmSync(dir, { recursive: true, force: true });
  }
});
