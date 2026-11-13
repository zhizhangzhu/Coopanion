import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
const require = createRequire(import.meta.url);
const { createVisibility } = require('../packages/cortico-world-desktop-pet/host/visibility.cjs');

function windowFixture() {
  const changes = [];
  const win = { visible: false, isDestroyed: () => false, isVisible() { return this.visible; },
    showInactive() { this.visible = true; changes.push('show'); },
    hide() { this.visible = false; changes.push('hide'); } };
  return { win, changes, visibility: createVisibility(() => win) };
}

describe('pet window visibility', () => {
  it('restores the same window immediately through repeated hide/show cycles', () => {
    const { win, changes, visibility: v } = windowFixture();
    v.ready();
    for (let i = 0; i < 20; i++) {
      v.hide(); expect(win.isVisible()).toBe(false);
      v.show(); expect(win.isVisible()).toBe(true);
      v.show();
    }
    expect(changes).toHaveLength(41);
  });
  it('uses the last request during startup and never reveals after a pending hide', () => {
    const { win, visibility: v } = windowFixture();
    v.show(); v.hide(); v.ready(); expect(win.visible).toBe(false);
    v.show(); expect(win.visible).toBe(true);
    v.loading(); v.hide(); v.show(); v.hide(); v.ready(); expect(win.visible).toBe(false);
  });
  it('keeps an explicit show visible through the current fullscreen and resumes the rule next time', () => {
    const { win, visibility: v } = windowFixture();
    v.ready(); v.fullscreen(true); expect(win.visible).toBe(false);
    v.show();
    for (let i = 0; i < 10; i++) { v.fullscreen(true); expect(win.visible).toBe(true); }
    v.fullscreen(false); v.fullscreen(true); expect(win.visible).toBe(false);
    v.fullscreen(false); expect(win.visible).toBe(true);
  });
  it('never undoes a manual hide when fullscreen ends or a setting is disabled', () => {
    const { win, visibility: v } = windowFixture();
    v.ready(); v.fullscreen(true); v.hide(); v.fullscreen(false); expect(win.visible).toBe(false);
    v.show(); v.hide(); v.fullscreen(false); expect(win.visible).toBe(false);
  });
});
