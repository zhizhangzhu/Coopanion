import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WindowHost } from '../src/window-host.ts';
import { FakeHost } from './helpers/fake-host.ts';

const hosts: WindowHost[] = [], dirs: string[] = [];
afterEach(async () => { for (const h of hosts.splice(0)) await h.stop(); for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

it('shows a hidden host over its parent channel without restarting or waiting for a renderer', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pet-visibility-')); dirs.push(dir);
  const file = join(dir, 'visibility');
  const host = new WindowHost(new FakeHost().log); hosts.push(host);
  const command = { command: process.execPath, source: 'test', args: ['-e', `
    const fs = require('node:fs');
    process.on('message', msg => { if(msg.type === 'desktop-pet:visibility') fs.appendFileSync(process.argv[1], JSON.stringify({pid:process.pid,visible:msg.visible})+'\\n'); });
    fs.writeFileSync(process.argv[1], JSON.stringify({pid:process.pid,visible:true})+'\\n');
    setInterval(()=>{},1000);`, file] };
  host.start(command);
  const pid = host.state().pid;
  const lines = () => { try { return readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line)); } catch { return []; } };
  await expect.poll(() => lines().length).toBe(1);
  for (let i = 0; i < 5; i++) { expect(host.setVisible(false)).toBe(true); host.start(command); }
  await expect.poll(() => lines().length).toBe(11);
  expect(lines().every(item => item.pid === pid)).toBe(true);
  expect(lines().map(item => item.visible)).toEqual([true, false, true, false, true, false, true, false, true, false, true]);
  expect(host.state().pid).toBe(pid);
  await host.stop();
  expect(host.setVisible(true)).toBe(false);
});
