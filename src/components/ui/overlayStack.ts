// Tracks open overlays so Escape only closes the one on top. Without this, a
// dialog opened from a drawer closes both at once - each surface listens on
// document, and stopPropagation does not stop a sibling listener.
const stack: string[] = [];

export function pushOverlay(id: string) {
  stack.push(id);
}

export function popOverlay(id: string) {
  const index = stack.lastIndexOf(id);
  if (index >= 0) stack.splice(index, 1);
}

export function isTopOverlay(id: string) {
  return stack.length > 0 && stack[stack.length - 1] === id;
}
