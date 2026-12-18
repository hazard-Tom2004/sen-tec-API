import bcrypt from 'bcrypt';
import { routineTemplates, activityKey } from '../src/content/routine-templates';
import { wordCards } from '../src/content/word-cards';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';

const languageSeed = [
  { code: 'en', name: 'English', nativeName: 'English', direction: 'LTR' as const, script: 'Latn' as const },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', direction: 'LTR' as const, script: 'Latn' as const },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', direction: 'LTR' as const, script: 'Latn' as const },
  { code: 'pa', name: 'Panjabi', nativeName: 'ਪੰਜਾਬੀ', direction: 'LTR' as const, script: 'Guru' as const },
  { code: 'ur',  name: 'Urdu', nativeName: 'اردو', direction: 'RTL' as const, script: 'Arab' as const },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', direction: 'RTL' as const, script: 'Arab' as const },
];

async function seedLanguages() {
  for (const language of languageSeed) {
    await prisma.language.upsert({ where: { code: language.code }, create: language, update: { ...language, enabled: true } });
  }
  await prisma.language.updateMany({ where: { code: { notIn: languageSeed.map(({ code }) => code) } }, data: { enabled: false } });
}

async function seedWordCards() {
  const groupNames = [...new Map(wordCards.map(({ groupKey, groupName }) => [groupKey, groupName])).entries()];
  const groupIds = new Map<string, string>();

  for (const [sortOrder, [key, name]] of groupNames.entries()) {
    const group = await prisma.cardGroup.upsert({
      where: { key },
      create: { key, sortOrder },
      update: { sortOrder },
      select: { id: true },
    });
    groupIds.set(key, group.id);
    await prisma.groupTranslation.upsert({
      where: { groupId_language: { groupId: group.id, language: 'en' } },
      create: { groupId: group.id, language: 'en', name },
      update: { name },
    });
  }

  for (const [index, content] of wordCards.entries()) {
    const groupId = groupIds.get(content.groupKey);
    if (!groupId) throw new Error(`Missing seeded group ${content.groupKey}.`);

    const card = await prisma.wordCard.upsert({
      where: { key: content.key },
      create: {
        key: content.key,
        groupId,
        sortOrder: index + 1,
        kind: content.kind,
        personalisable: content.personalisable ?? false,
      },
      update: {
        groupId,
        sortOrder: index + 1,
        kind: content.kind,
        personalisable: content.personalisable ?? false,
        isActive: true,
      },
      select: { id: true },
    });

    const english = await prisma.cardTranslation.findUnique({
      where: { cardId_language: { cardId: card.id, language: 'en' } },
      select: { text: true },
    });
    if (!english) {
      await prisma.cardTranslation.create({
        data: { cardId: card.id, language: 'en', text: content.text, verified: false, reviewer: null },
      });
    } else if (english.text !== content.text) {
      await prisma.cardTranslation.update({
        where: { cardId_language: { cardId: card.id, language: 'en' } },
        data: { text: content.text, verified: false, reviewer: null },
      });
    }
  }
}

async function seedRoutineTemplates() {
  const activityTitles = [...new Set(routineTemplates.flatMap(({ steps }) => steps))];
  const activities = new Map<string, string>();
  for (const [sortOrder, title] of activityTitles.entries()) {
    const key = activityKey(title);
    const row = await prisma.routineActivity.upsert({
      where: { key },
      create: { key, title, sortOrder },
      update: { title, sortOrder, isActive: true },
      select: { id: true },
    });
    activities.set(key, row.id);
  }

  const keys = routineTemplates.map(({ key }) => key);
  for (const template of routineTemplates) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.routine.findUnique({ where: { templateKey: template.key } });
      if (existing && existing.childId !== null) throw new Error(`Routine template key ${template.key} is attached to a child-owned routine; refusing to overwrite it.`);
      const routine = await tx.routine.upsert({
        where: { templateKey: template.key },
        create: { childId: null, templateKey: template.key, title: template.title, daysOfWeek: template.daysOfWeek, ageBands: [...template.ageBands] },
        update: { childId: null, title: template.title, daysOfWeek: template.daysOfWeek, ageBands: [...template.ageBands], isActive: true },
      });
      await tx.routineStep.deleteMany({ where: { routineId: routine.id, routine: { childId: null } } });
      await tx.routineStep.createMany({
        data: template.steps.map((title, position) => ({ routineId: routine.id, position, title, activityId: activities.get(activityKey(title))! })),
      });
    });
  }
  await prisma.routine.updateMany({
    where: { childId: null, templateKey: { notIn: keys } },
    data: { isActive: false },
  });
}

async function seedIWantBoard() {
  const starter = await prisma.wordCard.findUnique({ where: { key: 'want' }, select: { id: true } });
  if (!starter) throw new Error('The word-list content must be imported before seeding: required starter card "want" is missing.');
  const board = await prisma.board.upsert({
    where: { key: 'i-want' },
    create: { key: 'i-want', sortOrder: 0, starterCardId: starter.id },
    update: { starterCardId: starter.id, isActive: true },
  });
  await prisma.boardTranslation.upsert({
    where: { boardId_language: { boardId: board.id, language: 'en' } },
    create: { boardId: board.id, language: 'en', title: 'I want', verified: true, reviewer: 'Seed content' },
    update: { title: 'I want', verified: true, reviewer: 'Seed content' },
  });
  const cards = await prisma.wordCard.findMany({
    where: {
      isActive: true,
      group: { translations: { some: { language: 'en', name: { in: ['Wants and needs', 'Things'] } } } },
    },
    select: { id: true },
    orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
  });
  await prisma.$transaction(async (tx) => {
    await tx.boardItem.deleteMany({ where: { boardId: board.id } });
    if (cards.length) await tx.boardItem.createMany({ data: cards.map(({ id: cardId }, position) => ({ boardId: board.id, cardId, position })) });
  });
}

async function seedAdmin() {
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password } = env;
  if (!email || !password) return;
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), passwordHash, language: 'en', role: 'ADMIN' },
    update: { role: 'ADMIN' },
  });
}

async function main() {
  await seedLanguages();
  await seedWordCards();
  await seedRoutineTemplates();
  await seedIWantBoard();
  await seedAdmin();
  console.log(`Seeded ${wordCards.length} English word cards, their groups, the six supported languages, routine templates, and I want board.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
