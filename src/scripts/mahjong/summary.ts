import { FAAN_TO_WIN, MOST_FAAN, type Score } from './score.ts';

const ADDRESS = 'https://jedrm.com/apps/mahjong/';

export const CAP_EXPLANATION = `${MOST_FAAN} is the most a hand can score.`;

export function summarize(score: Score): string {
  const breakdown = score.parts.map(({ name, faan }) => `${name}: ${faan}`);
  return [`Total: ${score.total} faan${totalNote(score)}`, ...breakdown, '', ADDRESS].join('\n');
}

function totalNote({ total, isCapped }: Score): string {
  if (total < FAAN_TO_WIN) return ` (${FAAN_TO_WIN} needed to win)`;
  return isCapped ? ' (the most possible)' : '';
}
