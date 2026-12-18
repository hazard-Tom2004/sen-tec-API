import type { AgeBand } from '../generated/prisma/client';

export interface RoutineTemplateDefinition {
  key: string;
  title: string;
  steps: string[];
  daysOfWeek: number[];
  ageBands: AgeBand[];
}

const everyDay = [0, 1, 2, 3, 4, 5, 6];

export const routineTemplates = [
  { key: 'morning', title: 'Morning routine', steps: ['Wake up', 'Go to the toilet', 'Get dressed', 'Eat breakfast', 'Brush teeth'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'getting-ready-for-nursery', title: 'Getting ready for nursery', steps: ['Put on shoes', 'Put on coat', 'Pick up bag', 'Go to nursery'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'coming-home', title: 'Coming home', steps: ['Take off shoes and coat', 'Wash hands', 'Snack time', 'Play'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'mealtime', title: 'Mealtime', steps: ['Wash hands', 'Sit at the table', 'Eat', 'Drink', 'Tidy up'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'using-the-toilet', title: 'Using the toilet', steps: ['Go to the toilet', 'Sit on the toilet', 'Wipe', 'Flush', 'Wash hands', 'Dry hands'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'washing-hands', title: 'Washing hands', steps: ['Turn on the tap', 'Wet hands', 'Use soap', 'Rub hands', 'Rinse hands', 'Dry hands'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'bath-time', title: 'Bath time', steps: ['Take off clothes', 'Get in the bath', 'Wash body', 'Get out of the bath', 'Dry body', 'Put on pyjamas'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'bedtime', title: 'Bedtime', steps: ['Put on pyjamas', 'Brush teeth', 'Go to the toilet', 'Read a story', 'Go to bed'], daysOfWeek: everyDay, ageBands: [] },
  { key: 'going-to-the-park', title: 'Going to the park', steps: ['Put on shoes', 'Put on coat', 'Go outside', 'Play at the park', 'Go home'], daysOfWeek: everyDay, ageBands: [] },
] satisfies readonly RoutineTemplateDefinition[];

export function activityKey(title: string) {
  return title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
