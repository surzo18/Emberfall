const shortcuts = { KeyQ: 'left', KeyE: 'right', KeyX: 'back', KeyC: 'front' };
const arrows = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'back', ArrowUp: 'front' };
export function action(code, classic) {
  if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') return 'jump';
  if (!classic && arrows[code]) return arrows[code];
  return shortcuts[code];
}
export function controls(held, classic) {
  const either = (letter, arrow) => held.has(letter) || (classic && held.has(arrow));
  return {
    steer: Number(either('KeyD', 'ArrowRight')) - Number(either('KeyA', 'ArrowLeft')),
    brake: either('KeyS', 'ArrowDown'),
    boost: held.has('ShiftLeft') || held.has('ShiftRight') || either('KeyW', 'ArrowUp'),
    glance: held.has('KeyL'),
    rear: held.has('KeyB'),
  };
}
