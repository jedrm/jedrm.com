import type { Die, Sides } from './dice.ts';
import { dot, facesOf, leaningRotation, rotate, unit, type Face, type Rotation, type Vector } from './solids.ts';

export interface PlacedDie extends Die {
  // The middle of the die in the drawing, where y goes down.
  x: number;
  y: number;
  size: number;
  rotation: Rotation;
}

const NIGHT = '#2e3440';
const COLORS: Record<Sides, string> = { 6: '#eceff4', 8: '#a3be8c', 10: '#ebcb8b', 12: '#b48ead', 20: '#88c0d0' };
const LIGHT = unit([-0.35, 0.6, 0.75]);

const PIP_RADIUS = 0.105;
const PIP_DISTANCE = 0.3;
const CORNER_PIPS = [[-1, -1], [1, 1], [-1, 1], [1, -1]];
const MIDDLE_PIPS = [[-1, 0], [1, 0]];

export function drawDie(die: PlacedDie): string {
  return groupFaces(die, visibleFaces(die).map((face) => drawFace(die, face, { shade: shadeOf(die, face), markOpacity: 1 })));
}

// The number it rolled stands out from the other sides.
export function drawLandedDie(die: PlacedDie): string {
  const faces = visibleFaces(die).map((face) =>
    face.value === die.value
      ? drawFace(die, face, { shade: -0.25, markOpacity: 1 })
      : drawFace(die, face, { shade: shadeOf(die, face) + 0.14, markOpacity: 0.45 }),
  );
  return groupFaces(die, faces);
}

// A picture of a die showing its highest number.
export function drawIcon(sides: Sides): string {
  return drawDie({ sides, value: sides, x: 0, y: 0, size: 104, rotation: leaningRotation({ sides, value: sides }, 0) });
}

// Holds what every face shares, which keeps the page small.
function groupFaces({ size }: PlacedDie, faces: string[]): string {
  return `<g class="die" fill="${NIGHT}" stroke-width="${(size * 0.035).toFixed(2)}" stroke-linejoin="round">${faces.join('')}</g>`;
}

function visibleFaces({ sides, rotation }: PlacedDie): Face[] {
  return facesOf(sides).filter(({ normal }) => rotate(rotation, normal)[2] > 0.01);
}

interface Look {
  // Above 0 is darker, and below 0 is lighter.
  shade: number;
  markOpacity: number;
}

function drawFace(die: PlacedDie, face: Face, { shade, markOpacity }: Look): string {
  const corners = face.corners.map((corner) => placePoint(die, corner)).join('L');
  const color = shade < 0 ? mix(COLORS[die.sides], '#ffffff', -shade) : mix(COLORS[die.sides], NIGHT, shade);
  const side = `<path d="M${corners}Z" fill="${color}" stroke="${NIGHT}"/>`;
  const mark = die.sides === 6 ? pips(face.value) : numeral(die.sides, face);
  return `<g class="face" data-value="${face.value}">${side}<g opacity="${markOpacity}" transform="${flattenOnto(die, face)}">${mark}</g></g>`;
}

function shadeOf({ rotation }: PlacedDie, { normal }: Face): number {
  return (1 - Math.max(0, dot(rotate(rotation, normal), LIGHT))) * 0.62;
}

function placePoint({ x, y, size, rotation }: PlacedDie, point: Vector): string {
  const [right, up] = rotate(rotation, point);
  return `${(x + right * size).toFixed(1)} ${(y - up * size).toFixed(1)}`;
}

// Draws marks as if they were printed on the face.
function flattenOnto(die: PlacedDie, face: Face): string {
  const right = rotate(die.rotation, face.right);
  const up = rotate(die.rotation, face.up);
  const numbers = [right[0], -right[1], -up[0], up[1]].map((number) => (number * die.size).toFixed(2));
  return `matrix(${numbers.join(' ')} ${placePoint(die, face.center)})`;
}

function pips(value: number): string {
  const corners = CORNER_PIPS.slice(0, value - (value % 2));
  const places = [...corners, ...(value === 6 ? MIDDLE_PIPS : []), ...(value % 2 === 1 ? [[0, 0]] : [])];
  return places.map(([x, y]) => `<circle cx="${x * PIP_DISTANCE}" cy="${y * PIP_DISTANCE}" r="${PIP_RADIUS}"/>`).join('');
}

function numeral(sides: Sides, { value, room }: Face): string {
  const size = room * (value > 9 ? 1.12 : 1.35);
  const text = `<text text-anchor="middle" y="${(size * 0.36).toFixed(3)}" font-size="${size.toFixed(3)}">${value}</text>`;
  return canBeMisread(sides, value) ? `${text}${underline(size)}` : text;
}

// Upside down, a 6 looks like a 9.
function canBeMisread(sides: Sides, value: number): boolean {
  return sides > 8 && (value === 6 || value === 9);
}

function underline(size: number): string {
  const [x, y, width, height] = [-0.25, 0.45, 0.5, 0.07].map((share) => (share * size).toFixed(3));
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>`;
}

function mix(from: string, to: string, share: number): string {
  const channel = (color: string, start: number) => parseInt(color.slice(start, start + 2), 16);
  const mixed = [1, 3, 5].map((start) => Math.round(channel(from, start) * (1 - share) + channel(to, start) * share));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}
