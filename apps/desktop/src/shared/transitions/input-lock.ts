type LockOwner = 'card-transition' | 'details-description' | 'screen-cover' | 'title-scene';

/**
 * While someone holds it, no key reaches the app: nothing can be focused, selected or gone back
 * from. Each one only releases its own: a page that leaves in the middle of the transition of
 * another does not give the input back before it ends.
 */
const owners = new Set<LockOwner>();

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (event) => {
      if (owners.size === 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}

export function setInputLocked(owner: LockOwner, value: boolean): void {
  if (value) owners.add(owner);
  else owners.delete(owner);
}
