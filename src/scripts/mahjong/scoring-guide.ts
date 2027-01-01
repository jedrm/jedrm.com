// Tests check every rule here against what the calculator gives.
export interface Rule {
  name: string;
  chinese: string;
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
    introduction: 'Winds and dragons are called honors. 1s and 9s are called terminals.',
    rules: [
      { name: 'All chows', chinese: '平糊', faan: 1, explanation: 'Every set is three in a row. The pair can be anything.', example: 'd123 d456 d234 b234 hNN' },
      { name: 'Mixed orphans', chinese: '花么九', faan: 1, explanation: 'Only terminals and honors.', example: 'd111 b111 c999 hEEE hRR' },
      { name: 'All triplets', chinese: '對對糊', faan: 3, explanation: 'Every set is a triplet or a kong.', example: 'd222 b333 c111 hEEE c22' },
      { name: 'Half flush', chinese: '混一色', faan: 3, explanation: 'One suit, plus honors.', example: 'd123 d456 d888 hNNN hRR' },
      { name: 'Seven pairs', chinese: '七對子', faan: 4, explanation: 'Seven pairs instead of four sets and a pair. You can’t take discards for it, except the one you win with.', example: 'd11 d22 b33 c22 hEE hRR hGG' },
      { name: 'Full flush', chinese: '清一色', faan: 7, explanation: 'One suit and nothing else.', example: 'd123 d345 d678 d999 d55' },
    ],
  },
  {
    heading: 'Dragons and winds',
    introduction: 'Your seat is the wind you sit as. The dealer always sits East. The round is the wind everyone is playing, starting with East.',
    rules: [
      { name: 'Red, green or white dragon', chinese: '紅中、發財、白板', faan: 1, explanation: 'For each triplet or kong of a dragon.', example: 'hRRR' },
      { name: 'Seat wind', chinese: '門風', faan: 1, explanation: 'A triplet or kong of the wind you sit as. This one counts if you sit South.', example: 'hSSS' },
      { name: 'Round wind', chinese: '圈風', faan: 1, explanation: 'A triplet or kong of the round’s wind. This one counts in the East round. If it’s your seat wind too, you get both.', example: 'hEEE' },
      { name: 'Little three dragons', chinese: '小三元', faan: 5, explanation: 'Triplets or kongs of two dragons, and a pair of the third. This replaces the 1 for each dragon.', example: 'd123 b234 hRRR hGGG hBB' },
      { name: 'Little four winds', chinese: '小四喜', faan: 6, explanation: 'Triplets or kongs of three winds, and a pair of the fourth. It already includes half flush.', example: 'd123 hEEE hSSS hNNN hWW' },
      { name: 'Big three dragons', chinese: '大三元', faan: 8, explanation: 'A triplet or kong of every dragon. This replaces the 1 for each dragon.', example: 'd123 b44 hRRR hGGG hBBB' },
    ],
  },
  {
    heading: 'Flowers and seasons',
    introduction: 'These are extras that sit beside your hand. Their numbers match the seats: East is 1, South is 2, West is 3 and North is 4.',
    rules: [
      { name: 'No flowers', chinese: '無花', faan: 1, explanation: 'You had no flowers and no seasons.' },
      { name: 'Seat flower or season', chinese: '正花', faan: 1, explanation: 'For each one with your seat’s number. These two count if you sit East.', example: 'f1 f5' },
      { name: 'All four flowers, or all four seasons', chinese: '一台花', faan: 2, explanation: 'For each full group. This replaces the 1 for your own number in that group.', example: 'f1234' },
      { name: 'Flowers hand', chinese: '花糊', faan: 3, explanation: 'You win as soon as you draw your seventh flower or season, whatever your other tiles are. Nothing else is added.', example: 'f1234567' },
      { name: 'Big flowers hand', chinese: '大花糊', faan: 8, explanation: 'You played on after seven, and drew the eighth. Nothing else is added.', example: 'f12345678' },
    ],
  },
  {
    heading: 'How you won',
    introduction: 'These depend on how the last tile came to you.',
    rules: [
      { name: 'Self-draw', chinese: '自摸', faan: 1, explanation: 'The winning tile came from the wall, not from someone’s discard.' },
      { name: 'Concealed hand', chinese: '門前清', faan: 1, explanation: 'You took no discards before the win.' },
      { name: 'Last tile', chinese: '海底撈月', faan: 1, explanation: 'You won on the last tile of the game.' },
      { name: 'Win by kong', chinese: '槓上開花', faan: 1, explanation: 'The extra tile you draw for making a kong finished your hand. You get self-draw too.' },
      { name: 'Robbing the kong', chinese: '搶槓', faan: 1, explanation: 'Someone added a fourth tile to their triplet, and it was the one you needed.' },
    ],
  },
  {
    heading: 'Limit hands',
    introduction: 'These rare hands have a score of their own, so nothing above is added for their tiles, winds, dragons or flowers. The ones worth 10 can still earn faan for how you won. If your table stops at 10 or 8, every hand here scores exactly that.',
    rules: [
      { name: 'All honors', chinese: '字一色', faan: 10, explanation: 'Only winds and dragons.', example: 'hEEE hSSS hRRR hGGG hNN' },
      { name: 'All terminals', chinese: '么九', faan: 10, explanation: 'Every tile is a 1 or a 9.', example: 'd111 d999 b111 b999 c11' },
      { name: 'Four concealed triplets', chinese: '四暗刻', faan: 10, explanation: 'All triplets, with no discards taken for them. You draw the winning tile yourself, or a discard finishes your pair.', example: 'd222 b333 c111 hEEE c22' },
      { name: 'Nine gates', chinese: '九子連環', faan: 10, explanation: 'In one suit, three 1s, three 9s, one of everything between, and any one more. The hand has to be concealed.', example: 'd111 d2345678 d999 d5' },
      { name: 'Ruby dragon', chinese: '紅寶龍', faan: 13, explanation: 'Triplets of characters and red dragons, and a pair of characters.', example: 'c111 c222 c333 hRRR c99' },
      { name: 'Pearl dragon', chinese: '珍珠龍', faan: 13, explanation: 'Triplets of dots and white dragons, and a pair of dots.', example: 'd222 d333 d555 hBBB d88' },
      { name: 'Jade dragon', chinese: '翡翠龍', faan: 13, explanation: 'Triplets of bamboo and green dragons, and a pair of bamboo.', example: 'b222 b333 b444 hGGG b11' },
      { name: 'Big four winds', chinese: '大四喜', faan: 13, explanation: 'A triplet or kong of every wind.', example: 'hEEE hSSS hWWW hNNN d22' },
      { name: 'Four kongs', chinese: '十八羅漢', faan: 13, explanation: 'Every set is a kong.', example: 'd1111 b2222 c3333 hEEEE hRR' },
      { name: 'Thirteen orphans', chinese: '十三么', faan: 13, explanation: 'One of every 1, 9, wind and dragon, and one more of any of them.', example: 'd19 b19 c19 hESWN hRGB hE' },
      { name: 'Heavenly hand', chinese: '天糊', faan: 13, explanation: 'You’re the dealer, and the tiles you start with are already a winning hand.' },
      { name: 'Earthly hand', chinese: '地糊', faan: 13, explanation: 'You’re not the dealer, and you win on the dealer’s first discard.' },
    ],
  },
];

export const TABLE_DIFFERENCES = [
  'The fewest faan you need to win. Here it’s 3.',
  'The most a hand can score. It’s usually 13, 10 or 8, and the calculator lets you choose.',
  'Seven pairs. Some tables don’t allow it.',
  'The ruby, pearl and jade dragons. Many tables don’t play them.',
  'Flowers and seasons. Some tables leave them out, and some don’t let seven or eight of them win.',
  'Winning after two kongs in a row. Some tables pay more for it, which isn’t counted here.',
];
