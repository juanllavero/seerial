/** While true, no key reaches the app: nothing can be focused, selected or gone back from. */
let locked = false;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (event) => {
      if (!locked) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}

export function setInputLocked(value: boolean): void {
  locked = value;
}
