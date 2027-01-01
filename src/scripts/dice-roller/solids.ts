import type { Die, Sides } from './dice.ts';

// x goes right, y goes up, and z comes towards the viewer.
export type Vector = readonly [number, number, number];
export type Rotation = readonly [Vector, Vector, Vector];

export interface Face {
  value: number;
  corners: Vector[];
  center: Vector;
  normal: Vector;
  // Which way the number on it reads.
  up: Vector;
  right: Vector;
  // From the center to the nearest edge.
  room: number;
}

// Rounding keeps corners from landing exactly on the plane they belong to.
const CLOSE = 1e-6;
const GOLDEN = (1 + Math.sqrt(5)) / 2;
const BOTH = [1, -1];

// How far each die leans back, in degrees, so its sides show.
const LEAN: Record<Sides, number> = { 6: 27, 8: 18, 10: 15, 12: 13, 20: 8 };

// Spreads the numbers around. A step must share no factor with half the sides, or numbers would repeat.
const NUMBER_STEPS: Record<Sides, number> = { 6: 1, 8: 3, 10: 3, 12: 5, 20: 3 };

const solids = new Map<Sides, Face[]>();

// Every corner is at most 1 away from the middle.
export function facesOf(sides: Sides): Face[] {
  if (!solids.has(sides)) solids.set(sides, numberFaces(findFaces(sides), sides));
  return solids.get(sides)!;
}

// Turns a die so its number faces the viewer, leaning back a little.
export function leaningRotation({ sides, value }: Die, tilt: number): Rotation {
  const { right, up, normal } = facesOf(sides).find((face) => face.value === value)!;
  const leanBack = rotationAround([1, 0, 0], (-LEAN[sides] * Math.PI) / 180);
  return combine(rotationAround([0, 0, 1], tilt), combine(leanBack, [right, up, normal]));
}

// Finding the faces

function cornersOf(sides: Sides): Vector[] {
  const cube = BOTH.flatMap((x) => BOTH.flatMap((y) => BOTH.map((z): Vector => [x, y, z])));
  const rectangles = (a: number, b: number) =>
    BOTH.flatMap((i) => BOTH.flatMap((j): Vector[] => [[0, i * a, j * b], [i * a, j * b, 0], [j * b, 0, i * a]]));
  const corners: Record<Sides, () => Vector[]> = {
    6: () => cube,
    8: () => BOTH.flatMap((end): Vector[] => [[end, 0, 0], [0, end, 0], [0, 0, end]]),
    10: kiteCorners,
    12: () => [...cube, ...rectangles(1 / GOLDEN, GOLDEN)],
    20: () => rectangles(1, GOLDEN),
  };
  return corners[sides]();
}

// Ten corners zigzag around the middle, and two tips sit where they make each side flat.
function kiteCorners(): Vector[] {
  const zigzag = 0.105;
  const cosine = Math.cos(Math.PI / 5);
  const tip = zigzag * (1 + (2 * cosine) / (1 - cosine));
  const middle = Array.from({ length: 10 }, (_, position): Vector => {
    const angle = (position * Math.PI) / 5;
    return [Math.cos(angle), Math.sin(angle), position % 2 === 0 ? zigzag : -zigzag];
  });
  return [[0, 0, tip], [0, 0, -tip], ...middle];
}

type Side = Omit<Face, 'value'>;

// A side is any flat group of corners with all the others behind it.
function findFaces(sides: Sides): Side[] {
  const corners = cornersOf(sides);
  const reach = Math.max(...corners.map(length));
  const points = corners.map((corner) => scale(corner, 1 / reach));
  const found = new Map<string, Side>();
  for (const [a, b, c] of triplesOf(points)) {
    const normal = outwardNormal(a, b, c);
    if (!normal) continue;
    const level = dot(normal, a);
    if (points.some((point) => dot(normal, point) > level + CLOSE)) continue;
    const onFace = points.filter((point) => dot(normal, point) > level - CLOSE);
    const key = onFace.map((point) => points.indexOf(point)).join();
    if (!found.has(key)) found.set(key, buildSide(sides, normal, onFace));
  }
  return [...found.values()];
}

