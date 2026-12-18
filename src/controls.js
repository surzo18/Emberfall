const shortcuts = { KeyQ: 'left', KeyE: 'right', KeyX: 'back', KeyC: 'front' };
const arrows = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'back', ArrowUp: 'front' };
export function action(code, classic) {
  if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') return 'jump';
  if (!classic && arrows[code]) return arrows[code];
  return shortcuts[code];
}
export function controls(held, classic, gliding = false) {
  // Both hands can steer the suit. A vertical arrow points in the
  // intended direction of flight, even when the classic layout is on.
  if (gliding) {
    const arrows = held.has('ArrowUp') || held.has('ArrowDown');
    return {
      steer:
        Number(held.has('KeyD') || held.has('ArrowRight')) -
        Number(held.has('KeyA') || held.has('ArrowLeft')),
      brake: arrows ? held.has('ArrowUp') : held.has('KeyS'),
      boost: arrows
        ? held.has('ArrowDown')
        : held.has('KeyW') || held.has('ShiftLeft') || held.has('ShiftRight'),
    };
  }
  const either = (letter, arrow) => held.has(letter) || (classic && held.has(arrow));
  return {
    steer: Number(either('KeyD', 'ArrowRight')) - Number(either('KeyA', 'ArrowLeft')),
    brake: either('KeyS', 'ArrowDown'),
    boost: held.has('ShiftLeft') || held.has('ShiftRight') || either('KeyW', 'ArrowUp'),
    glance: held.has('KeyL'),
    rear: held.has('KeyB'),
  };
}
