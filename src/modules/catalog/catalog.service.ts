import { createHash } from 'node:crypto';
import { notFound, unauthorized } from '../../lib/errors';
import { imageUrl } from '../../lib/cloudinary';
import { prisma } from '../../lib/prisma';
import { loadCatalogCards } from '../cards/cards.service';
import { listRoutines, listTemplates } from '../routines/routines.service';

export async function buildCatalog(parentId: string, childId: string) {
  const [child, account] = await Promise.all([
    prisma.child.findFirst({ where: { id: childId, parentId }, select: { id: true, ageBand: true } }),
    prisma.user.findUnique({ where: { id: parentId }, select: { language: true } }),
  ]);
  if (!child) throw notFound('That child profile');
  if (!account) throw unauthorized();
  const language = await prisma.language.findFirst({ where: { code: account.language, enabled: true }, select: { code: true, direction: true, script: true } });
  if (!language) throw unauthorized('Your account language is unavailable.');

  const [cards, activities, templates, routines, boardRows] = await Promise.all([
    loadCatalogCards(parentId, childId, language.code),
    prisma.routineActivity.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }] }),
    listTemplates(parentId, childId),
    listRoutines(parentId, childId),
    prisma.board.findMany({
      where: { isActive: true },
      include: { translations: { where: { language: { in: [...new Set([language.code, 'en'])] } } }, items: { orderBy: { position: 'asc' }, select: { cardId: true } } },
      orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
    }),
  ]);
  const cardById = new Map(cards.map((card) => [card.id, card]));
  const groups = [...new Map(cards.map((card) => [card.groupKey, { key: card.groupKey, name: card.groupName, sortOrder: card.groupSortOrder }])).values()]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key));
  const boards = boardRows.flatMap((board) => {
    const title = board.translations.find((translation) => translation.language === language.code)
      ?? board.translations.find((translation) => translation.language === 'en');
    const starter = cardById.get(board.starterCardId);
    if (!title || !starter) return [];
    return [{
      id: board.id,
      key: board.key,
      sortOrder: board.sortOrder,
      title: title.title,
      languageUsed: title.language,
      starterCard: starter,
      items: board.items.flatMap(({ cardId }) => cardById.has(cardId) ? [cardById.get(cardId)] : []),
    }];
  });
  const routineActivities = activities.map((activity) => ({
    id: activity.id,
    key: activity.key,
    title: activity.title,
    sortOrder: activity.sortOrder,
    image: activity.imagePublicId ? { url: imageUrl(activity.imagePublicId, activity.imageVersion) } : null,
  }));
  const routineTemplates = templates.map(({ updatedAt: _updatedAt, ...template }) => template);
  const childRoutines = routines.map(({ updatedAt: _updatedAt, ...routine }) => routine);
  const payload = { language, groups, cards, routineActivities, routineTemplates, routines: childRoutines, boards };
  const catalogVersion = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return { ...payload, catalogVersion };
}
