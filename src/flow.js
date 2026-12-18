// FLOW lives on the same simulation clock as the board, suit and wave.
export const duration = 4;
export const freshFlow = () => ({
  precision: 0,
  adrenaline: 0,
  flow: 0,
  flowPower: 0,
  bursts: 0,
  slip: 0,
  balance: 0,
  impactLoad: 0,
  wingHits: 0,
  skims: 0,
  overLava: false,
});
export const resultTime = (p) => p.elapsed + p.penalty - p.precision;
// Precision adjusts the leaderboard time only. Gates and cells extend
// the survival clock independently, even on runs that never finish.
export function reward(p, emit) {
  p.precision += 2;
  emit('precision');
}
export function charge(p, amount, emit) {
  if (p.flow > 0 || p.hit > 0 || p.status !== 'ride') return;
  p.adrenaline += amount;
  if (p.adrenaline < 100) return;
  p.adrenaline = 0;
  p.flow = duration;
  p.bursts++;
  emit('flow');
}
export function breakFlow(p, emit) {
  if (p.flow > 0) emit('flowEnd');
  p.adrenaline = 0;
  p.flow = 0;
}
export function updateFlow(p, dt, emit) {
  if (p.flow > 0) {
    p.flow = Math.max(0, p.flow - dt);
    if (!p.flow) emit('flowEnd');
  }
  p.flowPower += ((p.flow > 0 ? 1 : 0) - p.flowPower) * (1 - Math.exp(-dt * 8));
  p.impactLoad = Math.max(0, p.impactLoad - 2.6 * dt);
}
export function crash(p, cause, emit) {
  if (p.status !== 'ride') return;
  breakFlow(p, emit);
  p.status = 'lose';
  p.cause = cause;
  p.fall = 0;
  p.rear = false;
  p.hit = 0.88;
  p.shake = 0.55;
  emit('crash');
  emit('lose');
}
