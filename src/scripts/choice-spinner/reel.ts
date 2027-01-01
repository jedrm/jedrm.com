import { escapeHtml } from '../escape-html.ts';
import type { Slice } from './slices.ts';

// The stylesheet makes the reel this many rows tall. A choice takes one row for each step of its weight.
const ROWS_SHOWN = 5;
const ROWS_PER_SPIN = 80;
const SPIN_MILLISECONDS = 4800;

export function reelHtml(slices: Slice[]): string {
  const rows = slices
    .map(({ choice, color }) => `<div class="reel-row" data-choice="${choice.id}" style="--rows:${choice.weight};background:${color}"><span>${escapeHtml(choice.name)}</span></div>`)
    .join('');
  return rows.repeat(2 * roundsAround(slices) + 1);
}

// Brings a point of the reel, from 0 to 1, to the middle.
export function reelTransform(slices: Slice[], point: number): string {
  const around = roundsAround(slices);
  const share = (around + point) / (2 * around + 1);
  return `translateY(calc(var(--row-height) * ${ROWS_SHOWN / 2} - ${share * 100}%))`;
}

// Calls back with each point the reel passes, and ends on the last one.
export function spinReel(slices: Slice[], from: number, to: number, move: (point: number) => void): Promise<void> {
  const rounds = Math.max(1, Math.round(ROWS_PER_SPIN / rowCount(slices)));
  const distance = rounds + to - from + (to < from ? 1 : 0);
  const began = performance.now();
  return new Promise((resolve) => {
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, now - began) / SPIN_MILLISECONDS);
      if (progress === 1) {
        move(to);
        resolve();
        return;
      }
      move((from + distance * slowDown(progress)) % 1);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

const slowDown = (progress: number) => 1 - (1 - progress) ** 4;
const rowCount = (slices: Slice[]) => slices.reduce((total, { choice }) => total + choice.weight, 0);

// Short lists repeat above and below, so the reel is always full.
const roundsAround = (slices: Slice[]) => Math.ceil(ROWS_SHOWN / 2 / rowCount(slices));
