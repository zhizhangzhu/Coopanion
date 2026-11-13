/** Manual visibility survives loading; an explicit show overrides fullscreen until it ends. */
function createVisibility(getWindow) {
  let ready = false, wanted = true, covered = false, override = false;
  const apply = () => {
    const win = getWindow();
    if (!ready || !win || win.isDestroyed()) return;
    const show = wanted && (!covered || override);
    if (show && !win.isVisible()) win.showInactive();
    else if (!show && win.isVisible()) win.hide();
  };
  return {
    loading() { ready = false; },
    ready() { ready = true; apply(); },
    show() { wanted = true; override = true; apply(); },
    hide() { wanted = false; override = false; apply(); },
    fullscreen(on) { covered = !!on; if (!covered) override = false; apply(); },
  };
}
module.exports = { createVisibility };
