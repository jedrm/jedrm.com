// Tests check every rule here against what the calculator gives.
export interface Rule {
  name: string;
  faan: number;
  explanation: string;
  // A whole hand, or only the tiles that matter.
  example?: string;
}

interface Section {
  heading: string;
  introduction: string;
  rules: Rule[];
}

// The examples share a few tiles, because every different one adds a drawing to the page.
export const SET_KINDS = [
  { name: 'Chow', explanation: 'Three in a row, all in the same suit.', example: 'd234' },
  { name: 'Triplet, or pung', explanation: 'Three of the same tile.', example: 'b222' },
  { name: 'Kong', explanation: 'Four of the same tile. It scores like a triplet, and each one adds a tile to your hand.', example: 'c2222' },
  { name: 'Pair', explanation: 'Two of the same tile.', example: 'hNN' },
];

export const SCORING_SECTIONS: Section[] = [
  {
    heading: 'Sets and suits',
    introduction: 'Most of the faan in a hand comes from what its sets are made of.',
    rules: [
      { name: 'All chows', faan: 1, explanation: 'Every set is three in a row. The pair can be anything.', example: 'd123 d456 d234 b234 hNN' },
      { name: 'Mixed orphans', faan: 1, explanation: 'Only 1s, 9s, winds and dragons.', example: 'd111 b111 c999 hEEE hRR' },
      { name: 'All triplets', faan: 3, explanation: 'Every set is a triplet or a kong.', example: 'd222 b333 c111 hEEE c22' },
      { name: 'Mixed one suit', faan: 3, explanation: 'One suit, plus winds or dragons.', example: 'd123 d456 d888 hNNN hRR' },
      { name: 'Seven pairs', faan: 4, explanation: 'Seven pairs instead of four sets and a pair. You can’t take discards for it, except the one you win with.', example: 'd11 d22 b33 c22 hEE hRR hGG' },
      { name: 'All one suit', faan: 7, explanation: 'One suit and nothing else.', example: 'd123 d345 d678 d999 d55' },
    ],
  },
  {
    heading: 'Dragons and winds',
    introduction: 'Your seat is the wind you sit as. The round is the wind everyone is playing, starting with East.',
    rules: [
      { name: 'Red, green or white dragon', faan: 1, explanation: 'For each triplet or kong of a dragon.', example: 'hRRR' },
      { name: 'Your seat wind', faan: 1, explanation: 'A triplet or kong of the wind you sit as. This one counts if you sit South.', example: 'hSSS' },
      { name: 'Round wind', faan: 1, explanation: 'A triplet or kong of the round’s wind. This one counts in the East round. If it’s your seat wind too, you get both.', example: 'hEEE' },
      { name: 'Small dragons', faan: 5, explanation: 'Triplets or kongs of two dragons, and a pair of the third. This replaces the 1 for each dragon.', example: 'd123 b234 hRRR hGGG hBB' },
      { name: 'Small winds', faan: 6, explanation: 'Triplets or kongs of three winds, and a pair of the fourth. It already includes mixed one suit.', example: 'd123 hEEE hSSS hNNN hWW' },
      { name: 'Great dragons', faan: 8, explanation: 'A triplet or kong of every dragon. This replaces the 1 for each dragon.', example: 'd123 b44 hRRR hGGG hBBB' },
    ],
  },
  {
    heading: 'Flowers and seasons',
    introduction: 'These are extras that sit beside your hand. Their numbers match the seats: East is 1, South is 2, West is 3 and North is 4.',
    rules: [
      { name: 'No flowers', faan: 1, explanation: 'You had no flowers and no seasons.' },
      { name: 'Your flower or season', faan: 1, explanation: 'For each one with your seat’s number. These two count if you sit East.', example: 'f1 f5' },
      { name: 'All four flowers, or all four seasons', faan: 2, explanation: 'For each full group. This replaces the 1 for your own number in that group.', example: 'f1234' },
    ],
  },
  {
    heading: 'How you won',
    introduction: 'These depend on how the last tile came to you.',
    rules: [
      { name: 'Drew it yourself', faan: 1, explanation: 'The winning tile came from the wall, not from someone’s discard.' },
      { name: 'Concealed hand', faan: 1, explanation: 'You took no discards before the win.' },
      { name: 'Last tile', faan: 1, explanation: 'You won on the last tile of the game.' },
      { name: 'Drew after a kong', faan: 1, explanation: 'The extra tile you draw for making a kong finished your hand.' },
      { name: 'Robbed a kong', faan: 1, explanation: 'Someone added a fourth tile to their triplet, and it was the one you needed.' },
    ],
  },
  {
    heading: 'Limit hands',
    introduction: 'These rare hands have a score of their own, so nothing above is added for their tiles, winds, dragons or flowers. The ones worth 10 can still earn faan for how you won.',
    rules: [
      { name: 'All winds and dragons', faan: 10, explanation: 'Not a single dot, bamboo or character.', example: 'hEEE hSSS hRRR hGGG hNN' },
      { name: 'Only 1s and 9s', faan: 10, explanation: 'Every tile is a 1 or a 9.', example: 'd111 d999 b111 b999 c11' },
      { name: 'Four concealed triplets', faan: 10, explanation: 'All triplets, with no discards taken for them. You draw the winning tile yourself, or a discard finishes your pair.', example: 'd222 b333 c111 hEEE c22' },
      { name: 'Nine gates', faan: 10, explanation: 'In one suit, three 1s, three 9s, one of everything between, and any one more. The hand has to be concealed.', example: 'd111 d2345678 d999 d5' },
      { name: 'Ruby dragon', faan: 13, explanation: 'Triplets of characters and red dragons, and a pair of characters.', example: 'c111 c222 c333 hRRR c99' },
      { name: 'Pearl dragon', faan: 13, explanation: 'Triplets of dots and white dragons, and a pair of dots.', example: 'd222 d333 d555 hBBB d88' },
      { name: 'Jade dragon', faan: 13, explanation: 'Triplets of bamboo and green dragons, and a pair of bamboo.', example: 'b222 b333 b444 hGGG b11' },
      { name: 'Great winds', faan: 13, explanation: 'A triplet or kong of every wind.', example: 'hEEE hSSS hWWW hNNN d22' },
      { name: 'Four kongs', faan: 13, explanation: 'Every set is a kong.', example: 'd1111 b2222 c3333 hEEEE hRR' },
      { name: 'Thirteen orphans', faan: 13, explanation: 'One of every 1, 9, wind and dragon, and one more of any of them.', example: 'd19 b19 c19 hESWN hRGB hE' },
      { name: 'Won on the first turn', faan: 13, explanation: 'East wins with the tiles they start with, or someone else wins on East’s first discard.' },
    ],
  },
];

export const TABLE_DIFFERENCES = [
  'The fewest faan you need to win. Here it’s 3.',
  'The most a hand can score. Here it’s 13, and some tables stop at 10 or 8.',
  'Seven pairs. Some tables don’t allow it.',
  'The ruby, pearl and jade dragons. Many tables don’t play them.',
  'Flowers and seasons. Some tables leave them out. Others pay more for having seven or eight, which isn’t counted here.',
  'Winning after two kongs in a row. Some tables pay more for it, which isn’t counted here.',
];
