// Text fields can match :focus-visible even on a tap. Capture the input method
// before React or a portal moves focus, without changing focus or selection.
const root = document.documentElement;
const pointerDown = () => root.removeAttribute('data-keyboard');
const keyDown = ({ isComposing, key, target }: KeyboardEvent) => {
  if (isComposing || ['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return;
  // Typing into a field opened with the pointer should not turn its ring on.
  const editing = target instanceof HTMLElement &&
    (target.isContentEditable || target.matches('textarea, input:not([type=checkbox], [type=radio], [type=button], [type=submit])'));
  if (editing && (key.length === 1 || key === 'Backspace' || key === 'Delete')) return;
  root.toggleAttribute('data-keyboard', true);
};

document.addEventListener('pointerdown', pointerDown, true);
document.addEventListener('keydown', keyDown, true);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    document.removeEventListener('pointerdown', pointerDown, true);
    document.removeEventListener('keydown', keyDown, true);
  });
}
