// Which kind of input was used last, as `data-input="key|pointer"` on <html>: a keyboard or gamepad focus ring is needed, but a window opened
// by a tap or a click should not show one on its auto-focused first card. The gamepad marks its focus itself (.pad-focus), so it is always shown.
const set = (v: 'key' | 'pointer'): void => {
  if (document.documentElement.dataset.input !== v) document.documentElement.dataset.input = v;
};
if (typeof document !== 'undefined') {
  document.documentElement.dataset.input = 'pointer';
  document.addEventListener('keydown', (e) => !e.repeat && set('key'), true);
  document.addEventListener('pointerdown', () => set('pointer'), true);
}
