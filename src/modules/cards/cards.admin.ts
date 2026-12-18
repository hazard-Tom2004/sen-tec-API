import { notFound } from '../../lib/errors';
import { assertLanguageEnabled } from '../languages/languages.service';
import { prisma } from '../../lib/prisma';

export const adminListCards = () => prisma.wordCard.findMany({
  include: { group: { include: { translations: { orderBy: { language: 'asc' } } } }, translations: { orderBy: { language: 'asc' } } },
  orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
});

export async function updateCard(id: string, input: { isActive?: boolean; signStatus?: 'PENDING_LICENCE' | 'APPROVED'; personalisable?: boolean }) {
  const result = await prisma.wordCard.updateMany({ where: { id }, data: input });
  if (!result.count) throw notFound('That card');
  return prisma.wordCard.findUniqueOrThrow({ where: { id }, include: { translations: true, group: true } });
}

export async function saveTranslation(cardId: string, language: string, input: { text: string; verified: boolean; reviewer?: string }) {
  await assertLanguageEnabled(language);
  const card = await prisma.wordCard.findUnique({ where: { id: cardId }, select: { id: true } });
  if (!card) throw notFound('That card');
  const data = { text: input.text, verified: input.verified, reviewer: input.reviewer ?? null };
  return prisma.cardTranslation.upsert({
    where: { cardId_language: { cardId, language } },
    create: { cardId, language, ...data },
    update: data,
  });
}

export async function saveGroupTranslation(groupId: string, language: string, name: string) {
  await assertLanguageEnabled(language);
  const group = await prisma.cardGroup.findUnique({ where: { id: groupId }, select: { id: true } });
  if (!group) throw notFound('That card group');
  return prisma.groupTranslation.upsert({
    where: { groupId_language: { groupId, language } },
    create: { groupId, language, name },
    update: { name },
  });
}

export async function contentCoverage() {
  const [languages, cards, activities] = await Promise.all([
    prisma.language.findMany({ where: { enabled: true }, orderBy: { code: 'asc' } }),
    prisma.wordCard.findMany({ where: { isActive: true }, include: { translations: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.routineActivity.findMany({ where: { isActive: true, imagePublicId: null }, select: { key: true, title: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  return {
    languages: languages.map(({ code }) => ({
      code,
      missingTranslations: cards.filter((card) => !card.translations.some((translation) => translation.language === code)).map(({ key }) => key),
      missingAudio: cards.filter((card) => !card.translations.some((translation) => translation.language === code && translation.audioPublicId)).map(({ key }) => key),
      unverified: cards.filter((card) => !card.translations.some((translation) => translation.language === code && translation.verified)).map(({ key }) => key),
    })),
    cardsMissingImage: cards.filter(({ imagePublicId }) => !imagePublicId).map(({ key }) => key),
    routineActivitiesMissingImage: activities,
  };
}
