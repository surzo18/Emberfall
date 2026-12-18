import { smooth, shoulder } from './routes.js';
export const summit = -640;
export const rimWidth = (s) => 9.5 + smooth(-s / 128) * (43 + 3 * Math.sin(s * 0.023));
export const width = (s) => (s < 0 ? rimWidth(s) : 9.5 + shoulder(s));
// Keep the first metre, slope and centre line continuous at the crater lip.
export const ridge = (s) => smooth(-s / 90) * (11 * Math.sin(0.024 * s) + 6 * Math.sin(0.041 * s + 0.6));
export const drop = (s) => smooth(-s / 90) * (-0.09 * s + 3.1 * Math.sin(0.061 * s));
export function relief(s, x) {
  const u = smooth(-s / 94);
  const a = x / 52;
  const wind = x - 16 * Math.sin(0.037 * s);
  return (
    u *
    (7 * a * a +
      1.6 * Math.sin(0.13 * x + 0.047 * s) +
      1.2 * Math.sin(0.065 * x - 0.068 * s) +
      2.4 * Math.exp(-((wind / 10) ** 2)) -
      0.0065 * Math.min(x * x, 1024) -
      0.031 * x * Math.sin(s * 0.025))
  );
}
// Each outside line threads a rock gate. The pressure vent on the
// centre line offers airtime without requiring a second input.
export const cuts = [
  [-514, 24],
  [-284, 29],
  [-123, 21],
];
export const vent = -194;
export const workouts = [
  ['Voľná jazda', summit, 0, '640 m bez prekážok, vlny a časomiery'],
  ['Horný svah', summit, 0, 'Oblúky, skratky a tlaková vlna'],
  ['Prvý let', 0, 480, 'Rozjazd a voľba medzi mostom a letom'],
  ['Voľný svah', 480, 800, 'Bránky, zával a láva'],
  ['Baňa', 740, 1360, 'Štôlňa, let alebo most'],
  ['Les', 1360, 1920, 'Balvany a horiaci les'],
  ['Útes a pobrežie', 1825, 2600, 'Skok z útesu, let a pristátie'],
];
export function practiceAt(s) {
  if (s < 0) return 1;
  if (s < 480) return 2;
  if (s < 800) return 3;
  if (s < 1360) return 4;
  if (s < 1920) return 5;
  return 6;
}
export function slides(pattern) {
  const left = pattern & 1 ? -1 : 1,
    right = pattern & 2 ? -1 : 1;
  return [
    { s: -348, side: left, inner: 2, outer: 52 },
    { s: 595, side: -right, inner: 10, outer: 28 },
    { s: 1810, side: -left * right, inner: 0, outer: 9.5 },
  ];
}
