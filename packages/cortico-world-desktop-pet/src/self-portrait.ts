/** Static, rendered body references; never desktop or window screenshots. */
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { createHash } from 'node:crypto';
import type { FigurePack } from './packs.ts';
export interface SelfPortrait {
  mime: 'image/png'; base64: string; sha256: string; width: number; height: number;
  figure_id: string; figure_version: string; scheme: string;
}
const MAX_BYTES = 160 * 1024;
export class PortraitCache {
  private cached: { key: string; value: SelfPortrait } | null = null;
  read(pack: FigurePack | null, scheme: string): SelfPortrait | null {
    const picks=scheme.split('-'),preset=pack?.manifest.presets.find(p=>p.id===scheme) ?? pack?.manifest.presets.find(p=>pack.manifest.axes.every((a,i)=>p.pick[a.id]===picks[i]));
    const file = preset ? pack?.manifest.portraits?.[preset.id] : undefined;
    if (!pack || !file) return null;
    try {
      const root=realpathSync(pack.dir), path=realpathSync(join(root,file));
      if (!path.startsWith(root+sep)) return null;
      const stat=statSync(path);
      if (!stat.isFile() || stat.size > MAX_BYTES) return null;
      const key=JSON.stringify([path,stat.mtimeMs,stat.size,pack.id,pack.manifest.version,scheme]);
      if (this.cached?.key===key) return this.cached.value;
      const bytes=readFileSync(path);
      if (bytes.length>MAX_BYTES || bytes.length<33 || !bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || bytes.toString('ascii',12,16)!=='IHDR') return null;
      const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
      if (!width || !height || width>512 || height>512) return null;
      const value: SelfPortrait={mime:'image/png',base64:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex'),width,height,figure_id:pack.id,figure_version:pack.manifest.version,scheme};
      this.cached={key,value};return value;
    } catch { return null; }
  }
}
