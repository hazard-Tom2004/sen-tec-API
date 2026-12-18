import type { CardKind } from '../generated/prisma/client';

export interface SeedWordCard {
  key: string;
  text: string;
  groupKey: string;
  groupName: string;
  kind: CardKind;
  personalisable?: boolean;
}

/** English starter vocabulary and category order supplied for the first app release. */
export const wordCards = [
  { key: 'hello', text: 'hello', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'bye', text: 'bye', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'yes', text: 'yes', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'no', text: 'no', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'please', text: 'please', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'thank-you', text: 'thank you', groupKey: 'social', groupName: 'Social', kind: 'PHRASE' },
  { key: 'more', text: 'more', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'finished', text: 'finished', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'help', text: 'help', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'stop', text: 'stop', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'wait', text: 'wait', groupKey: 'social', groupName: 'Social', kind: 'WORD' },
  { key: 'my-turn', text: 'my turn', groupKey: 'social', groupName: 'Social', kind: 'PHRASE' },

  { key: 'eat', text: 'eat', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'drink', text: 'drink', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'toilet', text: 'toilet', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'sleep', text: 'sleep', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'play', text: 'play', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'want', text: 'want', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'go', text: 'go', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },
  { key: 'home', text: 'home', groupKey: 'wants-and-needs', groupName: 'Wants and needs', kind: 'WORD' },

  { key: 'mummy', text: 'mummy', groupKey: 'people', groupName: 'People', kind: 'WORD', personalisable: true },
  { key: 'daddy', text: 'daddy', groupKey: 'people', groupName: 'People', kind: 'WORD', personalisable: true },
  { key: 'me', text: 'me', groupKey: 'people', groupName: 'People', kind: 'WORD' },
  { key: 'you', text: 'you', groupKey: 'people', groupName: 'People', kind: 'WORD' },
  { key: 'friend', text: 'friend', groupKey: 'people', groupName: 'People', kind: 'WORD' },
  { key: 'teacher', text: 'teacher', groupKey: 'people', groupName: 'People', kind: 'WORD' },

  { key: 'happy', text: 'happy', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },
  { key: 'sad', text: 'sad', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },
  { key: 'angry', text: 'angry', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },
  { key: 'scared', text: 'scared', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },
  { key: 'tired', text: 'tired', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },
  { key: 'hurt', text: 'hurt', groupKey: 'feelings', groupName: 'Feelings', kind: 'WORD' },

  { key: 'sit', text: 'sit', groupKey: 'actions', groupName: 'Actions', kind: 'WORD' },
  { key: 'stand', text: 'stand', groupKey: 'actions', groupName: 'Actions', kind: 'WORD' },
  { key: 'look', text: 'look', groupKey: 'actions', groupName: 'Actions', kind: 'WORD' },
  { key: 'listen', text: 'listen', groupKey: 'actions', groupName: 'Actions', kind: 'WORD' },
  { key: 'wash-hands', text: 'wash hands', groupKey: 'actions', groupName: 'Actions', kind: 'PHRASE' },
  { key: 'put-on', text: 'put on', groupKey: 'actions', groupName: 'Actions', kind: 'PHRASE' },

  { key: 'ball', text: 'ball', groupKey: 'things', groupName: 'Things', kind: 'WORD' },
  { key: 'book', text: 'book', groupKey: 'things', groupName: 'Things', kind: 'WORD' },
  { key: 'cup', text: 'cup', groupKey: 'things', groupName: 'Things', kind: 'WORD' },
  { key: 'shoes', text: 'shoes', groupKey: 'things', groupName: 'Things', kind: 'WORD' },
  { key: 'coat', text: 'coat', groupKey: 'things', groupName: 'Things', kind: 'WORD' },
  { key: 'car', text: 'car', groupKey: 'things', groupName: 'Things', kind: 'WORD' },

  { key: 'big', text: 'big', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'small', text: 'small', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'in', text: 'in', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'out', text: 'out', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'up', text: 'up', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'down', text: 'down', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'hot', text: 'hot', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },
  { key: 'cold', text: 'cold', groupKey: 'concepts', groupName: 'Concepts', kind: 'WORD' },

  { key: 'red', text: 'red', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'blue', text: 'blue', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'yellow', text: 'yellow', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'green', text: 'green', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'one', text: 'one', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'two', text: 'two', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'three', text: 'three', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'four', text: 'four', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'five', text: 'five', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'circle', text: 'circle', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'square', text: 'square', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
  { key: 'triangle', text: 'triangle', groupKey: 'early-learning', groupName: 'Early learning', kind: 'WORD' },
] satisfies readonly SeedWordCard[];
