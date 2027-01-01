import type { Choice } from './choices.ts';

// The part of the reel a choice takes up. The whole reel goes from 0 to 1.
export interface Slice {
  choice: Choice;
  start: number;
  end: number;
  color: string;
}

const COLORS = ['#a3be8c', '#88c0d0', '#ebcb8b', '#81a1c1', '#d08770', '#8fbcbb', '#b48ead'];

export function slicesOf(choices: Choice[]): Slice[] {
  const total = choices.reduce((sum, { weight }) => sum + weight, 0);
  let weightBefore = 0;
  return choices.map((choice, position) => {
    const start = weightBefore / total;
    weightBefore += choice.weight;
    return { choice, start, end: weightBefore / total, color: colorAt(position, choices.length) };
  });
}

// The reel repeats, so the last choice sits next to the first and needs a color of its own.
function colorAt(position: number, count: number): string {
  const wouldMatchFirst = position > 0 && position === count - 1 && position % COLORS.length === 0;
  return wouldMatchFirst ? COLORS[3] : COLORS[position % COLORS.length];
}

export const shareOf = ({ start, end }: Slice) => end - start;
export const middleOf = ({ start, end }: Slice) => (start + end) / 2;

export function sliceAt(slices: Slice[], point: number): Slice {
  return slices.find(({ end }) => point < end) ?? slices[slices.length - 1];
}

export function pickSlice(slices: Slice[]): Slice {
  return sliceAt(slices, randomShare());
}

// Away from the edges, so the result never looks like a tie.
export function restingPoint(slice: Slice): number {
  return slice.start + shareOf(slice) * (0.1 + 0.8 * randomShare());
}

function randomShare(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