function triplesOf(points: Vector[]): [Vector, Vector, Vector][] {
  return points.flatMap((a, i) => points.slice(i + 1).flatMap((b, j) => points.slice(i + j + 2).map((c): [Vector, Vector, Vector] => [a, b, c])));
}

function outwardNormal(a: Vector, b: Vector, c: Vector): Vector | undefined {
  const across = cross(subtract(b, a), subtract(c, a));
  if (length(across) < CLOSE) return undefined;
  const normal = unit(across);
  return dot(normal, a) < 0 ? scale(normal, -1) : normal;
}

function buildSide(sides: Sides, normal: Vector, onFace: Vector[]): Side {
  const center = average(onFace);
  const corners = inOrderAround(center, normal, onFace);
  const up = unit(subtract(topOf(sides, corners), center));
  const room = Math.min(...corners.map((corner, position) => distanceToLine(center, corner, corners[(position + 1) % corners.length])));
  return { corners, center, normal, up, right: cross(up, normal), room };
}

function inOrderAround(center: Vector, normal: Vector, corners: Vector[]): Vector[] {
  const first = unit(subtract(corners[0], center));
  const second = cross(normal, first);
  const angleOf = (corner: Vector) => Math.atan2(dot(subtract(corner, center), second), dot(subtract(corner, center), first));
  return corners.toSorted((a, b) => angleOf(a) - angleOf(b));
}

// Numbers point at an edge on a square, at the tip of a kite, and at any corner otherwise.
function topOf(sides: Sides, corners: Vector[]): Vector {
  if (sides === 6) return average(corners.slice(0, 2));
  if (sides === 10) return corners.reduce((tip, corner) => (Math.abs(corner[2]) > Math.abs(tip[2]) ? corner : tip));
  return corners[0];
}

// Opposite sides add up to one more than the number of sides, as on real dice.
function numberFaces(faces: Side[], sides: Sides): Face[] {
  const values = new Map<Side, number>();
  let pairs = 0;
  for (const face of faces) {
    if (values.has(face)) continue;
    const low = ((pairs * NUMBER_STEPS[sides]) % (sides / 2)) + 1;
    const value = pairs % 2 === 0 ? low : sides + 1 - low;
    values.set(face, value);
    values.set(faces.find(({ normal }) => dot(normal, face.normal) < CLOSE - 1)!, sides + 1 - value);
    pairs += 1;
  }
  return faces.map((face) => ({ ...face, value: values.get(face)! }));
}

// Vectors and rotations

export function dot(a: Vector, b: Vector): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function unit(vector: Vector): Vector {
  return scale(vector, 1 / length(vector));
}

export function rotate([x, y, z]: Rotation, vector: Vector): Vector {
  return [dot(x, vector), dot(y, vector), dot(z, vector)];
}

// Turns by the second rotation first.
export function combine(first: Rotation, second: Rotation): Rotation {
  const row = ([a, b, c]: Vector): Vector => add(add(scale(second[0], a), scale(second[1], b)), scale(second[2], c));
  return [row(first[0]), row(first[1]), row(first[2])];
}

export function rotationAround([x, y, z]: Vector, angle: number): Rotation {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rest = 1 - cos;
  return [
    [rest * x * x + cos, rest * x * y - sin * z, rest * x * z + sin * y],
    [rest * x * y + sin * z, rest * y * y + cos, rest * y * z - sin * x],
    [rest * x * z - sin * y, rest * y * z + sin * x, rest * z * z + cos],
  ];
}

function add(a: Vector, b: Vector): Vector {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function subtract(a: Vector, b: Vector): Vector {
  return add(a, scale(b, -1));
}

function scale([x, y, z]: Vector, factor: number): Vector {
  return [x * factor, y * factor, z * factor];
}

function cross(a: Vector, b: Vector): Vector {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function length(vector: Vector): number {
  return Math.hypot(...vector);
}

function average(vectors: Vector[]): Vector {
  return scale(vectors.reduce(add), 1 / vectors.length);
}

function distanceToLine(point: Vector, start: Vector, end: Vector): number {
  return length(cross(subtract(point, start), unit(subtract(end, start))));
}
