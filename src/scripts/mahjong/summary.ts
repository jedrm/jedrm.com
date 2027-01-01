import { FAAN_TO_WIN, type Score } from './score.ts';

const ADDRESS = 'https://jedrm.com/apps/mahjong/';

export function summarize(score: Score): string {
  const breakdown = score.parts.map(({ name, faan }) => `${name}: ${faan}`);
  return [`Total: ${score.total} faan${totalNote(score)}`, ...breakdown, '', ADDRESS].join('\n');
}

function totalNote({ total, isCapped }: Score): string {
  if (total < FAAN_TO_WIN) return ` (${FAAN_TO_WIN} needed to win)`;
  return isCapped ? ' (the most possible)' : '';
}
