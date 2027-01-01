import { FAAN_TO_WIN, MOST_FAAN, type Score } from './score.ts';

const ADDRESS = 'https://jedrm.com/apps/mahjong/';

export const CAP_EXPLANATION = `${MOST_FAAN} is the most a hand can score.`;

export function summarize(score: Score): string {
  const breakdown = score.parts.map(({ name, faan }) => `${name} ${faan}`).join(', ');
  return [announce(score), breakdown, ADDRESS].filter(Boolean).join('\n');
}

function announce({ total, isCapped }: Score): string {
  if (total < FAAN_TO_WIN) return `My mahjong hand scored ${total} faan (${FAAN_TO_WIN} needed to win)`;
  return `I won a mahjong hand with ${total} faan${isCapped ? ', the most possible' : ''}!`;
}
